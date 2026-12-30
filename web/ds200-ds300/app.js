/* app.js — Web Serial UI for the DS200/DS300 monitor. */
(function () {
  'use strict';

  // Bump on every release. Shown in the footer so you can tell at a glance
  // whether the browser/PWA cache served a stale version. Keep in sync with the
  // ?v= query strings in index.html and the cache name in sw.js.
  const APP_VERSION = '1.7.6';

  const $ = (id) => document.getElementById(id);
  const els = {
    connect: $('connect'), disconnect: $('disconnect'), status: $('status'),
    baud: $('baud'), nosupport: $('nosupport'),
    dev: $('dev'), raceState: $('race-state'), clock: $('clock'), counters: $('counters'),
    lanes: $('lanes'), events: $('events'), log: $('log'),
    reset: $('reset'), export: $('export'), clearlog: $('clearlog'),
    hideInvalid: $('hideInvalid'), installHint: $('install-hint'),
    version: $('version'), tts: $('tts'), lang: $('lang'), link: $('link'),
    prog: $('prog'), fields: $('fields'),
    cmdCard: $('cmd-card'), cmdDev: $('cmdDev'), cmdHex: $('cmdHex'),
    cmdSend: $('cmdSend'), cmdStatus: $('cmdStatus'),
  };

  // ---- State ----------------------------------------------------------------
  let port = null;
  let reader = null;
  let keepReading = false;
  const framer = DS200.Framer(onFrame);

  const lanes = new Map();      // lane number -> { laps, lastText, lastSec, bestText, bestSec, ts }
  let totalFrames = 0;
  let okFrames = 0;
  let raceFn = null;            // current race function key (for i18n re-render)
  let device = '—';
  const allRows = [];           // for CSV export

  // ---- Race lifecycle ------------------------------------------------------
  let raceActive = false;       // between a start sequence and end/abort
  let lapsSinceStart = 0;       // crossings seen since the start (to re-anchor the clock)
  let winner = null;            // winning lane object once a race ends
  let lastFinalTotalSec = 0;    // max total time from final_record frames
  let winnerTimer = null;       // debounce so final_record frames arrive before we pick

  /* Il numero grande: e' l'ultimo tempo che la centralina ha TRASMESSO, non un
   * cronometro. Non scorre da solo — si muove solo quando arriva un frame che
   * porta un tempo. Prima era un cronometro libero, agganciato ogni tanto ai
   * dati: un debugger che inventa il tempo racconta una gara che nessuno gli ha
   * raccontato, e quando il collegamento cade continua allegramente a contare.
   *
   * Quanto tempo sia passato dall'ultimo frame lo dice `#link`, qui sotto: e'
   * il segno vitale del collegamento, e rende leggibile un numero fermo —
   * "fermo perche' non arriva niente" invece di "fermo perche' e' rotto".
   */
  const raceClock = (function () {
    let shownMs = null;              // null = la centralina non ha ancora detto niente
    return {
      // `ms` viene sempre dai dati: somma dei giri, oppure il totale finale.
      setFromData(ms) { shownMs = ms; },
      clear() { shownMs = null; },
      elapsedMs() { return shownMs; },
    };
  })();
  let lastFrameAt = 0;               // performance.now() dell'ultimo frame valido

  // i18n shortcut
  const t = (k, p) => I18N.t(k, p);
  // Translated label for a function/event frame.
  const funcLabel = (f) => (f.function ? t('func.' + f.function) : (f.functionLabel || ''));

  // ---- Text-to-speech (Web Speech API) -------------------------------------
  const ttsSupported = 'speechSynthesis' in window;
  const announcedLaps = new Set();   // "lane:laps" already spoken (frames repeat 3x)
  let lastSpokenRace = null;

  /* La voce si sceglie a OGNI FRASE, per la lingua di adesso e dalla lista di
     voci di adesso (come nel cronometro, dalla 0.9.1). Prima si sceglieva una
     volta, appena caricato il file, quando la lingua della pagina era ancora
     quella di partenza del dizionario (l'inglese: I18N.init() viene dopo): con
     le voci già pronte usciva una voce inglese, e la correggeva solo un tocco su
     🔊 o il cambio di lingua. Tornando sulla pagina col «indietro» il browser
     può rimettere la spunta su 🔊 senza nessun tocco, e la partenza si sentiva
     in inglese. Prima la voce della regione della pagina (`tag`, fr-FR), poi
     una qualunque della lingua. Senza voci della lingua, nessuna voce: resta
     `lang`. È la stessa scelta del cronometro: sono due PWA con le loro cache, e
     per sei righe un file in comune costerebbe più di quello che risparmia. */
  function voceDi(lang, tag) {
    const vs = speechSynthesis.getVoices() || [];
    const forma = (x) => String(x || '').replace('_', '-').toLowerCase();
    return vs.find((v) => forma(v.lang) === forma(tag)) ||
           vs.find((v) => new RegExp('^' + lang + '[-_]', 'i').test(v.lang)) ||
           vs.find((v) => (v.lang || '').toLowerCase().startsWith(lang)) || null;
  }
  // Chrome comincia a caricare le voci alla prima domanda: si chiede subito.
  if (ttsSupported) speechSynthesis.getVoices();

  function speak(text) {
    if (!ttsSupported || !els.tts || !els.tts.checked) return;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = I18N.bcp47();
    const v = voceDi(I18N.current, u.lang);
    if (v) u.voice = v;
    u.rate = 1.05;
    speechSynthesis.speak(u);
  }

  // "00:01:23.4567" -> localized "1 minuti 23 secondi e 45" (centiseconds).
  function spokenTime(f) {
    const h = f.hours || 0, m = f.minutes || 0, s = f.seconds || 0;
    const cc = String(Math.floor((f.fraction4digits || 0) / 100)).padStart(2, '0');
    const parts = [];
    if (h > 0) parts.push(h + ' ' + t('time.h'));
    if (m > 0) parts.push(m + ' ' + t('time.m'));
    parts.push(t('time.secAnd', { s: s, cc: cc }));
    return parts.join(' ');
  }

  function announce(f) {
    if (!ttsSupported || !els.tts || !els.tts.checked) return;
    // Race-state changes. The DS200 sends start phase 1/2/3 as a countdown -> we
    // collapse them into a single "start" announcement. The winner is announced
    // separately at the end, so we skip the generic "race end" phrase.
    if (f.dataType === 'function' && f.function) {
      const isStart = f.function.indexOf('start_race_phase') === 0;
      const key = isStart ? 'race_start' : f.function;
      if (key !== lastSpokenRace) {
        lastSpokenRace = key;
        if (f.function !== 'end_race') speak(isStart ? t('func.race_start') : funcLabel(f));
      }
    }
    // New completed lap with a real time (skip the no-time first crossing).
    if (f.lane && f.timeText && f.dataType === 'timing_data') {
      const key = f.lane + ':' + f.laps;
      if (!announcedLaps.has(key)) {
        announcedLaps.add(key);
        let txt = t('lane') + ' ' + f.lane + ', ' + t('word.lap') + ' ' + f.laps + ', ' + spokenTime(f);
        if (f._fastLap) txt += ', ' + t('tag.fastlap');   // only on a new personal best
        speak(txt);
      }
    }
  }

  // ---- Web Serial -----------------------------------------------------------
  if (!('serial' in navigator)) {
    els.nosupport.hidden = false;
    els.connect.disabled = true;
  }

  async function connect() {
    try {
      port = await navigator.serial.requestPort();
      await port.open({
        baudRate: Number(els.baud.value),
        dataBits: 8,
        parity: 'none',
        stopBits: 1,
        flowControl: 'none',
      });
      // Match ds300.c / Python: keep RTS & DTR low.
      try { await port.setSignals({ dataTerminalReady: false, requestToSend: false }); } catch (e) {}

      setStatus('on', 'status.connected', { baud: els.baud.value });
      els.connect.disabled = true;
      els.disconnect.disabled = false;
      els.baud.disabled = true;
      if (els.cmdCard) els.cmdCard.classList.remove('disabled');
      keepReading = true;
      framer.reset();
      readLoop();
    } catch (err) {
      if (err && err.name === 'NotFoundError') return; // user cancelled picker
      setStatus('off', 'status.error', { msg: (err && err.message ? err.message : err) });
    }
  }

  async function readLoop() {
    while (port && port.readable && keepReading) {
      reader = port.readable.getReader();
      try {
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          if (value && value.length) framer.push(value);
        }
      } catch (err) {
        setStatus('off', 'status.readInterrupted', { msg: (err && err.message ? err.message : err) });
      } finally {
        try { reader.releaseLock(); } catch (e) {}
        reader = null;
      }
    }
  }

  async function disconnect() {
    keepReading = false;
    try { if (reader) await reader.cancel(); } catch (e) {}
    try { if (port) await port.close(); } catch (e) {}
    port = null;
    setStatus('off', 'status.disconnected');
    els.connect.disabled = false;
    els.disconnect.disabled = true;
    els.baud.disabled = false;
    if (els.cmdCard) els.cmdCard.classList.add('disabled');
  }

  let lastStatus = { cls: 'off', key: 'status.disconnected', params: null };
  function setStatus(cls, key, params) {
    lastStatus = { cls, key, params: params || null };
    els.status.className = 'pill ' + cls;   // .pill nudo = spento, .pill.on = connesso
    els.status.textContent = t(key, params);
  }

  // ---- Experimental command sender (Web Serial write) ----------------------
  // The DS protocol is documented receive-only; these are best-effort attempts.
  let txCounter = 0;
  function buildCommand(fnByte, deviceId) {
    const f = new Array(21).fill(0);
    f[0] = 0xE0; f[1] = (++txCounter) & 0xFF; f[2] = 0x15; f[3] = deviceId & 0xFF;
    f[7] = 0x00; f[8] = fnByte & 0xFF; f[20] = 0xEB;
    f[19] = 0;                                  // control byte
    f[18] = DS200.calcChecksum(f);
    // PDF rule: if the checksum equals 0xE0/0xEB, bump the control byte and redo.
    while (f[18] === 0xE0 || f[18] === 0xEB) { f[19] = (f[19] + 1) & 0xFF; f[18] = DS200.calcChecksum(f); }
    return Uint8Array.from(f);
  }
  async function sendBytes(bytes) {
    if (!port || !port.writable) { cmdFeedback(() => t('cmd.notconn')); return; }
    try {
      const w = port.writable.getWriter();
      try { await w.write(bytes); } finally { w.releaseLock(); }
      const hex = Array.from(bytes).map(DS200.hex2).join(' ');
      cmdFeedback(() => t('cmd.sent') + ': ' + hex);
    } catch (err) {
      cmdFeedback('✗ ' + (err && err.message ? err.message : err));
    }
  }
  /* Il riscontro dei comandi: una funzione che lo scrive, così al cambio di
     lingua si riscrive (refreshDynamic) invece di restare nella lingua di prima. */
  let ultimoRiscontro = null;
  function cmdFeedback(msg) {
    ultimoRiscontro = typeof msg === 'function' ? msg : () => msg;
    if (els.cmdStatus) els.cmdStatus.textContent = ultimoRiscontro();
  }

  // ---- Frame handling -------------------------------------------------------
  function onFrame(bytes) {
    let f;
    try { f = DS200.parseFrame(bytes); } catch (e) { return; }

    totalFrames++;
    lastFrameAt = performance.now();   // segno vitale del collegamento
    renderLink();
    if (f.checksumOk && f.validStart && f.validEnd && f.validLength) okFrames++;
    els.counters.textContent = okFrames + ' / ' + totalFrames;

    device = f.device;
    els.dev.textContent = device;

    allRows.push(f);
    appendLog(f);
    ultimoFrame = f;
    renderFields(f);
    // il programma arriva solo col frame di partenza: si tiene, non si sostituisce
    if (f.functionId === 0xa1) renderProg(f);

    // Il ciclo di gara annunciato dalla centralina (partenza / pausa / fine).
    if (f.dataType === 'function' && f.function) handleFunction(f);

    // Race-state / events from "function" data words.
    if (f.dataType === 'function' && funcLabel(f)) {
      raceFn = f.function;
      if (!winner) els.raceState.textContent = funcLabel(f);
      addEvent(f, () => funcLabel(f) + (f.programHi !== null
        ? ' · prog 0x' + DS200.hex2(f.programHi) + DS200.hex2(f.programLo) : ''));
    }

    // Per-lane timing / final record.
    if (f.lane && (f.dataType === 'timing_data' || f.dataType === 'final_record_data')) {
      updateLane(f);
    }

    // Fast-lap event only when a lane sets a NEW personal best (not every frame
    // of the record-holding lane, which is what the 0xA9 flag would give).
    if (f._fastLap && f.lane && f.timeText) {
      addEvent(f, () => t('tag.fastlap') + ' — ' + t('lane') + ' ' + f.lane + ' · ' + f.timeText);
    }

    // Voice announcements (Web Speech API).
    announce(f);
  }

  // ---- Race lifecycle handlers ---------------------------------------------
  function handleFunction(f) {
    const fn = f.function;
    if (fn.indexOf('start_race_phase') === 0) {
      if (!raceActive) {
        raceActive = true;
        lapsSinceStart = 0;
        resetRaceData();
        raceClock.clear();       // gara nuova: il tempo trasmesso riparte da zero
        renderClock();
      }
    } else if (fn === 'end_race') {
      raceActive = false;
      if (winnerTimer) clearTimeout(winnerTimer);
      winnerTimer = setTimeout(finalizeRace, 1500);  // let final_record frames arrive
    } else if (fn === 'abort_race') {
      raceActive = false;
      if (winnerTimer) { clearTimeout(winnerTimer); winnerTimer = null; }
    }
    /* Pausa e ripresa non toccano piu' il numero: la centralina non trasmette
       un tempo mentre e' in pausa, quindi non c'e' niente da mettere in pausa.
       Lo stato gara lo dice gia' la sua casella. */
  }

  function testoVincitore() { return '🏆 ' + t('lane') + ' ' + winner.lane; }

  function finalizeRace() {
    winnerTimer = null;
    // Il record finale porta il tempo TOTALE di gara: e' l'ultimo numero che
    // la centralina trasmette, e da qui in poi il grande resta quello.
    if (lastFinalTotalSec > 0) { raceClock.setFromData(lastFinalTotalSec * 1000); renderClock(); }
    const w = sortedLanes()[0];
    if (w && w.laps > 0) {
      winner = w;
      const txt = testoVincitore();
      els.raceState.textContent = txt;
      els.raceState.classList.add('winner');
      const corsia = w.lane;
      addEvent({ ts: Date.now() / 1000 }, () => '🏆 ' + t('lane') + ' ' + corsia);
      if (ttsSupported && els.tts && els.tts.checked) {
        speak(t('tts.winner', { lane: t('lane'), n: w.lane }));
      }
    }
  }

  function resetRaceData() {
    lanes.clear();
    announcedLaps.clear();
    winner = null;
    lastFinalTotalSec = 0;
    if (winnerTimer) { clearTimeout(winnerTimer); winnerTimer = null; }
    els.raceState.classList.remove('winner');
    renderLanes();
  }

  function updateLane(f) {
    let st = lanes.get(f.lane);
    if (!st) {
      st = { laps: 0, lastText: '—', lastSec: null, bestText: '—', bestSec: null,
             finalSec: null, cumulSec: 0, countedLap: -1, ts: 0 };
      lanes.set(f.lane, st);
    }
    if (f.laps !== null) st.laps = f.laps;

    if (f.dataType === 'timing_data') {
      lapsSinceStart++;   // any crossing means the green has passed (stop re-anchoring)
      if (f.timeText) {
        st.lastText = f.timeText;
        st.lastSec = f.timeSeconds;
        // "Fast lap" = a genuinely faster lap for THIS lane. The 0xA9 flag in the
        // frame just marks the lane that currently holds the record (set on every
        // one of its laps), so we compute the real thing from the times instead.
        const hadBest = st.bestSec !== null;
        const newBest = f.timeSeconds > 0 && (st.bestSec === null || f.timeSeconds < st.bestSec);
        if (newBest) { st.bestText = f.timeText; st.bestSec = f.timeSeconds; }
        f._fastLap = newBest && hadBest;   // announce only when beating a previous best
        // Accumulate this lane's total time (once per lap; frames repeat 3x) and
        // sync the big clock to the box's data, then keep it running.
        if (f.timeSeconds > 0 && f.laps !== st.countedLap) {
          st.countedLap = f.laps;
          st.cumulSec += f.timeSeconds;
          let maxCumul = 0;
          lanes.forEach((s) => { if (s.cumulSec > maxCumul) maxCumul = s.cumulSec; });
          raceClock.setFromData(maxCumul * 1000);
          renderClock();
        }
      }
    } else if (f.dataType === 'final_record_data') {
      // Total race time for the lane — don't treat it as a lap time.
      if (f.timeSeconds > 0) {
        st.finalSec = f.timeSeconds;
        if (f.timeSeconds > lastFinalTotalSec) lastFinalTotalSec = f.timeSeconds;
      }
    }
    st.ts = f.ts;
    renderLanes();
  }

  function sortedLanes() {
    const rows = Array.from(lanes.entries()).map(([lane, st]) => ({ lane, ...st }));
    rows.sort((a, b) => {
      if (b.laps !== a.laps) return b.laps - a.laps;
      const av = a.bestSec == null ? Infinity : a.bestSec;
      const bv = b.bestSec == null ? Infinity : b.bestSec;
      return av - bv;
    });
    return rows;
  }

  /* Il numero grande. Vuoto finche' la centralina non ha trasmesso un tempo:
     "—" e' un'informazione vera, "00:00:00.00" sarebbe una bugia con l'aria di
     un dato. */
  /* Il programma di gara: quanti giri (o che modalita') ha impostato chi ha
     programmato la centralina. Arriva SOLO nel frame di partenza (fase 1), una
     volta per gara, quindi va tenuto da parte: se lo lasci passare col frame,
     lo perdi. Era l'informazione piu' importante che non si vedeva da nessuna
     parte — c'era solo come esadecimale grezzo in fondo a una riga di eventi. */
  /* L'ultimo frame e il frame col programma, per ridisegnarli al cambio di
     lingua: fino alla 1.7.5 il programma («gara a giri individuali») e la tabella
     dei campi restavano nella lingua di prima fino al frame dopo. */
  let ultimoFrame = null, ultimoProg = null;
  function renderProg(f) {
    ultimoProg = f;
    if (!els.prog) return;
    if (f === null) { els.prog.textContent = '—'; els.prog.title = ''; return; }
    const tipo = t('dtype.' + f.dataType);
    els.prog.textContent = f.programme == null ? tipo : f.programme + ' · ' + tipo;
    els.prog.title = 'programHi=0x' + DS200.hex2(f.programHi) +
                     ' programLo=0x' + DS200.hex2(f.programLo);
  }

  /* Ogni campo dell'ultimo frame, anche quelli che non usiamo: se la centralina
     lo manda, qui si vede. Un debugger che mostra un riassunto costringe a
     leggere l'esadecimale a mano — che e' esattamente il lavoro da cui dovrebbe
     salvarti. */
  const CAMPI = [
    ['txCounter', (f) => '0x' + DS200.hex2(f.txCounter)],
    ['length', (f) => '0x' + DS200.hex2(f.length)],
    ['device', (f) => f.device + ' (0x' + DS200.hex2(f.deviceId) + ')'],
    ['unused', (f) => '0x' + DS200.hex2(f.unused)],
    ['password', (f) => '0x' + DS200.hex2(f.passwordHi) + DS200.hex2(f.passwordLo)],
    ['dataType', (f) => f.dataType + ' (0x' + DS200.hex2(f.dataTypeId) + ')'],
    ['function', (f) => (f.function || '—') + ' (0x' + DS200.hex2(f.functionId) + ')'],
    ['identifier', (f) => f.identifier || '—'],
    ['flags', (f) => [f.isFastLap ? 'fast_lap' : null,
                      f.isFirstPosition ? 'first_position' : null].filter(Boolean).join(' ') || '—'],
    ['laneMask', (f) => '0x' + DS200.hex2(f.laneMask) + (f.lane ? ' → ' + f.lane : '')],
    ['programme', (f) => f.programme == null ? '—'
       : f.programme + '  (0x' + DS200.hex2(f.programHi) + ' 0x' + DS200.hex2(f.programLo) + ')'],
    ['laps', (f) => f.laps == null ? '—' : String(f.laps)],
    ['time', (f) => f.noTime ? t('log.firstlap') : (f.timeText || '—')],
    ['timeSeconds', (f) => f.timeSeconds == null ? '—' : String(f.timeSeconds)],
    ['control', (f) => '0x' + DS200.hex2(f.control)],
    ['checksum', (f) => (f.checksumOk ? 'OK ' : 'BAD ') + '0x' + DS200.hex2(f.actualChecksum) +
                        (f.checksumOk ? '' : ' ≠ 0x' + DS200.hex2(f.expectedChecksum))],
    ['warnings', (f) => f.warnings.length ? f.warnings.join('; ') : '—'],
    ['raw', (f) => f.rawHex],
  ];

  function renderFields(f) {
    if (!els.fields) return;
    const tb = els.fields.tBodies[0];
    tb.innerHTML = '';
    if (!f) return;
    for (const [nome, leggi] of CAMPI) {
      const tr = document.createElement('tr');
      const k = document.createElement('td');
      k.className = 'muted'; k.textContent = nome;
      const v = document.createElement('td');
      v.className = 'mono'; v.textContent = leggi(f);
      if (nome === 'checksum' && !f.checksumOk) v.classList.add('bad');
      tr.appendChild(k); tr.appendChild(v);
      tb.appendChild(tr);
    }
  }

  function renderClock() {
    const ms = raceClock.elapsedMs();
    els.clock.textContent = ms == null ? '—' : fmtElapsed(ms);
    els.clock.classList.toggle('idle', ms == null);
  }

  /* Da quanto non arriva un frame. E' l'unica cosa che scorre da sola, ed e'
     un fatto sul collegamento: si legge anche a centralina spenta. */
  function renderLink() {
    if (!els.link) return;
    if (!lastFrameAt) {
      els.link.textContent = t('link.none');
      els.link.className = 'link';
      return;
    }
    const s = (performance.now() - lastFrameAt) / 1000;
    if (s < 2) { els.link.textContent = t('link.live'); els.link.className = 'link on'; return; }
    /* Fra un passaggio e l'altro la centralina TACE: parla solo quando succede
       qualcosa. Quindi il silenzio breve è normale e resta smorzato — allarmare
       ogni sette secondi renderebbe l'avviso rumore di fondo. Il giallo arriva
       dopo mezzo minuto, quando davvero non sta più arrivando niente. */
    els.link.textContent = t('link.silent', { n: s < 60 ? Math.floor(s) : Math.floor(s / 60) + ' min' });
    els.link.className = 'link' + (s > 30 ? ' stale' : '');
  }

  function renderLanes() {
    const rows = sortedLanes();
    els.lanes.innerHTML = rows.map((r, i) => {
      const win = winner && r.lane === winner.lane;
      return '<tr' + (win ? ' class="winrow"' : '') + '>' +
        '<td class="pos">' + (win ? '🏆 ' : '') + (i + 1) + '</td>' +
        '<td>' + t('lane') + ' ' + r.lane + '</td>' +
        '<td class="mono">' + r.laps + '</td>' +
        '<td class="mono">' + r.lastText + '</td>' +
        '<td class="mono best">' + r.bestText + '</td>' +
        '<td class="muted">' + timeAgo(r.ts) + '</td>' +
        '</tr>';
    }).join('');
  }

  /* La lista «Eventi»: ogni voce ricorda come scriversi (una funzione), non il
     testo, così al cambio di lingua si riscrive (renderEvents, da
     refreshDynamic). Fino alla 1.7.5 restava nella lingua in cui era arrivata. */
  const eventi = [];   // la più recente per prima, al massimo 80
  function rigaEvento(e) {
    const li = document.createElement('li');
    li.innerHTML = '<span class="t mono">' + clock(e.ts) + '</span> ' + escapeHtml(e.testo());
    return li;
  }
  function addEvent(f, testo) {
    const e = { ts: f.ts, testo: testo };
    eventi.unshift(e);
    if (eventi.length > 80) eventi.length = 80;
    els.events.prepend(rigaEvento(e));
    while (els.events.children.length > 80) els.events.lastChild.remove();
  }
  function renderEvents() {
    els.events.textContent = '';
    for (const e of eventi) els.events.appendChild(rigaEvento(e));
  }

  function appendLog(f) {
    if (els.hideInvalid.checked && f.warnings.length) return;
    const cls = f.warnings.length ? 'bad' : 'ok';
    /* Il registro porta TUTTO quello che il parser ha estratto, non un
       riassunto: era il posto dove cercare quando qualcosa non torna, e ci
       mancavano identificatore, bandierine, contatore, password, controllo e
       il programma di gara — cioe' proprio il numero di giri impostato. */
    const line =
      '[' + clock(f.ts) + '] ' + f.device + ' ' + f.dataType +
      (f.function ? ' ' + f.function : '') +
      (f.identifier ? ' ' + f.identifier : '') +
      (f.lane ? ' lane' + f.lane : '') +
      ' laps=' + (f.laps == null ? '?' : f.laps) +
      ' t=' + (f.timeText || (f.noTime ? t('log.firstlap') : '?')) +
      (f.programme != null ? ' prog=' + f.programme : '') +
      (f.isFastLap ? ' FAST' : '') + (f.isFirstPosition ? ' FIRST' : '') +
      ' tx=' + DS200.hex2(f.txCounter) +
      ' pw=' + DS200.hex2(f.passwordHi) + DS200.hex2(f.passwordLo) +
      ' ctl=' + DS200.hex2(f.control) +
      ' cks=' + (f.checksumOk ? 'OK' : 'BAD ' + DS200.hex2(f.actualChecksum) +
                 '≠' + DS200.hex2(f.expectedChecksum)) +
      (f.warnings.length ? '  ⚠ ' + f.warnings.join('; ') : '') +
      '\n  ' + f.rawHex + '\n';
    const span = document.createElement('span');
    span.className = cls;
    span.textContent = line;
    els.log.appendChild(span);
    while (els.log.children.length > 400) els.log.firstChild.remove();
    els.log.scrollTop = els.log.scrollHeight;
  }

  // ---- Helpers --------------------------------------------------------------
  function clock(ts) {
    const d = new Date(ts * 1000);
    return d.toLocaleTimeString(I18N.bcp47(), { hour12: false }) +
      '.' + String(d.getMilliseconds()).padStart(3, '0');
  }
  function timeAgo(ts) {
    if (!ts) return '—';
    const s = Math.max(0, Math.round(Date.now() / 1000 - ts));
    if (s < 1) return t('ago.now');
    if (s < 60) return t('ago.sec', { n: s });
    return t('ago.min', { n: Math.floor(s / 60) });
  }
  function escapeHtml(s) {
    return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  // ms -> "HH:MM:SS.cc" (centesimi). Il valore arriva sempre dai dati.
  function fmtElapsed(ms) {
    if (!(ms > 0)) ms = 0;
    const cs = Math.floor(ms / 10), cc = cs % 100;
    const tot = Math.floor(cs / 100), s = tot % 60, m = Math.floor(tot / 60) % 60, h = Math.floor(tot / 3600);
    const p2 = (n) => String(n).padStart(2, '0');
    return p2(h) + ':' + p2(m) + ':' + p2(s) + '.' + p2(cc);
  }

  function exportCsv() {
    const header = ['ts_iso', 'device', 'data_type', 'function', 'identifier', 'lane', 'laps', 'time_text', 'checksum_ok', 'warnings', 'raw_hex'];
    const lines = [header.join(',')];
    for (const f of allRows) {
      const row = [
        new Date(f.ts * 1000).toISOString(),
        f.device, f.dataType, f.function || '', f.identifier || '',
        f.lane || '', f.laps == null ? '' : f.laps, f.timeText || '',
        f.checksumOk, '"' + f.warnings.join('|') + '"', f.rawHex,
      ];
      lines.push(row.join(','));
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'ds200_log_' + Date.now() + '.csv';
    a.click();
    URL.revokeObjectURL(a.href);
  }

  function resetState() {
    lanes.clear();
    totalFrames = 0; okFrames = 0;
    allRows.length = 0;
    raceFn = null; device = '—';
    announcedLaps.clear();
    lastSpokenRace = null;
    raceActive = false; lapsSinceStart = 0; winner = null; lastFinalTotalSec = 0;
    if (winnerTimer) { clearTimeout(winnerTimer); winnerTimer = null; }
    raceClock.clear();
    lastFrameAt = 0;
    els.counters.textContent = '0 / 0';
    els.raceState.textContent = '—';
    els.raceState.classList.remove('winner');
    els.dev.textContent = '—';
    renderClock();   // torna vuoto, non a zero: "—" dice che non sappiamo niente
    renderLink();
    renderProg(null);
    ultimoFrame = null;
    renderFields(null);
    els.lanes.innerHTML = '';
    eventi.length = 0;
    renderEvents();
  }

  // ---- Wiring ---------------------------------------------------------------
  els.connect.addEventListener('click', connect);
  els.disconnect.addEventListener('click', disconnect);
  els.reset.addEventListener('click', resetState);
  els.export.addEventListener('click', exportCsv);
  els.clearlog.addEventListener('click', () => { els.log.innerHTML = ''; });
  window.addEventListener('beforeunload', () => { if (port) disconnect(); });

  // Experimental commands: function buttons + raw hex sender.
  if (els.cmdCard) {
    els.cmdCard.classList.add('disabled');   // enabled once connected
    els.cmdCard.querySelectorAll('[data-cmd]').forEach((b) => {
      b.addEventListener('click', () => {
        const fn = parseInt(b.getAttribute('data-cmd'), 16);
        sendBytes(buildCommand(fn, Number(els.cmdDev.value)));
      });
    });
    if (els.cmdSend) els.cmdSend.addEventListener('click', () => {
      const bytes = DS200.parseHexString(els.cmdHex.value || '');
      if (bytes.length) sendBytes(bytes); else cmdFeedback('—');
    });
  }

  // Voice toggle: hide if unsupported; speaking on the click also unlocks audio
  // on iOS (which requires a user gesture before the first utterance).
  if (!ttsSupported) {
    const lbl = $('tts-label');
    if (lbl) lbl.style.display = 'none';
  } else if (els.tts) {
    els.tts.addEventListener('change', () => {
      if (els.tts.checked) speak(t('tts.on'));
      else speechSynthesis.cancel();
    });
  }

  // ---- i18n: detect language, apply, and wire the language menu -------------
  function refreshDynamic() {
    // Re-render everything that is built in JS (not covered by data-i18n).
    setStatus(lastStatus.cls, lastStatus.key, lastStatus.params);
    /* a gara finita la casella dice il vincitore, non la funzione «fine gara»:
       fino alla 1.7.5 il cambio di lingua ci scriveva «Fine gara» */
    els.raceState.textContent = winner ? testoVincitore() : raceFn ? t('func.' + raceFn) : '—';
    renderProg(ultimoProg);
    renderFields(ultimoFrame);
    if (ultimoRiscontro && els.cmdStatus) els.cmdStatus.textContent = ultimoRiscontro();
    /* «Da quanto non arriva niente»: fino alla 1.7.5 aveva `data-i18n` nel
       markup, e al cambio di lingua applyDom ci riscriveva «nessun frame
       ricevuto» anche coi frame che arrivavano, finché il suo intervallo non lo
       ridisegnava (mezzo secondo dopo). Ora lo scrive solo renderLink. */
    renderLink();
    renderLanes();
    renderEvents();
    if (els.version) els.version.textContent = 'v' + APP_VERSION;
    if (installHintShown) showInstallHint();
  }

  I18N.init();
  if (els.lang) {
    els.lang.value = I18N.current;
    els.lang.addEventListener('change', () => {
      I18N.setLang(els.lang.value);
      I18N.applyDom();
      refreshDynamic();
    });
  }
  setStatus('off', 'status.disconnected');

  // Show the running version (helps spot a stale cache). Il titolo della
  // scheda lo scrive i18n.js (h1 + nome del sito): la versione sta nel piè.
  if (els.version) els.version.textContent = 'v' + APP_VERSION;
  renderClock();
  renderLink();
  setInterval(renderLanes, 5000); // refresh "updated Xs ago"
  /* L'unica cosa che scorre da sola e' il "da quanto non arriva niente": e' un
     fatto sul COLLEGAMENTO, non sulla gara, e infatti si legge anche a
     centralina spenta. Il numero grande invece sta fermo finche' non parla
     lei. */
  setInterval(renderLink, 500);

  // PWA install + service worker
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }

  /* ---- «Aggiorna» ----------------------------------------------------------
   * La stessa fascia di tutte le pagine: compare se version.json pubblica per
   * questa app una versione diversa da APP_VERSION (il service worker non lo
   * mette in cache, apposta: una copia vecchia direbbe sempre «niente di nuovo»).
   * Ma qui ricaricare non basta: con la cache-first la pagina e i suoi file
   * arriverebbero di nuovo dalla cache. Si chiede al service worker di cercare la
   * versione nuova: quella scarica la sua cache, si attiva, prende la pagina
   * (controllerchange) e allora si ricarica. Se non c'è un service worker, o
   * non risponde entro qualche secondo, si ricarica e basta. */
  function reloadFresh() {
    let fatto = false;
    const vai = () => { if (!fatto) { fatto = true; location.reload(); } };
    if (!('serviceWorker' in navigator) || !navigator.serviceWorker.controller) { vai(); return; }
    navigator.serviceWorker.addEventListener('controllerchange', vai);
    navigator.serviceWorker.getRegistration().then((r) => r && r.update()).catch(vai);
    setTimeout(vai, 5000);
  }
  const updBtn = $('updBtn');
  if (updBtn) updBtn.addEventListener('click', reloadFresh);
  fetch('../version.json?_=' + Date.now(), { cache: 'no-store' })
    .then((r) => r.json())
    .then((j) => {
      const pub = j.apps && j.apps['ds200-ds300'];
      if (pub && pub !== APP_VERSION && $('upd')) $('upd').hidden = false;
    })
    .catch(() => {});
  let deferredPrompt = null;
  let installHintShown = false;
  function showInstallHint() {
    if (!deferredPrompt) return;
    installHintShown = true;
    els.installHint.innerHTML = '<a href="#" id="installBtn"></a>';
    const b = $('installBtn');
    b.textContent = t('install');
    b.addEventListener('click', async (ev) => {
      ev.preventDefault();
      deferredPrompt.prompt();
      await deferredPrompt.userChoice;
      deferredPrompt = null;
      installHintShown = false;
      els.installHint.textContent = '';
    });
  }
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    showInstallHint();
  });
})();

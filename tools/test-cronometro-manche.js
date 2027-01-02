/* Test end-to-end della gara a manche nel Cronometro web (0.9.0).
 *
 *   cd web && python3 -m http.server 8099 &
 *   NODE_PATH=/opt/node22/lib/node_modules node tools/test-cronometro-manche.js
 *
 * Le regole (scadere, tolleranza, frazione, proiezioni, rinumerazione) le prova
 * web/cronometro/manche.test.js da riga di comando. Qui si guarda quello che lì
 * non si vede, con `page.clock` (il tempo lo comanda il test):
 *   - le impostazioni: i campi della modalità (`data-opzione`), quanto dura
 *     tutto, l'intervallo che sparisce con una manche sola, la descrizione e la
 *     nota sul Blocco automatico; col DS200 la modalità non c'è (spenta, col suo
 *     perché) e tornando alla simulazione torna la preferenza; un `cfg.mode` che
 *     non esiste non fa cadere la pagina;
 *   - con la simulazione: la striscia (il tempo che resta, l'ultimo minuto in
 *     ambra, gli ultimi dieci secondi rovesciati, «Tempo!» nella tolleranza col
 *     «Via!» spento), la classifica della manche e l'esito, la riga
 *     dell'intervallo, «Via!» della manche dopo, la fine gara col vincitore, una
 *     bandiera per manche e nessuna in più alla fine, la voce, il CSV con la
 *     virgola della lingua, la conferma di Azzera, il menu dei sistemi spento a
 *     serie aperta (anche scollegati), Disconnetti e Connetti fra le manche (i
 *     totali segnati «~»), Stop a metà manche che chiude tutta la gara;
 *   - ⭐ la pagina in secondo piano (decisione dell'utente del 27/12/2026): in una
 *     manche che corre la manche va in pausa da sola, con la riga che dice
 *     perché, e riparte solo con «Riprendi»; durante le luci della manche dopo
 *     si torna all'intervallo (la gara resta aperta); nel GP e in pratica non
 *     cambia niente;
 *   - col dongle finto (quello di test-cronometro-oxigen.js): allo scadere lo
 *     STOP anche con «A fine gara: Gara libera», il giro arrivato nella
 *     tolleranza che conta e quello dopo che no, «Via!» della manche dopo (STOP,
 *     luci, GARA, giri da 1 rinumerati), la pausa automatica che arriva al dongle
 *     (PAUSA) e la ripresa solo con «Riprendi», alla fine STOP e poi lo stato di
 *     «A fine gara», Stop durante le luci della manche dopo, il dongle staccato
 *     a metà manche;
 *   - cinque lingue e 320 px senza scorrere di lato;
 *   - ⭐ «Fra le manche: Pausa» (di serie), contro la pista finta che tiene i
 *     tempi (tools/oxigen-finto.js, dentro la pagina): la prova in pista del
 *     01/01/2027 rifatta. Allo scadere PAUSA e mai STOP fra le manche, le luci
 *     della manche dopo in PAUSA, GARA al verde; un'auto ferma poco prima della
 *     linea che passa 150 ms dopo il verde ha il giro 1 della manche, e LO SI
 *     VEDE: la cella dei giri si accende, «ultimo giro» dice «—» con «senza
 *     tempo» (non il tempo della manche prima), il totale sale di uno, e il
 *     registro lo dice; Stop durante le luci lascia le auto in PAUSA; STOP solo a
 *     gara chiusa; l'opzione «Fra le manche» con la sua nota, in cinque lingue; e
 *     nel GP il primo giro dopo «Riprendi» conta ma non ha tempo.
 *     La sezione di prima («OXIGEN: SCADERE…») gira con «Fra le manche: Stop
 *     (come prima)», così com'era.
 * Nessun hardware.
 */
const path = require('path');
const { chromium } = require('playwright');
/* Le due viste del cronometro: ogni azione su un controllo apre prima la vista
   (tabellone o sezione delle impostazioni) che lo contiene. Chi LEGGE la pagina
   dice da quale vista: V.tabellone(page), V.impostazioni(page, sezione). */
const V = require('./cronometro-viste');
const BASE = process.env.BASE || 'http://localhost:8099';
let fail = 0;
const ok = (c, m) => { console.log((c ? '  ✅ ' : '  ❌ ') + m); if (!c) fail++; };
const hex = a => a.map(x => x.toString(16).padStart(2, '0')).join(' ');

/* Dati di un'auto, 13 byte, come li manda il dongle (vedi test-cronometro-oxigen.js). */
function rec({ id, laps = 0, cnt = 0, trig = 0x80 | 40, ver = 0x12, b0 = 0x80, b9 = 0, t = 0 }) {
  return [b0 | 0x80, id, (cnt >> 8) & 255, cnt & 255, 0, laps & 255, (laps >> 8) & 255, trig, ver, b9,
          (t >> 16) & 255, (t >> 8) & 255, t & 255];
}
const VERSION = [0x04, 0x0f, 0x00, 0x00, 0x00];   // dongle 4.15
const st = b => b[0] & 0x1f;                       // stato gara: bit 0..4 del byte 0
const STOP = 0x01, RUN = 0x03, PAUSE = 0x04, FREE = 0x0f;
const BANDIERA = 784;                              // la prima nota della bandiera (suoni.js)

/* Gira NELLA PAGINA (addInitScript la serializza): `cfg` arriva come argomento.
   Un AudioContext finto registra gli oscillatori, una sintesi vocale finta le
   frasi, una porta seriale finta quello che si manda al dongle. Il CSV lo si
   prende al volo da URL.createObjectURL. */
function finti(cfg) {
  window.__osc = []; window.__detto = []; window.__sent = []; window.__csv = null;
  class Param { constructor(v) { this.value = v; } setValueAtTime(v) { this.value = v; return this; }
    linearRampToValueAtTime() { return this; } exponentialRampToValueAtTime() { return this; } }
  class Nodo { connect() {} disconnect() {} }
  class AC {
    constructor() { this.state = 'running'; this.sampleRate = 44100; this.destination = new Nodo(); }
    get currentTime() { return performance.now() / 1000; }
    resume() { return Promise.resolve(); }
    createGain() { const n = new Nodo(); n.gain = new Param(1); return n; }
    createOscillator() {
      const n = new Nodo(); n.type = 'sine'; n.frequency = new Param(440);
      n.start = () => window.__osc.push({ f: n.frequency.value, tipo: n.type });
      n.stop = () => {};
      return n;
    }
    createBuffer() { return {}; }
    createBufferSource() { const n = new Nodo(); n.start = () => {}; return n; }
  }
  window.AudioContext = AC;
  try { delete window.webkitAudioContext; } catch (e) {}
  Object.defineProperty(window, 'speechSynthesis', {
    configurable: true,
    value: {
      pending: false, speaking: false, paused: false, getVoices: () => [], cancel() {}, resume() {},
      speak(u) {
        if (u.volume === 0 && !u.text) return;
        window.__detto.push(String(u.text));
        setTimeout(() => { if (u.onstart) u.onstart({}); if (u.onend) u.onend({}); }, 0);
      }
    }
  });
  window.SpeechSynthesisUtterance = function (t) { this.text = t; this.volume = 1; };
  let ctrl = null;
  const fake = {
    _rs: null,
    async open() { this._rs = new ReadableStream({ start(c) { ctrl = c; } }); },
    async close() {}, async setSignals() {},
    getInfo() { return { usbVendorId: 0x1fee, usbProductId: 0x0002 }; },
    get writable() { return { getWriter: () => ({ async write(b) { window.__sent.push([...b]); }, releaseLock() {} }) }; },
    get readable() { return this._rs; },
  };
  window.__push = arr => ctrl && ctrl.enqueue(new Uint8Array(arr));
  window.__stacca = () => { const c = ctrl; fake._rs = null; ctrl = null; c.close(); };
  /* La pista finta che tiene i tempi (tools/oxigen-finto.js, caricato prima di
     questo script quando il test la chiede con window.__PISTA): i frame che la
     pagina scrive vanno ai controller finti, e i loro dati tornano alla pagina
     ogni ~300 ms per auto, come dal dongle vero.
     ⭐ La pista nasce all'APERTURA della porta, non qui. Questo script gira
     prima che page.clock metta i suoi timer: un setInterval creato qui è quello
     VERO, e la pista andava avanti col tempo vero mentre la pagina andava col
     tempo finto. Con Playwright 1.63 tornava lo stesso per caso (runFor
     costava qualche millisecondo vero per timer, e il tempo vero gli stava
     dietro); dalla 1.66 runFor è dieci volte più svelto, i dati della pista
     arrivavano alla pagina a blocchi, con secondi di ritardo, e nella CI 23
     controlli fallivano. All'apertura della porta `setInterval` e `Date.now`
     sono quelli finti: la pista segue l'orologio della pagina, al millisecondo. */
  if (window.__PISTA && window.OXFINTO) {
    let pista = null;
    const avvia = () => {
      if (pista) return;
      pista = window.OXFINTO.pista(Object.assign({ t0: Date.now() }, window.__PISTA));
      (window.__PISTA.auto || [1]).forEach((id) => pista.auto(id, {}));
      window.__pista = pista;
      setInterval(() => { if (!ctrl) return; pista.fino(Date.now()).forEach((d) => ctrl.enqueue(new Uint8Array(d.bytes))); }, 5);
    };
    window.__passa = (id, fra) => pista.passaggio(id, Date.now() + fra);
    const apri = fake.open.bind(fake);
    fake.open = async function () { avvia(); return apri(); };
    Object.defineProperty(fake, 'writable', { get: () => ({ getWriter: () => ({
      async write(b) {
        window.__sent.push([...b]);
        if (b[0] === 0x06) { if (ctrl) ctrl.enqueue(new Uint8Array(window.OXFINTO.VERSIONE[window.__PISTA.variante || '4.15'])); return; }
        pista.frame([...b], Date.now());
      }, releaseLock() {} }) }) });
  }
  Object.defineProperty(navigator, 'serial', { configurable: true, value: { async requestPort() { return fake; }, addEventListener() {} } });
  const crea = URL.createObjectURL.bind(URL);
  URL.createObjectURL = (b) => { if (b && b.type === 'text/csv') b.text().then((t) => { window.__csv = t; }); return crea(b); };
  /* La pagina in secondo piano, finta: document.hidden e l'evento. */
  window.__nascondi = (v) => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => v });
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (v ? 'hidden' : 'visible') });
    document.dispatchEvent(new Event('visibilitychange'));
  };
  if (!sessionStorage.getItem('__pulito')) {
    localStorage.clear();
    localStorage.setItem('lang', 'it');
    localStorage.setItem('cronometro.cfg', JSON.stringify(cfg));
    sessionStorage.setItem('__pulito', '1');
  }
}

/* Gli strumenti di una pagina. */
function strumenti(page) {
  const run = ms => page.clock.runFor(ms);
  /* lo spazio fisso di «Manche 2 di\u00a03» (va a capo dopo il numero della manche, non
     prima del totale) conta come uno spazio */
  const txt = async s => (await page.locator(s).innerText()).replace(/\u00a0/g, ' ');
  const stato = () => txt('#stateVal');
  const vis = s => page.locator(s).isVisible();
  const intestazione = () => page.evaluate(() => [...document.querySelectorAll('#boardHead th')].map(t => t.textContent.trim()));
  /* La classifica: per ogni riga il nome (prima riga della cella) e le celle per classe. */
  const tabella = () => page.evaluate(() => [...document.querySelectorAll('#board tr')].map(tr => {
    const r = { pos: tr.children[0].innerText.trim(), who: tr.querySelector('.nome').textContent.trim(),
                gap: (tr.querySelector('.gap') || {}).textContent || '', varia: (tr.querySelector('.var') || {}).textContent || '' };
    tr.querySelectorAll('td.num').forEach(td => { r[td.classList[0]] = td.innerText.trim(); });
    return r;
  }));
  const osc = () => page.evaluate(() => window.__osc.slice());
  const bandiere = async () => (await osc()).filter(o => o.f === BANDIERA && o.tipo === 'triangle').length;
  const detto = () => page.evaluate(() => window.__detto.slice());
  const logTxt = () => page.evaluate(() => document.getElementById('log').textContent);
  const nascondi = v => page.evaluate(x => window.__nascondi(x), v);
  const csv = async () => {
    await page.evaluate(() => { window.__csv = null; });
    await page.click('#csv');
    for (let i = 0; i < 20 && !(await page.evaluate(() => window.__csv)); i++) await run(20);
    return page.evaluate(() => window.__csv);
  };
  /* in ogni vista: il tabellone e le sezioni delle impostazioni */
  const largo = async () => { const m = await V.largo(page); return m.doc <= m.cli; };
  /* Cambiare la finestra e aspettare che la classifica si rimisuri. ⚠️ Le misure le rifà
     un requestAnimationFrame chiesto dal `resize` e dal ResizeObserver, che arrivano col
     tempo VERO, mentre page.clock ferma anche requestAnimationFrame: aspettare il tempo
     vero perché arrivino, poi far avanzare l'orologio, due volte (la prima misura ne
     chiede un'altra). Con un runFor subito, su una macchina lenta la classifica era ancora
     quella misurata a 1180 px (516 px di documento a 320, con la CPU rallentata), e «la
     pagina non scorre di lato» falliva una volta ogni tanto, nella CI. L'orologio finto
     avanza in tutto di `ms`, come prima. */
  const ridimensiona = async (width, height, ms) => {
    await page.setViewportSize({ width, height });
    for (let k = 0; k < 2; k++) { await page.waitForTimeout(150); await run(50); }
    if (ms > 100) await run(ms - 100);
  };
  return { run, txt, stato, vis, intestazione, tabella, osc, bandiere, detto, logTxt, nascondi, csv, largo, ridimensiona };
}

(async () => {
  const browser = await chromium.launch();
  V.segui(browser);
  const errors = [];
  const nuovaPagina = async (cfg, viewport, pista) => {
    const ctx = await browser.newContext({ viewport: viewport || { width: 1180, height: 820 } });
    const page = await ctx.newPage();
    page.on('pageerror', e => errors.push(String(e)));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    if (pista) {
      await page.addInitScript({ path: path.join(__dirname, 'oxigen-finto.js') });
      await page.addInitScript(o => { window.__PISTA = o; }, pista);
    }
    await page.addInitScript(finti, cfg);
    await page.clock.install();
    await page.goto(BASE + '/cronometro/', { waitUntil: 'networkidle' });
    await page.clock.runFor(300);
    return { ctx, page };
  };

  /* =====================================================================
     A. LA SIMULAZIONE (a 1×, «Subito»: il via lo dà il motore)
     ===================================================================== */
  const CFG_SIM = { sys: 'sim', mode: 'manche', slots: [1, 2, 3, 4], tts: true,
                    manche: { n: 2, durataMs: 30000, intervalloMs: 30000 }, opts: { sim: { speed: 1, semaforo: 0 } } };
  let { ctx, page } = await nuovaPagina(CFG_SIM);
  let T = strumenti(page);

  console.log('\n== IMPOSTAZIONI ==');
  ok((await page.inputValue('#mode')) === 'manche', 'la modalità salvata: gara a manche');
  ok((await page.evaluate(() => [...document.querySelectorAll('#mode option')].map(o => o.value + (o.disabled ? '-' : '')).join())) === 'pratica,gp,manche',
     'col la simulazione si possono scegliere tutte e tre');
  const opzioniVisibili = () => page.evaluate(() => [...document.querySelectorAll('label[data-opzione]')].filter(e => !e.hidden).map(e => e.getAttribute('data-opzione')).join());
  ok((await opzioniVisibili()) === 'mancheN,mancheMin,intervalloMin', 'i campi della modalità (data-opzione): ' + await opzioniVisibili());
  ok(!(await T.vis('#lapsFld')), 'niente casella dei giri');
  ok((await page.inputValue('#mancheN')) === '2' && (await page.inputValue('#mancheMin')) === '0.5' && (await page.inputValue('#intervalloMin')) === '0.5',
     'i campi dalla preferenza salvata: 2 manche da 0,5 min, intervallo 0,5');
  ok((await T.txt('#mancheSum')) === "2 manche da 0,5 min, intervallo di 0,5 min: circa 2 min in tutto. L'intervallo è solo indicativo: la manche dopo parte con «Via!».",
     'quanto dura tutto, con la virgola della lingua: ' + await T.txt('#mancheSum'));
  ok(/restano lì/.test(await T.txt('#modeDesc')) && /Stop/.test(await T.txt('#modeDesc')), 'la descrizione della modalità sotto il menu: ' + (await T.txt('#modeDesc')).slice(0, 60) + '…');
  ok(/Blocco automatico/.test(await page.locator('p[data-i18n="setup.mancheLock"]').innerText()) && await T.vis('p[data-i18n="setup.mancheLock"]'),
     'la nota sul Blocco automatico «Mai»');
  await page.fill('#mancheN', '1'); await page.locator('#mancheN').dispatchEvent('change'); await T.run(50);
  ok(!(await T.vis('#intervalloFld')) && /Una manche sola da 0,5 min/.test(await T.txt('#mancheSum')),
     'con una manche sola niente intervallo: ' + await T.txt('#mancheSum'));
  await page.fill('#mancheMin', '61'); await page.locator('#mancheMin').dispatchEvent('change'); await T.run(50);
  ok((await page.inputValue('#mancheMin')) === '4', 'una durata fuori dai limiti torna quella di serie (4 min)');
  await page.fill('#mancheN', '2'); await page.locator('#mancheN').dispatchEvent('change');
  await page.fill('#mancheMin', '0.5'); await page.locator('#mancheMin').dispatchEvent('change'); await T.run(50);
  ok((await page.inputValue('#mancheMin')) === '0.5' && await T.vis('#intervalloFld'), 'di nuovo 2 manche da 0,5 min, con l\'intervallo');
  ok(await page.locator('#annunci input[data-voce="minuto"]').isChecked(), 'la casella «Un minuto alla fine», accesa di serie');
  await page.selectOption('#sys', 'ds200'); await T.run(50);
  ok(!(await T.vis('#mode')), 'col DS200 il menu delle modalità non c\'è (la gara la programma la centralina)');
  const optManche = await page.evaluate(() => { const o = document.querySelector('#mode option[value="manche"]'); return { off: o.disabled, t: o.textContent }; });
  ok(optManche.off && /solo coi sistemi che comandano la gara/.test(optManche.t), 'e la gara a manche è spenta, col suo perché: ' + optManche.t);
  ok(!(await T.vis('label[data-opzione="mancheN"]')), 'niente campi delle manche');
  await page.selectOption('#sys', 'sim'); await T.run(50);
  ok((await page.inputValue('#mode')) === 'manche' && await T.vis('label[data-opzione="mancheN"]'), 'tornando alla simulazione torna la preferenza: la gara a manche');
  await T.ridimensiona(320, 700, 200);
  ok(await T.largo(), '320 px con le impostazioni della gara a manche: la pagina non scorre di lato');
  await T.ridimensiona(1180, 820, 200);

  console.log('\n== PRIMA DEL VIA ==');
  ok(/Restano/i.test(await T.txt('#targetLbl')) && (await T.txt('#targetVal')) === '0:30' && /^Manche 1 di 2$/.test(await T.txt('#toGo')),
     'la cella guida: il tempo di una manche, e quale manche nella nota → ' + (await T.txt('#guida')).replace(/\n/g, ' · '));
  ok((await page.getAttribute('#guida', 'class')).includes('intera') && /^Stato$/i.test(await T.txt('#stateBox > span')),
     'la nota col numero della manche resta intera (cede prima «Restano»), e lo stato torna «Stato»');
  ok((await page.getAttribute('#race', 'data-vista')) === 'manche', 'la vista della manche');

  console.log('\n== MANCHE 1 ==');
  await page.click('#connect'); await T.run(100);
  await page.click('#start'); await T.run(100);
  ok(/In gara/.test(await T.stato()) && /^Manche 1 di 2$/.test(await T.txt('#toGo')), 'in gara: ' + (await T.txt('#toGo')) + ' · ' + await T.stato());
  ok((await T.detto()).includes('Via!, manche 1 di 2'), 'la voce: «Via!, manche 1 di 2»');
  ok(await page.locator('#sys').isDisabled() && await page.locator('#mode').isDisabled() && await page.locator('#mancheN').isDisabled(),
     'a serie aperta sistema, modalità e campi delle manche spenti');
  let h = await T.intestazione();
  ok(h.join('|') === 'Pos|Guidatore|Giri manche|Ultimo giro|A fine manche|Migliore|Benzina', 'le colonne della manche 1 (niente totale): ' + h.join('|'));
  await T.run(14000);
  ok((await page.getAttribute('#guida', 'class')).includes('minuto') && /^0:1[56]$/.test(await T.txt('#targetVal')),
     'nell\'ultimo minuto le cifre in ambra: ' + await T.txt('#targetVal'));
  let t1 = await T.tabella();
  ok(t1.length === 4 && t1.every(r => /^\d+$/.test(r.laps)), 'i giri della manche: ' + t1.map(r => r.laps).join(', '));
  /* Pausa: il tempo che resta sta fermo */
  await page.click('#pause'); await T.run(100);
  const fermo = await T.txt('#targetVal');
  await T.run(3000);
  ok(/In pausa/.test(await T.stato()) && (await T.txt('#targetVal')) === fermo, 'in pausa il tempo che resta sta fermo: ' + fermo);
  await page.click('#pause'); await T.run(100);
  await T.run(6500);
  ok((await page.getAttribute('#guida', 'class')).includes('dieci') && !(await page.getAttribute('#guida', 'class')).includes('minuto'),
     'negli ultimi dieci secondi la cella rovesciata (`dieci`): ' + await T.txt('#targetVal'));
  /* la stima c'è quando c'è un ritmo (due giri col tempo; il primo passaggio
     della manche non ha tempo): prima «—» */
  await T.run(7000);
  t1 = await T.tabella();
  ok(t1.some(r => /^→\d+$/.test(r.stima)) && t1.every(r => /^(→\d+|—)$/.test(r.stima)),
     'la stima a fine manche, intera («→N», «—» finché non c\'è un ritmo): ' + t1.map(r => r.stima).join(', '));
  ok(await T.bandiere() === 0, 'nessuna bandiera prima dello scadere');
  await T.run(2300);
  ok((await T.txt('#targetVal')) === 'Tempo!' && /^Manche 1 di 2$/i.test(await T.txt('#targetLbl')) && /Intervallo/.test(await T.stato()),
     'allo scadere «Manche 1 di 2 · Tempo!» e «Intervallo»: ' + (await T.txt('#guida')).replace(/\n/g, ' · '));
  ok(await page.locator('#start').isDisabled(), 'nel secondo di tolleranza «Via!» è spento');
  ok(await T.bandiere() === 1, 'la bandiera suona allo scadere, una volta');
  await T.run(1200);

  console.log('\n== FRA LE MANCHE ==');
  ok((await page.getAttribute('#race', 'data-vista')) === 'esito', 'l\'esito');
  h = await T.intestazione();
  ok(h.join('|') === 'Pos|Guidatore|Totale|Manche 1|A fine gara|Migliore|Benzina', 'le colonne dell\'esito: ' + h.join('|'));
  let es = await T.tabella();
  ok(es.every(r => /^~?\d+,\d$/.test(r.tot)), 'il totale con un decimale e la virgola: ' + es.map(r => r.tot).join(', '));
  ok(es.every(r => /^\d+ P\d/.test(r.mch)) && es[0].mch.includes('P') && /1° nella manche/.test(es.map(r => r.mch).join()),
     'i giri della manche col posto («P1», e a parole): ' + es.map(r => r.mch.split('\n')[0]).join(', '));
  ok(es.every(r => /^→\d+$/.test(r.fin)), 'la proiezione a fine gara, intera e con la freccia («~» vuol dire solo «incerto»): ' + es.map(r => r.fin).join(', '));
  ok(es.slice(1).every(r => /^\+\d+,\d giri$/.test(r.gap)), 'il distacco in giri con un decimale: ' + es.slice(1).map(r => r.gap).join(', '));
  /* il distacco è la differenza dei totali COME SI VEDONO (troncati al decimo) */
  const dec1 = (x) => Number(x.replace(/^~/, '').replace(',', '.'));
  ok(es.slice(1).every(r => Math.abs(Number(r.gap.match(/[\d,]+/)[0].replace(',', '.')) - (dec1(es[0].tot) - dec1(r.tot))) < 0.05),
     'e torna coi totali a video: ' + es.map(r => r.tot + (r.gap ? ' ' + r.gap : '')).join(' · '));
  ok(/Lascia le auto dove si sono fermate/.test(await T.txt('#mancheNote')), 'la riga dell\'intervallo: ' + (await T.txt('#mancheNote')).slice(0, 50) + '…');
  ok(/^Intervallo$/i.test(await T.txt('#targetLbl')) && /^0:2\d$/.test(await T.txt('#targetVal')) && /poi manche 2/.test(await T.txt('#toGo')),
     'la cella guida conta l\'intervallo: ' + (await T.txt('#guida')).replace(/\n/g, ' · '));
  ok((await T.detto()).some(x => /^Fine manche 1, in testa /.test(x)), 'la voce: ' + (await T.detto()).filter(x => /Fine manche/.test(x)).join(' | '));
  ok(!(await page.locator('#start').isDisabled()) && await page.locator('#pause').isDisabled() && !(await page.locator('#stop').isDisabled()),
     '«Via!» acceso, Pausa spenta, Stop acceso');
  let c = await T.csv();
  let righe = (c || '').split('\n');
  ok(righe[0] === 'pos;guidatore;posto;totale;manche_1;manche_2;frazione_finale;giri;migliore_ms', 'il CSV della gara a manche: ' + righe[0]);
  ok(/^1;[^;]*;\d;\d+,\d;\d+;;-?\d+,\d;\d+;\d+$/.test(righe[1] || ''), 'una riga, coi decimali con la virgola e la manche 2 ancora vuota: ' + righe[1]);
  /* Azzera chiede conferma, perché le manche corse si perdono */
  let dialogo = null;
  page.once('dialog', d => { dialogo = d.message(); d.dismiss(); });
  await page.click('#reset'); await T.run(100);
  ok(/manche già corse/.test(dialogo || '') && (await page.getAttribute('#race', 'data-vista')) === 'esito', 'Azzera chiede conferma; con «Annulla» resta tutto: ' + dialogo);
  /* Disconnetti fra le manche: non interrompe niente, e il menu dei sistemi resta spento */
  await page.click('#connect'); await T.run(200);
  ok(/Intervallo/.test(await T.stato()) && await page.locator('#sys').isDisabled(), 'Disconnetti fra le manche: si resta all\'intervallo, e il menu dei sistemi resta spento');
  await T.run(30000);
  ok(/^Manche 2 di 2$/i.test(await T.txt('#targetLbl')) && /premi Via!/.test(await T.txt('#targetVal')) && (await page.getAttribute('#guida', 'class')).includes('ultimo'),
     'finito l\'intervallo «Manche 2 di 2 · premi Via!», in ambra: la manche non parte da sola');
  await page.click('#connect'); await T.run(200);
  ok(/manche 2: il sistema si è ricollegato/.test(await T.txt('#mancheNote')), 'ricollegati fra le manche: da qui i totali sono una stima → ' + (await T.txt('#mancheNote')).slice(-90));

  console.log('\n== MANCHE 2 E FINE GARA ==');
  await page.click('#start'); await T.run(100);
  ok(/^Manche 2 di 2$/.test(await T.txt('#toGo')) && /In gara/.test(await T.stato()), 'manche 2: ' + await T.txt('#toGo'));
  ok((await T.detto()).includes('Via!, manche 2 di 2'), 'la voce: «Via!, manche 2 di 2»');
  h = await T.intestazione();
  ok(h.join('|') === 'Pos|Guidatore|Giri manche|Totale|Ultimo giro|A fine manche|Migliore|Benzina', 'dalla manche 2 il totale: ' + h.join('|'));
  await T.run(15000);
  t1 = await T.tabella();
  ok(t1.every(r => Number(r.tot) >= Number(r.laps)), 'il totale non è mai meno dei giri della manche: ' + t1.map(r => r.laps + '/' + r.tot).join(', '));
  await T.run(16300);
  ok(/Finita/.test(await T.stato()), 'allo scadere dell\'ultima: ' + await T.stato());
  ok(/Vince/i.test(await T.txt('#targetLbl')) && /🏁/.test(await T.txt('#targetVal')), 'nella striscia «Vince · 🏁 …»: ' + await T.txt('#targetVal'));
  h = await T.intestazione();
  ok(h.join('|') === 'Pos|Guidatore|Totale|Manche 2|Migliore|Benzina', 'l\'esito finale, senza «A fine gara»: ' + h.join('|'));
  es = await T.tabella();
  ok(es.every(r => r.tot.startsWith('~')), 'dalla manche 2 (ricollegati) i totali hanno «~»: ' + es.map(r => r.tot).join(', '));
  await T.run(1500);
  ok(await T.bandiere() === 2, 'una bandiera per manche, e nessuna in più alla fine: ' + await T.bandiere());
  ok((await T.detto()).some(x => /^Vince .*!$/.test(x)), 'la voce: ' + (await T.detto()).filter(x => /Vince/.test(x)).join(' | '));
  c = await T.csv(); righe = c.split('\n');
  ok(righe.length === 5 && righe.slice(1).every(r => /^\d;[^;]*;\d;\d+,\d;\d+;\d+;-?\d+,\d;\d+;\d+$/.test(r)), 'il CSV finale, con le due manche: ' + righe[1]);
  const somma = righe.slice(1).every(r => { const x = r.split(';'); return Number(x[4]) + Number(x[5]) === Number(x[7]); });
  ok(somma, 'nel CSV i giri delle manche fanno i giri totali');
  await page.selectOption('#lang', 'en'); await T.run(200);
  c = await T.csv(); righe = c.split('\n');
  ok(righe[0] === 'pos;driver;place;total;heat_1;heat_2;final_fraction;laps;best_ms' && /^\d;[^;]*;\d;\d+\.\d;/.test(righe[1]),
     'in inglese: intestazione inglese e il punto decimale → ' + righe[1]);
  /* le cinque lingue: la striscia e la classifica senza chiavi grezze, e a 320 px niente scorrimento */
  for (const l of ['it', 'en', 'es', 'fr', 'de']) {
    await page.selectOption('#lang', l); await T.run(150);
    const body = await page.locator('#race').innerText();
    ok(!/\b(info|hdr|tbl|note|state|mode)\.[a-zA-Z]/.test(body) && (await T.intestazione()).length === 6, l + ': esito senza chiavi grezze → ' + (await T.intestazione()).slice(2, 4).join(' | '));
  }
  await page.selectOption('#lang', 'it'); await T.run(150);
  await T.ridimensiona(320, 700, 300);
  ok(await T.largo(), '320 px con l\'esito: la pagina non scorre di lato');
  await T.ridimensiona(1180, 820, 300);

  console.log('\n== STOP A METÀ MANCHE: FINISCE LA GARA ==');
  await page.click('#reset'); await T.run(200);
  ok(/In attesa/.test(await T.stato()) && !(await page.locator('#sys').isDisabled()) === false, 'Azzera a gara finita, senza conferma');
  await page.evaluate(() => { window.__osc = []; window.__detto = []; });
  await page.click('#start'); await T.run(10000);
  await page.click('#stop'); await T.run(1200);
  ok(/Finita/.test(await T.stato()) && (await page.getAttribute('#race', 'data-vista')) === 'esito' && /Vince/i.test(await T.txt('#targetLbl')),
     'Stop a metà manche chiude tutta la gara: ' + await T.stato() + ' · ' + await T.txt('#targetVal'));
  ok(await T.bandiere() === 1, 'e la bandiera suona (come nel GP)');

  console.log('\n== LA PAGINA IN SECONDO PIANO DURANTE UNA MANCHE ==');
  await page.click('#reset'); await T.run(200);
  await page.click('#start'); await T.run(5000);
  await T.nascondi(true); await T.run(100);
  ok(/In pausa/.test(await T.stato()), 'pagina nascosta: la manche va in pausa da sola → ' + await T.stato());
  ok(/La manche è in pausa: la pagina è andata in secondo piano/.test(await T.txt('#mancheNote')), 'e la riga sotto la classifica dice perché');
  ok(/la manche va in pausa/.test(await T.logTxt()), 'anche nel registro');
  const resta = await T.txt('#targetVal');
  await T.run(8000);
  await T.nascondi(false); await T.run(200);
  ok(/In pausa/.test(await T.stato()) && (await T.txt('#targetVal')) === resta, 'tornando alla pagina resta in pausa, col tempo fermo: ' + resta);
  ok(/Riprendi/.test(await T.txt('#pause')), 'e si riprende col pulsante «Riprendi»');
  await page.click('#pause'); await T.run(200);
  ok(/In gara/.test(await T.stato()) && !(await T.vis('#mancheNote')), '«Riprendi»: si riparte, e la riga se ne va');
  /* nel GP e in pratica non cambia niente */
  for (const m of ['gp', 'pratica']) {
    await page.click('#stop'); await T.run(1200);
    await page.click('#reset'); await T.run(200);
    await page.selectOption('#mode', m); await T.run(100);
    await page.click('#start'); await T.run(3000);
    const prima = await T.stato();
    await T.nascondi(true); await T.run(500);
    ok(/In gara/.test(prima) && /In gara/.test(await T.stato()), m + ': la pagina nascosta non mette in pausa niente → ' + await T.stato());
    await T.nascondi(false); await T.run(100);
  }
  await page.click('#stop'); await T.run(1200);
  await page.click('#reset'); await T.run(200);
  await page.selectOption('#mode', 'manche'); await T.run(100);
  await ctx.close();

  /* =====================================================================
     B. LE LUCI DELLA MANCHE DOPO (la simulazione col semaforo da 2 s)
     ===================================================================== */
  console.log('\n== LUCI DELLA MANCHE DOPO: STOP E PAGINA NASCOSTA ==');
  ({ ctx, page } = await nuovaPagina(Object.assign({}, CFG_SIM, { opts: { sim: { speed: 1, semaforo: 2 } } })));
  T = strumenti(page);
  await page.click('#connect'); await T.run(100);
  await page.click('#start'); await T.run(2100);
  ok(/In gara/.test(await T.stato()), 'manche 1 dopo le luci');
  await T.run(31300);
  ok(/Intervallo/.test(await T.stato()) && (await page.getAttribute('#race', 'data-vista')) === 'esito', 'fra le manche');
  await page.click('#start'); await T.run(300);
  ok(/Pronti/.test(await T.stato()) && await page.locator('#luci').isVisible(), 'le luci della manche 2 coprono l\'esito');
  ok(/Manche 2 di 2/i.test(await T.txt('#semProg')), 'e la banda dice quale manche parte: ' + await T.txt('#semLbl'));
  await T.nascondi(true); await T.run(100);
  ok(/Intervallo/.test(await T.stato()) && /partenza annullata/.test(await T.logTxt()),
     'pagina nascosta durante le luci: la partenza è annullata e si torna all\'intervallo (la gara resta aperta) → ' + await T.stato());
  await T.nascondi(false); await T.run(1500);
  await page.click('#start'); await T.run(300);
  ok(/Pronti/.test(await T.stato()), '«Via!» rifà le luci');
  await page.click('#stop'); await T.run(300);
  ok(/Intervallo/.test(await T.stato()), 'Stop durante le luci della manche 2: si torna all\'intervallo');
  await T.run(1500);
  let chiede = null;
  page.once('dialog', d => { chiede = d.message(); d.dismiss(); });
  await page.click('#stop'); await T.run(300);
  ok(/Chiudere la gara qui\? Le manche che restano \(1\)/.test(chiede || '') && /Intervallo/.test(await T.stato()),
     'Stop fra le manche chiede conferma (le manche che restano non si corrono più); con «Annulla» si resta all\'intervallo: ' + chiede);
  page.once('dialog', d => d.accept());
  await page.click('#stop'); await T.run(300);
  ok(/Finita/.test(await T.stato()), 'confermato, Stop fra le manche chiude la gara con le manche corse');
  await ctx.close();

  /* =====================================================================
     C. OXIGEN COL DONGLE FINTO
     ===================================================================== */
  console.log('\n== OXIGEN: SCADERE, TOLLERANZA, MANCHE DOPO ==');
  /* Questa sezione è quella della 0.10.1, così com'è: lì fra le manche si usava
     STOP, che ora è l'opzione «Fra le manche: Stop (come prima)». La strada di
     serie (la PAUSA) ha la sua sezione più sotto. */
  const CFG_OX = { sys: 'oxigen', mode: 'manche', slots: [1, 2], tts: true,
                   manche: { n: 2, durataMs: 30000, intervalloMs: 30000 }, opts: { oxigen: { semaforo: 2, fine: 'free', fraManche: 'stop' } } };
  ({ ctx, page } = await nuovaPagina(CFG_OX));
  T = strumenti(page);
  const push = async arr => { await page.evaluate(a => window.__push(a), arr); await T.run(30); };
  const sent = () => page.evaluate(() => window.__sent.slice());
  await page.click('#connect'); await T.run(200);
  await push(VERSION); await T.run(300);
  await push(rec({ id: 1 })); await push(rec({ id: 2 })); await T.run(150);
  await page.click('#start'); await T.run(2100);
  ok(/In gara/.test(await T.stato()), 'semaforo da 2 s, poi la manche 1');
  await push(rec({ id: 1, laps: 0 })); await push(rec({ id: 2, laps: 0 }));
  /* sei giri ciascuno, ~4,5 s l'uno */
  let n1 = 0, n2 = 0;
  for (let k = 1; k <= 6; k++) {
    await T.run(4400);
    n1++; await push(rec({ id: 1, laps: n1, cnt: 440 }));
    n2++; await push(rec({ id: 2, laps: n2, cnt: 446 }));
  }
  const allo = (await sent()).length;
  await T.run(30000 - 6 * 4460 + 100);           // poco dopo lo scadere
  let dopo = (await sent()).slice(allo);
  ok(/Intervallo/.test(await T.stato()) && dopo.some(b => st(b) === STOP), 'allo scadere lo STOP, anche con «A fine gara: Gara libera»: ' + dopo.map(b => hex(b.slice(0, 1))).join(' '));
  ok(!dopo.some(b => st(b) === FREE), 'e niente gara libera fra le manche');
  /* Il modulo del dongle passa ancora per 600 ms dallo STOP il giro appena
     chiuso, e il motore lo conta nella manche scaduta (la tolleranza: un giro
     per auto, entro un secondo); dopo, il dongle lo scarta («arrivato in Stop»). */
  n1++; await push(rec({ id: 1, laps: n1, cnt: 440 }));   // ~0,3 s dopo lo scadere: conta
  await T.run(1200);
  n2++; await push(rec({ id: 2, laps: n2, cnt: 446 }));   // ~1,5 s dopo: non conta più
  await T.run(300);
  es = await T.tabella();
  const auto1 = es.find(r => r.who === 'Auto 1'), auto2 = es.find(r => r.who === 'Auto 2');
  ok(auto1 && auto1.mch.startsWith('7 '), 'il giro arrivato nella tolleranza conta (auto 1: 7 giri nella manche) → ' + (auto1 && auto1.mch.split('\n')[0]));
  ok(auto2 && auto2.mch.startsWith('6 '), 'quello arrivato a 1,5 s no (auto 2: 6) → ' + (auto2 && auto2.mch.split('\n')[0]));
  ok(auto1 && /^~?6,9$/.test(auto1.tot), 'il totale dell\'auto 1: il giro della tolleranza conta, ma allo scadere era poco prima della linea (6,9) → ' + (auto1 && auto1.tot));

  console.log('\n== OXIGEN: «VIA!» DELLA MANCHE 2, GIRI DA 1 ==');
  let prima = (await sent()).length;
  await page.click('#start'); await T.run(100);
  let ora = (await sent()).slice(prima);
  ok(ora.length && st(ora[0]) === STOP && /Pronti/.test(await T.stato()), '«Via!» della manche 2: STOP e luci');
  await T.run(2000);
  ora = (await sent()).slice(prima);
  ok(ora.some(b => st(b) === RUN) && /In gara/.test(await T.stato()), 'al verde GARA');
  await push(rec({ id: 1, laps: 0 })); await push(rec({ id: 2, laps: 0 }));
  await T.run(1500);
  await push(rec({ id: 1, laps: 1, cnt: 150 }));
  await T.run(4400);
  await push(rec({ id: 1, laps: 2, cnt: 440 }));
  await T.run(200);
  t1 = await T.tabella();
  const a1 = t1.find(r => r.who === 'Auto 1');
  ok(a1 && a1.laps === '2' && a1.tot === '9', 'i giri da 1 del dongle rinumerati: auto 1, 2 giri della manche, 9 in tutto → ' + (a1 && a1.laps + '/' + a1.tot));

  console.log('\n== OXIGEN: LA PAGINA NASCOSTA METTE IN PAUSA ANCHE IL DONGLE ==');
  /* Dentro il gestore, senza far passare tempo: anche se l'ultimo frame (quello
     che si ripete ogni secondo) è partito da 10 ms. La pompa dei frame li tiene
     a 50 ms l'uno dall'altro, e prima la PAUSA aspettava il suo timer, che a
     pagina nascosta il browser rallenta. */
  prima = (await sent()).length;
  for (let k = 0; k < 400 && (await sent()).length === prima; k++) await T.run(5);
  await T.run(10);
  prima = (await sent()).length;
  await T.nascondi(true);
  ora = (await sent()).slice(prima);
  ok(/In pausa/.test(await T.stato()) && ora.some(b => st(b) === PAUSE),
     'PAUSA al dongle dentro il gestore, anche 10 ms dopo un frame: le auto si fermano → ' + ora.map(b => hex(b.slice(0, 1))).join(' '));
  await T.run(5000);
  await page.evaluate(() => { document.getElementById('raceNote').hidden = true; });
  await T.nascondi(false); await T.run(500);
  ora = (await sent()).slice(prima);
  ok(/In pausa/.test(await T.stato()) && !ora.some(b => st(b) === RUN), 'tornando alla pagina nessuna GARA: si resta in pausa');
  ok(await T.vis('#raceNote') && /la pagina è andata in secondo piano/.test(await T.txt('#raceNote')),
     'e lo dice anche in alto (sugli schermi bassi la riga sotto la classifica sta sotto i comandi)');
  prima = (await sent()).length;
  await page.click('#pause'); await T.run(300);
  ora = (await sent()).slice(prima);
  ok(/In gara/.test(await T.stato()) && ora.some(b => st(b) === RUN), '«Riprendi»: GARA');

  console.log('\n== OXIGEN: L\'ULTIMA MANCHE, POI «A FINE GARA» ==');
  prima = (await sent()).length;
  await T.run(30000);
  ora = (await sent()).slice(prima);
  const iStop = ora.findIndex(b => st(b) === STOP), iFree = ora.findIndex(b => st(b) === FREE);
  ok(/Finita/.test(await T.stato()) && iStop >= 0 && iFree > iStop, 'allo scadere dell\'ultima: prima lo STOP, poi la gara libera di «A fine gara» → ' + ora.map(b => hex(b.slice(0, 1))).join(' '));
  await page.click('#reset'); await T.run(300);

  console.log('\n== OXIGEN: STOP DURANTE LE LUCI DELLA MANCHE 2, DONGLE STACCATO ==');
  await page.click('#start'); await T.run(2100);
  await push(rec({ id: 1, laps: 0 }));
  await T.run(31300);
  ok(/Intervallo/.test(await T.stato()), 'fra le manche');
  prima = (await sent()).length;
  await page.click('#start'); await T.run(300);
  await page.click('#stop'); await T.run(300);
  ora = (await sent()).slice(prima);
  ok(/Intervallo/.test(await T.stato()) && !ora.some(b => st(b) === RUN || st(b) === FREE), 'Stop durante le luci: di nuovo fra le manche, le auto restano ferme');
  await page.click('#start'); await T.run(2100);
  ok(/In gara/.test(await T.stato()), 'manche 2');
  await T.run(5000);
  await page.evaluate(() => window.__stacca()); await T.run(300);
  ok(/Finita/.test(await T.stato()), 'il dongle staccato a metà dell\'ultima manche: la manche si chiude lì, e la gara finisce');
  ok(/il collegamento col dongle si è perso/.test(await T.txt('#mancheNote')), 'e da lì i totali sono una stima: ' + (await T.txt('#mancheNote')).slice(0, 80));
  ok(/Manche 2 chiusa a 0:0\d: il collegamento si è interrotto/.test(await T.logTxt()), 'nel registro: la manche chiusa a metà');
  await ctx.close();

  /* =====================================================================
     D. OXIGEN, «FRA LE MANCHE: PAUSA» (di serie), CONTRO LA PISTA FINTA
     ===================================================================== */
  console.log('\n== OXIGEN, PAUSA FRA LE MANCHE: LA PROVA IN PISTA DEL 01/01/2027 ==');
  const CFG_PAUSA = { sys: 'oxigen', mode: 'manche', slots: [2], tts: false,
                      manche: { n: 3, durataMs: 30000, intervalloMs: 30000 }, opts: { oxigen: { semaforo: 2 } } };
  for (const variante of ['4.15', '4.14']) {
    ({ ctx, page } = await nuovaPagina(CFG_PAUSA, null, { variante, auto: [2], fase: 120 }));
    T = strumenti(page);
    const sentP = () => page.evaluate(() => window.__sent.slice());
    const statiDa = async (da) => (await sentP()).slice(da).filter(b => b.length === 11).map(st).filter((x, i, a) => x !== a[i - 1]);
    const passa = (fra) => page.evaluate(f => window.__passa(2, f), fra);
    const rigaP = () => page.evaluate(() => {
      const tr = document.querySelector('#board tr');
      const c = k => tr.querySelector('td.' + k);
      return { laps: c('laps').innerText.trim(), tot: c('tot') ? c('tot').innerText.trim() : null, last: c('last').innerText.trim(),
               lastL: c('last').getAttribute('data-l'), classi: tr.className, etq: (tr.querySelector('.etq') || {}).textContent || '' };
    });
    await page.click('#connect'); await T.run(600);
    ok(/agganciato/.test(await T.txt('#sysState')), 'dongle ' + variante + ' finto agganciato: ' + await T.txt('#sysState'));
    await page.click('#start'); await T.run(2100);
    ok(/In gara/.test(await T.stato()), 'manche 1 dopo le luci');
    /* sette giri da 4 s, poi l'auto si ferma poco prima della linea */
    for (let k = 0; k < 7; k++) await passa(2900 + k * 4000);
    let daScadere = (await sentP()).length;
    await T.run(29000);
    daScadere = (await sentP()).length;
    await T.run(1000 + 150);
    let f = await statiDa(daScadere);
    ok(/Intervallo/.test(await T.stato()) && f.includes(PAUSE) && !f.includes(STOP),
       'allo scadere PAUSA, non STOP: ' + f.map(x => x.toString(16)).join(' '));
    await T.run(1300);
    es = await T.tabella();
    ok(es[0].mch.startsWith('7 ') && /^~?7,\d$/.test(es[0].tot), 'fra le manche: 7 giri nella manche 1, e il totale col pezzo di giro stimato → ' + es[0].tot);
    await T.run(3000);
    let daVia = (await sentP()).length;
    await page.click('#start'); await T.run(300);
    ok(/Pronti/.test(await T.stato()) && await page.locator('#luci').isVisible(), '«Via!» della manche 2: le luci');
    await T.run(1300);
    f = await statiDa(daVia);
    ok(!f.includes(STOP) && !f.includes(RUN) && f.every(x => x === PAUSE), 'durante le luci il dongle resta in PAUSA, niente STOP: ' + f.map(x => x.toString(16)).join(' '));
    await T.run(500);
    f = await statiDa(daVia);
    ok(/In gara/.test(await T.stato()) && f.includes(RUN) && !f.includes(STOP), 'al verde GARA: ' + f.map(x => x.toString(16)).join(' '));
    await T.run(120);
    let r0 = await rigaP();
    ok(r0.laps === '0' && r0.tot === '7', 'dopo il verde, prima del passaggio: 0 giri nella manche, 7 in tutto');
    /* l'auto taglia il traguardo 150 ms dopo il verde */
    await passa(0);
    let r1 = null;
    for (let k = 0; k < 40; k++) { await T.run(50); r1 = await rigaP(); if (r1.laps === '1') break; }
    ok(r1.laps === '1' && r1.tot === '8', '⭐ il passaggio di subito dopo il verde È il giro 1 della manche 2: giri manche 1, totale 8 → ' + r1.laps + '/' + r1.tot);
    ok(/\bnuovo\b/.test(r1.classi) && /\bst\b/.test(r1.classi), 'e lo si vede: la riga si accende sulla cella dei GIRI (`nuovo st`) → ' + r1.classi);
    const fondo = await page.evaluate(() => {
      const tr = document.querySelector('#board tr'), cs = e => getComputedStyle(e).backgroundColor;
      return { laps: cs(tr.querySelector('td.laps')), last: cs(tr.querySelector('td.last')), riga: cs(tr) };
    });
    ok(fondo.laps !== fondo.last && fondo.laps !== 'rgba(0, 0, 0, 0)', 'la cella dei giri ha il fondo acceso, quella dell\'ultimo giro no: ' + fondo.laps + ' / ' + fondo.last);
    ok(r1.last === '—' && /senza tempo/i.test(r1.lastL + ' ' + r1.etq),
       '«ultimo giro» non resta col tempo della manche prima: «—», con «senza tempo» → ' + r1.last + ' · ' + (r1.lastL || r1.etq));
    let reg = await T.logTxt();
    ok(/verde: fra le manche il dongle resta in pausa e non azzera i giri.*2 = 7/.test(reg), 'il registro, al verde: da dove si conta (auto 2 = 7)');
    ok(/Auto 2: primo passaggio della manche 2: conta come giro 1 della manche \(8 in tutto\), senza tempo/.test(reg),
       'il registro: il primo passaggio della manche 2 conta come giro 1, senza tempo');
    ok(!/il primo dato dopo il via/.test(reg), 'e nessuna riga sul «primo dato dopo il via»');
    /* il giro dopo ha il suo tempo */
    await passa(4000 - 200); await T.run(4000 + 1200);
    r1 = await rigaP();
    ok(r1.laps === '2' && r1.tot === '9' && /^0:0[34]\.\d\d$/.test(r1.last) && !/\bst\b/.test(r1.classi) && !/senza tempo/i.test(r1.lastL + r1.etq),
       'il giro dopo ha il suo tempo, e «senza tempo» se ne va → ' + r1.last + ' (' + r1.lastL + ')');
    /* la pagina nascosta: PAUSA al dongle, e alla ripresa il giro conta ma non ha tempo */
    let da = (await sentP()).length;
    await T.nascondi(true); await T.run(100);
    ok(/In pausa/.test(await T.stato()) && (await statiDa(da)).includes(PAUSE), 'pagina nascosta: PAUSA');
    await T.run(5000);
    await T.nascondi(false); await T.run(300);
    await page.click('#pause'); await T.run(200);
    await passa(800); await T.run(2200);
    r1 = await rigaP();
    ok(r1.laps === '3' && r1.last === '—' && /senza tempo/i.test(r1.lastL + ' ' + r1.etq), 'dopo «Riprendi» il primo giro conta (3) e non ha tempo (il controller non ferma il suo cronometro in pausa)');
    ok(/auto 2: giro 3, \d+ conteggi: conta, ma senza tempo/.test(await T.logTxt()), 'e il registro lo dice, coi conteggi ricevuti');
    /* lo scadere della manche 2, e Stop durante le luci della manche 3 */
    for (let k = 0; k < 400 && !/Intervallo/.test(await T.stato()); k++) await T.run(100);
    await T.run(2500);
    da = (await sentP()).length;
    await page.click('#start'); await T.run(400);
    await page.click('#stop'); await T.run(1500);
    f = await statiDa(da);
    ok(/Intervallo/.test(await T.stato()) && f.every(x => x === PAUSE), 'Stop durante le luci della manche 3: si torna all\'intervallo, e le auto restano in PAUSA (niente STOP) → ' + f.map(x => x.toString(16)).join(' '));
    await page.click('#start'); await T.run(2200);
    ok(/In gara/.test(await T.stato()) && /Manche 3 di 3/.test(await T.txt('#toGo')), '«Via!» di nuovo: manche 3');
    await passa(100); await T.run(1500);
    r1 = await rigaP();
    ok(r1.laps === '1', 'e il primo passaggio conta');
    da = (await sentP()).length;
    for (let k = 0; k < 400 && !/Finita/.test(await T.stato()); k++) await T.run(100);
    await T.run(500);
    f = await statiDa(da);
    ok(f.join() === [RUN, PAUSE, STOP].join(), 'all\'ultima manche: PAUSA allo scadere, e STOP solo a gara chiusa → ' + f.map(x => x.toString(16)).join(' '));
    ok(!/non è pronto|non arriv/.test(await T.txt('#raceNote').catch(() => '')), 'nessun avviso');
    await ctx.close();
  }

  console.log('\n== OXIGEN: L\'OPZIONE «FRA LE MANCHE», IN CINQUE LINGUE ==');
  ({ ctx, page } = await nuovaPagina(CFG_PAUSA));
  T = strumenti(page);
  {
    const sel = '#opt-oxigen-fraManche';
    ok((await page.inputValue(sel)) === 'pausa', 'di serie «Pausa»');
    const attese = { it: [/Fra le manche/, /dal prossimo scadere/, /Pausa/, /Stop \(come prima\)/], en: [/Between heats/, /from the next time-up/, /Pause/, /Stop \(as before\)/],
                     es: [/Entre mangas/, /desde el próximo fin de tiempo/, /Pausa/, /Stop \(como antes\)/], fr: [/Entre les manches/, /dès la prochaine fin du temps/, /Pause/, /Stop \(comme avant\)/],
                     de: [/Zwischen den Läufen/, /ab dem nächsten Zeitablauf/, /Pause/, /Stop \(wie bisher\)/] };
    for (const l of ['it', 'en', 'es', 'fr', 'de']) {
      await page.selectOption('#lang', l); await T.run(150);
      const x = await page.evaluate((q) => { const c = document.querySelector(q), lab = c.closest('label');
        return { et: lab.querySelector('span').textContent, voci: [...c.options].map(o => o.textContent) }; }, sel);
      ok(attese[l][0].test(x.et) && attese[l][1].test(x.et) && attese[l][2].test(x.voci[0]) && attese[l][3].test(x.voci[1]),
         l + ': «' + x.et + '» · ' + x.voci.join(' | '));
    }
    await page.selectOption('#lang', 'it'); await T.run(150);
    await page.evaluate((q) => { document.querySelector(q).closest('details').open = true; }, sel);   // sta fra le avanzate
    await page.selectOption(sel, 'stop'); await T.run(100);
    ok((await page.evaluate(() => JSON.parse(localStorage.getItem('cronometro.cfg')).opts.oxigen.fraManche)) === 'stop', 'la scelta «Stop (come prima)» si salva');
  }
  await ctx.close();

  console.log('\n== OXIGEN, GP: IL PRIMO GIRO DOPO «RIPRENDI» CONTA MA NON HA TEMPO ==');
  ({ ctx, page } = await nuovaPagina({ sys: 'oxigen', mode: 'gp', laps: 30, slots: [2], tts: true, opts: { oxigen: { semaforo: 2 } } }, null, { variante: '4.15', auto: [2], fase: 120 }));
  T = strumenti(page);
  {
    const passa = (fra) => page.evaluate(f => window.__passa(2, f), fra);
    const rigaG = () => page.evaluate(() => {
      const tr = document.querySelector('#board tr'), c = k => tr.querySelector('td.' + k);
      return { laps: c('laps').innerText.trim(), last: c('last').innerText.trim(), bst: c('bst').innerText.trim(), etq: (tr.querySelector('.etq') || {}).textContent || '', lastL: c('last').getAttribute('data-l') || '' };
    });
    await page.click('#connect'); await T.run(600);
    await page.click('#start'); await T.run(2100);
    for (let k = 0; k < 3; k++) await passa(3000 + k * 4000);
    await T.run(12500);
    const prima = await rigaG();
    ok(prima.laps === '3' && /^0:0[34]\.\d\d$/.test(prima.last), 'tre giri, l\'ultimo da 4 s: ' + prima.last);
    await page.click('#pause'); await T.run(20000);
    await page.click('#pause'); await T.run(200);
    const nDetto = (await T.detto()).length;
    await passa(1000); await T.run(2300);
    let g = await rigaG();
    ok(g.laps === '4' && g.last === '—' && /senza tempo/i.test(g.etq + ' ' + g.lastL) && g.bst === prima.bst,
       'il giro a cavallo della pausa conta (4) e non ha tempo: «—», «senza tempo», e il migliore resta ' + g.bst + ' (niente 26 secondi)');
    ok(!(await T.detto()).slice(nDetto).some(x => /giro 4/.test(x)), 'la voce lo tratta come gli altri giri senza tempo: non lo annuncia');
    /* un giro da 3,2 s (non 3,0 giusti: coi tempi veri del browser fra un comando e
       l'altro, un giro da 3000 ms esce 0:03.00 oppure 0:02.99) */
    await passa(1900); await T.run(3000);
    g = await rigaG();
    ok(g.laps === '5' && /^0:0[34]\.\d\d$/.test(g.last) && !/senza tempo/i.test(g.etq + g.lastL), 'il giro dopo ha di nuovo il suo tempo: ' + g.last);
  }
  await ctx.close();

  /* Il motore in pausa non conta, e il dato di un passaggio arriva fino a 0,9 s
     dopo: il giro chiuso poco prima della Pausa arriva a gara già in pausa. Il
     sistema lo tiene da parte e lo dà al motore a «Riprendi» (qui si prova con
     la pagina vera, che comanda prima il motore e poi il sistema). Il passaggio
     IN FRENATA di poco dopo la Pausa, arrivato oltre il secondo di tolleranza,
     nel GP resta scartato, come sempre; nella gara a manche (più sotto) conta. */
  console.log('\n== OXIGEN, GP: IL GIRO ARRIVATO A GARA IN PAUSA SI VEDE A «RIPRENDI» ==');
  for (const variante of ['4.15', '4.14']) {
    ({ ctx, page } = await nuovaPagina({ sys: 'oxigen', mode: 'gp', laps: 30, slots: [2], tts: false, opts: { oxigen: { semaforo: 2 } } }, null, { variante, auto: [2], fase: 120 }));
    T = strumenti(page);
    const passa = (fra) => page.evaluate(f => window.__passa(2, f), fra);
    const rigaG = () => page.evaluate(() => {
      const tr = document.querySelector('#board tr'), c = k => tr.querySelector('td.' + k);
      return { laps: c('laps').innerText.trim(), last: c('last').innerText.trim() };
    });
    await page.click('#connect'); await T.run(600);
    await page.click('#start'); await T.run(2100);
    /* giri di durata diversa: col dongle 4.15 un giro con lo stesso tempo al
       conteggio del giro prima in pausa non si vede, ed esce col primo dato dopo
       la ripresa (quel caso lo provano dongle.test.js e manche.test.js) */
    for (const t of [3000, 7000, 11000, 15300]) await passa(t);
    /* ⚠️ i margini: fra un comando e l'altro del test l'orologio della pagina
       scorre col tempo vero (un click costa decine di ms), quindi la Pausa
       arriva un po' DOPO il momento scritto qui. Il dato di un passaggio arriva
       da 0,53 a 0,85 s dopo: con la Pausa 0,15 s dopo il passaggio arriva
       comunque a gara già in pausa, e dentro il secondo di tolleranza. */
    await T.run(15450);                              // 0,15 s dopo il quarto passaggio
    await page.click('#pause'); await T.run(3000);
    let g = await rigaG();
    ok(/In pausa/.test(await T.stato()) && g.laps === '3', 'dongle ' + variante + ': Pausa poco dopo un passaggio: in pausa il tabellone resta a 3 giri');
    ok(/auto 2: il giro 4 è arrivato con la gara in pausa: il cronometro lo conta alla ripresa/.test(await T.logTxt()),
       'dongle ' + variante + ': e il registro dice che il giro 4 è arrivato, e che conta alla ripresa');
    await page.click('#pause'); await T.run(150);
    g = await rigaG();
    ok(/In gara/.test(await T.stato()) && g.laps === '4' && /^0:0[34]\.\d\d$/.test(g.last),
       'dongle ' + variante + ': a «Riprendi» il giro 4 c\'è subito, col suo tempo (' + g.last + '), senza aspettare il passaggio dopo');
    /* il passaggio in frenata, 0,7 s DOPO la Pausa (il dato arriva oltre il
       secondo di tolleranza anche se la Pausa parte con 0,2 s di ritardo, e
       prima dei 2 s): nel GP è scartato, com'era */
    await passa(3000); await passa(7000);
    await T.run(6300);
    await page.click('#pause'); await T.run(3000);
    await page.click('#pause'); await T.run(600);
    g = await rigaG();
    const reg = await T.logTxt();
    ok(g.laps === '5' && !/passaggio in frenata/.test(reg) && /auto 2: giro scartato: (arrivato in Pausa|fatto in pausa, arrivato alla ripresa)/.test(reg),
       'dongle ' + variante + ': nel GP un passaggio in frenata 0,7 s dopo la Pausa resta scartato, come prima (5 giri a «Riprendi»)');
    await passa(2000); await T.run(3500);
    g = await rigaG();
    ok(g.laps === '6', 'dongle ' + variante + ': e il passaggio dopo conta una volta (6) → ' + g.laps);
    await ctx.close();
  }

  console.log('\n== OXIGEN, GARA A MANCHE: IL PASSAGGIO IN FRENATA DOPO LA PAUSA A PAGINA NASCOSTA ==');
  for (const variante of ['4.15', '4.14']) {
    ({ ctx, page } = await nuovaPagina(CFG_PAUSA, null, { variante, auto: [2], fase: 120 }));
    T = strumenti(page);
    const passa = (fra) => page.evaluate(f => window.__passa(2, f), fra);
    const giriM = () => page.evaluate(() => document.querySelector('#board tr td.laps').innerText.trim());
    await page.click('#connect'); await T.run(600);
    await page.click('#start'); await T.run(2100);
    for (const t of [3000, 7000, 11300]) await passa(t);   // giri di durata diversa (vedi sopra)
    await T.run(10600);                              // il terzo passaggio cade 0,7 s DOPO (i margini: vedi sopra)
    await T.nascondi(true); await T.run(3000);
    ok(/In pausa/.test(await T.stato()) && (await giriM()) === '2', 'dongle ' + variante + ': la pagina nascosta 0,7 s prima di un passaggio: PAUSA, e in pausa il tabellone resta a 2 giri');
    const reg = await T.logTxt();
    ok(/auto 2: un passaggio in frenata \(\d+ conteggi\) arrivato 1\.\d s dopo la Pausa, oltre la tolleranza: l'auto è oltre la linea, e quel giro conta \(giro 3\)/.test(reg) &&
       /auto 2: il giro 3 è arrivato con la gara in pausa: il cronometro lo conta alla ripresa/.test(reg),
       'dongle ' + variante + ': il registro dice che il passaggio in frenata conta (giro 3), alla ripresa');
    await T.nascondi(false); await T.run(300);
    await page.click('#pause'); await T.run(150);
    ok(/In gara/.test(await T.stato()) && (await giriM()) === '3', 'dongle ' + variante + ': a «Riprendi» il giro 3 c\'è → ' + await giriM());
    await passa(2000); await T.run(3500);
    ok((await giriM()) === '4', 'dongle ' + variante + ': e il passaggio dopo conta una volta sola (4) → ' + await giriM());
    await ctx.close();
  }

  console.log('\n== LA VOCE: «UN MINUTO» ==');
  for (const acceso of [true, false]) {
    ({ ctx, page } = await nuovaPagina(Object.assign({}, CFG_SIM, { manche: { n: 2, durataMs: 90000, intervalloMs: 30000 },
                                                                   voce: acceso ? {} : { minuto: false } })));
    T = strumenti(page);
    await page.click('#connect'); await T.run(100);
    await page.click('#start'); await T.run(100);
    const uno = async () => (await T.detto()).filter(x => x === 'Un minuto').length;
    await T.run(25000);
    const primaDelMinuto = await uno();
    await T.run(10000);                            // 55 s restano
    const alMinuto = await uno();
    await page.click('#pause'); await T.run(2000); await page.click('#pause'); await T.run(5000);
    const dopo = await uno();
    if (acceso) ok(primaDelMinuto === 0 && alMinuto === 1 && dopo === 1, '«Un minuto» una volta sola, quando il tempo che resta passa sotto il minuto (anche dopo una pausa): ' + [primaDelMinuto, alMinuto, dopo].join('/'));
    else ok(dopo === 0, 'con la casella «Un minuto alla fine» spenta, niente');
    await ctx.close();
  }

  console.log('\n== CFG.MODE CHE NON ESISTE ==');
  ({ ctx, page } = await nuovaPagina(Object.assign({}, CFG_SIM, { mode: 'pippo' })));
  ok((await page.inputValue('#mode')) === 'gp', 'una modalità salvata che non esiste: il GP, senza errori');
  await ctx.close();

  ok(errors.length === 0, 'nessun errore JS' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
  await browser.close();
  console.log(fail ? '\n❌ ' + fail + ' PROBLEMI' : '\n✅ TUTTO OK');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

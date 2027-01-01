/* Test end-to-end del configuratore dongle (web/o2-bootloader/) con un dongle
 * simulato. Verifica le cose che a leggere il diff non si vedono:
 *  - che i frame costruiti siano *esattamente* quelli delle catture USB del
 *    programma ufficiale (cambio ID, MAC e velocità pit lane, fatte su un SCP-3:
 *    prefisso 09);
 *  - la lettura automatica dopo BOOTOK e dopo ogni scrittura: solo letture, una
 *    alla volta, al massimo 5 byte, con una pausa dopo ogni risposta; si ferma
 *    se un registro tace (il dongle aspetterebbe per sempre) o se la versione
 *    non risponde;
 *  - il riscontro di ogni scrittura: DO o AB ai dati, poi la rilettura e il
 *    confronto (uguale, diverso);
 *  - che nessuna intestazione di scrittura parta subito dopo una lettura di 1 byte:
 *    l'eco sarebbe di un byte e il dongle la prenderebbe per una lettura (AB). Il
 *    dongle simulato lo fa come quello vero, quindi una pagina che sbaglia qui vede
 *    AB, come sull'hardware;
 *  - che dopo un AB all'intestazione (il dongle poi risponde AB a tutto) o un
 *    comando senza risposta (il dongle aspetta ancora, senza tempo limite) i
 *    comandi si spengano fino a un nuovo boot, e che niente parta nel frattempo;
 *  - che la pagina parli solo coi suoi tre dispositivi (0c, 09, 0a): nessun
 *    altro primo byte, nemmeno dalla console, e nessuna lettura oltre 5 byte;
 *  - modo dell'auto (0x16), modo del tondo (scrittura 0x12, lettura dal 3° byte
 *    di 0x10 a 5 byte), schema delle frequenze (0x11), De Clone (0x70 poi 0x20);
 *  - il database dei controller nel browser: salva, collega un'auto (anche a
 *    metà), clona, esporta, importa, togli, cancella;
 *  - che BOOT parta solo dopo un riavvio con STOPBOOT come primo messaggio;
 *  - l'attivazione: READACTIV, MAC mostrato nell'ordine di READMACVL, chiave inoltrata;
 *  - l'aggiornamento firmware del dongle (DONGLEDFU): in boot sul dongle il tasto
 *    manda il token e gestisce sia la porta che cade (il dongle passa in
 *    aggiornamento) sia il dongle che resta, senza errori; fuori da lì è spento;
 *  - il dongle staccato a mano: la pagina torna scollegata da sola, lo dice, e
 *    «Connetti» funziona senza premere prima «Disconnetti» (read rifiutata ed
 *    evento, uno solo dei due, a metà di un'operazione, a porta chiusa); il
 *    riavvio chiesto dalla pagina resta aspettato e riaperto, con «Disconnetti»
 *    che annulla l'attesa e la scadenza detta a video;
 *  - la targhetta gialla «beta» nell'indice e la nota in cima alla pagina.
 * Nessun hardware.
 *
 *   cd web && python3 -m http.server 8099 &
 *   node tools/test-o2bootloader.js
 *
 * Il simulatore segue la specifica del protocollo, ed è volutamente più severo
 * del dongle vero dove conviene: BOOT e STOPBOOT valgono SOLO come primo messaggio
 * dopo l'apertura (o dopo BOOT 05), e la porta di partenza è «sporca», come se
 * fosse appena stata chiusa dal contagiri: lì il primo messaggio verrebbe letto
 * anche come frame di gara, e il simulatore lo annota in `dangerous`. I due
 * dispositivi hanno un modello di registri: una scrittura confermata cambia il
 * valore che la lettura dopo restituisce, come sul dispositivo vero. E la sessione
 * radio fa come il firmware: l'eco ha la lunghezza dell'ultima risposta del
 * dispositivo, il dongle confronta solo quei byte e prende il tipo di operazione
 * dal secondo byte di quello che ha ricevuto, anche quando l'eco non ce l'ha (lì
 * è un byte rimasto da prima). Uno stub più educato del dongle vero aveva
 * nascosto che sull'auto, dopo la lettura automatica, ogni scrittura riceveva AB.
 *
 * L'app dichiara `data-busy` sul body mentre lavora: il test aspetta che torni a
 * "false" invece di indovinare quanto dura un'operazione (un riavvio del dongle
 * con riapertura della porta dura molto più di una lettura). Non `aria-busy`:
 * sul body zittirebbe le zone role="status" dei riscontri proprio mentre cambiano.
 */
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:8099';
let fail = 0;
const ok = (c, m) => { console.log((c ? '  ✅ ' : '  ❌ ') + m); if (!c) fail++; };

/* ---------- il dongle simulato (gira dentro la pagina) ---------- */
function dongleStub(opts) {
  const sim = window.__sim = Object.assign({
    activated: true,        // false = dongle non attivato
    silentOpen: false,      // true = non manda ACTIVENOT all'apertura
    mac: [0x12, 0x34, 0x56, 0x78, 0x9a, 0xbc],   // come lo manda READMACVL
    key: [0x0a, 0x1b, 0x2c, 0x3d, 0x4e, 0x5f],   // la chiave "giusta" del test
    bootOk: { 9: true, 10: true, 12: true },
    reads: {}, headerReply: 'DO', dataReply: 'DO', reappearMs: 300, noMacvl: false,
    ignoraDati: false,      // true = risponde DO ai dati ma non salva (riletto diverso)
    abDatiReg: null,        // registro i cui DATI ricevono AB
    dfuDrops: false,        // true = a DONGLEDFU (dongle in boot) la porta cade e non ricompare
    nonRicompare: false,    // true = dopo un riavvio il dongle non ricompare (l'attesa scade)
    /* Lo stacco a mano (vedi sim.stacca più sotto), a comando del test:
       staccaSu = il messaggio (esadecimale) alla cui scrittura il dongle viene
       staccato, senza risposta; staccaAllaChiusura = alla prossima close() della
       pagina, cioè mentre la porta è chiusa e nessuna lettura è in corso;
       staccaAlDtr = alla prossima setSignals(), cioè fra open() riuscita e il
       momento in cui la pagina prende chi scrive sulla porta;
       scritturaFallisce = quante scritture devono fallire, a porta ancora lì. */
    staccaSu: null, staccaAllaChiusura: false, staccaAlDtr: false, scritturaFallisce: 0,
    /* I modelli dei due dispositivi. Valori inventati, scelti apposta lontani da
       quelli dei dispositivi veri dell'utente: la repo è pubblica, e un MAC O2 è
       un pezzo del MAC del chip. `chip` è 0x70 (basso, alto): il controller lo
       ricava dal chip a ogni avvio, ma una scrittura lo cambia fino al riavvio. */
    dev: {
      9:  { ver: [4, 20], id: 6, hi: 0xa1, lo: 0xb2, pit: 204, freq: 3, tc: 0xff, chip: [0x34, 0x12], idmode: 0 },
      10: { ver: [4, 12], id: 1, hi: 0xe7, lo: 0xe7, mode: 3, freq: 3, pit: 0xff },
    },
  }, opts || {});
  Object.assign(sim, {
    state: 'wait', target: null, pendingData: null, last: [], actWait: false,
    clean: false, onlyBoot05: true,
    /* abAll: dopo un'eco sbagliata il dongle risponde AB a tutto fino a STOPBOOT.
       waiting: il dispositivo non ha risposto e il dongle, che non ha un tempo
       limite, lo aspetta ancora; quello che arriva intanto finisce in whileWaiting. */
    abAll: false, waiting: false, whileWaiting: [],
    sent: [], events: [], dangerous: [], late: [], radioTooLong: [], dfu: [],
    dfuCmd: [],             // i DONGLEDFU ricevuti in boot sul dongle
    dongleUnknown: [], resets: 0, ports: [],
    readTooLong: [],        // letture con più di 5 byte verso un dispositivo radio
    foreign: [],            // messaggi in boot radio col primo byte di un altro dispositivo
    overlap: [],            // messaggi mandati prima che arrivasse la risposta al precedente
    tooSoon: [],            // messaggi mandati meno di 10 ms dopo una risposta
    writes: [],             // scritture confermate: {t, reg, data}
    /* La sessione radio come la fanno dongle e dispositivo (vedi `radio` più sotto):
       ecoCorte = comandi la cui eco era di un byte solo; opScambiata = comandi che
       il dongle ha preso per una scrittura essendo una lettura, o il contrario,
       perché ha letto il tipo di operazione da un byte rimasto da prima. */
    radio: null, ecoCorte: [], opScambiata: [],
  });
  const listeners = {};
  const ascii = s => [...s].map(c => c.charCodeAt(0));
  const h2 = x => x.toString(16).padStart(2, '0');
  const hex = b => b.map(h2).join(' ');
  let current = null, pending = 0, lastReplyAt = 0;

  function makePort() {
    let ctrl = null, stream = null, lost = false, opened = false;
    const p = {
      async open() {
        if (lost) throw new DOMException('device lost', 'NetworkError');
        if (opened) throw new DOMException('already open', 'InvalidStateError');
        opened = true; current = p; sim.onlyBoot05 = true;
        stream = new ReadableStream({ start(c) { ctrl = c; } });
        sim.events.push('open');
        if (!sim.activated && !sim.silentOpen) setTimeout(() => p._push(ascii('ACTIVENOT')), 30);
      },
      async close() {
        if (!opened) return;
        opened = false; sim.clean = false; sim.events.push('close');
        try { ctrl.close(); } catch (e) {}
        stream = null;
        if (sim.staccaAllaChiusura) { sim.staccaAllaChiusura = false; setTimeout(() => sim.stacca(), 20); }
      },
      async setSignals(s) {
        if (sim.staccaAlDtr) {
          sim.staccaAlDtr = false; sim.stacca();
          throw new DOMException('The device has been lost.', 'NetworkError');
        }
        if (s && s.dataTerminalReady) sim.events.push('dtr');
      },
      getInfo() { return { usbVendorId: 0x1fee, usbProductId: 0x0002 }; },
      get connected() { return !lost; },
      get readable() { return (opened && !lost) ? stream : null; },
      /* Su una porta persa (o chiusa) la scrittura viene rifiutata, come in Chrome;
         e chi chiede `writable` dopo, su quella porta, riceve null. */
      get writable() {
        if (lost || !opened) return null;
        return { getWriter: () => ({ releaseLock() {}, write: async b => {
          if (lost || !opened) throw new DOMException('The device has been lost.', 'NetworkError');
          if (sim.scritturaFallisce > 0) { sim.scritturaFallisce--; throw new DOMException('scrittura fallita (voluta dal test)', 'NetworkError'); }
          handle([...b]);
        } }) };
      },
      _push(arr) { if (opened && !lost && ctrl) { try { ctrl.enqueue(new Uint8Array(arr)); } catch (e) {} } },
      /* La porta persa come la vede la pagina in Chrome: la read in corso viene
         rifiutata (NetworkError) e `readable` diventa null. */
      _lose() {
        lost = true; opened = false;
        try { ctrl.error(new DOMException('The device has been lost.', 'NetworkError')); } catch (e) {}
      },
      /* Persa, ma la read in corso NON viene rifiutata: resta in attesa, e alla
         pagina arriva solo l'evento `disconnect`. */
      _sparisci() { lost = true; },
    };
    return p;
  }
  const reply = (arr, ms = 15) => {
    const p = current; pending++;
    setTimeout(() => { pending--; lastReplyAt = performance.now(); if (p) p._push(arr); }, ms);
  };
  const label = b => {
    const s = String.fromCharCode(...b);
    if (s.startsWith('BOOT') && b.length === 5) return 'BOOT ' + h2(b[4]);
    return /^[\x20-\x7e]+$/.test(s) ? s : hex(b);
  };
  /* Riavvio: la porta cade, il dongle ricompare come porta nuova (stesso VID/PID). */
  function reset() {
    sim.resets++; sim.events.push('reset');
    const old = current;
    Object.assign(sim, { state: 'wait', target: null, pendingData: null, actWait: false, abAll: false, waiting: false });
    setTimeout(() => {
      old._lose();
      sim.ports = sim.ports.filter(x => x !== old);
      (listeners.disconnect || []).forEach(f => f({ target: old }));
      if (sim.nonRicompare) return;
      setTimeout(() => {
        const np = makePort();
        sim.ports.push(np); sim.clean = true;
        sim.events.push('ricompare');
        (listeners.connect || []).forEach(f => f({ target: np }));
      }, sim.reappearMs);
    }, 40);
  }
  /* Lo STACCO A MANO, come lo fa Chrome: la read in corso viene rifiutata
     (NetworkError), `readable` diventa null, la porta esce da getPorts() e arriva
     l'evento `disconnect`. Nessuno ha chiesto un riavvio, e il dongle non ricompare
     finché il test non lo riattacca (sim.attacca). Le due metà, una alla volta:
     `soloEvento` = la read resta in attesa e arriva solo l'evento; `senzaEvento` =
     solo la read rifiutata. Fino alla 2.1.0 il simulatore faceva cadere la porta
     solo dentro un riavvio o un DONGLEDFU, cioè sempre dopo un comando della
     pagina: lo stacco a mano non lo provava nessuno. */
  sim.stacca = function (o) {
    o = o || {};
    const old = current;
    sim.events.push('stacco');
    Object.assign(sim, { state: 'wait', target: null, pendingData: null, actWait: false, abAll: false, waiting: false });
    if (o.soloEvento) old._sparisci(); else old._lose();
    sim.ports = sim.ports.filter(x => x !== old);
    if (!o.senzaEvento) (listeners.disconnect || []).forEach(f => f({ target: old }));
  };
  /* Il dongle riattaccato: una porta nuova, stesso VID/PID, già concessa al sito
     (il dongle ha un numero di serie), e l'evento `connect`. */
  sim.attacca = function () {
    const np = makePort();
    sim.ports.push(np); sim.clean = true;
    sim.events.push('attacco');
    (listeners.connect || []).forEach(f => f({ target: np }));
  };
  /* DONGLEDFU: il dongle passa in aggiornamento. Come il riavvio la porta cade, ma
     il dongle NON ricompare come 1fee:0002 (si ripresenta come un altro dispositivo
     USB): niente porta nuova da ritrovare. */
  function dropToDfu() {
    sim.events.push('dfu-drop');
    const old = current;
    Object.assign(sim, { state: 'wait', target: null, pendingData: null, actWait: false, abAll: false, waiting: false });
    setTimeout(() => {
      old._lose();
      sim.ports = sim.ports.filter(x => x !== old);
      (listeners.disconnect || []).forEach(f => f({ target: old }));
    }, 40);
  }
  /* Una lettura come la fa il dispositivo: riempie i byte che il registro prevede
     (op 0x12 impostazioni, 0x11 flash), e lascia gli altri come li ha lasciati l'eco
     del comando (per 0x02 letto con 3 byte: id id 00). Un registro delle impostazioni
     sconosciuto torna tutto ff. */
  function leggi(t, op, reg, len, tx) {
    const d = sim.dev[t], c = t === 9;
    let r;
    if (op === 0x11) r = reg === 0x80 ? d.ver : reg === 0x82 ? [0x00, 0x80] : [];
    else if (reg === 0x00) r = d.ver;
    else if (reg === 0x02) r = [d.id, d.id];
    else if (reg === 0x20) r = [d.hi, d.hi, d.hi, 0xff, d.lo];
    else if (reg === 0x10) r = c && len === 5 ? [d.pit, d.freq, d.tc, d.tc, d.tc] : [d.pit, d.pit];
    else if (reg === 0x11) r = [d.freq, d.freq];
    else if (reg === 0x16) r = c ? [d.idmode, d.idmode] : [d.mode, d.mode];
    else if (reg === 0x70) r = c ? d.chip : [];
    else if (reg === 0x40) r = [0xff, 0xff];
    else r = new Array(len).fill(0xff);
    const out = [];
    for (let k = 0; k < len; k++) out.push(k < r.length ? r[k] : tx[k]);
    return out;
  }
  function salva(t, reg, data) {
    const d = sim.dev[t], c = t === 9;
    if (reg === 0x02) d.id = data[0];
    else if (reg === 0x20) { d.hi = data[0]; d.lo = data[4]; }
    else if (reg === 0x10 && c) d.pit = data[0];
    else if (reg === 0x11) d.freq = data[0];
    else if (reg === 0x12 && c) d.tc = data[0];
    else if (reg === 0x16) { if (c) d.idmode = data[0]; else d.mode = data[0]; }
    else if (reg === 0x70 && c) d.chip = [data[0], data[1]];   // come il firmware: vale fino al riavvio
    sim.writes.push({ t, reg, data: hex(data) });
  }
  function handle(b) {
    const s = String.fromCharCode(...b);
    sim.sent.push(hex(b)); sim.events.push('w:' + label(b));
    if (sim.staccaSu && hex(b) === sim.staccaSu) { sim.staccaSu = null; setTimeout(() => sim.stacca(), 5); return; }
    if (pending > 0) sim.overlap.push(hex(b));
    else if (lastReplyAt && performance.now() - lastReplyAt < 10) sim.tooSoon.push(hex(b));
    const first = sim.onlyBoot05;
    sim.onlyBoot05 = sim.onlyBoot05 && s === 'BOOT\x05';

    if (!sim.activated) {                         // accetta solo l'attivazione
      if (s === 'READACTIV') {
        sim.actWait = true;
        reply([...ascii('ACT'), ...sim.mac.slice().reverse().map(x => (~x) & 0xff)]);
      } else if (sim.actWait) {                   // qualunque altro messaggio è la chiave
        if (b.length === 6 && b.every((x, i) => x === sim.key[i])) {
          sim.activated = true; sim.actWait = false; reply(ascii('ACTIVDONE'));
        } else reply(ascii('ACTIVFAKE'));
      } else reply(ascii('ACTIVENOT'));
      return;
    }
    if (sim.state === 'wait') {
      /* porta riaperta senza staccare il dongle: il primo messaggio vale anche come
         frame di gara. "BOOT" = 0x42 → stato 2, cioè partenza. */
      if (first && !sim.clean && [1, 2, 3, 4, 5, 0x0f, 0x15].includes(b[0] & 0x1f)) sim.dangerous.push(label(b));
      if (s.startsWith('STOPBOOT')) { if (first) reset(); else sim.late.push('STOPBOOT'); return; }
      if (s.startsWith('BOOT') && b.length === 5) {
        if (!first) { sim.late.push(label(b)); return; }
        const t = b[4];
        if (t === 5) return;
        if (![9, 10, 12].includes(t)) sim.foreign.push(label(b));
        if (sim.bootOk[t]) {
          sim.state = 'boot'; sim.target = t;
          /* l'eco del primo comando: 4 byte dal controller, 5 dall'auto */
          const tx = new Array(32).fill(0); tx[0] = t; tx[1] = 0x8b;
          sim.radio = { len: t === 9 ? 4 : 5, tx, rx: tx.slice(), copia: new Array(32).fill(0), cmd: null, attesa: 0 };
          reply(ascii('BOOTOK'), 20);
        }
        else setTimeout(reset, 200);               // il dongle chiama ~1 s, poi si riavvia
      }
      return;                                      // il resto viene ignorato
    }
    // ---- BOOT ----
    if (s.startsWith('STOPBOOT')) { reset(); return; }
    if (sim.target === 0x0c) {
      const k = hex(b);
      if (s === 'DONGLEDFU') { sim.dfuCmd.push(k); if (sim.dfuDrops) dropToDfu(); return; }   // il dongle vero non risponde: o cade (aggiornamento) o resta zitto
      if (k === '0c 11 00 00 02') sim.last = [0x04, 0x0f];
      else if (k === '0c 12 00 40 01') sim.last = [0xff];
      else if (s === 'READMACVL') { if (sim.noMacvl) return; sim.last = sim.mac.slice(); }   // fino alla 4.10a: silenzio
      else sim.dongleUnknown.push(k);              // il dongle vero ripeterebbe la risposta precedente
      reply(sim.last);
      return;
    }
    if (sim.waiting) sim.whileWaiting.push(hex(b)); // mandato prima della risposta al comando precedente
    if (sim.abAll) { reply(ascii('AB'), 5); return; }
    const R = sim.radio;
    if (sim.pendingData) {                         // il secondo messaggio di una scrittura
      sim.pendingData = null;
      if (!sim.dataReply) { sim.waiting = true; return; }
      let r;
      if (sim.dataReply === 'DO') r = esegui(b);
      else { r = ascii(sim.dataReply); r.forEach((x, k) => { R.tx[k] = x; }); R.len = r.length; }   // risposta voluta dal test
      if (r === null) { sim.waiting = true; return; }
      ricevuto(r);
      /* né DO né AB: il dongle vero torna ad aspettare un comando solo con quei due,
         e prende il messaggio dopo per altri dati della stessa scrittura */
      const a = String.fromCharCode(...r);
      if (a !== 'DO' && a !== 'AB') sim.waiting = true;
      reply(r, 30);
      return;
    }
    if (b.length > 6) sim.radioTooLong.push(hex(b)); // un comando così lungo blocca il dispositivo
    if (b.length === 5 && b[4] > 5) sim.readTooLong.push(hex(b));
    if (b.length === 6 && b[1] === 0x02 && b[3] === 0x80) sim.dfu.push(hex(b));
    const intest = b.length === 6 && b[1] === 0x02;
    b.forEach((x, k) => { R.copia[k] = x; });      // la copia per il controllo dell'eco
    if (b[0] !== sim.target) { sim.foreign.push(hex(b)); return; }
    if (intest && sim.headerReply === null) { sim.waiting = true; return; }
    /* Il dispositivo: copia il comando sopra la sua ultima trasmissione e la rimanda
       con la lunghezza di quella (non del comando), poi aspetta il secondo messaggio:
       i dati di una scrittura (tanti byte quanti dice il comando) o, per una lettura,
       il byte ff che la fa partire. */
    b.forEach((x, k) => { R.tx[k] = x; });
    R.cmd = b.slice(0, 6);
    R.attesa = (b[1] & 0xf0) === 0 ? ({ 1: 32, 2: b[4], 3: 1, 5: 1 }[b[1]] || 33) : 1;
    const eco = R.tx.slice(0, R.len);
    if (eco.length === 1) sim.ecoCorte.push(hex(b));
    ricevuto(eco);
    /* Il dongle: confronta tanti byte quanti ne ha l'eco, e una volta sbagliato
       risponde AB a tutto fino a STOPBOOT. Poi decide dal SECONDO byte di quello che
       ha ricevuto: con un'eco di un byte solo è un byte rimasto da un pacchetto prima. */
    let uguale = eco.every((x, k) => x === R.copia[k]);
    if (intest && sim.headerReply === 'AB') uguale = false;   // eco sbagliata, voluta dal test
    if (!uguale) { sim.abAll = true; reply(ascii('AB'), 5); return; }
    const op = R.rx[1], scrive = o => (o & 0xf0) === 0 && (o === 1 || o === 2);
    if (scrive(op) !== scrive(b[1])) sim.opScambiata.push(hex(b) + ' preso come ' + h2(op));
    if (scrive(op)) { sim.pendingData = { reg: b[3] }; reply(ascii('DO'), 5); return; }
    const r = esegui([0xff]);                      // il dongle manda ff e inoltra la risposta
    if (r === null) { sim.waiting = true; return; }   // il dispositivo tace: il dongle aspetta
    ricevuto(r);
    reply(r, 20);
  }
  /* Il pacchetto che il dongle riceve: copia solo i byte che ci sono, gli altri
     restano quelli di prima. */
  function ricevuto(r) { r.forEach((x, k) => { sim.radio.rx[k] = x; }); }
  /* Il dispositivo riceve il secondo messaggio (dati, o ff per una lettura) e
     risponde. -> i byte della risposta, o null se tace. */
  function esegui(d) {
    const R = sim.radio, c = R.cmd, t = sim.target;
    let out;
    if (d.length !== R.attesa) out = ascii('AB');
    else if (c[1] === 0x02) {
      const cks = d.slice(0, c[4]).reduce((a, x) => (a + x) & 0xff, 0);
      if (!c[4] || cks !== c[5] || c[3] === sim.abDatiReg) out = ascii('AB');
      else { if (!sim.ignoraDati) salva(t, c[3], d); out = ascii('DO'); }
    } else if (c[1] === 0x11 || c[1] === 0x12) {
      const k = hex(c.slice(0, 5));
      if (sim.reads[k]) { if (!sim.reads[k].length) return null; out = sim.reads[k]; }
      else out = leggi(t, c[1], c[3], c[4], R.tx);
    } else out = ascii('AB');
    out.forEach((x, k) => { R.tx[k] = x; });
    R.len = out.length;
    return out;
  }

  const first = makePort();
  sim.ports = [first];
  Object.defineProperty(navigator, 'serial', {
    configurable: true,
    value: {
      async requestPort() {
        if (!sim.ports.length) throw new DOMException('No port selected by the user.', 'NotFoundError');
        return sim.ports[0];
      },
      async getPorts() { return sim.ports.slice(); },
      addEventListener(t, f) { (listeners[t] = listeners[t] || []).push(f); },
      removeEventListener() {},
    },
  });
}

/* ---------- utilità ---------- */
async function apri(ctx, opts, errors) {
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.__dialogs = [];
  page.__rifiuta = false;   // true = alla prossima conferma si risponde «Annulla»
  page.on('dialog', d => { page.__dialogs.push(d.message()); if (page.__rifiuta) d.dismiss(); else d.accept(); });
  await page.addInitScript(dongleStub, opts || {});
  await page.goto(BASE + '/o2-bootloader/', { waitUntil: 'networkidle' });
  await page.selectOption('#__langsel', 'it');
  await page.waitForTimeout(100);
  return page;
}
const idle = page => page.waitForFunction(() => document.body.dataset.busy === 'false', null, { timeout: 20000 });
const pulisci = page => page.evaluate(() => { __sim.sent = []; __sim.events = []; });
const sim = page => page.evaluate(() => JSON.parse(JSON.stringify(__sim)));
const setSim = (page, o) => page.evaluate(o => Object.assign(__sim, o), o);
const setDev = (page, t, o) => page.evaluate(([t, o]) => Object.assign(__sim.dev[t], o), [t, o]);
const setRead = (page, k, v) => page.evaluate(([k, v]) => { if (v === null) delete __sim.reads[k]; else __sim.reads[k] = v; }, [k, v]);
async function act(page, sel) {
  await pulisci(page);
  /* Un pulsante spento è un controllo fallito, non un'attesa di 30 s: così, se la
     pagina sbaglia e spegne i comandi, il test arriva in fondo e dice quanti casi
     non vanno invece di fermarsi al primo. */
  if (await page.locator(sel).isDisabled()) { ok(false, `${sel} è spento, non si può premere`); return sim(page); }
  await page.click(sel);
  await page.waitForTimeout(40);
  await idle(page);
  return sim(page);
}
const txt = (page, s) => page.locator(s).innerText();
/* il registro sta in un <details> che può essere chiuso: lì innerText è vuoto */
const logTxt = page => page.evaluate(() => document.getElementById('log').textContent);
const prima = (arr, a, b) => arr.indexOf(a) >= 0 && arr.indexOf(a) < arr.indexOf(b);
/* le scritture dopo l'ultima apertura della porta */
const dopoUltimaApertura = ev => ev.slice(ev.lastIndexOf('open') + 1).filter(e => e.startsWith('w:'));
/* solo BOOT e STOPBOOT fra i messaggi */
const soloBoot = ev => ev.filter(e => /^w:(STOP)?BOOT/.test(e));
/* 0x70 con 3 byte: con 2, un MAC di fabbrica 42:41 risponderebbe «41 42», cioè «AB». */
/* 0x02 e 0x16 con 2 byte: dopo una lettura di 1 byte la scrittura seguente
   riceverebbe AB (l'eco è di un byte e il dongle la prende per una lettura). */
const CICLO_CTRL = ['09 11 00 80 02', '09 12 00 02 02', '09 12 00 20 05', '09 12 00 10 05', '09 12 00 70 03'];
const CICLO_AUTO = ['0a 11 00 80 02', '0a 12 00 02 02', '0a 12 00 20 05', '0a 12 00 16 02'];

/* Il dongle simulato serve anche a test-cambio-lingua.js (il cambio di lingua in
   boot sul dongle): lo prende da qui, e il test parte solo se il file si lancia. */
module.exports = { dongleStub };
if (require.main === module) (async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ acceptDownloads: true });
  const errors = [];

  // ===================================================================
  console.log('\n== INDICE: TARGHETTA GIALLA «BETA» ==');
  {
    const p = await ctx.newPage();
    await p.goto(BASE + '/', { waitUntil: 'networkidle' });
    await p.selectOption('#__langsel', 'it');
    const b = p.locator('a.card[href="o2-bootloader/"] .badge');
    ok(await b.evaluate(e => e.classList.contains('partial') && !e.classList.contains('broken')),
       'card del configuratore dongle: targhetta di classe partial (gialla), non più broken');
    ok(/^beta$/i.test((await b.innerText()).trim()), 'col testo «beta»: ' + await b.innerText());
    const d = await p.locator('a.card[href="o2-bootloader/"] p').innerText();
    ok(/Beta/.test(d) && !/Difettoso/.test(d) && /SCP-1\/SCP-2/.test(d) && /A\/B/.test(d) && /B1/.test(d) && /interfaccia delle cartucce/.test(d),
       'e la card dice ancora con quali dispositivi vecchi non usarlo: …' + d.slice(-150));
    await p.close();
  }

  // ===================================================================
  /* Gli stessi casi del difetto dell'eco di un byte, ognuno su una pagina nuova:
     nel percorso lungo che segue il primo AB spegne i comandi e trascina con sé i
     controlli dopo, qui ogni caso conta per sé. Stanno in testa così girano
     tutti anche quando il percorso lungo si ferma prima. */
  console.log('\n== ECO DI UN BYTE: CASI INDIPENDENTI (una pagina nuova per caso) ==');
  const casoEco = async (nome, tgt, passi) => {
    const p = await apri(ctx, {}, errors);
    await act(p, '#btnConn');
    await p.selectOption('#tgt', tgt);
    await act(p, '#btnBoot');
    const esito = await passi(p);
    ok(esito.ok, nome + ': ' + esito.msg);
    const s = await sim(p);
    ok(s.opScambiata.length === 0, nome + ': nessuna intestazione presa per una lettura' + (s.opScambiata.length ? ' — ' + s.opScambiata.join(', ') : ''));
    await p.close();
  };
  const riscontro = async (p, sel, re) => { const o = await txt(p, sel); return { ok: re.test(o), msg: o }; };
  await casoEco('auto, modo subito dopo la lettura automatica', 'chip', async p => {
    await act(p, '.carmode[data-v="2"]');
    return riscontro(p, '#oMode', /✓ scritto e riletto uguale/);
  });
  await casoEco('auto, ID subito dopo la lettura automatica', 'chip', async p => {
    await p.fill('#vCarId', '7');
    await act(p, '#bCarIdW');
    return riscontro(p, '#oCarId', /✓ scritto e riletto uguale/);
  });
  await casoEco('auto, «Collega» subito dopo la lettura automatica', 'chip', async p => {
    await p.evaluate(() => {
      localStorage.setItem('o2-bootloader.controller', JSON.stringify([{ nome: 'Prova', id: 6, mac: 'a1:b2', salvato: '' }]));
      renderDb(); syncUi();
    });
    await p.selectOption('#dbSel', 'a1:b2');
    await act(p, '#btnDbLink');
    const o = await txt(p, '#eDbLink');
    await p.evaluate(() => localStorage.removeItem('o2-bootloader.controller'));
    return { ok: /ID: ✓ scritto e riletto uguale/.test(o) && /abbinamento: ✓ scritto e riletto uguale/.test(o), msg: o };
  });
  await casoEco('controller, «Leggi» l\'ID e poi «Scrivi»', 'controller', async p => {
    await act(p, '#bCtrlIdR');
    await p.fill('#vCtrlId', '8');
    await act(p, '#bCtrlIdW');
    return riscontro(p, '#oCtrlId', /✓ scritto e riletto uguale/);
  });
  /* Questo passa anche senza la correzione: il ciclo del controller finisce con 0x70
     a 3 byte. Resta per dire che la scrittura dopo la lettura automatica va. */
  await casoEco('controller, scrittura dopo la lettura automatica', 'controller', async p => {
    await p.fill('#vPit', '40');
    await act(p, '#bPitW');
    return riscontro(p, '#oPit', /✓ scritto e riletto uguale/);
  });
  await casoEco('console, lettura di 1 byte e poi scrittura', 'controller', async p => {
    await p.selectOption('#regOp', '12');
    await p.fill('#regA', '02'); await p.fill('#regL', '1');
    await p.waitForTimeout(60);
    await act(p, '#btnRead');
    await p.fill('#regA', '10'); await p.fill('#regV', 'cd');
    await p.waitForTimeout(60);
    const s = await act(p, '#btnWrite');
    const o = await txt(p, '#regOut');
    return { ok: s.sent[0] === '09 12 00 00 02' && /✓ scritto e riletto uguale/.test(o), msg: s.sent.slice(0, 3).join(' | ') + ' → ' + o };
  });

  // ===================================================================
  console.log('\n== CONNESSIONE ==');
  const page = await apri(ctx, {}, errors);
  /* Beta dal 01/01/2027 (era rossa «difettoso»): la nota è gialla, ma dice ancora
     con quali tre dispositivi parla la pagina e con quali non va usata. */
  const nota = page.locator('#betaNote');
  ok(await nota.isVisible() && await nota.evaluate(e => e.classList.contains('note') && !e.classList.contains('bad')) &&
     await page.locator('#brokenNote').count() === 0, 'nota gialla della beta in cima alla pagina (non più quella rossa)');
  const notaTxt = await nota.innerText();
  ok(/^🧪 Beta/.test(notaTxt) && !/difettos/i.test(notaTxt), 'la nota dice «Beta», non più «difettosa»: ' + notaTxt.slice(0, 90) + '…');
  ok(/A\/B/.test(notaTxt) && /B1/.test(notaTxt) && /interfaccia universale/.test(notaTxt) && /SCP-1\/SCP-2/.test(notaTxt) && /Non usarla/.test(notaTxt) &&
     /0c/.test(notaTxt) && /09/.test(notaTxt) && /0a/.test(notaTxt),
     'e dice ancora con cosa non usarla e quali tre dispositivi accetta');
  ok(/25\/12\/2026/.test(notaTxt) && /stato sbagliato/.test(notaTxt), 'col perché: la cartuccia per SCP-1/SCP-2 del 25/12/2026');
  /* Che cosa sia successo alla cartuccia non si sa ancora, e il selettore offriva
     gli stessi tre dispositivi anche quel giorno: la nota non deve far credere che
     i blocchi di oggi avrebbero evitato il guasto. */
  ok(/i dettagli non si sanno ancora/.test(notaTxt) && !/prima di questi blocchi/.test(notaTxt),
     'e dice che i dettagli non si sanno ancora, senza «prima di questi blocchi»');
  /* La riga che dice perché il collegamento è finito sta in una zona viva che c'è
     da subito, vuota: una zona che compare col testo già dentro spesso i lettori
     di schermo non la annunciano. */
  ok(await page.evaluate(() => {
    const m = document.getElementById('connMsg'), z = m && m.closest('[role=status]');
    return !!z && z !== m && !z.hidden && getComputedStyle(z).display !== 'none' && m.hidden && !m.textContent;
  }), 'la zona viva dell\'avviso di stacco (role=status) è già nella pagina, vuota, attorno alla riga nascosta');
  let s = await act(page, '#btnConn');
  ok(prima(s.events, 'open', 'dtr'), 'porta aperta con DTR attivo: ' + s.events.join(' '));
  ok(s.sent.length === 0, 'alla connessione non parte nessun messaggio');
  ok(/connesso/.test(await txt(page, '#st')), 'stato connessione: ' + await txt(page, '#st'));
  ok(/verificare/.test(await txt(page, '#actSt')), 'attivazione da verificare: ' + await txt(page, '#actSt'));
  for (const id of ['#btnFw', '#btnMac', '#btnRead', '#btnWrite', '#btnRaw', '#btnReadAll', '#bDeclone', '#bFreqW']) {
    ok(await page.locator(id).isDisabled(), `${id} spento finché non si entra in boot`);
  }
  ok(await page.locator('#bootHint').isVisible(), 'ed è scritto perché: ' + (await txt(page, '#bootHint')).slice(0, 50) + '…');
  ok(await page.locator('#tgt option').count() === 3, 'il selettore offre solo tre dispositivi');
  ok(await page.inputValue('#vFreq') === '3', 'lo schema delle frequenze parte da 3, quello di serie (non dalla prima voce): ' + await page.inputValue('#vFreq'));
  ok(await page.evaluate(() => { const m = document.getElementById('btnReadAll').closest('.card').querySelectorAll('.mutbox');
       return m.length >= 2 && parseFloat(getComputedStyle(m[1]).marginTop) >= 6; }),
     'i due riquadri d\'aiuto sotto «Rileggi tutto» non sono attaccati');
  ok(!(await page.evaluate(() => document.body.hasAttribute('aria-busy'))),
     'niente aria-busy sul body: zittirebbe le zone role="status" dei riscontri mentre cambiano');

  // ===================================================================
  console.log('\n== RESET PRIMA DEL BOOT E LETTURA AUTOMATICA (controller) ==');
  await page.selectOption('#tgt', 'controller');
  s = await act(page, '#btnBoot');
  ok(s.events.indexOf('w:STOPBOOT') === s.events.findIndex(e => e.startsWith('w:')),
     'il primo messaggio dopo l\'apertura è STOPBOOT');
  ok(prima(s.events, 'w:STOPBOOT', 'reset') && prima(s.events, 'reset', 'open') &&
     prima(s.events, 'open', 'dtr') && prima(s.events, 'dtr', 'w:BOOT 09'),
     'STOPBOOT → riavvio → riapertura con DTR → BOOT 09: ' + soloBoot(s.events).join(' | '));
  ok(!s.events.slice(0, s.events.indexOf('reset')).some(e => e.startsWith('w:BOOT')), 'nessun BOOT prima del riavvio');
  ok(s.dangerous.length === 0, 'nessun messaggio letto come comando di gara');
  let dopoBoot = s.sent.slice(s.sent.indexOf('42 4f 4f 54 09') + 1);
  ok(JSON.stringify(dopoBoot) === JSON.stringify(CICLO_CTRL),
     'dopo BOOTOK parte da sola la lettura: ' + dopoBoot.join(' | '));
  ok(/boot/.test(await txt(page, '#bootSt')) && /controller/i.test(await txt(page, '#bootSt')), 'in boot sul controller: ' + await txt(page, '#bootSt'));
  ok(/letto tutto: 5 letture/.test(await txt(page, '#rdStato')), 'stato della lettura: ' + await txt(page, '#rdStato'));
  ok((await page.inputValue('#vCtrlId')) === '6' && (await page.inputValue('#vPit')) === '204' && (await page.inputValue('#vMacCtrl')) === 'a1 b2',
     'campi pieni: ID 6, pit lane 204, MAC O2 a1 b2');
  ok(/TrackCall/.test(await txt(page, '#curTondo')) && /^3/.test(await txt(page, '#curFreq')) && (await txt(page, '#curFab')) === '12:34' && (await txt(page, '#curMacNow')) === 'a1:b2',
     'tondo, frequenze, MAC di fabbrica e MAC attuale: ' + [await txt(page, '#curTondo'), await txt(page, '#curFreq'), await txt(page, '#curFab'), await txt(page, '#curMacNow')].join(' · '));
  ok((await txt(page, '#infoOut')).includes('v4.20'), 'versione dalla lettura automatica: ' + await txt(page, '#infoOut'));
  ok(await page.locator('.tondo[data-v="255"]').getAttribute('aria-pressed') === 'true', 'il pulsante TrackCall è quello premuto');
  /* Il valore attuale non si segna con un contorno: sembrerebbe il fuoco della tastiera. */
  const stilePremuto = await page.evaluate(() => {
    const cs = e => { const c = getComputedStyle(e); return [c.backgroundColor, c.outlineStyle]; };
    return [cs(document.querySelector('.tondo[data-v="255"]')), cs(document.querySelector('.tondo[data-v="0"]'))];
  });
  ok(stilePremuto[0][0] !== stilePremuto[1][0] && stilePremuto[0][1] === 'none',
     'il pulsante premuto ha un fondo suo, non un contorno come il fuoco: ' + JSON.stringify(stilePremuto));
  for (const nome of ['Modo del tondo', 'De Clone: MAC O2 di fabbrica']) {
    ok(await page.getByRole('group', { name: nome }).count() === 1, `i pulsanti di «${nome}» sono un gruppo con quel nome`);
  }
  s = await sim(page);
  ok(s.overlap.length === 0, 'nessun messaggio prima della risposta al precedente' + (s.overlap.length ? ': ' + s.overlap.join(', ') : ''));
  ok(s.tooSoon.length === 0, 'mai meno di 10 ms fra una risposta e il messaggio dopo' + (s.tooSoon.length ? ': ' + s.tooSoon.join(', ') : ''));
  for (const id of ['#btnFw', '#btnRead', '#btnWrite', '#btnRaw', '#btnReadAll', '#bDeclone', '#bFreqW']) {
    ok(!(await page.locator(id).isDisabled()), `${id} acceso dopo BOOTOK`);
  }
  ok(await page.locator('#btnMac').isDisabled(), 'READMACVL spento sul controller (esiste solo sul dongle)');
  ok(!(await page.locator('#bootHint').isVisible()), 'e l\'avviso sparisce');

  /* Durante la lettura i pulsanti sono spenti e lo stato dice a che punto è. */
  await pulisci(page);
  await page.click('#btnReadAll');
  await page.waitForFunction(() => /\d\/5/.test(document.getElementById('rdProg').textContent), null, { timeout: 3000 });
  ok(/lettura in corso/.test(await txt(page, '#rdStato')) && /\d\/5/.test(await txt(page, '#rdProg')),
     'mentre legge: ' + await txt(page, '#rdStato') + ' ' + await txt(page, '#rdProg'));
  ok(await page.locator('#bPitW').isDisabled() && await page.locator('#btnBoot').isDisabled(), 'e i pulsanti sono spenti');
  await idle(page);
  ok(JSON.stringify((await sim(page)).sent) === JSON.stringify(CICLO_CTRL), '«Rileggi tutto» rifà lo stesso ciclo');

  // ===================================================================
  console.log('\n== VERSIONE FIRMWARE (controller) ==');
  s = await act(page, '#btnFw');
  ok(s.sent[0] === '09 11 00 80 02', 'versione con la lettura flash di 0x80: ' + s.sent[0]);
  ok((await txt(page, '#infoOut')).includes('v4.20'), 'decodifica: ' + await txt(page, '#infoOut'));

  // ===================================================================
  /* I frame attesi qui sotto NON sono quelli che genera l'app: sono copiati dalle
     catture USB del programma ufficiale, quelle in cui l'azione è scritta nel nome
     del file e si cambia un campo per volta. Sono tutte su un SCP-3 (prefisso 09):
       ID 5         cattura "scp3 cambio id"            09 02 00 02 03 0f + 05 05 05
       pit lane 26  cattura "scp3 cambio velocita pit"  09 02 00 10 01 1a + 1a
       MAC 12:34    cattura "scp3 cambio mac …12-34…"   09 02 00 20 08 d0 + 12 12 12 ff 34 34 34 ff */
  console.log('\n== CAMPI DEL CONTROLLER (frame delle catture) ==');
  const campo = async (page, f, val, lettura, scrittura, riletto, ciclo) => {
    await page.selectOption('#tgt', f.tgt);
    let s = await act(page, f.read);
    ok(s.sent[0] === lettura, `${f.nome}: lettura ${s.sent[0]} (attesa ${lettura})`);
    await page.fill(f.input, val);
    await page.waitForTimeout(60);
    s = await act(page, f.write);
    ok(JSON.stringify(s.sent.slice(0, 2)) === JSON.stringify(scrittura), `${f.nome}: scrittura ${s.sent.slice(0, 2).join(' | ')}`);
    ok(JSON.stringify(s.sent.slice(2)) === JSON.stringify(ciclo), `${f.nome}: poi la rilettura di tutto (${s.sent.length - 2} letture)`);
    const o = await txt(page, f.out);
    ok(/✓ scritto e riletto uguale/.test(o) && /riavvio/.test(o), `${f.nome}: riscontro → ${o}`);
    ok((await page.inputValue(f.input)).replace(/\s/g, '') === riletto, `${f.nome}: il campo mostra il valore riletto`);
  };
  const ID_CTRL = { nome: 'ID controller', tgt: 'controller', input: '#vCtrlId', read: '#bCtrlIdR', write: '#bCtrlIdW', out: '#oCtrlId' };
  const PIT = { nome: 'velocità pit lane', tgt: 'controller', input: '#vPit', read: '#bPitR', write: '#bPitW', out: '#oPit' };
  const MAC_CTRL = { nome: 'MAC O2 controller', tgt: 'controller', input: '#vMacCtrl', read: '#bMacCtrlR', write: '#bMacCtrlW', out: '#oMacCtrl' };
  await setDev(page, 9, { id: 4 });
  await campo(page, ID_CTRL, '5', '09 12 00 02 02', ['09 02 00 02 03 0f', '05 05 05'], '5', CICLO_CTRL);
  await campo(page, PIT, '26', '09 12 00 10 05', ['09 02 00 10 01 1a', '1a'], '26', CICLO_CTRL);
  page.__dialogs.length = 0;
  await campo(page, MAC_CTRL, '12 34', '09 12 00 20 05', ['09 02 00 20 08 d0', '12 12 12 ff 34 34 34 ff'], '1234', CICLO_CTRL);
  const dlg = page.__dialogs.join(' ');
  ok(/MAC O2/.test(dlg) && /a1:b2/.test(dlg), 'la conferma dice cosa cambia e ricorda il valore letto: ' + dlg.slice(0, 90) + '…');
  ok(await page.locator('[data-tgt="controller"].warnbox').first().isVisible(), 'avviso sul MAC O2 del controller visibile');
  const mw = await txt(page, '[data-tgt="controller"].warnbox >> nth=0');
  ok(/0x70/.test(mw) && /fabbrica/.test(mw) && !/non serve allo scopo/.test(mw), 'e dice che 0x70 è il MAC di fabbrica (De Clone): ' + mw.slice(-110));

  /* Riletto diverso: il dispositivo risponde DO ma il valore non cambia. */
  await setSim(page, { ignoraDati: true });
  await page.fill('#vCtrlId', '7');
  s = await act(page, '#bCtrlIdW');
  let out = await txt(page, '#oCtrlId');
  ok(/riletto 5 invece di 7/.test(out) && !/✓ scritto e riletto/.test(out), 'DO ma riletto diverso → lo dice: ' + out);
  await setSim(page, { ignoraDati: false });

  /* E7:E7 come MAC O2: le auto dalla 4.12b lo prendono per «non abbinata». Si
     avvisa nella conferma, ma la scrittura parte lo stesso. */
  page.__dialogs.length = 0;
  await page.fill('#vMacCtrl', 'e7 e7');
  await page.waitForTimeout(60);
  s = await act(page, '#bMacCtrlW');
  ok(s.sent[1] === 'e7 e7 e7 ff e7 e7 e7 ff', 'MAC O2 E7:E7: scritto lo stesso (avviso, non divieto): ' + s.sent.slice(0, 2).join(' | '));
  ok(/E7:E7/.test(page.__dialogs.join(' ')) && /4\.12b/.test(page.__dialogs.join(' ')),
     'e la conferma avvisa che le auto dalla 4.12b non restano abbinate: ' + page.__dialogs.join(' ').slice(-120));
  page.__dialogs.length = 0;
  await page.fill('#vMacCtrl', '12 34');
  s = await act(page, '#bMacCtrlW');
  ok(!/E7:E7/.test(page.__dialogs.join(' ')), 'con un altro MAC l\'avviso E7:E7 non compare');

  /* Il campo MAC non ha maxlength: il limite lo fa il filtro, altrimenti il browser
     tronca prima che il JS pulisca e incollando due byte se ne perde una cifra. */
  await page.fill('#vMacCtrl', '12:34:56');
  await page.waitForTimeout(60);
  ok((await txt(page, '#pMacCtrl')).includes('12 12 12 ff 34 34 34 ff'),
     'MAC: il testo in eccesso viene scartato, non sposta i byte: ' + await txt(page, '#pMacCtrl'));
  await page.fill('#vCtrlId', '99');
  s = await act(page, '#bCtrlIdW');
  ok(s.sent.length === 0, 'ID fuori intervallo: nessun frame inviato');
  ok((await txt(page, '#oCtrlId')).length > 3, 'e lo dice: ' + await txt(page, '#oCtrlId'));
  await page.fill('#vCtrlId', '5');

  // ===================================================================
  console.log('\n== MODO DEL TONDO (scrittura 0x12, lettura da 0x10 a 5 byte) ==');
  s = await act(page, '.tondo[data-v="0"]');
  ok(JSON.stringify(s.sent.slice(0, 2)) === JSON.stringify(['09 02 00 12 01 00', '00']), 'RCS: 09 02 00 12 01 00 + 00 → ' + s.sent.slice(0, 2).join(' | '));
  ok(s.sent.includes('09 12 00 10 05') && !s.sent.some(f => /^09 12 00 12/.test(f)), 'si rilegge da 0x10 a 5 byte, mai da 0x12');
  ok(/RCS/.test(await txt(page, '#curTondo')) && /✓ scritto e riletto uguale/.test(await txt(page, '#oTondo')),
     'ora RCS, riletto uguale: ' + await txt(page, '#curTondo') + ' — ' + await txt(page, '#oTondo'));
  ok(await page.locator('.tondo[data-v="0"]').getAttribute('aria-pressed') === 'true', 'e il pulsante RCS risulta premuto');
  s = await act(page, '.tondo[data-v="255"]');
  ok(JSON.stringify(s.sent.slice(0, 2)) === JSON.stringify(['09 02 00 12 01 ff', 'ff']), 'TrackCall: 09 02 00 12 01 ff + ff');
  ok(/TrackCall/.test(await txt(page, '#curTondo')), 'ora TrackCall');
  const th = await txt(page, '#fldTondo .mutbox');
  ok(/luci/.test(th) && /Bluetooth/.test(th) && /riavvio/.test(th), 'la spiegazione del tondo c\'è: ' + th.slice(0, 80) + '…');
  /* La soglia sul controller vale 30 conteggi del suo cronometro (circa 98 al
     secondo): un terzo di secondo, non il mezzo secondo di un valore precedente. */
  ok(/terzo di secondo/.test(th) && /da misurare/.test(th) && !/mezzo secondo/.test(th),
     'soglia del tondo tenuto: circa un terzo di secondo, da misurare: ' + (th.match(/tenuto[^.;]*/) || [''])[0]);
  await setDev(page, 9, { tc: 0x55 });
  await act(page, '#btnReadAll');
  ok(/non valido/.test(await txt(page, '#curTondo')) && /TrackCall/.test(await txt(page, '#curTondo')), 'valore strano: ' + await txt(page, '#curTondo'));
  await setDev(page, 9, { tc: 0xff });

  // ===================================================================
  console.log('\n== SCHEMA DELLE FREQUENZE (0x11, sperimentale) ==');
  ok(/sperimentale/i.test(await txt(page, '#fldFreq')), 'segnato «sperimentale»');
  ok(JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('#vFreq option')].map(o => o.value))) === '["2","3","4"]', 'valori offerti: 2, 3, 4');
  await page.selectOption('#vFreq', '4');
  s = await act(page, '#bFreqW');
  ok(JSON.stringify(s.sent.slice(0, 2)) === JSON.stringify(['09 02 00 11 01 04', '04']), 'schema 4: 09 02 00 11 01 04 + 04');
  ok(/^4/.test(await txt(page, '#curFreq')) && /✓/.test(await txt(page, '#oFreq')), 'ora 4: ' + await txt(page, '#oFreq'));
  await setDev(page, 9, { freq: 9 });
  await act(page, '#btnReadAll');
  ok(/torna a 3/.test(await txt(page, '#curFreq')), 'valore fuori da 2..4: ' + await txt(page, '#curFreq'));
  await setDev(page, 9, { freq: 3 });

  // ===================================================================
  console.log('\n== DE CLONE (0x70, poi 0x20) ==');
  await setDev(page, 9, { hi: 0x45, lo: 0x67 });
  await act(page, '#btnReadAll');
  page.__dialogs.length = 0;
  s = await act(page, '#bDeclone');
  ok(s.sent[0] === '09 12 00 70 03', 'prima legge 0x70 con 3 byte (con 2 un MAC 42:41 sembrerebbe «AB»): ' + s.sent[0]);
  ok(JSON.stringify(s.sent.slice(1, 3)) === JSON.stringify(['09 02 00 20 08 d0', '12 12 12 ff 34 34 34 ff']),
     'poi scrive 0x20 = hi hi hi ff lo lo lo ff col MAC di fabbrica: ' + s.sent.slice(1, 3).join(' | '));
  ok(JSON.stringify(s.sent.slice(3)) === JSON.stringify(CICLO_CTRL), 'e rilegge tutto, 0x20 compreso');
  const dd = page.__dialogs.join(' ');
  ok(/12:34/.test(dd) && /45:67/.test(dd) && /riabbinate/.test(dd), 'la conferma dice fabbrica, attuale e che le auto vanno riabbinate: ' + dd.slice(0, 100) + '…');
  ok(/✓ scritto e riletto uguale/.test(await txt(page, '#oDeclone')) && (await txt(page, '#curMacNow')) === '12:34',
     'riscontro: ' + await txt(page, '#oDeclone'));
  page.__dialogs.length = 0;
  s = await act(page, '#bDeclone');
  ok(s.sent.length === 1 && page.__dialogs.length === 0 && /già quello di fabbrica/.test(await txt(page, '#oDeclone')),
     'già di fabbrica: legge 0x70 e non scrive niente → ' + await txt(page, '#oDeclone'));
  /* Una risposta storta a 0x70: niente da scrivere, e lo dice a parole (non con la chiave grezza). */
  await setRead(page, '09 12 00 70 03', [0x12]);
  page.__dialogs.length = 0;
  s = await act(page, '#bDeclone');
  out = await txt(page, '#oDeclone');
  ok(s.sent.length === 1 && page.__dialogs.length === 0 && /0x70/.test(out) && /12/.test(out) && !/fabBad/.test(out) && /niente da scrivere/.test(out),
     '0x70 storto: nessuna scrittura, e il perché a parole → ' + out);
  await setRead(page, '09 12 00 70 03', null);
  /* Un MAC di fabbrica 42:41: letto con 2 byte la risposta sarebbe «41 42», cioè AB. */
  await setDev(page, 9, { chip: [0x41, 0x42] });
  s = await act(page, '#btnReadAll');
  ok(/letto tutto/.test(await txt(page, '#rdStato')) && (await txt(page, '#curFab')) === '42:41' && !(await page.locator('#bPitW').isDisabled()),
     'MAC di fabbrica 42:41: letto, e i comandi restano accesi → ' + await txt(page, '#rdStato'));
  await setDev(page, 9, { chip: [0x34, 0x12] });
  await act(page, '#btnReadAll');

  // ===================================================================
  console.log('\n== CONFERMA DI SCRITTURA: DO, AB, SILENZIO ==');
  await setSim(page, { dataReply: 'AB' });
  await page.fill('#vPit', '30');
  s = await act(page, '#bPitW');
  out = await txt(page, '#oPit');
  ok(!/✓/.test(out) && /AB/.test(out) && /vale ancora 26/.test(out), 'AB sui dati → rifiutato, e dice cosa vale: ' + out);
  ok(JSON.stringify(s.sent.slice(2)) === JSON.stringify(CICLO_CTRL), 'dopo un AB ai dati si rilegge (la sessione è buona)');
  ok(!(await page.locator('#bPitW').isDisabled()), 'dopo un AB ai dati i comandi restano accesi');
  await setSim(page, { dataReply: 'DO' });

  /* Il dongle non ha un tempo limite: senza risposta aspetta ancora, e un comando
     mandato adesso si mescolerebbe con quella. I comandi si spengono fino a un
     nuovo boot, e la riga dice di uscire, riaccendere e rientrare. */
  const spenti = async (descr) => {
    const tutti = [];
    for (const id of ['#bPitR', '#bPitW', '#btnFw', '#btnRead', '#btnWrite', '#btnRaw', '#btnReadAll', '#bDeclone']) tutti.push(await page.locator(id).isDisabled());
    ok(tutti.every(Boolean), `${descr}: comandi a registri spenti`);
    const h = await page.locator('#bootHint').isVisible() ? await txt(page, '#bootHint') : '';
    ok(/Esci/.test(h) && /Entra in boot/.test(h) && /riaccendi/.test(h), `${descr}: e la riga dice di uscire, riaccendere e rientrare — ${h.slice(0, 80)}…`);
    ok(!(await page.locator('#btnStop').isDisabled()) && !(await page.locator('#btnBoot').isDisabled()), `${descr}: «Esci» ed «Entra in boot» restano accesi`);
  };
  const rientra = async (descr) => {
    const s = await act(page, '#btnBoot');
    ok(prima(s.events, 'w:STOPBOOT', 'reset') && s.events.includes('w:BOOT 09'), `${descr}: nuovo boot con STOPBOOT prima: ` + soloBoot(s.events).join(' | '));
    ok(!(await page.locator('#bPitW').isDisabled()) && !(await page.locator('#bootHint').isVisible()), `${descr}: dopo il nuovo boot i comandi si riaccendono`);
  };
  await setSim(page, { dataReply: null });
  s = await act(page, '#bPitW');
  out = await txt(page, '#oPit');
  ok(!/✓/.test(out) && /STOPBOOT/.test(out), 'nessuna risposta ai dati → non confermata, e dice di uscire con STOPBOOT: ' + out);
  ok(s.sent.length === 2, 'e niente rilettura: il dongle aspetta ancora');
  await spenti('dati senza risposta');
  await setSim(page, { dataReply: 'DO' });
  await rientra('dati senza risposta');

  /* Una risposta ai dati che non è né DO né AB: il dongle resta ad aspettare dati,
     e un comando mandato adesso lo prenderebbe per i dati della stessa scrittura. */
  await setSim(page, { dataReply: 'XY' });
  s = await act(page, '#bPitW');
  out = await txt(page, '#oPit');
  ok(!/✓/.test(out) && /58 59/.test(out) && /STOPBOOT/.test(out), 'risposta strana ai dati → non confermata, e dice di uscire: ' + out);
  ok(s.sent.length === 2, 'e niente rilettura: il dongle prenderebbe la lettura per altri dati');
  await spenti('risposta strana ai dati');
  await setSim(page, { dataReply: 'DO' });
  await rientra('risposta strana ai dati');

  await setSim(page, { headerReply: 'AB' });
  s = await act(page, '#bPitW');
  ok(s.sent.length === 1, 'AB all\'intestazione → i dati non partono: ' + s.sent.join(' | '));
  out = await txt(page, '#oPit');
  ok(!/✓/.test(out) && /AB a ogni comando/.test(out), 'e niente conferma, con il perché: ' + out);
  await spenti('AB all\'intestazione');
  ok((await logTxt(page)).includes('AB a tutto'), 'il registro lo annota');
  await setSim(page, { headerReply: 'DO' });
  await rientra('AB all\'intestazione');
  ok((await sim(page)).abAll === false, 'il dongle simulato non risponde più AB a tutto');

  await setSim(page, { headerReply: null });
  s = await act(page, '#bPitW');
  ok(s.sent.length === 1, 'nessun DO all\'intestazione → i dati non partono');
  await spenti('intestazione senza risposta');
  await setSim(page, { headerReply: 'DO' });
  await rientra('intestazione senza risposta');

  /* Anche una LETTURA senza risposta lascia il dongle in attesa. */
  await setRead(page, '09 12 00 10 05', []);
  s = await act(page, '#bPitR');
  await spenti('lettura senza risposta');
  await setRead(page, '09 12 00 10 05', null);
  await rientra('lettura senza risposta');

  /* Nella lettura automatica: un registro muto ferma tutto (il dongle aspetta). */
  await setRead(page, '09 12 00 70 03', []);
  s = await act(page, '#btnReadAll');
  ok(JSON.stringify(s.sent) === JSON.stringify(CICLO_CTRL), 'la lettura arriva fino al registro muto e lì si ferma');
  ok(/fermata/.test(await txt(page, '#rdStato')) && /0x70/.test(await txt(page, '#rdStato')) && /riaccendi/.test(await txt(page, '#rdStato')),
     'e dice dove e cosa fare: ' + await txt(page, '#rdStato'));
  await spenti('registro muto nella lettura automatica');
  await setRead(page, '09 12 00 70 03', null);
  await rientra('registro muto nella lettura automatica');
  /* La versione che non risponde come deve: ci si ferma subito. */
  await setRead(page, '09 11 00 80 02', [0x04]);
  s = await act(page, '#btnReadAll');
  ok(s.sent.length === 1 && /versione non ha dato una risposta valida/.test(await txt(page, '#rdStato')),
     'versione storta → ci si ferma alla prima lettura: ' + await txt(page, '#rdStato'));
  await setRead(page, '09 11 00 80 02', null);
  /* Una risposta di lunghezza sbagliata (non un silenzio): si dice e si va avanti. */
  await setRead(page, '09 12 00 70 03', [0x12]);
  s = await act(page, '#btnReadAll');
  ok(s.sent.length === 5 && /4 su 5/.test(await txt(page, '#rdStato')) && /0x70/.test(await txt(page, '#rdStato')),
     'una risposta storta in mezzo: avanti, e alla fine lo dice → ' + await txt(page, '#rdStato'));
  await setRead(page, '09 12 00 70 03', null);
  await act(page, '#btnReadAll');
  ok((await sim(page)).whileWaiting.length === 0,
     'nessun comando mandato mentre il dongle aspettava ancora una risposta: ' + (await sim(page)).whileWaiting.join(', '));

  // ===================================================================
  console.log('\n== CONSOLE REGISTRI (controller) ==');
  ok(await page.getAttribute('#regL', 'max') === '5', 'il campo «byte da leggere» arriva a 5');
  await page.fill('#regA', '20');
  await page.fill('#regL', '5');
  await page.waitForTimeout(60);
  ok((await txt(page, '#prevR')).includes('09 12 00 20 05'), 'anteprima lettura: ' + await txt(page, '#prevR'));
  s = await act(page, '#btnRead');
  ok(s.sent[0] === '09 12 00 20 05', 'frame di lettura inviato');
  out = await txt(page, '#regOut');
  ok(/12 12 12 ff 34/.test(out) && /✓/.test(out), 'risposta e lunghezza attesa: ' + out);
  ok(/0x12/.test(out), 'i dati ripetuti si leggono come un valore (niente «marcatori RRR»): ' + out);
  /* 2.0.2: l'esito della console si riscrive al cambio di lingua (prima restava
     nella lingua di prima fino al comando dopo) */
  await page.selectOption('#__langsel', 'en');
  await page.waitForTimeout(60);
  out = await txt(page, '#regOut');
  ok(/^read 0x20 \[SCP-3 controller\]/.test(out) && /12 12 12 ff 34/.test(out) && /expected length ✓/.test(out),
     'in inglese l\'esito della lettura è inglese, coi suoi byte: ' + out);
  await page.selectOption('#__langsel', 'it');
  await page.waitForTimeout(60);
  ok(/^lettura 0x20/.test(await txt(page, '#regOut')), 'e tornando all\'italiano, italiano: ' + await txt(page, '#regOut'));
  await setRead(page, '09 12 00 20 05', [0xff, 0xff]);
  s = await act(page, '#btnRead');
  out = await txt(page, '#regOut');
  ok(!/✓/.test(out) && /5/.test(out) && /2/.test(out), 'lunghezza diversa segnalata: ' + out);
  await setRead(page, '09 12 00 20 05', null);

  const nonParte = async (descr, prep, btn = '#btnRead', re = null) => {
    await prep();
    await page.waitForTimeout(60);
    const s = await act(page, btn);
    const o = await txt(page, '#regOut');
    ok(s.sent.length === 0 && o.length > 15 && (!re || re.test(o)), `${descr}: non inviato — ${o.slice(0, 80)}`);
  };
  await nonParte('lettura impostazioni di 0x80', async () => {
    await page.fill('#regA', '80'); await page.fill('#regL', '2'); await page.selectOption('#regOp', '12'); });
  await page.selectOption('#regOp', '11');
  s = await act(page, '#btnRead');
  ok(s.sent[0] === '09 11 00 80 02', 'lettura flash di 0x80 (la versione) consentita: ' + s.sent[0]);
  await nonParte('lettura flash di 6 byte', async () => { await page.fill('#regA', '33'); await page.fill('#regL', '6'); }, '#btnRead', /da 1 a 5/);
  await page.selectOption('#regOp', '12');
  for (const n of ['6', '7', '8']) {
    await nonParte(`0x33 letto con ${n} byte (il difetto di prima)`, async () => { await page.fill('#regA', '33'); await page.fill('#regL', n); }, '#btnRead', /da 1 a 5/);
  }
  await nonParte('0x20 letto con 6 byte', async () => { await page.fill('#regA', '20'); await page.fill('#regL', '6'); });
  await nonParte('lettura di 9 byte', async () => { await page.fill('#regA', '33'); await page.fill('#regL', '9'); });
  s = await (async () => { await page.fill('#regA', '33'); await page.fill('#regL', '5'); return act(page, '#btnRead'); })();
  ok(s.sent[0] === '09 12 00 33 05', 'un registro senza nome si legge fino a 5 byte: ' + s.sent[0]);
  await nonParte('scrittura di 0x80 (DFU)', async () => { await page.fill('#regA', '80'); await page.fill('#regV', 'b1'); }, '#btnWrite');
  await nonParte('MAC con 7 byte invece di 8', async () => { await page.fill('#regA', '20'); await page.fill('#regV', '12 12 12 ff 34 34 34'); }, '#btnWrite');
  await nonParte('scrittura di 0x00 (sola lettura)', async () => { await page.fill('#regA', '00'); await page.fill('#regV', '04'); }, '#btnWrite');
  await nonParte('scrittura di un registro non gestito', async () => { await page.fill('#regA', '33'); await page.fill('#regV', '01'); }, '#btnWrite');
  /* 0x70 sul controller: scriverlo cambia il valore riletto fino al riavvio, e il De
     Clone rimetterebbe in 0x20 un MAC «di fabbrica» inventato. */
  await nonParte('0x70 scritto sul controller (sola lettura)', async () => { await page.fill('#regA', '70'); await page.fill('#regV', 'ab cd'); }, '#btnWrite', /sola lettura/);
  /* 0x12 non ha una lettura: il controller risponderebbe ff qualunque sia il modo. */
  await nonParte('0x12 letto (non si rilegge)', async () => { await page.fill('#regA', '12'); await page.fill('#regL', '1'); }, '#btnRead', /0x10/);
  s = await sim(page);
  ok(!s.writes.some(w => w.reg === 0x70) && JSON.stringify(s.dev[9].chip) === '[52,18]', 'il MAC di fabbrica del modello è rimasto 12:34');

  /* Scrittura in DUE messaggi: intestazione con lunghezza e checksum, poi i dati,
     poi la rilettura e il riscontro come nei campi. */
  await page.fill('#regA', '10');
  await page.fill('#regV', 'cc');
  await page.waitForTimeout(60);
  ok((await txt(page, '#prevW')).includes('09 02 00 10 01 cc') && (await txt(page, '#prevW')).includes('+ cc'),
     'anteprima scrittura, due messaggi: ' + await txt(page, '#prevW'));
  s = await act(page, '#btnWrite');
  ok(JSON.stringify(s.sent.slice(0, 2)) === JSON.stringify(['09 02 00 10 01 cc', 'cc']) && JSON.stringify(s.sent.slice(2)) === JSON.stringify(CICLO_CTRL),
     'scrittura in due messaggi, poi la rilettura: ' + s.sent.slice(0, 2).join(' | '));
  ok(/✓ scritto e riletto uguale/.test(await txt(page, '#regOut')), 'confermata e riletta: ' + await txt(page, '#regOut'));
  /* 2.0.2: al cambio di lingua l'esito della scrittura si riscrive, col suo riscontro */
  await page.selectOption('#__langsel', 'de');
  await page.waitForTimeout(60);
  out = await txt(page, '#regOut');
  ok(/^Schreiben 0x10/.test(out) && !/scritto/.test(out) && /✓/.test(out), 'in tedesco l\'esito della scrittura e il suo riscontro: ' + out);
  await page.selectOption('#__langsel', 'it');
  await page.waitForTimeout(60);
  ok(/^scrittura 0x10/.test(await txt(page, '#regOut')) && /✓ scritto e riletto uguale/.test(await txt(page, '#regOut')), 'e di nuovo in italiano');
  await setSim(page, { dataReply: 'AB' });
  s = await act(page, '#btnWrite');
  ok(!/✓/.test(await txt(page, '#regOut')) && /AB/.test(await txt(page, '#regOut')), 'console: AB sui dati → errore: ' + await txt(page, '#regOut'));
  await setSim(page, { dataReply: 'DO' });

  // ===================================================================
  console.log('\n== ECO DI UN BYTE: MAI UNA SCRITTURA SUBITO DOPO UNA LETTURA DI 1 BYTE ==');
  /* Prima il dongle simulato: una lettura di 1 byte e poi un'intestazione mandate a
     mano, senza passare da doWrite. L'eco dell'intestazione è di un byte, il dongle
     la prende per una lettura e manda ff, e il dispositivo, che aspettava i dati,
     risponde AB. Non è l'AB a tutto: il comando dopo ha la sua risposta. */
  await act(page, '#btnReadAll');
  await setSim(page, { opScambiata: [], ecoCorte: [] });
  let d9 = (await sim(page)).dev[9];
  const difetto = await page.evaluate(async () => {
    const r = [];
    r.push(hx(await sendCollect([0x09, 0x12, 0x00, 0x02, 0x01], 500, x => x.length >= 1)));
    await sleep(15);
    r.push(hx(await sendCollect([0x09, 0x02, 0x00, 0x10, 0x01, 0x1a], 500, x => x.length >= 2)));
    await sleep(15);
    r.push(hx(await sendCollect([0x09, 0x12, 0x00, 0x00, 0x02], 500, x => x.length >= 2)));
    return r;
  });
  s = await sim(page);
  ok(difetto[0] === d9.id.toString(16).padStart(2, '0') && difetto[1] === '41 42' && s.opScambiata.length === 1 && /^09 02 00 10 01 1a preso come 12/.test(s.opScambiata[0]),
     'il dongle simulato fa come quello vero: lettura di 1 byte, poi l\'intestazione presa per una lettura → AB: ' + difetto.join(' | ') + ' — ' + s.opScambiata.join(', '));
  ok(difetto[2] === '04 14' && !s.abAll && s.dev[9].pit === d9.pit,
     'e non è l\'AB a tutto (il comando dopo risponde ' + difetto[2] + '), e la velocità pit lane non è cambiata');
  await setSim(page, { opScambiata: [], ecoCorte: [] });

  /* Il controller dopo la lettura automatica: il ciclo finisce con 0x70 a 3 byte,
     quindi la scrittura parte diretta. */
  await act(page, '#btnReadAll');
  await page.fill('#vPit', '28');
  s = await act(page, '#bPitW');
  ok(JSON.stringify(s.sent.slice(0, 2)) === JSON.stringify(['09 02 00 10 01 1c', '1c']) && /✓ scritto e riletto uguale/.test(await txt(page, '#oPit')),
     'controller, scrittura dopo la lettura automatica: diretta, e riletta uguale → ' + s.sent.slice(0, 2).join(' | '));

  /* Dalla console una lettura di 1 byte si può ancora fare; ma prima della scrittura
     che viene dopo la pagina rilegge la versione con 2 byte, e lo dice. */
  await page.selectOption('#regOp', '12');
  await page.fill('#regA', '02'); await page.fill('#regL', '1');
  await page.waitForTimeout(60);
  s = await act(page, '#btnRead');
  ok(s.sent[0] === '09 12 00 02 01' && /✓/.test(await txt(page, '#regOut')), 'la console legge ancora 1 byte: ' + await txt(page, '#regOut'));
  await page.fill('#regA', '10'); await page.fill('#regV', 'cd');
  await page.waitForTimeout(60);
  s = await act(page, '#btnWrite');
  ok(JSON.stringify(s.sent.slice(0, 3)) === JSON.stringify(['09 12 00 00 02', '09 02 00 10 01 cd', 'cd']) && JSON.stringify(s.sent.slice(3)) === JSON.stringify(CICLO_CTRL),
     'console, lettura di 1 byte poi scrittura: prima la versione a 2 byte, poi la scrittura e la rilettura → ' + s.sent.slice(0, 3).join(' | '));
  ok(/✓ scritto e riletto uguale/.test(await txt(page, '#regOut')), 'e la scrittura va: ' + await txt(page, '#regOut'));
  ok(/rileggo la versione \(2 byte\)/.test(await logTxt(page)), 'il registro dice perché ha letto la versione');
  s = await sim(page);
  ok(s.opScambiata.length === 0 && s.ecoCorte.includes('09 12 00 00 02') && !s.ecoCorte.includes('09 02 00 10 01 cd'),
     'l\'eco di un byte la prende la lettura della versione, e l\'intestazione ha la sua eco giusta: ' + s.ecoCorte.join(', '));
  /* Una lettura dopo una lettura di 1 byte invece va (il programma ufficiale lo fa
     con 0x02 e 0x16): niente lettura in più. */
  await page.fill('#regA', '16'); await page.fill('#regL', '1');
  await page.waitForTimeout(60);
  await act(page, '#btnRead');
  await page.fill('#regA', '20'); await page.fill('#regL', '5');
  await page.waitForTimeout(60);
  s = await act(page, '#btnRead');
  ok(JSON.stringify(s.sent) === JSON.stringify(['09 12 00 20 05']) && /a1 a1 a1 ff b2|12 12 12 ff 34|45 45 45 ff 67/.test(await txt(page, '#regOut')),
     'lettura di 1 byte poi un\'altra lettura: diretta, e la risposta è giusta → ' + await txt(page, '#regOut'));
  /* La lettura della versione che non risponde: niente intestazione, e i comandi si
     spengono come per ogni silenzio. */
  await page.fill('#regA', '02'); await page.fill('#regL', '1');
  await page.waitForTimeout(60);
  await act(page, '#btnRead');
  await setRead(page, '09 12 00 00 02', []);
  await page.fill('#regA', '10'); await page.fill('#regV', 'ce');
  await page.waitForTimeout(60);
  s = await act(page, '#btnWrite');
  out = await txt(page, '#regOut');
  ok(JSON.stringify(s.sent) === JSON.stringify(['09 12 00 00 02']) && /lettura della versione che precede la scrittura/.test(out) && /niente scritto/.test(out),
     'versione muta prima della scrittura: l\'intestazione non parte, e lo dice → ' + out);
  await spenti('versione muta prima della scrittura');
  await setRead(page, '09 12 00 00 02', null);
  await rientra('versione muta prima della scrittura');
  ok((await sim(page)).opScambiata.length === 0, 'in tutto il blocco nessuna intestazione presa per una lettura');

  // ===================================================================
  console.log('\n== SOLO I TRE DISPOSITIVI (console grezza e scritture) ==');
  await page.locator('details summary').click();
  const grezzo = async (val, deveUscire, descr, re = null) => {
    await page.fill('#rawIn', val);
    const s = await act(page, '#btnRaw');
    const o = await txt(page, '#rawOut');
    ok((deveUscire ? s.sent.length >= 1 && s.sent[0] === val.toLowerCase() : s.sent.length === 0) && (!re || re.test(o)),
       `${descr}: ${deveUscire ? 'inviato ' + s.sent[0] : 'non inviato — ' + o.slice(0, 70)}`);
  };
  for (const pfx of ['02', '03', '04', '06', '07', '08', '0b', 'ff']) {
    await grezzo(pfx + ' 12 00 02 01', false, `primo byte ${pfx} (non è uno dei tre)`, /solo con dongle/);
  }
  await grezzo('09 02 00 80 01 b1', false, 'scrittura di 0x80 scritta in esadecimale');
  await grezzo('0a 02 00 80 01 b1', false, '… anche con l\'altro prefisso');
  await grezzo('09 12 00 80 02', false, 'lettura impostazioni di 0x80');
  await grezzo('09 11 00 80 02', true, 'lettura flash di 0x80');
  /* Anche una lettura di 1 byte dalla console grezza: la scrittura dopo, da un campo,
     rilegge prima la versione con 2 byte. */
  await grezzo('09 12 00 16 01', true, 'lettura di 1 byte dalla console grezza');
  await page.fill('#vPit', '29');
  s = await act(page, '#bPitW');
  ok(JSON.stringify(s.sent.slice(0, 3)) === JSON.stringify(['09 12 00 00 02', '09 02 00 10 01 1d', '1d']) && /✓ scritto e riletto uguale/.test(await txt(page, '#oPit')),
     'console grezza, lettura di 1 byte, poi la velocità pit lane: prima la versione a 2 byte → ' + s.sent.slice(0, 3).join(' | '));
  await grezzo('09 12 00 33 06', false, 'lettura di 6 byte dalla console grezza', /da 1 a 5/);
  await grezzo('09 12 00 12 01', false, 'lettura di 0x12 dalla console grezza', /0x10/);
  await grezzo('09 02 00 10 01 1a', false, 'intestazione di scrittura (va fatta dalla console)');
  await grezzo('0a 12 00 02 01', false, 'prefisso di un altro dei tre dispositivi');
  await grezzo('09 12 00 02 01 00 00', false, 'comando più lungo di 6 byte');
  await grezzo(Array(33).fill('09').join(' '), false, '33 byte');
  await grezzo('BOOT', false, 'BOOT a mano');
  await grezzo('DFU', false, 'comando di aggiornamento forzato');
  await grezzo('READLICVL', false, 'lettura della licenza');
  /* E alla radice: write() rifiuta un BOOT o un comando verso un altro dispositivo
     anche se qualcuno lo chiamasse senza passare dai controlli della console. */
  const diretto = await page.evaluate(async () => {
    const r = [];
    /* il dongle riconosce BOOT dai primi 4 caratteri e prende il dispositivo dal
       quinto byte, qualunque sia la lunghezza: un BOOT lungo o corto va fermato uguale */
    for (const b of [[0x06, 0x12, 0, 2, 1], [0x02, 0x12, 0, 2, 1], [0x42, 0x4f, 0x4f, 0x54, 0x06], [0x42, 0x4f, 0x4f, 0x54, 0x03],
                     [0x42, 0x4f, 0x4f, 0x54, 0x06, 0x00], [0x42, 0x4f, 0x4f, 0x54, 0x09, 0x00], [0x42, 0x4f, 0x4f, 0x54]]) {
      try { await write(b); r.push('inviato'); } catch (e) { r.push(e.message); }
    }
    return r;
  });
  ok(diretto.every(m => m !== 'inviato') && /solo con dongle/.test(diretto[0]) && [2, 3, 4, 5, 6].every(i => /BOOT vale solo/.test(diretto[i])),
     'write() rifiuta altri dispositivi e altri BOOT: ' + diretto.map(m => m.slice(0, 30)).join(' | '));
  s = await sim(page);
  ok(s.foreign.length === 0, 'nessun messaggio è arrivato con un altro codice dispositivo' + (s.foreign.length ? ': ' + s.foreign.join(', ') : ''));
  ok(s.readTooLong.length === 0, 'nessuna lettura oltre 5 byte è arrivata a un dispositivo' + (s.readTooLong.length ? ': ' + s.readTooLong.join(', ') : ''));
  ok(s.dfu.length === 0, 'nessuna scrittura di 0x80 è arrivata al dispositivo');
  ok(s.radioTooLong.length === 0, 'nessun comando radio più lungo di 6 byte');

  // ===================================================================
  console.log('\n== DATABASE DEI CONTROLLER: SALVA ==');
  await page.evaluate(() => localStorage.removeItem('o2-bootloader.controller'));
  await page.evaluate(() => { renderDb(); syncUi(); });
  ok(await page.locator('#dbEmpty').isVisible(), 'elenco vuoto: lo dice');
  ok(await page.locator('#btnDbSave').isDisabled(), '«Salva» spento senza un nome');
  ok(await page.locator('#dbWhy').isVisible() && /nome/.test(await txt(page, '#dbWhy')) && /nome/.test(await page.getAttribute('#btnDbSave', 'title') || ''),
     'e dice perché, accanto e nel suggerimento del pulsante: ' + (await page.locator('#dbWhy').isVisible() ? await txt(page, '#dbWhy') : '(niente)'));
  await setDev(page, 9, { id: 6, hi: 0xa1, lo: 0xb2 });
  await page.fill('#dbNome', 'SCP-3 rosso');
  s = await act(page, '#btnDbSave');
  ok(JSON.stringify(s.sent) === JSON.stringify(['09 12 00 02 02', '09 12 00 20 05']), 'rilegge ID (2 byte) e MAC O2 dal controller in boot: ' + s.sent.join(' | '));
  let db = await page.evaluate(() => JSON.parse(localStorage.getItem('o2-bootloader.controller') || '[]'));
  ok(db.length === 1 && db[0].nome === 'SCP-3 rosso' && db[0].id === 6 && db[0].mac === 'a1:b2', 'salvato nel localStorage: ' + JSON.stringify(db));
  ok(/salvato/.test(await txt(page, '#eDbSave')) && (await page.locator('#dbRows tr').count()) === 1, 'e compare in tabella: ' + await txt(page, '#eDbSave'));
  await page.fill('#dbNome', 'SCP-3 rosso bis');
  await act(page, '#btnDbSave');
  db = await page.evaluate(() => JSON.parse(localStorage.getItem('o2-bootloader.controller') || '[]'));
  ok(db.length === 1 && db[0].nome === 'SCP-3 rosso bis' && /aggiornato/.test(await txt(page, '#eDbSave')), 'stesso MAC: aggiorna, non duplica');
  ok(await page.inputValue('#dbSel') === 'a1:b2', 'e resta scelto nella tendina');
  ok(!(await page.locator('#btnDbClone').isDisabled()), '«Clona» acceso sul controller con una voce scelta');
  const fuori = fs.readFileSync(path.join(__dirname, '..', 'web', 'o2-bootloader', 'index.html'), 'utf8');
  ok(!/a1:b2/i.test(fuori), 'niente dati del database nel file della pagina');

  // ===================================================================
  console.log('\n== DATABASE: CLONA SU UN ALTRO SCP-3 ==');
  /* un altro SCP-3, con un altro ID: le auto ascoltano MAC e ID insieme */
  await setDev(page, 9, { id: 3, hi: 0x45, lo: 0x67 });
  await act(page, '#btnReadAll');
  page.__dialogs.length = 0;
  s = await act(page, '#btnDbClone');
  ok(JSON.stringify(s.sent.slice(0, 2)) === JSON.stringify(['09 02 00 20 08 f7', 'a1 a1 a1 ff b2 b2 b2 ff']),
     'scrive in 0x20 il MAC salvato: ' + s.sent.slice(0, 2).join(' | '));
  ok(/stesse auto/.test(page.__dialogs.join(' ')) && /De Clone/.test(page.__dialogs.join(' ')) && /45:67/.test(page.__dialogs.join(' ')),
     'la conferma spiega il clone e come tornare indietro: ' + page.__dialogs.join(' ').slice(0, 100) + '…');
  ok(/ID 3/.test(page.__dialogs.join(' ')) && /ID 6/.test(page.__dialogs.join(' ')) && /stesso ID/.test(page.__dialogs.join(' ')) && /ID diversi/.test(page.__dialogs.join(' ')),
     'la conferma mostra i due ID e avvisa che con ID diversi non comanda le stesse auto: ' + page.__dialogs.join(' ').slice(-160));
  ok(/stesso ID/.test(await txt(page, '#dbCard .warnbox')) && /stesso ID/.test(await txt(page, '[data-tgt="controller"].warnbox >> nth=0')),
     'anche gli avvisi del clone e del MAC O2 dicono «a parità di ID»');
  ok(/✓ scritto e riletto uguale/.test(await txt(page, '#eDbClone')), 'riscontro: ' + await txt(page, '#eDbClone'));
  s = await act(page, '#btnDbClone');
  ok(s.sent.length === 0 && /già il MAC O2/.test(await txt(page, '#eDbClone')), 'già uguale: niente da scrivere');
  /* stesso ID: la conferma non avvisa di niente in più */
  await setDev(page, 9, { id: 6, hi: 0x45, lo: 0x67 });
  await act(page, '#btnReadAll');
  page.__dialogs.length = 0;
  s = await act(page, '#btnDbClone');
  ok(s.sent.length >= 2 && !/ID diversi/.test(page.__dialogs.join(' ')), 'con lo stesso ID nessun avviso sugli ID');

  // ===================================================================
  console.log('\n== USCITA DAL BOOT E AUTO (prefisso 0a) ==');
  await page.selectOption('#vFreq', '4');
  s = await act(page, '#btnStop');
  ok(prima(s.events, 'w:STOPBOOT', 'reset') && prima(s.events, 'reset', 'open') && prima(s.events, 'open', 'dtr'),
     'Esci: STOPBOOT, riavvio, porta riaperta da sola: ' + s.events.join(' | '));
  ok(/connesso/.test(await txt(page, '#st')) && /non in boot/.test(await txt(page, '#bootSt')), 'di nuovo connesso, fuori dal boot');
  ok((await txt(page, '#curFab')) === '—' && !(await txt(page, '#rdStato')), 'uscendo, i valori letti si azzerano');
  ok(await page.inputValue('#vFreq') === '3', 'e la tendina delle frequenze torna a 3, quello di serie (senza lettura «Scrivi» non manda un valore sperimentale)');
  await page.selectOption('#tgt', 'chip');
  s = await act(page, '#btnBoot');
  ok(JSON.stringify(soloBoot(s.events)) === JSON.stringify(['w:BOOT 0a']),
     'porta appena riaperta dopo un riavvio: BOOT 0a diretto, senza un altro STOPBOOT: ' + soloBoot(s.events).join(' | '));
  ok(JSON.stringify(s.sent.slice(1)) === JSON.stringify(CICLO_AUTO), 'lettura automatica dell\'auto: ' + s.sent.slice(1).join(' | '));
  ok(/chip/.test(await txt(page, '#bootSt')), 'in boot sul chip auto: ' + await txt(page, '#bootSt'));
  ok((await txt(page, '#curMode')) === '3 = oXigen-SSD (di serie)' && (await page.inputValue('#vPair')) === 'e7 e7',
     'modo e abbinamento letti: ' + await txt(page, '#curMode'));

  console.log('\n== MODO DELL\'AUTO (0x16) ==');
  const modi = await page.evaluate(() => [...document.querySelectorAll('.carmode')].map(b => b.textContent.trim() + '=' + b.dataset.v).join(' '));
  ok(modi === 'oXigen=2 oXigen-SSD=3 SSD=0 D132=4', 'i quattro pulsanti del programma ufficiale: ' + modi);
  ok(await page.getByRole('group', { name: "Modo dell'auto" }).count() === 1, 'i quattro pulsanti sono un gruppo col nome «Modo dell\'auto»');
  page.__dialogs.length = 0;
  s = await act(page, '.carmode[data-v="2"]');
  ok(JSON.stringify(s.sent.slice(0, 2)) === JSON.stringify(['0a 02 00 16 01 02', '02']) && JSON.stringify(s.sent.slice(2)) === JSON.stringify(CICLO_AUTO),
     'oXigen, subito dopo la lettura automatica (che sull\'auto finisce con 0x16): 0a 02 00 16 01 02 + 02, poi la rilettura');
  ok((await sim(page)).opScambiata.length === 0, 'e il dongle simulato ha preso l\'intestazione per una scrittura (eco di 2 byte)');
  ok(page.__dialogs.length === 0, 'oXigen (2) va bene sulla pista oXigen: nessuna conferma');
  ok((await txt(page, '#curMode')) === '2 = oXigen' && /✓ scritto e riletto uguale/.test(await txt(page, '#oMode')), 'ora oXigen: ' + await txt(page, '#oMode'));
  ok(await page.locator('.carmode[data-v="2"]').getAttribute('aria-pressed') === 'true', 'e il pulsante risulta premuto');
  /* SSD (0) e D132 (4) sono i modi «puri» di altri sistemi: gli scambi oXigen non
     vedono più l'auto. Un clic sbagliato non deve bastare. */
  page.__dialogs.length = 0;
  s = await act(page, '.carmode[data-v="4"]');
  ok(s.sent[0] === '0a 02 00 16 01 04' && (await txt(page, '#curMode')) === '4 = D132 (Carrera)', 'D132 = 4, lo stesso valore che il Bluetooth chiama Carrera: ' + await txt(page, '#curMode'));
  ok(page.__dialogs.length === 1 && /scambi oXigen/.test(page.__dialogs[0]) && /D132/.test(page.__dialogs[0]),
     'D132: prima chiede conferma, e dice degli scambi oXigen: ' + (page.__dialogs[0] || '').slice(0, 110) + '…');
  page.__dialogs.length = 0;
  page.__rifiuta = true;
  s = await act(page, '.carmode[data-v="0"]');
  page.__rifiuta = false;
  ok(page.__dialogs.length === 1 && /scambi oXigen/.test(page.__dialogs[0]) && s.sent.length === 0,
     'SSD con «Annulla» nella conferma: niente parte');
  for (const [v, re] of [[1, /SSD ibrido/], [5, /D132 ibrido/], [7, /non valido.*3/]]) {
    await setDev(page, 10, { mode: v });
    await act(page, '#btnReadAll');
    ok(re.test(await txt(page, '#curMode')), `in lettura ${v}: ` + await txt(page, '#curMode'));
  }
  await setDev(page, 10, { mode: 3 });
  const mh = await txt(page, '#fldMode .mutbox');
  ok(/configuratore Bluetooth/.test(mh) && /riavvio/.test(mh), 'la spiegazione rimanda al configuratore Bluetooth');
  ok(/LED a infrarossi/.test(mh) && /scambi oXigen/.test(mh) && /Carrera/.test(mh) && /2 o 3/.test(mh),
     'e dice cosa cambia davvero (il LED a infrarossi) e quali valori servono sulla pista oXigen: ' + mh.slice(0, 90) + '…');

  /* Sull'auto i frame sono gli stessi delle catture SCP-3, col prefisso 0a. */
  const ID_CAR = { nome: 'ID auto', tgt: 'chip', input: '#vCarId', read: '#bCarIdR', write: '#bCarIdW', out: '#oCarId' };
  const PAIR = { nome: 'abbinamento auto', tgt: 'chip', input: '#vPair', read: '#bPairR', write: '#bPairW', out: '#oPair' };
  await campo(page, ID_CAR, '5', '0a 12 00 02 02', ['0a 02 00 02 03 0f', '05 05 05'], '5', CICLO_AUTO);
  page.__dialogs.length = 0;
  await campo(page, PAIR, '12 34', '0a 12 00 20 05', ['0a 02 00 20 08 d0', '12 12 12 ff 34 34 34 ff'], '1234', CICLO_AUTO);
  ok(/abbinamento/i.test(page.__dialogs.join(' ')) && !/clon/i.test(page.__dialogs.join(' ')),
     'sull\'auto 0x20 è l\'abbinamento, non un clone: ' + page.__dialogs.join(' ').slice(0, 80) + '…');
  ok(/Abbinamento/.test(await txt(page, 'label[for="vPair"]')), 'etichetta: ' + await txt(page, 'label[for="vPair"]'));
  page.__dialogs.length = 0;
  await page.fill('#vPair', 'e7e7');
  await page.waitForTimeout(60);
  s = await act(page, '#bPairW');
  ok(s.sent[1] === 'e7 e7 e7 ff e7 e7 e7 ff' && /non abbinata/.test(page.__dialogs.join(' ')),
     'abbinamento E7:E7 sull\'auto: scritto, con l\'avviso «non abbinata»: ' + page.__dialogs.join(' ').slice(-110));
  ok(!(await page.locator('#vPit').isVisible()), 'niente velocità pit lane sull\'auto (la ignora)');
  ok(!(await page.locator('#vMacCtrl').isVisible()) && !(await page.locator('#fldFreq').isVisible()) && !(await page.locator('#fldTondo').isVisible()) && !(await page.locator('#fldDeclone').isVisible()),
     'niente MAC O2, frequenze, tondo né De Clone sull\'auto');
  ok(await page.locator('[data-tgt="chip"].warnbox').isVisible() &&
     !(await page.locator('[data-tgt="controller"].warnbox >> nth=0').isVisible()), 'avviso dell\'abbinamento, non quello del MAC O2');
  await nonParte('pit lane (0x10) scritto sull\'auto', async () => { await page.fill('#regA', '10'); await page.fill('#regV', '1a'); }, '#btnWrite');
  await nonParte('0x70 scritto sull\'auto', async () => { await page.fill('#regA', '70'); await page.fill('#regV', '12 34'); }, '#btnWrite');
  await nonParte('0x12 (tondo) scritto sull\'auto', async () => { await page.fill('#regA', '12'); await page.fill('#regV', '00'); }, '#btnWrite');

  // ===================================================================
  console.log('\n== DATABASE: COLLEGA L\'AUTO A UN CONTROLLER ==');
  ok(!(await page.locator('#btnDbLink').isDisabled()) && !(await page.locator('#btnDbLink').isHidden()), '«Collega» acceso sull\'auto, col controller scelto');
  page.__dialogs.length = 0;
  await setDev(page, 10, { id: 3, hi: 0xe7, lo: 0xe7 });
  await act(page, '#btnReadAll');
  s = await act(page, '#btnDbLink');
  ok(JSON.stringify(s.sent.slice(0, 4)) === JSON.stringify(['0a 02 00 02 03 12', '06 06 06', '0a 02 00 20 08 f7', 'a1 a1 a1 ff b2 b2 b2 ff']),
     'ID 6 e poi abbinamento a1:b2: ' + s.sent.slice(0, 4).join(' | '));
  ok(JSON.stringify(s.sent.slice(4)) === JSON.stringify(CICLO_AUTO), 'poi una rilettura sola, alla fine');
  ok(/SCP-3 rosso bis/.test(page.__dialogs.join(' ')) && /ID 3/.test(page.__dialogs.join(' ')) && /e7:e7/.test(page.__dialogs.join(' ')),
     'la conferma ricorda i valori attuali: ' + page.__dialogs.join(' ').slice(0, 110) + '…');
  out = await txt(page, '#eDbLink');
  ok(/ID: ✓ scritto e riletto uguale/.test(out) && /abbinamento: ✓ scritto e riletto uguale/.test(out), 'riscontro dei due: ' + out);
  ok((await sim(page)).opScambiata.length === 0, '«Collega» subito dopo la lettura automatica: nessuna delle due intestazioni presa per una lettura');
  /* Metà fatto: l'ID passa, l'abbinamento no. */
  await setDev(page, 10, { id: 3, hi: 0xe7, lo: 0xe7 });
  await setSim(page, { abDatiReg: 0x20 });
  await act(page, '#btnReadAll');
  s = await act(page, '#btnDbLink');
  out = await txt(page, '#eDbLink');
  ok(/metà fatto/.test(out) && /ID: ✓/.test(out) && /abbinamento: ✗/.test(out), 'seconda scrittura rifiutata → «metà fatto»: ' + out);
  await setSim(page, { abDatiReg: null });

  // ===================================================================
  console.log('\n== DATABASE: ESPORTA, IMPORTA, TOGLI, CANCELLA ==');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#btnDbExport')]);
  const esportato = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
  ok(esportato.app === 'o2-bootloader' && esportato.controller.length === 1 && esportato.controller[0].mac === 'a1:b2' && /\.json$/.test(dl.suggestedFilename()),
     'esportato: ' + dl.suggestedFilename() + ' ' + JSON.stringify(esportato.controller));
  const importa = { app: 'o2-bootloader', tipo: 'controller', formato: 1, controller: [
    { nome: 'Verde', id: 7, mac: '0a:0b' }, { nome: '', id: 3, mac: '01:02' }, { nome: 'Rotto', id: 40, mac: '0c:0d' }, { nome: 'Rosso', id: 6, mac: 'A1:B2' }] };
  await page.setInputFiles('#dbFile', { name: 'db.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(importa)) });
  await page.waitForTimeout(300);
  db = await page.evaluate(() => JSON.parse(localStorage.getItem('o2-bootloader.controller') || '[]'));
  ok(db.length === 2 && db.some(v => v.nome === 'Verde' && v.mac === '0a:0b') && db.some(v => v.nome === 'Rosso' && v.mac === 'a1:b2'),
     'importato: uno nuovo, uno aggiornato (stesso MAC): ' + db.map(v => v.nome + ' ' + v.mac).join(', '));
  ok(/importati 2/.test(await txt(page, '#eDb')) && /1 nuovi/.test(await txt(page, '#eDb')) && /scartati 2/.test(await txt(page, '#eDb')), 'e lo dice: ' + await txt(page, '#eDb'));
  await page.setInputFiles('#dbFile', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('non json') });
  await page.waitForTimeout(300);
  ok(/file non valido/.test(await txt(page, '#eDb')) && (await page.evaluate(() => JSON.parse(localStorage.getItem('o2-bootloader.controller') || '[]').length)) === 2,
     'file non valido: rifiutato, elenco intatto');
  /* 2.0.2: un nome o un ID che è un oggetto (col suo `toString` che non è una
     funzione, un file scritto a mano) faceva lanciare la lettura della voce:
     l'importazione finiva in errore senza dire niente, e una voce così
     nell'elenco salvato buttava via tutte le altre alla prima scrittura. Ora si
     scarta lei sola. */
  {
    const storto = { controller: [{ nome: { toString: 1 }, id: 5, mac: '0e:0f' }, { nome: 'Giallo', id: { toString: 1 }, mac: '0e:10' },
      { nome: 'Blu', id: 4, mac: '0e:11' }] };
    await page.setInputFiles('#dbFile', { name: 'storto.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(storto)) });
    await page.waitForTimeout(300);
    db = await page.evaluate(() => JSON.parse(localStorage.getItem('o2-bootloader.controller') || '[]'));
    ok(db.length === 3 && db.some(v => v.nome === 'Blu') && /importati 1/.test(await txt(page, '#eDb')) && /scartati 2/.test(await txt(page, '#eDb')),
       'voci con nome o ID che non sono testi né numeri: scartate loro sole, e lo dice: ' + await txt(page, '#eDb'));
    await page.evaluate(() => {
      const a = JSON.parse(localStorage.getItem('o2-bootloader.controller'));
      a.push({ nome: { toString: 1 }, id: 9, mac: '0e:12' });
      localStorage.setItem('o2-bootloader.controller', JSON.stringify(a));
    });
    await page.setInputFiles('#dbFile', { name: 'uno.json', mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify({ controller: [{ nome: 'Nero', id: 2, mac: '0e:13' }] })) });
    await page.waitForTimeout(300);
    db = await page.evaluate(() => JSON.parse(localStorage.getItem('o2-bootloader.controller') || '[]'));
    ok(db.length === 4 && ['Verde', 'Rosso', 'Blu', 'Nero'].every(n => db.some(v => v.nome === n)),
       'una voce storta nell\'elenco salvato non butta via le altre alla scrittura dopo: ' + db.map(v => v.nome).join(', '));
    await page.evaluate(() => {
      const a = JSON.parse(localStorage.getItem('o2-bootloader.controller')).filter(v => v.nome !== 'Blu' && v.nome !== 'Nero');
      localStorage.setItem('o2-bootloader.controller', JSON.stringify(a));
    });
    /* si torna a Verde e Rosso, e un'importazione di Rosso ridisegna l'elenco */
    await page.setInputFiles('#dbFile', { name: 'rosso.json', mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify({ controller: [{ nome: 'Rosso', id: 6, mac: 'A1:B2' }] })) });
    await page.waitForTimeout(300);
  }
  await page.selectOption('#dbSel', '');
  ok(await page.locator('#btnDbLink').isDisabled() && /scegli prima un controller salvato/.test(await txt(page, '#dbWhy')) &&
     /scegli/.test(await page.getAttribute('#btnDbLink', 'title') || ''), 'nessuno scelto: «Collega» spento, e dice di sceglierne uno: ' + await txt(page, '#dbWhy'));
  await page.selectOption('#dbSel', 'a1:b2');
  ok(!(await page.locator('#btnDbLink').isDisabled()) && await page.locator('#dbWhy').isHidden(), 'scelto: «Collega» acceso e la riga sparisce');
  ok(/Verde/.test(await page.getAttribute('#dbRows .dbdel[data-mac="0a:0b"]', 'aria-label') || ''), 'ogni «Togli» dice quale controller toglie');
  page.__dialogs.length = 0;
  await page.click('#dbRows .dbdel[data-mac="0a:0b"]');
  await page.waitForTimeout(150);
  ok(/Verde/.test(page.__dialogs.join(' ')) && (await page.locator('#dbRows tr').count()) === 1, 'togli una voce, con conferma');
  await page.click('#btnDbClear');
  await page.waitForTimeout(150);
  ok(await page.evaluate(() => localStorage.getItem('o2-bootloader.controller')) === null && await page.locator('#dbEmpty').isVisible(), 'cancella tutto');
  ok(await page.locator('#btnDbLink').isDisabled(), 'senza voci «Collega» si spegne');
  ok(await page.locator('#dbWhy').isVisible() && /serve un controller salvato/.test(await txt(page, '#dbWhy')), 'e dice perché (senza voci: salvarne o importarne una): ' + (await page.locator('#dbWhy').isVisible() ? await txt(page, '#dbWhy') : '(niente)'));

  // da boot su un dispositivo a boot su un altro
  await page.selectOption('#tgt', 'controller');
  await page.waitForTimeout(60);
  ok(await page.locator('#bCtrlIdR').isDisabled(), 'in boot sull\'auto i campi del controller restano spenti');
  ok(/controller/i.test(await txt(page, '#bootHint')), 'e la riga dice di rientrare in boot: ' + (await txt(page, '#bootHint')).slice(0, 70));
  s = await act(page, '#btnBoot');
  ok(prima(s.events, 'w:STOPBOOT', 'reset') && prima(s.events, 'dtr', 'w:BOOT 09') && !s.events.includes('close'),
     'in boot STOPBOOT basta, senza riaprire prima: ' + soloBoot(s.events).join(' | '));

  // ===================================================================
  console.log('\n== DONGLE (prefisso 0c) ==');
  await page.selectOption('#tgt', 'dongle');
  s = await act(page, '#btnBoot');
  const scr = dopoUltimaApertura(s.events);
  ok(JSON.stringify(scr.slice(0, 2)) === JSON.stringify(['w:BOOT 05', 'w:BOOT 0c']), 'BOOT 05 poi BOOT 0c dopo il riavvio: ' + scr.join(' | '));
  ok(JSON.stringify(scr.slice(2)) === JSON.stringify(['w:0c 11 00 00 02', 'w:READMACVL']), 'poi da solo versione e MAC del dongle');
  ok((await txt(page, '#infoOut')).includes('v4.15') && (await txt(page, '#infoOut')).includes('12:34:56:78:9A:BC'), 'info dalla lettura automatica: ' + await txt(page, '#infoOut')); // allow-secret
  s = await act(page, '#btnFw');
  ok(s.sent[0] === '0c 11 00 00 02' && (await txt(page, '#infoOut')).includes('v4.15'), 'versione dongle: ' + await txt(page, '#infoOut'));
  s = await act(page, '#btnMac');
  ok(s.sent[0] === '52 45 41 44 4d 41 43 56 4c', 'READMACVL inviato');
  /* READMACVL manda già il byte più significativo per primo: non si gira. */
  ok((await txt(page, '#infoOut')).includes('12:34:56:78:9A:BC'), 'MAC del dongle non invertito: ' + await txt(page, '#infoOut')); // allow-secret
  /* I dongle fino alla 4.10a a READMACVL non rispondono: il silenzio si spiega. */
  await setSim(page, { noMacvl: true });
  s = await act(page, '#btnMac');
  ok(/4\.10a/.test(await txt(page, '#infoOut')), 'READMACVL senza risposta: ' + await txt(page, '#infoOut'));
  ok(!(await page.locator('#btnFw').isDisabled()), 'sul dongle il silenzio non spegne i comandi (non passa dalla radio)');
  s = await act(page, '#btnReadAll');
  ok(/1 su 2/.test(await txt(page, '#rdStato')), 'nella lettura automatica il MAC muto si dice, senza fermare niente: ' + await txt(page, '#rdStato'));
  await setSim(page, { noMacvl: false });
  ok(await page.locator('#btnWrite').isDisabled(), 'sul dongle «Scrivi» è spento');
  ok(await page.locator('#conHint').isVisible(), 'e la console dice quali sono le due letture del dongle');
  await page.fill('#regA', '11'); await page.selectOption('#regOp', '12'); await page.fill('#regL', '2');
  await nonParte('0c 12 00 11 02 (il dongle ripeterebbe la risposta precedente)', async () => {});
  await page.fill('#regA', '40'); await page.fill('#regL', '1');
  s = await act(page, '#btnRead');
  ok(s.sent[0] === '0c 12 00 40 01' && /ff/.test(await txt(page, '#regOut')), 'stato aggiornamento: ' + await txt(page, '#regOut'));
  await grezzo('0c 11 04 0e 01', false, 'il vecchio «imposta» del dongle');
  await grezzo('0c 11 00 00 02', true, 'versione dongle a mano');
  await grezzo('06 11 00 00 02', false, 'un altro primo byte anche in boot sul dongle', /solo con dongle/);
  ok((await sim(page)).dongleUnknown.length === 0, 'al dongle non è arrivato nessun 0c che non esiste');
  ok(await page.locator('#btnActRead').isDisabled(), 'READACTIV spento in boot');

  // ===================================================================
  console.log('\n== READACTIV SU UN DONGLE GIÀ ATTIVATO ==');
  await act(page, '#btnStop');
  s = await act(page, '#btnActRead');
  ok(JSON.stringify(s.events.filter(e => e.startsWith('w:'))) === JSON.stringify(['w:READACTIV']),
     'porta appena riaperta: READACTIV diretto: ' + s.events.join(' | '));
  ok(/già attivato/.test(await txt(page, '#actOut')) && /^attivato$/i.test(await txt(page, '#actSt')),
     'nessuna risposta = attivato: ' + await txt(page, '#actOut'));
  s = await act(page, '#btnActRead');
  ok(prima(s.events, 'close', 'open') && prima(s.events, 'dtr', 'w:STOPBOOT') && prima(s.events, 'reset', 'w:READACTIV'),
     'porta già usata: la riapre, STOPBOOT, riavvio, poi READACTIV: ' + s.events.join(' | '));
  s = await sim(page);
  ok(s.dangerous.length === 0, 'in tutta la sessione nessun messaggio letto come comando di gara: ' + s.dangerous.join(', '));
  ok(s.late.length === 0, 'nessun BOOT/STOPBOOT mandato quando non era il primo messaggio: ' + s.late.join(', '));
  ok(s.foreign.length === 0 && s.readTooLong.length === 0, 'in tutta la sessione solo 0c/09/0a e mai letture oltre 5 byte');
  ok(s.opScambiata.length === 0, 'in tutta la sessione nessuna intestazione presa per una lettura (dopo la prova voluta del difetto)' +
     (s.opScambiata.length ? ': ' + s.opScambiata.join(', ') : ''));
  ok(s.overlap.length === 0 && s.tooSoon.length === 0, 'in tutta la sessione mai un messaggio sopra una risposta in arrivo, né prima di 10 ms' +
     (s.overlap.length + s.tooSoon.length ? ': ' + s.overlap.concat(s.tooSoon).join(', ') : ''));

  // ===================================================================
  console.log('\n== TESTI ==');
  const corpo = await page.locator('body').innerText();
  ok((await page.locator('#regTbody tr').count()) === 11, 'tabella dei registri: 11 righe');
  ok(/0x70/.test(await txt(page, '#regTbody')) && /ignorato/.test(await txt(page, '#regTbody')), 'la tabella dice cosa l\'auto ignora');
  ok(/RCS/.test(await txt(page, '#regTbody')) && /TrackCall/.test(await txt(page, '#regTbody')) && /D132/.test(await txt(page, '#regTbody')), 'e i valori di 0x12 e 0x16');
  /* Repo pubblica: i testi dicono i registri col numero e un nome descrittivo, mai
     con gli identificatori interni del firmware (nomi_con_trattino_basso), e non
     citano i sorgenti. Si controllano tutte le stringhe delle cinque lingue, non
     solo quelle a video in questo momento. */
  const stringhe = await page.evaluate(() =>
    Object.values(window.I18N_STRINGS).flatMap(o => Object.values(o)).join(' \n '));
  const ident = stringhe.match(/\b\w+_\w+\b/g) || [];
  ok(ident.length === 0, 'nei testi nessun identificatore interno' + (ident.length ? ': ' + ident.join(', ') : ''));
  const sorgente = fs.readFileSync(path.join(__dirname, '..', 'web', 'o2-bootloader', 'index.html'), 'utf8');
  const vietati = /sorgent|nomi del firmware|firmware names|issue #|reverse(?!\(\))|farsi passare|impersona/i;
  ok(!vietati.test(sorgente), 'nel file nessun riferimento ai sorgenti' + (vietati.test(sorgente) ? ': ' + sorgente.match(vietati)[0] : ''));
  ok(!/READLICVL|CLEARLICV/.test(sorgente), 'l\'app non usa READLICVL né CLEARLICV');
  ok(!/non serve allo scopo|is no use for this/.test(sorgente), 'via la frase «0x70 non serve allo scopo»');
  ok(!/non è documentato|is not documented/.test(sorgente), 'via la frase «il significato dei singoli valori non è documentato»');
  ok(/ARC-Pro/.test(corpo) && /SCP-1 e SCP-2/.test(corpo) && /B1/.test(corpo), 'in «Cosa questa app non fa»: SCP-1/SCP-2, auto A/B e B1, ARC-Pro');
  ok(/debug del dongle \(chron02\)/.test(corpo) && !/aperto il contagiri/.test(corpo), 'chron02 citato col nome nuovo');
  ok(!/spegni i controller|13 byte ogni 10 ms/i.test(corpo), 'niente avviso sulla telemetria in boot (in boot non ne arriva)');
  ok(/04 0f/.test(corpo) && /4\.15b/.test(corpo), 'spiega che la lettera della versione non viene trasmessa');
  ok(/AB<\/code> a ogni comando finché non riceve <code>STOPBOOT/.test(sorgente) && /Un comando alla volta/.test(sorgente) && /al massimo 5 byte/.test(sorgente),
     'le regole del frame dicono dell\'AB a tutto, di un comando alla volta e dei 5 byte');

  for (const [l, re] of [['en', /read/], ['es', /lectura/], ['fr', /lecture/], ['de', /Lesen|gelesen/]]) {
    await page.selectOption('#__langsel', l);
    await page.waitForTimeout(150);
    ok(re.test(await txt(page, '#prevR')) || re.test(await txt(page, '#regTbody')), `anteprima/tabella tradotte in ${l}`);
    ok((await txt(page, '#betaNote')).length > 100 && /B[eê]ta/.test(await txt(page, '#betaNote')) && !/stato sbagliato/.test(await txt(page, '#betaNote')), `nota della beta tradotta in ${l}`);
  }
  await page.selectOption('#__langsel', 'it');

  await page.fill('#noteIn', 'cambiato ID del controller da 4 a 5');
  await page.click('#btnNote');
  ok((await logTxt(page)).includes('cambiato ID del controller da 4 a 5'), 'annotazione finita nel registro');
  await page.close();

  // ===================================================================
  console.log('\n== ATTIVAZIONE (dongle non attivato) ==');
  const p2 = await apri(ctx, { activated: false }, errors);
  s = await act(p2, '#btnConn');
  ok(/non attivato/i.test(await txt(p2, '#actSt')), 'ACTIVENOT all\'apertura → «non attivato»: ' + await txt(p2, '#actSt'));
  ok(await p2.locator('#btnBoot').isDisabled(), 'boot spento');
  ok(/ACTIVENOT/.test(await txt(p2, '#bootHint')), 'e la riga dice perché: ' + (await txt(p2, '#bootHint')).slice(0, 60));
  ok(await p2.locator('#btnActSend').isDisabled() && await p2.locator('#actHint').isVisible(),
     'invio chiave spento prima di READACTIV, e lo dice: ' + await txt(p2, '#actHint'));
  s = await act(p2, '#btnActRead');
  ok(JSON.stringify(s.sent) === JSON.stringify(['52 45 41 44 41 43 54 49 56']), 'READACTIV inviato (niente STOPBOOT: già noto non attivato)');
  /* ACT + MAC negato e in ordine inverso rispetto a READMACVL: si mostra nell'ordine di READMACVL. */
  ok((await txt(p2, '#actOut')).includes('12:34:56:78:9A:BC'), 'MAC nell\'ordine di READMACVL: ' + await txt(p2, '#actOut')); // allow-secret
  ok(/chiave/i.test(await txt(p2, '#actSt')), 'stato: ' + await txt(p2, '#actSt'));
  ok(await p2.locator('#btnBoot').isDisabled() && await p2.locator('#btnRaw').isDisabled(),
     'mentre aspetta la chiave gli altri comandi sono spenti');
  ok(!(await p2.locator('#btnActRead').isDisabled()), 'READACTIV resta disponibile');
  await p2.fill('#actKey', 'AA:BB:CC:DD:EE:F'); // allow-secret
  await p2.waitForTimeout(40);
  ok(await p2.locator('#btnActSend').isDisabled(), 'chiave incompleta: invio spento');
  await p2.fill('#actKey', 'AA:BB:CC:DD:EE:FF'); // allow-secret
  await p2.waitForTimeout(40);
  s = await act(p2, '#btnActSend');
  ok(JSON.stringify(s.sent) === JSON.stringify(['aa bb cc dd ee ff']), 'i 6 byte inoltrati così come scritti: ' + s.sent[0]);
  ok(/ACTIVFAKE/.test(await txt(p2, '#actOut')) && /chiave/i.test(await txt(p2, '#actSt')),
     'ACTIVFAKE: chiave sbagliata, il dongle aspetta ancora: ' + (await txt(p2, '#actOut')).slice(0, 60));
  ok((await logTxt(p2)).includes('chiave di attivazione') && !(await logTxt(p2)).includes('aa bb cc dd ee ff'), 'la chiave non finisce nel registro scaricabile');
  await p2.fill('#actKey', '0A:1B:2C:3D:4E:5F'); // allow-secret
  await p2.waitForTimeout(40);
  s = await act(p2, '#btnActSend');
  ok(/ACTIVDONE/.test(await txt(p2, '#actOut')) && /^attivato$/i.test(await txt(p2, '#actSt')),
     'ACTIVDONE → attivato: ' + await txt(p2, '#actSt'));
  ok(!(await p2.locator('#btnBoot').isDisabled()), 'ora il boot si accende');
  await p2.selectOption('#tgt', 'controller');
  s = await act(p2, '#btnBoot');
  ok(prima(s.events, 'close', 'open') && prima(s.events, 'w:STOPBOOT', 'reset') && s.events.includes('w:BOOT 09') &&
     /boot/.test(await txt(p2, '#bootSt')),
     'dopo l\'attivazione: riapre, STOPBOOT, riavvio, BOOT 09: ' + soloBoot(s.events).join(' | '));
  ok((await sim(p2)).dangerous.length === 0, 'nessun messaggio letto come comando di gara');
  await p2.close();

  // ===================================================================
  console.log('\n== ACTIVENOT PERSO ALL\'APERTURA ==');
  const p3 = await apri(ctx, { activated: false, silentOpen: true }, errors);
  await act(p3, '#btnConn');
  await p3.selectOption('#tgt', 'controller');
  s = await act(p3, '#btnBoot');
  ok(JSON.stringify(s.sent) === JSON.stringify(['53 54 4f 50 42 4f 4f 54']),
     'solo STOPBOOT: alla risposta ACTIVENOT niente BOOT: ' + s.sent.join(' | '));
  ok(/non attivato/i.test(await txt(p3, '#actSt')) && /non in boot/.test(await txt(p3, '#bootSt')),
     'riconosciuto come non attivato: ' + await txt(p3, '#actSt'));
  await p3.close();

  // ===================================================================
  console.log('\n== DISPOSITIVO CHE NON RISPONDE A BOOT ==');
  const p4 = await apri(ctx, { bootOk: { 9: true, 10: false, 12: true } }, errors);
  await act(p4, '#btnConn');
  await p4.selectOption('#tgt', 'chip');
  s = await act(p4, '#btnBoot');
  ok(s.events.lastIndexOf('reset') > s.events.indexOf('w:BOOT 0a') && s.events.lastIndexOf('open') > s.events.lastIndexOf('reset'),
     'il dongle si riavvia da solo e l\'app riapre la porta: ' + s.events.join(' | '));
  ok(/connesso/.test(await txt(p4, '#st')) && /non in boot/.test(await txt(p4, '#bootSt')), 'connesso, fuori dal boot');
  ok(/modalità programmazione/.test(await logTxt(p4)), 'il registro suggerisce la modalità programmazione');
  ok(!(await txt(p4, '#rdStato')), 'e nessuna lettura automatica è partita');
  await p4.close();

  // ===================================================================
  /* Aggiornamento firmware del dongle (DONGLEDFU): il tasto manda il token in boot
     sul dongle e gestisce con grazia sia la porta che cade (il dongle passa in
     aggiornamento) sia il dongle che resta; fuori dal boot sul dongle è spento, col
     perché. Niente qui riprogramma il dongle. */
  console.log('\n== AGGIORNAMENTO FIRMWARE DEL DONGLE (DONGLEDFU) ==');
  const DFUBYTES = '44 4f 4e 47 4c 45 44 46 55';   // "DONGLEDFU", come BOOT/STOPBOOT
  const bootSulDongle = async p => { await act(p, '#btnConn'); await p.selectOption('#tgt', 'dongle'); await act(p, '#btnBoot'); };

  /* 1) Il dongle passa in aggiornamento: la porta cade e NON ricompare. */
  {
    const p = await apri(ctx, { dfuDrops: true }, errors);
    await bootSulDongle(p);
    ok(!(await p.locator('#btnDfu').isDisabled()), 'in boot sul dongle: «Aggiornamento firmware» è acceso');
    const st = await act(p, '#btnDfu');
    ok(st.dfuCmd.length === 1 && st.dfuCmd[0] === DFUBYTES && st.sent.includes(DFUBYTES),
       'manda DONGLEDFU (9 byte ASCII) dallo stesso write() degli altri comandi: ' + st.sent.join(' | '));
    ok(/DONGLEDFU/.test(p.__dialogs.join(' ')) && /procedere/i.test(p.__dialogs.join(' ')),
       'prima chiede conferma (interrompe la sessione): ' + (p.__dialogs[0] || '').slice(0, 90) + '…');
    const o = await txt(p, '#oDfu');
    ok(/modalità aggiornamento/.test(o) && /Web Serial/.test(o) && /strumento/.test(o),
       'esito accanto al pulsante, neutro: ' + o);
    ok(/modalità aggiornamento/.test(await logTxt(p)), 'e nel registro: comando inviato, poi porta caduta');
    ok(!(await p.locator('#btnConn').isDisabled()) && (await p.locator('#btnDisc').isDisabled()) && (await txt(p, '#st')) === 'non connesso',
       'la porta è caduta senza errori e la pagina è tornata scollegata (nessuna riapertura)');
    await p.close();
  }

  /* 2) Il dongle NON passa in aggiornamento: la porta resta, la sessione continua. */
  {
    const p = await apri(ctx, { dfuDrops: false }, errors);
    await bootSulDongle(p);
    const st = await act(p, '#btnDfu');
    ok(st.dfuCmd.length === 1 && st.sent.includes(DFUBYTES), 'manda comunque DONGLEDFU: ' + st.sent.join(' | '));
    ok(/non è passato in modalità aggiornamento/.test(await txt(p, '#oDfu')), 'esito «non passato», senza errori: ' + await txt(p, '#oDfu'));
    ok((await p.locator('#btnConn').isDisabled()) && /in boot/.test(await txt(p, '#bootSt')) && /dongle/i.test(await txt(p, '#bootSt')),
       'ancora collegato e in boot sul dongle: ' + await txt(p, '#bootSt'));
    ok(!(await p.locator('#btnDfu').isDisabled()), 'e il pulsante è di nuovo premibile');
    await p.close();
  }

  /* 3) Fuori dal boot sul dongle: spento, col perché, e nessun DONGLEDFU parte. */
  {
    const p = await apri(ctx, {}, errors);
    await act(p, '#btnConn');                       // connesso, non in boot
    ok(await p.locator('#btnDfu').isDisabled(), 'connesso ma non in boot: il pulsante è spento');
    ok(await p.locator('#dfuWhy').isVisible() && /entra in boot/i.test(await txt(p, '#dfuWhy')),
       'e lo dice accanto: ' + (await p.locator('#dfuWhy').isVisible() ? await txt(p, '#dfuWhy') : '(niente)'));
    await p.selectOption('#tgt', 'controller');     // in boot su un altro dispositivo
    await act(p, '#btnBoot');
    ok(await p.locator('#btnDfu').isDisabled(), 'in boot sul controller: resta spento (DONGLEDFU vale solo sul dongle)');
    ok(await p.locator('#dfuWhy').isVisible() && /dongle/i.test(await txt(p, '#dfuWhy')) && /0c/.test(await txt(p, '#dfuWhy')),
       'col perché dedicato al dongle: ' + await txt(p, '#dfuWhy'));
    const st = await sim(p);
    ok(st.dfuCmd.length === 0 && !st.sent.includes(DFUBYTES), 'e nessun DONGLEDFU è mai partito');
    await p.close();
  }

  /* 4) Conferma annullata: niente DONGLEDFU, sessione intatta. */
  {
    const p = await apri(ctx, { dfuDrops: true }, errors);
    await bootSulDongle(p);
    p.__rifiuta = true;
    const st = await act(p, '#btnDfu');
    p.__rifiuta = false;
    ok(st.dfuCmd.length === 0 && !st.sent.includes(DFUBYTES), 'conferma annullata: nessun DONGLEDFU');
    ok((await p.locator('#btnConn').isDisabled()) && !(await p.locator('#btnDfu').isDisabled()),
       'il dongle resta collegato e in boot');
    await p.close();
  }

  // ===================================================================
  /* Il dongle staccato a mano (utente, 01/01/2027: «quando il dongle si scollega la
     pagina non lo capisce e devo premere prima Disconnetti»). Fino alla 2.1.0 ogni
     caduta della porta passava per un riavvio: dieci secondi di «riapro la porta…»
     con «Connetti» spento, poi «non connesso» senza dire perché. Ora una caduta
     che la pagina non ha chiesto è uno stacco: subito scollegata, lo dice, e
     «Connetti dongle» funziona senza altri gesti. Ogni caso su una pagina nuova. */
  console.log('\n== DONGLE STACCATO A MANO ==');
  const stacca = (p, o) => p.evaluate(o => __sim.stacca(o), o || {});
  /* entro mezzo secondo dallo stacco */
  const eStaccato = async (p, nome) => {
    await p.waitForTimeout(500);
    const st = await txt(p, '#st');
    ok(/staccato/.test(st), nome + ': la targhetta dice «dongle staccato»: ' + st);
    ok(!(await p.locator('#btnConn').isDisabled()) && (await p.locator('#btnDisc').isDisabled()),
       nome + ': «Connetti dongle» è acceso e «Disconnetti» spento, senza altri gesti');
    const vis = await p.locator('#connMsg').count() && await p.locator('#connMsg').isVisible();
    const msg = vis ? await txt(p, '#connMsg') : '(niente)';
    ok(vis && /staccato/.test(msg) && /Connetti dongle/.test(msg), nome + ': e accanto ai pulsanti c\'è scritto cosa è successo: ' + msg);
    ok((await p.evaluate(() => document.body.dataset.busy)) === 'false' && !(await p.locator('#bootSt').isVisible()),
       nome + ': la pagina non è occupata e non si dice più in boot');
    ok(/staccato/.test(await logTxt(p)), nome + ': anche il registro lo dice');
  };
  /* il dongle riattaccato non si apre da solo; «Connetti» lo apre, e il boot va */
  const eRicollega = async (p, nome, tgt) => {
    await pulisci(p);
    await p.evaluate(() => __sim.attacca());
    await p.waitForTimeout(700);
    let st = await sim(p);
    ok(!st.events.includes('open') && /staccato/.test(await txt(p, '#st')),
       nome + ': il dongle riattaccato non viene aperto da solo: ' + st.events.join(' '));
    st = await act(p, '#btnConn');
    ok(st.events.includes('open') && (await txt(p, '#st')) === 'connesso' && !(await p.locator('#connMsg').isVisible()),
       nome + ': «Connetti dongle» lo riapre, e l\'avviso dello stacco sparisce: ' + await txt(p, '#st'));
    if (!tgt) return;
    await p.selectOption('#tgt', tgt);
    st = await act(p, '#btnBoot');
    ok(/in boot/.test(await txt(p, '#bootSt')) && st.dangerous.length === 0, nome + ': e si rientra in boot: ' + await txt(p, '#bootSt'));
  };

  /* 1) fermo, fuori dal boot: come Chrome (read rifiutata, readable nullo, evento) */
  {
    const p = await apri(ctx, {}, errors);
    await act(p, '#btnConn');
    await stacca(p);
    await eStaccato(p, 'fuori dal boot');
    await eRicollega(p, 'fuori dal boot', 'dongle');
    await p.close();
  }
  /* 2) fermo, in boot sul dongle */
  {
    const p = await apri(ctx, {}, errors);
    await bootSulDongle(p);
    await stacca(p);
    await eStaccato(p, 'in boot sul dongle');
    await eRicollega(p, 'in boot sul dongle', 'dongle');
    await p.close();
  }
  /* 3) fermo, in boot su un controller: i valori letti non restano a video */
  {
    const p = await apri(ctx, {}, errors);
    await act(p, '#btnConn');
    await p.selectOption('#tgt', 'controller');
    await act(p, '#btnBoot');
    await stacca(p);
    await eStaccato(p, 'in boot sul controller');
    ok((await txt(p, '#curMacNow')) === '—' && (await txt(p, '#curFab')) === '—' && await p.locator('#btnReadAll').isDisabled(),
       'in boot sul controller: i valori letti dal dispositivo spariscono e i comandi si spengono: ' + await txt(p, '#curMacNow'));
    await eRicollega(p, 'in boot sul controller', 'controller');
    ok((await txt(p, '#curMacNow')) === 'a1:b2' && /letto tutto/.test(await txt(p, '#rdStato')),
       'in boot sul controller: e la lettura automatica riparte: ' + await txt(p, '#rdStato'));
    await p.close();
  }
  /* 4) arriva SOLO l'evento: la read in corso non viene rifiutata */
  {
    const p = await apri(ctx, {}, errors);
    await bootSulDongle(p);
    await stacca(p, { soloEvento: true });
    await eStaccato(p, 'solo l\'evento disconnect');
    await eRicollega(p, 'solo l\'evento disconnect', 'dongle');
    await p.close();
  }
  /* 5) SOLO la read rifiutata, senza evento */
  {
    const p = await apri(ctx, {}, errors);
    await act(p, '#btnConn');
    await stacca(p, { senzaEvento: true });
    await eStaccato(p, 'solo la read rifiutata');
    await eRicollega(p, 'solo la read rifiutata', null);
    await p.close();
  }
  /* 6) durante la lettura automatica: l'operazione si ferma e la pagina si libera */
  {
    const p = await apri(ctx, { staccaSu: '09 12 00 20 05' }, errors);
    await act(p, '#btnConn');
    await p.selectOption('#tgt', 'controller');
    await pulisci(p);
    await p.click('#btnBoot');
    await p.waitForFunction(() => __sim.events.includes('stacco'), null, { timeout: 15000 });
    await eStaccato(p, 'durante la lettura automatica');
    ok(/interrotta/.test(await txt(p, '#rdStato')), 'durante la lettura automatica: la lettura dice di essersi interrotta: ' + await txt(p, '#rdStato'));
    await eRicollega(p, 'durante la lettura automatica', 'controller');
    await p.close();
  }
  /* 7) nessuna read in corso: lo stacco arriva mentre la pagina tiene la porta chiusa
        per riaprirla (STOPBOOT deve essere il primo messaggio). Prima restava
        «connesso» senza porta, e l'unica uscita era «Disconnetti». */
  {
    const p = await apri(ctx, {}, errors);
    await act(p, '#btnConn');
    await act(p, '#btnActRead');                    // un messaggio dopo l'apertura: il boot dopo riapre la porta
    ok(/già attivato/.test(await txt(p, '#actOut')), 'nessuna read in corso: prima un READACTIV (dongle già attivato)');
    await setSim(p, { staccaAllaChiusura: true });
    await pulisci(p);
    await p.click('#btnBoot');
    await p.waitForFunction(() => __sim.events.includes('stacco'), null, { timeout: 15000 });
    const st = await sim(p);
    ok(prima(st.events, 'close', 'stacco') && !st.events.includes('w:STOPBOOT'), 'nessuna read in corso: staccato a porta chiusa, prima di STOPBOOT: ' + st.events.join(' '));
    await eStaccato(p, 'nessuna read in corso');
    await eRicollega(p, 'nessuna read in corso', 'dongle');
    await p.close();
  }
  /* 8) una scrittura fallita non lascia un'attesa di riavvio appesa: lo stacco dopo
        resta uno stacco, non dieci secondi di «riapro la porta…» */
  {
    const p = await apri(ctx, {}, errors);
    await bootSulDongle(p);
    await setSim(p, { scritturaFallisce: 1 });
    await act(p, '#btnStop');
    ok(/scrittura fallita/.test(await logTxt(p)) && (await txt(p, '#st')) === 'connesso',
       'scrittura fallita: l\'errore va nel registro e la porta resta aperta');
    await stacca(p);
    await eStaccato(p, 'dopo una scrittura fallita');
    await p.close();
  }

  /* 9) lo stacco arriva fra open() riuscita e il momento in cui la pagina prende
        chi scrive (mentre aspetta il DTR), durante la riapertura prima di STOPBOOT:
        l'evento `disconnect` passa quando la pagina non ha ancora preso la porta, e
        `writable` è nullo. Prima restava «connesso» con una porta morta. */
  {
    const p = await apri(ctx, {}, errors);
    await act(p, '#btnConn');
    await act(p, '#btnActRead');                    // un messaggio dopo l'apertura: il boot dopo riapre la porta
    await setSim(p, { staccaAlDtr: true });
    await pulisci(p);
    await p.click('#btnBoot');
    await p.waitForFunction(() => __sim.events.includes('stacco'), null, { timeout: 15000 });
    const st = await sim(p);
    ok(prima(st.events, 'open', 'stacco') && !st.events.includes('w:STOPBOOT'),
       'fra apertura e DTR: staccato a porta appena riaperta, prima di STOPBOOT: ' + st.events.join(' '));
    await eStaccato(p, 'fra apertura e DTR');
    await eRicollega(p, 'fra apertura e DTR', 'dongle');
    await p.close();
  }
  /* 10) «non è passato in modalità aggiornamento», poi il dongle viene staccato:
         l'esito di prima non resta accanto a «dongle staccato» (la porta è caduta
         dopo l'attesa: staccato, o passato in aggiornamento in ritardo, da qui non
         si distingue). */
  {
    const p = await apri(ctx, {}, errors);
    await bootSulDongle(p);
    await act(p, '#btnDfu');                        // la conferma la accetta apri()
    ok(/non è passato/.test(await txt(p, '#oDfu')), 'aggiornamento firmware non partito: l\'esito lo dice: ' + await txt(p, '#oDfu'));
    await stacca(p);
    await eStaccato(p, 'dopo «non è passato in aggiornamento»');
    ok((await txt(p, '#oDfu')) === '', 'dopo «non è passato in aggiornamento»: l\'esito di prima non resta accanto a «dongle staccato»: «' + await txt(p, '#oDfu') + '»');
    ok(/non è passato/.test(await logTxt(p)), 'dopo «non è passato in aggiornamento»: nel registro resta');
    await p.close();
  }

  // ===================================================================
  /* Il riavvio che la pagina ha chiesto resta un riavvio: lo si aspetta e si riapre
     (i casi lunghi stanno sopra: STOPBOOT prima di ogni boot, BOOT senza risposta).
     Qui l'attesa vista da chi guarda: «Disconnetti» la annulla, e se scade la
     pagina torna scollegata e lo dice. */
  console.log('\n== RIAVVIO CHIESTO DALLA PAGINA: ATTESA, ANNULLO, SCADENZA ==');
  {
    const p = await apri(ctx, { reappearMs: 3000 }, errors);
    await act(p, '#btnConn');
    await pulisci(p);
    await p.click('#btnBoot');
    await p.waitForFunction(() => __sim.events.includes('reset'), null, { timeout: 15000 });
    await p.waitForTimeout(400);
    ok(/riapro/.test(await txt(p, '#st')) && await p.locator('#btnConn').isDisabled(),
       'durante l\'attesa: «riapro la porta…» e «Connetti» spento: ' + await txt(p, '#st'));
    ok(await p.locator('#bootHint').isVisible() && /Disconnetti/.test(await txt(p, '#bootHint')),
       'la riga dice che «Disconnetti» annulla l\'attesa: ' + await txt(p, '#bootHint'));
    ok(!(await p.locator('#btnDisc').isDisabled()), '«Disconnetti» è acceso durante l\'attesa (prima era spento: la pagina era occupata)');
    if (!(await p.locator('#btnDisc').isDisabled())) await p.click('#btnDisc');
    await p.waitForTimeout(400);
    ok((await txt(p, '#st')) === 'non connesso' && !(await p.locator('#btnConn').isDisabled()) &&
       (await p.evaluate(() => document.body.dataset.busy)) === 'false',
       'annullata: subito «non connesso», «Connetti» acceso, pagina libera: ' + await txt(p, '#st'));
    await p.waitForFunction(() => __sim.events.includes('ricompare'), null, { timeout: 15000 });
    await p.waitForTimeout(600);
    const st = await sim(p);
    ok(!st.events.slice(st.events.indexOf('ricompare')).includes('open') && (await txt(p, '#st')) === 'non connesso',
       'e quando il dongle ricompare non viene riaperto: ' + st.events.join(' '));
    const st2 = await act(p, '#btnConn');
    ok(st2.events.includes('open') && (await txt(p, '#st')) === 'connesso', 'poi «Connetti dongle» funziona');
    await p.close();
  }
  {
    const p = await apri(ctx, { nonRicompare: true }, errors);
    await act(p, '#btnConn');
    const t0 = Date.now();
    await act(p, '#btnBoot');                       // STOPBOOT, la porta cade, il dongle non torna: l'attesa scade
    const sec = (Date.now() - t0) / 1000;
    ok(sec > 9 && sec < 14, 'il dongle non ricompare: l\'attesa dura i suoi 10 s (' + sec.toFixed(1) + ' s)');
    const vis = await p.locator('#connMsg').count() && await p.locator('#connMsg').isVisible();
    const msg = vis ? await txt(p, '#connMsg') : '(niente)';
    ok(vis && /non è ricomparso/.test(msg) && /10 s/.test(msg), 'scaduta: a video c\'è scritto che non è ricomparso: ' + msg);
    ok((await txt(p, '#st')) === 'non connesso' && !(await p.locator('#btnConn').isDisabled()) && (await p.locator('#btnDisc').isDisabled()),
       'e la pagina è tornata scollegata, con «Connetti» acceso: ' + await txt(p, '#st'));
    await p.close();
  }

  // ===================================================================
  console.log('\n== ERRORI JS ==');
  const veri = errors.filter(e => !/Failed to load resource/.test(e));
  ok(veri.length === 0, 'nessun errore JS' + (veri.length ? ': ' + veri.join(' / ') : ''));

  await browser.close();
  console.log(fail ? `\n❌ ${fail} controlli falliti` : '\n✅ TUTTO OK');
  process.exit(fail ? 1 : 0);
})();

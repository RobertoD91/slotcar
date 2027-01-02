/* Test end-to-end di voce e suoni di gara nel Cronometro web (dalla 0.8.0).
 *
 *   cd web && python3 -m http.server 8099 &
 *   NODE_PATH=/opt/node22/lib/node_modules node tools/test-cronometro-annunci.js
 *
 * Il motore dice quale giro è un migliore personale, quale un record della gara
 * e quando comincia l'ultimo giro (race.test.js, da riga di comando). Qui si
 * guarda quello che lì non si vede:
 *   - il riquadro «Voce e suoni»: le caselle coi predefiniti (la voce dice quello
 *     che diceva prima), le preferenze che restano dopo la ricarica, «Prova» e i
 *     ▶, a 320 px senza scorrere di lato, in cinque lingue;
 *   - la frase di un giro con le sole parti accese, «solo i giri veloci», niente
 *     frase se nessuna parte è accesa;
 *   - i suoni di gara: quale suona, uno solo quando ne arrivano più insieme (il
 *     giro che comincia l'ultimo giro, quello che chiude la gara), un passaggio
 *     ripetuto che non risuona, niente con «🔔 Suoni» spento;
 *   - la voce DOPO il suono: la frase parte quando il suono è finito, non sopra;
 *   - (0.8.2) in pratica, dopo lo Stop, la voce non dice chi «vince».
 * Il dongle è finto (lo stesso di test-cronometro-oxigen.js): i giri e i tempi li
 * decide il test. Il tempo lo comanda `page.clock`. Un AudioContext finto registra
 * ogni oscillatore che parte (frequenza, forma, istante); una sintesi vocale
 * finta registra le frasi. Suoni e frasi hanno un contatore in comune, per sapere
 * chi è arrivato prima. Nessun hardware.
 */
const { chromium } = require('playwright');
/* Le due viste del cronometro: ogni azione su un controllo apre prima la vista
   (tabellone o sezione delle impostazioni) che lo contiene. Chi LEGGE la pagina
   dice da quale vista: V.tabellone(page), V.impostazioni(page, sezione). */
const V = require('./cronometro-viste');
const BASE = process.env.BASE || 'http://localhost:8099';
let fail = 0;
const ok = (c, m) => { console.log((c ? '  ✅ ' : '  ❌ ') + m); if (!c) fail++; };

/* Dati di un'auto, 13 byte, come li manda il dongle (vedi test-cronometro-oxigen.js). */
function rec({ id, laps = 0, cnt = 0, trig = 0x80 | 40, ver = 0x12, b0 = 0x80, b9 = 0, t = 0 }) {
  return [b0 | 0x80, id, (cnt >> 8) & 255, cnt & 255, 0, laps & 255, (laps >> 8) & 255, trig, ver, b9,
          (t >> 16) & 255, (t >> 8) & 255, t & 255];
}
const VERSION = [0x04, 0x0f, 0x00, 0x00, 0x00];   // dongle 4.15
/* Le note dei suoni (suoni.js). */
const NOTE = {
  passaggio: [1175], personale: [880, 1175], record: [1047, 1319, 1568],
  ultimo: [988, 988], bandiera: [784, 1047, 1319, 1568]
};
const DURATA = { passaggio: 70, personale: 205, record: 400, ultimo: 550, bandiera: 825 };

/* Gira NELLA PAGINA (addInitScript la serializza): `cfg` arriva come argomento. */
function finti(cfg) {
  window.__osc = []; window.__seq = 0; window.__detto = [];
  class Param { constructor(v) { this.value = v; } setValueAtTime(v) { this.value = v; return this; }
    linearRampToValueAtTime() { return this; } exponentialRampToValueAtTime() { return this; } }
  class Nodo { connect() {} disconnect() {} }
  class AC {
    constructor() { this.state = 'suspended'; this.sampleRate = 44100; this.destination = new Nodo(); window.__ac = this; }
    get currentTime() { return performance.now() / 1000; }
    resume() {
      const e = window.event;
      if (e && e.isTrusted && /^(click|keydown|touchend|pointerup|mouseup|change)$/.test(e.type)) {
        return Promise.resolve().then(() => { this.state = 'running'; });
      }
      return new Promise(() => {});
    }
    createGain() { const n = new Nodo(); n.gain = new Param(1); return n; }
    createOscillator() {
      const n = new Nodo(); n.type = 'sine'; n.frequency = new Param(440);
      n.start = (at) => window.__osc.push({ f: n.frequency.value, tipo: n.type, t: Date.now(), at, seq: ++window.__seq });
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
        if (u.volume === 0 && !u.text) return;          // la frase muta che accende la voce su iPhone
        window.__detto.push({ testo: String(u.text), seq: ++window.__seq, t: Date.now() });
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
    get writable() { return { getWriter: () => ({ async write() {}, releaseLock() {} }) }; },
    get readable() { return this._rs; },
  };
  window.__push = arr => ctrl && ctrl.enqueue(new Uint8Array(arr));
  Object.defineProperty(navigator, 'serial', { configurable: true, value: { async requestPort() { return fake; }, addEventListener() {} } });
  if (!sessionStorage.getItem('__pulito')) {
    localStorage.clear();
    localStorage.setItem('lang', 'it');
    localStorage.setItem('cronometro.cfg', JSON.stringify(cfg));
    sessionStorage.setItem('__pulito', '1');
  }
}

(async () => {
  const browser = await chromium.launch();
  V.segui(browser);
  const errors = [];
  const CFG = { sys: 'oxigen', mode: 'gp', laps: 4, tts: true, slots: [1, 2], opts: { oxigen: { semaforo: 2 } } };
  const ctx = await browser.newContext({ viewport: { width: 1024, height: 900 } });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript(finti, CFG);
  await page.clock.install();
  await page.goto(BASE + '/cronometro/?sistemi=oxigen', { waitUntil: 'networkidle' });

  const run = ms => page.clock.runFor(ms);
  const push = async arr => { await page.evaluate(a => window.__push(a), arr); await run(30); };
  const osc = () => page.evaluate(() => window.__osc.slice());
  const detto = () => page.evaluate(() => window.__detto.slice());
  const azzeraReg = () => page.evaluate(() => { window.__osc = []; window.__detto = []; });
  const stato = () => page.locator('#stateVal').innerText();
  const logTxt = () => page.evaluate(() => document.getElementById('log').textContent);
  /* Quali suoni di gara sono partiti: riconosciuti dalla prima nota e dalla forma. */
  const suoniDi = (o) => {
    const out = [];
    for (let i = 0; i < o.length; i++) {
      const x = o[i];
      for (const [nome, f] of Object.entries(NOTE)) {
        const tipo = nome === 'passaggio' ? 'sine' : 'triangle';
        if (x.f === f[0] && x.tipo === tipo && f.every((ff, k) => o[i + k] && o[i + k].f === ff && o[i + k].tipo === tipo)) {
          out.push({ nome, seq: x.seq, t: x.t }); i += f.length - 1; break;
        }
      }
    }
    return out;
  };
  const casella = (k) => page.locator(`#annunci input[data-voce="${k}"]`);
  const suonoBox = (k) => page.locator(`#annunci input[data-suono="${k}"]`);

  console.log('\n== IL RIQUADRO «VOCE E SUONI» ==');
  /* Dalla 0.11.0 il riquadro è una sezione delle impostazioni (prima era un
     `details` chiuso sotto il tabellone): c'è, ma dal tabellone non si vede
     finché non si apre la sua sezione. */
  await V.tabellone(page);
  ok(await page.locator('#annunci').count() === 1 &&
     await page.evaluate(() => { const a = document.querySelector('#annunci'); return !!a.closest('section[data-sez="voce"]') && !a.getClientRects().length; }),
     'c\'è, nella sezione «Voce e suoni» delle impostazioni, e dal tabellone non si vede');
  await V.impostazioni(page, 'voce');
  ok(/Voce e suoni/.test(await page.locator('section[data-sez="voce"] > h2').innerText()) && await page.locator('#annunci').isVisible(),
     'la sezione col suo titolo: ' + await page.locator('section[data-sez="voce"] > h2').innerText());
  const predVoce = {};
  for (const k of ['chi', 'giro', 'tempo', 'veloce', 'testa', 'ultimo', 'gara']) predVoce[k] = await casella(k).isChecked();
  /* Dalla 0.8.1 «Ultimo giro» a voce è acceso di serie: succede una volta per
     gara, e i due rintocchi da soli non dicono di chi è. */
  ok(JSON.stringify(predVoce) === JSON.stringify({ chi: true, giro: true, tempo: true, veloce: true, testa: true, ultimo: true, gara: true }),
     'voce: predefiniti = gli annunci di prima, più l\'ultimo giro (acceso dalla 0.8.1): ' + JSON.stringify(predVoce));
  ok((await page.inputValue('#voceQuali')) === 'tutti', 'giri da annunciare: tutti');
  const predSuoni = {};
  for (const k of Object.keys(NOTE)) predSuoni[k] = await suonoBox(k).isChecked();
  ok(JSON.stringify(predSuoni) === JSON.stringify({ passaggio: false, personale: true, record: true, ultimo: true, bandiera: true }),
     'suoni: il passaggio spento (con tante auto è rumore), gli altri accesi: ' + JSON.stringify(predSuoni));

  console.log('\n== ▶ E «PROVA» ==');
  await page.click('#annunci button[data-prova="record"]');        // un tocco vero: accende l'audio
  await run(20);
  let o = await osc();
  ok(o.map(x => x.f).join() === NOTE.record.join() && o.every(x => x.tipo === 'triangle'),
     '▶ del record: tre note che salgono, triangolari: ' + o.map(x => x.f).join(', '));
  ok(o.every((x, i) => i === 0 || x.at > o[i - 1].at), 'una dopo l\'altra, non insieme');
  ok(/giro più veloce della gara/.test(await page.getAttribute('#annunci button[data-prova="record"]', 'aria-label')),
     'il ▶ ha un nome per il lettore di schermo: ' + await page.getAttribute('#annunci button[data-prova="record"]', 'aria-label'));
  await azzeraReg();
  await page.click('#voceProva');
  await run(20);
  let d = await detto();
  ok(d.length === 1 && d[0].testo === 'Auto 1, giro 3, 7 secondi e 25, giro veloce. Ultimo giro',
     '«Prova» con le parti di serie (dalla 0.8.1 anche «Ultimo giro»): «' + (d[0] && d[0].testo) + '»');
  await casella('tempo').uncheck();
  await casella('chi').uncheck();
  await azzeraReg();
  await page.click('#voceProva');
  await run(20);
  d = await detto();
  ok(d.length === 1 && d[0].testo === 'giro 3, giro veloce. Ultimo giro', 'senza nome e tempo: «' + (d[0] && d[0].testo) + '»');
  for (const k of ['giro', 'veloce', 'ultimo']) await casella(k).uncheck();
  await azzeraReg();
  await page.click('#voceProva');
  await run(20);
  d = await detto();
  ok(d.length === 1 && d[0].testo === 'Ai giri non dico niente', 'senza nessuna parte del giro (né «ultimo giro») lo dice: «' + (d[0] && d[0].testo) + '»');
  for (const k of ['chi', 'giro', 'tempo', 'veloce', 'ultimo']) await casella(k).check();
  await page.click('#snd');                                     // spegne i suoni
  ok(await page.locator('#annunci button[data-prova="record"]').isDisabled(), 'con 🔔 spento i ▶ sono spenti');
  await page.click('#snd');
  ok(!(await page.locator('#annunci button[data-prova="record"]').isDisabled()), 'e si riaccendono con 🔔');
  await page.click('#tts');
  ok(await page.locator('#voceProva').isDisabled(), 'con 🔊 spenta «Prova» è spento');
  await page.click('#tts');
  ok(!(await page.locator('#voceProva').isDisabled()), 'e si riaccende con 🔊');

  console.log('\n== UNA GARA COI PREDEFINITI ==');
  await page.click('#connect');
  await run(200);
  await push(VERSION);
  await run(300);
  await push(rec({ id: 1 }));
  await push(rec({ id: 2 }));
  await run(150);
  await page.click('#start');
  await run(2100);
  ok(/In gara/.test(await stato()), 'semaforo da 2 s, poi in gara: ' + await stato());
  await push(rec({ id: 1, laps: 0 }));                  // il dongle ha azzerato al verde
  await push(rec({ id: 2, laps: 0 }));
  await run(100);
  await azzeraReg();
  await push(rec({ id: 1, laps: 1, cnt: 4000 }));       // 40,30: il primo dato
  await run(50);
  await push(rec({ id: 2, laps: 1, cnt: 3900 }));       // 39,29: più veloce, ma è il suo primo giro
  await run(300);
  d = await detto(); o = await osc();
  ok(suoniDi(o).length === 0, 'primi giri: nessun suono (non sono record, il passaggio è spento)');
  ok(d.some(x => x.testo === 'Auto 1, giro 1, 40 secondi e 30') && d.some(x => x.testo === 'Auto 2, giro 1, 39 secondi e 29'),
     'e la voce di prima: ' + d.map(x => x.testo).join(' | '));

  await azzeraReg();
  await push(rec({ id: 1, laps: 2, cnt: 3800 }));       // 38,28: migliore suo E della gara
  let s = suoniDi(await osc());
  ok(s.length === 1 && s[0].nome === 'record', 'giro più veloce della gara: il suono del record (' + s.map(x => x.nome) + ')');
  d = await detto();
  ok(d.length === 0, 'e la voce aspetta che il suono finisca: ancora muta dopo 30 ms');
  await run(DURATA.record);
  d = await detto();
  const fr = d.find(x => /^Auto 1, giro 2/.test(x.testo));
  ok(fr && fr.testo === 'Auto 1, giro 2, 38 secondi e 28, giro veloce', 'poi: «' + (fr && fr.testo) + '»');
  ok(fr && s[0] && fr.seq > s[0].seq && fr.t - s[0].t >= DURATA.record - 20,
     'la frase parte quando il suono è finito: ' + (fr && s[0] ? fr.t - s[0].t : '?') + ' ms dopo');

  await azzeraReg();
  await push(rec({ id: 2, laps: 2, cnt: 3850 }));       // 38,79: migliore suo, non della gara
  await run(DURATA.personale + 50);
  s = suoniDi(await osc()); d = await detto();
  ok(s.length === 1 && s[0].nome === 'personale', 'giro migliore del guidatore: due note che salgono (' + s.map(x => x.nome) + ')');
  ok(d.some(x => x.testo === 'Auto 2, giro 2, 38 secondi e 79, giro veloce'), '«giro veloce» anche qui: ' + d.map(x => x.testo).join(' | '));

  await azzeraReg();
  await push(rec({ id: 1, laps: 3, cnt: 3900 }));       // 39,29; comincia l'ultimo giro (3 di 4)
  s = suoniDi(await osc());
  ok(s.length === 1 && s[0].nome === 'ultimo', 'il primo comincia l\'ultimo giro: la campana, due rintocchi (' + s.map(x => x.nome) + ')');
  await run(DURATA.ultimo + 50);
  d = await detto();
  ok(d.map(x => x.testo).join(' | ') === 'Auto 1, giro 3, 39 secondi e 29 | Ultimo giro',
     'la voce, dopo la campana: il giro, poi «Ultimo giro» (acceso di serie): ' + d.map(x => x.testo).join(' | '));

  await azzeraReg();
  await push(rec({ id: 1, laps: 3, cnt: 3900 }));       // lo stesso giro ripetuto
  await run(700);
  ok(suoniDi(await osc()).length === 0 && (await detto()).length === 0, 'un passaggio ripetuto non risuona e non riparla');

  await azzeraReg();
  await push(rec({ id: 2, laps: 3, cnt: 3870 }));       // 38,99: niente di speciale (l'ultimo giro è già stato detto)
  await run(400);
  ok(suoniDi(await osc()).length === 0, 'l\'ultimo giro suona una volta sola per gara');

  await azzeraReg();
  await push(rec({ id: 1, laps: 4, cnt: 3700 }));       // 37,27: record E traguardo
  s = suoniDi(await osc());
  ok(/Finita/.test(await stato()), 'traguardo: ' + await stato());
  ok(s.length === 1 && s[0].nome === 'bandiera',
     'record e bandiera nello stesso passaggio: suona solo la bandiera, il più importante (' + s.map(x => x.nome) + ')');
  ok((await osc()).length === NOTE.bandiera.length, 'nessuna nota di un altro suono sopra: ' + (await osc()).map(x => x.f).join(', '));
  await run(DURATA.bandiera + 50);
  d = await detto();
  const vince = d.find(x => /^Vince/.test(x.testo));
  ok(d.map(x => x.testo).join(' | ') === 'Auto 1, giro 4, 37 secondi e 27, giro veloce | Vince Auto 1!',
     'poi giro e vincitore, nell\'ordine: ' + d.map(x => x.testo).join(' | '));
  ok(vince && s[0] && vince.t - s[0].t >= DURATA.bandiera - 20, 'dopo la bandiera: ' + (vince && s[0] ? vince.t - s[0].t : '?') + ' ms');

  console.log('\n== PRATICA: DOPO LO STOP NESSUNO «VINCE» (0.8.2) ==');
  /* In pratica non c'è una gara da vincere: il tabellone a gara chiusa dice
     «Pratica» (MODES.pratica.vincitore), e dalla 0.8.2 anche la voce, che dice
     «Gara finita» invece di «Vince …». La frase la sceglie il tipo del
     traguardo del motore, come la cella guida: nel GP non cambia niente (il
     registro della voce, più sotto). */
  await page.selectOption('#mode', 'pratica');
  await page.click('#reset');
  await run(1000);
  await page.click('#start');
  await run(2100);
  await push(rec({ id: 1, laps: 0 }));
  await push(rec({ id: 2, laps: 0 }));
  await run(100);
  await push(rec({ id: 1, laps: 1, cnt: 4000 }));
  await push(rec({ id: 2, laps: 1, cnt: 4100 }));
  await push(rec({ id: 1, laps: 2, cnt: 3900 }));
  await run(DURATA.record + 100);
  ok(/In gara/.test(await stato()), 'pratica in corso: ' + await stato());
  await azzeraReg();
  await page.click('#stop');
  await run(DURATA.bandiera + 100);
  s = suoniDi(await osc()); d = await detto();
  ok(/Finita/.test(await stato()) && (await page.locator('#targetVal').innerText()) === 'Pratica',
     'Stop in pratica: «Finita», e la cella guida dice «Pratica»: ' + await page.locator('#targetVal').innerText());
  ok(s.map(x => x.nome).join() === 'bandiera', 'la bandiera suona come sempre (' + s.map(x => x.nome) + ')');
  ok(d.map(x => x.testo).join(' | ') === 'Gara finita', 'e la voce dice «Gara finita», non chi «vince»: ' + d.map(x => x.testo).join(' | '));
  await page.selectOption('#mode', 'gp');               // come prima di questo blocco

  console.log('\n== LE SCELTE CAMBIATE ==');
  /* Passaggio acceso, «Ultimo giro» a voce, solo i giri veloci, niente via e fine. */
  await suonoBox('passaggio').check();
  await casella('ultimo').check();
  await casella('gara').uncheck();
  await page.selectOption('#voceQuali', 'veloci');
  await page.click('#reset');
  await run(1000);
  await azzeraReg();
  await page.click('#start');
  await run(2100);
  ok(/In gara/.test(await stato()), 'gara nuova: ' + await stato());
  ok(!(await detto()).some(x => /Via/.test(x.testo)), 'senza «via e fine» la voce non dice «Via!»');
  await push(rec({ id: 1, laps: 0 }));
  await push(rec({ id: 2, laps: 0 }));
  await run(100);
  await azzeraReg();
  await push(rec({ id: 1, laps: 1, cnt: 4000 }));
  await run(200);
  s = suoniDi(await osc()); d = await detto();
  ok(s.length === 1 && s[0].nome === 'passaggio', 'col passaggio acceso, un tic a ogni giro (' + s.map(x => x.nome) + ')');
  ok(d.length === 0, 'e con «solo i giri veloci» il primo giro non si dice: ' + d.map(x => x.testo).join(' | '));
  await azzeraReg();
  await push(rec({ id: 1, laps: 2, cnt: 4100 }));       // più lento: non è veloce
  await run(300);
  ok(suoniDi(await osc()).map(x => x.nome).join() === 'passaggio' && (await detto()).length === 0, 'un giro lento: il tic, nessuna frase');
  await azzeraReg();
  await push(rec({ id: 1, laps: 3, cnt: 3950 }));       // migliore e record della gara; ultimo giro
  await run(DURATA.ultimo + 50);
  s = suoniDi(await osc()); d = await detto();
  ok(s.map(x => x.nome).join() === 'ultimo', 'record e ultimo giro insieme: suona la campana (' + s.map(x => x.nome) + ')');
  ok(d.map(x => x.testo).join(' | ') === 'Auto 1, giro 3, 39 secondi e 79, giro veloce | Ultimo giro',
     'e la voce: il giro veloce, poi «Ultimo giro»: ' + d.map(x => x.testo).join(' | '));
  await azzeraReg();
  await push(rec({ id: 1, laps: 4, cnt: 4000 }));       // traguardo
  await run(DURATA.bandiera + 100);
  s = suoniDi(await osc()); d = await detto();
  ok(s.map(x => x.nome).join() === 'bandiera', 'al traguardo la bandiera');
  ok(!d.some(x => /Vince|finita/.test(x.testo)), 'ma senza «via e fine» nessun vincitore a voce: ' + d.map(x => x.testo).join(' | '));

  console.log('\n== NESSUNA PARTE DEL GIRO: A OGNI GIRO NON SI DICE NIENTE ==');
  await page.selectOption('#voceQuali', 'tutti');
  for (const k of ['chi', 'giro', 'tempo', 'veloce', 'testa']) await casella(k).uncheck();
  await page.click('#reset');
  await run(1000);
  await page.click('#start');
  await run(2100);
  await push(rec({ id: 1, laps: 0 }));
  await push(rec({ id: 2, laps: 0 }));
  await run(100);
  await azzeraReg();
  await push(rec({ id: 2, laps: 1, cnt: 4000 }));
  await push(rec({ id: 1, laps: 1, cnt: 4200 }));
  await push(rec({ id: 1, laps: 2, cnt: 3800 }));       // passa in testa e fa il record
  await run(900);
  ok((await detto()).length === 0, 'tre giri, un sorpasso, un record: la voce tace');
  ok(suoniDi(await osc()).some(x => x.nome === 'record'), 'i suoni invece ci sono');

  console.log('\n== LE SCELTE RESTANO DOPO LA RICARICA ==');
  await page.reload({ waitUntil: 'networkidle' });
  await V.impostazioni(page, 'voce');
  const dopo = {};
  for (const k of ['chi', 'giro', 'tempo', 'veloce', 'testa', 'ultimo', 'gara']) dopo[k] = await casella(k).isChecked();
  ok(JSON.stringify(dopo) === JSON.stringify({ chi: false, giro: false, tempo: false, veloce: false, testa: false, ultimo: true, gara: false }),
     'voce: ' + JSON.stringify(dopo));
  ok(await suonoBox('passaggio').isChecked() && await suonoBox('bandiera').isChecked(), 'suoni: il passaggio acceso resta acceso');
  const salvato = await page.evaluate(() => JSON.parse(localStorage.getItem('cronometro.cfg')));
  ok(salvato.voce && salvato.voce.ultimo === true && salvato.suoniGara && salvato.suoniGara.passaggio === true,
     'salvate con le altre preferenze: ' + JSON.stringify({ voce: salvato.voce, suoniGara: salvato.suoniGara }));

  console.log('\n== 🔔 SPENTO: NIENTE SUONI DI GARA ==');
  for (const k of ['chi', 'giro', 'tempo', 'veloce']) await casella(k).check();
  await page.click('#snd');
  ok(!(await page.locator('#snd').isChecked()), 'suoni spenti');
  await page.click('#connect');
  await run(200);
  await push(VERSION);
  await run(300);
  await page.click('#start');
  await run(2100);
  await push(rec({ id: 1, laps: 0 }));
  await run(100);
  await azzeraReg();
  let t4 = 0;
  for (let g = 1; g <= 4; g++) {
    if (g === 4) t4 = await page.evaluate(() => Date.now());
    await push(rec({ id: 1, laps: g, cnt: 4000 - g * 50 }));
    await run(100);
  }
  await run(300);
  ok((await osc()).length === 0, 'quattro giri, record, ultimo giro e traguardo: nessun oscillatore');
  d = await detto();
  const ult = d[d.length - 1];
  ok(ult && ult.testo === 'Auto 1, giro 4, 38 secondi e 28, giro veloce' && ult.t - t4 <= 60,
     'la voce parla subito, senza aspettare un suono che non c\'è (' + (ult ? ult.t - t4 : '?') + ' ms): ' +
     d.map(x => x.testo).slice(-2).join(' | '));
  ok(!/suoni: il browser/.test(await logTxt()), 'e nessun «il browser li tiene spenti»: li hai spenti tu');

  console.log('\n== CINQUE LINGUE, SCHERMI STRETTI ==');
  const RAW = /\b(ann|tts|snd)\.[a-zA-Z]/;
  for (const lingua of ['en', 'es', 'fr', 'de', 'it']) {
    await page.selectOption('#lang', lingua);
    await V.impostazioni(page, 'voce');
    const testo = await page.locator('#annunci').innerText();
    const aria = await page.getAttribute('#annunci button[data-prova="bandiera"]', 'aria-label');
    ok(!RAW.test(testo + ' ' + aria) && testo.length > 200, `${lingua}: «${(await page.locator('section[data-sez="voce"] > h2').innerText())}» · ${aria}`);
  }
  for (const [w, h] of [[320, 700], [375, 667], [820, 1180], [1180, 820]]) {
    await page.setViewportSize({ width: w, height: h });
    for (const lingua of ['de', 'it']) {
      await page.selectOption('#lang', lingua);
      const m = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth,
        dentro: [...document.querySelectorAll('#annunci .chk, #annunci button')].every(x => {
          const r = x.getBoundingClientRect(), b = document.getElementById('annunci').getBoundingClientRect();
          return r.left >= b.left - 0.5 && r.right <= b.right + 0.5;
        }) }));
      ok(m.sw <= m.cw && m.dentro, `${w}×${h} ${lingua}: niente scorrimento laterale (${m.sw}/${m.cw}), tutto dentro il riquadro`);
    }
  }
  await page.close();
  await ctx.close();

  /* ⭐ Il registro della voce: un GP simulato a seme fisso, con TUTTE le parti
     della voce e tutti i suoni di gara accesi, scritti per esteso nelle
     preferenze (così un predefinito che cambia non lo tocca). Frasi e suoni,
     nell'ordine e coi millesimi dal primo, devono restare quelli presi sulla
     0.8.0, prima di cambiare lo schermo: il GP cambia disegno, non quello che
     dice e suona. Il registro atteso sta in test-cronometro-annunci.registro.json;
     si riscrive (AGGIORNA=1) solo per un cambio della voce voluto, da dire nel
     commit. */
  console.log('\n== IL REGISTRO DELLA VOCE (GP SIMULATO, TUTTO ACCESO) ==');
  {
    const fs = require('fs');
    const FILE = require('path').join(__dirname, 'test-cronometro-annunci.registro.json');
    const CFG_REG = {
      sys: 'sim', mode: 'gp', laps: 5, tts: true, suoni: true, slots: [1, 2, 3, 4],
      opts: { sim: { seed: 4242, speed: 5, semaforo: 3 } },
      voce: { chi: true, giro: true, tempo: true, veloce: true, testa: true, ultimo: true, gara: true, quali: 'tutti' },
      suoniGara: { passaggio: true, personale: true, record: true, ultimo: true, bandiera: true }
    };
    const cr = await browser.newContext({ viewport: { width: 1180, height: 820 } });
    const pr = await cr.newPage();
    pr.on('pageerror', e => errors.push(String(e)));
    await pr.addInitScript(finti, CFG_REG);
    await pr.clock.install();
    await pr.goto(BASE + '/cronometro/', { waitUntil: 'networkidle' });
    /* l'orologio si ferma: da qui il tempo passa solo con runFor, e i millesimi
       del registro non dipendono da quanto è lenta la macchina */
    await pr.clock.pauseAt((await pr.evaluate(() => Date.now())) + 500);
    await pr.click('#start');                           // un tocco vero: accende voce e audio
    for (let i = 0; i < 260 && !/Finita/.test(await pr.locator('#stateVal').innerText()); i++) await pr.clock.runFor(100);
    await pr.clock.runFor(3000);                        // la bandiera, poi «Vince …»
    const reg = await pr.evaluate(() => {
      const r = window.__osc.map(x => ({ seq: x.seq, t: x.t, v: 'suono ' + x.tipo + ' ' + Math.round(x.f) }))
        .concat(window.__detto.map(x => ({ seq: x.seq, t: x.t, v: 'voce ' + x.testo })))
        .sort((a, b) => a.seq - b.seq);
      const t0 = r.length ? r[0].t : 0;
      return r.map(x => Math.round(x.t - t0) + " " + x.v);
    });
    ok(/Finita/.test(await pr.locator('#stateVal').innerText()), 'la gara simulata finisce: ' + await pr.locator('#stateVal').innerText());
    if (process.env.AGGIORNA) {
      fs.writeFileSync(FILE, JSON.stringify(reg, null, 1) + '\n');
      console.log('  registro riscritto: ' + reg.length + ' righe');
    }
    const atteso = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    let primo = -1;
    for (let i = 0; i < Math.max(atteso.length, reg.length); i++) if (atteso[i] !== reg[i]) { primo = i; break; }
    ok(primo < 0, primo < 0
      ? `frasi e suoni identici al registro della 0.8.0 (${reg.length} righe: ${reg.filter(x => / voce /.test(x)).length} frasi, ${reg.filter(x => / suono /.test(x)).length} note)`
      : `diverso alla riga ${primo}: atteso «${atteso[primo]}», ora «${reg[primo]}»`);
    ok(reg.some(x => / voce Ultimo giro$/.test(x)) && reg.some(x => / voce Vince /.test(x)) && reg.some(x => / voce Via!, gara a 5 giri$/.test(x)),
       'dentro ci sono il via coi giri, l\'ultimo giro e il vincitore');
    await cr.close();
  }

  /* Chi ha già salvato «ultimo giro» spento (un browser che ha provato la 0.8.0)
     lo tiene: il predefinito vale solo per una preferenza che manca. */
  console.log('\n== «ULTIMO GIRO» SPENTO E SALVATO RESTA SPENTO ==');
  {
    const cs = await browser.newContext({ viewport: { width: 1024, height: 900 } });
    const ps = await cs.newPage();
    ps.on('pageerror', e => errors.push(String(e)));
    await ps.addInitScript(finti, Object.assign({}, CFG, { voce: { ultimo: false } }));
    await ps.goto(BASE + '/cronometro/?sistemi=oxigen', { waitUntil: 'networkidle' });
    await V.impostazioni(ps, 'voce');
    const v = {};
    for (const k of ['chi', 'giro', 'ultimo', 'gara']) v[k] = await ps.locator(`#annunci input[data-voce="${k}"]`).isChecked();
    ok(v.ultimo === false && v.chi && v.giro && v.gara, 'la scelta salvata resta, le altre parti prendono il predefinito: ' + JSON.stringify(v));
    await cs.close();
  }

  console.log('\n== ERRORI JS ==');
  const veri = errors.filter(e => !/Failed to load resource/.test(e));
  ok(veri.length === 0, 'nessun errore JS' + (veri.length ? ': ' + veri.slice(0, 3).join(' / ') : ''));

  await browser.close();
  console.log(fail ? `\n❌ ${fail} controlli falliti` : '\n✅ TUTTO OK');
  process.exit(fail ? 1 : 0);
})();

/* Test end-to-end: in che LINGUA parla la voce (cronometro 0.9.1, contagiri DS200).
 *
 *   cd web && python3 -m http.server 8099 &
 *   NODE_PATH=/opt/node22/lib/node_modules node tools/test-cronometro-voce.js
 *
 * Il difetto (provato dall'utente il 30/12/2026, su iPad e sul sito): «a volte»,
 * tornando sulla pagina del cronometro, gli annunci erano in inglese. La voce si
 * sceglieva una volta, appena caricato lo script, quando la lingua della pagina
 * non era ancora decisa (il motore delle traduzioni parte in inglese e legge la
 * lingua salvata solo dopo, all'avvio dell'interfaccia). Se il browser aveva già
 * le voci pronte (Safari quasi sempre; Chrome quando le ha già caricate, per
 * esempio tornando sulla pagina nella stessa scheda) si sceglieva una voce
 * inglese, e l'evento «voci cambiate» non arrivava più a correggerla. Alla prima
 * visita le voci arrivano dopo, e la voce era giusta: per questo «a volte».
 *
 * Qui una sintesi vocale finta che ha le voci SUBITO (al primo getVoices()) e non
 * manda l'evento, oppure le manda dopo, oppure le cambia a pagina aperta (oggetti
 * nuovi, con o senza evento); e si guarda la voce di ogni frase: deve essere
 * della lingua di adesso, presa dalla lista di adesso, e se la lingua non ha
 * voci nessuna voce (solo `lang`, e sceglie il browser). Nessun hardware.
 */
const { chromium } = require('playwright');
/* Le due viste del cronometro: ogni azione su un controllo apre prima la vista
   (tabellone o sezione delle impostazioni) che lo contiene. Chi LEGGE la pagina
   dice da quale vista: V.tabellone(page), V.impostazioni(page, sezione). */
const V = require('./cronometro-viste');
const BASE = process.env.BASE || 'http://localhost:8099';
let fail = 0;
const ok = (c, m) => { console.log((c ? '  ✅ ' : '  ❌ ') + m); if (!c) fail++; };

/* Le voci di un sistema qualunque: l'inglese per primo, come su molti sistemi. */
const VOCI = [['en-US', 'Samantha'], ['en-GB', 'Daniel'], ['it-IT', 'Alice'], ['es-ES', 'Monica'],
              ['fr-FR', 'Thomas'], ['de-DE', 'Anna']];

/* Gira NELLA PAGINA (addInitScript la serializza): `cfg` arriva come argomento.
     cfg.voci    le voci [lang, nome]
     cfg.subito  le voci ci sono già al primo getVoices() (altrimenti la lista è
                 vuota finché il test non chiama __voci)
     cfg.lang    la lingua salvata
     cfg.crono   le preferenze del cronometro */
function finti(cfg) {
  window.__detto = [];
  const fai = (l) => l.map(([lang, name]) => ({ lang, name, voiceURI: 'finta:' + name, localService: true, default: false }));
  let voci = fai(cfg.voci || []);
  let pronte = cfg.subito !== false;
  const ss = new EventTarget();
  Object.assign(ss, {
    pending: false, speaking: false, paused: false, onvoiceschanged: null,
    getVoices() { return pronte ? voci.slice() : []; },
    cancel() {}, resume() {},
    speak(u) {
      if (u.volume === 0 && !u.text) return;          // la frase muta che accende la voce su iPhone
      window.__detto.push({
        testo: String(u.text), lang: u.lang || '',
        voce: u.voice ? u.voice.lang : null, nome: u.voice ? u.voice.name : null,
        /* la voce è un oggetto della lista di ADESSO, non una rimasta da prima */
        attuale: u.voice ? voci.indexOf(u.voice) >= 0 : null
      });
      setTimeout(() => { if (u.onstart) u.onstart({}); if (u.onend) u.onend({}); }, 0);
    }
  });
  Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: ss });
  window.SpeechSynthesisUtterance = function (t) { this.text = t; this.volume = 1; this.voice = null; this.lang = ''; };
  /* La lista cambia (oggetti nuovi), con o senza l'evento. */
  window.__voci = (lista, conEvento) => {
    voci = fai(lista); pronte = true;
    if (conEvento) {
      const e = new Event('voiceschanged');
      ss.dispatchEvent(e);
      if (typeof ss.onvoiceschanged === 'function') ss.onvoiceschanged(e);
    }
  };
  /* Una porta seriale finta per il contagiri DS200 (vedi test-ds200-ui.js). */
  let ctrl = null;
  const stream = new ReadableStream({ start(c) { ctrl = c; } });
  const port = {
    open: async () => {}, close: async () => {}, setSignals: async () => {},
    writable: { getWriter: () => ({ write: async () => {}, releaseLock: () => {} }) },
  };
  Object.defineProperty(port, 'readable', { get: () => stream });
  Object.defineProperty(navigator, 'serial', {
    configurable: true, value: { requestPort: async () => port, getPorts: async () => [port], addEventListener() {} }
  });
  window.__feed = (arr) => ctrl.enqueue(new Uint8Array(arr));
  if (!sessionStorage.getItem('__pulito')) {
    localStorage.clear();
    localStorage.setItem('lang', cfg.lang || 'it');
    if (cfg.crono) localStorage.setItem('cronometro.cfg', JSON.stringify(cfg.crono));
    sessionStorage.setItem('__pulito', '1');
  }
}

/* Un frame del DS200 (vedi test-ds200-ui.js): qui solo le fasi della partenza. */
function frame({ device = 0x02, dataType = 0x00, fn = 0x00, lane = 0x00, time = [0xAA, 0xAA, 0xAA, 0xAA, 0xAA] }) {
  const b = new Array(21).fill(0x00);
  b[0] = 0xE0; b[20] = 0xEB; b[1] = 0x01; b[2] = 0x15; b[3] = device; b[7] = dataType; b[8] = fn;
  b[10] = lane;
  for (let i = 0; i < 5; i++) b[13 + i] = time[i];
  let s = 0; for (let i = 1; i <= 17; i++) s += b[i];
  b[18] = (s + b[19]) & 0xFF;
  return b;
}

(async () => {
  const browser = await chromium.launch();
  V.segui(browser);
  const errors = [];
  /* Il cronometro con la simulazione e il semaforo «Subito»: «Via!» parla subito. */
  const CRONO = { sys: 'sim', mode: 'gp', laps: 3, tts: true, slots: [1, 2], opts: { sim: { semaforo: 0, speed: 1 } } };
  async function apri(cfg, percorso) {
    const ctx = await browser.newContext({ viewport: { width: 1024, height: 900 } });
    const p = await ctx.newPage();
    p.on('pageerror', e => errors.push(String(e)));
    p.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await p.addInitScript(finti, Object.assign({ voci: VOCI, subito: true, lang: 'it', crono: CRONO }, cfg));
    await p.goto(BASE + (percorso || '/cronometro/'), { waitUntil: 'networkidle' });
    return p;
  }
  const ultima = async (p) => (await p.evaluate(() => window.__detto.slice())).pop() || null;
  const descr = (d) => d ? `«${d.testo.slice(0, 40)}» lang=${d.lang} voce=${d.voce || '—'}${d.nome ? ' (' + d.nome + ')' : ''}` : 'nessuna frase';
  /* «Prova» nel riquadro «Voce e suoni»: una frase detta adesso. */
  const prova = async (p) => {
    await p.evaluate(() => { document.getElementById('annunci').open = true; window.__detto = []; });
    await p.click('#voceProva');
    await p.waitForTimeout(80);
    return ultima(p);
  };

  console.log('\n== LE VOCI CI SONO GIÀ, NIENTE EVENTO, LINGUA SALVATA «it» ==');
  let p = await apri({});
  ok((await p.inputValue('#lang')) === 'it' && await p.locator('#tts').isChecked(), 'pagina in italiano, voce accesa dalla volta prima');
  let d = await prova(p);
  ok(d && d.lang === 'it-IT', '«Prova»: lang it-IT: ' + descr(d));
  ok(d && d.voce === 'it-IT' && d.attuale, 'e la voce è italiana (non quella inglese scelta prima della lingua): ' + descr(d));
  await p.evaluate(() => { window.__detto = []; });
  await p.click('#start');                        // collega la simulazione e dà il via («Subito»)
  await p.waitForTimeout(300);
  d = (await p.evaluate(() => window.__detto.slice())).find(x => /Via/.test(x.testo));
  ok(d && d.voce === 'it-IT' && d.lang === 'it-IT', 'il «Via!» della gara, detto fuori da «Prova», è in italiano: ' + descr(d));

  console.log('\n== LA LINGUA CAMBIATA DAL SELETTORE ==');
  await p.selectOption('#lang', 'de');
  d = await prova(p);
  ok(d && d.lang === 'de-DE' && d.voce === 'de-DE', 'in tedesco: ' + descr(d));
  await p.selectOption('#lang', 'it');
  d = await prova(p);
  ok(d && d.lang === 'it-IT' && d.voce === 'it-IT', 'e di nuovo in italiano: ' + descr(d));

  console.log('\n== LE VOCI CAMBIANO A PAGINA APERTA ==');
  await p.evaluate((v) => window.__voci(v, false), VOCI);           // oggetti nuovi, nessun evento
  d = await prova(p);
  ok(d && d.voce === 'it-IT' && d.attuale, 'oggetti nuovi senza evento: la voce viene dalla lista di adesso: ' + descr(d) + ', attuale=' + (d && d.attuale));
  await p.evaluate((v) => window.__voci(v, true), VOCI.slice().reverse());   // con l'evento
  d = await prova(p);
  ok(d && d.voce === 'it-IT' && d.attuale, 'oggetti nuovi con l\'evento: ' + descr(d));
  await p.evaluate(() => window.__voci([['en-US', 'Samantha'], ['fr-FR', 'Thomas']], true));
  d = await prova(p);
  ok(d && d.lang === 'it-IT' && d.voce === null, 'l\'italiano sparisce dalla lista: niente voce, solo lang it-IT (sceglie il browser): ' + descr(d));
  await p.evaluate((v) => window.__voci(v, true), VOCI);

  console.log('\n== LA PAGINA TORNA DAL SECONDO PIANO ==');
  await p.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await p.evaluate((v) => window.__voci(v, false), VOCI);           // al ritorno, la lista rifatta da capo
  await p.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  d = await prova(p);
  ok(d && d.voce === 'it-IT' && d.attuale, 'tornando sulla pagina: italiano, dalla lista nuova: ' + descr(d));
  await p.context().close();

  console.log('\n== NESSUNA VOCE DELLA LINGUA ==');
  p = await apri({ voci: [['en-US', 'Samantha'], ['fr-FR', 'Thomas']] });
  d = await prova(p);
  ok(d && d.lang === 'it-IT' && d.voce === null, 'niente voce italiana: nessuna voce, solo lang it-IT (non l\'inglese): ' + descr(d));
  /* Lì parla la voce che sceglie il browser, spesso inglese: lo stesso sintomo
     del difetto, ma per un'altra ragione. Il registro lo dice, una volta. */
  await prova(p);
  const righeSenza = (await p.evaluate(() => document.getElementById('log').textContent))
    .split('\n').filter((r) => /nessuna voce|non c'è una voce/i.test(r));
  ok(righeSenza.length === 1 && /it-IT/.test(righeSenza[0]), 'e il registro lo dice una volta, con la lingua: ' + JSON.stringify(righeSenza));
  await p.context().close();
  p = await apri({ subito: false });
  await prova(p);
  ok(!/non c'è una voce/i.test(await p.evaluate(() => document.getElementById('log').textContent)),
     'con la lista ancora vuota (le voci non sono arrivate) il registro non dice niente');
  await p.context().close();

  console.log('\n== LA VOCE DELLA REGIONE DELLA PAGINA ==');
  /* Le voci di una lingua possono essere di più regioni, e il browser le mette
     nel suo ordine (Safari spesso alfabetico): si prende quella della regione
     della pagina (fr-FR, es-ES), poi una qualunque della lingua. */
  for (const [l, voci, attesa] of [
    ['fr', [['en-US', 'Samantha'], ['fr-CA', 'Amélie'], ['fr-FR', 'Thomas']], 'fr-FR'],
    ['es', [['es-MX', 'Paulina'], ['es-ES', 'Monica']], 'es-ES'],
    ['it', [['it-CH', 'Svizzera'], ['it_IT', 'Alice']], 'it_IT'],
    ['it', [['en-US', 'Samantha'], ['it-CH', 'Svizzera']], 'it-CH']]) {
    p = await apri({ lang: l, voci });
    d = await prova(p);
    ok(d && d.voce === attesa, `${l}, voci ${voci.map((v) => v[0]).join(' ')}: ${descr(d)}`);
    await p.context().close();
  }

  console.log('\n== UNA FRASE IN CODA QUANDO CAMBIA LA LINGUA ==');
  /* La frase di un giro aspetta che finisca il suono (fino a ~0,8 s). Se nel
     frattempo cambia la lingua, il testo è quello di prima e la voce sarebbe
     quella nuova: «Auto 1, giro 2, …» detto in tedesco. Le frasi in coda si
     buttano, come quando si spegne 🔊. */
  p = await apri({ crono: { sys: 'sim', mode: 'gp', laps: 30, tts: true, suoni: true, slots: [1, 2],
                            suoniGara: { passaggio: true }, opts: { sim: { semaforo: 0, speed: 30 } } } });
  p.on('dialog', (x) => x.accept());
  /* Ogni giro ha il suo suono, lungo: le frasi dei giri restano in coda. */
  await p.evaluate(() => { SUONI.pronto = () => true; SUONI.durata = () => 1500; SUONI.suona = () => true; });
  await p.click('#start');
  await p.waitForTimeout(1500);
  const c = await p.evaluate(() => {
    const n = window.__detto.length;
    const s = document.getElementById('lang'); s.value = 'de'; s.dispatchEvent(new Event('change'));
    return n;
  });
  await p.click('#stop');                           // niente più giri: la coda si svuota da sola
  await p.waitForTimeout(2500);
  const dopo = (await p.evaluate(() => window.__detto.slice())).slice(c);
  const mista = dopo.find((x) => /giro|secondi|Vince/.test(x.testo) && x.lang === 'de-DE');
  ok(!mista, 'nessuna frase italiana detta con la voce tedesca' + (mista ? ': ' + descr(mista) : '') + ` (${dopo.length} frasi dopo il cambio)`);
  ok(dopo.some((x) => /gewinnt/.test(x.testo)) && dopo.every((x) => x.lang === 'de-DE' && x.voce === 'de-DE'),
     'quello che si dice dopo il cambio è tedesco, testo e voce: ' + dopo.map(descr).join(' | '));
  await p.context().close();

  console.log('\n== LE VOCI ARRIVANO DOPO ==');
  p = await apri({ subito: false });
  d = await prova(p);
  ok(d && d.lang === 'it-IT' && d.voce === null, 'prima che arrivino: solo lang it-IT: ' + descr(d));
  await p.evaluate((v) => window.__voci(v, true), VOCI);
  d = await prova(p);
  ok(d && d.voce === 'it-IT' && d.attuale, 'arrivate con l\'evento: italiano: ' + descr(d));
  await p.context().close();
  p = await apri({ subito: false });
  await p.evaluate((v) => window.__voci(v, false), VOCI);
  d = await prova(p);
  ok(d && d.voce === 'it-IT' && d.attuale, 'arrivate SENZA l\'evento (c\'è chi non lo manda): italiano lo stesso: ' + descr(d));
  await p.context().close();

  console.log('\n== ALTRE LINGUE SALVATE ==');
  for (const [l, bcp] of [['en', 'en-US'], ['es', 'es-ES'], ['fr', 'fr-FR']]) {
    p = await apri({ lang: l });
    d = await prova(p);
    ok(d && d.lang === bcp && d.voce === bcp, l + ': ' + descr(d));
    await p.context().close();
  }

  console.log('\n== IL CONTAGIRI DS200: LA VOCE RIACCESA DAL BROWSER ==');
  /* Il contagiri non salva la voce: la si accende a ogni visita, e il tocco
     sceglieva la voce giusta. Ma tornando sulla pagina col «indietro» il browser
     può rimettere la casella com'era, senza nessun tocco: qui la si spunta da
     programma (niente evento `change`), come fa lui. */
  p = await apri({}, '/ds200-ds300/');
  ok((await p.inputValue('#lang')) === 'it', 'contagiri in italiano');
  await p.evaluate(() => { document.getElementById('tts').checked = true; window.__detto = []; });
  await p.click('#connect');
  await p.waitForTimeout(150);
  await p.evaluate((f) => window.__feed(f), frame({ dataType: 0x3C, fn: 0xA1, lane: 0x25 }));   // fase 1, col programma
  await p.evaluate((f) => window.__feed(f), frame({ fn: 0xA2 }));                            // fase 2: «Partenza»
  await p.waitForTimeout(200);
  d = await ultima(p);
  ok(d && d.lang === 'it-IT', 'la partenza annunciata, lang it-IT: ' + descr(d));
  ok(d && d.voce === 'it-IT' && d.attuale, 'e con la voce italiana: ' + descr(d));
  await p.context().close();

  console.log('\n== ERRORI JS ==');
  ok(errors.length === 0, errors.length ? errors.join(' | ') : 'nessuno');
  await browser.close();
  console.log(fail ? `\n❌ ${fail} controlli falliti` : '\n✅ TUTTO OK');
  process.exit(fail ? 1 : 0);
})();

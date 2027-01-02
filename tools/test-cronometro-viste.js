/* Le DUE VISTE del Cronometro web (0.11.0): il tabellone e le impostazioni.
 *
 *   cd web && python3 -m http.server 8099 &
 *   NODE_PATH=/opt/node22/lib/node_modules node tools/test-cronometro-viste.js
 *
 * Qui la navigazione è quella VERA: tocchi sui collegamenti, indietro e avanti
 * del browser, ricarica, tastiera. (Gli altri test del cronometro cambiano
 * vista con l'aiutante tools/cronometro-viste.js, che la scavalca: questo
 * file non lo usa, apposta.) Nessun hardware: la simulazione, e per il
 * collegamento che cade un dongle finto sulla Web Serial.
 *
 * Che cosa prova:
 *   - le viste e i loro indirizzi (#impostazioni, #impostazioni/<sezione>),
 *     indietro e avanti, la ricarica su una sezione, un'ancora sconosciuta,
 *     `?sistemi=` che resta, «#setup» (l'ancora di prima);
 *   - le cinque sezioni e quello che contengono; sul tabellone non resta
 *     niente delle impostazioni (lingua, tema, guidatori, registro, CSV, piè);
 *   - l'invito a pista scollegata, col suo «Connetti» vero, che non copre mai
 *     una classifica;
 *   - la riga della gara in corso in cima alle impostazioni, coi suoi comandi
 *     (Pausa, Riprendi, Stop con la conferma fra le manche, il ritorno);
 *   - quello che succede mentre si è nelle impostazioni: il semaforo che
 *     parte, il via, lo scadere di una manche, la pausa a pagina nascosta, il
 *     collegamento che cade, la riga di avviso, la fascia «Aggiorna»;
 *   - il fuoco al cambio di vista e la tastiera;
 *   - le misure del tabellone tornando dalle impostazioni (anche dopo aver
 *     girato la finestra, cambiato lingua o aggiunto guidatori lì);
 *   - «Stop» raggiungibile anche sugli schermi bassi con fascia e avvisi;
 *   - cinque lingue, telefono e iPad nei due versi, chiaro e scuro, niente
 *     scorrimento di lato a 320 px, bersagli di almeno 44 px sul telefono.
 */
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:8099';
const URL = BASE + '/cronometro/';
let fail = 0, fatti = 0;
const ok = (c, m, d) => {
  fatti++;
  console.log((c ? '  ✅ ' : '  ❌ ') + m + (!c && d !== undefined ? '  → ' + JSON.stringify(d) : ''));
  if (!c) fail++;
};
const errori = [];
const SEZIONI = ['pista', 'gara', 'guidatori', 'voce', 'registro'];
const LINGUE = ['it', 'en', 'es', 'fr', 'de'];

/* Lo stato della pagina, in una lettura. */
const stato = p => p.evaluate(() => {
  const q = s => document.querySelector(s);
  const vis = el => !!(el && el.getClientRects().length);
  const gb = q('#garaBar');
  return {
    hash: location.hash, cerca: location.search,
    tab: !q('#vistaTab').hidden, imp: !q('#vistaImp').hidden, sez: q('#vistaImp').getAttribute('data-sez'),
    vt: document.body.classList.contains('vt'),
    invito: vis(q('#invito')), wrap: vis(q('#tbwrap')),
    righe: document.querySelectorAll('#board tr').length,
    stato: q('#stateVal').textContent,
    fs: q('#race').style.getPropertyValue('--fs'), disp: q('#race').getAttribute('data-righe'),
    garabar: gb.hidden ? null : gb.innerText.replace(/\s*\n\s*/g, ' | '),
    gbClasse: gb.className, gbNota: q('#gbNota').hidden ? null : q('#gbNota').textContent,
    connetti: q('#connect').textContent, connetti2: q('#connect2').textContent,
    nomi: Array.from(document.querySelectorAll('#board .nome')).map(x => x.textContent),
    docAlto: document.documentElement.scrollHeight, vh: innerHeight,
    docLargo: document.documentElement.scrollWidth, vw: innerWidth,
    sysDis: q('#sys').disabled, sysLock: q('#sysLock').hidden ? null : q('#sysLock').textContent,
    modeDis: q('#mode').disabled, garaLock: q('#garaLock').hidden ? null : q('#garaLock').textContent,
    sumPista: q('#sumPista').textContent, sumGara: q('#sumGara').textContent, sumGuid: q('#sumGuidatori').textContent,
    nota: q('#raceNote').hidden ? null : q('#raceNote').textContent,
    fuoco: document.activeElement ? (document.activeElement.id || document.activeElement.tagName + ':' + document.activeElement.textContent.trim().slice(0, 24)) : null,
    corrente: Array.from(document.querySelectorAll('#impNav a[aria-current]')).map(a => a.getAttribute('data-sez') + '=' + a.getAttribute('aria-current')).join(),
    lingua: document.documentElement.lang, tema: document.documentElement.getAttribute('data-theme'),
    passi: history.state && history.state.imp
  };
});
/* «Stop» sta nella finestra, e sotto il dito c'è proprio lui. */
const stopRaggiungibile = p => p.evaluate(() => {
  const b = document.querySelector('#stop'), r = b.getBoundingClientRect();
  const dentro = r.top >= 0 && r.bottom <= innerHeight + 0.5 && r.left >= 0 && r.right <= innerWidth + 0.5;
  const sotto = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  return { dentro, suo: !!sotto && (sotto === b || b.contains(sotto)), rett: [Math.round(r.top), Math.round(r.bottom)], vh: innerHeight };
});
/* I bersagli a video più piccoli di 44 px (i collegamenti dentro una frase e il
   foglio della serie, che è una tabella fitta, restano fuori: non sono comandi). */
const bersagliPiccoli = (p, radice) => p.evaluate((radice) => {
  const out = [];
  document.querySelectorAll(radice + ' a, ' + radice + ' button, ' + radice + ' select, ' + radice + ' input, ' + radice + ' summary, ' + radice + ' label.tog, ' + radice + ' label.chk').forEach(el => {
    if (!el.getClientRects().length || el.disabled) return;
    if (el.closest('table.foglio')) return;
    if (el.tagName === 'A' && !el.matches('.navbtn, .back, #impNav a, .riass a')) return;        // un collegamento dentro una frase
    if (el.tagName === 'INPUT' && /checkbox|radio/.test(el.type)) el = el.closest('label') || el;
    const r = el.getBoundingClientRect();
    if (r.height < 43.5 || r.width < 27.5) out.push((el.id || el.className || el.tagName) + ' ' + Math.round(r.width) + '×' + Math.round(r.height));
  });
  return out;
}, radice);

/* Voce, suoni e Web Serial finti (un dongle che risponde alla richiesta di
   versione e si può staccare), la pagina nascosta finta, e le preferenze. */
function finti(cfg) {
  window.__dialoghi = [];
  class Param { constructor(v) { this.value = v; } setValueAtTime() {} linearRampToValueAtTime() {} exponentialRampToValueAtTime() {} cancelScheduledValues() {} }
  class Nodo { constructor() { this.gain = new Param(1); this.frequency = new Param(440); } connect() { return this; } disconnect() {} start() {} stop() {} }
  class AC { constructor() { this.state = 'running'; this.currentTime = 0; this.destination = {}; } resume() { return Promise.resolve(); }
    createGain() { return new Nodo(); } createOscillator() { return new Nodo(); } createBuffer() { return {}; } createBufferSource() { return new Nodo(); } }
  window.AudioContext = AC;
  try { delete window.webkitAudioContext; } catch (e) {}
  let ctrl = null;
  const fake = {
    _rs: null,
    async open() { this._rs = new ReadableStream({ start(c) { ctrl = c; } }); },
    async close() {}, async setSignals() {},
    getInfo() { return { usbVendorId: 0x1fee, usbProductId: 0x0002 }; },
    get writable() { return { getWriter: () => ({ async write(b) { if (b[0] === 0x06 && ctrl) ctrl.enqueue(new Uint8Array([0x04, 0x0f, 0, 0, 0])); }, releaseLock() {} }) }; },
    get readable() { return this._rs; }
  };
  window.__stacca = () => { const c = ctrl; fake._rs = null; ctrl = null; c.close(); };
  Object.defineProperty(navigator, 'serial', { configurable: true, value: { async requestPort() { return fake; }, addEventListener() {} } });
  window.__nascondi = (v) => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => v });
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (v ? 'hidden' : 'visible') });
    document.dispatchEvent(new Event('visibilitychange'));
  };
  if (sessionStorage.getItem('__gia')) return;          // le ricariche tengono quello che la pagina ha salvato
  sessionStorage.setItem('__gia', '1');
  localStorage.setItem('lang', cfg.lang || 'it');
  localStorage.setItem('slotcar.tema', cfg.tema || 'light');
  localStorage.setItem('cronometro.cfg', JSON.stringify(cfg));
  localStorage.setItem('cronometro.nomi', JSON.stringify({ 1: 'Anna', 2: 'Bruno', 3: 'Carla', 4: 'Dario' }));
}
const CFG = { sys: 'sim', mode: 'gp', laps: 60, slots: [1, 2, 3, 4], tts: false, suoni: true, opts: { sim: { seed: 7, speed: 10, semaforo: 2 } } };

(async () => {
  const browser = await chromium.launch();
  const dialoghi = [];
  let accetta = true;
  async function nuova(w, h, cfg, url, opzioni) {
    const ctx = await browser.newContext(Object.assign({ viewport: { width: w, height: h }, serviceWorkers: 'block', colorScheme: 'light' }, opzioni || {}));
    const page = await ctx.newPage();
    page.on('pageerror', e => errori.push('pageerror: ' + e.message));
    page.on('console', m => { if (m.type() === 'error' && !/version\.json|Failed to load resource/.test(m.text())) errori.push('console: ' + m.text()); });
    page.on('dialog', d => { dialoghi.push(d.message()); accetta ? d.accept() : d.dismiss(); });
    await page.addInitScript(finti, cfg || CFG);
    await page.goto(url || URL, { waitUntil: 'load' });
    await page.waitForTimeout(250);
    return page;
  }
  const attesa = (p, ms) => p.waitForTimeout(ms);
  const statoDi = (p, testo, ms) => p.waitForFunction(x => document.querySelector('#stateVal').textContent === x, testo, { timeout: ms || 15000 });

  /* ======================================================================= */
  console.log('\n== LE DUE VISTE: COSA STA DOVE ==');
  let p = await nuova(1180, 820);
  let s = await stato(p);
  ok(s.tab && !s.imp && s.vt && s.hash === '', 'la pagina si apre sul tabellone', s.hash);
  const dove = await p.evaluate(() => {
    const dentro = (sel, vista) => { const e = document.querySelector(sel); return !!e && !!e.closest(vista); };
    return {
      tab: ['#clockPanel', '#tbwrap', '#dock', '#connect', '#start', '#pause', '#stop', '#reset', '#mancheNote', '#sysNote', '#invito', '#tts', '#snd', '#apriImp'].filter(x => !dentro(x, '#vistaTab')),
      imp: ['#lang', '.themebtn', '#sys', '#sysOpts', '#connect2', '#mode', '#laps', '#mancheN', '#serieBox', '#garaOpts', '#roster', '#addDriver', '#annunci', '#tts2', '#snd2',
            '#log', '#copyLog', '#saveLog', '#clearLog', '#csv', 'footer', '#appver', '#install', '#ctrlNote', '#wip', '#sysHelp'].filter(x => !dentro(x, '#vistaImp')),
      fuori: ['#upd', '#raceNote'].filter(x => dentro(x, '#vistaTab') || dentro(x, '#vistaImp')),
      sezioni: Array.from(document.querySelectorAll('#impPannelli section[data-sez]')).map(x => x.getAttribute('data-sez')).join(),
      voci: Array.from(document.querySelectorAll('#impNav a[data-sez]')).map(x => x.getAttribute('data-sez')).join(),
      per: { sys: document.querySelector('#sys').closest('section').dataset.sez, mode: document.querySelector('#mode').closest('section').dataset.sez,
             serie: document.querySelector('#serieBox').closest('section').dataset.sez, roster: document.querySelector('#roster').closest('section').dataset.sez,
             annunci: document.querySelector('#annunci').closest('section').dataset.sez, log: document.querySelector('#log').closest('section').dataset.sez,
             csv: document.querySelector('#csv').closest('section').dataset.sez, footer: document.querySelector('footer').closest('section').dataset.sez,
             connect2: document.querySelector('#connect2').closest('section').dataset.sez, garaOpts: document.querySelector('#garaOpts').closest('section').dataset.sez },
      csvInBarra: !!document.querySelector('#dock #csv'), nomeModificabile: !!document.querySelector('#vistaTab input[data-slot], #vistaTab [contenteditable]')
    };
  });
  ok(dove.tab.length === 0, 'sul tabellone: striscia, classifica, barra dei comandi, righe sotto la classifica, invito, 🔊, 🔔, ⚙', dove.tab);
  ok(dove.imp.length === 0, 'nelle impostazioni: lingua, tema, sistema, opzioni, modalità, serie, guidatori, voce e suoni, registro, CSV, piè', dove.imp);
  ok(dove.fuori.length === 0, 'la fascia «Aggiorna» e la riga di avviso stanno fuori dalle viste, sopra tutte e due', dove.fuori);
  ok(dove.sezioni === SEZIONI.join() && dove.voci === SEZIONI.join(), 'cinque sezioni, nello stesso ordine dell\'elenco: ' + dove.sezioni);
  ok(dove.per.sys === 'pista' && dove.per.connect2 === 'pista', 'Pista: sistema, opzioni, collegamento');
  ok(dove.per.mode === 'gara' && dove.per.serie === 'gara' && dove.per.garaOpts === 'gara', 'Gara: modalità, giri, manche, semaforo, serie della centralina');
  ok(dove.per.roster === 'guidatori' && dove.per.annunci === 'voce', 'Guidatori; Voce e suoni');
  ok(dove.per.log === 'registro' && dove.per.csv === 'registro' && dove.per.footer === 'registro', 'Registro e informazioni: registro, CSV, piè e versione');
  ok(!dove.csvInBarra, 'il CSV non è più nella barra dei comandi');
  ok(!dove.nomeModificabile, 'sul tabellone un nome non si cambia (nessun campo)');
  ok(await p.evaluate(() => document.querySelector('#appver').textContent.length > 2 && document.querySelector('footer .disc').textContent.length > 20),
     'piè: versione e nota legale ci sono');

  /* ======================================================================= */
  console.log('\n== L\'INVITO, A PISTA SCOLLEGATA ==');
  ok(s.invito && !s.wrap, 'pista scollegata, nessuna gara: l\'invito al posto della classifica');
  ok(s.docAlto <= s.vh && s.docLargo <= s.vw, 'il documento non scorre', [s.docAlto, s.vh, s.docLargo, s.vw]);
  const inv = await p.evaluate(() => ({ testo: document.querySelector('#invito').innerText, connetti: document.querySelector('#invConnetti').tagName,
    rimandi: Array.from(document.querySelectorAll('#invito [data-vai]')).map(a => a.getAttribute('data-vai')).join() }));
  ok(/Per cominciare/.test(inv.testo) && /Simulazione/.test(inv.testo) && /4 guidatori/.test(inv.testo) && /GP a giri/.test(inv.testo), 'l\'invito dice com\'è impostata la gara');
  ok(inv.connetti === 'BUTTON' && /imp\/pista/.test(inv.rimandi) && /imp\/gara/.test(inv.rimandi) && /imp\/guidatori/.test(inv.rimandi), '«Connetti» è un pulsante vero, e c\'è la strada per scegliere il sistema', inv.rimandi);
  await p.click('#invConnetti');
  await attesa(p, 400);
  s = await stato(p);
  ok(!s.invito && s.wrap && s.righe === 4 && parseFloat(s.fs) >= 24, '«Connetti» dell\'invito collega: la classifica, misurata (--fs ' + s.fs + ')');
  ok(s.connetti === 'Disconnetti' && s.connetti2 === 'Disconnetti', '«Disconnetti» sui due pulsanti (barra e sezione Pista)', [s.connetti, s.connetti2]);
  const fsPrima = s.fs, dispPrima = s.disp;

  /* ======================================================================= */
  console.log('\n== NAVIGAZIONE, INDIRIZZI, FUOCO (schermo largo) ==');
  await p.click('#apriImp');
  await attesa(p, 150);
  s = await stato(p);
  ok(s.imp && !s.tab && !s.vt && s.hash === '#impostazioni' && s.sez === 'pista', '⚙ apre le impostazioni: #impostazioni, sezione «pista» accanto all\'elenco', [s.hash, s.sez]);
  ok(s.fuoco === 'impTitolo', 'il fuoco va al titolo «Impostazioni»', s.fuoco);
  ok(s.corrente === 'pista=page', 'la sezione corrente è segnata (aria-current)', s.corrente);
  ok(await p.isVisible('#impNav') && await p.isVisible('#impPannelli') && !(await p.isVisible('.impIndietro')), 'elenco e sezione affiancati');
  await p.click('#impNav a[data-sez="gara"]');
  await attesa(p, 120);
  s = await stato(p);
  ok(s.hash === '#impostazioni/gara' && s.sez === 'gara' && s.corrente === 'gara=page', 'una sezione dall\'elenco: indirizzo e segno', [s.hash, s.corrente]);
  ok(/^H2:Gara/.test(s.fuoco), 'il fuoco va al titolo della sezione', s.fuoco);
  ok(s.passi === 1, 'su schermo largo una sezione non aggiunge passi alla cronologia');
  await p.goBack(); await attesa(p, 250);
  s = await stato(p);
  ok(s.tab && s.hash === '' && s.fs === fsPrima && s.disp === dispPrima, 'indietro: il tabellone, con le misure di prima', [s.hash, s.fs, fsPrima]);
  ok(s.fuoco === 'titoloTab', 'e il fuoco sul titolo del tabellone', s.fuoco);
  await p.goForward(); await attesa(p, 200);
  s = await stato(p);
  ok(s.imp && s.sez === 'gara', 'avanti: di nuovo le impostazioni, sezione «gara»', [s.hash, s.sez]);
  await p.reload({ waitUntil: 'load' }); await attesa(p, 300);
  s = await stato(p);
  ok(s.imp && s.sez === 'gara' && s.hash === '#impostazioni/gara', 'la ricarica resta sulla sezione', [s.hash, s.sez]);
  ok(s.fuoco !== 'impTitolo' && !/^H2/.test(s.fuoco), 'all\'apertura il fuoco non si sposta da solo', s.fuoco);
  await p.click('#tornaTab'); await attesa(p, 300);
  s = await stato(p);
  ok(s.tab && s.hash === '' && s.invito, '«← Tabellone» dopo la ricarica: il tabellone (scollegato: l\'invito)', s.hash);
  await p.context().close();

  console.log('\n== LA TASTIERA ==');
  p = await nuova(1180, 820);
  await p.focus('#apriImp');
  await p.keyboard.press('Enter'); await attesa(p, 150);
  s = await stato(p);
  ok(s.imp && s.fuoco === 'impTitolo', 'Invio su ⚙: impostazioni, fuoco sul titolo', s.fuoco);
  /* Tab dal titolo: il primo fermo è dentro le impostazioni (lingua, tema, elenco) */
  await p.keyboard.press('Tab');
  ok(await p.evaluate(() => !!document.activeElement.closest('#vistaImp')), 'Tab resta nelle impostazioni (niente fermi su quello che non si vede)');
  await p.focus('#impNav a[data-sez="guidatori"]');
  await p.keyboard.press('Enter'); await attesa(p, 150);
  s = await stato(p);
  ok(s.sez === 'guidatori' && /^H2:Guidatori/.test(s.fuoco), 'Invio su una voce dell\'elenco: la sezione, fuoco sul suo titolo', s.fuoco);
  await p.keyboard.press('Tab'); await p.keyboard.press('Tab');
  ok(await p.evaluate(() => !!document.activeElement.closest('section[data-sez="guidatori"]')), 'e Tab entra nei campi della sezione');
  await p.focus('#roster input[data-slot="1"]');
  await p.keyboard.press('Escape'); await attesa(p, 150);
  ok((await stato(p)).imp, 'Esc mentre si scrive in un campo non cambia vista');
  await p.focus('#impNav a[data-sez="voce"]');
  await p.keyboard.press('Escape'); await attesa(p, 250);
  s = await stato(p);
  ok(s.tab && s.fuoco === 'titoloTab', 'Esc fuori dai campi riporta al tabellone', s.fuoco);
  await p.context().close();

  /* ======================================================================= */
  console.log('\n== ANCORE: SCONOSCIUTE, DI PRIMA, CON ?sistemi= ==');
  p = await nuova(1180, 820, CFG, URL + '#pippo');
  s = await stato(p);
  ok(s.tab && !s.imp, '#pippo: il tabellone');
  await p.context().close();
  p = await nuova(1180, 820, CFG, URL + '#impostazioni/pippo');
  s = await stato(p);
  ok(s.imp && s.sez === 'pista' && s.hash === '#impostazioni', '#impostazioni/pippo: le impostazioni, e l\'indirizzo si corregge', [s.hash, s.sez]);
  await p.context().close();
  p = await nuova(390, 844, CFG, URL + '#setup');
  s = await stato(p);
  ok(s.imp && s.sez === '' && s.hash === '#impostazioni', '#setup (l\'ancora di prima): le impostazioni', [s.hash, s.sez]);
  await p.context().close();
  /* La cronologia che lo stato ricorda non c'è più (una scheda ripristinata):
     «← Tabellone» farebbe dei passi indietro che non esistono. Non si resta
     chiusi nelle impostazioni. */
  p = await nuova(1180, 820);
  await p.evaluate(() => { history.replaceState({ imp: 7 }, '', location.pathname + '#impostazioni/gara'); window.dispatchEvent(new PopStateEvent('popstate')); });
  s = await stato(p);
  ok(s.imp && s.passi === 7, 'impostazioni con uno stato che ricorda sette passi che non ci sono');
  await p.click('#tornaTab'); await attesa(p, 800);
  s = await stato(p);
  ok(s.tab && s.hash === '' && s.fuoco === 'titoloTab', '«← Tabellone» porta comunque al tabellone (dopo un momento, sul posto)', [s.hash, s.fuoco]);
  await p.context().close();
  p = await nuova(1180, 820, CFG, URL + '?sistemi=sim,oxigen#impostazioni/gara');
  s = await stato(p);
  ok(s.imp && s.sez === 'gara' && s.cerca === '?sistemi=sim,oxigen', 'aperta su ?sistemi=…#impostazioni/gara', [s.hash, s.cerca]);
  ok(await p.evaluate(() => Array.from(document.querySelectorAll('#sys option')).map(o => o.value).join()) === 'sim,oxigen', 'il menu dei sistemi è quello del filtro');
  await p.click('#impNav a[data-sez="pista"]'); await attesa(p, 100);
  ok((await stato(p)).cerca === '?sistemi=sim,oxigen', 'cambiando sezione il filtro resta');
  await p.click('#tornaTab'); await attesa(p, 300);
  s = await stato(p);
  ok(s.tab && s.hash === '' && s.cerca === '?sistemi=sim,oxigen' && s.invito, '«← Tabellone» senza cronologia: tabellone, il filtro resta', [s.hash, s.cerca]);
  await p.click('.riass a[data-vai="imp/guidatori"]'); await attesa(p, 200);
  s = await stato(p);
  ok(s.imp && s.sez === 'guidatori' && s.cerca === '?sistemi=sim,oxigen', 'dal riassunto dell\'invito alla sezione giusta', [s.hash, s.cerca]);
  await p.reload({ waitUntil: 'load' }); await attesa(p, 300);
  s = await stato(p);
  ok(s.imp && s.sez === 'guidatori' && s.cerca === '?sistemi=sim,oxigen', 'la ricarica tiene sezione e filtro', [s.hash, s.cerca]);
  await p.context().close();

  /* ======================================================================= */
  console.log('\n== GARA IN CORSO: LA RIGA IN CIMA ALLE IMPOSTAZIONI ==');
  p = await nuova(1180, 820);
  await p.click('#apriImp'); await attesa(p, 120);
  ok((await stato(p)).garabar === null, 'senza gara la riga non c\'è');
  await p.click('#tornaTab'); await attesa(p, 250);
  await p.click('#start');                               // da scollegati: collega, e accende il semaforo (2 luci)
  await attesa(p, 500);
  s = await stato(p);
  ok(s.tab && s.stato === 'Pronti…' && !s.invito, '«Via!» da scollegati collega e accende il semaforo, sul tabellone', s.stato);
  ok(await p.evaluate(() => document.querySelector('#clockFace').classList.contains('sem') && document.querySelectorAll('#luci .lamp').length === 2), 'la banda del semaforo con le sue luci');
  await p.click('#apriImp'); await attesa(p, 150);
  s = await stato(p);
  ok(!!s.garabar && /Pronti/.test(s.garabar) && /Semaforo: \d luc/.test(s.garabar) && /Stop/.test(s.garabar) && /Torna al tabellone/.test(s.garabar) && !/Pausa|Riprendi/.test(s.garabar),
     'al semaforo: «Pronti…», le luci a parole, «Stop», il ritorno (niente Pausa)', s.garabar);
  ok(/warn/.test(s.gbClasse), 'col colore dello stato (ambra)', s.gbClasse);
  await p.waitForFunction(() => /In gara/.test(document.querySelector('#gbStato').textContent), null, { timeout: 8000 });
  s = await stato(p);
  ok(s.imp, 'al via la vista NON cambia da sola', s.hash);
  ok(/In gara \| 0:00 \| Via!/.test(s.garabar), 'al verde la riga dice «In gara» e, per un secondo, «Via!»', s.garabar);
  await attesa(p, 1200);
  s = await stato(p);
  ok(/In gara/.test(s.garabar) && /Pausa/.test(s.garabar) && /Stop/.test(s.garabar) && /Mancano|Traguardo/.test(s.garabar) && /\bon\b/.test(s.gbClasse), 'in gara: stato (verde), quanto manca, Pausa e Stop', s.garabar);
  ok(s.sysDis && /scollegati/.test(s.sysLock || ''), 'la pista è spenta da collegati, col suo perché', s.sysLock);
  const t1 = await p.evaluate(() => document.querySelector('#gbTempo').textContent);
  await attesa(p, 1300);
  const t2 = await p.evaluate(() => document.querySelector('#gbTempo').textContent);
  ok(t1 !== t2 && /^\d+:\d\d$/.test(t2), 'il tempo nella riga scorre: ' + t1 + ' → ' + t2);
  await p.click('#gbPause'); await attesa(p, 200);
  s = await stato(p);
  ok(/In pausa/.test(s.garabar) && /Riprendi/.test(s.garabar) && /warn/.test(s.gbClasse), 'Pausa dalla riga: «In pausa», e il pulsante diventa «Riprendi»', s.garabar);
  ok(s.gbNota === null, 'una pausa chiesta a mano non ha un perché da dire');
  await p.click('#gbPause'); await attesa(p, 200);
  ok(/In gara/.test((await stato(p)).garabar), 'Riprendi dalla riga');
  /* un nome cambiato lettera per lettera, a gara in corso */
  await p.click('#impNav a[data-sez="guidatori"]'); await attesa(p, 150);
  const campo = p.locator('#roster input[data-slot="2"]');
  await campo.fill('');
  await campo.pressSequentially('Beatrice', { delay: 30 });
  ok(await p.evaluate(() => document.activeElement && document.activeElement.dataset.slot === '2' && document.activeElement.value === 'Beatrice'), 'il nome si scrive lettera per lettera senza perdere il cursore, a gara in corso');
  s = await stato(p);
  ok(s.nomi.indexOf('Beatrice') >= 0 && /Beatrice/.test(s.sumGuid), 'il nome nuovo è in classifica e nel riassunto dell\'elenco', [s.nomi, s.sumGuid]);
  /* Stop dalla riga */
  await p.click('#gbStop'); await attesa(p, 300);
  s = await stato(p);
  ok(s.imp && s.garabar === null && s.stato === 'Finita', 'Stop dalla riga: la gara è chiusa, la riga se ne va, si resta nelle impostazioni', [s.garabar, s.stato]);
  await p.click('#tornaTab'); await attesa(p, 300);
  s = await stato(p);
  ok(s.tab && !s.invito && s.righe === 4 && s.fs === fsPrima, 'tornati: la classifica finale, con le misure di prima', [s.fs, fsPrima]);
  /* Disconnetti dalle impostazioni: la classifica finale resta, niente invito */
  await p.click('#apriImp'); await p.click('#impNav a[data-sez="pista"]'); await attesa(p, 120);
  await p.click('#connect2'); await attesa(p, 300);
  s = await stato(p);
  ok(s.connetti2 === 'Connetti' && !s.sysDis && /non collegata/.test(s.sumPista), '«Disconnetti» dalle impostazioni; la pista torna sceglibile', [s.connetti2, s.sumPista]);
  await p.click('#tornaTab'); await attesa(p, 300);
  s = await stato(p);
  ok(!s.invito && s.righe === 4 && s.stato === 'Finita', 'dopo «Disconnetti» la classifica finale resta: l\'invito non la copre');
  await p.click('#reset'); await attesa(p, 300);
  s = await stato(p);
  ok(s.invito && !s.wrap && s.stato === 'In attesa', 'dopo «Azzera», da scollegati: di nuovo l\'invito');
  /* Stop durante le luci, dalla riga: partenza annullata, e l'avviso si vede nelle impostazioni */
  await p.click('#start'); await attesa(p, 400);
  await p.click('#apriImp'); await attesa(p, 150);
  await p.click('#gbStop'); await attesa(p, 300);
  s = await stato(p);
  ok(s.imp && s.stato === 'Interrotta' && s.garabar === null, 'Stop dalla riga durante le luci: partenza annullata', [s.stato, s.garabar]);
  ok(s.nota === 'Partenza annullata.' && await p.isVisible('#raceNote'), 'la riga di avviso «Partenza annullata.» si vede anche dalle impostazioni', s.nota);
  await p.context().close();

  /* ======================================================================= */
  console.log('\n== GARA A MANCHE: SCADERE, INTERVALLO, CONFERMA, PAUSA A PAGINA NASCOSTA ==');
  const MANCHE = Object.assign({}, CFG, { mode: 'manche', manche: { n: 2, durataMs: 30000, intervalloMs: 30000 }, opts: { sim: { seed: 7, speed: 10, semaforo: 0 } } });
  p = await nuova(1180, 820, MANCHE);
  s = await stato(p);
  ok(s.invito && /Gara a manche/.test(s.sumGara) && /2 × /.test(s.sumGara), 'riassunto della gara a manche: ' + s.sumGara);
  await p.click('#start');
  await statoDi(p, 'In gara', 8000);
  await p.click('#apriImp'); await p.click('#impNav a[data-sez="gara"]'); await attesa(p, 200);
  s = await stato(p);
  ok(/Restano/.test(s.garabar) && /Manche 1 di.2/.test(s.garabar), 'riga di gara: quanto resta e quale manche', s.garabar);
  ok(s.modeDis && /manche aperta/.test(s.garaLock || '') && s.sysDis, 'modalità e manche spente a gara aperta, col perché', s.garaLock);
  /* la pagina va in secondo piano mentre si è nelle impostazioni */
  await p.evaluate(() => window.__nascondi(true)); await attesa(p, 150);
  await p.evaluate(() => window.__nascondi(false)); await attesa(p, 200);
  s = await stato(p);
  ok(s.imp && /In pausa/.test(s.garabar) && /Riprendi/.test(s.garabar), 'pagina nascosta durante la manche: tornando, nelle impostazioni, «In pausa» con «Riprendi»', s.garabar);
  ok(/secondo piano/.test(s.gbNota || ''), 'e sotto il perché, finché vale: ' + (s.gbNota || '').slice(0, 60) + '…');
  ok(/secondo piano/.test(s.nota || ''), 'la stessa frase anche nella riga di avviso in alto');
  await p.click('#gbPause'); await attesa(p, 200);
  s = await stato(p);
  ok(/In gara/.test(s.garabar) && s.gbNota === null, '«Riprendi» dalla riga: di nuovo in gara, e il perché se ne va', [s.garabar, s.gbNota]);
  /* lo scadere, stando nelle impostazioni */
  await p.waitForFunction(() => /Intervallo/.test(document.querySelector('#gbStato').textContent), null, { timeout: 40000 });
  s = await stato(p);
  ok(s.imp && /Intervallo/.test(s.garabar) && /Tempo!/.test(s.garabar), 'allo scadere, nel secondo di tolleranza: «Intervallo» e «Tempo!»', s.garabar);
  await attesa(p, 1300);
  s = await stato(p);
  ok(s.imp && /Intervallo/.test(s.garabar) && /Stop/.test(s.garabar) && !/Pausa|Riprendi/.test(s.garabar) && /poi manche 2/.test(s.garabar),
     'allo scadere la vista non cambia: «Intervallo», il conto verso la manche 2, Stop sì, Pausa no', s.garabar);
  const g1 = await p.evaluate(() => document.querySelector('#gbGuida').textContent);
  await attesa(p, 1500);
  ok(g1 !== await p.evaluate(() => document.querySelector('#gbGuida').textContent), 'il conto dell\'intervallo nella riga scorre');
  /* Stop fra le manche chiede conferma, anche dalla riga */
  dialoghi.length = 0; accetta = false;
  await p.click('#gbStop'); await attesa(p, 250);
  s = await stato(p);
  ok(dialoghi.length === 1 && /manche/.test(dialoghi[0]) && /Intervallo/.test(s.garabar || ''), 'Stop dalla riga fra le manche chiede conferma; «Annulla» lascia l\'intervallo', dialoghi);
  accetta = true;
  await p.click('#tornaTab'); await attesa(p, 300);
  s = await stato(p);
  ok(s.tab && s.righe === 4 && parseFloat(s.fs) >= 24 && s.docAlto <= s.vh, 'tornati al tabellone fra le manche: l\'esito, misurato', [s.fs, s.docAlto, s.vh]);
  ok(await p.evaluate(() => document.querySelector('#race').getAttribute('data-vista') === 'esito' && !document.querySelector('#mancheNote').hidden), 'la vista dell\'esito e la riga sotto la classifica');
  dialoghi.length = 0;
  await p.click('#apriImp'); await attesa(p, 150);
  await p.click('#gbStop'); await attesa(p, 300);
  s = await stato(p);
  ok(dialoghi.length === 1 && s.garabar === null && s.stato === 'Finita', 'confermato: la gara è chiusa', [dialoghi.length, s.stato]);
  await p.context().close();

  /* ======================================================================= */
  console.log('\n== IL COLLEGAMENTO CHE CADE, STANDO NELLE IMPOSTAZIONI (dongle finto) ==');
  p = await nuova(1180, 820, Object.assign({}, CFG, { sys: 'oxigen', opts: { oxigen: { semaforo: 2 } } }));
  await p.click('#invConnetti');
  await p.waitForFunction(() => /agganciato/.test(document.querySelector('#sysState').textContent), null, { timeout: 8000 });
  await p.click('#start');
  await statoDi(p, 'In gara', 8000);
  await p.click('#apriImp'); await p.click('#impNav a[data-sez="guidatori"]'); await attesa(p, 150);
  s = await stato(p);
  ok(/In gara/.test(s.garabar || '') && /agganciato/.test(s.sumPista), 'in gara col dongle, nelle impostazioni: riga di gara e «agganciato» nell\'elenco', [s.garabar, s.sumPista]);
  await p.evaluate(() => window.__stacca());
  await attesa(p, 500);
  s = await stato(p);
  ok(s.imp && s.garabar === null && s.stato === 'Interrotta', 'dongle staccato: la gara è interrotta e la riga se ne va; si resta nelle impostazioni', [s.garabar, s.stato]);
  ok(/collegamento con la pista/.test(s.nota || '') && await p.isVisible('#raceNote'), 'una riga di avviso in alto lo dice: «' + s.nota + '»');
  ok(/staccato/.test(s.sumPista) && s.connetti2 === 'Connetti', 'l\'elenco dice lo stato della pista, e «Connetti» torna', [s.sumPista, s.connetti2]);
  await p.click('#tornaTab'); await attesa(p, 300);
  s = await stato(p);
  ok(s.tab && !s.invito && s.connetti === 'Connetti', 'sul tabellone: la classifica interrotta resta (niente invito)');
  await p.context().close();

  /* ======================================================================= */
  console.log('\n== LA CENTRALINA (DS300): LA GARA È SUA ==');
  p = await nuova(1180, 820, Object.assign({}, CFG, { sys: 'ds300' }));
  const ds = await p.evaluate(() => ({ sel: document.querySelector('#sys').value,
    via: document.querySelector('#invVia').textContent, sem: document.querySelector('#invRSem').textContent, gara: document.querySelector('#invRGara').textContent,
    serie: !document.querySelector('#serieBox').hidden, semBox: !document.querySelector('#semBox').hidden,
    titoli: ['#start', '#pause', '#stop'].map(x => document.querySelector(x).title).join('|') }));
  ok(ds.sel === 'ds300' && /centralina/.test(ds.via) && /centralina/.test(ds.sem) && /centralina/.test(ds.gara), 'invito: partenza, semaforo e gara «della centralina»', ds);
  ok(ds.serie && ds.semBox, 'sezione Gara: la serie a manche e il semaforo della centralina');
  ok(/centralina/.test(ds.titoli), 'sul tabellone i comandi spenti dicono perché (nel suggerimento)');
  await p.context().close();

  /* ======================================================================= */
  console.log('\n== LE MISURE DEL TABELLONE, TORNANDO DALLE IMPOSTAZIONI ==');
  /* di riferimento: la stessa pagina aperta già così */
  async function riferimento(w, h, cfg) {
    const q = await nuova(w, h, cfg);
    await q.click('#connect'); await attesa(q, 500);
    const r = await stato(q);
    await q.context().close();
    return r;
  }
  p = await nuova(1180, 820);
  await p.click('#connect'); await attesa(p, 400);
  await p.click('#apriImp'); await attesa(p, 150);
  await p.setViewportSize({ width: 820, height: 1180 }); await attesa(p, 300);
  s = await stato(p);
  ok(s.imp && s.sez === 'pista' && await p.isVisible('#impNav') && await p.isVisible('#impPannelli'), 'finestra girata nelle impostazioni (iPad in verticale): elenco e sezione restano affiancati');
  await p.click('#tornaTab'); await attesa(p, 400);
  s = await stato(p);
  let rif = await riferimento(820, 1180);
  ok(s.fs === rif.fs && s.disp === rif.disp && s.docAlto <= s.vh, 'tornati dopo la rotazione: le misure di una pagina aperta così (' + s.fs + ' ' + s.disp + ')', [s.fs, s.disp, rif.fs, rif.disp]);
  ok((await stopRaggiungibile(p)).dentro, '«Stop» nella finestra');
  await p.click('#apriImp'); await attesa(p, 150);
  await p.selectOption('#lang', 'de'); await attesa(p, 200);
  await p.setViewportSize({ width: 1180, height: 820 }); await attesa(p, 300);
  await p.click('#tornaTab'); await attesa(p, 400);
  s = await stato(p);
  rif = await riferimento(1180, 820, Object.assign({}, CFG, { lang: 'de' }));
  ok(s.lingua === 'de' && s.fs === rif.fs && s.disp === rif.disp, 'lingua cambiata e finestra rigirata nelle impostazioni: le misure di una pagina aperta in tedesco (' + s.fs + ')', [s.fs, rif.fs]);
  ok(await p.evaluate(() => /Trennen/.test(document.querySelector('#connect').textContent) && !/Connetti|Disconnetti/.test(document.querySelector('#vistaTab').innerText)), 'e il tabellone è in tedesco');
  await p.click('#apriImp'); await p.selectOption('#lang', 'it'); await p.click('#impNav a[data-sez="guidatori"]'); await attesa(p, 150);
  for (let i = 0; i < 4; i++) await p.click('#addDriver');
  await attesa(p, 200);
  ok(/8 guidatori/.test((await stato(p)).sumGuid), 'quattro guidatori aggiunti dalle impostazioni');
  await p.click('#tornaTab'); await attesa(p, 400);
  s = await stato(p);
  rif = await riferimento(1180, 820, Object.assign({}, CFG, { slots: [1, 2, 3, 4, 5, 6, 7, 8] }));
  ok(s.righe === 8 && s.fs === rif.fs && s.disp === rif.disp, 'tornati con otto righe: le misure di una pagina aperta con otto guidatori (' + s.fs + ')', [s.righe, s.fs, rif.fs]);
  await p.context().close();

  /* ======================================================================= */
  console.log('\n== LA FASCIA «AGGIORNA» IN TUTTE E DUE LE VISTE, E «STOP» SUGLI SCHERMI BASSI ==');
  const conFascia = async (w, h, cfg, orologio) => {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block', colorScheme: 'light' });
    const q = await ctx.newPage();
    q.on('pageerror', e => errori.push('pageerror: ' + e.message));
    q.on('dialog', d => d.accept());
    await q.route('**/version.json*', r => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ site: '9.9.9', apps: { cronometro: '9.9.9' } }) }));
    await q.addInitScript(finti, cfg || CFG);
    if (orologio) await q.clock.install();
    await q.goto(URL, { waitUntil: 'load' });
    await q.waitForFunction(() => !document.querySelector('#upd').hidden, null, { timeout: 8000 });
    await q.waitForTimeout(250);
    return q;
  };
  p = await conFascia(1180, 820);
  ok(await p.isVisible('#upd') && await p.isVisible('#updBtn'), 'la fascia si vede sul tabellone, col suo pulsante');
  await p.click('#connect'); await attesa(p, 400);
  s = await stato(p);
  ok(s.docAlto <= s.vh && (await stopRaggiungibile(p)).dentro && parseFloat(s.fs) >= 24, 'con la fascia il tabellone sta ancora nella finestra, misurato (--fs ' + s.fs + ')', [s.docAlto, s.vh]);
  await p.click('#apriImp'); await attesa(p, 150);
  ok(await p.isVisible('#upd') && await p.isVisible('#updBtn'), 'e si vede anche nelle impostazioni');
  await p.context().close();
  /* La fascia che compare DOPO: il tabellone si rimisura da sé (la classifica si accorcia) */
  p = await nuova(1180, 820, Object.assign({}, CFG, { slots: [1, 2, 3, 4, 5, 6, 7, 8] }));
  await p.click('#connect'); await attesa(p, 400);
  const primaFascia = await stato(p);
  await p.evaluate(() => { const u = document.querySelector('#upd'); u.textContent = 'Nuova versione'; u.hidden = false; });
  await attesa(p, 400);
  s = await stato(p);
  ok(s.docAlto <= s.vh && parseFloat(s.fs) < parseFloat(primaFascia.fs) && (await stopRaggiungibile(p)).dentro,
     'la fascia compare a tabellone aperto: la classifica si rimisura (--fs ' + primaFascia.fs + ' → ' + s.fs + ') e resta nella finestra', [s.docAlto, s.vh]);
  await p.context().close();
  /* Telefono in orizzontale, basso: fascia, intervallo di una gara a manche
     (riga sotto la classifica). Qui il tempo lo comanda il test (`page.clock`):
     la manche più corta dura mezzo minuto. ⚠️ L'orologio finto ferma anche
     `requestAnimationFrame`, e le misure del tabellone si rifanno lì: dopo un
     cambio si aspetta tempo VERO (il ResizeObserver) e poi si fa avanzare
     l'orologio. */
  const BASSA = Object.assign({}, MANCHE, { manche: { n: 2, durataMs: 30000, intervalloMs: 120000 } });
  for (const [w, h] of [[568, 320], [667, 375], [320, 568]]) {
    p = await conFascia(w, h, BASSA, true);
    await p.clock.runFor(300);
    await p.click('#start');
    await p.clock.runFor(32000);
    await attesa(p, 200); await p.clock.runFor(200); await attesa(p, 100); await p.clock.runFor(200);
    ok((await stato(p)).stato === 'Intervallo', w + '×' + h + ': manche scaduta, intervallo');
    const sr = await stopRaggiungibile(p);
    s = await stato(p);
    ok(sr.dentro && sr.suo, w + '×' + h + ', fascia + intervallo: «Stop» è nella finestra e si tocca' + (s.docAlto > s.vh ? ' (il documento scorre: ' + s.docAlto + '/' + s.vh + ')' : ''), sr);
    ok(s.docLargo <= s.vw, w + '×' + h + ': niente scorrimento di lato', [s.docLargo, s.vw]);
    if (s.docAlto > s.vh) {
      await p.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
      await attesa(p, 150); await p.clock.runFor(100);
      const sr2 = await stopRaggiungibile(p);
      ok(sr2.dentro && sr2.suo, w + '×' + h + ': anche scorrendo fino in fondo «Stop» resta appiccicato in basso', sr2);
    }
    await p.click('#stop'); await attesa(p, 100); await p.clock.runFor(300);
    ok((await stato(p)).stato === 'Finita', w + '×' + h + ': e «Stop» ferma la gara (dopo la conferma)');
    await p.context().close();
  }

  /* ======================================================================= */
  console.log('\n== TELEFONO: ELENCO, SEZIONE, INDIETRO, FUOCO ==');
  p = await nuova(390, 844);
  s = await stato(p);
  ok(s.invito && s.docAlto <= s.vh && s.docLargo <= s.vw, 'telefono, invito: sta nella finestra', [s.docAlto, s.vh]);
  const alta = await p.evaluate(() => Math.round(document.querySelector('#cima').getBoundingClientRect().height));
  ok(alta === 44, 'la riga in alto del tabellone è alta 44 px (erano 70, su due righe): ' + alta);
  ok(!(await p.evaluate(() => !!document.querySelector('#cima #lang, #cima .themebtn'))), 'senza lingua né tema');
  await p.click('#apriImp'); await attesa(p, 150);
  s = await stato(p);
  ok(s.imp && s.sez === '' && await p.isVisible('#impNav') && !(await p.isVisible('#impPannelli')), 'prima l\'elenco delle sezioni', [s.hash, s.sez]);
  ok(s.fuoco === 'impTitolo' && await p.isVisible('#lang') && await p.isVisible('.themebtn'), 'fuoco sul titolo; lingua e tema nell\'intestazione', s.fuoco);
  await p.click('#impNav a[data-sez="voce"]'); await attesa(p, 150);
  s = await stato(p);
  ok(s.sez === 'voce' && s.hash === '#impostazioni/voce' && !(await p.isVisible('#impNav')) && await p.isVisible('.impIndietro'), 'poi la sezione, con «← Impostazioni»', [s.hash, s.sez]);
  ok(/^H2:Voce e suoni/.test(s.fuoco) && s.passi === 2, 'fuoco sul titolo della sezione; sul telefono la sezione è un passo in più', [s.fuoco, s.passi]);
  await p.click('#tts2'); await attesa(p, 100);
  ok(await p.evaluate(() => document.querySelector('#tts').checked === document.querySelector('#tts2').checked), '🔊 delle impostazioni e della riga in alto vanno insieme');
  await p.click('#snd2'); await attesa(p, 100);
  ok(await p.evaluate(() => document.querySelector('#snd').checked === document.querySelector('#snd2').checked && !document.querySelector('#snd').checked), '🔔 anche');
  await p.goBack(); await attesa(p, 200);
  s = await stato(p);
  ok(s.imp && s.sez === '' && s.hash === '#impostazioni' && s.fuoco === 'impTitolo', 'indietro: l\'elenco, fuoco sul titolo', [s.hash, s.fuoco]);
  await p.goBack(); await attesa(p, 300);
  s = await stato(p);
  ok(s.tab && s.hash === '' && s.fuoco === 'titoloTab', 'indietro ancora: il tabellone', [s.hash, s.fuoco]);
  ok(await p.evaluate(() => !document.querySelector('#snd').checked), 'e 🔔 della riga in alto è quello scelto nelle impostazioni');
  await p.click('.passi a[data-vai="imp/pista"]'); await attesa(p, 150);
  s = await stato(p);
  ok(s.sez === 'pista' && /^H2:Pista/.test(s.fuoco), 'dall\'invito («Cambia») dritti alla sezione Pista, fuoco sul suo titolo', s.fuoco);
  await p.click('.impIndietro'); await attesa(p, 200);
  s = await stato(p);
  ok(s.imp && s.sez === '', '«← Impostazioni» porta all\'elenco', [s.hash, s.sez]);
  await p.click('#tornaTab'); await attesa(p, 300);
  ok((await stato(p)).tab, 'e «← Tabellone» al tabellone');
  /* scrivendo un nome la finestra gira e passa i 700 px: il fuoco resta nel campo */
  await p.click('.riass a[data-vai="imp/guidatori"]'); await attesa(p, 150);
  await p.click('#roster input[data-slot="3"]');
  await p.keyboard.type('X');
  await p.setViewportSize({ width: 844, height: 390 }); await attesa(p, 300);
  s = await stato(p);
  ok(s.sez === 'guidatori' && await p.evaluate(() => document.activeElement && document.activeElement.dataset.slot === '3'), 'finestra girata mentre si scrive un nome: la sezione resta, e il fuoco resta nel campo', s.fuoco);
  await p.context().close();

  /* ======================================================================= */
  console.log('\n== CINQUE LINGUE, QUATTRO SCHERMI, CHIARO E SCURO ==');
  const SCHERMI = [[320, 568], [390, 844], [820, 1180], [1180, 820]];
  const crude = /\b(nav|sez|sum|inv|gb|pista|gara|drv|log|info|note|setup|btn|state|mode|sys|ann|serie)\.[a-zA-Z]{2,}\b/;
  const titoli = {};
  for (const lang of LINGUE) {
    for (const [w, h] of SCHERMI) {
      const tema = (LINGUE.indexOf(lang) + SCHERMI.findIndex(x => x[0] === w)) % 2 ? 'dark' : 'light';
      p = await nuova(w, h, Object.assign({}, CFG, { lang, tema }));
      const et = lang + ' ' + w + '×' + h + ' ' + tema;
      const guasti = [];
      const guarda = async (dove) => {
        const r = await p.evaluate(() => ({ dl: document.documentElement.scrollWidth, vw: innerWidth, testo: document.body.innerText,
          fuori: Array.from(document.querySelectorAll('#vistaTab *, #vistaImp *')).filter(el => { const r = el.getBoundingClientRect(); return r.width > 0 && (r.right > innerWidth + 1 || r.left < -1) && !el.closest('.tbwrap, .foglioWrap, pre, .sr, .invito'); }).length,
          tema: document.documentElement.getAttribute('data-theme') }));
        if (r.dl > r.vw) guasti.push(dove + ': scorre di lato ' + r.dl + '/' + r.vw);
        if (crude.test(r.testo)) guasti.push(dove + ': chiave grezza «' + crude.exec(r.testo)[0] + '»');
        if (r.fuori) guasti.push(dove + ': ' + r.fuori + ' elementi fuori dalla finestra');
        if (r.tema !== tema) guasti.push(dove + ': tema ' + r.tema);
        return r;
      };
      await guarda('invito');
      if (w < 700) guasti.push(...(await bersagliPiccoli(p, '#vistaTab')).map(x => 'invito, bersaglio piccolo: ' + x));
      await p.click('#connect'); await attesa(p, 300);
      await p.click('#start'); await attesa(p, 2800);                       // semaforo di 2 s, poi in gara
      await guarda('tabellone');
      const st = await stato(p);
      if (st.docAlto > st.vh) guasti.push('tabellone: il documento scorre ' + st.docAlto + '/' + st.vh);
      if (!(await stopRaggiungibile(p)).dentro) guasti.push('tabellone: Stop fuori dalla finestra');
      if (w < 700) guasti.push(...(await bersagliPiccoli(p, '#cima')).map(x => 'riga in alto, bersaglio piccolo: ' + x));
      await p.click('#apriImp'); await attesa(p, 120);
      const r0 = await guarda('impostazioni');
      if (!titoli[lang]) titoli[lang] = await p.evaluate(() => [document.querySelector('#impTitolo').textContent, document.querySelector('#gbStato').textContent, document.querySelector('#tornaTab').innerText.trim()].concat(Array.from(document.querySelectorAll('#impNav b')).map(b => b.textContent)).join(' | '));
      if (!(await stato(p)).garabar) guasti.push('impostazioni: manca la riga di gara');
      if (w < 700) guasti.push(...(await bersagliPiccoli(p, '#vistaImp')).map(x => 'elenco, bersaglio piccolo: ' + x));
      for (const sez of SEZIONI) {
        if (w < 700) { if ((await stato(p)).sez) { await p.click('.impIndietro'); await attesa(p, 80); } }
        await p.click('#impNav a[data-sez="' + sez + '"]'); await attesa(p, 100);
        if ((await stato(p)).sez !== sez) guasti.push('sezione ' + sez + ' non aperta');
        await guarda(sez);
        if (w < 700) guasti.push(...(await bersagliPiccoli(p, '#vistaImp')).map(x => sez + ', bersaglio piccolo: ' + x));
      }
      ok(guasti.length === 0, et + ': invito, tabellone in gara, elenco e cinque sezioni' + (r0 ? '' : ''), guasti.slice(0, 6));
      await p.context().close();
    }
  }
  const diversi = new Set(Object.values(titoli)).size;
  ok(diversi === 5, 'i testi delle impostazioni sono tradotti: cinque lingue, cinque versioni', titoli);
  console.log('     it: ' + titoli.it + '\n     de: ' + titoli.de);

  console.log('\n== ERRORI JS ==');
  ok(errori.length === 0, 'nessun errore JS', errori.slice(0, 5));
  await browser.close();
  console.log('\n' + (fail ? '❌ ' + fail + ' controlli falliti su ' + fatti : '✅ TUTTO OK (' + fatti + ' controlli)'));
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

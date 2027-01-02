/* Test end-to-end del TABELLONE del Cronometro web, con la simulazione.
 *
 *   cd web && python3 -m http.server 8099 &
 *   NODE_PATH=/opt/node22/lib/node_modules node tools/test-cronometro-tabellone.js
 *
 * Le misure della classifica le prende app.js dalla pagina (vedi «il
 * tabellone: le misure»), quindi qui si guarda la pagina vera, su cinque
 * schermi (320×568, 390×844, iPad in verticale e in orizzontale, computer
 * 1440×900) e con 2, 4, 10 e 20 guidatori, a gara in corso. Le regole:
 *   - «Stop» dentro la finestra senza scorrere, e anche dopo aver portato in
 *     vista l'ultima riga (la barra dei comandi è appiccicata in fondo);
 *   - l'ultimo giro di ogni riga almeno 24 px, il nome almeno 16 px: sotto quei
 *     minimi la classifica scorre, non rimpicciolisce;
 *   - la striscia in alto (dalla 0.8.1, al posto del grande orologio): cifre
 *     almeno 20 px, la cella guida («mancano N giri») almeno 30 px; e (0.8.2)
 *     ogni etichetta della striscia («GIRO VELOCE», «STATO», «MANCANO») intera
 *     o tolta, mai tagliata («G..»), e tolta solo alla vista: per il lettore
 *     di schermo resta;
 *   - giri e ultimo giro della stessa misura; il migliore piccolo, «in
 *     sott'ordine», ma mai sotto i 14 px;
 *   - il distacco sulla riga del nome, nel formato dei tabelloni («+2.3»,
 *     «+1:02.3», «+1 giro», «+3 giri»), almeno 16 px e 0,8 del nome (dalla
 *     revisione della 0.8.1: nella riga piccola era il numero più piccolo del
 *     tabellone),
 *     intero dentro la sua cella anche coi nomi lunghi, e prima di «Auto N»;
 *   - nessun numero sopra un altro: i rettangoli delle celle di ogni riga non si
 *     toccano (in una griglia le colonne possono sovrapporre i numeri invece di
 *     allargare la riga, e `scrollWidth` non se ne accorge);
 *   - nessuno scorrimento orizzontale, né della pagina né della classifica;
 *   - con 2 e 4 guidatori, sugli schermi grandi, tutte le righe in uno schermo,
 *     sopra la barra dei comandi;
 *   - il colore del posto: le prime otto righe hanno otto strisce diverse;
 *   - «giro veloce» e «record personale» scritti anche a parole, non solo col
 *     colore: la targhetta intera sotto il nome (righe singole) o nell'etichetta
 *     sopra il tempo (righe doppie), e il riquadro sul migliore della gara;
 *   - le misure si rifanno quando la finestra gira, senza ricaricare;
 *   - con le righe doppie l'ultimo giro non tocca mai il migliore, anche nelle
 *     lingue lunghe (tedesco, spagnolo) e col tema scuro;
 *   - con un sistema SENZA benzina (oXigen col dongle finto) la benzina non c'è
 *     davvero, «box» resta intero accanto a un nome lungo, la barra dei comandi
 *     sta in due righe sul telefono anche in tedesco;
 *   - le targhette non cambiano l'altezza della riga;
 *   - la colonna dei migliori personali non si chiama come la targhetta del giro
 *     più veloce, in nessuna lingua;
 *   - la striscia nelle cinque lingue, su iPad e telefono: dopo un'ora di gara
 *     il tempo trascorso e lo stato interi (prima «1:01:…»), il valore della
 *     guida intero, a gara finita il nome lungo del vincitore intero (prima
 *     «🏁 Giovan…»), nessun pezzo che esce dalla sua cella;
 *   - la striscia larghezza per larghezza (telefono e computer in orizzontale,
 *     prima del via e in gara, cinque lingue): nessuna etichetta a video coi
 *     puntini, il tempo trascorso e i valori interi, al centesimo di pixel;
 *   - (0.9.0) la gara a manche sugli stessi schermi: la classifica della manche
 *     e l'esito fra le manche, con le stesse regole (Stop, minimi, celle che non
 *     si toccano, niente scorrimento di lato).
 * Nessun hardware.
 */
const { chromium } = require('playwright');
/* Le due viste del cronometro: ogni azione su un controllo apre prima la vista
   (tabellone o sezione delle impostazioni) che lo contiene. Chi LEGGE la pagina
   dice da quale vista: V.tabellone(page), V.impostazioni(page, sezione). */
const V = require('./cronometro-viste');
const BASE = process.env.BASE || 'http://localhost:8099';
let fail = 0;
const ok = (c, m) => { console.log((c ? '  ✅ ' : '  ❌ ') + m); if (!c) fail++; };

const SCHERMI = [[320, 568], [390, 844], [820, 1180], [1180, 820], [1440, 900]];
const QUANTI = [2, 4, 10, 20];
const NOMI = ['Anna', 'Luca', 'Marta', 'Paolo', 'Elena', 'Davide', 'Chiara', 'Franco', 'Irene', 'Nicola',
              'Sara', 'Marco', 'Giulia', 'Pietro', 'Laura', 'Andrea', 'Silvia', 'Matteo', 'Elisa', 'Tommaso'];

function prepara({ n, nomi, lang, manche }) {
  if (sessionStorage.getItem('__pulito')) return;
  sessionStorage.setItem('__pulito', '1');
  localStorage.clear();
  localStorage.setItem('lang', lang || 'it');
  const nn = {}; for (let i = 1; i <= n; i++) nn[i] = nomi[i - 1];
  localStorage.setItem('cronometro.nomi', JSON.stringify(nn));
  localStorage.setItem('cronometro.cfg', JSON.stringify({
    sys: 'sim', mode: manche ? 'manche' : 'gp', laps: 50, tts: false, suoni: false,
    slots: Array.from({ length: n }, (_, i) => i + 1),
    manche: { n: 3, durataMs: 30000, intervalloMs: 0 },
    /* nella gara a manche a 3×: dalla manche 2 i totali hanno due cifre, e con
       10 guidatori il posto nella manche arriva a «P10» */
    opts: { sim: { speed: manche ? 3 : 12, semaforo: '0', seed: 20260728 } }
  }));
}

/* La gara a manche: le misure della classifica della manche e dell'esito. Va
   nella pagina da sola. */
function rilevaManche() {
  const px = (el) => el ? parseFloat(getComputedStyle(el).fontSize) : null;
  const r = (el) => el.getBoundingClientRect();
  const righe = [...document.querySelectorAll('#board > tr')];
  const tocca = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.5 &&
                          Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.5;
  const stop = r(document.getElementById('stop'));
  const wrap = document.getElementById('tbwrap');
  const minimi = [], stretti = [];
  /* L'eccezione del tabellone (CLAUDE.md, «Il tabellone»): quando nessuna delle
     due disposizioni entra in larghezza nemmeno al minimo, la misura scende
     quanto serve. Vale solo se la riga riempie già la larghezza della
     classifica (cioè se a 24 px non ci starebbe), e mai sotto i 20 px. Capita a
     320 px dalla manche 2 con la simulazione: cinque numeri (giri della
     manche, ultimo giro, stima, migliore e benzina) e il totale sopra. */
  righe.forEach(tr => {
    const grande = tr.querySelector('td.last') || tr.querySelector('td.tot');
    const piena = r(tr).width >= wrap.clientWidth - 8;
    if (px(grande) < 24 && piena && px(grande) >= 20) stretti.push(px(grande));
    else if (px(grande) < 24) minimi.push('numero ' + px(grande));
    if (px(tr.querySelector('td.who')) < 16) minimi.push('nome ' + px(tr.querySelector('td.who')));
    ['td.bst', 'td.stima', 'td.fin'].forEach(s => { const c = tr.querySelector(s); if (c && px(c) < 14) minimi.push(s + ' ' + px(c)); });
  });
  return {
    vista: document.getElementById('race').dataset.vista,
    righe: document.getElementById('race').dataset.righe,
    colonne: righe.length ? [...righe[0].querySelectorAll('td.num')].map(td => td.classList[0]) : [],
    stop: stop.width > 0 && stop.top >= 0 && stop.bottom <= innerHeight,
    minimi: [...new Set(minimi)],
    stretti: [...new Set(stretti)],
    pari: righe.every(tr => { const a = tr.querySelector('td.laps'), b = tr.querySelector('td.last'); return !a || !b || Math.abs(px(a) - px(b)) <= 1; }),
    sovrapposte: righe.filter(tr => {
      const c = [...tr.children].filter(td => getComputedStyle(td).display !== 'none').map(r);
      for (let i = 0; i < c.length; i++) for (let j = i + 1; j < c.length; j++) if (tocca(c[i], c[j])) return true;
      return false;
    }).length,
    largo: document.documentElement.scrollWidth <= document.documentElement.clientWidth && wrap.scrollWidth <= wrap.clientWidth + 1,
    /* i nomi che restano con meno di quattro lettere (i puntini li prende il
       nome, ma un nome di due lettere non dice chi è) */
    corti: righe.map(tr => {
      const n = tr.querySelector('.nome'), g = document.createRange();
      g.selectNodeContents(n);
      const w = g.getBoundingClientRect().width, b = r(n).width;
      const vis = w > b + 0.5 ? Math.floor(n.textContent.length * b / w) - 1 : n.textContent.length;
      return vis < Math.min(4, n.textContent.length) ? n.textContent + ' (' + Math.max(0, vis) + ')' : null;
    }).filter(Boolean),
    cede: document.getElementById('race').dataset.cede === '1'
  };
}

/* La striscia a una larghezza: cosa è coi puntini e non dovrebbe (un'etichetta
   a video, il tempo trascorso, un valore), al centesimo di pixel, e quante
   etichette sono tolte. Va nella pagina da sola. */
function spazzataStriscia() {
  const largo = (el) => { const r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect().width; };
  const tagliato = (el, box = el) => largo(el) > box.getBoundingClientRect().width + 0.01;
  const male = []; let tolte = 0;
  document.querySelectorAll('.striscia .cella').forEach((c) => {
    const e = c.firstElementChild;
    const aVideo = e.getBoundingClientRect().width > 1 && getComputedStyle(e).clip !== 'rect(0px, 0px, 0px, 0px)';
    if (!aVideo) tolte++;
    else if (tagliato(e)) male.push('«' + e.textContent + '» ' + largo(e).toFixed(2) + ' px in ' + e.getBoundingClientRect().width.toFixed(2));
    const v = c.querySelector('b');
    if (tagliato(v)) male.push('valore «' + v.textContent + '» tagliato');
  });
  const clock = document.getElementById('clock');
  if (tagliato(clock, clock.parentElement)) male.push('tempo «' + clock.textContent + '» tagliato');
  if (document.documentElement.scrollWidth > document.documentElement.clientWidth) male.push('la pagina scorre di lato');
  return { male, tolte };
}

/* Tutto quello che si misura, in una volta, nella pagina. */
function rileva() {
  /* Le etichette della striscia: quelle a video e tagliate (devono essere
     nessuna), quelle tolte (`muta`) e se restano per il lettore di schermo (il
     testo c'è, e non sono nascoste a tutti: display, visibility, aria-hidden).
     Sta qui dentro perché `rileva` va nella pagina da sola (anche come testo). */
  function etichetteStriscia() {
    const tagliate = [], tolte = [], sparite = [];
    /* al centesimo di pixel, come il browser quando mette i puntini (scrollWidth
       è arrotondato al pixel, e «Status» di 52,39 px in 52,20 passava) */
    const largo = (el) => { const r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect().width; };
    document.querySelectorAll('.striscia .cella').forEach((c) => {
      const e = c.firstElementChild, st = getComputedStyle(e);
      const aVideo = e.getBoundingClientRect().width > 1 && st.clip !== 'rect(0px, 0px, 0px, 0px)';
      const testo = largo(e), box = e.getBoundingClientRect().width;
      if (aVideo && testo > box + 0.01) tagliate.push(e.textContent + ' (' + testo.toFixed(2) + ' px in ' + box.toFixed(2) + ')');
      if (!aVideo) {
        tolte.push(e.textContent);
        if (!e.textContent.trim() || st.display === 'none' || st.visibility === 'hidden' || e.closest('[aria-hidden="true"]')) sparite.push(c.className);
      }
    });
    return { tagliate, tolte, sparite };
  }
  const px = (el, p) => parseFloat(getComputedStyle(el, p).fontSize);
  const r = (el) => el.getBoundingClientRect();
  const righe = [...document.querySelectorAll('#board > tr')];
  const stop = r(document.getElementById('stop'));
  const dock = r(document.getElementById('dock'));
  const wrap = document.getElementById('tbwrap');
  const doppia = document.getElementById('race').dataset.righe === 'doppia';
  /* due rettangoli che si sovrappongono (più di mezzo pixel nei due sensi) */
  const tocca = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.5 &&
                          Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.5;
  const striscia = (tr) => doppia ? getComputedStyle(tr).borderLeftColor : getComputedStyle(tr.children[0]).borderLeftColor;
  /* il colore di ogni posto (le righe sono in ordine di classifica, non di posto) */
  const perPosto = {};
  righe.forEach(tr => { (perPosto[tr.dataset.c] = perPosto[tr.dataset.c] || []).push(striscia(tr)); });
  return {
    vh: innerHeight, doppia,
    sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth,
    tsw: wrap.scrollWidth, tcw: wrap.clientWidth,
    stop: { top: stop.top, bottom: stop.bottom, vis: stop.width > 0 && stop.height > 0 },
    dockTop: dock.top,
    /* la striscia: le cifre delle tre celle, e la guida */
    str: Math.min(px(document.getElementById('stateVal')), px(document.getElementById('bestVal'))),
    guida: px(document.getElementById('targetVal')),
    etichette: etichetteStriscia(),
    ultimo: righe.map(tr => px(tr.querySelector('td.last'))),
    giri: righe.map(tr => px(tr.querySelector('td.laps'))),
    migliore: righe.map(tr => px(tr.querySelector('td.bst'))),
    /* il distacco e il posto sotto il nome: il testo, e se il posto viene dopo */
    distacchi: righe.map(tr => { const g = tr.querySelector('td.who .gap'); return g ? g.textContent : null; }).filter(x => x != null),
    /* prima di «Auto N»: nel testo, e a video sopra (righe singole: il posto
       sta nella riga piccola) o a sinistra (righe doppie: stessa riga) */
    distaccoPrima: righe.every(tr => {
      const g = tr.querySelector('td.who .gap'), r = tr.querySelector('td.who .resto');
      if (!g || !r) return true;
      const a = g.getBoundingClientRect(), b = r.getBoundingClientRect();
      return !!(g.compareDocumentPosition(r) & Node.DOCUMENT_POSITION_FOLLOWING) &&
        (!r.textContent || (a.top + a.bottom) / 2 < b.top || a.right <= b.left + 1);
    }),
    /* il distacco intero dentro la sua cella (i puntini li prende il nome), e
       grande: almeno 16 px e 0,8 del nome */
    distaccoIntero: righe.every(tr => {
      const g = tr.querySelector('td.who .gap'), td = tr.querySelector('td.who');
      if (!g) return true;
      const a = g.getBoundingClientRect(), c = td.getBoundingClientRect();
      return a.width > 0 && a.left >= c.left - 0.5 && a.right <= c.right + 0.5 && g.scrollWidth <= g.clientWidth + 1;
    }),
    distaccoMisura: righe.every(tr => {
      const g = tr.querySelector('td.who .gap');
      return !g || (px(g) >= 16 && px(g) >= px(tr.querySelector('td.who .nome')) * 0.8 - 0.5);
    }),
    /* i rettangoli delle celle di ogni riga (numeri, nome, posizione): nessuno
       ne tocca un altro */
    celleSovrapposte: righe.filter(tr => {
      const c = [...tr.children].filter(td => getComputedStyle(td).display !== 'none').map(td => td.getBoundingClientRect());
      for (let i = 0; i < c.length; i++) for (let j = i + 1; j < c.length; j++) if (tocca(c[i], c[j])) return true;
      return false;
    }).length,
    nome: righe.map(tr => px(tr.querySelector('td.who'))),
    alte: righe.every(tr => r(tr.querySelector('td.last')).height > 0),
    fondoUltima: righe.length ? r(righe[righe.length - 1]).bottom : 0,
    strisce: Object.keys(perPosto).map(k => perPosto[k][0]),
    coerenti: Object.keys(perPosto).every(k => new Set(perPosto[k]).size === 1),
    posti: Object.keys(perPosto).length,
    fondoRiga: getComputedStyle(document.querySelector('#board td.who')).backgroundColor,
    /* righe doppie: l'ultimo giro (con la sua etichetta) e il migliore non si toccano */
    sovrapposti: doppia ? righe.filter(tr => tocca(r(tr.querySelector('td.last')), r(tr.querySelector('td.bst')))).length : 0,
  };
}

/* La barra dei comandi: quante righe occupano i suoi pulsanti visibili. */
function righeComandi() {
  const dock = document.getElementById('dock');
  const vis = [...dock.children].filter(e => e.offsetWidth > 0 && e.offsetHeight > 0 &&
    !e.classList.contains('sep') && !e.classList.contains('spacer'));
  /* per il centro: lo stato del collegamento è più basso dei pulsanti, e centrato */
  const righe = [];
  vis.forEach(e => { const c = e.offsetTop + e.offsetHeight / 2; if (!righe.some(x => Math.abs(x - c) < 12)) righe.push(c); });
  return righe.length;
}

/* Il dongle oXigen finto (come test-cronometro-oxigen.js): una porta che si apre
   e consegna quello che il test le mette dentro. */
function dongleFinto({ n, nomi, lang }) {
  if (!sessionStorage.getItem('__pulito')) {
    sessionStorage.setItem('__pulito', '1');
    localStorage.clear();
    localStorage.setItem('lang', lang);
    const nn = {}; for (let i = 1; i <= n; i++) nn[i] = nomi[i - 1];
    localStorage.setItem('cronometro.nomi', JSON.stringify(nn));
    localStorage.setItem('cronometro.cfg', JSON.stringify({ sys: 'oxigen', mode: 'gp', laps: 20, tts: false, suoni: false,
      slots: Array.from({ length: n }, (_, i) => i + 1), opts: { oxigen: { semaforo: '2' } } }));
  }
  let ctrl = null;
  const porta = {
    _rs: null,
    async open() { this._rs = new ReadableStream({ start(c) { ctrl = c; } }); },
    async close() {}, async setSignals() {},
    getInfo() { return { usbVendorId: 0x1fee, usbProductId: 0x0002 }; },
    get writable() { return { getWriter: () => ({ async write() {}, releaseLock() {} }) }; },
    get readable() { return this._rs; },
  };
  window.__push = arr => ctrl && ctrl.enqueue(new Uint8Array(arr));
  Object.defineProperty(navigator, 'serial', { configurable: true,
    value: { async requestPort() { return porta; }, addEventListener() {} } });
}
/* un messaggio del dongle per un'auto: giri, conteggi del giro, b0 = stato (0x10 = box) */
function rec({ id, laps = 0, cnt = 0, b0 = 0x80 }) {
  return [b0 | 0x80, id, (cnt >> 8) & 255, cnt & 255, 0, laps & 255, (laps >> 8) & 255, 0x80 | 40, 0x12, 0, 0, 0, 0];
}

/* Le targhette a parole delle righe che hanno un tempo colorato. */
function targhette() {
  const doppia = document.getElementById('race').dataset.righe === 'doppia';
  const parola = { ob: I18N.t('tbl.fast'), pb: I18N.t('tbl.pb') };
  const out = [];
  document.querySelectorAll('#board > tr').forEach(tr => {
    const last = tr.querySelector('td.last');
    const tipo = last.classList.contains('ob') ? 'ob' : last.classList.contains('pb') ? 'pb' : null;
    if (!tipo) return;
    const who = tr.querySelector('td.who');
    const etq = who.querySelector('.etq.' + tipo);
    let visibile = false, intera = false;
    if (doppia) {
      /* l'etichetta sopra il tempo: «ULTIMO GIRO · GIRO VELOCE» */
      const c = getComputedStyle(last, '::before').content || '';
      visibile = c.indexOf(parola[tipo]) >= 0 && getComputedStyle(last, '::before').display !== 'none';
      intera = visibile;
    } else if (etq) {
      const e = etq.getBoundingClientRect(), w = who.getBoundingClientRect();
      visibile = e.width > 0 && e.height > 0 && getComputedStyle(etq).visibility !== 'hidden';
      intera = e.left >= w.left - 1 && e.right <= w.right + 1;
    }
    out.push({ tipo, doppia, parola: parola[tipo], testo: etq ? etq.textContent : null, visibile, intera });
  });
  const bst = document.querySelector('#board td.bst.ob');
  return { out, riquadro: bst ? getComputedStyle(bst).boxShadow : null };
}

(async () => {
  const browser = await chromium.launch();
  V.segui(browser);
  const errors = [];
  const visti = { ob: 0, pb: 0 };

  for (const [w, h] of SCHERMI) {
    for (const n of QUANTI) {
      const nome = `${w}×${h}, ${n} guidatori`;
      const ctx = await browser.newContext({ viewport: { width: w, height: h } });
      const p = await ctx.newPage();
      p.on('pageerror', e => errors.push(nome + ': ' + e));
      p.on('console', m => { if (m.type() === 'error') errors.push(nome + ': ' + m.text()); });
      await p.addInitScript(prepara, { n, nomi: NOMI });
      await p.goto(BASE + '/cronometro/', { waitUntil: 'networkidle' });
      await p.click('#start');
      /* abbastanza giri perché ci siano tempi, record e giro veloce */
      await p.waitForFunction((n) => document.querySelectorAll('#board > tr').length === n &&
        [...document.querySelectorAll('#board td.last')].filter(td => !td.classList.contains('vuoto')).length >= Math.min(n, 4),
        n, { timeout: 30000 });
      await p.waitForTimeout(400);
      /* ⚠️ `instant`: la pagina ha `scroll-behavior:smooth`, e uno scorrimento
         animato non è ancora finito quando si misura. */
      await p.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
      await p.waitForTimeout(150);
      const m = await p.evaluate(rileva);
      console.log(`\n== ${nome} (${m.doppia ? 'righe doppie' : 'una riga per guidatore'}, ultimo giro ${Math.min(...m.ultimo)} px, striscia ${m.str}/${m.guida} px) ==`);
      ok(m.stop.vis && m.stop.top >= 0 && m.stop.bottom <= m.vh, `«Stop» nella finestra senza scorrere (${Math.round(m.stop.top)}–${Math.round(m.stop.bottom)} su ${m.vh})`);
      ok(m.alte && Math.min(...m.ultimo) >= 24, `ultimo giro di ogni riga ≥ 24 px (${Math.min(...m.ultimo)})`);
      ok(Math.min(...m.nome) >= 16, `nome ≥ 16 px (${Math.min(...m.nome)})`);
      ok(m.str >= 20 && m.guida >= 30, `striscia: cifre ≥ 20 px (${m.str}), guida ≥ 30 px (${m.guida})`);
      ok(m.etichette.tagliate.length === 0 && m.etichette.sparite.length === 0,
         `striscia: etichette intere o tolte, mai tagliate (${m.etichette.tagliate.join(', ') || 'nessuna tagliata'}; tolte: ${m.etichette.tolte.join(', ') || 'nessuna'})`);
      ok(m.giri.every((g, i) => Math.abs(g - m.ultimo[i]) <= 1), `giri e ultimo giro della stessa misura (${m.giri[0]}/${m.ultimo[0]})`);
      ok(m.migliore.every((b, i) => b >= 14 && b <= m.ultimo[i] * 0.75 + 0.5), `migliore ≥ 14 px e ≤ 0,75 dell'ultimo giro (${Math.min(...m.migliore)}…${Math.max(...m.migliore)})`);
      ok(m.celleSovrapposte === 0, `nessun numero sopra un altro: le celle di ogni riga non si toccano (${m.celleSovrapposte} righe)`);
      ok(m.distacchi.every(x => /^\+(\d+\.\d|\d+:\d\d\.\d|\d+ giri?)$/.test(x)) && m.distaccoPrima,
         `il distacco nel formato dei tabelloni, prima di «Auto N» (${[...new Set(m.distacchi)].slice(0, 4).join(', ') || 'nessuno ancora'})`);
      ok(m.distaccoIntero && m.distaccoMisura, `il distacco intero nella sua cella, ≥ 16 px e ≥ 0,8 del nome (${m.distaccoIntero}, ${m.distaccoMisura})`);
      ok(m.sw <= m.cw && m.tsw <= m.tcw + 1, `niente scorrimento orizzontale (pagina ${m.sw}/${m.cw}, classifica ${m.tsw}/${m.tcw})`);
      if (m.doppia) ok(m.sovrapposti === 0, `righe doppie: l'ultimo giro non tocca il migliore (${m.sovrapposti} righe sovrapposte)`);
      if (n <= 4 && w >= 820) {
        ok(m.fondoUltima <= m.dockTop + 1, `tutte le righe in uno schermo, sopra i comandi (ultima ${Math.round(m.fondoUltima)}, comandi ${Math.round(m.dockTop)})`);
      }
      const diverse = new Set(m.strisce).size;
      ok(m.posti === Math.min(n, 8) && diverse === m.posti && m.coerenti && !m.strisce.includes(m.fondoRiga),
         `il colore del posto: ${diverse} colori diversi per ${m.posti} posti, uguali per i posti che si ripetono dal nono`);

      /* l'ultima riga in vista: «Stop» resta raggiungibile */
      if (n >= 10) {
        await p.evaluate(() => document.querySelector('#board > tr:last-child').scrollIntoView({ block: 'center', behavior: 'instant' }));
        await p.waitForTimeout(150);
        const s = await p.evaluate(() => {
          const st = document.getElementById('stop').getBoundingClientRect();
          const ur = document.querySelector('#board > tr:last-child').getBoundingClientRect();
          const dk = document.getElementById('dock').getBoundingClientRect();
          return { top: st.top, bottom: st.bottom, vh: innerHeight, sopra: ur.bottom <= dk.top + 1 && ur.top >= 0 };
        });
        ok(s.top >= 0 && s.bottom <= s.vh && s.sopra, `con l'ultima riga in vista «Stop» è ancora nella finestra (${Math.round(s.top)}–${Math.round(s.bottom)}), e la riga sopra i comandi`);
        await p.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
      }

      /* giro veloce e record personale: anche a parole */
      try {
        await p.waitForFunction(() => document.querySelector('#board td.last.ob, #board td.last.pb'), null, { timeout: 15000 });
      } catch (e) {}
      const tg = await p.evaluate(targhette);
      for (const x of tg.out) {
        visti[x.tipo]++;
        ok(x.visibile && x.intera && (x.doppia || x.testo === x.parola),
           `${x.tipo === 'ob' ? 'giro veloce' : 'record personale'} scritto a parole («${x.parola}», ${x.doppia ? 'nell\'etichetta del tempo' : 'targhetta sotto il nome'}${x.intera ? '' : ', TAGLIATA'})`);
      }
      if (tg.riquadro != null) ok(tg.riquadro && tg.riquadro !== 'none', 'il migliore della gara ha anche il riquadro: ' + tg.riquadro);
      await ctx.close();
    }
  }
  ok(visti.ob > 0 && visti.pb > 0, `targhette viste: ${visti.ob} giri veloci, ${visti.pb} record personali`);

  console.log('\n== RIGHE DOPPIE IN TEDESCO E SPAGNOLO, TEMA SCURO ==');
  /* Le etichette più lunghe («PERSÖNLICHE BESTZEIT», «RÉCORD PERSONAL»): con le
     righe doppie l'etichetta dell'ultimo giro allargava la cella fino a coprire
     il migliore, per un giro intero. Si guarda per qualche secondo di gara, a
     ogni passaggio. */
  for (const lang of ['de', 'es']) {
    for (const [w, h] of [[320, 568], [390, 844]]) {
      for (const n of [2, 4]) {
        const nome = `${lang} ${w}×${h}, ${n} guidatori`;
        const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: 'dark' });
        const p = await ctx.newPage();
        p.on('pageerror', e => errors.push(nome + ': ' + e));
        await p.addInitScript(prepara, { n, nomi: NOMI, lang });
        await p.goto(BASE + '/cronometro/', { waitUntil: 'networkidle' });
        await p.click('#start');
        let peggio = 0, parole = 0, giusto = true, doppie = 0, comandi = 0, largo = 0;
        for (let k = 0; k < 30; k++) {
          await p.waitForTimeout(150);
          const x = await p.evaluate((rileva) => {
            const m = (new Function('return ' + rileva))()();
            const parola = { ob: I18N.t('tbl.fast'), pb: I18N.t('tbl.pb') };
            const et = [...document.querySelectorAll('#board td.last.ob, #board td.last.pb')].map(td =>
              td.getAttribute('data-l') === parola[td.classList.contains('ob') ? 'ob' : 'pb']);
            return { m, et };
          }, rileva.toString());
          if (x.m.doppia) doppie++;
          peggio = Math.max(peggio, x.m.sovrapposti, x.m.celleSovrapposte);
          parole += x.et.length;
          if (x.et.includes(false)) giusto = false;
          largo = Math.max(largo, x.m.sw - x.m.cw, x.m.tsw - x.m.tcw - 1);
        }
        comandi = await p.evaluate(righeComandi);
        console.log(`  · ${nome}: ${doppie} campioni su 30 a righe doppie, ${parole} etichette colorate viste`);
        ok(peggio === 0, `${nome}: nessun numero sopra un altro, a ogni passaggio (${peggio})`);
        ok(giusto, `${nome}: sopra un tempo colorato l'etichetta è la parola («${await p.evaluate(() => I18N.t('tbl.pb'))}»)`);
        ok(largo <= 0, `${nome}: niente scorrimento orizzontale`);
        ok(comandi <= 2, `${nome}: la barra dei comandi sta in due righe (${comandi})`);
        await ctx.close();
      }
    }
  }

  console.log('\n== OXIGEN COL DONGLE FINTO: SENZA BENZINA ==');
  /* Il caso vero dell'utente: oXigen, 3 auto, nomi lunghi, un'auto ai box.
     Prima la benzina ricompariva con le righe doppie («BENZINA —»), e «box»
     spariva dietro i puntini del nome. */
  const LUNGHI = ['Massimiliano Bartolomei', 'Anna', 'Giovanni Battista'];
  for (const lang of ['it', 'de']) {
    for (const [w, h] of [[320, 568], [390, 844], [820, 1180], [1180, 820]]) {
      const nome = `oXigen ${lang} ${w}×${h}${lang === 'de' ? ', scuro' : ''}`;
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: lang === 'de' ? 'dark' : 'light' });
      const p = await ctx.newPage();
      p.on('pageerror', e => errors.push(nome + ': ' + e));
      p.on('console', m => { if (m.type() === 'error') errors.push(nome + ': ' + m.text()); });
      await p.addInitScript(dongleFinto, { n: 3, nomi: LUNGHI, lang });
      await p.goto(BASE + '/cronometro/', { waitUntil: 'networkidle' });
      const push = a => p.evaluate(x => window.__push(x), a);
      await p.click('#connect');
      await p.waitForTimeout(250);
      await push([0x04, 0x0f, 0x00, 0x00, 0x00]);
      await p.waitForTimeout(200);
      for (let i = 1; i <= 3; i++) await push(rec({ id: i }));
      await p.waitForTimeout(250);
      await p.click('#start');
      await p.waitForTimeout(2400);
      const cnt = [[745, 760, 790], [732, 771, 781], [760, 750, 800]];
      for (let lap = 1; lap <= 3; lap++) {
        /* un'auto dopo l'altra, a 150 ms: i distacchi hanno un tempo vero */
        for (let i = 1; i <= 3; i++) {
          await push(rec({ id: i, laps: lap, cnt: cnt[lap - 1][i - 1], b0: 0x80 | (lap === 3 && i !== 2 ? 0x10 : 0) }));
          await p.waitForTimeout(150);
        }
        await p.waitForTimeout(300);
      }
      /* ⭐ Il primo passa sul traguardo, gli altri sono a pochi decimi: il
         distacco è un tempo, non «+1 giro» (il difetto della 0.8.0, che diceva
         «+1 giro» finché anche l'altro non passava). */
      await push(rec({ id: 1, laps: 4, cnt: 750, b0: 0x80 | 0x10 }));   // ancora ai box
      await p.waitForTimeout(1400);
      const dopoIlPrimo = await p.evaluate(() => [...document.querySelectorAll('#board > tr')].slice(1)
        .map(tr => { const g = tr.querySelector('td.who .gap'); return g ? g.textContent : ''; }));
      ok(dopoIlPrimo.length === 2 && dopoIlPrimo.every(x => /^\+\d+\.\d$/.test(x)) && dopoIlPrimo.some(x => x !== '+0.0'),
         `${nome}: il primo passa sul traguardo, gli altri a pochi decimi: un tempo, non «+1 giro» (${dopoIlPrimo.join(', ')})`);
      const x = await p.evaluate((rileva) => {
        const m = (new Function('return ' + rileva))()();
        const righe = [...document.querySelectorAll('#board > tr')];
        const box = righe.map(tr => tr.querySelector('.tag.pit')).filter(Boolean).map(t => {
          const a = t.getBoundingClientRect(), c = t.closest('td').getBoundingClientRect();
          return a.width > 0 && a.left >= c.left - 0.5 && a.right <= c.right + 0.5;
        });
        const st = document.getElementById('sysState');
        return {
          m, box, benzina: document.body.classList.contains('has-fuel'),
          /* dalla 0.8.1 la colonna della benzina, senza benzina, non c'è proprio */
          fuelVisibili: righe.filter(tr => { const f = tr.querySelector('td.fuelCol'); return f && getComputedStyle(f).display !== 'none'; }).length,
          fuelTesta: !!document.querySelector('#boardHead th.fuelCol'),
          righeGriglia: m.doppia ? getComputedStyle(righe[0]).gridTemplateRows.split(' ').length : 0,
          stato: { testo: st.textContent, title: st.title, vis: !st.hidden },
        };
      }, rileva.toString());
      const comandi = await p.evaluate(righeComandi);
      console.log(`  · ${nome}: ${x.m.doppia ? 'righe doppie' : 'una riga per guidatore'}, ultimo giro ${Math.min(...x.m.ultimo)} px`);
      ok(!x.benzina && x.fuelVisibili === 0 && !x.fuelTesta, `${nome}: niente benzina, nemmeno con le righe doppie (${x.fuelVisibili} celle visibili)`);
      ok(x.m.celleSovrapposte === 0 && x.m.giri.every((g, i) => Math.abs(g - x.m.ultimo[i]) <= 1),
         `${nome}: giri e ultimo giro uguali, nessun numero sopra un altro (${x.m.celleSovrapposte})`);
      if (x.m.doppia) ok(x.righeGriglia === 2 && x.m.sovrapposti === 0, `${nome}: righe doppie su due linee di griglia (${x.righeGriglia}), ultimo giro e migliore separati`);
      ok(x.box.length === 2 && x.box.every(Boolean), `${nome}: «box» intero accanto ai due nomi lunghi (${JSON.stringify(x.box)})`);
      ok(x.m.distaccoIntero && x.m.distaccoPrima, `${nome}: coi nomi lunghi il distacco resta intero, e «Auto N» dopo`);
      ok(x.stato.vis && x.stato.title === x.stato.testo, `${nome}: lo stato del collegamento ha il testo intero nel suggerimento («${x.stato.title}»)`);
      if (w <= 560) ok(comandi <= 2, `${nome}: la barra dei comandi sta in due righe (${comandi})`);
      ok(x.m.sw <= x.m.cw && x.m.tsw <= x.m.tcw + 1 && x.m.stop.bottom <= x.m.vh,
         `${nome}: niente scorrimento orizzontale, «Stop» nella finestra (pagina ${x.m.sw}/${x.m.cw}, classifica ${x.m.tsw}/${x.m.tcw}, «Stop» fino a ${Math.round(x.m.stop.bottom)} su ${x.m.vh})`);
      ok(Math.min(...x.m.ultimo) >= 24 && Math.min(...x.m.nome) >= 16, `${nome}: minimi rispettati`);
      await ctx.close();
    }
  }

  console.log('\n== LE TARGHETTE NON SPOSTANO LA RIGA ==');
  /* Vicino ai minimi l'altezza della riga la decide il nome con la riga sotto:
     una targhetta col bordo era più alta del testo e la faceva crescere. */
  {
    const ctx = await browser.newContext({ viewport: { width: 1024, height: 768 } });
    const p = await ctx.newPage();
    await p.addInitScript(prepara, { n: 10, nomi: NOMI });
    await p.goto(BASE + '/cronometro/', { waitUntil: 'networkidle' });
    await p.click('#start');
    let con = 0, peggio = 0;
    for (let k = 0; k < 30; k++) {
      await p.waitForTimeout(150);
      const x = await p.evaluate(() => {
        const righe = [...document.querySelectorAll('#board > tr')];
        const alte = righe.map(tr => Math.round(tr.getBoundingClientRect().height * 10) / 10);
        return { delta: Math.max(...alte) - Math.min(...alte), etq: document.querySelectorAll('#board .etq').length,
                 riga: document.getElementById('race').dataset.righe };
      });
      if (x.etq) con++;
      peggio = Math.max(peggio, x.delta);
    }
    ok(con > 0 && peggio <= 1, `10 guidatori, 1024×768: righe tutte alte uguali con e senza targhetta (scarto ${peggio} px, ${con} campioni con targhette)`);
    await ctx.close();
  }

  console.log('\n== LA STRISCIA NELLE CINQUE LINGUE: UN\'ORA DI GARA, E UN NOME LUNGO CHE VINCE ==');
  {
    const LUNGHI4 = ['Giovanni Battista', 'Maria Antonietta', 'Francesco Saverio', 'Massimiliano B.'];
    /* la striscia: chi è tagliato (testo più largo del suo posto) e chi esce
       dalla sua cella */
    const striscia = () => {
      /* il testo di `el` più largo del riquadro `box` (di solito il suo), al
         centesimo di pixel: il browser mette i puntini anche per una frazione */
      const largo = (el) => { const r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect().width; };
      const tagliato = (el, box = el) => largo(el) > box.getBoundingClientRect().width + 0.01;
      const fuori = [];
      document.querySelectorAll('.striscia .cella').forEach((c) => {
        const r = c.getBoundingClientRect();
        [...c.children].forEach((x) => { const q = x.getBoundingClientRect(); if (q.width && (q.right > r.right + 1 || q.left < r.left - 1)) fuori.push(c.className + ' > ' + (x.id || x.tagName)); });
      });
      const clock = document.getElementById('clock');
      /* le etichette: a video intere, o tolte (0.8.2); e tolta quella del giro
         veloce, il nome accanto almeno di 8 lettere (8ch) o intero: prima cede
         il nome, fino a 8 lettere, poi l'etichetta */
      const etichette = [], ch = (el) => { const m = document.createElement('span'); m.textContent = '00000000'; el.appendChild(m); const w = m.getBoundingClientRect().width; m.remove(); return w; };
      document.querySelectorAll('.striscia .cella').forEach((c) => {
        const e = c.firstElementChild, nota = c.querySelector('small');
        const aVideo = e.getBoundingClientRect().width > 1 && getComputedStyle(e).clip !== 'rect(0px, 0px, 0px, 0px)';
        if (aVideo && tagliato(e)) etichette.push('TAGLIATA «' + e.textContent + '»');
        if (!aVideo && !e.textContent.trim()) etichette.push('SENZA TESTO ' + c.className);
        const wNota = nota.getBoundingClientRect().width;
        if (!aVideo && c.id === 'bestBox' && wNota < Math.min(largo(nota), ch(nota)) - 0.5) etichette.push('giro veloce tolto con il nome a ' + wNota.toFixed(1) + ' px');
      });
      return { etichette, tolte: [...document.querySelectorAll('.striscia .cella > span.muta')].map(e => e.textContent),
        clock: clock.textContent, clockTagliato: tagliato(clock, clock.parentElement), stato: document.getElementById('stateVal').textContent,
        statoTagliato: tagliato(document.getElementById('stateVal')), guida: document.getElementById('targetVal').textContent,
        guidaTagliata: tagliato(document.getElementById('targetVal')), guidaPx: parseFloat(getComputedStyle(document.getElementById('targetVal')).fontSize),
        strPx: parseFloat(getComputedStyle(document.getElementById('stateVal')).fontSize), fuori,
        sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth };
    };
    const casi = [['it', 1180, 820], ['en', 1180, 820], ['es', 1180, 820], ['fr', 1180, 820], ['de', 1180, 820],
                  ['de', 1366, 1024], ['es', 844, 390], ['de', 844, 390], ['fr', 844, 390], ['de', 667, 375], ['de', 820, 1180], ['de', 390, 844]];
    for (const [lang, w, h] of casi) {
      for (const fase of ['ora', 'vince']) {
        const ctx = await browser.newContext({ viewport: { width: w, height: h } });
        const p = await ctx.newPage();
        const nome = `${lang} ${w}×${h}, ${fase === 'ora' ? 'dopo un\'ora' : 'vince un nome lungo'}`;
        p.on('pageerror', e => errors.push(nome + ': ' + e));
        await p.addInitScript(({ lang, nomi, giri }) => {
          if (sessionStorage.getItem('__pulito')) return;
          sessionStorage.setItem('__pulito', '1');
          localStorage.clear(); localStorage.setItem('lang', lang);
          const nn = {}; nomi.forEach((x, i) => { nn[i + 1] = x; });
          localStorage.setItem('cronometro.nomi', JSON.stringify(nn));
          localStorage.setItem('cronometro.cfg', JSON.stringify({ sys: 'sim', mode: 'gp', laps: giri, tts: false, suoni: false,
            slots: [1, 2, 3, 4], opts: { sim: { speed: 12, semaforo: '0', seed: 20260728 } } }));
        }, { lang, nomi: LUNGHI4, giri: fase === 'ora' ? 999 : 3 });
        await p.clock.install();
        await p.goto(BASE + '/cronometro/', { waitUntil: 'networkidle' });
        await p.click('#start');
        await p.clock.runFor(5000);
        /* un'ora e un minuto: la simulazione ha finito i suoi giri, la gara (a
           999 giri) è ancora in corso */
        if (fase === 'ora') { await p.clock.setSystemTime((await p.evaluate(() => Date.now())) + 61 * 60 * 1000); await p.clock.runFor(500); }
        await p.clock.runFor(300);
        const x = await p.evaluate(striscia);
        if (fase === 'ora') {
          ok(/^1:0\d:\d\d\.\d\d$/.test(x.clock) && !x.clockTagliato && !x.statoTagliato,
             `${nome}: tempo e stato interi («${x.stato} ${x.clock}»${x.clockTagliato ? ', TEMPO TAGLIATO' : ''}${x.statoTagliato ? ', STATO TAGLIATO' : ''})`);
          ok(!x.guidaTagliata && x.guidaPx >= 20, `${nome}: la guida intera («${x.guida}», ${x.guidaPx} px)`);
        } else {
          ok(/^🏁 /.test(x.guida) && !x.guidaTagliata && x.guidaPx >= x.strPx * 0.75 - 0.5,
             `${nome}: il vincitore intero nella guida («${x.guida}», ${Math.round(x.guidaPx)} px, le altre celle ${Math.round(x.strPx)})`);
        }
        ok(x.fuori.length === 0 && x.sw <= x.cw, `${nome}: niente esce dalla sua cella, né dalla pagina (${x.fuori.join(', ') || 'nulla'})`);
        ok(x.etichette.length === 0, `${nome}: etichette della striscia intere o tolte (${x.etichette.join(', ') || 'tolte: ' + (x.tolte.join(', ') || 'nessuna')})`);
        await ctx.close();
      }
    }
  }

  console.log('\n== LA STRISCIA, LARGHEZZA PER LARGHEZZA ==');
  /* Dove un'etichetta si toglie dipende dal carattere della macchina: un caso
     scelto a mano passa o no secondo i font installati. Qui le larghezze si
     fanno scorrere, a passi che non sono multipli fra loro. Nella 0.8.2, con
     le misure al pixel (scrollWidth), uscivano «FAST L…» a 615×375 in inglese
     e «STAT… 0:06.…» a 867×375 in tedesco. */
  {
    const giri = [[375, 480, 1000, 7], [700, 700, 1500, 17]];   // altezza, da, a, passo
    for (const lang of ['it', 'en', 'es', 'fr', 'de']) {
      for (const fase of ['prima', 'gara']) {
        const ctx = await browser.newContext({ viewport: { width: 1000, height: 700 } });
        const p = await ctx.newPage();
        p.on('pageerror', e => errors.push(`spazzata ${lang} ${fase}: ${e}`));
        await p.addInitScript(({ lang }) => {
          if (sessionStorage.getItem('__pulito')) return;
          sessionStorage.setItem('__pulito', '1');
          localStorage.clear(); localStorage.setItem('lang', lang);
          localStorage.setItem('cronometro.nomi', JSON.stringify({ 1: 'Giovanni Battista', 2: 'Francesco Saverio', 3: 'Ugo' }));
          localStorage.setItem('cronometro.cfg', JSON.stringify({ sys: 'sim', mode: 'gp', laps: 40, tts: false, suoni: false,
            slots: [1, 2, 3], opts: { sim: { speed: 12, semaforo: '0', seed: 7 } } }));
        }, { lang });
        await p.clock.install();
        await p.goto(BASE + '/cronometro/', { waitUntil: 'networkidle' });
        if (fase === 'gara') { await p.click('#start'); await p.clock.runFor(6000); }
        const male = []; let finestre = 0, tolte = 0;
        for (const [h, da, a, passo] of giri) {
          for (let w = da; w <= a; w += passo) {
            await p.setViewportSize({ width: w, height: h });
            await p.waitForTimeout(30);                         // ResizeObserver e rAF col tempo vero
            await p.clock.runFor(40); await p.clock.runFor(40); // la prima misura ne chiede un'altra
            const x = await p.evaluate(spazzataStriscia);
            finestre++; tolte += x.tolte;
            x.male.forEach(m => male.push(`${w}×${h}: ${m}`));
          }
        }
        ok(male.length === 0, `${lang}, ${fase === 'prima' ? 'prima del via' : 'in gara'}: ${finestre} larghezze, niente coi puntini nella striscia (${male.slice(0, 4).join('; ') || tolte + ' etichette tolte in tutto'})`);
        await ctx.close();
      }
    }
  }

  console.log('\n== «MIGLIORE» NON È «GIRO VELOCE» ==');
  {
    const ctx = await browser.newContext({ viewport: { width: 1180, height: 820 } });
    const p = await ctx.newPage();
    await p.addInitScript(prepara, { n: 2, nomi: NOMI });
    await p.goto(BASE + '/cronometro/', { waitUntil: 'networkidle' });
    for (const lingua of ['it', 'en', 'es', 'fr', 'de']) {
      await p.selectOption('#lang', lingua);
      const x = await p.evaluate(() => ({ col: document.querySelector('th.bst').textContent.trim(), veloce: I18N.t('tbl.fast') }));
      ok(x.col && x.col.toLowerCase() !== x.veloce.toLowerCase(), `${lingua}: la colonna «${x.col}» non si chiama come il giro veloce («${x.veloce}»)`);
    }
    await ctx.close();
  }

  console.log('\n== LA FINESTRA GIRA (iPad), SENZA RICARICARE ==');
  {
    const ctx = await browser.newContext({ viewport: { width: 1180, height: 820 } });
    const p = await ctx.newPage();
    await p.addInitScript(prepara, { n: 4, nomi: NOMI });
    await p.goto(BASE + '/cronometro/', { waitUntil: 'networkidle' });
    await p.click('#start');
    await p.waitForTimeout(1500);
    const prima = await p.evaluate(rileva);
    await p.setViewportSize({ width: 820, height: 1180 });
    await p.waitForTimeout(400);
    const dopo = await p.evaluate(rileva);
    ok(!prima.doppia && dopo.doppia, `in orizzontale una riga per guidatore, in verticale righe doppie (${prima.doppia} → ${dopo.doppia})`);
    ok(dopo.stop.bottom <= dopo.vh && dopo.fondoUltima <= dopo.dockTop + 1 && dopo.sw <= dopo.cw,
       `rimisurato: tutto in uno schermo, «Stop» compreso (ultima ${Math.round(dopo.fondoUltima)}, comandi ${Math.round(dopo.dockTop)})`);
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForTimeout(400);
    const tel = await p.evaluate(rileva);
    ok(tel.stop.bottom <= tel.vh && Math.min(...tel.ultimo) >= 24 && tel.sw <= tel.cw,
       `e su un telefono: «Stop» nella finestra, ultimo giro ${Math.min(...tel.ultimo)} px`);
    await ctx.close();
  }

  /* La gara a manche (0.9.0): la classifica della manche (giri della manche e
     ultimo giro a misura piena, il totale, la stima a fine manche) e l'esito
     fra le manche (il totale col decimale, i giri della manche col posto, la
     proiezione a fine gara), sugli stessi cinque schermi, con le stesse regole:
     «Stop» nella finestra, i minimi, nessuna cella sopra un'altra, niente
     scorrimento di lato. Col tempo finto: le manche durano mezzo minuto. */
  console.log('\n== LA GARA A MANCHE: LA CLASSIFICA DELLA MANCHE E L\'ESITO ==');
  for (const [w, h] of SCHERMI) {
    for (const n of [2, 4, 10, 20]) {
      const nome = `manche, ${w}×${h}, ${n} guidatori`;
      const ctx = await browser.newContext({ viewport: { width: w, height: h } });
      const p = await ctx.newPage();
      p.on('pageerror', e => errors.push(nome + ': ' + e));
      p.on('console', m => { if (m.type() === 'error') errors.push(nome + ': ' + m.text()); });
      await p.addInitScript(prepara, { n, nomi: NOMI, manche: true });
      await p.clock.install();
      await p.goto(BASE + '/cronometro/', { waitUntil: 'networkidle' });
      await p.clock.runFor(300);
      await p.click('#start');
      await p.clock.runFor(31500);                     // la manche 1 scade: l'esito
      await p.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
      await p.clock.runFor(300);
      const e = await p.evaluate(rilevaManche);
      ok(e.vista === 'esito' && e.stop && e.minimi.length === 0 && e.sovrapposte === 0 && e.largo && !e.corti.length,
         `${nome}, esito: «Stop» nella finestra, minimi (totale ≥ 24, nome ≥ 16, piccoli ≥ 14) ${e.minimi.join(', ') || 'rispettati'}${e.stretti.length ? ' (sotto i 24 px solo per la larghezza: ' + e.stretti.join(', ') + ' px)' : ''}, celle che si toccano ${e.sovrapposte}, nomi sotto le quattro lettere ${e.corti.join(', ') || 'nessuno'}, niente scorrimento di lato (${e.vista}, ${e.righe}${e.cede ? ', senza proiezione' : ''})`);
      await p.click('#start');
      await p.clock.runFor(16000);                     // a metà della manche 2
      await p.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
      await p.clock.runFor(300);
      const m = await p.evaluate(rilevaManche);
      ok(m.vista === 'manche' && m.colonne.includes('tot') && m.stop && m.minimi.length === 0 && m.sovrapposte === 0 && m.largo && m.pari,
         `${nome}, manche 2: «Stop» nella finestra, minimi ${m.minimi.join(', ') || 'rispettati'}${m.stretti.length ? ' (sotto i 24 px solo per la larghezza: ' + m.stretti.join(', ') + ' px, la riga riempie la classifica)' : ''}, giri della manche e ultimo giro della stessa misura (${m.pari}), celle che si toccano ${m.sovrapposte}, niente scorrimento di lato (${m.righe}, ${m.colonne.join(' ')}${m.cede ? ', senza stima' : ''})`);
      /* l'esito dopo la manche 2: totali a due cifre, ▲▼, «P10», la proiezione */
      await p.clock.runFor(16000);
      await p.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
      await p.clock.runFor(300);
      const e2 = await p.evaluate(rilevaManche);
      ok(e2.vista === 'esito' && e2.stop && e2.minimi.length === 0 && e2.sovrapposte === 0 && e2.largo && !e2.corti.length,
         `${nome}, esito della manche 2: minimi ${e2.minimi.join(', ') || 'rispettati'}${e2.stretti.length ? ' (sotto i 24 px solo per la larghezza: ' + e2.stretti.join(', ') + ' px)' : ''}, celle che si toccano ${e2.sovrapposte}, nomi sotto le quattro lettere ${e2.corti.join(', ') || 'nessuno'}, niente scorrimento di lato (${e2.righe}, ${e2.colonne.join(' ')}${e2.cede ? ', senza proiezione' : ''})`);
      await ctx.close();
    }
  }

  /* A 320 px nelle altre lingue: le etichette di due parole sopra i numeri
     («RUNDEN LAUF», «AM LAUFENDE») non scendono sotto i 10 px, e in tedesco la
     classifica della manche scendeva a 12 px per far stare la stima. Ora prima
     cedono le proiezioni (`data-cede`), e solo dopo la misura scende, al più
     fino a 20 px. */
  for (const lang of ['en', 'es', 'fr', 'de']) {
    const nome = `manche, 320×568, 4 guidatori, ${lang}`;
    const ctx = await browser.newContext({ viewport: { width: 320, height: 568 } });
    const p = await ctx.newPage();
    p.on('pageerror', e => errors.push(nome + ': ' + e));
    await p.addInitScript(prepara, { n: 4, nomi: NOMI, manche: true, lang });
    await p.clock.install();
    await p.goto(BASE + '/cronometro/', { waitUntil: 'networkidle' });
    await p.clock.runFor(300);
    await p.click('#start');
    for (const [fase, ms] of [['manche 1', 16000], ['esito 1', 15800], ['manche 2', 16000], ['esito 2', 16000]]) {
      if (fase === 'manche 2') await p.click('#start');
      await p.clock.runFor(ms);
      await p.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
      await p.clock.runFor(300);
      const m = await p.evaluate(rilevaManche);
      /* I nomi si guardano all'esito. Dal vivo, a 320 px, sulla riga del nome
         ci sono anche distacco, totale e a volte «box», che in gara non ha un
         posto suo: lì il nome può restare di una o due lettere (in CLAUDE.md,
         «Il tabellone», e la domanda all'utente nella voce della 0.9.0). */
      const nomi = m.vista === 'esito' ? m.corti : [];
      ok(m.stop && m.minimi.length === 0 && m.sovrapposte === 0 && m.largo && !nomi.length,
         `${nome}, ${fase}: minimi ${m.minimi.join(', ') || 'rispettati'}${m.stretti.length ? ' (sotto i 24 px solo per la larghezza: ' + m.stretti.join(', ') + ' px)' : ''}, celle che si toccano ${m.sovrapposte}${m.vista === 'esito' ? ', nomi sotto le quattro lettere ' + (nomi.join(', ') || 'nessuno') : ''}, niente scorrimento di lato (${m.vista}, ${m.colonne.join(' ')}${m.cede ? ', senza proiezione' : ''})`);
    }
    await ctx.close();
  }

  ok(errors.length === 0, 'nessun errore JS' + (errors.length ? ': ' + errors.slice(0, 5).join(' | ') : ''));
  await browser.close();
  console.log(fail ? `\n❌ ${fail} controlli falliti` : '\n✅ TUTTO OK');
  process.exit(fail ? 1 : 0);
})();

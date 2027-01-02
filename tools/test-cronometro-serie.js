/* Test end-to-end della serie a manche con la centralina DS200/DS300 (0.10.0).
 *
 *   cd web && python3 -m http.server 8099 &
 *   NODE_PATH=/opt/node22/lib/node_modules node tools/test-cronometro-serie.js
 *
 * Le regole (rotazione, conto, partenze perse, annulli, settori, ricarica) le
 * prova web/cronometro/serie-ds.test.js da riga di comando; che il motore non se
 * ne accorga lo prova anche tools/test-motore-gp.js. Qui si guarda la pagina, con
 * una porta seriale finta e frame DS300/DS200 costruiti nel formato della cattura
 * vera, OGNI FRAME TRE VOLTE come li manda la centralina:
 *   - dove si accende (DS200, DS300, ponte ESP32 e Bluetooth sì; simulazione e
 *     oXigen no), spenta di serie, i predefiniti, il piano nel foglio;
 *   - tre manche a sei corsie: la classifica della serie fra le manche, la
 *     prossima corsia e il suo colore, la cella guida, i nomi per corsia sul
 *     tabellone, nella striscia e a voce, la riga sopra i guidatori, A7, la pausa,
 *     la ricarica a metà manche, il foglio che non si riscrive sotto le dita, una
 *     correzione, i settori e lo spareggio, il vincitore, il CSV in due lingue, la
 *     rosa che non cambia, Scarta e Aggiungi, cinque lingue;
 *   - spenta = identica: la stessa cattura vera con il modulo bloccato e col
 *     modulo caricato e la casella spenta, e durante la manche 1 il tabellone
 *     identico a quello senza serie;
 *   - quattro persone su sei corsie, Disconnetti e Connetti fra le manche, il
 *     ponte ESP32 con un DS200, la guardia (un modulo che lancia non chiude la
 *     porta e non rompe il tabellone), le misure su cinque schermi con 2, 6 e 8
 *     persone, e ogni script della pagina nella cache del service worker.
 * Nessun hardware.
 */
const { chromium } = require('playwright');
/* Le due viste del cronometro: ogni azione su un controllo apre prima la vista
   (tabellone o sezione delle impostazioni) che lo contiene. Chi LEGGE la pagina
   dice da quale vista: V.tabellone(page), V.impostazioni(page, sezione). */
const V = require('./cronometro-viste');
const fs = require('fs');
const path = require('path');
const BASE = process.env.BASE || 'http://localhost:8099';
let fail = 0;
const ok = (c, m) => { console.log((c ? '  ✅ ' : '  ❌ ') + m); if (!c) fail++; };

const NOMI = { 1: 'Anna', 2: 'Bruno', 3: 'Carla', 4: 'Davide', 5: 'Elena', 6: 'Fabio', 7: 'Gino', 8: 'Ugo' };

/* ---- i frame della centralina (formato della cattura vera) -------------------- */
function bcd(x) { return ((Math.floor(x / 10) % 10) << 4) | (x % 10); }
function costruttore(dev) {
  let cnt = 0x20;
  const fin = (f) => {
    let s = 0; for (let i = 1; i <= 17; i++) s += f[i];
    f[18] = (s + f[19]) & 0xff;
    return f;
  };
  const base = () => [0xE0, (cnt++) & 0xff, 0x15, dev, 0, 0, 0];
  const fn = (code, dt = 0, prog = 0) => fin(base().concat([dt, code, bcd(Math.floor(prog / 100)), bcd(prog % 100), 0, 0, 0, 0, 0, 0, 0, 0, 0, 0xEB]));
  return {
    A1: (kind = 'time', prog = 0) => fn(0xA1, kind === 'laps' ? 0x3C : 0x3A, prog),
    A2: () => fn(0xA2), A3: () => fn(0xA3), A4: () => fn(0xA4), A5: () => fn(0xA5), A6: () => fn(0xA6), A7: () => fn(0xA7),
    lap(lane, laps, ms) {
      const mask = dev === 0x03 ? 0x80 >> (lane - 1) : 1 << (lane - 1);
      const t = ms == null ? [0, 0xAA, 0xAA, 0xAA, 0xAA]
        : [0, bcd(Math.floor(ms / 60000)), bcd(Math.floor(ms / 1000) % 60), bcd(Math.floor((ms % 1000) / 10)), bcd((ms % 10) * 10)];
      return fin(base().concat([0x1B, 0, 0, mask, bcd(Math.floor(laps / 100)), bcd(laps % 100)], t, [0, 0, 0xEB]));
    },
    /* i passaggi: ogni corsia arriva ai suoi giri, a turno; il tempo di ogni
       giro è 7 s + 10 ms per corsia (la corsia 1 la più veloce) */
    giri(fino, da = 1) {
      const out = [], max = Math.max(...fino);
      for (let l = da; l <= max; l++) fino.forEach((g, i) => { if (l <= g) out.push(this.lap(i + 1, l, l === 1 ? null : 7000 + (i + 1) * 10)); });
      return out;
    }
  };
}

/* ---- i finti della pagina (addInitScript: `o` arriva come argomento) ----------- */
function finti(o) {
  window.__detto = []; window.__csv = null; window.__osc = [];
  class Param { constructor(v) { this.value = v; } setValueAtTime(v) { this.value = v; return this; }
    linearRampToValueAtTime() { return this; } exponentialRampToValueAtTime() { return this; } }
  class Nodo { connect() {} disconnect() {} }
  window.AudioContext = class {
    constructor() { this.state = 'running'; this.sampleRate = 44100; this.destination = new Nodo(); }
    get currentTime() { return performance.now() / 1000; }
    resume() { return Promise.resolve(); }
    createGain() { const n = new Nodo(); n.gain = new Param(1); return n; }
    createOscillator() { const n = new Nodo(); n.frequency = new Param(440); n.start = () => window.__osc.push(n.frequency.value); n.stop = () => {}; return n; }
    createBuffer() { return {}; }
    createBufferSource() { const n = new Nodo(); n.start = () => {}; return n; }
  };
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
  /* la porta seriale: uno stream nuovo a ogni apertura (Disconnetti e Connetti) */
  let ctrl = null;
  const port = {
    opened: null, _rs: null,
    async open(x) { port.opened = x; port._rs = new ReadableStream({ start(c) { ctrl = c; } }); },
    async close() {}, async setSignals() {},
    get readable() { return port._rs; }
  };
  /* una porta chiusa dalla pagina (un guasto che risale fino al ciclo di
     lettura) non fa cadere il test: lo dice `__chiusa` */
  window.__feed = (lista) => {
    for (const f of lista) for (let k = 0; k < 3; k++) {
      if (ctrl) try { ctrl.enqueue(new Uint8Array(f)); } catch (e) { window.__chiusa = true; }
    }
  };
  Object.defineProperty(navigator, 'serial', { configurable: true, value: { requestPort: async () => port, getPorts: async () => [port], addEventListener() {} } });
  Object.defineProperty(navigator, 'bluetooth', { configurable: true, value: { requestDevice: async () => { throw new Error('no'); }, getAvailability: async () => true } });
  /* il WebSocket del ponte ESP32 */
  class FakeWS {
    constructor(url) { this.url = url; this.readyState = 0; window.__ws = this; setTimeout(() => { this.readyState = 1; if (this.onopen) this.onopen({}); }, 5); }
    close() { this.readyState = 3; if (this.onclose) this.onclose({}); }
  }
  window.WebSocket = FakeWS;
  const hex = (f) => f.map((b) => b.toString(16).padStart(2, '0').toUpperCase()).join(' ');
  window.__ponte = (lista) => { for (const f of lista) for (let k = 0; k < 3; k++) if (window.__ws && window.__ws.onmessage) window.__ws.onmessage({ data: JSON.stringify({ ts: 0, raw: hex(f) }) }); };
  const crea = URL.createObjectURL.bind(URL);
  URL.createObjectURL = (b) => { if (b && b.type === 'text/csv') b.text().then((t) => { window.__csv = t; }); return crea(b); };
  if (!sessionStorage.getItem('__pulito')) {
    localStorage.clear();
    localStorage.setItem('lang', o.lang || 'it');
    localStorage.setItem('cronometro.cfg', o.cfgGrezza || JSON.stringify(o.cfg));
    localStorage.setItem('cronometro.nomi', JSON.stringify(o.nomi || {}));
    if (o.serieSalvata) localStorage.setItem('cronometro.serieDs', o.serieSalvata);
    sessionStorage.setItem('__pulito', '1');
  }
  /* un modulo che si rompe appena caricato: il costruttore o `norma` che lanciano */
  if (o.rompi) {
    let s;
    Object.defineProperty(window, 'SERIEDS', { configurable: true, get() { return s; }, set(v) {
      if (o.rompi === 'Serie') v.Serie = function () { throw new Error('costruttore rotto'); };
      else v.norma = function () { throw new Error('norma rotta'); };
      s = v;
    } });
  }
}

/* La schermata del riquadro della serie, con un po' di margine (la legenda sta
   sopra il bordo). Solo con SHOTS. */
async function fotoRiquadro(page, nome) {
  await page.locator('#serieBox').scrollIntoViewIfNeeded();
  const r = await page.locator('#serieBox').boundingBox();
  await page.screenshot({ path: path.join(process.env.SHOTS, nome), clip: { x: Math.max(0, r.x - 12), y: Math.max(0, r.y - 16), width: r.width + 24, height: r.height + 28 } });
}

const errori = [];
async function pagina(ctx, o, viewport) {
  const page = await ctx.newPage();
  if (viewport) await page.setViewportSize(viewport);
  page.on('pageerror', (e) => errori.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errori.push(m.text()); });
  page.on('dialog', (d) => d.accept());
  await page.addInitScript(finti, o);
  if (o.blocca) await page.route('**/serie-ds.js*', (r) => r.abort());
  await page.goto(BASE + '/cronometro/', { waitUntil: 'networkidle' });
  return page;
}
const cfgDi = (o) => Object.assign({ sys: 'ds300', mode: 'gp', slots: [1, 2, 3, 4, 5, 6], tts: true, suoni: true,
  serieDs: { on: false, corsie: null, manche: null } }, o);
const attendi = (page, ms = 220) => page.waitForTimeout(ms);
async function dai(page, lista) { await page.evaluate((l) => window.__feed(l), lista); await attendi(page); }
/* La classifica si legge dal tabellone a video: `innerText` di una vista
   nascosta è il testo grezzo (dopo un'azione sulle impostazioni la pagina
   resta lì, e le celle si leggevano senza il foglio di stile). */
const board = async (page) => {
  await V.tabellone(page);
  return page.evaluate(() => [...document.querySelectorAll('#board tr')].map((tr) => ({
    c: tr.getAttribute('data-c'),
    celle: [...tr.children].map((td) => td.innerText.replace(/\s+/g, ' ').trim()),
    nome: (tr.querySelector('.nome') || {}).textContent
  })));
};
const testo = (page, sel) => page.evaluate((s) => { const e = document.querySelector(s); return e ? e.textContent.replace(/\s+/g, ' ').trim() : null; }, sel);
/* si vede? Prima si apre la vista che lo contiene (il tabellone, o la sua
   sezione delle impostazioni), come fa chi usa la pagina. */
const visibile = async (page, sel) => {
  await V.mostra(page, sel);
  return page.evaluate((s) => { const e = document.querySelector(s); return !!e && !e.hidden && e.offsetParent !== null; }, sel);
};

/* Le misure del tabellone (come in test-cronometro-tabellone.js): niente
   scorrimento di lato, numeri della serie ≥ 24 px (≥ 20 se la riga riempie già
   la classifica), nome ≥ 16, celle che non si toccano, barra dei comandi nella
   finestra, il foglio che scorre da solo. */
async function misure(page, etichetta) {
  /* le misure sono del tabellone; il foglio della serie sta nella sezione «Gara»
     delle impostazioni e si guarda lì (in una vista nascosta le sue larghezze
     sarebbero zero, e il controllo passerebbe a vuoto); lo scorrimento di lato
     si misura in ogni vista */
  await V.impostazioni(page, 'gara');
  const foglio = await page.evaluate(() => {
    const f = document.querySelector('.foglioWrap'), doc = document.documentElement;
    return { visibile: !!f && f.getClientRects().length > 0, largo: f ? f.scrollWidth : 0, finestra: f ? f.clientWidth : 0, doc: doc.clientWidth };
  });
  const largoMax = await V.largo(page);
  await V.tabellone(page);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await page.waitForTimeout(250);
  const m = await page.evaluate(() => {
    const doc = document.documentElement, wrap = document.getElementById('tbwrap');
    const righe = [...document.querySelectorAll('#board tr')];
    const px = (el) => el ? parseFloat(getComputedStyle(el).fontSize) : null;
    const tocca = righe.some((tr) => {
      const r = [...tr.children].filter((td) => getComputedStyle(td).display !== 'none').map((td) => td.getBoundingClientRect());
      for (let i = 0; i < r.length; i++) for (let j = i + 1; j < r.length; j++) {
        const a = r[i], b = r[j];
        if (a.width && b.width && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) return true;
      }
      return false;
    });
    const tr = righe[0];
    const tot = tr && tr.querySelector('td.tot'), prox = tr && (tr.querySelector('td.prox') || tr.querySelector('td.sett'));
    const dock = document.getElementById('dock').getBoundingClientRect();
    return {
      doc: doc.scrollWidth, cli: doc.clientWidth, vista: document.getElementById('race').getAttribute('data-vista'),
      righe: righe.length, tot: px(tot), prox: px(prox), nome: Math.min(...righe.map((r) => px(r.querySelector('.nome')))),
      piena: wrap.scrollWidth >= wrap.clientWidth - 2, tocca,
      dock: dock.bottom <= window.innerHeight + 1 && dock.top >= 0
    };
  });
  m.foglio = foglio.visibile && (foglio.largo > foglio.finestra + 1 || foglio.largo <= foglio.doc);
  ok(m.doc <= m.cli && largoMax.doc <= largoMax.cli, etichetta + ': la pagina non scorre di lato, in nessuna vista (' + m.doc + ' su ' + m.cli +
     '; la più larga, ' + largoMax.dove + ': ' + largoMax.doc + ')');
  const minimo = m.piena ? 20 : 24;
  ok(m.tot >= minimo && m.prox >= minimo, etichetta + ': totale e ' + (m.vista === 'serieFine' ? 'settore' : 'prossima corsia') +
     ' a ' + m.tot + ' e ' + m.prox + ' px (≥ ' + minimo + ')');
  ok(m.nome >= 16, etichetta + ': nomi ≥ 16 px (' + m.nome + ')');
  ok(!m.tocca, etichetta + ': nessuna cella ne tocca un\'altra');
  ok(m.dock, etichetta + ': la barra dei comandi nella finestra');
  ok(m.foglio, etichetta + ': il foglio della serie scorre da solo');
  return m;
}

(async () => {
  const browser = await chromium.launch();
  V.segui(browser);
  const ctx = await browser.newContext({ deviceScaleFactor: process.env.SHOTS ? 2 : 1 });

  /* ======================================================================== */
  console.log('\n== DOVE SI ACCENDE, E IL PIANO ==');
  const p = await pagina(ctx, { cfg: cfgDi({}), nomi: NOMI }, { width: 1280, height: 900 });
  ok(await visibile(p, '#serieBox'), 'col DS300 il riquadro della serie c\'è');
  ok(!(await p.isChecked('#serieOn')), 'spenta di serie');
  ok((await p.getAttribute('#serieCorsie', 'placeholder')) === '6' && (await p.getAttribute('#serieManche', 'placeholder')) === '6',
     'DS300 con sei guidatori: 6 corsie e 6 manche, di serie');
  let foglio = await p.evaluate(() => [...document.querySelectorAll('#serieFoglio tbody tr')].map((tr) => [...tr.children].map((td) => td.textContent.trim())));
  ok(foglio.length === 6 && foglio[0][1] === 'Anna' && foglio[0].slice(3, 9).join() === 'C1,C3,C5,C6,C4,C2',
     'il piano: Anna corre in C1, C3, C5, C6, C4, C2 (' + (foglio[0] || []).slice(3, 9).join() + ')');
  ok(foglio[3].slice(3, 9).join() === 'C4,C2,C1,C3,C5,C6', 'e Davide, che parte in 4: C4, C2, C1, C3, C5, C6');
  ok(/1 → 3 → 5 → 6 → 4 → 2/.test(await testo(p, '#serieSum')), 'la regola scritta, con la rotazione a sei corsie');
  for (const [sys, si] of [['ds200', true], ['esp32', true], ['ble', true], ['sim', false], ['oxigen', false], ['ds300', true]]) {
    await p.selectOption('#sys', sys);
    await attendi(p, 120);
    ok((await visibile(p, '#serieBox')) === si, sys + ': il riquadro ' + (si ? 'c\'è' : 'non c\'è'));
    if (sys === 'ds200') {
      ok((await p.getAttribute('#serieCorsie', 'placeholder')) === '2' && (await p.getAttribute('#serieManche', 'placeholder')) === '2',
         'DS200: 2 corsie e 2 manche, di serie');
    }
  }

  /* ======================================================================== */
  console.log('\n== TRE MANCHE A SEI CORSIE ==');
  await p.check('#serieOn');
  await p.fill('#serieManche', '3');
  await p.locator('#serieManche').dispatchEvent('change');
  ok(JSON.parse(await p.evaluate(() => localStorage.getItem('cronometro.cfg'))).serieDs.manche === 3, 'accesa, 3 manche: salvato');
  await p.locator('#connect').click();
  await attendi(p);
  const B = costruttore(0x03);
  await dai(p, [B.A1('time'), B.A2()]);
  ok(/Manche 1: C1 Anna · C2 Bruno · C3 Carla · C4 Davide · C5 Elena · C6 Fabio/.test(await testo(p, '#mancheNote')),
     'durante le luci, sotto la classifica, le corsie di tutti: ' + await testo(p, '#mancheNote'));
  ok(/Manche 1 di\s3/.test(await testo(p, '#semLbl')), 'sulla banda del semaforo «Manche 1 di 3»: ' + await testo(p, '#semLbl'));
  await dai(p, [B.A3()].concat(B.giri([10, 11, 12, 13, 14, 15])));
  ok(/Manche 1 di\s3/.test(await testo(p, '#toGo')), 'la cella guida del DS, con «Manche 1 di 3» accanto: ' + await testo(p, '#guida'));
  ok(await visibile(p, '#serieRosa'), 'sopra i guidatori: qui ci sono i posti di partenza');
  await p.evaluate(() => { window.__detto = []; });
  await dai(p, [B.A4()]);
  await attendi(p, 1100);                 // la voce aspetta la fine della bandiera
  const detto1 = await p.evaluate(() => window.__detto);
  ok(detto1.length === 2 && detto1[0] === 'Gara finita' && /^Fine manche 1 di 3: in testa alla serie Fabio$/.test(detto1[1]),
     'a voce, una volta sola coi frame tripli: prima la centralina, poi la serie: ' + JSON.stringify(detto1));
  let b = await board(p);
  ok(await p.getAttribute('#race', 'data-vista') === 'serieDs', 'fra le manche la classifica della serie');
  ok(b.map((r) => r.nome).join() === 'Fabio,Elena,Davide,Carla,Bruno,Anna', 'in ordine di totale: ' + b.map((r) => r.nome).join());
  const prox = Object.fromEntries(b.map((r) => [r.nome, r.celle[r.celle.length - 1]]));
  ok(JSON.stringify(prox) === JSON.stringify({ Fabio: '4', Elena: '6', Davide: '2', Carla: '5', Bruno: '1', Anna: '3' }),
     'la prossima corsia: Anna 3, Bruno 1, Carla 5, Davide 2, Elena 6, Fabio 4 (' + JSON.stringify(prox) + ')');
  ok(b.every((r) => r.c === prox[r.nome]), 'e la striscia a sinistra ha il colore della corsia dopo');
  ok(/Manche 2 di\s3/.test(await testo(p, '#targetVal')) && /prossima/i.test(await testo(p, '#targetLbl')),
     'la cella guida: «PROSSIMA · Manche 2 di 3»');
  ok(/Ognuno nella sua prossima corsia/.test(await testo(p, '#mancheNote')), 'sotto: ognuno nella sua prossima corsia');
  ok(b[0].celle[2] === '15' && /^15 C6/.test(b[0].celle[3]), 'Fabio: totale 15, nella manche 1 15 giri in C6 (' + b[0].celle.join(' | ') + ')');

  console.log('\n-- manche 2: i nomi per corsia --');
  await dai(p, [B.A1('time'), B.A2()]);
  ok(/Manche 2: C1 Bruno · C2 Davide · C3 Anna · C4 Fabio · C5 Carla · C6 Elena/.test(await testo(p, '#mancheNote')),
     'luci della manche 2: ' + await testo(p, '#mancheNote'));
  ok(await p.getAttribute('#race', 'data-vista') === 'giri', 'durante la manche il tabellone è quello del motore');
  await p.evaluate(() => { window.__detto = []; });
  await dai(p, [B.A3()].concat(B.giri([5, 5, 5, 5, 5, 5])));
  b = await board(p);
  const perCorsia = Object.fromEntries(b.map((r) => [r.celle[1].match(/Corsia (\d)/) ? r.celle[1].match(/Corsia (\d)/)[1] : '?', r.nome]));
  ok(perCorsia['3'] === 'Anna' && perCorsia['1'] === 'Bruno' && perCorsia['5'] === 'Carla',
     'sul tabellone la corsia 3 è Anna, la 1 Bruno, la 5 Carla, con «Corsia N» sotto il nome (' + JSON.stringify(perCorsia) + ')');
  ok(await testo(p, '#bestWho') === 'Bruno', 'nella striscia il giro veloce (corsia 1) è di Bruno: ' + await testo(p, '#bestWho'));
  const detti2 = await p.evaluate(() => window.__detto.join(' | '));
  ok(/Anna, giro 2/.test(detti2) && !/Carla, giro 2, 7 secondi e 03/.test(detti2), 'a voce il giro della corsia 3 è di Anna');
  /* la pausa (start & stop) sta dentro la manche */
  await dai(p, [B.A5(), B.A6(), B.A2(), B.A3()]);
  ok(/Manche 2 di 3 in corso/.test(await testo(p, '#serieStato')), 'pausa e ripresa: sempre la manche 2 (' + await testo(p, '#serieStato') + ')');

  console.log('\n-- il foglio sotto le dita, una correzione, la ricarica --');
  const annaM1 = '#serieFoglio input.sgiri[data-id="1"][data-k="1"]';
  await p.locator(annaM1).click();
  await p.keyboard.press('End');
  await p.keyboard.type('1');
  await dai(p, B.giri([8, 8, 8, 8, 8, 8], 6));
  ok(await p.evaluate((s) => document.activeElement === document.querySelector(s), annaM1) &&
     (await p.inputValue(annaM1)) === '101', 'i giri della manche 2 che arrivano lasciano fuoco e testo nel campo della manche 1');
  await p.fill(annaM1, '10');
  await p.locator('#serieManche').focus();
  await p.fill('#serieFoglio input.sgiri[data-id="2"][data-k="1"]', '9');
  await p.locator('#serieFoglio input.sgiri[data-id="2"][data-k="1"]').dispatchEvent('change');
  await attendi(p);
  ok(/✎/.test(await testo(p, '#serieFoglio tbody tr:nth-child(2)')), 'Bruno, manche 1 corretta a mano: ✎');
  ok(!/✎/.test(await testo(p, '#serieFoglio tbody tr:nth-child(1)')), 'Anna no: il suo campo non è cambiato');
  await p.fill('#serieFoglio input.sgiri[data-id="3"][data-k="1"]', 'x9');
  await p.locator('#serieFoglio input.sgiri[data-id="3"][data-k="1"]').dispatchEvent('change');
  ok((await p.inputValue('#serieFoglio input.sgiri[data-id="3"][data-k="1"]')) === '12', 'un valore che non va: torna quello di prima');
  /* ricarica a metà della manche 2 */
  await p.reload({ waitUntil: 'networkidle' });
  ok(/Manche 2 di 3 in corso/.test(await testo(p, '#serieStato')), 'dopo la ricarica la serie è ancora alla manche 2');
  await p.locator('#connect').click();
  await attendi(p);
  await dai(p, B.giri([20, 21, 22, 23, 24, 25], 9).concat([B.A4()]));
  b = await board(p);
  const tot2 = Object.fromEntries(b.map((r) => [r.nome, r.celle[2]]));
  ok(JSON.stringify(tot2) === JSON.stringify({ Elena: '39', Fabio: '38', Carla: '36', Davide: '34', Anna: '32', Bruno: '29' }),
     'dopo la manche 2 i totali sono le somme (Bruno con la sua correzione): ' + JSON.stringify(tot2));
  ok(b.find((r) => r.nome === 'Carla').celle[1].includes('▲1') && b.find((r) => r.nome === 'Fabio').celle[1].includes('▼1') &&
     !/[▲▼]/.test(b.find((r) => r.nome === 'Anna').celle[1]), 'le frecce delle posizioni accanto al nome (Carla ▲1, Fabio ▼1, Anna ferma)');

  console.log('\n-- manche 3: A7 la fa rifare --');
  await dai(p, [B.A1('time'), B.A2(), B.A3()].concat(B.giri([2, 2, 2, 2, 2, 2]), [B.A7()]));
  ok(/annullata/i.test(await testo(p, '#raceNote')), 'A7: «Manche 3 annullata: si rifà con le stesse corsie»: ' + await testo(p, '#raceNote'));
  await dai(p, [B.A1('time'), B.A2()]);
  ok(/Manche 3: C1 Davide · C2 Fabio · C3 Bruno · C4 Elena · C5 Anna · C6 Carla/.test(await testo(p, '#mancheNote')),
     'la manche 3 rifatta con le stesse corsie: ' + await testo(p, '#mancheNote'));
  /* Carla in corsia 6, Elena in 4: a pari giri (47) */
  await p.evaluate(() => { window.__detto = []; });
  await dai(p, [B.A3()].concat(B.giri([5, 6, 7, 8, 9, 11]), [B.A4()]));
  await attendi(p, 1100);
  const detto3 = await p.evaluate(() => window.__detto.slice(-1)[0]);
  ok(/^Serie finita: a pari giri Carla, Elena, decidono i settori$/.test(detto3), 'a voce: «' + detto3 + '»');

  console.log('\n== FINE SERIE: SETTORI, VINCITORE, CSV ==');
  ok(await p.getAttribute('#race', 'data-vista') === 'serieFine', 'a serie finita la classifica finale');
  ok(await testo(p, '#targetVal') === '🏁', 'a pari totale nessun vincitore: «🏁»');
  ok(/scrivi i settori/i.test(await testo(p, '#mancheNote')), 'sotto: scrivi i settori');
  await p.fill('#serieFoglio input.ssett[data-id="5"]', '55');
  await p.locator('#serieFoglio input.ssett[data-id="5"]').dispatchEvent('change');
  await p.fill('#serieFoglio input.ssett[data-id="3"]', '30');
  await p.locator('#serieFoglio input.ssett[data-id="3"]').dispatchEvent('change');
  await p.fill('#serieFoglio input.ssett[data-id="1"]', '120');
  await p.locator('#serieFoglio input.ssett[data-id="1"]').dispatchEvent('change');
  ok((await p.inputValue('#serieFoglio input.ssett[data-id="1"]')) === '', 'un settore oltre 99 si rifiuta');
  await attendi(p);
  b = await board(p);
  ok(b.map((r) => r.nome).join() === 'Elena,Carla,Fabio,Anna,Davide,Bruno', 'l\'ordine finale, deciso dal settore a pari giri: ' + b.map((r) => r.nome).join());
  ok(b[0].celle[2] === '47,55' && b[1].celle[2] === '47,30', 'il totale coi centesimi del settore: ' + b[0].celle[2] + ', ' + b[1].celle[2]);
  ok(b[0].celle[4] === '55', 'e la colonna del settore');
  ok(/🏁 Elena/.test(await testo(p, '#targetVal')) && /vince/i.test(await testo(p, '#targetLbl')), 'VINCE · 🏁 Elena');
  await p.locator('#csv').click();
  await p.waitForFunction(() => window.__csv);
  let csv = (await p.evaluate(() => window.__csv)).split('\n');
  ok(csv[0] === 'pos;guidatore;partenza;totale;manche_1;corsia_1;manche_2;corsia_2;manche_3;corsia_3;settore;giri;note', 'CSV: l\'intestazione');
  ok(csv[1] === '1;Elena;5;47,55;14;5;25;6;8;4;55;47;', 'CSV: Elena prima, «47,55» con la virgola: ' + csv[1]);
  ok(csv[6] === '6;Bruno;2;36,00;9;2;20;1;7;3;;36;M1 corretta a mano', 'CSV: la correzione nelle note, non nei numeri: ' + csv[6]);
  await p.selectOption('#lang', 'en');
  await attendi(p);
  await p.evaluate(() => { window.__csv = null; });
  await p.locator('#csv').click();
  await p.waitForFunction(() => window.__csv);
  csv = (await p.evaluate(() => window.__csv)).split('\n');
  ok(csv[1] === '1;Elena;5;47.55;14;5;25;6;8;4;55;47;', 'in inglese col punto: ' + csv[1]);
  for (const l of ['es', 'fr', 'de', 'it']) {
    await p.selectOption('#lang', l);
    await attendi(p, 150);
    const t = await p.evaluate(() => document.body.innerText);
    ok(!/\b(serie|hdr|tbl|note|info|csv|log|tts)\.[a-zA-Z]/.test(t), l + ': nessuna chiave grezza, tabellone e riquadro tradotti');
  }
  ok(JSON.stringify(JSON.parse(await p.evaluate(() => localStorage.getItem('cronometro.nomi')))) === JSON.stringify(NOMI) &&
     JSON.stringify(JSON.parse(await p.evaluate(() => localStorage.getItem('cronometro.cfg'))).slots) === '[1,2,3,4,5,6]' &&
     (await p.evaluate(() => [...document.querySelectorAll('.slotrow input')].map((i) => i.value).join())) === 'Anna,Bruno,Carla,Davide,Elena,Fabio',
     'la rosa non è cambiata: nomi, posti, i guidatori nel riquadro');

  console.log('\n== MISURE (sei persone) ==');
  for (const vp of [[320, 640], [360, 740], [768, 1024], [1024, 768], [1366, 768]]) {
    await p.setViewportSize({ width: vp[0], height: vp[1] });
    await misure(p, vp.join('×') + ' a fine serie');
  }
  if (process.env.SHOTS) {
    await p.setViewportSize({ width: 360, height: 740 });
    await attendi(p, 300);
    await p.evaluate(() => { document.getElementById('raceNote').hidden = true; });
    await p.screenshot({ path: path.join(process.env.SHOTS, 'telefono-360-fine-serie.png') });
  }

  console.log('\n-- Scarta e Aggiungi --');
  await p.setViewportSize({ width: 1280, height: 900 });
  await p.locator('#serieScarta').click();
  await attendi(p);
  ok(await p.getAttribute('#race', 'data-vista') === 'serieDs' && /Manche 3 di\s3/.test(await testo(p, '#targetVal')),
     'Scarta: si torna fra la manche 2 e la 3');
  for (const vp of [[320, 640], [768, 1024], [1366, 768]]) {
    await p.setViewportSize({ width: vp[0], height: vp[1] });
    await misure(p, vp.join('×') + ' fra le manche');
  }
  await p.setViewportSize({ width: 1280, height: 900 });
  await p.locator('#serieAggiungi').click();
  await attendi(p);
  ok(await p.getAttribute('#race', 'data-vista') === 'serieFine', 'Aggiungi: la manche 3 a mano, e la serie è finita');
  ok(/~/.test(await testo(p, '#serieFoglio')) && /da controllare/.test(await testo(p, '#mancheNote')),
     'la manche aggiunta è da controllare («~», con la ragione sotto la classifica)');
  await p.close();

  /* ======================================================================== */
  console.log('\n== SPENTA = IDENTICA (la cattura vera) ==');
  const CATTURA = `
E0 20 15 02 00 00 00 3C A1 00 25 00 00 00 00 00 00 00 39 00 EB
E0 21 15 02 00 00 00 00 A2 00 00 00 00 00 00 00 00 00 DA 00 EB
E0 22 15 02 00 00 00 00 A3 00 00 00 00 00 00 00 00 00 DC 00 EB
E0 23 15 02 00 00 00 1B A9 00 01 00 01 00 AA AA AA AA A8 00 EB
E0 24 15 02 00 00 00 1B 00 00 02 00 01 00 AA AA AA AA 01 00 EB
E0 25 15 02 00 00 00 1B A9 A8 01 00 02 00 00 05 03 94 47 00 EB
E0 26 15 02 00 00 00 1B 00 A8 02 00 02 00 00 05 05 80 8E 00 EB
E0 27 15 02 00 00 00 00 A5 00 00 00 00 00 00 00 00 00 E3 00 EB
E0 28 15 02 00 00 00 00 A6 00 00 00 00 00 00 00 00 00 E5 00 EB
E0 29 15 02 00 00 00 00 A2 00 00 00 00 00 00 00 00 00 E2 00 EB
E0 2A 15 02 00 00 00 00 A3 00 00 00 00 00 00 00 00 00 E4 00 EB
E0 2B 15 02 00 00 00 1B A9 00 01 00 03 00 00 22 19 71 B6 00 EB
E0 2C 15 02 00 00 00 1B 00 00 02 00 03 00 00 22 31 08 BE 00 EB
E0 2D 15 02 00 00 00 00 A4 00 00 00 00 00 00 00 00 00 E8 00 EB
`;
  const vera = CATTURA.trim().split('\n').map((r) => r.trim().split(' ').map((h) => parseInt(h, 16)));
  const cfgVera = cfgDi({ sys: 'ds200', slots: [1, 2] });
  /* in un contesto senza service worker: la sua cache servirebbe il modulo bloccato */
  const ctxNoSw = await browser.newContext({ deviceScaleFactor: 1, serviceWorkers: 'block' });
  const senza = await pagina(ctxNoSw, { cfg: cfgVera, nomi: { 1: 'Anna', 2: 'Bruno' }, blocca: true }, { width: 1280, height: 900 });
  const spenta = await pagina(ctxNoSw, { cfg: cfgVera, nomi: { 1: 'Anna', 2: 'Bruno' } }, { width: 1280, height: 900 });
  ok(!(await senza.evaluate(() => !!window.SERIEDS)) && await spenta.evaluate(() => !!window.SERIEDS), 'una pagina senza il modulo, una col modulo e la casella spenta');
  ok(!(await visibile(senza, '#serieBox')), 'senza il modulo il riquadro non c\'è');
  for (const pg of [senza, spenta]) { await pg.locator('#connect').click(); await attendi(pg); }
  const foto = (pg) => pg.evaluate(() => {
    const t = (s) => { const e = document.querySelector(s); return e ? e.innerText.replace(/\s+/g, ' ').trim() : null; };
    const r = document.getElementById('race');
    return JSON.stringify({ board: t('#board'), head: t('#boardHead'), guida: t('#guida'), stato: t('#stateVal'), best: t('#bestBox'),
      banda: t('#semLbl'), note: t('#mancheNote'), toast: document.getElementById('raceNote').textContent,
      vista: r.getAttribute('data-vista'), righe: r.getAttribute('data-righe'), fs: r.style.getPropertyValue('--fs'), detto: window.__detto });
  });
  let uguali = true;
  for (let i = 0; i < vera.length; i++) {
    for (const pg of [senza, spenta]) await pg.evaluate((f) => window.__feed([f]), vera[i]);
    await attendi(senza, 200);
    const a = await foto(senza), z = await foto(spenta);
    if (a !== z) { uguali = false; console.log('     diverso al frame ' + i + ':\n       ' + a.slice(0, 300) + '\n       ' + z.slice(0, 300)); break; }
  }
  ok(uguali, 'dopo ogni frame della cattura: stesso tabellone, striscia, banda, note e voce');
  const csvDi = async (pg) => { await pg.evaluate(() => { window.__csv = null; }); await pg.locator('#csv').click(); await pg.waitForFunction(() => window.__csv); return pg.evaluate(() => window.__csv); };
  ok((await csvDi(senza)) === (await csvDi(spenta)), 'e lo stesso CSV');
  ok(await spenta.evaluate(() => localStorage.getItem('cronometro.serieDs') === null), 'e nessuna serie salvata');
  await senza.close(); await spenta.close();

  console.log('\n== DURANTE LA MANCHE 1 IL TABELLONE È QUELLO DI SEMPRE ==');
  const con = await pagina(ctx, { cfg: cfgDi({ serieDs: { on: true, corsie: null, manche: 3 } }), nomi: NOMI }, { width: 1280, height: 900 });
  const off = await pagina(ctx, { cfg: cfgDi({}), nomi: NOMI }, { width: 1280, height: 900 });
  for (const pg of [con, off]) { await pg.locator('#connect').click(); await attendi(pg); }
  const C = costruttore(0x03);
  for (const pg of [con, off]) await dai(pg, [C.A1('time'), C.A2(), C.A3()].concat(C.giri([4, 5, 6, 4, 5, 6])));
  const tab = (pg) => pg.evaluate(() => {
    const r = document.getElementById('race');
    return JSON.stringify({ board: document.getElementById('board').innerText, vista: r.getAttribute('data-vista'),
      righe: r.getAttribute('data-righe'), fs: r.style.getPropertyValue('--fs'), cede: r.getAttribute('data-cede'), acapo: r.getAttribute('data-acapo') });
  });
  ok((await tab(con)) === (await tab(off)), 'stesso testo delle righe, stessa vista, stesse misure');
  ok(/Manche 1 di\s3/.test(await testo(con, '#toGo')) && !/Manche/.test(await testo(off, '#toGo')), 'cambia solo la cella guida: «Manche 1 di 3» accanto');
  if (process.env.SHOTS) {
    await con.setViewportSize({ width: 1366, height: 768 });
    await attendi(con, 1600);           // finiti il verde del via e il lampo dei passaggi
    await con.evaluate(() => { document.getElementById('raceNote').hidden = true; });
    await con.screenshot({ path: path.join(process.env.SHOTS, 'manche-in-corso.png') });
  }
  await con.close(); await off.close();

  /* ======================================================================== */
  console.log('\n== QUATTRO PERSONE SU SEI CORSIE, E DISCONNETTI FRA LE MANCHE ==');
  const q = await pagina(ctx, { cfg: cfgDi({ slots: [1, 2, 3, 4], serieDs: { on: true, corsie: 6, manche: 3 } }), nomi: NOMI }, { width: 1280, height: 900 });
  await q.locator('#connect').click();
  await attendi(q);
  const Q = costruttore(0x03);
  await dai(q, [Q.A1('time'), Q.A2(), Q.A3()].concat(Q.giri([6, 7, 8, 9, 0, 0]), [Q.A4()]));
  await dai(q, [Q.A1('time'), Q.A2()]);
  ok(/Manche 2: C1 Bruno · C2 Davide · C3 Anna · C5 Carla$/.test(await testo(q, '#mancheNote')),
     'luci della manche 2: la riga completa, anche la corsia 5 che il motore non ha: ' + await testo(q, '#mancheNote'));
  ok(!(await board(q)).some((r) => r.nome === 'Carla'), 'il tabellone ancora non ha la corsia 5');
  await dai(q, [Q.A3(), Q.lap(5, 1, null)]);
  ok((await board(q)).some((r) => r.nome === 'Carla' && /Corsia 5/.test(r.celle[1])), 'al primo passaggio in corsia 5 il tabellone dice Carla');
  await dai(q, Q.giri([5, 5, 5, 5, 5, 0], 1).concat([Q.A4()]));
  await q.locator('#connect').click();          // Disconnetti
  await attendi(q);
  await q.locator('#connect').click();          // Connetti
  await attendi(q);
  /* intanto la centralina ha fatto partire la manche dopo: solo giri da 1 */
  await dai(q, [Q.lap(1, 1, null), Q.lap(2, 1, null), Q.lap(1, 2, 7010)]);
  ok(/Manche 3 di 3 in corso/.test(await testo(q, '#serieStato')), 'la manche 3 la apre il primo giro più basso: ' + await testo(q, '#serieStato'));
  const nq = Object.fromEntries((await board(q)).map((r) => [(r.celle[1].match(/Corsia (\d)/) || [])[1], r.nome]));
  ok(nq['1'] === 'Davide' && nq['5'] === 'Anna' && nq['3'] === 'Bruno', 'coi nomi della manche 3: corsia 1 Davide, 3 Bruno, 5 Anna (' + JSON.stringify(nq) + ')');
  if (process.env.SHOTS) {
    await q.goto(BASE + '/cronometro/#impostazioni/gara');
    await attendi(q, 400);
    await fotoRiquadro(q, 'impostazioni-serie.png');
  }
  await q.close();

  console.log('\n== IL PONTE ESP32 CON UN DS200 ==');
  const w = await pagina(ctx, { cfg: cfgDi({ sys: 'esp32', serieDs: { on: true, corsie: 6, manche: 2 } }), nomi: NOMI }, { width: 1280, height: 900 });
  await w.locator('#connect').click();
  await attendi(w, 300);
  const W = costruttore(0x02);
  await w.evaluate((l) => window.__ponte(l), [W.A1('time'), W.A2(), W.A3()].concat(W.giri([5, 6]), [W.A4()]));
  await attendi(w, 300);
  ok(/la serie è a 2 corsie/.test(await testo(w, '#serieAvvisi')) && /Le corsie scritte erano 6/.test(await w.evaluate(() => document.getElementById('log').textContent)),
     'col primo frame di un DS200 la serie nasce a 2 corsie, e lo dice');
  const bw = await board(w);
  ok(await w.getAttribute('#race', 'data-vista') === 'serieDs' && bw.map((r) => r.nome + ':' + r.celle[2]).join() === 'Bruno:6,Anna:5',
     'la manche conta per la strada del WebSocket: ' + bw.map((r) => r.nome + ':' + r.celle[2]).join());
  await w.close();

  console.log('\n== LA GUARDIA ==');
  const g = await pagina(ctx, { cfg: cfgDi({ serieDs: { on: true, corsie: null, manche: 3 } }), nomi: NOMI }, { width: 1280, height: 900 });
  const primaG = errori.length;
  await g.evaluate(() => { SERIEDS.Serie.prototype.evento = function () { throw new Error('guasto di prova'); }; });
  await g.locator('#connect').click();
  await attendi(g);
  const G = costruttore(0x03);
  await dai(g, [G.A1('time'), G.A2(), G.A3()].concat(G.giri([3, 3, 3, 3, 3, 3])));
  ok(!/error/.test(await g.getAttribute('#sysState', 'class')) && /Disconnetti/.test(await testo(g, '#connect')),
     'un\'eccezione della serie non chiude la porta: ' + await testo(g, '#sysState'));
  ok((await board(g)).map((r) => r.nome).join() === 'Anna,Bruno,Carla,Davide,Elena,Fabio' && (await board(g))[0].celle[2] === '3',
     'il tabellone è quello di sempre, coi nomi della rosa e i giri contati');
  ok(/serie fermata per un errore \(guasto di prova\)/.test(await g.evaluate(() => document.getElementById('log').textContent)), 'il registro lo dice');
  ok(/si è fermata per un errore/.test(await testo(g, '#serieAvvisi')), 'e il riquadro');
  ok(errori.length === primaG, 'nessun errore nella pagina');
  await g.close();
  const g2 = await pagina(ctx, { cfg: cfgDi({ serieDs: { on: true, corsie: null, manche: 3 } }), nomi: NOMI }, { width: 1280, height: 900 });
  await g2.evaluate(() => { SERIEDS.Serie.prototype.vista = function () { throw new Error('vista rotta'); }; });
  await g2.locator('#connect').click();
  await attendi(g2);
  await dai(g2, [G.A1('time'), G.A2(), G.A3()].concat(G.giri([2, 2, 2, 2, 2, 2]), [G.A4()]));
  ok((await board(g2)).length === 6 && await g2.getAttribute('#race', 'data-vista') === 'giri', 'una vista che lancia: la classifica è quella del motore');
  await g2.close();

  /* ======================================================================== */
  console.log('\n== MISURE CON 2 E 8 PERSONE ==');
  const d2 = await pagina(ctx, { cfg: cfgDi({ sys: 'ds200', slots: [1, 2], serieDs: { on: true, corsie: null, manche: null } }), nomi: NOMI }, { width: 1280, height: 900 });
  await d2.locator('#connect').click();
  await attendi(d2);
  const D = costruttore(0x02);
  await dai(d2, [D.A1('time'), D.A2(), D.A3()].concat(D.giri([12, 13]), [D.A4()]));
  for (const vp of [[320, 640], [360, 740], [768, 1024], [1024, 768], [1366, 768]]) {
    await d2.setViewportSize({ width: vp[0], height: vp[1] });
    await misure(d2, '2 persone, ' + vp.join('×') + ' fra le manche');
  }
  await dai(d2, [D.A1('time'), D.A2(), D.A3()].concat(D.giri([11, 10]), [D.A4()]));
  for (const vp of [[320, 640], [1366, 768]]) {
    await d2.setViewportSize({ width: vp[0], height: vp[1] });
    await misure(d2, '2 persone, ' + vp.join('×') + ' a fine serie');
  }
  await d2.close();
  const d8 = await pagina(ctx, { cfg: cfgDi({ slots: [1, 2, 3, 4, 5, 6, 7, 8], serieDs: { on: true, corsie: null, manche: 2 } }), nomi: NOMI }, { width: 1280, height: 900 });
  await d8.locator('#connect').click();
  await attendi(d8);
  const E = costruttore(0x03);
  await dai(d8, [E.A1('time'), E.A2(), E.A3()].concat(E.giri([98, 99, 100, 101, 102, 97, 96, 103])));
  for (const vp of [[320, 640], [1366, 768]]) {
    await d8.setViewportSize({ width: vp[0], height: vp[1] });
    await d8.waitForTimeout(250);
    const mv = await V.largo(d8);
    ok(mv.doc <= mv.cli, '8 persone, ' + vp.join('×') + ' durante la manche: la pagina non scorre di lato, in nessuna vista');
  }
  await dai(d8, [E.A4()]);
  for (const vp of [[320, 640], [360, 740], [768, 1024], [1024, 768], [1366, 768]]) {
    await d8.setViewportSize({ width: vp[0], height: vp[1] });
    await misure(d8, '8 persone, ' + vp.join('×') + ' fra le manche');
  }
  if (process.env.SHOTS) {
    await d8.setViewportSize({ width: 820, height: 1180 });
    await attendi(d8, 300);
    await d8.evaluate(() => { document.getElementById('raceNote').hidden = true; });
    await d8.screenshot({ path: path.join(process.env.SHOTS, 'ipad-820x1180-fra-le-manche.png') });
    await d8.setViewportSize({ width: 1366, height: 768 });
    await attendi(d8, 300);
    await d8.evaluate(() => { document.getElementById('raceNote').hidden = true; });
    await d8.screenshot({ path: path.join(process.env.SHOTS, 'fra-le-manche.png') });
  }
  await dai(d8, [E.A1('time'), E.A2(), E.A3()].concat(E.giri([90, 91, 92, 93, 94, 95, 96, 97]), [E.A4()]));
  for (const vp of [[320, 640], [1366, 768]]) {
    await d8.setViewportSize({ width: vp[0], height: vp[1] });
    await misure(d8, '8 persone, ' + vp.join('×') + ' a fine serie');
  }
  if (process.env.SHOTS) {
    await d8.setViewportSize({ width: 1366, height: 768 });
    for (let i = 1; i <= 8; i++) await d8.evaluate((x) => { const e = document.querySelector('#serieFoglio input.ssett[data-id="' + x + '"]'); if (e) { e.value = String(x * 11 % 100); e.dispatchEvent(new Event('change', { bubbles: true })); } }, i);
    await attendi(d8, 300);
    await d8.evaluate(() => { document.getElementById('raceNote').hidden = true; });
    await d8.screenshot({ path: path.join(process.env.SHOTS, 'fine-serie.png') });
    await d8.goto(BASE + '/cronometro/#impostazioni/gara');
    await attendi(d8, 400);
    await fotoRiquadro(d8, 'fine-serie-foglio.png');
  }
  await d8.close();

  /* ======================================================================== */
  console.log('\n== LA CELLA GUIDA DURANTE LA MANCHE: «Manche 1 di 6» intera, il valore nella cella ==');
  /* Il numero della manche accanto alla cella del DS non cede mai; se non ci
     stanno etichetta, numero e valore, cede prima l'etichetta e poi il VALORE
     (si rimpicciolisce). Cinque lingue, programma a giri e a tempo, telefono in
     verticale e in orizzontale, iPad in orizzontale, a gara in corso (dopo il
     verde del via) e prima del via. */
  const guidaOra = (pg) => pg.evaluate(() => {
    const largo = (el) => { const r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect().width; };
    const c = document.getElementById('guida').getBoundingClientRect();
    const v = document.getElementById('targetVal'), n = document.getElementById('toGo');
    const vr = v.getBoundingClientRect(), nr = n.getBoundingClientRect();
    return {
      fuori: Math.max(0, vr.right - c.right, c.left - vr.left, nr.right - c.right, c.left - nr.left, largo(v) - vr.width),
      nota: n.textContent, notaTagliata: largo(n) > nr.width + 0.01, valore: v.textContent,
      px: parseFloat(getComputedStyle(v).fontSize),
      pagina: document.documentElement.scrollWidth <= document.documentElement.clientWidth
    };
  });
  for (const kind of ['laps', 'time']) {
    for (const lang of ['it', 'en', 'es', 'fr', 'de']) {
      const pg = await pagina(ctx, { lang, cfg: cfgDi({ serieDs: { on: true, corsie: null, manche: 6 } }), nomi: NOMI }, { width: 1180, height: 820 });
      await pg.locator('#connect').click();
      await attendi(pg);
      const K = costruttore(0x03);
      await dai(pg, [K.A1(kind, 25), K.A2(), K.A3()].concat(K.giri([9, 10, 11, 12, 13, 14])));
      await pg.evaluate(() => { document.getElementById('raceNote').hidden = true; });
      await pg.waitForTimeout(1300);            // finito il verde del via
      for (const [w, h] of [[1180, 820], [820, 1180], [667, 375], [375, 667], [320, 568]]) {
        await pg.setViewportSize({ width: w, height: h });
        await pg.waitForTimeout(250);
        const m = await guidaOra(pg);
        const tag = kind + ' ' + lang + ' ' + w + '×' + h;
        ok(/\d\D+\d/.test(m.nota) && !m.notaTagliata, tag + ': la nota «' + m.nota + '» intera');
        ok(m.fuori <= 0.5 && m.pagina, tag + ': il valore «' + m.valore + '» (' + m.px + ' px) dentro la cella' + (m.fuori > 0.5 ? ' (fuori di ' + m.fuori.toFixed(1) + ' px)' : ''));
      }
      await pg.close();
    }
  }

  /* ======================================================================== */
  console.log('\n== DOPO A7 UN PASSAGGIO, E UNA GARA CHIUSA SENZA AVERNE VISTO LA PARTENZA ==');
  const a7 = await pagina(ctx, { cfg: cfgDi({ serieDs: { on: true, corsie: null, manche: 6 } }), nomi: NOMI }, { width: 1280, height: 900 });
  await a7.locator('#connect').click();
  await attendi(a7);
  const Z = costruttore(0x03);
  await dai(a7, [Z.A1('time'), Z.A2(), Z.A3()].concat(Z.giri([10, 10, 10, 10, 10, 10]), [Z.A4()]));
  await dai(a7, [Z.A1('time'), Z.A2(), Z.A3()].concat(Z.giri([3, 3, 3, 3, 3, 3]), [Z.A7()]));
  /* col programma a tempo il motore (in «pratica») riparte a questo passaggio */
  await dai(a7, [Z.lap(4, 4, 7040)]);
  const nA7 = await testo(a7, '#mancheNote');
  ok(/Manche 2 annullata: si rifà/.test(nA7) && !/Aggiungi una manche/.test(nA7), 'un passaggio dopo A7: sotto la classifica «si rifà», non «Aggiungi»: ' + nA7);
  ok(/Giri dopo l'annullo della manche 2/.test(await a7.evaluate(() => document.getElementById('log').textContent)), 'e il registro lo dice');
  await dai(a7, [Z.A1('time'), Z.A2()]);
  ok(/^Manche 2: C1 Bruno · C2 Davide · C3 Anna · C4 Fabio · C5 Carla · C6 Elena$/.test(await testo(a7, '#mancheNote')),
     'la partenza rifatta è ancora la manche 2, con le stesse corsie: ' + await testo(a7, '#mancheNote'));
  await dai(a7, [Z.A3()].concat(Z.giri([5, 5, 5, 5, 5, 5]), [Z.A4()]));
  /* Disconnetti dopo la manche 2, Connetti quando la gara dopo ha già più giri */
  await dai(a7, Z.giri([12, 12, 12, 12, 12, 11], 6));
  await dai(a7, [Z.A4()]);
  const nNV = await testo(a7, '#mancheNote');
  ok(/La centralina ha chiuso una gara di cui la serie non ha visto la partenza \(giri visti: C1 12 · C2 12 · C3 12 · C4 12 · C5 12 · C6 11\)\. Se era la manche 3/.test(nNV),
     'A4 dopo dei giri «dopo la fine»: la riga sotto la classifica, coi giri visti: ' + nNV);
  ok(/^Manche 2 di\s6 chiusa/.test(await testo(a7, '#serieStato')), 'la serie non la conta da sola: ' + await testo(a7, '#serieStato'));
  await a7.locator('#serieAggiungi').click();
  await attendi(a7);
  ok(!/non ha visto la partenza/.test(await testo(a7, '#mancheNote')) && /da controllare/.test(await testo(a7, '#mancheNote')),
     'Aggiungi: la riga se ne va, e la manche aggiunta è da controllare');
  await dai(a7, [Z.A1('time'), Z.A2()]);
  ok(/^Manche 4: /.test(await testo(a7, '#mancheNote')), 'la gara dopo è la manche 4: ' + await testo(a7, '#mancheNote'));
  await a7.close();

  /* ======================================================================== */
  console.log('\n== UNA CORSIA DI NESSUNO: niente nomi di guidatori tolti ==');
  /* la rosa 1, 2, 3, 5: Davide (posto 4) è stato tolto, ma il suo nome resta
     nella memoria dei nomi. La serie nasce a 5 corsie. */
  const r5 = await pagina(ctx, { cfg: cfgDi({ slots: [1, 2, 3, 5], serieDs: { on: true, corsie: null, manche: 5 } }), nomi: NOMI }, { width: 1280, height: 900 });
  await r5.locator('#connect').click();
  await attendi(r5);
  const R = costruttore(0x03);
  await dai(r5, [R.A1('time'), R.A2(), R.A3()].concat(R.giri([3, 3, 3, 0, 3]), [R.A4()]));
  await dai(r5, [R.A1('time'), R.A2(), R.A3()]);
  /* manche 2: la corsia 2 tocca a chi parte in 4, cioè a nessuno */
  const c2 = (b) => b.find((r) => /Corsia 2\b/.test(r.celle[1]) || r.nome === 'Corsia 2');
  let b5 = await board(r5);
  ok(!b5.some((r) => r.nome === 'Davide') && c2(b5) && c2(b5).nome === 'Corsia 2', 'manche 2: la corsia 2, vuota, si chiama «Corsia 2», non «Davide»: ' + b5.map((r) => r.nome).join());
  ok(!/Davide/.test(await testo(r5, '#serieFoglio')), 'nel foglio nessun Davide');
  await dai(r5, [R.lap(2, 1, null), R.lap(2, 2, 7020)]);
  b5 = await board(r5);
  ok(!b5.some((r) => r.nome === 'Davide') && b5.some((r) => r.nome === 'Guidatore 4'), 'un\'auto in corsia 2: «Guidatore 4», non il nome di chi è stato tolto: ' + b5.map((r) => r.nome).join());
  await dai(r5, [R.A4()]);
  ok(/Guidatore 4/.test(await testo(r5, '#serieFoglio')) && !/Davide/.test(await testo(r5, '#serieFoglio')), 'e nel foglio, dopo la manche, «Guidatore 4»');
  await r5.evaluate(() => { window.__csv = null; });
  await r5.locator('#csv').click();
  await r5.waitForFunction(() => window.__csv);
  const csv5 = await r5.evaluate(() => window.__csv);
  ok(/;Guidatore 4;4;/.test(csv5) && !/Davide/.test(csv5), 'e nel CSV');
  await r5.close();

  console.log('\n== IL PIANO SEGUE LA ROSA ==');
  const pr = await pagina(ctx, { cfg: cfgDi({ serieDs: { on: true, corsie: null, manche: null } }), nomi: NOMI }, { width: 1280, height: 900 });
  const righeFoglio = () => pr.evaluate(() => [...document.querySelectorAll('#serieFoglio tbody tr')].map((tr) => tr.children[1].textContent.trim()));
  ok((await righeFoglio()).join() === 'Anna,Bruno,Carla,Davide,Elena,Fabio' && /6 corsie e 6 manche/.test(await testo(pr, '#serieStato')), 'il piano a 6');
  await pr.locator('.slotrow:has(input[data-slot="6"]) button.del').click();
  await attendi(pr);
  ok((await righeFoglio()).join() === 'Anna,Bruno,Carla,Davide,Elena' && /5 corsie e 5 manche/.test(await testo(pr, '#serieStato')),
     'tolto Fabio: il piano a 5, e lo stato dice 5 corsie e 5 manche: ' + await testo(pr, '#serieStato'));
  await pr.locator('#addDriver').click();
  await attendi(pr);
  ok((await righeFoglio()).length === 6 && /6 corsie e 6 manche/.test(await testo(pr, '#serieStato')), 'aggiunto di nuovo: il piano a 6');
  await pr.locator('.slotrow input[data-slot="2"]').fill('Beppe');
  await attendi(pr);
  ok((await righeFoglio())[1] === 'Beppe', 'un nome cambiato nella rosa: anche nel piano');
  await pr.close();

  /* ======================================================================== */
  console.log('\n== LA GUARDIA, COI DATI STORTI: un modulo che non lancia ma risponde male ==');
  /* Ogni guasto: dopo, il tabellone è quello del motore, il collegamento resta
     aperto, il registro lo dice, nessun errore nella pagina, e Disconnetti e
     Connetti tornano agganciati. */
  /* Il guasto si accende a manche cominciata (`__guasto`), e poi arrivano una
     pausa, dei giri e la fine, uno alla volta: così la prima risposta storta
     arriva fuori dall'ascoltatore della serie (lo stato del motore, il ridisegno
     a raffica), dove un'eccezione risaliva fino al ciclo di lettura della
     centralina o restava in un timer col tabellone vuoto. */
  const storti = [
    ['una riga della classifica senza la sua manche', 'vista', function (o) { return function () { const v = o.apply(this, arguments); if (v && window.__guasto) v.righe.forEach((r) => { r.serieManche = null; }); return v; }; }],
    ['una cella guida che non si sa disegnare', 'traguardo', function (o) { return function () { const x = o.apply(this, arguments); return x && window.__guasto ? { tipo: 'serieManche', base: { tipo: 'vince', guidatore: null }, indice: 1, di: 6 } : x; }; }],
    ['righe sotto la classifica storte', 'note', function (o) { return function () { const x = o.apply(this, arguments); return window.__guasto ? [null] : x; }; }],
    ['un foglio storto', 'foglio', function (o) { return function () { const f = o.apply(this, arguments); if (f && !f.piano && window.__guasto) f.persone = null; return f; }; }],
    ['un nome che non è un testo', 'nome', function (o) { return function () { const x = o.apply(this, arguments); return window.__guasto ? { nome: x } : x; }; }]
  ];
  for (const [chi, metodo, guasto] of storti) {
    const gs = await pagina(ctx, { cfg: cfgDi({ serieDs: { on: true, corsie: null, manche: 3 } }), nomi: NOMI }, { width: 1280, height: 900 });
    const primaS = errori.length;
    await gs.evaluate(([m, f]) => { const P = SERIEDS.Serie.prototype; P[m] = (0, eval)('(' + f + ')')(P[m]); }, [metodo, guasto.toString()]);
    await gs.locator('#connect').click();
    await attendi(gs);
    const S = costruttore(0x03);
    await dai(gs, [S.A1('time'), S.A2(), S.A3()].concat(S.giri([1, 1, 1, 1, 1, 1])));
    await gs.evaluate(() => { window.__guasto = true; });
    /* prima una pausa (lo stato del motore ridisegna la striscia), poi i giri
       (il ridisegno a raffica), poi la fine: ogni strada da sola */
    await dai(gs, [S.A5()]);
    await dai(gs, [S.A6(), S.A2(), S.A3()]);
    await dai(gs, S.giri([2, 2, 2, 2, 2, 2], 2));
    await dai(gs, [S.A4()]);
    await attendi(gs, 300);
    const bs = await board(gs);
    ok(bs.length === 6 && await gs.getAttribute('#race', 'data-vista') === 'giri', chi + ': la classifica è quella del motore (' + bs.length + ' righe)');
    ok(!bs.some((r) => /object Object|undefined|NaN/.test(r.nome + r.celle.join())) && !/object Object|undefined|NaN/.test(await testo(gs, '#clockPanel')),
       chi + ': niente «[object Object]», «undefined» o «NaN» a video');
    ok(/serie fermata per un errore/.test(await gs.evaluate(() => document.getElementById('log').textContent)), chi + ': il registro lo dice');
    ok(/Disconnetti/.test(await testo(gs, '#connect')) && !/error/.test(await gs.getAttribute('#sysState', 'class')), chi + ': la porta resta aperta');
    await gs.locator('#connect').click();
    await attendi(gs);
    await gs.locator('#connect').click();
    await attendi(gs);
    ok(/Disconnetti/.test(await testo(gs, '#connect')) && !/errore:/.test(await gs.evaluate(() => document.getElementById('log').textContent)),
       chi + ': Disconnetti e Connetti: di nuovo collegati, senza «errore:» nel registro');
    await dai(gs, [S.A1('time'), S.A2(), S.A3()].concat(S.giri([1, 1, 1, 1, 1, 1])));
    ok(!(await gs.evaluate(() => window.__chiusa)) && (await board(gs)).length === 6, chi + ': e la gara dopo si vede');
    ok(errori.length === primaS, chi + ': nessun errore nella pagina' + (errori.length > primaS ? ' (' + errori.slice(primaS).join(' | ').slice(0, 200) + ')' : ''));
    await gs.close();
  }

  console.log('\n== DATI SALVATI STORTI E UN MODULO ROTTO ALLA NASCITA ==');
  /* «toString» o «valueOf» che non sono funzioni (un localStorage scritto a mano
     o rovinato) e un modulo che lancia appena nasce: la pagina parte lo stesso,
     con ogni sistema */
  const serieStorta = JSON.stringify({ v: 1, creata: { toString: 1 }, n: 6, m: 6, iscritti: [1, 2, 3, 4, 5, 6], manche: [], corrente: null, settori: {}, fuori: false });
  const cfgStorto = JSON.stringify(Object.assign(cfgDi({ sys: 'sim' }), { serieDs: { on: true, corsie: { toString: 1 }, manche: { valueOf: 1 } } }));
  for (const [chi, o] of [['una serie salvata con «creata»: {"toString":1}', { serieSalvata: serieStorta }],
                         ['una preferenza con «corsie»: {"toString":1}', { cfgGrezza: cfgStorto }],
                         ['il costruttore della serie che lancia', { rompi: 'Serie' }],
                         ['`norma` che lancia', { rompi: 'norma' }]]) {
    const primaD = errori.length;
    const pd = await pagina(ctx, Object.assign({ cfg: cfgDi({ sys: 'sim' }), nomi: NOMI }, o), { width: 1280, height: 900 });
    await attendi(pd, 300);
    const n = await pd.evaluate(() => document.querySelectorAll('#sys option').length);
    ok(n >= 6 && errori.length === primaD, chi + ': la pagina parte (' + n + ' sistemi nel menu, ' + (errori.length - primaD) + ' errori)');
    await pd.locator('#connect').click();
    await pd.locator('#start').click();
    await pd.waitForTimeout(1500);
    ok((await board(pd)).length > 0 && errori.length === primaD, chi + ': e la simulazione corre');
    if (o.rompi) ok(/serie fermata per un errore/.test(await pd.evaluate(() => document.getElementById('log').textContent)), chi + ': il registro lo dice');
    await pd.close();
  }

  /* ======================================================================== */
  console.log('\n== OFFLINE: OGNI SCRIPT NELLA CACHE DEL SERVICE WORKER ==');
  const dir = path.join(__dirname, '..', 'web', 'cronometro');
  const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
  const sw = fs.readFileSync(path.join(dir, 'sw.js'), 'utf8');
  const script = [...html.matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]);
  const mancano = script.filter((s) => sw.indexOf("'" + (s.startsWith('../') ? s : './' + s) + "'") < 0);
  const ver = (fs.readFileSync(path.join(dir, 'app.js'), 'utf8').match(/var APP_VERSION = "([^"]+)"/) || [])[1];
  ok(script.includes('serie-ds.js?v=' + ver) && !mancano.length, 'ogni <script src> di index.html è negli ASSETS di sw.js' + (mancano.length ? ' (mancano ' + mancano.join(', ') + ')' : ''));

  console.log('\n== ERRORI JS ==');
  const veri = errori.filter((e) => !/Failed to load resource|ERR_FAILED/.test(e));
  if (veri.length) { veri.slice(0, 8).forEach((e) => console.log('  ⚠️  ' + e)); fail += veri.length; }
  else console.log('  ✅ nessun errore JS');

  await browser.close();
  console.log(fail ? `\n❌ ${fail} PROBLEMI` : '\n✅ TUTTO OK');
  process.exit(fail ? 1 : 0);
})();

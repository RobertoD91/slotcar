/* Il cronometro come lo serve il PONTE ESP32: i file alleggeriti di esp32/data/.
 *
 *   python3 esp32/scripts/copy_webapp.py
 *   (cd esp32/data && python3 -m http.server 8097 &)
 *   NODE_PATH=/opt/node22/lib/node_modules node tools/test-ponte-pagine.js
 *
 * Il ponte non serve web/ com'è: `copy_webapp.py` copia il cronometro in
 * esp32/data/ senza commenti e senza rientri (interi i file non entrano più
 * nella partizione LittleFS). Che il codice sia lo stesso lo prova
 * tools/check-ponte.js, token per token; qui si guarda che la pagina servita
 * da quell'albero funzioni: tutti i file che chiede ci sono, nessun errore,
 * una gara simulata arriva alla bandiera, le impostazioni si aprono, la lingua
 * cambia, e il sistema del ponte (il WebSocket coi frame della centralina)
 * conta i giri. Gli altri test del cronometro girano sui sorgenti di web/:
 * senza questo, una pagina rotta dalla copia la vedrebbe solo chi ha il ponte
 * in mano.
 *
 * ⚠️ Serve un server su esp32/data/ (porta 8097), NON quello di web/ (8099): il
 * test controlla per prima cosa che i file siano quelli alleggeriti.
 * Nessun hardware: il WebSocket del ponte è finto.
 */
const { chromium } = require('playwright');
const V = require('./cronometro-viste');
const BASE = process.env.BASE || 'http://localhost:8097';
let fail = 0, fatti = 0;
const ok = (c, m, d) => {
  fatti++;
  console.log((c ? '  ✅ ' : '  ❌ ') + m + (!c && d !== undefined ? '  → ' + JSON.stringify(d) : ''));
  if (!c) fail++;
};

/* I frame della centralina (DS300), nel formato della cattura vera. */
const bcd = x => ((Math.floor(x / 10) % 10) << 4) | (x % 10);
let conta = 0x20;
const chiudi = f => { let s = 0; for (let i = 1; i <= 17; i++) s += f[i]; f[18] = (s + f[19]) & 0xff; return f; };
const testa = () => [0xE0, (conta++) & 0xff, 0x15, 0x03, 0, 0, 0];
const fase = (code, dt) => chiudi(testa().concat([dt || 0, code, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0xEB]));
const giro = (corsia, giri, ms) => chiudi(testa().concat([0x1B, 0, 0, 0x80 >> (corsia - 1), bcd(Math.floor(giri / 100)), bcd(giri % 100)],
  ms == null ? [0, 0xAA, 0xAA, 0xAA, 0xAA] : [0, bcd(Math.floor(ms / 60000)), bcd(Math.floor(ms / 1000) % 60), bcd(Math.floor((ms % 1000) / 10)), bcd((ms % 10) * 10)], [0, 0, 0xEB]));

function finti(cfg) {
  class Param { constructor(v) { this.value = v; } setValueAtTime() {} linearRampToValueAtTime() {} exponentialRampToValueAtTime() {} cancelScheduledValues() {} }
  class Nodo { constructor() { this.gain = new Param(1); this.frequency = new Param(440); } connect() { return this; } disconnect() {} start() {} stop() {} }
  window.AudioContext = class { constructor() { this.state = 'running'; this.currentTime = 0; this.destination = {}; } resume() { return Promise.resolve(); }
    createGain() { return new Nodo(); } createOscillator() { return new Nodo(); } createBuffer() { return {}; } createBufferSource() { return new Nodo(); } };
  try { delete window.webkitAudioContext; } catch (e) {}
  /* il WebSocket del ponte: un frame grezzo dentro il JSON, tre volte l'uno */
  class FintoWS {
    constructor(url) { this.url = url; this.readyState = 0; window.__ws = this; setTimeout(() => { this.readyState = 1; if (this.onopen) this.onopen({}); }, 5); }
    close() { this.readyState = 3; if (this.onclose) this.onclose({}); }
  }
  window.WebSocket = FintoWS;
  const hex = f => f.map(b => b.toString(16).padStart(2, '0').toUpperCase()).join(' ');
  window.__ponte = lista => { for (const f of lista) for (let k = 0; k < 3; k++) if (window.__ws && window.__ws.onmessage) window.__ws.onmessage({ data: JSON.stringify({ ts: 0, raw: hex(f) }) }); };
  if (sessionStorage.getItem('__gia')) return;
  sessionStorage.setItem('__gia', '1');
  localStorage.setItem('lang', 'it');
  localStorage.setItem('cronometro.cfg', JSON.stringify(cfg));
  localStorage.setItem('cronometro.nomi', JSON.stringify({ 1: 'Anna', 2: 'Bruno', 3: 'Carla', 4: 'Dario' }));
}

(async () => {
  const browser = V.segui(await chromium.launch());
  const errori = [], mancanti = [];
  async function nuova(cfg) {
    const ctx = await browser.newContext({ viewport: { width: 1180, height: 820 }, serviceWorkers: 'block' });
    const page = await ctx.newPage();
    page.on('pageerror', e => errori.push(e.message));
    /* `version.json` sul ponte non c'è: la fascia «Aggiorna» resta spenta, ed è
       giusto; `sw.js` lo chiede questo test, per vedere che non ci sia */
    page.on('response', r => { if (r.status() >= 400 && !/version\.json|\/sw\.js/.test(r.url())) mancanti.push(r.status() + ' ' + r.url().replace(BASE, '')); });
    await page.addInitScript(finti, cfg);
    await page.goto(BASE + '/cronometro/', { waitUntil: 'load' });
    await page.waitForTimeout(300);
    return page;
  }
  const stato = p => p.evaluate(() => document.querySelector('#stateVal').textContent);

  console.log('\n== LE PAGINE DEL PONTE: I FILE ALLEGGERITI ==');
  let p = await nuova({ sys: 'sim', mode: 'gp', laps: 3, slots: [1, 2, 3, 4], tts: false, suoni: true, opts: { sim: { seed: 7, speed: 30, semaforo: 0 } } });
  const file = await p.evaluate(async () => {
    const out = {};
    for (const f of ['app.js', 'race.js', 'styles.css', '../ui.css', '../oxigen/dongle.js', 'sw.js']) {
      const r = await fetch(f, { cache: 'no-store' });
      const t = r.ok ? await r.text() : '';
      out[f] = { ok: r.ok, lungo: t.length, commenti: /^\s*(\/\/|\/\*)/m.test(t), rientri: /^[ \t]+\S/m.test(t) };
    }
    return out;
  });
  ok(['app.js', 'race.js', 'styles.css', '../ui.css', '../oxigen/dongle.js'].every(f => file[f].ok && file[f].lungo > 1000 && !file[f].commenti && !file[f].rientri),
     'i file serviti sono quelli alleggeriti: niente righe di commento, niente rientri (app.js ' + Math.round(file['app.js'].lungo / 1024) + ' KB)', file);
  ok(!file['sw.js'].ok, 'il service worker non c\'è (sul dispositivo la cache-first non ha senso)');
  const moduli = await p.evaluate(() => ['I18N', 'RACE', 'SISTEMI', 'SERIEDS', 'SUONI', 'AGGIORNA', 'Seriale', 'OX'].filter(x => typeof window[x] === 'undefined' && !(x === 'OX' && typeof window.OXIGEN !== 'undefined')));
  ok(await p.title() === 'Cronometro web — Slot Car Web Tools' && await p.isVisible('#invito'), 'la pagina si apre: titolo, e l\'invito a pista scollegata');
  ok(moduli.filter(x => x !== 'OX' && x !== 'Seriale').length === 0, 'i moduli della pagina ci sono tutti (traduzioni, motore, sistemi, serie della centralina, suoni, fascia)', moduli);
  ok(await p.evaluate(() => Array.from(document.querySelectorAll('#sys option')).map(o => o.value).join()) === 'sim,ds200,ds300,esp32,ble,oxigen', 'e tutti i sistemi sono nel menu');

  console.log('\n== UNA GARA SIMULATA, FINO ALLA BANDIERA ==');
  await p.click('#invConnetti'); await p.waitForTimeout(300);
  await p.click('#start');
  await p.waitForFunction(() => document.querySelector('#stateVal').textContent === 'Finita', null, { timeout: 30000 }).catch(() => {});
  const fine = await p.evaluate(() => ({ stato: document.querySelector('#stateVal').textContent, guida: document.querySelector('#guida').innerText.replace(/\s+/g, ' '),
    righe: document.querySelectorAll('#board tr').length, primo: (document.querySelector('#board tr .nome') || {}).textContent,
    giri: Array.from(document.querySelectorAll('#board tr')).map(tr => tr.innerText.replace(/\s+/g, ' ')).join(' | ').slice(0, 200), fs: document.querySelector('#race').style.getPropertyValue('--fs') }));
  ok(fine.stato === 'Finita' && /VINCE/i.test(fine.guida) && fine.righe === 4 && !!fine.primo && new RegExp(fine.primo).test(fine.guida),
     'GP a 3 giri con la simulazione: «Finita», quattro righe, e in alto vince chi è primo in classifica (' + fine.primo + ')', fine);
  ok(parseFloat(fine.fs) >= 24, 'la classifica è misurata (--fs ' + fine.fs + ')');

  console.log('\n== LE IMPOSTAZIONI E LA LINGUA ==');
  await p.click('#apriImp'); await p.waitForTimeout(150);
  const aperte = [];
  for (const sez of V.SEZIONI) {
    await p.click('#impNav a[data-sez="' + sez + '"]'); await p.waitForTimeout(80);
    if (await p.evaluate(s => { const x = document.querySelector('section[data-sez="' + s + '"]'); return !x.hidden && x.getClientRects().length > 0 && x.innerText.length > 40; }, sez)) aperte.push(sez);
  }
  ok(aperte.join() === V.SEZIONI.join(), 'le cinque sezioni delle impostazioni si aprono: ' + aperte.join(', '));
  ok(/0\.\d+\.\d+/.test(await p.evaluate(() => document.querySelector('#appver').textContent)), 'la versione nel piè');
  await p.selectOption('#lang', 'de'); await p.waitForTimeout(200);
  ok(await p.title() === 'Web-Zeitmessung — Slot Car Web Tools' && /Einstellungen/.test(await p.evaluate(() => document.querySelector('#impTitolo').textContent)), 'la lingua cambia (tedesco)');
  await p.context().close();

  console.log('\n== IL SISTEMA DEL PONTE: I FRAME DELLA CENTRALINA DAL WEBSOCKET ==');
  p = await nuova({ sys: 'esp32', mode: 'gp', laps: 20, slots: [1, 2], tts: false, suoni: true });
  await p.click('#invConnetti'); await p.waitForTimeout(400);
  const dai = async lista => { await p.evaluate(l => window.__ponte(l), lista); await p.waitForTimeout(250); };
  await dai([fase(0xA1, 0x3C), fase(0xA2)]);
  ok(await stato(p) === 'Pronti…', 'la partenza della centralina: «Pronti…»', await stato(p));
  await dai([fase(0xA3), giro(1, 1, null), giro(2, 1, null), giro(1, 2, 7010), giro(2, 2, 7250), giro(1, 3, 6980)]);
  const ds = await p.evaluate(() => ({ stato: document.querySelector('#stateVal').textContent,
    righe: Array.from(document.querySelectorAll('#board tr')).map(tr => tr.innerText.replace(/\s+/g, ' ')) }));
  ok(ds.stato === 'In gara' && ds.righe.length === 2 && /Anna/.test(ds.righe[0]) && /\b3\b/.test(ds.righe[0]) && /6\.98/.test(ds.righe[0]) && /Bruno/.test(ds.righe[1]) && /7\.25/.test(ds.righe[1]),
     'i giri e i tempi della centralina arrivano in classifica: Anna 3 giri (6.98), Bruno 2 (7.25)', ds);
  await dai([fase(0xA4)]);
  ok(await stato(p) === 'Finita', 'e la fine gara', await stato(p));
  await p.context().close();

  console.log('\n== FILE MANCANTI ED ERRORI JS ==');
  ok(mancanti.length === 0, 'ogni file che la pagina chiede c\'è', mancanti.slice(0, 6));
  ok(errori.length === 0, 'nessun errore JS', errori.slice(0, 5));
  await browser.close();
  console.log('\n' + (fail ? '❌ ' + fail + ' controlli falliti su ' + fatti : '✅ TUTTO OK (' + fatti + ' controlli)'));
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

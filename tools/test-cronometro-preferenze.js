/* Le preferenze salvate del Cronometro web storte non fermano la pagina (0.10.1).
 *
 *   cd web && python3 -m http.server 8099 &
 *   NODE_PATH=/opt/node22/lib/node_modules node tools/test-cronometro-preferenze.js
 *
 * Fino alla 0.10.0 `cronometro.cfg` si prendeva così com'era: un campo scritto a
 * mano o rovinato (un oggetto col suo `toString` che non è una funzione, un
 * elenco di posti che non è un elenco, un'opzione su un numero) lanciava in cima
 * ad app.js o disegnando un campo, e la pagina restava senza sistemi, senza
 * opzioni o senza guidatori. Qui, per ogni campo, una preferenza storta: la
 * pagina deve partire, una gara con la simulazione deve correre, il registro
 * deve dire quale campo è stato buttato, e una volta sola (la pagina salva
 * quelle buone). E una preferenza buona, con ogni campo scelto, deve restare
 * com'era. Nessun hardware.
 */
const { chromium } = require('playwright');
/* Le due viste del cronometro: ogni azione su un controllo apre prima la vista
   (tabellone o sezione delle impostazioni) che lo contiene. Chi LEGGE la pagina
   dice da quale vista: V.tabellone(page), V.impostazioni(page, sezione). */
const V = require('./cronometro-viste');
const BASE = process.env.BASE || 'http://localhost:8099';
let fail = 0;
const ok = (c, m) => { console.log((c ? '  ✅ ' : '  ❌ ') + m); if (!c) fail++; };

const S = { toString: 1 };                    // in JSON resta un oggetto con toString = 1
const casi = [
  ['manche', { manche: { n: S } }],
  ['manche', { manche: { durataMs: { valueOf: 1, toString: 1 }, intervalloMs: S } }],
  ['mode', { mode: S }],
  ['sys', { sys: S }],
  ['laps', { laps: S }],
  ['laps', { laps: 'abc' }],
  ['slots', { slots: { a: 1 } }],
  ['slots', { slots: '12' }],
  ['slots', { slots: [1, S, 3] }],
  ['opts', { opts: 5 }],
  ['opts.sim', { opts: { sim: 5 } }],
  ['seed', { opts: { sim: { seed: S } } }, 'opzione'],
  ['speed', { opts: { sim: { speed: S } } }, 'opzione'],
  ['semaforo', { opts: { sim: { semaforo: S } } }, 'opzione'],
  ['aiuto', { sys: 'oxigen', aiuto: 5 }],
  ['voce', { voce: 'x' }],
  ['voce.gara', { voce: { gara: S, quali: S } }],
  ['suoniGara', { suoniGara: 7 }],
  ['nomi.1', null, null, '{"1":{"toString":1}}'],
  ['nomi', null, null, '5']
];

async function pagina(browser, cfg, nomi) {
  const ctx = await browser.newContext({ serviceWorkers: 'block' });
  const page = await ctx.newPage();
  const errori = [];
  page.on('pageerror', (e) => errori.push(String(e).slice(0, 160)));
  page.on('console', (m) => { if (m.type() === 'error') errori.push(m.text().slice(0, 160)); });
  await page.addInitScript((o) => {
    if (sessionStorage.getItem('__pulito')) return;
    sessionStorage.setItem('__pulito', '1');
    localStorage.clear();
    localStorage.setItem('lang', 'it');
    if (o.cfg != null) localStorage.setItem('cronometro.cfg', o.cfg);
    if (o.nomi != null) localStorage.setItem('cronometro.nomi', o.nomi);
  }, { cfg: cfg == null ? null : JSON.stringify(cfg), nomi });
  await page.goto(BASE + '/cronometro/', { waitUntil: 'networkidle' });
  return { ctx, page, errori };
}
const registro = (page) => page.evaluate(() => document.getElementById('log').textContent);

(async () => {
  const browser = await chromium.launch();
  V.segui(browser);

  console.log('\n== UNA PREFERENZA STORTA PER CAMPO: LA PAGINA PARTE, LA GARA CORRE ==');
  for (const [campo, cfg, tipo, nomi] of casi) {
    const { ctx, page, errori } = await pagina(browser, cfg, nomi);
    const nome = campo + ' ' + (cfg ? JSON.stringify(cfg) : 'nomi ' + nomi);
    let esito = null;
    try {
      const sistemi = await page.evaluate(() => document.querySelectorAll('#sys option').length);
      await page.selectOption('#sys', 'sim', { timeout: 2000 });
      await page.selectOption('#opt-sim-semaforo', '0', { timeout: 2000 });
      await page.selectOption('#opt-sim-speed', '30', { timeout: 2000 });
      await page.click('#connect', { timeout: 2000 });
      await page.waitForTimeout(200);
      await page.click('#start', { timeout: 2000 });
      await page.waitForFunction(() => /In gara/.test(document.getElementById('stateVal').textContent), null, { timeout: 3000 });
      await page.waitForFunction(() => [...document.querySelectorAll('#board tr')].some((tr) => /\d/.test(tr.innerText)), null, { timeout: 3000 });
      /* un nome scritto: la memoria dei nomi deve accettarlo (con `"nomi":5`
         lanciava, in modo stretto, alla prima lettera) */
      const campoNome = page.locator('.slotrow input').first();
      await campoNome.fill('Ada');
      esito = { sistemi, reg: await registro(page) };
    } catch (e) { esito = { err: String(e).split('\n')[0] }; }
    ok(!esito.err && !errori.length && esito.sistemi >= 1,
       nome + ': la pagina parte e una gara corre' + (esito.err ? ' — ' + esito.err : '') + (errori.length ? ' — ' + [...new Set(errori)].join(' | ') : ''));
    if (!esito.err) {
      /* le opzioni dei sistemi le guarda la loro definizione: il valore storto
         torna di serie, e il registro di avvio parla dei campi di cfg */
      const atteso = tipo === 'opzione' ? null : campo;
      if (atteso) ok(/preferenze salvate non valide/.test(esito.reg) && esito.reg.includes(atteso),
         '   e il registro dice quale campo: ' + ((esito.reg.match(/preferenze salvate non valide[^\n]*/) || ['(niente)'])[0]));
      await page.reload({ waitUntil: 'networkidle' });
      ok(!/preferenze salvate non valide/.test(await registro(page)) && !errori.length,
         '   alla visita dopo la riga non torna: le preferenze buone sono state salvate');
    }
    await ctx.close();
  }

  console.log('\n== IL CFG CHE NON È UN OGGETTO ==');
  for (const grezza of ['5', '[1,2]', '"ciao"', 'true', '{"__proto__":{"toString":1}}', 'non json']) {
    const ctx = await browser.newContext({ serviceWorkers: 'block' });
    const page = await ctx.newPage();
    const errori = [];
    page.on('pageerror', (e) => errori.push(String(e)));
    await page.addInitScript((g) => { localStorage.setItem('lang', 'it'); localStorage.setItem('cronometro.cfg', g); }, grezza);
    await page.goto(BASE + '/cronometro/', { waitUntil: 'networkidle' });
    const n = await page.evaluate(() => document.querySelectorAll('#sys option').length);
    const righe = await page.evaluate(() => document.querySelectorAll('.slotrow').length);
    ok(!errori.length && n >= 1 && righe === 4, 'cronometro.cfg = ' + grezza + ': la pagina parte coi quattro guidatori di serie' + (errori.length ? ' — ' + errori.join(' | ') : ''));
    await ctx.close();
  }

  console.log('\n== UNA PREFERENZA BUONA, CON OGNI CAMPO SCELTO, RESTA COM\'ERA ==');
  {
    const buona = {
      sys: 'sim', mode: 'gp', laps: 7, tts: false, suoni: false, slots: [2, 5],
      opts: { sim: { seed: 42, speed: 2, semaforo: 3 }, oxigen: { semaforo: 'f1', fine: 'free' } },
      aiuto: { oxigen: false },
      voce: { tempo: false, quali: 'veloci' }, suoniGara: { passaggio: true, record: false },
      manche: { n: 3, durataMs: 90000, intervalloMs: 30000 },
      serieDs: { on: false, corsie: null, manche: null }
    };
    const { ctx, page, errori } = await pagina(browser, buona, JSON.stringify({ 2: 'Bea', 5: 'Ugo' }));
    const v = await page.evaluate(() => ({
      mode: document.getElementById('mode').value, laps: document.getElementById('laps').value,
      snd: document.getElementById('snd').checked,
      seed: document.getElementById('opt-sim-seed').value, speed: document.getElementById('opt-sim-speed').value,
      sem: document.getElementById('opt-sim-semaforo').value,
      righe: [...document.querySelectorAll('.slotrow input')].map((i) => i.dataset.slot + '=' + i.value).join(','),
      tempo: document.querySelector('[data-voce="tempo"]').checked, chi: document.querySelector('[data-voce="chi"]').checked,
      quali: document.getElementById('voceQuali').value,
      passaggio: document.querySelector('[data-suono="passaggio"]').checked, record: document.querySelector('[data-suono="record"]').checked,
      mN: document.getElementById('mancheN').value, mMin: document.getElementById('mancheMin').value,
      iMin: document.getElementById('intervalloMin').value,
      reg: document.getElementById('log').textContent
    }));
    ok(v.mode === 'gp' && v.laps === '7' && v.snd === false, 'modalità, giri, suoni: ' + [v.mode, v.laps, v.snd].join(' '));
    ok(v.seed === '42' && v.speed === '2' && v.sem === '3', 'le opzioni della simulazione: seme ' + v.seed + ', velocità ' + v.speed + ', semaforo ' + v.sem);
    ok(v.righe === '2=Bea,5=Ugo', 'i guidatori coi loro nomi: ' + v.righe);
    ok(!v.tempo && v.chi && v.quali === 'veloci' && v.passaggio && !v.record, 'voce e suoni come scelti (e il resto di serie)');
    ok(v.mN === '3' && v.mMin === '1.5' && v.iMin === '0.5', 'le manche: ' + [v.mN, v.mMin, v.iMin].join(' '));
    ok(!/preferenze salvate non valide/.test(v.reg) && !errori.length, 'nessuna riga sulle preferenze nel registro, nessun errore');
    /* una scelta cambiata salva le preferenze: gli altri campi restano quelli */
    await page.fill('#laps', '9');
    await page.locator('#laps').dispatchEvent('change');
    const salvata = await page.evaluate(() => JSON.parse(localStorage.getItem('cronometro.cfg')));
    const uguali = ['sys', 'mode', 'suoni', 'slots', 'opts', 'aiuto', 'manche', 'serieDs'].filter((k) => JSON.stringify(salvata[k]) !== JSON.stringify(buona[k]));
    ok(salvata.laps === 9 && !uguali.length && salvata.voce.tempo === false && salvata.voce.quali === 'veloci' && salvata.suoniGara.passaggio === true,
       'salvata dopo un cambio: solo i giri sono cambiati' + (uguali.length ? ' — cambiati anche: ' + uguali.join(', ') : ''));
    /* e passando a oXigen le sue opzioni salvate restano */
    await page.selectOption('#sys', 'oxigen');
    const ox = await page.evaluate(() => ({ sem: document.getElementById('opt-oxigen-semaforo').value, fine: document.getElementById('opt-oxigen-fine').value,
      aiuto: document.querySelector('#sysHelp details').open }));
    ok(ox.sem === 'f1' && ox.fine === 'free' && ox.aiuto === false, 'oXigen: semaforo, fine gara e il riquadro chiuso restano: ' + JSON.stringify(ox));
    await ctx.close();
  }

  await browser.close();
  console.log(fail ? `\n❌ ${fail} controlli falliti` : '\n✅ le preferenze storte non fermano il cronometro, quelle buone restano');
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });

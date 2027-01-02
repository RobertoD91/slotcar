/* Test end-to-end: QUANDO vale un'opzione del sistema cambiata a sistema
 * collegato (cronometro 0.9.1).
 *
 *   cd web && python3 -m http.server 8099 &
 *   NODE_PATH=/opt/node22/lib/node_modules node tools/test-cronometro-opzioni.js
 *
 * Fino alla 0.9.0 ogni sistema leggeva le sue opzioni una volta sola, quando
 * nasceva (a «Connetti», o al primo «Via!» da scollegati): cambiate dopo, si
 * salvavano ma non valevano fino al collegamento dopo, e l'interfaccia non lo
 * diceva. L'utente l'ha visto col semaforo («è attiva non subito, ma alla
 * seconda gara»). Dalla 0.9.1 ogni opzione dice nella sua definizione quando
 * vale (`vale`), il sistema collegato riceve le opzioni cambiate (`aggiorna`) e
 * le prende in quel momento, e accanto all'opzione che non vale subito c'è
 * scritto da quando. Il semaforo ha i suoi casi in test-cronometro-semaforo.js
 * (simulazione) e in test-cronometro-oxigen.js (dongle finto, con «A fine
 * gara»); qui il resto:
 *   - le scritte accanto alle opzioni, in cinque lingue, per tutti i sistemi;
 *   - la simulazione: seme, velocità e guidatori dalla prossima gara (la gara in
 *     corso resta com'è, anche fra una manche e l'altra), e il seme nuovo dà la
 *     gara di quel seme;
 *   - il registro dice quando la simulazione li prende.
 * Il tempo lo comanda `page.clock`. Nessun hardware.
 */
const { chromium } = require('playwright');
/* Le due viste del cronometro: ogni azione su un controllo apre prima la vista
   (tabellone o sezione delle impostazioni) che lo contiene. Chi LEGGE la pagina
   dice da quale vista: V.tabellone(page), V.impostazioni(page, sezione). */
const V = require('./cronometro-viste');
const BASE = process.env.BASE || 'http://localhost:8099';
let fail = 0;
const ok = (c, m) => { console.log((c ? '  ✅ ' : '  ❌ ') + m); if (!c) fail++; };

/* Gira NELLA PAGINA (addInitScript la serializza): `cfg` arriva come argomento. */
function finti(cfg) {
  Object.defineProperty(window, 'speechSynthesis', {
    configurable: true,
    value: { pending: false, speaking: false, paused: false, getVoices: () => [], cancel() {}, resume() {}, speak() {} }
  });
  window.SpeechSynthesisUtterance = function (t) { this.text = t; this.volume = 1; };
  /* Le porte ci sono (così DS200, ponte e oXigen sono disponibili nel menu), ma
     qui nessuno si collega. */
  Object.defineProperty(navigator, 'serial', { configurable: true, value: { async requestPort() { throw new Error('no'); }, addEventListener() {} } });
  if (!sessionStorage.getItem('__pulito')) {
    localStorage.clear();
    localStorage.setItem('lang', 'it');
    localStorage.setItem('cronometro.cfg', JSON.stringify(cfg));
    sessionStorage.setItem('__pulito', '1');
  }
}

const VALE = {
  it: ['dalla prossima gara', 'dal prossimo collegamento'],
  en: ['from the next race', 'from the next connection'],
  es: ['desde la próxima carrera', 'desde la próxima conexión'],
  fr: ['dès la prochaine course', 'dès la prochaine connexion'],
  de: ['ab dem nächsten Rennen', 'ab der nächsten Verbindung']
};

(async () => {
  const browser = await chromium.launch();
  V.segui(browser);
  const errors = [];
  const ctx = await browser.newContext({ viewport: { width: 1024, height: 900 } });
  ctx.setDefaultTimeout(5000);                       // un elemento che manca fallisce presto
  async function apri(cfg) {
    const p = await ctx.newPage();
    p.on('pageerror', e => errors.push(String(e)));
    p.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await p.addInitScript(finti, cfg);
    await p.clock.install();
    await p.goto(BASE + '/cronometro/', { waitUntil: 'networkidle' });
    return p;
  }
  /* L'etichetta di un'opzione: il testo e la nota «da quando vale». */
  const etichetta = (p, id) => p.evaluate((id) => {
    const c = document.getElementById(id);
    if (!c) return null;
    const sp = c.closest('label').querySelector('span');
    const n = sp.querySelector('.vale');
    return { testo: sp.textContent.trim(), vale: n ? n.textContent.trim() : '', visibile: !!(n && n.offsetParent) };
  }, id);

  console.log('\n== ACCANTO ALLE OPZIONI: DA QUANDO VALGONO ==');
  const CFG = { sys: 'sim', mode: 'pratica', laps: 20, tts: false, slots: [1, 2], opts: { sim: { semaforo: 0, speed: 1 } } };
  let p = await apri(CFG);
  for (const [lang, [gara, coll]] of Object.entries(VALE)) {
    await p.selectOption('#lang', lang);
    await p.selectOption('#sys', 'sim');
    const seme = await etichetta(p, 'opt-sim-seed'), vel = await etichetta(p, 'opt-sim-speed'), sem = await etichetta(p, 'opt-sim-semaforo');
    ok(seme && seme.vale.includes(gara) && seme.visibile, `${lang}: simulazione, seme «${seme && seme.testo}»`);
    ok(vel && vel.vale.includes(gara), `${lang}: simulazione, velocità «${vel && vel.testo}»`);
    ok(sem && !sem.vale, `${lang}: il semaforo vale subito, nessuna nota: «${sem && sem.testo}»`);
    const posti = await p.evaluate(() => { const e = document.getElementById('postiNota'); return e ? e.textContent : ''; });
    ok(await p.locator('#postiNota').isVisible() && posti.includes(gara), `${lang}: accanto ai guidatori: «${posti}»`);
    await p.selectOption('#sys', 'oxigen');
    await p.locator('#sysOpts details').evaluate(d => { d.open = true; });
    for (const id of ['opt-oxigen-semaforo', 'opt-oxigen-fine', 'opt-oxigen-lapK']) {
      const e = await etichetta(p, id);
      ok(e && !e.vale, `${lang}: oXigen, ${id.slice(11)} vale subito: «${e && e.testo}»`);
    }
    ok(await p.locator('#postiNota').isHidden(), `${lang}: con oXigen niente nota sui guidatori (i posti sono i controller)`);
    for (const [sys, id] of [['ds200', 'opt-ds200-baud'], ['ds300', 'opt-ds300-baud'], ['esp32', 'opt-esp32-url']]) {
      await p.selectOption('#sys', sys);
      await p.locator('#sysOpts details').evaluate(d => { d.open = true; });
      const e = await etichetta(p, id);
      ok(e && e.vale.includes(coll) && e.visibile, `${lang}: ${sys}, «${e && e.testo}»`);
    }
  }
  await p.selectOption('#lang', 'it');
  await p.selectOption('#sys', 'sim');
  /* La spiegazione del seme: la simulazione non ha avanzate, e fino alla 0.9.0
     la riga stava solo lì, quindi non si vedeva. */
  ok(await p.locator('#sysOpts > .hint', { hasText: 'stesso seme' }).isVisible(), 'sotto le opzioni della simulazione: «Con lo stesso seme…»');
  await p.selectOption('#sys', 'ds200');
  ok(await p.locator('#sysOpts > .hint').count() === 0, 'col DS200 la sua spiegazione resta fra le avanzate');
  await p.selectOption('#sys', 'sim');
  for (const w of [320, 360]) {
    await p.setViewportSize({ width: w, height: 760 });
    await p.clock.runFor(100);
    const m = await V.largo(p);
    ok(m.doc <= m.cli, `${w} px: la pagina non scorre di lato con le note, in nessuna vista (${m.doc}/${m.cli}, ${m.dove})`);
  }
  await p.setViewportSize({ width: 1024, height: 900 });
  await p.close();

  /* ---- la simulazione ------------------------------------------------------ */
  const giriDi = (p, slot) => p.evaluate((s) => {
    const tr = [...document.querySelectorAll('#board tr')].find(r => new RegExp('Auto ' + s + '(?!\\d)').test(r.textContent) || r.querySelector('.nm') && r.querySelector('.nm').textContent.includes('Auto ' + s));
    return tr ? +tr.children[2].textContent : null;
  }, slot);
  const ultimoDi = (p, slot) => p.evaluate((s) => {
    const tr = [...document.querySelectorAll('#board tr')].find(r => r.textContent.includes('Auto ' + s));
    const m = tr && tr.querySelector('td.last') && tr.querySelector('td.last').textContent.match(/\d+:\d\d\.\d\d/);
    return m ? m[0] : null;
  }, slot);
  /* I tempi sul giro dell'auto `slot` nel piano di un seme, già scritti come in classifica. */
  const attesi = (p, seed, slot, n) => p.evaluate(({ seed, slot, n }) =>
    SIM.plan({ seed, cars: 2 }).events.filter(x => x.ev.type === 'lap' && x.ev.slot === slot).slice(0, n)
      .map(x => RACE.formatMs(x.ev.lapMs, 2)), { seed, slot, n });
  const logTxt = (p) => p.evaluate(() => document.getElementById('log').textContent);
  const stopSe = async (p) => { if (!(await p.locator('#stop').isDisabled())) await p.click('#stop'); await p.clock.runFor(300); };

  console.log('\n== SIMULAZIONE: IL SEME DALLA PROSSIMA GARA ==');
  p = await apri(CFG);
  const SEME_A = 20260728, SEME_B = 4242;
  await p.click('#connect');
  await p.clock.runFor(200);
  await p.clock.pauseAt((await p.evaluate(() => Date.now())) + 500);
  await p.click('#start');                          // «Subito»: il piano parte al tocco
  const a = await attesi(p, SEME_A, 1, 3), b = await attesi(p, SEME_B, 1, 3);
  ok(a[0] !== b[0], `i due semi danno gare diverse (auto 1, primo giro: ${a[0]} / ${b[0]})`);
  await p.clock.runFor(12000);
  ok((await ultimoDi(p, 1)) === a[0], 'gara col seme di serie: il primo giro dell\'auto 1 è quello del piano: ' + await ultimoDi(p, 1));
  await p.fill('#opt-sim-seed', String(SEME_B));
  await p.locator('#opt-sim-seed').dispatchEvent('change');
  await p.clock.runFor(9000);
  ok((await giriDi(p, 1)) >= 2 && (await ultimoDi(p, 1)) === a[1],
     'seme cambiato a gara in corso: la gara continua col suo (secondo giro ' + await ultimoDi(p, 1) + ', atteso ' + a[1] + ')');
  await stopSe(p);
  await p.click('#start');
  await p.clock.runFor(12000);
  ok((await ultimoDi(p, 1)) === b[0], 'la gara dopo è quella del seme nuovo: primo giro ' + await ultimoDi(p, 1) + ', atteso ' + b[0]);
  ok(/seme 4242/.test(await logTxt(p)), 'e il registro dice che la simulazione l\'ha preso');
  await stopSe(p);

  console.log('\n== SIMULAZIONE: LA VELOCITÀ DALLA PROSSIMA GARA ==');
  await p.click('#start');
  await p.clock.runFor(10000);
  const g1 = await giriDi(p, 1);
  await p.selectOption('#opt-sim-speed', '30');
  await p.clock.runFor(20000);
  const g2 = await giriDi(p, 1);
  ok(g2 - g1 <= 4, `velocità cambiata a 30× a gara in corso: la gara resta a 1× (${g1} → ${g2} giri in 20 s)`);
  await stopSe(p);
  await p.click('#start');
  await p.clock.runFor(20000);
  const g3 = await giriDi(p, 1);
  ok(g3 >= 40, `la gara dopo va a 30×: ${g3} giri in 20 s`);
  await stopSe(p);
  await p.selectOption('#opt-sim-speed', '1');

  console.log('\n== SIMULAZIONE: I GUIDATORI DALLA PROSSIMA GARA ==');
  ok(!(await p.locator('#addDriver').isDisabled()), 'simulazione collegata con 2 guidatori: se ne può aggiungere un terzo (la pista finta ne regge 8)');
  ok(await p.locator('#slotNote').isHidden(), 'e nessun «Sei al massimo: questa pista gestisce 2 posti»');
  await p.click('#start');
  await p.clock.runFor(3000);
  if (!(await p.locator('#addDriver').isDisabled())) await p.click('#addDriver');
  ok(await p.locator('.slotrow .num', { hasText: 'Auto 3' }).count() === 1, 'aggiunto «Auto 3» a gara in corso');
  await p.clock.runFor(30000);
  ok((await giriDi(p, 3)) === 0 && (await giriDi(p, 1)) > 0, 'in questa gara l\'auto 3 non corre: ' + await giriDi(p, 3) + ' giri (auto 1: ' + await giriDi(p, 1) + ')');
  await stopSe(p);
  await p.click('#start');
  await p.clock.runFor(30000);
  ok((await giriDi(p, 3)) > 0, 'dalla gara dopo corre anche lei: ' + await giriDi(p, 3) + ' giri');
  await stopSe(p);
  /* Tolto un guidatore: dalla gara dopo la pista finta non lo simula più (prima
     i suoi giri lo facevano ricomparire). */
  await p.locator('.slotrow', { hasText: 'Auto 2' }).locator('button.del').click();
  ok(await p.locator('.slotrow .num', { hasText: 'Auto 2' }).count() === 0, 'tolto «Auto 2»');
  await p.click('#start');
  await p.clock.runFor(30000);
  ok(await p.locator('.slotrow .num', { hasText: 'Auto 2' }).count() === 0 && (await giriDi(p, 3)) > 0,
     'la gara dopo: l\'auto 2 non ricompare, l\'auto 3 corre');
  await stopSe(p);
  /* ⭐ Tolto a gara IN CORSO: esce subito. Prima al suo giro dopo il motore lo
     ricreava (elenco di nuovo con lui, preferenze senza), e alla gara dopo
     restava una riga ferma a zero giri. */
  const elenco = (p) => p.evaluate(() => [...document.querySelectorAll('.slotrow .num')].map((e) => e.textContent.trim()));
  const salvati = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('cronometro.cfg')).slots);
  /* Il nome a video di ogni riga (senza nome, «Auto N»). */
  const righe = (p) => p.evaluate(() => [...document.querySelectorAll('#board tr .nome')].map((e) => e.textContent.trim()));
  await p.click('#start');
  await p.clock.runFor(20000);
  await p.locator('.slotrow', { hasText: 'Auto 3' }).locator('button.del').click();
  await p.clock.runFor(30000);
  ok(!(await elenco(p)).includes('Auto 3') && !(await righe(p)).includes('Auto 3'),
     'tolta «Auto 3» a gara in corso: non ricompare, né fra i guidatori né in classifica (' + (await elenco(p)).join(', ') + ')');
  ok(JSON.stringify(await salvati(p)) === '[1]', 'e l\'elenco salvato è lo stesso: ' + JSON.stringify(await salvati(p)));
  await stopSe(p);
  await p.click('#start');
  await p.clock.runFor(20000);
  ok(JSON.stringify(await righe(p)) === '["Auto 1"]', 'la gara dopo: in classifica solo l\'auto 1, nessuna riga ferma: ' + JSON.stringify(await righe(p)));
  /* Rimessa a gara in corso: corre dalla gara dopo, come chi si aggiunge. */
  await p.click('#addDriver');
  await p.clock.runFor(20000);
  const nuova = (await elenco(p)).find((x) => x !== 'Auto 1');
  ok(nuova && (await giriDi(p, +nuova.slice(5))) === 0, `aggiunta «${nuova}» a gara in corso: non corre ancora (${nuova && await giriDi(p, +nuova.slice(5))} giri)`);
  await stopSe(p);
  await p.close();

  console.log('\n== SIMULAZIONE: FRA UNA MANCHE E L\'ALTRA NON CAMBIA NIENTE ==');
  /* Una serie di manche è una gara sola: seme e velocità cambiati fra le manche
     valgono dalla gara dopo la serie, non dalla manche dopo (le auto finte
     ripartono da dove erano, col loro ritmo). */
  p = await apri({ sys: 'sim', mode: 'manche', laps: 20, tts: false, slots: [1, 2],
                   manche: { n: 2, durataMs: 30000, intervalloMs: 30000 }, opts: { sim: { semaforo: 0, speed: 1 } } });
  await p.click('#connect');
  await p.clock.runFor(200);
  await p.clock.pauseAt((await p.evaluate(() => Date.now())) + 500);
  await p.click('#start');
  await p.clock.runFor(32000);                       // la prima manche scade
  const guida = (await p.locator('#guida').innerText()).replace(/\s+/g, ' ');
  ok(/manche 2/i.test(guida), 'fra le manche: ' + guida);
  await p.selectOption('#opt-sim-speed', '30');
  await p.fill('#opt-sim-seed', '4242');
  await p.locator('#opt-sim-seed').dispatchEvent('change');
  await p.click('#start');                           // la manche 2
  await p.clock.runFor(20000);
  const dopo = await giriDi(p, 1);
  ok(dopo != null && dopo <= 10, `velocità cambiata fra le manche: la manche 2 resta a 1× (${dopo} giri dopo 50 s di gara)`);
  ok(!/seme 4242/.test(await logTxt(p)), 'e la simulazione non ha preso il seme nuovo a metà serie');
  await p.close();

  console.log('\n== SIMULAZIONE: UN GUIDATORE TOLTO FRA LE MANCHE ==');
  p = await apri({ sys: 'sim', mode: 'manche', laps: 20, tts: false, slots: [1, 2],
                   manche: { n: 2, durataMs: 30000, intervalloMs: 30000 }, opts: { sim: { semaforo: 0, speed: 1 } } });
  p.on('dialog', (x) => x.accept());
  await p.click('#connect');
  await p.clock.runFor(200);
  await p.clock.pauseAt((await p.evaluate(() => Date.now())) + 500);
  await p.click('#start');
  await p.clock.runFor(32000);                       // la prima manche scade
  await p.locator('.slotrow', { hasText: 'Auto 2' }).locator('button.del').click();
  await p.click('#start');                           // la manche 2
  await p.clock.runFor(25000);
  ok(!(await elenco(p)).includes('Auto 2') && !(await righe(p)).includes('Auto 2'),
     'tolta «Auto 2» fra le manche: alla manche dopo non ricompare (' + (await righe(p)).join(', ') + ')');
  await p.close();

  console.log('\n== ERRORI JS ==');
  const veri = errors.filter(e => !/Failed to load resource/.test(e));
  ok(veri.length === 0, 'nessun errore JS' + (veri.length ? ': ' + veri.slice(0, 3).join(' / ') : ''));
  await ctx.close();
  await browser.close();
  console.log(fail ? `\n❌ ${fail} controlli falliti` : '\n✅ TUTTO OK');
  process.exit(fail ? 1 : 0);
})();

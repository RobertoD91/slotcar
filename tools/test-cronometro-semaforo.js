/* Test end-to-end del semaforo del Cronometro web, con la simulazione.
 *
 *   cd web && python3 -m http.server 8099 &
 *   NODE_PATH=/opt/node22/lib/node_modules node tools/test-cronometro-semaforo.js
 *
 * I tempi del semaforo hanno i loro test da riga di comando (race.test.js, con
 * un orologio finto). Qui si guarda quello che lì non si vede: le luci a video,
 * i suoni, la voce, l'annullo, il movimento ridotto, la pagina stretta, i due
 * temi e le lingue. Il tempo lo comanda `page.clock`: le luci si accendono
 * esattamente quando devono, senza aspettare secondi veri.
 *
 * Due finti che contano:
 *   - un AudioContext che resta «sospeso» finché `resume()` non arriva dentro un
 *     tocco VERO, come su iPhone e iPad: un `page.click()` di Playwright è un
 *     tocco vero, un `.click()` da programma no. Registra ogni oscillatore che
 *     parte (frequenza, forma, istante). ⚠️ «Dentro un tocco» si guarda
 *     sull'evento che si sta servendo (`window.event.isTrusted`), non con
 *     `navigator.userActivation.isActive`: Playwright dà l'attivazione a ogni
 *     `goto`, e per qualche secondo dopo il caricamento vale «attiva» anche
 *     senza nessun tocco — il test del `.click()` da programma passava per finta.
 *     E come i browser veri si avvia DOPO, non nell'istante della ripresa
 *     (`resume()` è asincrono): il primo bip, nello stesso tocco, non va perso;
 *   - una sintesi vocale che registra le frasi. Suoni e frasi hanno un contatore
 *     in comune, per sapere chi è arrivato prima.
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
const SEED = 20260728;                           // il seme predefinito della simulazione

/* Gira NELLA PAGINA (addInitScript la serializza): `cfg` arriva come argomento,
   non per chiusura. */
function finti(cfg) {
  {
    window.__osc = []; window.__seq = 0; window.__detto = []; window.__resume = 0;
    class Param { constructor(v) { this.value = v; } setValueAtTime(v) { this.value = v; return this; }
      linearRampToValueAtTime() { return this; } exponentialRampToValueAtTime() { return this; } }
    class Nodo { connect() {} disconnect() {} }
    class AC {
      constructor() { this.state = 'suspended'; this.sampleRate = 44100; this.destination = new Nodo(); window.__ac = this; }
      get currentTime() { return performance.now() / 1000; }
      resume() {
        window.__resume++;
        const e = window.event;
        if (e && e.isTrusted && /^(click|keydown|touchend|pointerup|mouseup|change)$/.test(e.type)) {
          return Promise.resolve().then(() => { this.state = 'running'; });
        }
        return new Promise(() => {});        // fuori da un tocco: non risponde mai
      }
      createGain() { const n = new Nodo(); n.gain = new Param(1); return n; }
      createOscillator() {
        const n = new Nodo(); n.type = 'sine'; n.frequency = new Param(440);
        n.start = () => window.__osc.push({ f: n.frequency.value, tipo: n.type, t: Date.now(), seq: ++window.__seq });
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
    if (!sessionStorage.getItem('__pulito')) {
      localStorage.clear();
      localStorage.setItem('lang', 'it');
      localStorage.setItem('cronometro.cfg', JSON.stringify(cfg));
      sessionStorage.setItem('__pulito', '1');
    }
  }
}

(async () => {
  const browser = await chromium.launch();
  V.segui(browser);
  const errors = [];
  const nuovaPagina = async (ctx, cfg) => {
    const p = await ctx.newPage();
    p.on('pageerror', e => errors.push(String(e)));
    p.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await p.addInitScript(finti, cfg);
    await p.clock.install();
    await p.goto(BASE + '/cronometro/', { waitUntil: 'networkidle' });
    return p;
  };
  const CFG = { sys: 'sim', mode: 'gp', laps: 3, tts: true, slots: [1, 2, 3, 4] };

  const ctx = await browser.newContext({ viewport: { width: 1024, height: 900 } });
  const page = await nuovaPagina(ctx, CFG);
  const txt = s => page.locator(s).innerText();
  const stato = () => txt('#stateVal');
  const osc = () => page.evaluate(() => window.__osc.slice());
  const detto = () => page.evaluate(() => window.__detto.slice());
  const logTxt = () => page.evaluate(() => document.getElementById('log').textContent);
  const lampade = () => page.evaluate(() => [...document.querySelectorAll('#luci .lamp')].map(l => ({
    on: l.classList.contains('on'), vis: getComputedStyle(l).visibility, bg: getComputedStyle(l).backgroundColor,
    anim: getComputedStyle(l).animationName })));
  const ferma = async () => { await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 500); };
  const giri = () => page.evaluate(() => [...document.querySelectorAll('#board tr')].map(tr => +tr.children[2].textContent));

  console.log('\n== L\'OPZIONE «SEMAFORO» DELLA SIMULAZIONE ==');
  const valori = await page.evaluate(() => [...document.querySelectorAll('#opt-sim-semaforo option')].map(o => o.value));
  ok(valori.slice().sort().join() === '0,2,3,5,f1', 'F1, 2 s, 3 s, 5 s e «Subito»: ' + valori.join(', '));
  ok((await page.inputValue('#opt-sim-semaforo')) === 'f1', 'predefinito: F1');
  ok(/F1/.test(await page.locator('#opt-sim-semaforo option[value="f1"]').innerText()) &&
     /Subito/.test(await page.locator('#opt-sim-semaforo option[value="0"]').innerText()), 'con i loro nomi');
  ok(await page.locator('#snd').isChecked(), 'i suoni sono accesi di serie');

  console.log('\n== VIA!: CINQUE LUCI, ATTESA, SPEGNIMENTO ==');
  await page.click('#connect');                  // un tocco vero: accende audio e voce
  await page.clock.runFor(200);
  ok(await page.evaluate(() => window.__ac && window.__ac.state === 'running'), 'il primo tocco (Connetti) accende l\'audio');
  await ferma();
  const panelIdle = await page.evaluate(() => document.getElementById('clockPanel').getBoundingClientRect().height);
  const viaMs = await page.evaluate((seed) =>
    SISTEMI.semaforo.piano('f1', SIM.mulberry32((seed ^ SIM.MESCOLA_SEM) >>> 0)).viaMs, SEED);
  ok(viaMs >= 4500 && viaMs <= 6500, 'il via atteso, dal seme: ' + viaMs + ' ms');
  await page.click('#start');
  ok(/Pronti/.test(await stato()), 'subito «Pronti…»: ' + await stato());
  let l = await lampade();
  ok(await page.locator('#luci').isVisible() && l.length === 5 && l.filter(x => x.on).length === 1,
     'la barra con 5 luci, la prima accesa');
  ok(l[0].anim === 'accendi', 'che si accende con l\'animazione: ' + l[0].anim);
  let o = await osc();
  ok(o.length === 1 && o[0].f === 660 && o[0].tipo === 'square', 'un bip a 660 Hz, onda quadra: ' + JSON.stringify(o));
  ok((await txt('#clock')) === '0:00.00', 'le cifre ci sono ancora: ' + await txt('#clock'));
  ok(await page.evaluate(() => getComputedStyle(document.getElementById('clock')).opacity) === '0', 'ma trasparenti');
  ok(await page.locator('#start').isDisabled() && await page.locator('#pause').isDisabled() &&
     !(await page.locator('#stop').isDisabled()), 'Via e Pausa spenti, Stop acceso (annulla)');
  /* Dalla 0.8.1 il semaforo è una banda sopra la striscia: «Semaforo» sulla
     banda; l'etichetta del tempo (solo per il lettore di schermo) tace, come le
     cifre. */
  ok(/Semaforo/i.test(await txt('#semLbl')) && (await page.getAttribute('#clockLbl', 'hidden')) !== null,
     'l\'etichetta della banda dice «Semaforo», quella del tempo tace');
  const banda = await page.evaluate(() => {
    const b = document.getElementById('clockFace').getBoundingClientRect(), d = document.getElementById('dock').getBoundingClientRect();
    const s = document.getElementById('clockPanel').getBoundingClientRect();
    return { basso: b.bottom, dock: d.top, copre: b.top <= s.top + 1 && b.bottom >= s.bottom - 1, alta: b.height };
  });
  ok(banda.copre && banda.basso <= banda.dock, `la banda copre la striscia (alta ${Math.round(banda.alta)} px) e non arriva alla barra dei comandi (${Math.round(banda.basso)} ≤ ${Math.round(banda.dock)})`);
  ok((await page.getAttribute('#luci', 'aria-label')) === 'Semaforo: 1 luce accesa su 5' &&
     (await page.locator('#semSr').textContent()) === 'Semaforo: 1 luce accesa su 5' &&
     (await page.getAttribute('#clock', 'aria-hidden')) === 'true', 'il lettore di schermo: «Semaforo: 1 luce accesa su 5»');
  ok(await page.locator('#raceNote').isHidden(), 'niente più riga blu «via fra N s»');
  for (let k = 2; k <= 5; k++) await page.clock.runFor(1000);
  l = await lampade();
  o = await osc();
  ok(l.filter(x => x.on).length === 5, 'dopo 4 s: cinque luci accese');
  ok(o.length === 5 && o.every(x => x.f === 660), 'e cinque bip a 660 Hz');
  ok(o.every((x, i) => x.t - o[0].t === i * 1000), 'uno al secondo: ' + o.map(x => x.t - o[0].t).join(', '));
  ok((await page.getAttribute('#luci', 'aria-label')) === 'Semaforo: 5 luci accese su 5', 'aria: 5 su 5');
  await page.clock.runFor(viaMs - 4000 - 1);
  l = await lampade();
  ok(l.filter(x => x.on).length === 5 && !(await osc()).some(x => x.f === 1320) && /Pronti/.test(await stato()),
     'un millisecondo prima del via: ancora cinque rosse, nessun suono di via, «Pronti…»');
  await page.evaluate(() => { window.__detto = []; });
  await page.clock.runFor(1);
  l = await lampade();
  ok(await page.evaluate(() => document.getElementById('clockFace').classList.contains('go')), 'al via la barra diventa verde');
  ok(l.every(x => x.vis === 'hidden'), 'le luci spariscono tutte insieme');
  ok(await page.locator('.semvia').isVisible() && (await txt('.semvia')) === 'VIA!', 'con «VIA!» dentro: ' + await txt('.semvia'));
  o = await osc();
  const via = o.filter(x => x.f === 1320);
  ok(via.length === 1 && via[0].tipo === 'square', 'UN suono di via a 1320 Hz');
  ok(/In gara/.test(await stato()), 'stato: ' + await stato());
  await page.clock.runFor(10);
  const d = await detto();
  const fraseVia = d.find(x => /^Via!/.test(x.testo));
  ok(fraseVia && fraseVia.testo === 'Via!, gara a 3 giri', 'la voce: «' + (fraseVia && fraseVia.testo) + '»');
  ok(fraseVia && fraseVia.seq > via[0].seq, 'dopo il suono del via, non prima');
  await page.clock.runFor(1000);
  ok(await page.locator('#luci').isHidden() && (await page.getAttribute('#clockLbl', 'hidden')) === null, 'dopo 1 s la barra se ne va');
  ok(await page.evaluate(() => getComputedStyle(document.getElementById('clock')).opacity) === '1' &&
     (await txt('#clock')) !== '0:00.00', 'e resta l\'orologio, già in corsa: ' + await txt('#clock'));
  ok(!(await page.getAttribute('#clock', 'aria-hidden')), 'di nuovo leggibile dal lettore di schermo');
  const panelGo = await page.evaluate(() => document.getElementById('clockPanel').getBoundingClientRect().height);
  ok(Math.abs(panelGo - panelIdle) <= 2, 'la pagina non salta: pannello ' + panelIdle + ' → ' + panelGo + ' px');

  console.log('\n== STOP DURANTE LE LUCI: PARTENZA ANNULLATA ==');
  await page.click('#stop');                       // chiude la gara in corso
  await page.clock.runFor(300);
  await ferma();
  await page.evaluate(() => { window.__osc = []; window.__detto = []; });
  await page.click('#start');
  await page.clock.runFor(2500);
  await page.click('#stop');
  l = await lampade();
  const ambra = await page.evaluate(() => {
    const p = document.createElement('i'); p.style.background = 'var(--sem-amber)'; document.body.appendChild(p);
    const c = getComputedStyle(p).backgroundColor; p.remove(); return c;
  });
  ok(await page.evaluate(() => document.getElementById('clockFace').classList.contains('ann')), 'la barra passa all\'annullo');
  ok(l.length === 5 && l.every(x => x.bg === ambra), 'tutte e cinque le luci ambra');
  ok(l.every(x => x.anim === 'lampeggio'), 'che lampeggiano: ' + l[0].anim);
  o = await osc();
  ok(o.some(x => x.f === 440 && x.tipo === 'triangle') && o.some(x => x.f === 330 && x.tipo === 'triangle'),
     'due toni che scendono, 440 e 330 Hz: ' + o.filter(x => x.tipo === 'triangle').map(x => x.f).join(', '));
  ok(/Interrotta/.test(await stato()), 'stato: ' + await stato());
  await page.clock.runFor(10);
  ok((await detto()).some(x => x.testo === 'Partenza annullata'), 'la voce: «Partenza annullata»');
  ok(!(await page.locator('#start').isDisabled()), '«Via!» di nuovo acceso');
  ok(/Partenza annullata/.test(await txt('#raceNote')), 'e la riga blu: ' + await txt('#raceNote'));
  await page.clock.runFor(10000);
  ok(/Interrotta/.test(await stato()) && (await giri()).every(x => x === 0), 'dopo 10 s: nessun via, nessun giro');
  ok(await page.locator('#luci').isHidden(), 'e le luci se ne sono andate');

  console.log('\n== UN ALTRO VIA SUBITO DOPO L\'ANNULLO: LA RIGA SE NE VA ==');
  /* La riga «Partenza annullata.» vale fino alla partenza dopo. Prima restava i
     suoi 12 s anche con un semaforo nuovo acceso, e poi sopra una gara in corso. */
  await page.click('#start');
  await page.clock.runFor(2500);
  await page.click('#stop');
  ok(/Partenza annullata/.test(await txt('#raceNote')), 'annullo: «' + await txt('#raceNote') + '»');
  await page.clock.runFor(1500);
  await page.click('#start');
  await page.clock.runFor(100);
  ok(/Pronti/.test(await stato()) && await page.locator('#raceNote').isHidden(),
     'Via! di nuovo dopo 1,5 s: alla prima luce la riga se ne va');
  await page.clock.runFor(7000);
  ok(/In gara/.test(await stato()) && await page.locator('#raceNote').isHidden(),
     'e non torna dopo il via: ' + await stato());
  await page.click('#stop');
  await page.clock.runFor(300);

  console.log('\n== AZZERA DURANTE LE LUCI: SPARISCONO IN SILENZIO ==');
  await page.evaluate(() => { window.__osc = []; window.__detto = []; });
  await page.click('#start');
  await page.clock.runFor(1500);
  await page.click('#reset');
  ok(/In attesa/.test(await stato()), 'stato: ' + await stato());
  ok(await page.locator('#luci').isHidden(), 'le luci spariscono subito');
  await page.clock.runFor(10);
  ok(!(await osc()).some(x => x.tipo === 'triangle'), 'nessun tono di annullo');
  ok(!(await detto()).some(x => /annullata/.test(x.testo)), 'e nessuna voce');
  await page.clock.runFor(10000);
  ok(/In attesa/.test(await stato()) && (await giri()).every(x => x === 0), 'dopo 10 s ancora in attesa, nessun giro');

  console.log('\n== LA PAGINA IN SECONDO PIANO DURANTE LE LUCI ==');
  await page.click('#start');
  await page.clock.runFor(1200);
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  ok(/Interrotta/.test(await stato()), 'partenza annullata: ' + await stato());
  ok(/secondo piano/.test(await logTxt()), 'e il registro dice perché');
  await page.evaluate(() => { delete document.hidden; });
  await page.clock.runFor(10000);
  ok(/Interrotta/.test(await stato()), 'nessun via dopo');

  console.log('\n== LINGUE DURANTE LE LUCI ==');
  await page.click('#start');
  await page.clock.runFor(2000);
  const RAW = /\b(sem|info|btn|state|tts|snd|log)\.[a-zA-Z]/;
  for (const lingua of ['en', 'es', 'fr', 'de', 'it']) {
    await page.selectOption('#lang', lingua);
    const pannello = await page.locator('#clockPanel').innerText();
    const aria = await page.getAttribute('#luci', 'aria-label');
    const accese = (await lampade()).filter(x => x.on).length;
    ok(!RAW.test(pannello + ' ' + aria + ' ' + await txt('#stop')) && accese === 3,
       `${lingua}: «${pannello.replace(/\s+/g, ' ').trim()}» · «${aria}» · 3 luci accese (${accese})`);
  }
  await page.click('#reset');

  console.log('\n== SCHERMI E TEMI ==');
  for (const [w, h] of [[320, 700], [360, 640], [768, 1024], [1024, 768]]) {
    await page.setViewportSize({ width: w, height: h });
    /* ⚠️ Le misure del tabellone le rifà un requestAnimationFrame chiesto dal
       `resize` e dal ResizeObserver, che arrivano col tempo VERO; ma
       page.clock ferma anche requestAnimationFrame, che parte solo quando
       l'orologio finto avanza. Quindi: aspettare il tempo vero perché arrivino,
       poi far avanzare l'orologio, due volte (la prima misura cambia l'orologio,
       e il ResizeObserver ne chiede un'altra). Con un solo runFor(50) subito,
       «prima» a volte era misurato con le cifre dello schermo precedente. */
    for (let k = 0; k < 2; k++) { await page.waitForTimeout(150); await page.clock.runFor(50); }
    const prima = await page.evaluate(() => document.getElementById('clockPanel').getBoundingClientRect().height);
    await page.click('#start');
    await page.clock.runFor(4000);
    const m = await page.evaluate(() => {
      const b = document.getElementById('luci').getBoundingClientRect();
      const dentro = [...document.querySelectorAll('#luci .lamp')].every(x => {
        const r = x.getBoundingClientRect();
        return r.left >= b.left - 0.5 && r.right <= b.right + 0.5 && r.top >= b.top - 0.5 && r.bottom <= b.bottom + 0.5 && r.width > 10;
      });
      return { sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth,
               h: document.getElementById('clockPanel').getBoundingClientRect().height, dentro,
               sotto: document.getElementById('clockFace').getBoundingClientRect().bottom <= document.getElementById('dock').getBoundingClientRect().top,
               lato: document.querySelector('#luci .lamp').getBoundingClientRect().width };
    });
    ok(m.sw <= m.cw, `${w}×${h}: la pagina non scorre di lato (${m.sw}/${m.cw})`);
    ok(Math.abs(m.h - prima) <= 2, `${w}×${h}: il pannello non cambia altezza (${prima} → ${m.h})`);
    ok(m.dentro, `${w}×${h}: le cinque luci stanno dentro la barra (lato ${Math.round(m.lato)} px)`);
    ok(m.sotto, `${w}×${h}: la banda non copre la barra dei comandi`);
    await page.click('#reset');
  }
  await page.setViewportSize({ width: 1024, height: 900 });
  await page.click('#start');
  await page.clock.runFor(1000);
  for (const tema of ['light', 'dark']) {
    const c = await page.evaluate((tema) => {
      document.documentElement.setAttribute('data-theme', tema);
      const sonda = (v) => { const p = document.createElement('i'); p.style.background = 'var(' + v + ')'; document.body.appendChild(p);
        const c = getComputedStyle(p).backgroundColor; p.remove(); return c; };
      const rgb = (s) => s.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number);
      const lum = (s) => { const [r, g, b] = rgb(s).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
        return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
      const on = getComputedStyle(document.querySelector('#luci .lamp.on')).backgroundColor;
      const off = getComputedStyle(document.querySelector('#luci .lamp:not(.on)')).backgroundColor;
      const a = lum(on), b = lum(off);
      return { on, off, rosso: sonda('--sem-red'), box: getComputedStyle(document.getElementById('luci')).backgroundColor,
               sondaBox: sonda('--sem-box'), contrasto: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) };
    }, tema);
    ok(c.on === c.rosso && c.box === c.sondaBox, `${tema}: luce accesa e barra dai token di ui.css (${c.on}, ${c.box})`);
    ok(c.contrasto >= 3, `${tema}: accesa contro spenta ${c.contrasto.toFixed(2)}:1 (almeno 3:1)`);
  }
  await page.evaluate(() => document.documentElement.removeAttribute('data-theme'));
  await page.click('#reset');
  await page.close();

  console.log('\n== SUONI SPENTI ==');
  const ps = await nuovaPagina(ctx, CFG);
  await ps.click('#snd');                          // spegne
  ok(!(await ps.locator('#snd').isChecked()), 'tolta la spunta a «Suoni»');
  await ps.click('#connect');
  await ps.clock.pauseAt((await ps.evaluate(() => Date.now())) + 500);
  await ps.click('#start');
  await ps.clock.runFor(8000);
  ok((await ps.evaluate(() => window.__osc.length)) === 0, 'una partenza intera senza un oscillatore');
  ok(/In gara/.test(await ps.locator('#stateVal').innerText()), 'e la gara parte lo stesso');
  await ps.reload({ waitUntil: 'networkidle' });
  ok(!(await ps.locator('#snd').isChecked()), 'la scelta resta dopo la ricarica');
  await ps.close();

  console.log('\n== SENZA UN TOCCO VERO I SUONI NON PARTONO, E LO DICE UNA VOLTA ==');
  const pp = await nuovaPagina(ctx, CFG);
  await pp.evaluate(() => document.getElementById('connect').click());
  await pp.clock.runFor(200);
  await pp.clock.pauseAt((await pp.evaluate(() => Date.now())) + 500);
  await pp.evaluate(() => document.getElementById('start').click());
  await pp.clock.runFor(8000);
  const ppl = await pp.evaluate(() => document.getElementById('log').textContent);
  ok(await pp.evaluate(() => !window.__ac || window.__ac.state !== 'running'),
     'l\'audio resta spento: un click da programma non lo accende');
  ok((await pp.evaluate(() => window.__osc.length)) === 0, 'nessun oscillatore suonato');
  ok((ppl.match(/suoni: il browser li tiene spenti/g) || []).length === 1, 'e il registro lo dice una volta sola (cinque luci e un via)');
  ok(/In gara/.test(await pp.locator('#stateVal').innerText()), 'la gara parte comunque');
  /* E il primo tocco vero è «Via!» stesso: la ripresa è ancora in corso quando
     parte la prima luce, nello stesso tocco, e quel bip non va perso. */
  await pp.evaluate(() => document.getElementById('stop').click());     // da programma: non sblocca
  await pp.evaluate(() => { window.__osc = []; });
  ok(await pp.evaluate(() => !window.__ac || window.__ac.state !== 'running'), 'audio ancora spento prima del tocco');
  await pp.click('#start');
  ok((await pp.evaluate(() => window.__osc.map(x => x.f))).join() === '660',
     'primo tocco vero su «Via!»: il bip della prima luce c\'è, anche col contesto che si sta avviando');
  await pp.clock.runFor(10);
  ok(await pp.evaluate(() => window.__ac && window.__ac.state === 'running'), 'e da lì l\'audio è acceso');
  await pp.clock.runFor(1000);
  ok((await pp.evaluate(() => window.__osc.length)) === 2, 'la seconda luce suona');
  ok(((await pp.evaluate(() => document.getElementById('log').textContent)).match(/suoni: il browser/g) || []).length === 1,
     'e la riga del registro non si ripete');
  await pp.close();

  console.log('\n== MOVIMENTO RIDOTTO ==');
  const pr = await nuovaPagina(ctx, CFG);
  await pr.emulateMedia({ reducedMotion: 'reduce' });
  await pr.click('#connect');
  await pr.clock.pauseAt((await pr.evaluate(() => Date.now())) + 500);
  await pr.click('#start');
  await pr.clock.runFor(1000);
  let rm = await pr.evaluate(() => ({ anim: getComputedStyle(document.querySelector('#luci .lamp.on')).animationName,
                                       tutte: document.getAnimations().length }));
  ok(rm.anim === 'none', 'niente ingrandimento sulla luce accesa: ' + rm.anim);
  ok(rm.tutte === 0, 'nessuna animazione in pagina durante le luci: ' + rm.tutte);
  await pr.click('#stop');
  rm = await pr.evaluate(() => ({ anim: getComputedStyle(document.querySelector('#luci .lamp')).animationName,
                                   tutte: document.getAnimations().length }));
  ok(rm.anim === 'none' && rm.tutte === 0, 'all\'annullo l\'ambra resta fissa, senza lampeggi');
  await pr.clock.runFor(1300);
  ok(await pr.locator('#luci').isVisible(), 'e resta un po\' di più (1,5 s): a 1,3 s c\'è ancora');
  await pr.clock.runFor(300);
  ok(await pr.locator('#luci').isHidden(), 'a 1,6 s se n\'è andata');
  await pr.close();

  console.log('\n== COLORI FORZATI (CONTRASTO ELEVATO) ==');
  /* Con i colori forzati il browser darebbe a barra e lampade il colore di fondo
     del tema: accesa e spenta uguali, e con le cifre trasparenti il pannello
     restava vuoto per tutta la partenza. Il semaforo tiene i suoi colori. */
  const pf = await nuovaPagina(ctx, CFG);
  await pf.emulateMedia({ forcedColors: 'active' });
  ok(await pf.evaluate(() => matchMedia('(forced-colors: active)').matches), 'colori forzati attivi');
  await pf.click('#connect');
  await pf.clock.pauseAt((await pf.evaluate(() => Date.now())) + 500);
  await pf.click('#start');
  await pf.clock.runFor(2200);
  const fc = await pf.evaluate(() => {
    const sonda = (v) => { const p = document.createElement('i'); p.style.background = 'var(' + v + ')';
      p.style.forcedColorAdjust = 'none'; document.body.appendChild(p);
      const c = getComputedStyle(p).backgroundColor; p.remove(); return c; };
    const l = [...document.querySelectorAll('#luci .lamp')];
    return { on: l.filter(x => x.classList.contains('on')).map(x => getComputedStyle(x).backgroundColor),
             off: l.filter(x => !x.classList.contains('on')).map(x => getComputedStyle(x).backgroundColor),
             box: getComputedStyle(document.getElementById('luci')).backgroundColor,
             rosso: sonda('--sem-red'), spenta: sonda('--sem-off'), sbox: sonda('--sem-box') };
  });
  ok(fc.on.length === 3 && fc.off.length === 2, 'tre accese e due spente');
  ok(fc.on.every(c => c === fc.rosso) && fc.off.every(c => c === fc.spenta),
     'accesa e spenta coi loro colori, diversi: ' + fc.on[0] + ' / ' + fc.off[0]);
  ok(fc.box === fc.sbox, 'e la barra resta scura: ' + fc.box);
  await pf.clock.runFor(6000);
  ok(await pf.evaluate(() => document.getElementById('clockFace').classList.contains('go')) ||
     /In gara/.test(await pf.locator('#stateVal').innerText()), 'e il via arriva come sempre');
  await pf.close();

  console.log('\n== LA SCELTA DEL SEMAFORO VALE DALLA GARA SUBITO DOPO (0.9.1) ==');
  /* Il difetto della 0.9.0, provato dall'utente il 30/12/2026: cambiata la
     tendina «Semaforo» a simulazione collegata, la gara dopo partiva ancora col
     semaforo di prima; il nuovo arrivava solo con una simulazione nuova
     (Disconnetti e Connetti, o la pagina riaperta). Il sistema leggeva la scelta
     una volta sola, quando nasceva. Qui ci si collega con F1 e si cambia la
     scelta a simulazione collegata, gara dopo gara, senza mai ricollegarsi. */
  const pz = await nuovaPagina(ctx, CFG);
  const luciZ = () => pz.locator('#luci .lamp').count();
  const statoZ = () => pz.locator('#stateVal').innerText();
  const stopZ = async () => { if (!(await pz.locator('#stop').isDisabled())) await pz.click('#stop'); };
  const fermaZ = async () => { await pz.clock.pauseAt((await pz.evaluate(() => Date.now())) + 500); };
  await pz.click('#connect');
  await pz.clock.runFor(200);
  await fermaZ();
  ok(/Disconnetti/.test(await pz.locator('#connect').innerText()), 'simulazione collegata, semaforo F1');
  /* Una gara con F1, per essere sicuri che quella di prima ci fosse. */
  await pz.click('#start');
  ok((await luciZ()) === 5, 'F1: cinque luci');
  await stopZ();                           // annulla la partenza
  await pz.clock.runFor(2000);
  await pz.selectOption('#opt-sim-semaforo', '2');
  await pz.click('#start');
  ok((await luciZ()) === 2, 'scelto «2 s» a simulazione collegata: la gara subito dopo ha DUE luci (' + (await luciZ()) + ')');
  await pz.clock.runFor(1999);
  ok(/Pronti/.test(await statoZ()), 'a 1,999 s ancora «Pronti…»');
  await pz.clock.runFor(1);
  ok(/In gara/.test(await statoZ()), 'e il via a 2 s esatti: ' + await statoZ());
  await stopZ();
  await pz.clock.runFor(300);
  await pz.selectOption('#opt-sim-semaforo', '5');
  await pz.click('#start');
  ok((await luciZ()) === 5, '«5 s»: cinque luci');
  /* Cambiata DURANTE le luci: quella partenza resta com'è, la scelta nuova vale
     dalla prossima. */
  await pz.selectOption('#opt-sim-semaforo', '3');
  await pz.clock.runFor(4999);
  ok((await luciZ()) === 5 && /Pronti/.test(await statoZ()), 'cambiata in «3 s» durante le luci: la partenza in corso resta quella da 5 s');
  await pz.clock.runFor(1);
  ok(/In gara/.test(await statoZ()), 'via a 5 s: ' + await statoZ());
  await stopZ();
  await pz.clock.runFor(300);
  await pz.click('#start');
  ok((await luciZ()) === 3, 'e la gara dopo ha le TRE luci scelte durante quella di prima');
  await stopZ();
  await pz.clock.runFor(2000);
  /* «Subito»: il via lo dà il motore, senza luci (caps.startSequence cambia). */
  await pz.selectOption('#opt-sim-semaforo', '0');
  await pz.evaluate(() => { window.__osc = []; });
  await pz.click('#start');
  ok(/In gara/.test(await statoZ()) && await pz.locator('#luci').isHidden(),
     '«Subito» a simulazione collegata: in gara al tocco, senza luci: ' + await statoZ());
  ok((await pz.evaluate(() => window.__osc.length)) === 0, 'e senza bip');
  await pz.clock.runFor(30000);
  ok((await pz.evaluate(() => [...document.querySelectorAll('#board tr')].map(tr => +tr.children[2].textContent))).some(x => x > 0),
     'e la gara corre: arrivano i giri');
  await stopZ();
  await pz.clock.runFor(300);
  /* E da «Subito» di nuovo alle luci, sempre senza ricollegarsi. */
  await pz.selectOption('#opt-sim-semaforo', 'f1');
  await pz.click('#start');
  ok(/Pronti/.test(await statoZ()) && (await luciZ()) === 5, 'da «Subito» a F1: di nuovo «Pronti…» e cinque luci');
  await stopZ();
  await pz.close();
  await ctx.close();

  console.log('\n== ERRORI JS ==');
  const veri = errors.filter(e => !/Failed to load resource/.test(e));
  ok(veri.length === 0, 'nessun errore JS' + (veri.length ? ': ' + veri.slice(0, 3).join(' / ') : ''));

  await browser.close();
  console.log(fail ? `\n❌ ${fail} controlli falliti` : '\n✅ TUTTO OK');
  process.exit(fail ? 1 : 0);
})();

/* Test end-to-end del Cronometro web: fa correre una gara vera nel browser,
 * usando il sistema "simulazione" a velocità accelerata. Nessun hardware.
 *
 *   cd web && python3 -m http.server 8099 &
 *   NODE_PATH=/opt/node22/lib/node_modules node tools/test-cronometro.js
 *
 * Il motore ha già i suoi test da riga di comando (web/cronometro/race.test.js):
 * qui si controlla quello che quelli non vedono — interfaccia, traduzioni,
 * cronometro che gira davvero, colonne che compaiono solo se il sistema le ha.
 */
const { chromium } = require('playwright');
/* Le due viste del cronometro: ogni azione su un controllo apre prima la vista
   (tabellone o sezione delle impostazioni) che lo contiene. Chi LEGGE la pagina
   dice da quale vista: V.tabellone(page), V.impostazioni(page, sezione). */
const V = require('./cronometro-viste');
const BASE = process.env.BASE || 'http://localhost:8099';
let fail = 0;
const ok = (c, m) => { console.log((c ? '  ✅ ' : '  ❌ ') + m); if (!c) fail++; };

(async () => {
  const browser = await chromium.launch();
  V.segui(browser);
  const ctx = await browser.newContext();
  const errors = [];
  ctx.on('weberror', e => errors.push(String(e.error())));
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

  await page.goto(BASE + '/cronometro/', { waitUntil: 'networkidle' });

  console.log('\n== CARICAMENTO ==');
  ok((await page.locator('#vistaTab h1').innerText()).length > 3, 'h1: ' + await page.locator('#vistaTab h1').innerText());
  /* il testo a video di tutte e due le viste (il tabellone e le cinque sezioni
     delle impostazioni): prima la pagina era una sola */
  const body = await V.tuttoIlTesto(page);
  ok(!/\b(app|setup|btn|hdr|state|info|tbl|mode|sys|foot|log|gap|slot|tts|time)\.[a-zA-Z]/.test(body),
     'nessuna chiave i18n grezza a video');
  ok(body.includes('Slot Car Web Tools'), 'link di ritorno presente');
  ok(await page.locator('#sys option').count() >= 1, 'elenco sistemi popolato');
  /* Dalla 0.9.0 anche la gara a manche (manche.js), con la simulazione scelta. */
  ok((await page.evaluate(() => [...document.querySelectorAll('#mode option')].map(o => o.value + (o.disabled ? '-' : '')).join())) === 'pratica,gp,manche',
     'tre modalità, tutte sceglibili con la simulazione: pratica, GP a giri, gara a manche');
  ok(await page.locator('.slotrow').count() === 4, 'roster predefinito: ' + await page.locator('.slotrow').count());

  console.log('\n== GUIDATORI MODIFICABILI ==');
  /* ⭐ Si scrive LETTERA PER LETTERA, come farebbe una persona: `fill()` mette
     tutto in un colpo e non avrebbe visto niente. Il difetto era che rinominare
     emetteva 'roster', chi ascolta ridisegnava l'elenco da capo, e la casella
     sotto le dita spariva col fuoco dentro: dopo ogni lettera bisognava
     ricliccare, e nel campo restava solo l'ultima. */
  const campo = page.locator('.slotrow input').first();
  await campo.click();
  await campo.pressSequentially('Roberto', { delay: 30 });
  await page.waitForTimeout(120);
  ok((await campo.inputValue()) === 'Roberto',
     'scrivendo lettera per lettera resta tutto: ' + await campo.inputValue());
  ok(await page.evaluate(() => document.activeElement === document.querySelector('.slotrow input')),
     'e il fuoco non se ne va dalla casella');
  ok((await page.locator('#board').innerText()).includes('Roberto'), 'il nome compare in classifica');
  await page.locator('#addDriver').click();
  ok(await page.locator('.slotrow').count() === 5, 'guidatore aggiunto');
  await page.locator('.slotrow .del').last().click();
  ok(await page.locator('.slotrow').count() === 4, 'guidatore tolto');

  console.log('\n== GARA GP A GIRI (simulazione 30x) ==');
  await page.selectOption('#mode', 'gp');
  await page.fill('#laps', '5');
  await page.locator('#laps').dispatchEvent('change');
  await page.selectOption('#sys', 'sim');
  await page.selectOption('#opt-sim-speed', '30');
  /* «Subito»: il via immediato di sempre. Il semaforo (di serie F1) ha il suo
     test, tools/test-cronometro-semaforo.js, con l'orologio finto. */
  ok((await page.inputValue('#opt-sim-semaforo')) === 'f1', 'il semaforo della simulazione parte su F1');
  await page.selectOption('#opt-sim-semaforo', '0');
  await page.locator('#connect').click();
  await page.waitForTimeout(200);
  ok((await page.locator('#connect').innerText()).length > 0, 'connesso: ' + await page.locator('#connect').innerText());
  // il registro sta dentro un <details> chiuso: innerText di roba nascosta è ''
  ok((await page.locator('#log').textContent()).length > 0, 'registro popolato');

  await page.locator('#start').click();
  await page.waitForFunction(() => document.getElementById('stateVal').textContent.length > 0);
  await page.waitForTimeout(300);
  const clockRunning = await page.locator('#clock').innerText();
  ok(clockRunning !== '0:00.00', 'il cronometro gira: ' + clockRunning);

  // la gara a 5 giri, a 30x con giri da ~7 s, finisce in circa 1,2 s reali
  await page.waitForFunction(
    () => document.querySelectorAll('#board tr').length > 0 &&
          [...document.querySelectorAll('#board tr td:first-child')].some(td => td.textContent === '🏁'),
    null, { timeout: 15000 });
  const rows = await page.locator('#board tr').count();
  ok(rows === 4, 'quattro righe in classifica');
  const first = await page.locator('#board tr').first().innerText();
  ok(first.includes('🏁'), 'il vincitore ha la bandiera: ' + first.replace(/\n/g, ' | '));

  const laps = await page.evaluate(() =>
    [...document.querySelectorAll('#board tr')].map(tr => +tr.children[2].textContent));
  ok(laps[0] === 5, 'il vincitore ha 5 giri, letto: ' + laps[0]);
  ok(laps.every((l, i) => i === 0 || l <= laps[0]), 'nessuno supera il vincitore: ' + laps.join(','));
  ok((await page.locator('#bestVal').innerText()) !== '—', 'giro veloce calcolato: ' + await page.locator('#bestVal').innerText());
  ok((await page.locator('#stateVal').innerText()).length > 0, 'stato finale: ' + await page.locator('#stateVal').innerText());

  const clockFrozen = await page.locator('#clock').innerText();
  await page.waitForTimeout(400);
  ok((await page.locator('#clock').innerText()) === clockFrozen, 'a gara finita il cronometro è fermo');

  console.log('\n== BENZINA (colonna dichiarata dal sistema) ==');
  ok(await page.evaluate(() => document.body.classList.contains('has-fuel')), 'colonna benzina attiva col simulatore');
  const fuelVisible = await page.locator('th.fuelCol').isVisible();
  ok(fuelVisible, 'intestazione benzina visibile');

  /* Lo smoke test guarda le pagine APPENA APERTE, e a tabella vuota non sborda
     nessuno: la classifica si allarga solo quando ha dentro dei numeri. Il
     controllo va fatto qui, dove la gara è appena finita e le righe ci sono. */
  console.log('\n== SCHERMO STRETTO, CLASSIFICA PIENA ==');
  for (const w of [320, 360]) {
    await page.setViewportSize({ width: w, height: 720 });
    await page.waitForTimeout(120);
    const m = await page.evaluate(() => {
      const c = [...document.querySelectorAll('#clockPanel > .cella')].map(x => x.getBoundingClientRect());
      return {
        doc: document.documentElement.scrollWidth,
        cli: document.documentElement.clientWidth,
        /* la striscia sul telefono: la guida su una riga, stato e giro veloce affiancati sotto */
        striscia: c.length === 3 && c[1].top >= c[0].bottom - 1 && Math.abs(c[1].top - c[2].top) < 1 && c[2].left >= c[1].right - 1
      };
    });
    const lm = await V.largo(page);
    ok(m.doc <= m.cli && lm.doc <= lm.cli, w + 'px: la pagina non scorre di lato, in nessuna vista (tabellone ' + m.doc + '; la più larga, ' + lm.dove + ': ' + lm.doc + ')');
    ok(m.striscia, w + 'px: la striscia: la guida su una riga, stato e giro veloce affiancati sotto');
  }
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.waitForTimeout(120);

  console.log('\n== AZZERAMENTO ==');
  await page.locator('#reset').click();
  await page.waitForTimeout(150);
  ok((await page.locator('#clock').innerText()) === '0:00.00', 'cronometro azzerato');
  const lapsAfter = await page.evaluate(() =>
    [...document.querySelectorAll('#board tr')].map(tr => +tr.children[2].textContent));
  ok(lapsAfter.every(l => l === 0), 'giri azzerati: ' + lapsAfter.join(','));
  ok((await page.locator('#board').innerText()).includes('Roberto'), 'i guidatori restano');

  console.log('\n== LINGUA ==');
  await page.selectOption('#lang', 'de');
  await page.waitForTimeout(150);
  const de = await page.locator('body').innerText();
  ok(de.includes('Runden') || de.includes('Rennen'), 'tradotto in tedesco');
  ok(!/\b(app|setup|btn|hdr|state|info|tbl|mode|sys|foot|log|gap|slot)\.[a-zA-Z]/.test(de),
     'nessuna chiave grezza dopo il cambio lingua');
  await page.selectOption('#lang', 'it');
  await page.waitForTimeout(150);
  ok((await page.locator('.slotrow .num').first().innerText()).length > 0,
     'etichetta posto: ' + await page.locator('.slotrow .num').first().innerText());

  console.log('\n== PRATICA: parte al primo passaggio ==');
  await page.reload({ waitUntil: 'networkidle' });
  await page.selectOption('#mode', 'pratica');
  await page.selectOption('#opt-sim-speed', '30');
  ok((await page.inputValue('#opt-sim-semaforo')) === '0', '«Subito» è rimasto scelto dopo la ricarica');
  await page.locator('#connect').click();
  await page.waitForTimeout(150);
  const stateBefore = await page.locator('#stateVal').innerText();
  await page.locator('#start').click();
  await page.waitForTimeout(600);
  const anyLap = await page.evaluate(() =>
    [...document.querySelectorAll('#board tr')].some(tr => +tr.children[2].textContent > 0));
  ok(anyLap, 'in pratica i giri si accumulano');
  ok(stateBefore.length > 0, 'stato iniziale: ' + stateBefore);

  // -------------------------------------------------------------------------
  // Sistema DS200/DS300, con una seriale finta alimentata da una CATTURA VERA.
  //
  // I byte qui sotto sono esattamente quelli usciti da un DS200 in pista
  // (registro dell'app, gara a 25 giri con una pausa in mezzo). Usare la
  // cattura invece di frame inventati è il motivo per cui questo test becca
  // cose che non avrei saputo simulare: che il frame di partenza porta il
  // programma di gara, e che dopo la pausa la centralina rifà il semaforo.
  // -------------------------------------------------------------------------
  console.log('\n== SISTEMA DS200 (cattura reale) ==');

  const CATTURA = `
E0 20 15 02 00 00 00 3C A1 00 25 00 00 00 00 00 00 00 39 00 EB   fase 1 + programma: 25 giri
E0 21 15 02 00 00 00 00 A2 00 00 00 00 00 00 00 00 00 DA 00 EB   fase 2
E0 22 15 02 00 00 00 00 A3 00 00 00 00 00 00 00 00 00 DC 00 EB   fase 3 = via
E0 23 15 02 00 00 00 1B A9 00 01 00 01 00 AA AA AA AA A8 00 EB   corsia 1, giro 1, senza tempo
E0 24 15 02 00 00 00 1B 00 00 02 00 01 00 AA AA AA AA 01 00 EB   corsia 2, giro 1, senza tempo
E0 25 15 02 00 00 00 1B A9 A8 01 00 02 00 00 05 03 94 47 00 EB   corsia 1, giro 2, 5.0394
E0 26 15 02 00 00 00 1B 00 A8 02 00 02 00 00 05 05 80 8E 00 EB   corsia 2, giro 2, 5.0580
E0 27 15 02 00 00 00 00 A5 00 00 00 00 00 00 00 00 00 E3 00 EB   pausa
E0 28 15 02 00 00 00 00 A6 00 00 00 00 00 00 00 00 00 E5 00 EB   fine pausa
E0 29 15 02 00 00 00 00 A2 00 00 00 00 00 00 00 00 00 E2 00 EB   fase 2  ← semaforo di RIPRESA
E0 2A 15 02 00 00 00 00 A3 00 00 00 00 00 00 00 00 00 E4 00 EB   fase 3
E0 2B 15 02 00 00 00 1B A9 00 01 00 03 00 00 22 19 71 B6 00 EB   corsia 1, giro 3, 22.1971
E0 2C 15 02 00 00 00 1B 00 00 02 00 03 00 00 22 31 08 BE 00 EB   corsia 2, giro 3, 22.3108
`;
  // ogni riga: i primi 21 byte esadecimali, il resto è il commento
  const frames = CATTURA.trim().split('\n').map(r =>
    (r.match(/\b[0-9A-F]{2}\b/g) || []).slice(0, 21).map(h => parseInt(h, 16)));
  /* ⭐ Ogni frame TRE volte, come lo manda la centralina: è così che si vede se
     un evento nasce idempotente (un bip, un via, una voce) o si ripete.
     160 ms: l'app ridisegna la classifica al massimo ogni 80 ms (con la
     simulazione accelerata arrivano decine di eventi al secondo e ridisegnare
     ogni volta è sprecato). Aspettare meno leggerebbe la tabella di prima. */
  const feed = async (f) => {
    for (let k = 0; k < 3; k++) await ds.evaluate(x => window.__feed(x), f);
    await ds.waitForTimeout(160);
  };
  const oscDs = () => ds.evaluate(() => window.__osc.map(o => o.f));
  const luciDs = () => ds.evaluate(() => ({
    vis: !document.getElementById('luci').hidden,
    n: document.querySelectorAll('#luci .lamp').length,
    on: document.querySelectorAll('#luci .lamp.on').length,
    go: document.getElementById('clockFace').classList.contains('go')
  }));

  const ds = await ctx.newPage();
  ds.on('pageerror', e => errors.push(String(e)));
  ds.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await ds.addInitScript(() => {
    let ctrl = null;
    const stream = new ReadableStream({ start(c) { ctrl = c; } });
    const port = {
      opened: null,
      open: async (opts) => { port.opened = opts; },
      close: async () => {},
      setSignals: async () => {},
    };
    Object.defineProperty(port, 'readable', { get: () => stream });
    Object.defineProperty(navigator, 'serial', {
      configurable: true,
      value: { requestPort: async () => port, getPorts: async () => [port] }
    });
    window.__port = port;
    window.__feed = (arr) => ctrl.enqueue(new Uint8Array(arr));
    /* Finta sintesi vocale: registra quello che l'app AVREBBE detto. E' l'unico
       modo di verificare il sintomo vero — "annuncia un numero di giri che ha
       chiesto a me" — invece del solo stato dell'interfaccia. */
    window.__detto = [];
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: {
        pending: false, speaking: false,
        getVoices: () => [],
        cancel() {}, speak(u) { window.__detto.push(String(u.text)); }
      }
    });
    window.SpeechSynthesisUtterance = function (t) { this.text = t; };
    /* Finto AudioContext: registra la frequenza di ogni tono che parte. Si
       avvia solo dentro un tocco vero, come su iPhone e iPad. */
    window.__osc = [];
    class Param { constructor(v) { this.value = v; } setValueAtTime(v) { this.value = v; }
      linearRampToValueAtTime() {} exponentialRampToValueAtTime() {} }
    class Nodo { connect() {} disconnect() {} }
    window.AudioContext = class {
      constructor() { this.state = 'suspended'; this.destination = new Nodo(); this.sampleRate = 44100; }
      get currentTime() { return performance.now() / 1000; }
      resume() { const e = window.event; if (e && e.isTrusted) this.state = 'running'; return Promise.resolve(); }
      createGain() { const n = new Nodo(); n.gain = new Param(1); return n; }
      createOscillator() { const n = new Nodo(); n.frequency = new Param(0); n.start = () => window.__osc.push({ f: n.frequency.value }); n.stop = () => {}; return n; }
      createBuffer() { return {}; }
      createBufferSource() { const n = new Nodo(); n.start = () => {}; return n; }
    };
    try { localStorage.clear(); } catch (e) {}
  });

  await ds.goto(BASE + '/cronometro/', { waitUntil: 'networkidle' });
  await ds.locator('#tts').check();          // la voce va accesa: speak() esce subito se è spenta
  /* ⭐ DS200 e DS300 sono due voci diverse, non un'opzione della stessa: 2
     corsie contro 8, 4800 baud contro 57600. Il baud non si sceglie più — lo
     porta la centralina — e scende fra le avanzate, dove si tocca solo per
     provare. */
  const sistemi = await ds.evaluate(() => [...document.querySelectorAll('#sys option')].map(o => o.value));
  ok(sistemi.includes('ds200') && sistemi.includes('ds300'),
     'DS200 e DS300 sono due sistemi distinti: ' + sistemi.join(', '));

  await ds.selectOption('#sys', 'ds300');
  await ds.waitForTimeout(100);
  ok((await ds.locator('#opt-ds300-baud').inputValue()) === '57600', 'il DS300 porta il suo baud: 57600');
  ok(!(await ds.locator('#addDriver').isDisabled()), 'col DS300 (8 corsie) puoi ancora aggiungere');

  await ds.selectOption('#sys', 'ds200');
  await ds.waitForTimeout(100);
  /* ⭐ Il limite di corsie vale APPENA SCEGLI il sistema, non solo quando ti
     colleghi: il DS200 ne gestisce 2 e l'app lo sa dal menu. Lasciarti
     aggiungere otto guidatori per poi toglierteli al collegamento è un giro a
     vuoto — ed è la regressione arrivata con la separazione DS200/DS300. */
  ok(await ds.locator('#addDriver').isDisabled(),
     'col DS200 «aggiungi» è già spento prima di collegarsi: gestisce 2 corsie');
  ok(await ds.locator('#slotNote').isVisible(), 'e l\'avviso sulle righe in eccesso c\'è già');
  ok((await ds.locator('.slotrow .num').first().innerText()).match(/corsia|lane|carril|couloir|spur/i) !== null,
     'anche l\'etichetta del posto segue subito: ' + await ds.locator('.slotrow .num').first().innerText());
  ok(await ds.locator('#opt-ds200-baud').count() === 1, 'le opzioni del DS200 compaiono da sole');
  ok((await ds.locator('#opt-ds200-baud').inputValue()) === '4800', 'e il DS200 il suo: 4800');
  ok(!(await ds.locator('#opt-ds200-baud').isVisible()),
     'ma sta nelle avanzate, chiuso: non è una scelta da fare ogni volta');

  await ds.locator('#connect').click();
  await ds.waitForTimeout(150);
  const opened = await ds.evaluate(() => window.__port.opened);
  ok(opened && opened.baudRate === 4800 && opened.dataBits === 8 &&
     opened.parity === 'none' && opened.stopBits === 1,
     'porta aperta 4800 8N1: ' + JSON.stringify(opened));
  ok((await ds.locator('.slotrow .num').first().innerText()).match(/corsia|lane|carril|couloir|spur/i) !== null,
     'i posti diventano corsie: ' + await ds.locator('.slotrow .num').first().innerText());
  ok(!(await ds.evaluate(() => document.body.classList.contains('has-fuel'))),
     'niente colonna benzina: il DS non la manda');

  console.log('\n-- ⭐ il traguardo è della centralina, non tuo --');
  /* Il numero di giri lo programmi sulla scatola: l'app non deve chiedertelo, e
     soprattutto non deve ANNUNCIARE un numero che ha chiesto a te — quello non
     è un dato, è un desiderio. Finché la centralina non parla, è sconosciuto. */
  /* Nemmeno la MODALITÀ si sceglie: la centralina sa correre a giri
     individuali, a giri totali, a tempo o in F1, e quale sia lo dice lei. Un
     menu «pratica / GP a giri» mentre la scatola corre una F1 non è una scelta:
     è raccontare una gara diversa da quella che hai davanti. */
  ok(await ds.locator('#mode').isHidden(), 'il menu delle modalità sparisce: la decide lei');
  ok(await ds.locator('#progVal').isVisible(), 'al suo posto c\'è quello che ha detto');
  ok((await ds.locator('#progVal').innerText()).trim() === '—',
     'e prima che parli è «—», non una modalità inventata: ' + await ds.locator('#progVal').innerText());
  ok(await ds.locator('#modeHint').isVisible(), 'con scritto da dove arriva: ' +
     await ds.locator('#modeHint').innerText());
  ok((await ds.locator('#targetVal').innerText()).trim() === '—',
     'anche il traguardo è sconosciuto, non un 20 avanzato da prima: ' +
     await ds.locator('#targetVal').innerText());
  ok(await ds.locator('#lapsFld').isHidden(),
     'e la casella dei giri sparisce: il numero lo dirà il programma, in un posto solo');

  /* ⭐ Il caso che smaschera il difetto: la fase 1 NON arriva. Succede davvero —
     ti colleghi a gara già iniziata, oppure quel frame si perde. Il traguardo
     resta sconosciuto, e la voce deve TACERE sul numero di giri invece di
     annunciare quello che era rimasto nella casella. */
  await ds.evaluate(() => { window.__detto = []; });
  await feed(frames[1]);                               // solo fasi 2 e 3, niente fase 1
  let ld = await luciDs();
  ok(ld.vis && ld.n === 5 && ld.on === 5, 'A2 senza A1: le cinque luci rosse insieme');
  ok((await oscDs()).join() === '660', 'con UN bip, anche se il frame arriva tre volte: ' + (await oscDs()).join());
  await feed(frames[2]);
  ld = await luciDs();
  ok(ld.go && (await oscDs()).join() === '660,1320', 'A3: il via, con UN suono di via: ' + (await oscDs()).join());
  const senzaProgramma = (await ds.evaluate(() => window.__detto)).join(' | ');
  ok(senzaProgramma.length > 0, 'la partenza si annuncia comunque: "' + senzaProgramma + '"');
  ok(!/\d/.test(senzaProgramma),
     'ma senza numeri di giri, perché nessuno li ha detti: "' + senzaProgramma + '"');
  await ds.evaluate(() => { window.__detto = []; });

  console.log('\n-- chi comanda la gara --');
  ok(await ds.locator('#start').isDisabled(), 'Via è spento: comanda la centralina');
  ok(await ds.locator('#pause').isDisabled(), 'Pausa è spenta');
  ok(await ds.locator('#stop').isDisabled(), 'Stop è spento');
  ok(!(await ds.locator('#reset').isDisabled()), 'Azzera resta acceso: è locale');
  ok(await ds.locator('#ctrlNote').isVisible(), 'ed è scritto perché: ' +
     (await ds.locator('#ctrlNote').innerText()).slice(0, 60) + '…');
  ok((await ds.locator('#stop').innerText()).match(/^(stop)$/i) !== null,
     'il pulsante si chiama Stop: ' + await ds.locator('#stop').innerText());

  console.log('\n-- limite di corsie --');
  ok(await ds.locator('#addDriver').isDisabled(), '"aggiungi" spento: il DS200 ha 2 corsie');
  ok(await ds.locator('#slotNote').isVisible(), 'avviso sulle righe in eccesso: ' +
     (await ds.locator('#slotNote').innerText()).slice(0, 70) + '…');
  ok((await ds.locator('.slotrow').count()) === 4, 'ma i guidatori NON vengono cancellati');

  console.log('\n-- partenza e programma di gara --');
  await ds.evaluate(() => { window.__osc = []; });
  await feed(frames[0]);            // fase 1 + programma
  ld = await luciDs();
  ok(ld.vis && ld.n === 5 && ld.on === 0 && !ld.go, 'A1: la barra del semaforo con 5 luci spente');
  ok((await oscDs()).length === 0, 'senza suono');
  ok((await ds.locator('#stop').isDisabled()), 'e Stop resta spento: il semaforo è della centralina');
  const race200 = await ds.evaluate(() => document.getElementById('targetVal').textContent.match(/\d+/) ? +document.getElementById('targetVal').textContent.match(/\d+/)[0] : null);
  ok((await ds.locator('#mode').inputValue()) === 'gp', 'internamente diventa GP a giri: quella regola la sappiamo arbitrare');
  ok(race200 === 25, 'e il motore ha preso i suoi 25 giri: ' + race200);
  ok(/\b25\b/.test(await ds.locator('#targetVal').innerText()),
     'e ora il traguardo è il SUO: ' + await ds.locator('#targetVal').innerText());
  /* «25 giri (individuali)» per intero alla misura della guida non ci stava
     mai: il numero nel valore, come conta la centralina accanto, piccolo */
  const qual = await ds.evaluate(() => I18N.t('prog.qual.laps'));
  ok(qual && (await ds.locator('#toGo').innerText()).trim() === qual,
     'accanto, piccolo, come conta la centralina: «' + (await ds.locator('#toGo').innerText()) + '»');
  /* la fase 1 accende la banda (luci spente), che copre la cella guida: il
     programma va anche lì, accanto a «Semaforo» */
  ok(await ds.locator('#semLbl').isVisible() && new RegExp('25.*' + qual, 'i').test(await ds.locator('#semLbl').innerText()),
     'e sulla banda del semaforo, che copre la striscia: «' + (await ds.locator('#semLbl').innerText()) + '»');
  ok(/25/.test(await ds.locator('#progVal').innerText()),
     'il programma è scritto per esteso: ' + await ds.locator('#progVal').innerText());
  ok(await ds.locator('#lapsFld').isHidden(),
     'e resta sparita: il numero è scritto una volta sola, nel programma');
  ok(await ds.locator('#raceNote').isVisible(), 'ed è scritto a video: ' + await ds.locator('#raceNote').innerText());

  await feed(frames[1]);                          // fase 2
  ld = await luciDs();
  ok(ld.on === 5 && (await oscDs()).join() === '660', 'A2: tutte rosse, un bip');
  await feed(frames[2]);                          // fase 3
  ld = await luciDs();
  ok(ld.go && (await oscDs()).join() === '660,1320', 'A3: il via, un suono');
  const statoVia = await ds.locator('#stateVal').innerText();
  ok(/gara|racing|carrera|course|rennen/i.test(statoVia), 'dopo la fase 3 si corre: ' + statoVia);

  /* ⭐ E la voce dice il numero della CENTRALINA, non quello dell'app. Prima
     annunciava "gara a 20 giri" perché 20 era il valore rimasto nella casella:
     un desiderio letto ad alta voce con l'aria di un fatto. */
  const via = (await ds.evaluate(() => window.__detto)).find(x => /25|lap|giri|Runden|tour|vuelta/i.test(x)) || '';
  ok(/\b25\b/.test(via), 'alla partenza la voce dice i giri della centralina: "' + via + '"');
  ok(!/\b20\b/.test(via), 'e non il 20 che era rimasto nella casella');

  console.log('\n-- giri --');
  for (const i of [3, 4, 5, 6]) await feed(frames[i]);
  let board = await ds.evaluate(() =>
    [...document.querySelectorAll('#board tr')].map(tr => [...tr.children].map(td => td.innerText.trim())));
  ok(board[0][2] === '2' && board[1][2] === '2', 'due corsie a 2 giri');
  /* ⭐ QUATTRO decimali, non due: la centralina manda diecimillesimi di secondo
     e li dichiara in `caps.timeDecimals`. Col Ninco (MMSSCC = centesimi) qui ne
     comparirebbero due, ed e' giusto cosi': mostrare quattro cifre dove ne
     arrivano due vuol dire inventarne due. */
  ok(board[0][3] === '0:05.0393', 'ultimo giro corsia 1, ai diecimillesimi: ' + board[0][3]);
  ok(board[1][3] === '0:05.0580', 'ultimo giro corsia 2, ai diecimillesimi: ' + board[1][3]);
  ok(/^\d+:\d\d\.\d{4}$/.test(board[0][3]), 'sono proprio quattro decimali');

  console.log('\n-- LA PAUSA (il bug che hai trovato) --');
  await feed(frames[7]);            // A5 pausa
  const inPausa = await ds.locator('#stateVal').innerText();
  ok(/pausa|paused|pause/i.test(inPausa), 'la centralina mette in pausa: ' + inPausa);
  const orologioInPausa = await ds.locator('#clock').innerText();
  await ds.waitForTimeout(400);
  ok((await ds.locator('#clock').innerText()) === orologioInPausa, 'e il cronometro si ferma');

  await ds.evaluate(() => { window.__detto = []; window.__osc = []; });
  await feed(frames[8]);            // A6 fine pausa
  await feed(frames[9]);            // A2 ← il semaforo di ripresa: QUI azzerava tutto
  ld = await luciDs();
  ok(ld.vis && ld.on === 5 && (await oscDs()).join() === '660', 'ripresa, A2: di nuovo cinque rosse e un bip');
  await feed(frames[10]);           // A3
  ld = await luciDs();
  ok(ld.go && (await oscDs()).join() === '660,1320', 'ripresa, A3: il via e il suo suono');
  /* Le frasi nella lingua della pagina (qui quella del browser dei test). */
  const ripresa = await ds.evaluate(() => ({ detto: window.__detto, riparte: I18N.t('tts.resumed'), via: I18N.t('tts.start') }));
  ok(ripresa.detto.filter(x => x === ripresa.riparte).length === 1,
     'la voce dice «' + ripresa.riparte + '» una volta: ' + JSON.stringify(ripresa.detto));
  ok(!ripresa.detto.some(x => x.indexOf(ripresa.via) === 0),
     'e NON ridice «' + ripresa.via + ' …25…» (era il bug: ogni «Pronti… → In gara» valeva come partenza)');
  board = await ds.evaluate(() =>
    [...document.querySelectorAll('#board tr')].map(tr => [...tr.children].map(td => td.innerText.trim())));
  ok(board[0][2] === '2' && board[1][2] === '2',
     'dopo la ripresa i giri sono ancora 2, non azzerati: ' + board.map(r => r[2]).join(','));
  ok(board[0][4] === '0:05.0393', 'e il giro veloce è sopravvissuto: ' + board[0][4]);

  await feed(frames[11]); await feed(frames[12]);
  board = await ds.evaluate(() =>
    [...document.querySelectorAll('#board tr')].map(tr => [...tr.children].map(td => td.innerText.trim())));
  ok(board[0][2] === '3' && board[1][2] === '3', 'i giri riprendono da 3: ' + board.map(r => r[2]).join(','));
  ok(board[0][4] === '0:05.0393', 'il giro veloce resta quello vero, non il giro lungo della pausa');

  console.log('\n-- frame rotti e fine gara --');
  const rotto = frames[11].slice(); rotto[18] ^= 0xff;
  await feed(rotto);
  const dopo = await ds.evaluate(() => document.querySelectorAll('#board tr')[0].children[2].innerText.trim());
  ok(dopo === '3', 'frame con checksum sbagliato scartato: giri ancora ' + dopo);

  // fine gara: stessa forma dei frame di funzione della cattura, con A4
  const fineGara = frames[1].slice();
  fineGara[1] = 0x2d; fineGara[8] = 0xa4;
  let sum = 0; for (let i = 1; i <= 17; i++) sum += fineGara[i];
  fineGara[18] = (sum + fineGara[19]) & 0xff;
  await feed(fineGara);
  const fine = await ds.locator('#stateVal').innerText();
  ok(/finita|finished|terminada|terminée|beendet/i.test(fine), 'fine gara dalla centralina: ' + fine);
  const orologio = await ds.locator('#clock').innerText();
  await ds.waitForTimeout(300);
  ok((await ds.locator('#clock').innerText()) === orologio, 'cronometro fermo a fine gara');

  /* ⭐ Azzera fra due copie di A2. Col DS Azzera è solo locale: le copie dopo
     rimettono «Pronti…», e le luci devono tornare con lo stato. Prima una cache
     nel sistema («questa fase l'ho già detta») sopravviveva all'Azzera: stato
     «Pronti…» senza barra, e all'A3 un via senza verde e senza suono. */
  console.log('\n-- Azzera fra due copie di A2 --');
  const una = (f) => ds.evaluate(x => window.__feed(x), f);
  await feed(frames[0]);                          // A1 ×3: una gara nuova
  await ds.evaluate(() => { window.__osc = []; window.__detto = []; });
  await una(frames[1]); await ds.waitForTimeout(80);   // la prima copia di A2
  ok((await luciDs()).on === 5 && (await oscDs()).join() === '660', 'prima copia di A2: cinque rosse, un bip');
  await ds.locator('#reset').click();
  await ds.waitForTimeout(80);
  ok(/attesa|waiting|espera|attente|wartet/i.test(await ds.locator('#stateVal').innerText()) && !(await luciDs()).vis,
     'Azzera: «In attesa», luci sparite');
  await una(frames[1]); await una(frames[1]); await ds.waitForTimeout(120);   // le altre due copie
  ld = await luciDs();
  ok(ld.vis && ld.on === 5, 'le copie dopo di A2: di nuovo «Pronti…» e le cinque luci rosse (' + JSON.stringify(ld) + ')');
  ok((await oscDs()).join() === '660,660', 'col loro bip, uno solo per le due copie: ' + (await oscDs()).join());
  await feed(frames[2]);                          // A3
  ld = await luciDs();
  ok(ld.go && (await oscDs()).join() === '660,660,1320', 'A3: il via col verde e il suo suono: ' + (await oscDs()).join());

  /* ⭐ Fine gara (A4) mentre il semaforo è acceso: l'annullo dice «Partenza
     annullata», e la fine gara che arriva subito dopo non aggiunge «Vince
     Corsia 1!» a una gara che nessuno ha corso. Una frase sola. */
  console.log('\n-- A4 durante le luci --');
  await feed(frames[0]); await feed(frames[1]);   // A1, A2: luci rosse
  ok((await luciDs()).on === 5, 'semaforo acceso');
  await ds.evaluate(() => { window.__detto = []; });
  await feed(fineGara);
  const a4 = await ds.evaluate(() => ({ detto: window.__detto, ann: I18N.t('tts.startAborted') }));
  ok(/finita|finished|terminada|terminée|beendet/i.test(await ds.locator('#stateVal').innerText()) &&
     (await ds.evaluate(() => document.getElementById('clockFace').classList.contains('ann'))),
     'stato «Finita», luci ambra dell\'annullo');
  ok(a4.detto.length === 1 && a4.detto[0] === a4.ann, 'una frase sola, «' + a4.ann + '»: ' + JSON.stringify(a4.detto));


  /* ⭐ Il ponte ESP32 NON è un protocollo nuovo: il firmware mette il frame
     grezzo dentro il JSON, e il sistema lo dà allo STESSO decoder del cavo. La
     prova che lo dimostra è questa — la stessa cattura, per un'altra strada,
     deve dare la stessa identica classifica. Se un giorno divergessero, qui si
     vede subito. */
  console.log('\n== PONTE ESP32: stessa cattura, altro trasporto ==');
  const wsPage = await ctx.newPage();
  wsPage.on('pageerror', (e) => errors.push(String(e)));
  await wsPage.addInitScript(() => {
    /* WebSocket finto: si apre da solo e accetta quello che gli diamo noi. */
    class FakeWS {
      constructor(url) {
        this.url = url; this.readyState = 0;
        window.__ws = this;
        setTimeout(() => { this.readyState = 1; if (this.onopen) this.onopen({}); }, 5);
      }
      close() { this.readyState = 3; if (this.onclose) this.onclose({}); }
    }
    window.WebSocket = FakeWS;
    window.__push = (json) => { if (window.__ws && window.__ws.onmessage) window.__ws.onmessage({ data: json }); };
    try { localStorage.clear(); } catch (e) {}
  });
  await wsPage.goto(BASE + '/cronometro/', { waitUntil: 'networkidle' });

  const sistemiWs = await wsPage.evaluate(() => [...document.querySelectorAll('#sys option')].map((o) => o.value));
  ok(sistemiWs.includes('esp32'), 'il ponte compare fra i sistemi: ' + sistemiWs.join(', '));

  await wsPage.selectOption('#sys', 'esp32');
  await wsPage.waitForTimeout(120);
  ok(await wsPage.locator('#mode').isHidden(),
     'ed è un DS a tutti gli effetti: la modalità la decide la centralina');

  await wsPage.locator('#connect').click();
  await wsPage.waitForTimeout(200);
  const url = await wsPage.evaluate(() => window.__ws && window.__ws.url);
  ok(/^wss?:\/\/[^/]+\/ws$/.test(url || ''),
     'si collega alla stessa origine della pagina, senza chiedere niente: ' + url);

  // stessa cattura del cavo, impacchettata come fa il firmware
  const hex = (f) => f.map((b) => b.toString(16).padStart(2, '0').toUpperCase()).join(' ');
  for (const f of frames) {
    await wsPage.evaluate((h) => window.__push(JSON.stringify({ ts: 0, raw: h, device: 'DS200' })), hex(f));
    await wsPage.waitForTimeout(160);
  }
  const boardWs = await wsPage.evaluate(() =>
    [...document.querySelectorAll('#board tr')].map((tr) => [...tr.children].map((td) => td.innerText.trim())));
  ok(boardWs.length >= 2, 'la classifica si popola: ' + boardWs.length + ' righe');
  ok(boardWs[0][2] === '3' && boardWs[1][2] === '3',
     'stessi giri del cavo (3 e 3): ' + boardWs.map((r) => r[2]).join(','));
  ok(boardWs[0][4] === '0:05.0393',
     'e lo stesso giro veloce, agli stessi diecimillesimi: ' + boardWs[0][4]);
  ok((await wsPage.locator('.slotrow .num').first().innerText()).match(/corsia|lane/i) !== null,
     'i posti sono corsie: la centralina è stata riconosciuta dal frame');
  await wsPage.close();


  /* ⭐ E il BLE è la TERZA strada per gli STESSI byte. Qui però c'è una cosa in
     più da dimostrare: il NUS spezza i dati in pacchetti da ~20 byte, quindi un
     frame da 21 arriva quasi sempre in DUE notifiche. Questa prova li spezza
     apposta (20 + 1) e pretende la stessa classifica: se il riassemblaggio si
     rompesse, un decoder che riceve mezzo frame non se ne accorgerebbe — si
     limiterebbe a non contare mai un giro. */
  console.log('\n== PONTE BLE: stessi byte, spezzati come li spezza il NUS ==');
  const blePage = await ctx.newPage();
  blePage.on('pageerror', (e) => errors.push(String(e)));
  await blePage.addInitScript(() => {
    class Ch {
      constructor() { this.h = []; }
      addEventListener(_t, f) { this.h.push(f); }
      async startNotifications() { window.__notif = true; return this; }
      async stopNotifications() { window.__notif = false; return this; }
      emit(bytes) {
        const u = Uint8Array.from(bytes);
        const v = new DataView(u.buffer, 0, u.length);
        this.h.forEach((f) => f({ target: { value: v } }));
      }
    }
    const ch = new Ch();
    const dev = {
      name: 'DS200 bridge',
      addEventListener() {},
      gatt: {
        connected: false,
        async connect() {
          this.connected = true;
          return { getPrimaryService: async () => ({ getCharacteristic: async () => ch }) };
        },
        disconnect() { this.connected = false; },
      },
    };
    Object.defineProperty(navigator, 'bluetooth', {
      configurable: true,
      value: {
        async requestDevice(opts) { window.__bleOpts = opts; return dev; },
        async getAvailability() { return true; },
      },
    });
    /* Spezzato come lo spezza il NUS: 20 byte, poi il ventunesimo. */
    window.__ble = (arr) => { ch.emit(arr.slice(0, 20)); ch.emit(arr.slice(20)); };
    try { localStorage.clear(); } catch (e) {}
  });
  await blePage.goto(BASE + '/cronometro/', { waitUntil: 'networkidle' });

  const sistemiBle = await blePage.evaluate(() => [...document.querySelectorAll('#sys option')].map((o) => o.value));
  ok(sistemiBle.includes('ble'), 'il ponte BLE compare fra i sistemi: ' + sistemiBle.join(', '));

  await blePage.selectOption('#sys', 'ble');
  await blePage.waitForTimeout(120);
  ok(await blePage.locator('#mode').isHidden(),
     'ed è un DS a tutti gli effetti: la modalità la decide la centralina');

  await blePage.locator('#connect').click();
  await blePage.waitForTimeout(250);
  const filtri = await blePage.evaluate(() => window.__bleOpts);
  ok(filtri && filtri.filters && filtri.filters[0].services[0] === '6e400001-b5a3-f393-e0a9-e50e24dcca9e',
     'cerca il SERVIZIO, non il nome (il nome lo puoi cambiare, il servizio no)');
  ok(await blePage.evaluate(() => window.__notif === true), 'e si mette in ascolto delle notifiche');

  for (const f of frames) {
    await blePage.evaluate((a) => window.__ble(a), Array.from(f));
    await blePage.waitForTimeout(160);
  }
  const boardBle = await blePage.evaluate(() =>
    [...document.querySelectorAll('#board tr')].map((tr) => [...tr.children].map((td) => td.innerText.trim())));
  ok(boardBle.length >= 2, 'la classifica si popola: ' + boardBle.length + ' righe');
  ok(boardBle[0][2] === '3' && boardBle[1][2] === '3',
     'stessi giri delle altre due strade (3 e 3): ' + boardBle.map((r) => r[2]).join(','));
  ok(boardBle[0][4] === '0:05.0393',
     'e lo stesso giro veloce, agli stessi diecimillesimi: ' + boardBle[0][4]);
  await blePage.close();

  /* ⭐ ?sistemi= — un dispositivo che serve il sito apre il cronometro coi soli
     sistemi che offre. Qui le regole del menu: senza parametro tutto come
     prima; un nome sbagliato non lascia mai il menu vuoto; l'ordine è quello
     del menu. Il percorso completo (oXigen scelto, ricarica, «Aggiorna», voce)
     sta in test-cronometro-oxigen.js. */
  console.log('\n== ?sistemi= : SOLO ALCUNI SISTEMI ==');
  const fp = await ctx.newPage();
  fp.on('pageerror', e => errors.push(String(e)));
  fp.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await fp.addInitScript(() => { try { localStorage.clear(); } catch (e) {} });
  const menuDi = async (q) => {
    await fp.goto(BASE + '/cronometro/' + q, { waitUntil: 'networkidle' });
    return fp.evaluate(() => ({
      voci: [...document.querySelectorAll('#sys option')].map(o => o.value),
      scelto: document.getElementById('sys').value,
      log: document.getElementById('log').textContent,
      connetti: document.getElementById('connect').disabled
    }));
  };
  const TUTTI = 'sim,ds200,ds300,esp32,ble,oxigen';
  let fm = await menuDi('');
  ok(fm.voci.join() === TUTTI && fm.scelto === 'sim', 'senza parametro: tutti i sistemi, la simulazione scelta (' + fm.voci.join(', ') + ')');
  ok(fm.log === '', 'e niente nel registro');
  fm = await menuDi('?sistemi=pippo');
  ok(fm.voci.join() === TUTTI && fm.scelto === 'sim', '?sistemi=pippo: nessun nome valido, il menu resta intero');
  ok(/pippo/.test(fm.log) && fm.log.split('\n').length === 2, 'e il registro dice quale nome è sbagliato e che li mostra tutti');
  fm = await menuDi('?sistemi=');
  ok(fm.voci.join() === TUTTI, '?sistemi= vuoto: il menu resta intero');
  fm = await menuDi('?sistemi=oxigen,sim');
  ok(fm.voci.join() === 'sim,oxigen', '?sistemi=oxigen,sim: due voci, nell\'ordine del menu (' + fm.voci.join(', ') + ')');
  fm = await menuDi('?sistemi=OXIGEN,pippo');
  ok(fm.voci.join() === 'oxigen' && fm.scelto === 'oxigen' && /pippo/.test(fm.log),
     'maiuscole che non contano, il nome sbagliato ignorato e detto');
  await fp.close();

  /* Un browser senza Web Serial né WebUSB (Safari su iPhone, per esempio) aperto
     su ?sistemi=oxigen: la voce c'è, scelta ma grigia, e «Connetti» spento
     invece di non fare niente in silenzio. */
  const ns = await ctx.newPage();
  ns.on('pageerror', e => errors.push(String(e)));
  ns.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await ns.addInitScript(() => {
    try { localStorage.clear(); } catch (e) {}
    delete Navigator.prototype.serial; delete Navigator.prototype.usb;
  });
  await ns.goto(BASE + '/cronometro/?sistemi=oxigen', { waitUntil: 'networkidle' });
  const nsv = await ns.evaluate(() => ({
    serial: 'serial' in navigator || 'usb' in navigator,
    voci: [...document.querySelectorAll('#sys option')].map(o => o.value + (o.disabled ? '(spento)' : '')),
    scelto: document.getElementById('sys').value,
    connetti: document.getElementById('connect').disabled,
    via: document.getElementById('start').disabled,
    desc: document.getElementById('sysDesc').textContent
  }));
  ok(!nsv.serial, 'questo browser non ha né Web Serial né WebUSB');
  ok(nsv.voci.join() === 'oxigen(spento)' && nsv.scelto === 'oxigen', 'oXigen resta scelto, grigio: ' + nsv.voci.join());
  ok(nsv.connetti && nsv.via, '«Connetti» e «Via!» spenti');
  ok(nsv.desc.length > 20, 'la descrizione del sistema c\'è: ' + nsv.desc.slice(0, 50) + '…');
  await ns.close();

  console.log('\n== ERRORI JS ==');
  const real = errors.filter(e => !/Failed to load resource/.test(e));
  if (real.length) { real.slice(0, 8).forEach(e => console.log('  ⚠️  ' + e)); fail += real.length; }
  else console.log('  ✅ nessun errore JS');

  await browser.close();
  console.log(fail ? `\n❌ ${fail} PROBLEMI` : '\n✅ TUTTO OK');
  process.exit(fail ? 1 : 0);
})();

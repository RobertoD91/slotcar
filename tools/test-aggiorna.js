/* Test end-to-end della fascia «Nuova versione disponibile» e del suo pulsante.
 *
 *   NODE_PATH=/opt/node22/lib/node_modules node tools/test-aggiorna.js
 *
 * Non usa il server sulla 8099: per provare un aggiornamento serve un sito che
 * CAMBIA versione a comando, e un service worker vero che la scarica. Qui
 * dentro c'è un piccolo server (porta 8123, o PORTA_AGGIORNA) che serve la
 * cartella web/ e sa, app per app:
 *   - annunciare una versione nuova in version.json (`json`);
 *   - servire i file di quella app con la versione nuova al posto di quella
 *     vera (`file`): pagina, sw.js, elenco dei file e nome della cache cambiano
 *     tutti insieme, come in una pubblicazione;
 *   - far arrivare piano i file della versione nuova (`lento`, ms per file), o
 *     non farli arrivare affatto (`rotto`: errore 500);
 *   - dare il service worker nuovo ma la PAGINA ancora vecchia
 *     (`paginaVecchia`): un sito pubblicato a metà, o una copia intermedia che
 *     non ha ancora tutti i file nuovi; o la pagina di un'ALTRA versione
 *     (`paginaAltra`, la versione da scriverci);
 *   - non far arrivare UN file solo della versione nuova (`rottoUno`, la fine
 *     del suo percorso), mentre gli altri arrivano;
 *   - far aspettare una pagina (`pagina`, ms), per vedere che cosa c'è a video
 *     fra il tocco e la ricarica;
 *   - non rispondere affatto (`spento`: chiude la connessione), come un sito
 *     che non si raggiunge. (Il «senza rete» del browser dei test non ferma la
 *     ricerca della versione nuova da parte del service worker: la rete si
 *     toglie da questa parte.)
 * Risponde con `Cache-Control: max-age=600`, come il sito pubblicato: conta,
 * perché un file chiesto due volte in dieci minuti il browser non lo richiede.
 *
 * Variabili d'ambiente, per lavorarci: PORTA_AGGIORNA (la porta del server),
 * AGGIORNA_SOLO=<pezzo di titolo> (solo i casi che lo contengono),
 * AGGIORNA_MAXAGE=0 (senza la cache del browser).
 *
 * Perché esiste. Il pulsante «Aggiorna» delle due app che funzionano senza rete
 * (cronometro e contagiri DS200/DS300) per cinque secondi non mostrava niente,
 * poi ricaricava comunque: se la versione nuova non era ancora arrivata, la
 * pagina tornava quella vecchia con la fascia di nuovo accesa. Dall'altra parte
 * dello schermo sembrava un pulsante rotto. Ogni caso qui sotto è uno dei modi
 * in cui un aggiornamento può andare, con quello che deve vedere chi preme.
 */
const { chromium } = require('playwright');
/* Le due viste del cronometro: ogni azione su un controllo apre prima la vista
   (tabellone o sezione delle impostazioni) che lo contiene. Chi LEGGE la pagina
   dice da quale vista: V.tabellone(page), V.impostazioni(page, sezione). */
const V = require('./cronometro-viste');
const http = require('http');
const fs = require('fs');
const path = require('path');

const WEB = path.join(__dirname, '..', 'web');
const PORTA = Number(process.env.PORTA_AGGIORNA || 8123);
const BASE = 'http://localhost:' + PORTA;
/* La durata della cache HTTP dichiarata dal server: quella del sito pubblicato.
   Con AGGIORNA_MAXAGE=0 si prova senza (serve a capire di chi è un difetto). */
const MAXAGE = Number(process.env.AGGIORNA_MAXAGE == null ? 600 : process.env.AGGIORNA_MAXAGE);
const VERE = JSON.parse(fs.readFileSync(path.join(WEB, 'version.json'), 'utf8'));
const NUOVA = '99.0.0';
const LINGUE = ['it', 'en', 'es', 'fr', 'de'];

let fail = 0;
const ok = (c, m) => { console.log((c ? '  ✅ ' : '  ❌ ') + m); if (!c) fail++; };
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));

/* ---- il sito che cambia versione ------------------------------------------ */
const TIPI = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon', '.md': 'text/plain; charset=utf-8',
};
const TESTO = new Set(['.html', '.js', '.css', '.json', '.webmanifest']);
const S = { json: {}, file: {}, lento: 0, rotto: false, rottoUno: null, spento: false, pagina: 0, paginaVecchia: false, paginaAltra: null, fermi: [] };
/* Manda subito le risposte che stavano aspettando. */
function sblocca() { S.fermi.splice(0).forEach((vai) => vai()); }
function azzera() {
  sblocca();
  S.json = {}; S.file = {}; S.lento = 0; S.rotto = false; S.rottoUno = null; S.spento = false; S.pagina = 0;
  S.paginaVecchia = false; S.paginaAltra = null;
}
const appDi = (rel) => { const p = rel.split('/')[1]; return VERE.apps[p] ? p : 'sito'; };

const server = http.createServer((req, res) => {
  const url = new URL(req.url, BASE);
  let rel;
  try { rel = decodeURIComponent(url.pathname); } catch (e) { res.writeHead(400).end(); return; }
  if (rel.endsWith('/')) rel += 'index.html';
  const file = path.normalize(path.join(WEB, rel));
  const manda = (codice, tipo, corpo) => {
    res.writeHead(codice, { 'Content-Type': tipo, 'Cache-Control': MAXAGE ? 'max-age=' + MAXAGE : 'no-cache' });
    res.end(corpo);
  };
  if (file.indexOf(WEB) !== 0) { manda(403, 'text/plain', 'no'); return; }
  if (S.spento) { req.socket.destroy(); return; }

  if (rel === '/version.json') {
    const j = JSON.parse(JSON.stringify(VERE));
    for (const k of Object.keys(S.json)) {
      if (!S.json[k]) continue;
      if (k === 'sito') j.site = NUOVA; else j.apps[k] = NUOVA;
    }
    manda(200, TIPI['.json'], JSON.stringify(j));
    return;
  }
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) { manda(404, 'text/plain', 'non c\'è'); return; }

  const app = appDi(rel);
  const est = path.extname(file);
  const invia = () => {
    let corpo = fs.readFileSync(file);
    if (TESTO.has(est) && S.file[app] && !(S.paginaVecchia && est === '.html')) {
      const vera = app === 'sito' ? VERE.site : VERE.apps[app];
      corpo = Buffer.from(corpo.toString('utf8').split(vera).join(est === '.html' && S.paginaAltra ? S.paginaAltra : NUOVA));
    }
    manda(200, TIPI[est] || 'application/octet-stream', corpo);
  };
  /* Un file chiesto DALLA versione nuova si riconosce dalla sua query. */
  const dellaNuova = url.searchParams.get('v') === NUOVA;
  /* Una pagina chiesta per essere mostrata: una navigazione, oppure la stessa
     navigazione rifatta dal service worker di radice (che va sempre in rete, e
     allora non è più una «navigazione»): si riconosce dalla query con l'ora,
     quella che la ricarica semplice aggiunge all'indirizzo. */
  const documento = req.headers['sec-fetch-dest'] === 'document' ||
    (est === '.html' && /^\d{10,}$/.test(url.searchParams.get('v') || ''));
  if (dellaNuova && (S.rotto || (S.rottoUno && rel.endsWith(S.rottoUno)))) { manda(500, 'text/plain', 'rotto'); return; }
  const ritardo = dellaNuova ? S.lento : documento ? S.pagina : 0;
  if (!ritardo) { invia(); return; }
  let fatto = false;
  const vai = () => { if (fatto) return; fatto = true; clearTimeout(timer); invia(); };
  const timer = setTimeout(() => { S.fermi.splice(S.fermi.indexOf(vai), 1); vai(); }, ritardo);
  S.fermi.push(vai);
});

/* Quanti file scarica la versione nuova di una app: l'elenco del suo sw.js. */
const fileDi = (app) => {
  const m = fs.readFileSync(path.join(WEB, app, 'sw.js'), 'utf8').match(/const ASSETS = \[([\s\S]*?)\];/);
  return m ? (m[1].match(/'[^']+'/g) || []).length : -1;
};

/* Un testo del dizionario coi {segnaposto} → un'espressione che lo riconosce
   all'inizio di una riga (dopo può esserci altro: «ci vuole ancora un po'»). */
const modello = (s) => new RegExp('^' + String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\\\{\w+\\\}/g, '.+?'));
const dice = (testo, voce, lingua) => !!(voce && voce[lingua] && testo != null && modello(voce[lingua]).test(testo));

(async () => {
  await new Promise((r) => server.listen(PORTA, r));
  const browser = await chromium.launch();
  V.segui(browser);
  const errori = [];
  const aperti = [];

  /* Chiede una cosa alla pagina finché non è vera: sopravvive alle ricariche. */
  async function aspetta(page, fn, arg, ms) {
    const fine = Date.now() + ms;
    for (;;) {
      try { const r = await page.evaluate(fn, arg); if (r) return r; } catch (e) { /* si sta ricaricando */ }
      if (Date.now() > fine) return null;
      await pausa(40);
    }
  }
  async function apri(app, { lingua = 'it', query = '', contesto = {}, sw = true } = {}) {
    const ctx = await browser.newContext(contesto);
    aperti.push(ctx);
    const page = await ctx.newPage();
    const chi = app || 'indice';
    page.on('pageerror', (e) => errori.push(chi + ': ' + String(e)));
    page.on('console', (m) => {
      if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errori.push(chi + ': ' + m.text());
    });
    await page.addInitScript((l) => {
      try {
        if (!sessionStorage.getItem('__lingua')) { localStorage.setItem('lang', l); sessionStorage.setItem('__lingua', '1'); }
      } catch (e) {}
      /* quante volte la pagina chiede al service worker di cercare una versione */
      try {
        const vera = ServiceWorkerRegistration.prototype.update;
        ServiceWorkerRegistration.prototype.update = function () {
          sessionStorage.setItem('__cerca', String(Number(sessionStorage.getItem('__cerca') || 0) + 1));
          return vera.apply(this, arguments);
        };
      } catch (e) {}
    }, lingua);
    const carichi = [];
    page.on('load', () => carichi.push(Date.now()));
    await page.goto(BASE + '/' + (app ? app + '/' : '') + query, { waitUntil: 'load' });
    if (sw) {
      const c = await aspetta(page, () => !!(navigator.serviceWorker && navigator.serviceWorker.controller), null, 20000);
      if (!c) ok(false, chi + ': il service worker non ha preso la pagina');
    }
    return { ctx, page, carichi };
  }
  async function chiudi() { for (const c of aperti.splice(0)) await c.close().catch(() => {}); azzera(); }

  /* Accende la fascia: il sito annuncia la versione nuova e la pagina si riapre. */
  async function mostraFascia(page, app) {
    S.json[app || 'sito'] = true;
    await page.reload({ waitUntil: 'load' });
    return !!(await aspetta(page, () => { const f = document.getElementById('upd'); return !!(f && f.offsetParent); }, null, 8000));
  }
  const foto = (page) => page.evaluate(() => {
    const f = document.getElementById('upd');
    const b = f && f.querySelector('button'), s = f && f.querySelector('[role=status]'), p = f && f.querySelector('progress');
    /* Nel cronometro (0.11.0) il piè sta nella sezione «Registro e informazioni»
       delle impostazioni, e la versione è scritta «Versione N» nella lingua
       della pagina: qui si legge il numero (`#appver`) e lo si scrive «vN»,
       come nelle altre pagine. */
    const nelleImp = document.querySelector('#vistaImp footer #appver');
    const ver = nelleImp ? { textContent: 'v' + nelleImp.textContent.trim() } : document.querySelector('body > footer .ver');
    const prima = b ? getComputedStyle(b, '::before') : null;
    return {
      visibile: !!(f && f.offsetParent), testo: f ? f.innerText.replace(/\s+/g, ' ').trim() : '',
      btn: b ? b.textContent.trim() : null, spento: b ? b.disabled : null, busy: b ? b.getAttribute('aria-busy') : null,
      st: s ? s.textContent.trim() : null,
      n: p && !p.hidden ? p.value : null, tot: p && !p.hidden ? p.max : null,
      giro: prima ? prima.animationName : null, segno: prima ? prima.display : null,
      ver: ver ? ver.textContent.trim() : null, cerca: location.search,
    };
  }).catch(() => null);
  /* Tiene nota di ogni cambiamento della fascia, anche di quelli che durano un
     attimo; sta in sessionStorage, così si legge anche dopo la ricarica. */
  const registra = (page) => page.evaluate(() => {
    const f = document.getElementById('upd');
    const scrivi = () => {
      try {
        const b = f.querySelector('button'), s = f.querySelector('[role=status]'), p = f.querySelector('progress');
        const a = JSON.parse(sessionStorage.getItem('__fasi') || '[]');
        a.push({ t: Date.now(), st: s ? s.textContent.trim() : null, spento: b ? b.disabled : null,
                 btn: b ? b.textContent.trim() : null, busy: b ? b.getAttribute('aria-busy') : null,
                 n: p && !p.hidden ? p.value : null, tot: p && !p.hidden ? p.max : null });
        sessionStorage.setItem('__fasi', JSON.stringify(a));
      } catch (e) {}
    };
    sessionStorage.setItem('__fasi', '[]');
    sessionStorage.setItem('__cerca', '0');
    new MutationObserver(scrivi).observe(f, { subtree: true, childList: true, characterData: true, attributes: true });
  });
  const fasi = (page) => page.evaluate(() => JSON.parse(sessionStorage.getItem('__fasi') || '[]')).catch(() => []);
  const cercate = (page) => page.evaluate(() => Number(sessionStorage.getItem('__cerca') || 0)).catch(() => -1);
  const testi = async (page) => (await page.evaluate(() => window.AGGIORNA_TESTI || null).catch(() => null)) ||
    new Proxy({}, { get: () => null });
  /* Il riscontro al tocco: pulsante spento e occupato, e una riga che dice cosa succede. */
  const riscontro = (page) => aspetta(page, () => {
    const f = document.getElementById('upd');
    const b = f && f.querySelector('button'), s = f && f.querySelector('[role=status]');
    return !!(b && b.disabled && b.getAttribute('aria-busy') === 'true' && s && s.textContent.trim() && s.offsetParent);
  }, null, 400);
  const arrivata = (page, ms) => aspetta(page, (v) => {
    const e = document.querySelector('body > footer .ver, #vistaImp footer .ver');
    return !!(e && e.textContent.indexOf(v) >= 0);
  }, NUOVA, ms);
  /* L'errore a video: la riga lo dice, e il pulsante è tornato premibile. */
  const inErrore = (page, ms) => aspetta(page, () => {
    const f = document.getElementById('upd');
    const b = f && f.querySelector('button'), s = f && f.querySelector('[role=status]');
    return !!(b && !b.disabled && b.getAttribute('aria-busy') !== 'true' && s && s.textContent.trim() && f.offsetParent);
  }, null, ms);
  /* Il tocco sul pulsante: un clic vero del mouse sul suo centro. `page.click`
     aspetterebbe la fine della navigazione che il clic fa partire.
     ⚠️ Mentre una ricarica è in attesa della risposta, alla pagina di prima non
     si riesce a chiedere niente da qui (`page.evaluate` resta appeso fino alla
     pagina nuova): quello che c'è a video NEL FRATTEMPO lo annota la pagina
     stessa (`registra`), e si legge dopo. */
  async function tocca(page) {
    const r = await page.evaluate(() => {
      const b = document.querySelector('#upd button');
      if (!b) return null;
      b.scrollIntoView({ block: 'center', behavior: 'instant' });
      const q = b.getBoundingClientRect();
      return { x: q.left + q.width / 2, y: q.top + q.height / 2 };
    });
    if (!r) throw new Error('la fascia non ha un pulsante');
    const quando = Date.now();
    await page.mouse.click(r.x, r.y);
    return quando;
  }
  /* Fa partire lo scaricamento della versione nuova PRIMA del tocco, come fa il
     browser da solo quando riapre una pagina che un service worker controlla. */
  const scaricaDaSolo = (page) => page.evaluate(() =>
    navigator.serviceWorker.getRegistration().then((r) => { if (r && !r.installing && !r.waiting) r.update().catch(() => {}); }));
  /* Aspetta che la pagina si sia ricaricata (un `load` in più). */
  async function ricaricata(carichi, prima, ms) {
    const fine = Date.now() + ms;
    while (carichi.length === prima && Date.now() < fine) await pausa(40);
    return carichi.length > prima;
  }
  /* AGGIORNA_SOLO=<pezzo del titolo> fa girare solo i casi che lo contengono. */
  const SOLO = (process.env.AGGIORNA_SOLO || '').toUpperCase();
  async function caso(titolo, fn) {
    if (SOLO && titolo.toUpperCase().indexOf(SOLO) < 0) return;
    console.log('\n== ' + titolo + ' ==');
    try { await fn(); }
    catch (e) { ok(false, 'il caso si è fermato: ' + String(e).split('\n')[0]); }
    await chiudi();
  }

  /* ------------------------------------------------------------------------
   * 1. Cronometro, versione lenta: lo scaricamento dura più dei cinque secondi
   *    dopo i quali il pulsante di prima ricaricava comunque.
   * ---------------------------------------------------------------------- */
  await caso('CRONOMETRO: VERSIONE NUOVA LENTA A SCARICARSI (OLTRE 5 SECONDI)', async () => {
    const { page, carichi } = await apri('cronometro', { query: '?sistemi=sim' });
    ok(await mostraFascia(page, 'cronometro'), 'il sito annuncia la versione nuova: compare la fascia');
    const T = await testi(page);
    let f = await foto(page);
    ok(dice(f.testo, T.testo, 'it') && f.btn === (T.aggiorna && T.aggiorna.it) && !f.spento && !f.st,
       'a riposo: «' + f.testo + '», pulsante premibile, nessuna riga di stato');
    S.file.cronometro = true; S.lento = 2500;
    await registra(page);
    const prima = carichi.length;
    const t0 = await tocca(page);
    ok(await riscontro(page), 'subito dopo il tocco: pulsante spento e occupato (aria-busy), e una riga di stato a video');
    f = await foto(page);
    ok(f && f.giro && f.giro !== 'none' && f.segno !== 'none', 'il segno di attività gira accanto al testo del pulsante (' + (f && f.giro) + ')');
    await pausa(6500 - (Date.now() - t0));
    f = await foto(page);
    ok(carichi.length === prima, 'dopo 6,5 s la pagina non si è ricaricata (prima ricaricava a 5 s, sulla versione vecchia)');
    ok(f && f.spento && f.busy === 'true' && (dice(f.st, T.scarico, 'it')),
       'e dice che sta scaricando: «' + (f && f.st) + '»');
    ok(f && f.n > 0 && f.n < f.tot && f.tot === fileDi('cronometro'),
       'con l\'avanzamento vero: ' + (f && f.n) + ' file su ' + (f && f.tot) + ' (l\'elenco ne ha ' + fileDi('cronometro') + ')');
    ok(await arrivata(page, 40000), 'alla fine la pagina è quella nuova (piè: v' + NUOVA + ')');
    await pausa(400);
    f = await foto(page);
    const r = await fasi(page);
    const ancora = r.find((x) => x.st && T.ancora && x.st.indexOf(T.ancora.it) >= 0);
    ok(ancora && dice(ancora.st, T.scarico, 'it') && ancora.spento,
       'passati otto secondi la riga aggiungeva che sta ancora scaricando: «' + (ancora && ancora.st) + '»');
    ok(carichi.length === prima + 1, 'una ricarica sola, a versione nuova arrivata (ricariche: ' + (carichi.length - prima) + ')');
    ok(f && !f.visibile, 'e la fascia non c\'è più');
    ok(f && f.cerca === '?sistemi=sim', 'l\'indirizzo è rimasto quello, query compresa: ' + (f && f.cerca));
    const righe = r.map((x) => x.st).filter((x, i, a) => x && x !== a[i - 1]);
    const posto = (voce) => righe.findIndex((x) => dice(x, voce, 'it'));
    ok(posto(T.cerco) === 0 && posto(T.scarico) > 0 && posto(T.attivo) > posto(T.scarico) && posto(T.ricarico) > posto(T.attivo),
       'le fasi, nell\'ordine: cerco, scarico, attivo, ricarico (' + righe.length + ' righe diverse)');
    const conti = r.filter((x) => x.n != null).map((x) => x.n);
    ok(conti.length >= 3 && conti.every((x, i) => i === 0 || x >= conti[i - 1]) && conti[conti.length - 1] === fileDi('cronometro'),
       'il conto dei file sale e arriva in fondo: ' + conti.filter((x, i, a) => x !== a[i - 1]).join(' → '));
    ok(r.every((x) => x.spento !== false), 'per tutto il tempo il pulsante è rimasto spento');
  });

  /* ------------------------------------------------------------------------
   * 2. La versione nuova sta già arrivando quando si preme: è il caso di tutti i
   *    giorni, perché il browser la cerca da sé appena riapre la pagina.
   * ---------------------------------------------------------------------- */
  await caso('CRONOMETRO: LA VERSIONE NUOVA È GIÀ IN SCARICAMENTO QUANDO SI PREME', async () => {
    const { page, carichi } = await apri('cronometro');
    S.file.cronometro = true; S.lento = 1500;
    ok(await mostraFascia(page, 'cronometro'), 'compare la fascia');
    /* Il browser cerca da sé la versione nuova del service worker quando riapre
       una pagina che quello controlla: qui gli si dà qualche secondo per farlo,
       e si dice se l'ha fatto (se no, lo si fa partire a mano: il caso da
       provare è «già in scaricamento al tocco», comunque sia cominciato). */
    const parte = () => navigator.serviceWorker.getRegistration().then((r) => !!(r && r.installing));
    let daSolo = !!(await aspetta(page, parte, null, 6000));
    if (!daSolo) await scaricaDaSolo(page);
    const inCorso = daSolo || !!(await aspetta(page, parte, null, 8000));
    ok(inCorso, 'lo scaricamento è già in corso prima del tocco (' +
       (daSolo ? 'l\'ha fatto partire il browser da sé, riaprendo la pagina' : 'fatto partire dal test: il browser da sé non l\'aveva cominciato') + ')');
    const T = await testi(page);
    await registra(page);
    const prima = carichi.length;
    await tocca(page);
    ok(await riscontro(page), 'riscontro subito dopo il tocco');
    ok(await arrivata(page, 30000), 'la pagina diventa quella nuova');
    await pausa(300);
    ok(carichi.length === prima + 1, 'con una ricarica sola (ricariche: ' + (carichi.length - prima) + ')');
    ok((await cercate(page)) === 0, 'senza chiedere un\'altra ricerca: segue lo scaricamento che c\'è già');
    const righe = (await fasi(page)).map((x) => x.st).filter(Boolean);
    ok(righe.some((x) => dice(x, T.scarico, 'it')) && righe.some((x) => dice(x, T.ricarico, 'it')), 'e le sue fasi a video');
  });

  /* ------------------------------------------------------------------------
   * 3. La versione nuova è già arrivata e controlla la pagina: non c'è niente da
   *    aspettare, e prima si aspettavano cinque secondi lo stesso.
   * ---------------------------------------------------------------------- */
  await caso('CRONOMETRO: LA VERSIONE NUOVA È GIÀ ARRIVATA QUANDO SI PREME', async () => {
    const { page, carichi } = await apri('cronometro');
    S.file.cronometro = true;
    ok(await mostraFascia(page, 'cronometro'), 'compare la fascia');
    await scaricaDaSolo(page);
    const pronta = await aspetta(page, (v) => caches.keys().then((k) => {
      const mie = k.filter((x) => x.indexOf('cronometro-') === 0);
      return mie.length === 1 && mie[0].indexOf(v) >= 0 &&
        navigator.serviceWorker.getRegistration().then((r) => !!(r && r.active && r.active.state === 'activated' && !r.installing && !r.waiting));
    }), NUOVA, 20000);
    ok(pronta, 'la versione nuova si è scaricata e attivata da sola, a pagina aperta');
    let f = await foto(page);
    ok(f && f.visibile && (f.ver || '').indexOf(NUOVA) < 0, 'la pagina a video è ancora quella vecchia (' + (f && f.ver) + '), con la fascia');
    const prima = carichi.length, t0 = Date.now();
    await tocca(page);
    const ce = await arrivata(page, 12000);
    const dt = Date.now() - t0;
    ok(ce && dt < 2500, 'la pagina nuova arriva subito, senza attese a vuoto: ' + dt + ' ms (prima: 5 s)');
    await pausa(300);
    ok(carichi.length === prima + 1, 'con una ricarica sola');
  });

  /* ------------------------------------------------------------------------
   * 4. Gli errori: annunciata ma non ancora scaricabile, senza rete, file che
   *    non arrivano. Ogni volta un messaggio e «Riprova», mai una ricarica a
   *    vuoto, mai un pulsante spento per sempre.
   * ---------------------------------------------------------------------- */
  await caso('CRONOMETRO: ERRORI E «RIPROVA»', async () => {
    const { page, carichi } = await apri('cronometro');
    ok(await mostraFascia(page, 'cronometro'), 'la versione è annunciata, ma il sito non la dà ancora');
    const T = await testi(page);
    const prima = carichi.length;
    /* Questa volta il pulsante si preme dalla tastiera. Spento, il pulsante perde
       il fuoco: quando torna premibile come «Riprova» il fuoco deve tornare lì,
       o chi usa la tastiera dovrebbe andarselo a ricercare. */
    await page.focus('#upd button');
    await page.keyboard.press('Enter');
    ok(await inErrore(page, 8000), 'la fascia lo dice e il pulsante torna premibile');
    ok(await page.evaluate(() => document.activeElement === document.querySelector('#upd button')),
       'premuto dalla tastiera, il fuoco è di nuovo sul pulsante');
    let f = await foto(page);
    ok(f && dice(f.st, T.errNonPronta, 'it') && f.btn === (T.riprova && T.riprova.it),
       '«' + (f && f.st) + '» · pulsante «' + (f && f.btn) + '»');
    ok(carichi.length === prima, 'nessuna ricarica a vuoto');

    /* il cambio di lingua con l'errore a video: restano l'errore e «Riprova» */
    await page.selectOption('#lang', 'en');
    await pausa(250);
    f = await foto(page);
    ok(f && dice(f.st, T.errNonPronta, 'en') && f.btn === (T.riprova && T.riprova.en) && dice(f.testo, T.testo, 'en'),
       'cambiando lingua: «' + (f && f.st) + '» · «' + (f && f.btn) + '» (non torna «Update»)');
    await page.selectOption('#lang', 'it');
    await pausa(150);

    S.spento = true;
    await registra(page);
    await tocca(page);
    ok(await inErrore(page, 8000), 'il sito non si raggiunge: di nuovo un messaggio e il pulsante premibile');
    /* qui l'errore arriva in un attimo: il riscontro al tocco si legge dal registro */
    const visto = (await fasi(page)).find((x) => x.spento === true);
    ok(visto && visto.busy === 'true' && dice(visto.st, T.cerco, 'it'), 'dopo il riscontro al tocco (pulsante spento, «' + (visto && visto.st) + '»)');
    f = await foto(page);
    ok(f && dice(f.st, T.errRete, 'it') && f.btn === (T.riprova && T.riprova.it), '«' + (f && f.st) + '»');
    ok(carichi.length === prima, 'nessuna ricarica');
    S.spento = false;

    S.file.cronometro = true; S.rotto = true;
    await tocca(page);
    ok(await inErrore(page, 15000), 'i file della versione nuova non arrivano (errore del server): messaggio e pulsante premibile');
    f = await foto(page);
    ok(f && dice(f.st, T.errScarico, 'it') && f.btn === (T.riprova && T.riprova.it), '«' + (f && f.st) + '»');
    ok(carichi.length === prima && f && (f.ver || '').indexOf(NUOVA) < 0, 'nessuna ricarica: la pagina è ancora la vecchia, e funziona');

    S.rotto = false;
    await tocca(page);
    ok(await arrivata(page, 30000), 'tornato il sito, «Riprova» porta la versione nuova');
    await pausa(300);
    ok(carichi.length === prima + 1, 'con una ricarica sola in tutto');
  });

  /* ------------------------------------------------------------------------
   * 5. Il limite: uno scaricamento fermo non tiene il pulsante spento per sempre.
   * ---------------------------------------------------------------------- */
  await caso('CRONOMETRO: SCARICAMENTO FERMO, LIMITE SCADUTO', async () => {
    const { page, carichi } = await apri('cronometro');
    ok(await mostraFascia(page, 'cronometro'), 'compare la fascia');
    const T = await testi(page);
    S.file.cronometro = true; S.lento = 300000;
    const messo = await page.evaluate(() => { if (!window.AGGIORNA || !AGGIORNA.tempi) return false; AGGIORNA.tempi.limite = 2500; return true; });
    ok(messo, 'il limite si può accorciare per la prova (AGGIORNA.tempi.limite)');
    const prima = carichi.length;
    await tocca(page);
    ok(await riscontro(page), 'riscontro al tocco');
    await pausa(1200);
    let f = await foto(page);
    ok(f && f.spento, 'prima del limite il pulsante è spento');
    ok(await inErrore(page, 6000), 'scaduto il limite il pulsante torna premibile');
    f = await foto(page);
    ok(f && dice(f.st, T.errLimite, 'it') && f.btn === (T.riprova && T.riprova.it), '«' + (f && f.st) + '»');
    ok(carichi.length === prima, 'nessuna ricarica a vuoto');
    S.lento = 0; sblocca();
    await tocca(page);
    ok(await arrivata(page, 30000), 'sbloccato il sito, «Riprova» porta la versione nuova');
  });

  /* ------------------------------------------------------------------------
   * 5b. Il sito dà il service worker nuovo, ma la pagina è ancora quella vecchia
   *     (una pubblicazione a metà). La versione nuova non deve installarsi con
   *     la pagina vecchia dentro. Senza il controllo che sw.js fa sulla pagina
   *     (visto togliendolo): prende il comando, attivandosi butta la cache di
   *     prima, e il pulsante resta fermo su «il sito non la dà ancora» anche
   *     quando il sito è tornato a posto, perché non c'è più niente da scaricare.
   * ---------------------------------------------------------------------- */
  await caso('CRONOMETRO: SERVICE WORKER NUOVO, PAGINA ANCORA VECCHIA', async () => {
    const { page, carichi } = await apri('cronometro');
    ok(await mostraFascia(page, 'cronometro'), 'compare la fascia');
    const T = await testi(page);
    const vecchia = 'v' + VERE.apps.cronometro;
    S.file.cronometro = true; S.paginaVecchia = true;
    const prima = carichi.length;
    await page.evaluate(() => { window.__swPrima = navigator.serviceWorker.controller; });
    await tocca(page);
    ok(await inErrore(page, 15000), 'la versione nuova non si installa: messaggio e pulsante premibile');
    let f = await foto(page);
    ok(f && dice(f.st, T.errScarico, 'it') && f.btn === (T.riprova && T.riprova.it), '«' + (f && f.st) + '» · «' + (f && f.btn) + '»');
    ok(carichi.length === prima, 'nessuna ricarica a vuoto');
    /* La versione di prima è rimasta al comando, con la sua cache. Prima si
       aspetta che il service worker al comando sia a regime: uno nuovo che avesse
       preso il posto butterebbe la cache di prima mentre si attiva, un attimo
       DOPO essere arrivato al comando. */
    await aspetta(page, () => navigator.serviceWorker.getRegistration()
      .then((r) => !!(r && r.active && r.active.state === 'activated' && !r.installing && !r.waiting)), null, 10000);
    const resta = await page.evaluate((v) => caches.open('cronometro-v' + v)
      .then((c) => Promise.all([c.match('./'), c.match('./app.js?v=' + v)]))
      .then((r) => ({ sw: !!window.__swPrima && navigator.serviceWorker.controller === window.__swPrima, pagina: !!r[0], file: !!r[1] })),
      VERE.apps.cronometro).catch(() => null);
    ok(resta && resta.sw, 'al comando è rimasto il service worker di prima');
    ok(resta && resta.pagina && resta.file, 'con la sua cache intera (la pagina e i suoi file)');
    /* E senza rete la pagina si apre ancora. (Questo passa anche senza il
       controllo di sw.js, finché i file di prima li ha ancora il browser: a
       distinguere sono i due controlli qui sopra e l'ultimo.) */
    S.spento = true;
    await page.reload({ waitUntil: 'load' }).catch(() => {});
    await pausa(400);
    f = await foto(page);
    ok(f && f.ver === vecchia, 'senza rete la pagina di prima si apre ancora, coi suoi file (piè: ' + (f && f.ver) + ')');
    S.spento = false; S.paginaVecchia = false;
    ok(await mostraFascia(page, 'cronometro'), 'il sito ora dà tutto nuovo: la fascia c\'è ancora');
    await tocca(page);
    ok(await arrivata(page, 30000), 'e il pulsante porta la versione nuova (piè: v' + NUOVA + ')');
  });

  /* ------------------------------------------------------------------------
   * 5c. Il service worker nuovo accanto alla pagina di un'ALTRA versione, il cui
   *     numero comincia uguale (99.0.0 e 99.0.00, come 1.2.3 e 1.2.30): non è
   *     la sua pagina, e non deve installarsi. Il controllo di sw.js cercava
   *     `app.js?v=<versione>` nella pagina senza guardare dove finisce.
   * ---------------------------------------------------------------------- */
  await caso('CRONOMETRO: SERVICE WORKER NUOVO, PAGINA DI UN\'ALTRA VERSIONE CHE COMINCIA UGUALE', async () => {
    const { page, carichi } = await apri('cronometro');
    ok(await mostraFascia(page, 'cronometro'), 'compare la fascia');
    const T = await testi(page);
    S.file.cronometro = true; S.paginaAltra = NUOVA + '0';
    const prima = carichi.length;
    await tocca(page);
    ok(await inErrore(page, 15000), 'la versione nuova non si installa: messaggio e pulsante premibile');
    const f = await foto(page);
    ok(f && dice(f.st, T.errScarico, 'it') && f.btn === (T.riprova && T.riprova.it), '«' + (f && f.st) + '» · «' + (f && f.btn) + '»');
    ok(carichi.length === prima && f && f.ver === 'v' + VERE.apps.cronometro, 'nessuna ricarica: la pagina è ancora quella di prima (' + (f && f.ver) + ')');
    S.paginaAltra = null;
    await tocca(page);
    ok(await arrivata(page, 30000), 'con la pagina della sua versione, «Riprova» porta la versione nuova');
  });

  /* ------------------------------------------------------------------------
   * 5d. Un file solo non arriva e l'installazione fallisce subito, ma gli altri
   *     suoi file continuano ad arrivare (e a contarsi) anche dopo. «Riprova»
   *     premuto in quel momento fa partire un'installazione nuova: i messaggi in
   *     ritardo di quella fallita non devono gonfiarne il conto.
   * ---------------------------------------------------------------------- */
  await caso('CRONOMETRO: I FILE IN RITARDO DI UN\'INSTALLAZIONE FALLITA NON GONFIANO IL CONTO', async () => {
    const { page } = await apri('cronometro');
    ok(await mostraFascia(page, 'cronometro'), 'compare la fascia');
    const T = await testi(page);
    /* ogni messaggio del conto, con lo stato di chi lo manda: questo ascolto è
       messo prima di quello della fascia, quindi annota prima di lei */
    await page.evaluate(() => {
      sessionStorage.setItem('__msg', '[]');
      navigator.serviceWorker.addEventListener('message', (e) => {
        const d = e.data;
        if (!d || d.aggiorna !== 'scarico') return;
        const a = JSON.parse(sessionStorage.getItem('__msg') || '[]');
        a.push({ t: Date.now(), fatti: d.fatti, stato: e.source ? e.source.state : null });
        sessionStorage.setItem('__msg', JSON.stringify(a));
      });
    });
    S.file.cronometro = true; S.lento = 900; S.rottoUno = '/cronometro/race.js';
    await tocca(page);
    ok(await inErrore(page, 15000), 'un file non arriva: l\'installazione fallisce subito');
    let f = await foto(page);
    ok(f && dice(f.st, T.errScarico, 'it'), '«' + (f && f.st) + '»');
    /* gli altri file della prima installazione stanno ancora arrivando: le si dà
       un po' di vantaggio, poi «Riprova» col sito a posto */
    await pausa(2200);
    S.rottoUno = null;
    await registra(page);
    const t1 = await tocca(page);
    await pausa(3500);
    const msg = await page.evaluate(() => JSON.parse(sessionStorage.getItem('__msg') || '[]')).catch(() => []);
    const r = await fasi(page);
    const dopo = msg.filter((m) => m.t >= t1);
    const tardivi = dopo.filter((m) => m.stato === 'redundant');
    const vivi = dopo.filter((m) => m.stato !== 'redundant');
    const viviFino = (t) => Math.max(0, ...vivi.filter((m) => m.t <= t).map((m) => m.fatti));
    ok(tardivi.some((m) => m.fatti > viviFino(m.t)),
       'dopo «Riprova» arrivano ancora messaggi dell\'installazione fallita, più avanti di quella nuova (' +
       tardivi.length + ' in ritardo, fino a ' + Math.max(0, ...tardivi.map((m) => m.fatti)) + '; la nuova è a ' + viviFino(Infinity) + ')');
    const gonfi = r.filter((x) => x.n != null && x.n > viviFino(x.t));
    ok(r.some((x) => x.n != null) && !gonfi.length,
       'il conto a video è quello dell\'installazione nuova' +
       (gonfi.length ? ' — no: a video ' + gonfi[0].n + ' quando la nuova era a ' + viviFino(gonfi[0].t) : ' (fino a ' + Math.max(0, ...r.filter((x) => x.n != null).map((x) => x.n)) + ')'));
    ok(await arrivata(page, 40000), 'e l\'aggiornamento arriva in fondo');
  });

  /* ------------------------------------------------------------------------
   * 5e. Un browser che annuncia lo scaricamento un attimo DOPO aver risposto
   *     alla ricerca. Per la specifica non succede, e in Chromium non succede:
   *     qui lo si SIMULA (per mezzo secondo dopo la ricerca il service worker in
   *     arrivo non si vede, poi arriva `updatefound`), perché gli altri browser
   *     non sono stati provati. Senza l'attesa, al primo tocco usciva «il sito
   *     non la dà ancora» con lo scaricamento in corso.
   * ---------------------------------------------------------------------- */
  await caso('CRONOMETRO: LO SCARICAMENTO ANNUNCIATO UN ATTIMO DOPO LA RICERCA (BROWSER SIMULATO)', async () => {
    const { page, carichi } = await apri('cronometro');
    /* il sito dà la versione nuova solo DOPO che la fascia è comparsa: così il
       browser non la trova da sé riaprendo la pagina, e la cerca il pulsante */
    ok(await mostraFascia(page, 'cronometro'), 'compare la fascia');
    const T = await testi(page);
    S.file.cronometro = true; S.lento = 500;
    await page.evaluate(() => {
      const P = ServiceWorkerRegistration.prototype;
      const cerca = P.update;
      const vero = Object.getOwnPropertyDescriptor(P, 'installing');
      let nascosto = false;
      Object.defineProperty(P, 'installing', { configurable: true, enumerable: true, get() { return nascosto ? null : vero.get.call(this); } });
      P.update = function () {
        const reg = this;
        nascosto = true;
        /* l'annuncio vero (in Chromium arriva subito dopo la risposta alla
           ricerca) non deve passare finché il service worker è nascosto: questo
           ascolto è messo prima di quello della fascia, e lo ferma */
        reg.addEventListener('updatefound', (e) => { if (nascosto) e.stopImmediatePropagation(); });
        return cerca.apply(this, arguments).then((r) => {
          setTimeout(() => { nascosto = false; reg.dispatchEvent(new Event('updatefound')); }, 500);
          return r;
        });
      };
    });
    await registra(page);
    const prima = carichi.length;
    await tocca(page);
    ok(await arrivata(page, 40000), 'la pagina diventa quella nuova al primo tocco');
    await pausa(300);
    const r = await fasi(page);
    ok((await cercate(page)) === 1, 'la versione nuova l\'ha cercata il pulsante (ricerche: ' + (await cercate(page)) + ')');
    const falso = r.find((x) => dice(x.st, T.errNonPronta, 'it'));
    ok(!falso && r.every((x) => x.spento !== false), 'senza un falso «il sito non la dà ancora»' + (falso ? ' — no: «' + falso.st + '»' : ''));
    ok(carichi.length === prima + 1, 'e con una ricarica sola (ricariche: ' + (carichi.length - prima) + ')');
  });

  /* ------------------------------------------------------------------------
   * 6. Due tocchi di fila.
   * ---------------------------------------------------------------------- */
  await caso('CRONOMETRO: DUE TOCCHI DI FILA', async () => {
    const { page, carichi } = await apri('cronometro');
    ok(await mostraFascia(page, 'cronometro'), 'compare la fascia');
    S.file.cronometro = true; S.lento = 400;
    await registra(page);
    const prima = carichi.length;
    await tocca(page);
    await tocca(page);
    await page.evaluate(() => { const b = document.querySelector('#upd button'); b.click(); b.click(); }).catch(() => {});
    ok(await arrivata(page, 30000), 'la pagina diventa quella nuova');
    await pausa(400);
    const nc = await cercate(page);
    ok(nc === 0 || nc === 1, 'al massimo una ricerca della versione nuova, non una per tocco (ricerche: ' + nc + ')');
    ok(carichi.length === prima + 1, 'e una ricarica sola (ricariche: ' + (carichi.length - prima) + ')');
  });

  /* ------------------------------------------------------------------------
   * 7. Il cambio di lingua a metà aggiornamento.
   * ---------------------------------------------------------------------- */
  await caso('CRONOMETRO: CAMBIO DI LINGUA A METÀ AGGIORNAMENTO', async () => {
    const { page } = await apri('cronometro');
    ok(await mostraFascia(page, 'cronometro'), 'compare la fascia');
    const T = await testi(page);
    S.file.cronometro = true; S.lento = 2000;
    await tocca(page);
    ok(await riscontro(page), 'riscontro al tocco');
    await pausa(900);
    await page.selectOption('#lang', 'de');
    await pausa(250);
    const f = await foto(page);
    ok(f && dice(f.st, T.scarico, 'de'), 'la riga di stato passa alla lingua nuova: «' + (f && f.st) + '»');
    ok(f && dice(f.testo, T.testo, 'de') && f.btn === (T.aggiorna && T.aggiorna.de), 'e così il resto della fascia: «' + (f && f.btn) + '»');
    ok(f && f.spento && f.busy === 'true', 'e il pulsante resta spento e occupato');
    ok(await arrivata(page, 30000), 'l\'aggiornamento arriva in fondo lo stesso');
  });

  /* ------------------------------------------------------------------------
   * 8. Movimento ridotto: niente animazione, resta il testo.
   * ---------------------------------------------------------------------- */
  await caso('CRONOMETRO: MOVIMENTO RIDOTTO', async () => {
    const { page } = await apri('cronometro', { contesto: { reducedMotion: 'reduce' } });
    ok(await mostraFascia(page, 'cronometro'), 'compare la fascia');
    S.file.cronometro = true; S.lento = 1200;
    await tocca(page);
    ok(await riscontro(page), 'riscontro al tocco: pulsante spento e riga di stato');
    const f = await foto(page);
    ok(f && (f.giro === 'none' || f.segno === 'none'), 'niente animazione sul pulsante (' + (f && f.giro) + ')');
    ok(await arrivata(page, 30000), 'e l\'aggiornamento arriva in fondo');
  });

  /* ------------------------------------------------------------------------
   * 9. Senza service worker (la pagina servita da un dispositivo locale, o un
   *    browser che non li ha): si ricarica subito, col suo riscontro.
   * ---------------------------------------------------------------------- */
  await caso('CRONOMETRO SENZA SERVICE WORKER', async () => {
    const { page, carichi } = await apri('cronometro', { query: '?sistemi=sim', contesto: { serviceWorkers: 'block' }, sw: false });
    ok(await mostraFascia(page, 'cronometro'), 'compare la fascia');
    const T = await testi(page);
    S.pagina = 1500;
    await registra(page);
    const prima = carichi.length;
    const t0 = await tocca(page);
    ok(await ricaricata(carichi, prima, 6000) && Date.now() - t0 < 4000,
       'si ricarica subito, senza aspettare nessuno (' + (Date.now() - t0) + ' ms, di cui 1500 del server)');
    const primo = (await fasi(page)).find((x) => x.spento === true);
    ok(primo && primo.busy === 'true' && primo.t - t0 < 500 && dice(primo.st, T.ricarico, 'it'),
       'e nel frattempo il riscontro c\'era: dopo ' + (primo ? primo.t - t0 : '—') + ' ms pulsante spento e «' + (primo && primo.st) + '»');
    await pausa(200);
    ok(((await foto(page)) || {}).cerca === '?sistemi=sim', 'allo stesso indirizzo, query compresa');
  });

  /* ------------------------------------------------------------------------
   * 10. Il contagiri DS200/DS300: la stessa fascia, lo stesso pulsante.
   * ---------------------------------------------------------------------- */
  await caso('CONTAGIRI DS200/DS300', async () => {
    const { page, carichi } = await apri('ds200-ds300');
    ok(await mostraFascia(page, 'ds200-ds300'), 'compare la fascia');
    const T = await testi(page);
    S.file['ds200-ds300'] = true; S.lento = 1200;
    await registra(page);
    const prima = carichi.length;
    await tocca(page);
    ok(await riscontro(page), 'riscontro subito dopo il tocco');
    ok(await arrivata(page, 30000), 'la pagina diventa quella nuova (piè: v' + NUOVA + ')');
    await pausa(300);
    const r = await fasi(page);
    const righe = r.map((x) => x.st).filter(Boolean);
    ok(carichi.length === prima + 1, 'con una ricarica sola');
    ok(righe.some((x) => dice(x, T.scarico, 'it')) && righe.some((x) => dice(x, T.ricarico, 'it')), 'le fasi a video');
    const conti = r.filter((x) => x.n != null);
    ok(conti.length > 0 && conti[conti.length - 1].n === fileDi('ds200-ds300') && conti[0].tot === fileDi('ds200-ds300'),
       'il conto vero dei file: fino a ' + (conti.length ? conti[conti.length - 1].n : '—') + ' su ' + fileDi('ds200-ds300'));
    ok(!((await foto(page)) || {}).visibile, 'e la fascia non c\'è più');
  });

  /* ------------------------------------------------------------------------
   * 11. Le altre pagine: la fascia è la stessa, la ricarica è semplice (i loro
   *     file arrivano sempre dalla rete), il riscontro al tocco è lo stesso.
   * ---------------------------------------------------------------------- */
  for (const app of ['ninco', '', 'esp32-installer']) {
    await caso('PAGINA ' + (app || 'indice').toUpperCase() + ': STESSA FASCIA, RICARICA SEMPLICE', async () => {
      const { page, carichi } = await apri(app, { sw: false });
      ok(await mostraFascia(page, app), 'compare la fascia');
      const T = await testi(page);
      let f = await foto(page);
      ok(f && dice(f.testo, T.testo, 'it') && f.btn === (T.aggiorna && T.aggiorna.it) && !f.spento, 'a riposo: «' + (f && f.testo) + '»');
      let lingua = 'it';
      if (app !== 'esp32-installer') {                   // l'installer è solo in italiano
        /* la fascia segue la lingua della pagina, in tutte e cinque */
        const viste = [];
        for (const l of LINGUE.concat('fr')) {
          await page.selectOption('#__langsel', l);
          await pausa(120);
          f = await foto(page);
          if (!(f && dice(f.testo, T.testo, l) && f.btn === (T.aggiorna && T.aggiorna[l]))) viste.push(l + ': «' + (f && f.testo) + '»');
        }
        lingua = 'fr';
        ok(!viste.length, 'cambiando lingua la fascia la segue, in tutte e cinque' + (viste.length ? ' — no: ' + viste.join(' · ') : '') + ' (ora: «' + (f && f.testo) + '»)');
      }
      /* La pagina nuova ci mette tre secondi e mezzo ad arrivare, e l'attesa
         (accorciata per la prova) scade prima: il riscontro al tocco, poi il
         messaggio e «Riprova», poi la pagina arriva lo stesso. */
      const messo = await page.evaluate(() => { if (!window.AGGIORNA || !AGGIORNA.tempi) return false; AGGIORNA.tempi.ricarica = 1200; return true; });
      S.file[app || 'sito'] = true; S.pagina = 3500;
      await registra(page);
      const prima = carichi.length;
      const t0 = await tocca(page);
      ok(await ricaricata(carichi, prima, 15000), 'il tocco ricarica la pagina (' + (Date.now() - t0) + ' ms, di cui 3500 del server)');
      const r = await fasi(page);
      const primo = r.find((x) => x.spento === true);
      ok(primo && primo.busy === 'true' && primo.t - t0 < 500 && dice(primo.st, T.ricarico, lingua),
         'riscontro subito dopo il tocco: dopo ' + (primo ? primo.t - t0 : '—') + ' ms pulsante spento e «' + (primo && primo.st) + '»');
      const poi = r.find((x) => x.spento === false && x.t > (primo ? primo.t : 0));
      ok(messo && poi && dice(poi.st, T.errRicarica, lingua) && poi.btn === (T.riprova && T.riprova[lingua]) && poi.busy !== 'true',
         'se la pagina tarda, la fascia lo dice e il pulsante torna premibile: dopo ' + (poi ? poi.t - t0 : '—') + ' ms «' + (poi && poi.st) + '» · «' + (poi && poi.btn) + '»');
      await pausa(500);
      f = await foto(page);
      ok(f && !f.visibile && (app === '' || (f.ver || '').indexOf(NUOVA) >= 0), 'la pagina arrivata è quella nuova (' + (f && f.ver) + '), senza più la fascia');
    });
  }

  console.log('\n== ERRORI JS ==');
  if (errori.length) { errori.slice(0, 10).forEach((e) => console.log('  ⚠️  ' + e)); fail += errori.length; }
  else console.log('  ✅ nessun errore JS');

  await browser.close();
  sblocca();
  if (server.closeAllConnections) server.closeAllConnections();
  await new Promise((r) => server.close(r));
  console.log(fail ? `\n❌ ${fail} PROBLEMI` : '\n✅ TUTTO OK');
  process.exit(fail ? 1 : 0);
})();

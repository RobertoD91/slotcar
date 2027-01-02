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
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push(String(e)));

  // ---------- landing ----------
  console.log('\n== LANDING ==');
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  ok((await page.title()) === 'Slot Car Web Tools', 'titolo: ' + (await page.title()));
  ok((await page.locator('h1').innerText()) === 'Slot Car Web Tools', 'h1 corretto');

  const cards = await page.locator('.card').count();
  ok(cards === 9, `card totali = ${cards} (attese 9)`);
  const links = await page.locator('a.card').count();
  ok(links === 9, `card cliccabili = ${links} (attese 9, tutte attive)`);

  // i18n: nessuna chiave grezza rimasta a video
  const body = await page.locator('body').innerText();
  const rawKeys = ['carDesc', 'dsDesc', 'secOxigen', 'badgeActive', 'dsFlashDesc', 'techPwa'];
  ok(!rawKeys.some(k => body.includes(k)), 'i18n applicata (nessuna chiave grezza)');

  // sezioni + card nuove
  ok(body.includes('oXigen') && body.includes('DS Electronic') && body.includes('Ninco'),
    'tutte e tre le sezioni presenti (oXigen, DS Electronic, Ninco)');
  ok(body.includes('DS200'), 'card DS200 presente');

  // disclaimer iniettato da i18n.js, e ora nomina anche DS Electronic
  const disc = await page.locator('#__disc').innerText();
  ok(disc.length > 100, 'disclaimer iniettato');
  ok(disc.includes('DS Electronic'), 'disclaimer nomina DS Electronic');
  ok(disc.includes('Slot.it'), 'disclaimer nomina Slot.it');
  ok(disc.includes('Ninco'), 'disclaimer nomina Ninco');

  // selettore lingua
  ok(await page.locator('#__langsel').count() === 1, 'selettore lingua presente');

  // banner compatibilità: devono seguire la presenza REALE dell'API nel browser
  // (headless Chromium ha navigator.serial ma non navigator.bluetooth)
  const hasBt = await page.evaluate(() => !!navigator.bluetooth);
  const hasSer = await page.evaluate(() => !!navigator.serial);
  ok((await page.locator('#nobt').isVisible()) === !hasBt,
    `banner Web Bluetooth coerente (API presente=${hasBt})`);
  ok((await page.locator('#noser').isVisible()) === !hasSer,
    `banner Web Serial coerente (API presente=${hasSer})`);

  // Footer: la versione arriva da version.json. Non la scrivo a mano nel test (si
  // sfasa ad ogni release): controllo l'invariante vero, cioè che version.json e la
  // costante SITE_VERSION nella pagina coincidano — se divergono, l'utente si becca
  // il banner "Aggiorna" a vuoto ad ogni caricamento.
  await page.waitForFunction(() => document.getElementById('ver').textContent !== '…', null, { timeout: 5000 });
  const ver = await page.locator('#ver').innerText();
  const site = await page.evaluate(() => fetch('version.json').then(r => r.json()).then(j => j.site));
  ok(ver.includes(site), `footer mostra la versione di version.json (${site}): ${ver}`);
  ok(!(await page.locator('#upd').isVisible()),
    'SITE_VERSION == version.json (nessun banner "aggiorna" spurio)');

  // Avviso "versioni di sviluppo" e nastro fork-me
  ok(await page.locator('#dev').isVisible(), 'avviso "versioni di sviluppo" visibile');
  const devTxt = await page.locator('#dev').innerText();
  ok(/end users|utente finale|usuario final/i.test(devTxt), 'avviso dice che non è per utenti finali');
  const rib = page.locator('.ghribbon a');
  ok(await rib.isVisible(), 'nastro "Fork me on GitHub" visibile');
  ok((await rib.getAttribute('href')).includes('github.com/RobertoD91/slotcar'), 'nastro punta al repo');
  // il nastro non deve coprire il selettore lingua
  const overlap = await page.evaluate(() => {
    const a = document.querySelector('.ghribbon a'), s = document.getElementById('__langsel');
    if (!a || !s) return 'manca un elemento';
    const r = a.getBoundingClientRect(), q = s.getBoundingClientRect();
    return !(r.right < q.left || r.left > q.right || r.bottom < q.top || r.top > q.bottom);
  });
  ok(overlap === false, 'nastro e selettore lingua non si sovrappongono');

  // La card in evidenza sta in cima, prima di tutte le sezioni, e porta al cronometro.
  const hero = page.locator('.hero');
  ok(await hero.isVisible(), 'card "Cronometro web" in evidenza presente');
  ok(await page.locator('a.hero').count() === 1, 'la card in evidenza è cliccabile');
  ok((await page.locator('a.hero').getAttribute('href')) === 'cronometro/',
    'la card in evidenza porta al cronometro');
  const order = await page.evaluate(() => {
    const h = document.querySelector('.hero'), s = document.querySelector('h2');
    return h && s ? (h.compareDocumentPosition(s) & Node.DOCUMENT_POSITION_FOLLOWING) > 0 : false;
  });
  ok(order === true, 'la card in evidenza precede la prima sezione');
  // I titoli di sezione devono essere ben piu' grandi del testo delle card.
  const sizes = await page.evaluate(() => {
    const h2 = parseFloat(getComputedStyle(document.querySelector('h2')).fontSize);
    const p  = parseFloat(getComputedStyle(document.querySelector('.card p')).fontSize);
    return { h2, p };
  });
  ok(sizes.h2 >= 24 && sizes.h2 > sizes.p * 1.7,
    `sezioni ben piu' grandi del testo (h2=${sizes.h2}px vs card=${sizes.p}px)`);

  // ---------- cambio lingua ----------
  console.log('\n== LINGUA EN ==');
  await page.selectOption('#__langsel', 'en');
  await page.waitForTimeout(150);
  const bodyEn = await page.locator('body').innerText();
  ok(bodyEn.includes('Car configurator'), 'testo tradotto in EN');
  ok(bodyEn.includes('DS200 / DS300 lap counter'), 'card DS200 tradotta in EN');
  ok((await page.locator('#__disc').innerText()).includes('Independent, unofficial'), 'disclaimer EN');
  ok((await page.locator('#ver').innerText()).includes('site v'), 'footer ri-renderizzato in EN');
  /* La lingua è UNA per tutto il sito: i motori di traduzione sono tre (i18n.js e
     quelli di cronometro e DS200) e ognuno aveva la sua chiave, quindi scegliere
     l'inglese qui non cambiava le altre due app. Ora leggono tutti "lang". */
  // Spagnolo, non inglese: il browser dei test è già in inglese, e con "en" il
  // controllo passerebbe anche se ogni app ripiegasse sulla lingua del browser.
  await page.selectOption('#__langsel', 'es');
  for (const path of ['cronometro/', 'ds200-ds300/']) {
    await page.goto(BASE + '/' + path, { waitUntil: 'networkidle' });
    const l = await page.evaluate(() => document.documentElement.lang);
    ok(l === 'es', `${path.padEnd(14)} segue la lingua scelta nell'indice (lang=${l})`);
  }
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  await page.selectOption('#__langsel', 'it');

  // ---------- ogni app: carica + link di ritorno ----------
  console.log('\n== APP ==');
  const apps = [
    ['cronometro/', 'Slot Car Web Tools'],
    // il menu limitato da chi serve il sito: la targhetta e l'aiuto di oXigen a video
    ['cronometro/?sistemi=oxigen', 'Slot Car Web Tools'],
    ['car-config/', 'Slot Car Web Tools'],
    ['remote-config/', 'Slot Car Web Tools'],
    ['lane-config/', 'Slot Car Web Tools'],
    ['chron02/', 'Slot Car Web Tools'],
    ['o2-bootloader/', 'Slot Car Web Tools'],
    ['guida-oxigen/', 'Slot Car Web Tools'],
    ['ds200-ds300/', 'Slot Car Web Tools'],
    ['esp32-installer/', 'Slot Car Web Tools'],
    ['ninco/', 'Slot Car Web Tools'],
  ];
  for (const [path, back] of apps) {
    const before = errors.length;
    const resp = await page.goto(BASE + '/' + path, { waitUntil: 'networkidle' });
    const txt = await page.locator('body').innerText();
    const okStatus = resp.status() === 200;
    const okBack = txt.includes(back);
    // scarta i fallimenti di rete verso il CDN esterno (bloccato in sandbox)
    const nuovi = errors.slice(before).filter(e => !/Failed to load resource/.test(e));
    ok(okStatus && okBack && nuovi.length === 0,
      `${path.padEnd(18)} status=${resp.status()} back-link=${okBack ? 'sì' : 'NO'} erroriJS=${nuovi.length}`);
  }

  // ---------- nessuna chiave i18n grezza a video, su NESSUNA pagina ----------
  // (l'indice lo controlla gia' sopra; qui becco le app che renderizzano da JS
  // prima che i18n.js abbia costruito il dizionario)
  console.log('\n== I18N NELLE APP ==');
  for (const [path] of apps) {
    await page.goto(BASE + '/' + path, { waitUntil: 'networkidle' });
    const txt = await page.locator('body').innerText();
    // Una chiave grezza è una parola isolata che nessuno scriverebbe in una frase.
    // Due famiglie, perché le app usano due convenzioni: camelCase ("stDisc",
    // le app oXigen) e puntata ("hdr.pos", DS200 e cronometro).
    const camel = txt.match(/(^|\s)(st[A-Z]\w+|no[A-Z]\w+|hdr[A-Z]\w+|col[A-Z]\w+|btn[A-Z]\w+|title[A-Z]\w+|v[A-Z]\w+)(\s|$)/g) || [];
    const dotted = txt.match(/(^|\s)(app|setup|btn|hdr|state|info|tbl|mode|sys|foot|log|gap|slot|tts|time|cmd|func|lb|events|status|badge|sem|snd)\.[a-zA-Z][\w.]*(\s|$)/g) || [];
    const raw = camel.concat(dotted).map(x => x.trim());
    ok(raw.length === 0, `${path.padEnd(18)} nessuna chiave i18n grezza${raw.length ? ' → ' + raw.join(', ') : ''}`);
  }

  // ---------- navigazione: indice -> app -> indietro ----------
  console.log('\n== NAVIGAZIONE ==');
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  await page.locator('a.card[href="ds200-ds300/"]').click();
  await page.waitForLoadState('networkidle');
  ok(page.url().endsWith('/ds200-ds300/'), 'indice -> DS200: ' + page.url());
  await page.locator('a[href="../"]').first().click();
  await page.waitForLoadState('networkidle');
  ok(page.url().replace(/\?.*/, '') === BASE + '/', 'DS200 -> indice: ' + page.url());

  // ---------- il parser DS200 è caricato e funziona nel browser ----------
  console.log('\n== PARSER DS200 (nel browser) ==');
  await page.goto(BASE + '/ds200-ds300/', { waitUntil: 'networkidle' });
  const parser = await page.evaluate(() => (typeof DS200 === 'object' ? Object.keys(DS200).join(',') : 'ASSENTE'));
  ok(parser !== 'ASSENTE', 'oggetto DS200 esposto: ' + parser);

  // Il baud deve partire a 4800 (DS200) e non farsi ripristinare dal browser.
  const baud = await page.evaluate(() => {
    const s = document.getElementById('baud');
    return { val: s.value, auto: s.getAttribute('autocomplete'),
             opts: [...s.options].map(o => o.value).join(',') };
  });
  ok(baud.val === '4800', 'baud predefinito = 4800 (DS200), letto: ' + baud.val);
  ok(baud.auto === 'off', 'autocomplete=off (il browser non ripristina il valore vecchio)');
  ok(baud.opts.includes('57600'), 'in elenco c\'è anche 57600 (DS300)');

  // ---------- niente scorrimento orizzontale su schermo stretto ----------
  // Una tabella larga che sborda fa scorrere la PAGINA: si sposta tutto — titoli,
  // testo, pulsanti — per colpa di una colonna sola. Va avvolta in .tbwrap.
    /* ⭐ Le fasce partono nascoste con l'attributo `hidden`: `.banner` non nasconde
     più da sé (c'è chi la accende con `style.display`, che scavalca una classe,
     e chi togliendo `hidden`, che invece non la scavalca). Se una perde
     l'attributo resta accesa per sempre — ed è successo davvero: il contagiri
     Ninco diceva «browser non supportato» su un Chrome che la Web Serial ce
     l'ha. È un difetto strutturale, quindi si controlla nel markup. */
  /* L'interruttore chiaro/scuro e le bandierine stanno su TUTTE le pagine: se
     una si dimentica `tema.js` non se ne accorge nessuno, perché la pagina
     funziona lo stesso — semplicemente non si può più cambiare tema lì. */
  console.log('\n== TEMA E LINGUA: SU TUTTE LE PAGINE ==');
  const cornice = await ctx.newPage();
  for (const [path] of apps.concat([['', 'indice']])) {
    await cornice.goto(BASE + '/' + path, { waitUntil: 'networkidle' });
    await cornice.waitForTimeout(150);
    const r = await cornice.evaluate(() => {
      const b = document.getElementById('__temabtn');
      const sel = document.getElementById('__langsel') || document.getElementById('lang');
      const opt = sel ? [...sel.options].map((o) => o.textContent) : [];
      return { tema: !!b, lingue: opt.length, bandiere: opt.filter((x) => /\uD83C[\uDDE6-\uDDFF]/.test(x)).length };
    });
    ok(r.tema, `${(path || 'indice/').padEnd(18)} ha l'interruttore del tema`);
    /* L'installer ESP32 non ha il selettore: è italiano e basta, ed è un punto
       aperto dichiarato in CLAUDE.md. Qui si dice, non si finge che vada bene. */
    if (r.lingue === 0) console.log(`  ℹ️  ${(path || 'indice/').padEnd(18)} nessun selettore lingua (punto aperto)`);
    else ok(r.bandiere === r.lingue,
       `${(path || 'indice/').padEnd(18)} bandierine su tutte le lingue (${r.bandiere}/${r.lingue})`);
  }
  // e il tema si applica davvero, non solo l'attributo
  await cornice.click('#__temabtn');            // auto -> chiaro
  await cornice.click('#__temabtn');            // chiaro -> scuro
  const scuro = await cornice.evaluate(() =>
    getComputedStyle(document.documentElement).getPropertyValue('--bg').trim());
  ok(scuro === '#0b0f17', 'premendo il pulsante il tema scuro si applica davvero: --bg = ' + scuro);
  await cornice.close();

  console.log('\n== FASCE: PARTONO NASCOSTE ==');
  const fasce = await ctx.newPage();
  for (const [path] of apps.concat([['', 'indice']])) {
    await fasce.goto(BASE + '/' + path, { waitUntil: 'domcontentloaded' });
    /* Si guarda il MARKUP scaricato, non il DOM vivo: le fasce si accendono
       togliendo `hidden`, e una pagina che deve accenderne una (qui manca il Web
       Bluetooth) lo fa prima ancora di DOMContentLoaded. */
    const accese = await fasce.evaluate(async () => {
      const html = await (await fetch(location.href, { cache: 'no-store' })).text();
      const doc = new DOMParser().parseFromString(html, 'text/html');
      return [...doc.querySelectorAll('.banner')]
        .filter((e) => !e.hasAttribute('hidden'))
        .map((e) => e.id || e.className);
    });
    ok(accese.length === 0, `${(path || 'indice/').padEnd(18)} ` +
       (accese.length ? 'fascia SENZA hidden: ' + accese.join(', ') : 'tutte con hidden'));
  }
  await fasce.close();

  console.log('\n== SCHERMO STRETTO (320px) ==');
  const stretta = await ctx.newPage();
  await stretta.setViewportSize({ width: 320, height: 700 });
  for (const [path] of apps.concat([['', 'indice']])) {
    await stretta.goto(BASE + '/' + path, { waitUntil: 'networkidle' });
    /* nel cronometro in ogni vista (il tabellone e le sezioni delle impostazioni):
       la più larga */
    const lm = await V.largo(stretta);
    const m = { sw: lm.doc, cw: lm.cli };
    ok(m.sw <= m.cw + 1, `${(path || 'indice/').padEnd(18)} non sborda (documento ${m.sw}, finestra ${m.cw})`);
  }
  /* Il semaforo del cronometro a 320 px, ACCESO: a pagina appena aperta è
     nascosto, e una barra di cinque luci che sborda non la vedrebbe nessuno.
     Simulazione col semaforo di serie (F1): la prima luce è subito. */
  await stretta.goto(BASE + '/cronometro/', { waitUntil: 'networkidle' });
  ok(await stretta.locator('#luci').isHidden(), 'cronometro/         il semaforo parte nascosto');
  await stretta.selectOption('#sys', 'sim');
  await stretta.locator('#connect').click();
  await stretta.waitForTimeout(150);
  await stretta.locator('#start').click();
  await stretta.waitForTimeout(100);
  const sem = await stretta.evaluate(() => ({
    vis: !document.getElementById('luci').hidden, n: document.querySelectorAll('#luci .lamp.on').length,
    sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth,
    txt: document.getElementById('clockPanel').innerText + ' ' + document.getElementById('stop').innerText
  }));
  ok(sem.vis && sem.n === 1, 'cronometro/         la prima luce del semaforo si accende');
  ok(sem.sw <= sem.cw + 1, `cronometro/         col semaforo acceso non sborda (documento ${sem.sw}, finestra ${sem.cw})`);
  ok(!/\b(sem|info|btn|snd)\.[a-zA-Z]/.test(sem.txt), 'cronometro/         nessuna chiave grezza nel semaforo: ' + sem.txt.replace(/\s+/g, ' ').trim());
  await stretta.locator('#reset').click();
  await stretta.close();

  /* ⭐ La cornice è la stessa su tutte le pagine: titolo = h1 + « — Slot Car
     Web Tools», h1 = titolo della card nell'indice (nella stessa lingua), piè
     con la versione che sta girando, fascia «Aggiorna». Ognuna di queste cose
     si era persa su qualche pagina — la guida perdeva il suffisso traducendo,
     il DS200 metteva la versione nel titolo, solo tre pagine la mostravano nel
     piè, e le due PWA non avevano la fascia — e nessun test lo vedeva perché
     ogni pagina, da sola, funzionava. */
  console.log('\n== CORNICE: TITOLO, PIÈ, «AGGIORNA» ==');
  const versioni = await (await fetch(BASE + '/version.json')).json();
  const card = {
    'cronometro/': '.hero h3', 'car-config/': 'a.card[href="car-config/"] h3',
    'remote-config/': 'a.card[href="remote-config/"] h3', 'chron02/': 'a.card[href="chron02/"] h3',
    'lane-config/': 'a.card[href="lane-config/"] h3',
    'o2-bootloader/': 'a.card[href="o2-bootloader/"] h3', 'guida-oxigen/': 'a.card[href="guida-oxigen/"] h3',
    'ds200-ds300/': 'a.card[href="ds200-ds300/"] h3', 'esp32-installer/': 'a.card[href="esp32-installer/"] h3',
    'ninco/': 'a.card[href="ninco/"] h3',
  };
  const cornice2 = await ctx.newPage();
  const leggiCornice = () => cornice2.evaluate(() => {
    const h1 = document.querySelector('h1');
    const nome = h1 ? (h1.querySelector('[data-i18n]') || h1).textContent.trim() : '';
    /* Nel cronometro (0.11.0) il piè sta nella sezione «Registro e informazioni»
       delle impostazioni, non in fondo alla pagina: sul tabellone non resta
       niente che non serva in gara. Lì la versione è scritta «Versione N». */
    const ver = document.querySelector('body > footer .ver') ||
                document.querySelector('#vistaImp section[data-sez="registro"] footer .ver');
    const upd = document.getElementById('upd');
    const bottone = upd && upd.querySelector('button');
    return { titolo: document.title, h1: nome, ver: ver ? ver.textContent.trim() : null,
             upd: !!(upd && upd.classList.contains('banner')), updVisibile: !!(upd && upd.offsetParent),
             /* la fascia la riempie aggiorna.js: senza, si accenderebbe vuota */
             updPiena: !!(upd && bottone && bottone.textContent.trim() && upd.querySelector('[role=status]') &&
                          upd.textContent.trim().length > bottone.textContent.trim().length) };
  });
  for (const lingua of ['it', 'en', 'es']) {
    await cornice2.goto(BASE + '/', { waitUntil: 'networkidle' });
    await cornice2.selectOption('#__langsel', lingua);
    const titoli = {};
    for (const [p, sel] of Object.entries(card)) titoli[p] = (await cornice2.locator(sel).innerText()).trim();
    for (const p of Object.keys(card)) {
      /* L'installer è solo in italiano (decisione dell'utente): si confronta
         solo con la card italiana. */
      if (p === 'esp32-installer/' && lingua !== 'it') continue;
      await cornice2.goto(BASE + '/' + p, { waitUntil: 'networkidle' });
      const c = await leggiCornice();
      ok(c.titolo === c.h1 + ' — Slot Car Web Tools' && c.h1 === titoli[p],
        `${lingua} ${p.padEnd(17)} titolo «${c.titolo}», card «${titoli[p]}»`);
      if (lingua !== 'it') continue;
      const attesa = (p === 'cronometro/' ? 'Versione ' : 'v') + versioni.apps[p.replace(/\/$/, '')];
      ok(c.ver === attesa && c.upd && !c.updVisibile,
        `${p.padEnd(18)} piè «${c.ver}» (atteso ${attesa}), fascia «Aggiorna» presente e spenta`);
    }
  }
  /* E la fascia si accende davvero quando version.json pubblica un'altra
     versione — su TUTTE le pagine, PWA comprese. */
  await cornice2.route('**/version.json*', (r) => r.fulfill({
    contentType: 'application/json',
    body: JSON.stringify({ site: '0.0.0', apps: Object.fromEntries(Object.keys(versioni.apps).map((k) => [k, '0.0.0'])) }),
  }));
  for (const p of [''].concat(Object.keys(card))) {
    await cornice2.goto(BASE + '/' + p, { waitUntil: 'networkidle' });
    const c = await leggiCornice();
    ok(c.updVisibile && c.updPiena,
      `${(p || 'indice/').padEnd(18)} con una versione nuova pubblicata compare «Aggiorna», col testo e il pulsante`);
  }
  await cornice2.close();

  /* ⭐ Le cache stanno per ORIGINE, non per cartella: Cronometro e DS200 le
     tengono nello stesso posto. Ognuno all'attivazione cancellava «tutto quello
     che non si chiama come me», quindi aperto il DS200 spariva la cache del
     cronometro — che offline non si apriva più. E il service worker di radice
     metteva in cache ogni `version.json?_=<ora>`: una copia per pagina aperta,
     senza limite. Nessuno dei due difetti si vede a rete accesa: si contano le
     cache. Contesto nuovo, così si parte da zero. */
  console.log('\n== SERVICE WORKER E CACHE ==');
  const swCtx = await browser.newContext();
  const sw = await swCtx.newPage();
  const cache = () => sw.evaluate(async () => {
    const out = { nomi: [], versioni: 0 };
    for (const k of await caches.keys()) {
      out.nomi.push(k);
      const c = await caches.open(k);
      out.versioni += (await c.keys()).filter((r) => /\/version\.json/.test(r.url)).length;
    }
    return out;
  });
  /* La cache-first riempie la sua cache all'installazione: si aspetta che ci sia. */
  const aspettaCache = async (prefisso) => {
    for (let i = 0; i < 40; i++) {
      if ((await cache()).nomi.some((k) => k.startsWith(prefisso))) return true;
      await sw.waitForTimeout(250);
    }
    return false;
  };
  await sw.goto(BASE + '/', { waitUntil: 'networkidle' });
  await sw.goto(BASE + '/cronometro/', { waitUntil: 'networkidle' });
  ok(await aspettaCache('cronometro-'), 'il cronometro ha la sua cache');
  await sw.goto(BASE + '/ds200-ds300/', { waitUntil: 'networkidle' });
  ok(await aspettaCache('ds200-'), 'il DS200 ha la sua cache');
  await sw.waitForTimeout(500);                 // l'attivazione cancella le vecchie
  let c = await cache();
  ok(c.nomi.some((k) => k.startsWith('cronometro-')) && c.nomi.some((k) => k.startsWith('ds200-')),
    'dopo cronometro e DS200 ci sono ENTRAMBE le cache: ' + c.nomi.join(', '));
  /* version.json: aprendo più pagine le copie non devono crescere (e infatti
     non ce ne deve essere nessuna: va sempre in rete). */
  const prima = c.versioni;
  for (const p of ['', 'car-config/', 'chron02/', 'guida-oxigen/', 'ninco/', '']) {
    await sw.goto(BASE + '/' + p, { waitUntil: 'networkidle' });
  }
  c = await cache();
  ok(c.versioni === 0 && c.versioni <= prima,
    `version.json non finisce in cache aprendo sei pagine (copie: ${prima} → ${c.versioni})`);
  /* Lo stub della vecchia app DS200 deve togliere solo il SUO service worker e le
     SUE cache: il cronometro deve restare installato e con la cache piena. */
  await sw.goto(BASE + '/ds200/');
  await sw.waitForURL(/ds200-ds300\/$/, { timeout: 6000 }).catch(() => {});
  await sw.waitForLoadState('networkidle');
  c = await cache();
  const scope = await sw.evaluate(async () =>
    (await navigator.serviceWorker.getRegistrations()).map((r) => r.scope.replace(location.origin, '')));
  ok(c.nomi.some((k) => k.startsWith('cronometro-')) && scope.includes('/cronometro/'),
    'lo stub ds200/ non tocca il cronometro (cache: ' + c.nomi.join(', ') + ' · sw: ' + scope.join(' ') + ')');
  /* Offline, il cronometro si apre anche con una query che non ha mai visto
     (`?sistemi=…`, il menu limitato da chi serve il sito): la pagina in cache si
     cerca ignorando la query. Prima offline si apriva solo l'indirizzo esatto. */
  await swCtx.setOffline(true);
  let offline = null;
  try {
    await sw.goto(BASE + '/cronometro/?sistemi=oxigen', { waitUntil: 'load' });
    await sw.waitForTimeout(300);
    offline = await sw.evaluate(() => [...document.querySelectorAll('#sys option')].map((o) => o.value).join());
  } catch (e) { offline = 'non si apre: ' + String(e).split('\n')[0]; }
  await swCtx.setOffline(false);
  ok(offline === 'oxigen', 'offline, cronometro/?sistemi=oxigen si apre dalla cache, col solo oXigen: ' + offline);
  await swCtx.close();

  console.log('\n== ERRORI CONSOLE ==');
  // L'unica risorsa esterna del sito è esp-web-tools (unpkg) su flash.html: in questa
  // sandbox l'egress è bloccato, quindi quel fallimento è atteso e non conta come bug.
  const cdn = errors.filter(e => /Failed to load resource/.test(e));
  const real = errors.filter(e => !/Failed to load resource/.test(e));
  if (cdn.length) console.log(`  ℹ️  ${cdn.length} risorsa esterna non caricata (unpkg/esp-web-tools, egress bloccato qui)`);
  if (real.length) { real.slice(0, 10).forEach(e => console.log('  ⚠️  ' + e)); fail += real.length; }
  else console.log('  ✅ nessun errore JS su tutte le pagine');

  await browser.close();
  console.log(fail ? `\n❌ ${fail} PROBLEMI` : '\n✅ TUTTO OK');
  process.exit(fail ? 1 : 0);
})();

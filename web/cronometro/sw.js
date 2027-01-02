/* Service worker del Cronometro web — cache-first, perche' in pista il wifi
 * spesso non c'e' e l'applicazione deve aprirsi lo stesso.
 *
 * ⚠️ Ad ogni pubblicazione va alzato CACHE **e** le query ?v= qui sotto e in
 * index.html: con la cache-first, se non cambia il nome, chi ha gia' aperto la
 * pagina resta sulla copia vecchia per sempre. Lo controlla check-versions.js.
 *
 * ⚠️ All'attivazione si cancellano SOLO le cache col prefisso `cronometro-`.
 * Prima si cancellava «tutto quello che non si chiama come me»: sullo stesso
 * dominio c'e' anche la cache del contagiri DS200, che faceva lo stesso, e i due
 * si cancellavano a vicenda — aperto il DS200, il cronometro offline non si
 * apriva piu'. Per lo stesso motivo si cerca solo nella propria cache.
 *
 * `version.json` non passa di qui: serve a sapere se c'e' una versione nuova, e
 * una copia in cache risponderebbe sempre «no».
 *
 * ⚠️ La PAGINA si cerca ignorando la query: il cronometro si può aprire con
 * `?sistemi=…` (il menu limitato ai sistemi chiesti), e senza `ignoreSearch`
 * quell'indirizzo non trovava `./` in cache — offline si apriva solo se era già
 * stato visitato così com'è. Solo per le pagine: nei file la query `?v=` è la
 * versione, e ignorarla darebbe la copia vecchia. */
const PREFISSO = 'cronometro-';
const CACHE = PREFISSO + 'v0.10.3';
const ASSETS = [
  './',
  './index.html',
  '../ui.css?v=0.10.3',
  '../tema.js?v=0.10.3',
  './styles.css?v=0.10.3',
  './i18n.js?v=0.10.3',
  './race.js?v=0.10.3',
  './manche.js?v=0.10.3',
  './serie-ds.js?v=0.10.3',
  './sistemi/registry.js?v=0.10.3',
  './sistemi/semaforo.js?v=0.10.3',
  './sistemi/sim.js?v=0.10.3',
  '../ds200-ds300/ds200.js?v=0.10.3',
  './sistemi/ds200.js?v=0.10.3',
  './sistemi/esp32.js?v=0.10.3',
  './sistemi/ble.js?v=0.10.3',
  '../seriale.js?v=0.10.3',
  '../oxigen/testi.js?v=0.10.3',
  '../oxigen/dongle.js?v=0.10.3',
  './sistemi/oxigen.js?v=0.10.3',
  './suoni.js?v=0.10.3',
  '../aggiorna.js?v=0.10.3',
  './app.js?v=0.10.3',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
];

/* ⭐ L'installazione scarica i file UNO PER UNO, non con `cache.addAll`, per tre
 * ragioni (viste col pulsante «Aggiorna», vedi ../aggiorna.js):
 *
 * - `cache: 'reload'`: ogni file si chiede alla RETE, scavalcando la cache del
 *   browser. Il sito risponde con `max-age=600`, e `./` e `./index.html` non
 *   hanno la query `?v=`: con `addAll`, se il browser aveva chiesto la pagina
 *   meno di dieci minuti prima (la prima visita, o l'installazione della
 *   versione precedente), nella cache della versione NUOVA finiva la pagina
 *   VECCHIA, e ci restava, perché questa cache non si rinnova fino alla
 *   versione dopo: service worker nuovo, pagina vecchia. Visto nei test, con
 *   un sito finto che risponde con lo stesso `max-age`: dopo l'aggiornamento
 *   la pagina a video era ancora la vecchia, con la fascia «Aggiorna» accesa.
 * - il conto: dopo ogni file messo in cache lo si dice alle pagine aperte
 *   (`{aggiorna:'scarico', fatti, totale}`), che così mostrano un avanzamento
 *   vero invece di un'attesa muta. Chi non ascolta non se ne accorge.
 * - la pagina dev'essere di QUESTA versione: prima di metterla in cache si
 *   guarda che chiami `app.js` con la stessa versione di questo elenco
 *   (`SEGNO`; check-versions.js vuole quella query uguale dappertutto). Se il
 *   sito dà il service worker nuovo ma la pagina ancora vecchia (una
 *   pubblicazione a metà, una copia intermedia non ancora rinnovata),
 *   l'installazione fallisce e si riprova dopo. Installata così, la versione
 *   nuova prendeva il comando con la pagina vecchia dentro e, attivandosi,
 *   buttava la cache di prima (la pagina vecchia chiede i suoi file con la
 *   `?v=` di prima, che nella cache nuova non ci sono); e «Aggiorna» non aveva
 *   più niente da scaricare, anche col sito tornato a posto. Visto nei test,
 *   col sito finto che dà la pagina vecchia accanto al service worker nuovo;
 *   che sul sito vero capiti è un'ipotesi.
 *
 * Come con `addAll`, basta un file che non arriva (o una risposta che non è
 * 200) e l'installazione fallisce: resta al comando la versione di prima, con
 * la sua cache intera. I file già scritti nella cache nuova non li legge
 * nessuno, e il tentativo dopo li riscrive. */
const FILE_APP = ASSETS.find((u) => u.indexOf('./app.js?v=') === 0);
const SEGNO = FILE_APP ? FILE_APP.slice(2) : '';   // app.js con la sua query, com'è scritto nella pagina
const PAGINE = ['./', './index.html'];
/* La pagina chiama `app.js` con QUESTA versione? La versione deve finire lì:
   una «1.2.3» sta scritta anche dentro «1.2.30», che è un'altra. */
function haSegno(html) {
  for (let i = html.indexOf(SEGNO); i >= 0; i = html.indexOf(SEGNO, i + 1)) {
    if (!/[0-9A-Za-z._-]/.test(html.charAt(i + SEGNO.length))) return true;
  }
  return false;
}
function dillo(fatti) {
  self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    .then((pagine) => pagine.forEach((p) => {
      if (p.url.indexOf(self.registration.scope) === 0) {
        p.postMessage({ aggiorna: 'scarico', fatti: fatti, totale: ASSETS.length });
      }
    }))
    .catch(() => {});
}
async function scarica() {
  const cache = await caches.open(CACHE);
  let fatti = 0;
  dillo(0);
  await Promise.all(ASSETS.map(async (u) => {
    const res = await fetch(new Request(u, { cache: 'reload' }));
    if (!res.ok) throw new Error(u + ': ' + res.status);
    if (SEGNO && PAGINE.indexOf(u) >= 0 && !haSegno(await res.clone().text())) {
      throw new Error(u + ': non è la pagina di questa versione');
    }
    await cache.put(u, res);
    fatti += 1;
    dillo(fatti);
  }));
}

self.addEventListener('install', (e) => {
  e.waitUntil(scarica().then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys
        .filter((k) => k.indexOf(PREFISSO) === 0 && k !== CACHE)
        .map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.endsWith('/version.json')) return;   // sempre dalla rete
  const pagina = req.mode === 'navigate';
  e.respondWith(
    caches.open(CACHE).then((cache) => cache.match(req, { ignoreSearch: pagina }).then((cached) =>
      cached ||
      fetch(req).then((res) => {
        if (res.ok) cache.put(req, res.clone()).catch(() => {});
        return res;
      }).catch(() => cached)
    ))
  );
});

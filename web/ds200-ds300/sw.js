/* Service worker — offline cache for the DS200 PWA. */
/* Bump CACHE on every release so clients drop the old assets (check-versions.js
   pretende che CACHE e le query ?v= portino APP_VERSION).

   ⚠️ All'attivazione si cancellano SOLO le cache col prefisso `ds200-`, che sono
   quelle di questa app: le sue versioni vecchie e quelle della vecchia app che
   stava in ../ds200/. Prima si cancellava «tutto quello che non si chiama come
   me», e sullo stesso dominio c'e' la cache del Cronometro web, che faceva lo
   stesso: si cancellavano a vicenda, e il cronometro offline non si apriva piu'.

   Il nome e' `ds200-ds300-…` e non piu' `ds200-v…`: cosi' lo stub in ../ds200/,
   che deve buttare via le cache della VECCHIA app, le riconosce senza toccare
   queste.

   `version.json` non passa di qui: una copia in cache direbbe sempre che non
   c'e' niente di nuovo. */
const PREFISSO = 'ds200-';
const CACHE = 'ds200-ds300-v1.7.7';
const ASSETS = [
  './',
  './index.html',
  '../ui.css?v=1.7.7',
  '../tema.js?v=1.7.7',
  './i18n.js?v=1.7.7',
  '../aggiorna.js?v=1.7.7',
  './app.js?v=1.7.7',
  './ds200.js?v=1.7.7',
  './styles.css?v=1.7.7',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
];

/* ⭐ L'installazione scarica i file UNO PER UNO, non con `cache.addAll`: ogni
   file si chiede alla rete scavalcando la cache del browser (`cache: 'reload'`),
   e dopo ogni file messo in cache lo si dice alle pagine aperte, per
   l'avanzamento del pulsante «Aggiorna». Le ragioni, per esteso, stanno in
   ../cronometro/sw.js, che fa lo stesso: senza `reload`, nella cache della
   versione nuova poteva finire la pagina vecchia, e restarci. Per la stessa
   ragione la pagina si mette in cache solo se è di QUESTA versione, cioè se
   chiama `app.js` con la stessa versione di questo elenco (`SEGNO`): un sito
   che dà il service worker nuovo e la pagina ancora vecchia fa fallire
   l'installazione, che si riprova dopo. Basta un file che non arriva e
   l'installazione fallisce, come con `addAll`: resta al comando la versione
   di prima. */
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

// Cache-first for same-origin GET; falls back to network and caches new assets.
// Si cerca solo nella propria cache: le altre app dello stesso dominio hanno le loro.
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.endsWith('/version.json')) return;   // sempre dalla rete
  e.respondWith(
    caches.open(CACHE).then((cache) => cache.match(req).then((cached) =>
      cached ||
      fetch(req).then((res) => {
        if (res.ok) cache.put(req, res.clone()).catch(() => {});
        return res;
      }).catch(() => cached)
    ))
  );
});

# `web/` — il sito pubblicato su GitHub Pages

Questa cartella **è** il sito: il workflow [`../.github/workflows/pages.yml`](../.github/workflows/pages.yml)
la carica tal quale su GitHub Pages ad ogni push su `master`. Non c'è build step per le
pagine (solo il firmware ESP32 viene compilato e depositato in `ds200/firmware/`).

```
index.html        landing: l'indice con le card di tutte le app
ui.css            ⭐ token dei colori + cornice condivisa (link di ritorno, note, badge)
i18n.js           motore multilingua condiviso (IT/EN/ES/FR/DE) + disclaimer legale
aggiorna.js       ⭐ la fascia «Nuova versione disponibile» e il suo pulsante, uguali su tutte le
                  pagine: testi in 5 lingue, riscontro al tocco, e nelle due PWA lo scaricamento
                  della versione nuova seguito passo passo (niente ricarica a vuoto)
seriale.js        la porta USB del dongle oXigen: Web Serial su computer, WebUSB su Android
oxigen/           ⭐ il dongle oXigen per chi gli parla: dongle.js = protocollo (avvio, frame di
                  gara, stati, giri da scartare, code dei comandi), testi.js = i testi in comune.
                  Lo usano chron02/ e il sistema oXigen del cronometro: uno solo, non copiato.
                  ble.js = quello che car-config/ e remote-config/ fanno uguale in Bluetooth: una
                  domanda e una risposta (una risposta in ritardo non finisce alla domanda dopo),
                  una sequenza alla volta, la lettura automatica, il riscontro di ogni scrittura
                  (DO/AB/silenzio e rilettura), la data di attivazione a parole; e i suoi testi
sw.js             service worker network-first (root)
version.json      versione del sito e delle singole app
cronometro/       ⭐ Cronometro web: gara su qualsiasi sistema — PWA autonoma (i18n e sw suoi)
                  race.js = motore · sistemi/ = adattatori · app.js = interfaccia
                  ⚠️ carica ../ds200-ds300/ds200.js e ../oxigen/: decoder e protocollo sono
                  uno solo, non copiati
car-config/       chip auto oXigen — Web Bluetooth
remote-config/    controller SCP-3 oXigen — Web Bluetooth
lane-config/      scambio oXigen (lane changer XXLC) — Web Bluetooth
chron02/          debug del dongle oXigen (il nome di prima resta nell'indirizzo) — Web Serial (WebUSB su Android)
o2-bootloader/    configuratore oXigen (boot, lettura automatica, campi, database) — Web Serial (WebUSB su Android)
guida-oxigen/     guida rapida tasti/LED/pairing — pagina statica con ricerca
modes/            stub: rimanda a guida-oxigen/ (vecchio nome della guida)
ds200-ds300/      contagiri DS200/DS300 — Web Serial, PWA autonoma
esp32-installer/  installer del firmware ESP32 del ponte — app a sé, molto acerba
ds200/            stub: rimanda a ds200-ds300/ e disinstalla il vecchio service worker
```

## Colori: una tavolozza sola (`ui.css`)

`ui.css` tiene i **token** (colori, e i pochi pezzi che ogni pagina ha uguali: link di
ritorno, note, badge, piè di pagina). Va caricato **prima** del foglio della pagina, così
il layout locale ha sempre l'ultima parola:

```html
<link rel="stylesheet" href="../ui.css">
<style> /* solo il layout di questa app */ </style>
```

⚠️ Prima esisteva lo stesso blocco `:root{--bg:…}` copiato in sette pagine, e aveva già
iniziato a divergere: due rossi e **quattro gialli** diversi. Se aggiungi una pagina, non
ricopiare i colori: linka `ui.css`.

⚠️ Attenzione ai nomi che si scontrano: in `ui.css` `.note` è un riquadro giallo, mentre in
`guida-oxigen/` era già una riga piccola e smorzata. Se riusi un nome per un'altra cosa,
azzeralo per intero (sfondo, bordo, padding) o te lo porti dietro.

## Targhette di stato — la convenzione

Il colore risponde a **una domanda sola: quanto ci si può fidare?** Le classi
stanno in `web/ui.css`, non ricopiarle.

| classe | colore | significa |
|---|---|---|
| `ok` | verde | provata su hardware vero, **funziona** |
| `partial` | giallo | provata: qualcosa va, qualcosa no |
| `untested` | giallo | **mai** provata su hardware: non lo sappiamo |
| `broken` | rosso | provata, e **non** funziona |
| `wip` | blu | in costruzione, ci stiamo lavorando adesso |
| `rough` | grigio | esiste ma è appena abbozzata |
| *(nessuna)* | — | pagina statica: non ha uno stato da dichiarare |

⚠️ **Il rosso è riservato a «provato e non va».** «Non lo sappiamo» è giallo:
sono due informazioni diverse, e dipingerle uguali toglie a chi legge l'unica
cosa che gli serve — se vale la pena provarci.

## Percorsi relativi (importante)

Il sito è servito da un sottopercorso (`https://<user>.github.io/slotcar/`), quindi ogni
pagina usa **percorsi relativi**: `../version.json`, `../` per tornare all'indice,
`i18n.js` / `../i18n.js` a seconda del livello. **Mai** percorsi assoluti (`/qualcosa`):
si romperebbero fuori dalla root del dominio.

## Multilingua (IT/EN/ES/FR/DE) e disclaimer

`i18n.js` dà a ogni pagina che lo carica:

- rilevamento automatico della lingua dal browser (`navigator.languages`, fallback inglese);
- un **selettore lingua** in alto a sinistra, con la scelta salvata in `localStorage`
  (chiave `lang`, la stessa del cronometro e del DS200: la lingua è una per tutto il sito);
- il **disclaimer legale** in fondo alla pagina, tradotto una volta sola qui dentro.

Come si aggiunge testo traducibile:

```html
<span data-i18n="chiave"></span>            <!-- textContent -->
<p data-i18n-html="chiave"></p>             <!-- innerHTML, per <b>/<code> -->
<input data-i18n-attr="placeholder:chiave"> <!-- attributi -->

<script>window.I18N_STRINGS = { chiave:{it:"…",en:"…",es:"…",fr:"…",de:"…"} };</script>
<script src="../i18n.js"></script>          <!-- DOPO le stringhe -->
```

Le stringhe generate da JS usano `I18N.t("chiave")` e vanno ri-renderizzate sull'evento
`i18n:changed` del `document` (viene emesso ad ogni cambio lingua).

Chiavi **condivise** già pronte: `disclaimer`, `noBt` (browser senza Web Bluetooth),
`noDongle` (né Web Serial né WebUSB: il dongle non si apre), `noSerial` (browser senza Web
Serial, per i cavi seriali). `tools/check-i18n.js` pretende tutte e cinque le lingue in ogni
voce. La fascia «Nuova versione disponibile» non è fra queste: i suoi testi stanno in
`aggiorna.js`, che vale per tutti e tre i motori.

> `ds200-ds300/` e `cronometro/` **non** usano questo motore: hanno un `i18n.js` proprio
> con le stesse cinque lingue e chiavi puntate (`hdr.pos`), perché hanno il vocabolario
> di gara e gli annunci vocali che qui non servono. Se aggiungi una stringa lì,
> aggiornala nel loro dizionario. Sono due motori diversi apposta: quello condiviso
> serve alle pagine di configurazione, l'altro alle app di gara. L'installer ESP32 è una
> bozza e resta solo in italiano.

## Cache e versioni

`sw.js` (root) è **network-first**: intercetta le GET same-origin e va sempre in rete con
`cache: "no-store"`, ignorando la cache HTTP di GitHub Pages; la copia locale serve solo
da fallback offline. Quindi ogni ricarica prende l'ultima versione. *Al primo caricamento
dopo un deploy serve un refresh per installare/aggiornare il service worker, poi è
automatico.*

Ogni pagina scarica anche `version.json` (`no-store`) e, se la versione pubblicata è
diversa da quella in esecuzione, accende la fascia **«Aggiorna»** (`<div id="upd"
class="banner upd" hidden></div>`, togliendo `hidden`). La fascia la riempie `aggiorna.js`:
testo, pulsante e riga di stato. Sulle pagine servite network-first il pulsante ricarica; sulle
due PWA (che lo dicono con `AGGIORNA.pwa({versione})`) fa scaricare la versione nuova al
service worker, mostra le fasi e il conto dei file, e ricarica quando la versione nuova è attiva
(mai sapendo che la ricarica ridarebbe la pagina di adesso).
Se non ci riesce lo dice, e il pulsante diventa «Riprova».

**Quando pubblichi un aggiornamento**: alza la versione in `version.json` **e** la
costante `SITE_VERSION` (o `APP_VERSION`) nell'HTML della pagina interessata. Se le due
non combaciano, il banner resta appeso.

`ds200-ds300/sw.js` e `cronometro/sw.js` sono invece **cache-first** (devono funzionare
offline in pista): lì vanno alzate la costante `CACHE` e le query `?v=` degli asset,
insieme a `APP_VERSION` nel rispettivo JS. I service worker convivono: quelli delle
sottocartelle hanno lo scope più specifico e vincono sulle loro pagine.

⚠️ Con la cache-first, **se dimentichi di alzare `CACHE` chi ha già aperto la pagina resta
sulla copia vecchia per sempre**. È l'errore che costa di più: vale la pena controllarlo
prima di pubblicare.

## Aggiungere una nuova app

1. Crea la cartella `web/nuova-app/` con dentro `index.html`.
2. Metti in cima il link di ritorno: `<a class="back" href="../">← Slot Car Web Tools</a>`.
3. Carica `../i18n.js` dopo aver definito `window.I18N_STRINGS`, e in fondo `../aggiorna.js`
   (con la fascia vuota `<div id="upd" class="banner upd" hidden></div>` in cima al corpo).
4. Aggiungi la card in `index.html` (sezione giusta) con le sue stringhe tradotte.
5. Aggiungi la voce in `version.json` e alza `site` + `SITE_VERSION`.

## Requisiti d'uso

Web Bluetooth: **Chrome/Edge desktop** o **Chrome Android** (non Safari/iOS, non Firefox).
Web Serial: **Chrome/Edge/Opera desktop** soltanto. Entrambe richiedono `https://` o
`http://localhost`.

**Solo su hardware di tua proprietà.** Alcune funzioni scrivono sui dispositivi
(configurazione, clone del MAC, reset, DFU): vedi il disclaimer in fondo a ogni pagina.

## Prova in locale

```bash
cd web && python3 -m http.server 8080   # poi http://localhost:8080/
```

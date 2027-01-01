#!/usr/bin/env node
/* Controlla le traduzioni senza aprire un browser.
 *
 * Perché serve. Lo smoke test vede le chiavi grezze A VIDEO, ma solo nella
 * lingua del browser dei test e solo per quello che è visibile in quel momento:
 * una chiave senza lo spagnolo, un'opzione di un menu scritta in italiano nel
 * markup, un <summary> dimenticato non li vede nessuno finché un utente non
 * cambia lingua. Ed è successo: le modalità del configuratore auto, il «Log»
 * del configuratore controller e l'intestazione «reg» delle tabelle restavano
 * in italiano in tutte e tre le lingue.
 *
 * I motori di traduzione sono tre, tutti con le stesse cinque lingue:
 *   - web/i18n.js (it/en/es/fr/de): le stringhe condivise (SHARED) più quelle
 *     di ogni pagina che lo carica (window.I18N_STRINGS);
 *   - web/cronometro/i18n.js e web/ds200-ds300/i18n.js (it/en/es/fr/de): un
 *     dizionario per lingua.
 * In più ci sono due dizionari che non sono di un motore ma di un argomento:
 * web/oxigen/testi.js, i testi oXigen in comune fra chron02 e il cronometro, e
 * web/oxigen/ble.js, quelli dei configuratori Bluetooth di auto e controller
 * (lettura, riscontro delle scritture, attivazione). Le loro voci devono avere
 * le cinque lingue, e una pagina che li carica può usarne le chiavi nel markup.
 * E c'è web/aggiorna.js, la fascia «Nuova versione disponibile» di tutte le
 * pagine: i suoi testi sono suoi (vale per tutti e tre i motori), nelle cinque
 * lingue, e ogni pagina che ha la fascia (`id="upd"`) deve caricarlo, o la
 * fascia resterebbe vuota.
 *
 * Cosa controlla:
 *   1. ogni chiave ha TUTTE le lingue del suo motore, e nessuna in più;
 *   2. ogni chiave usata nel markup (data-i18n, data-i18n-html,
 *      data-i18n-title, data-i18n-attr) esiste;
 *   3. nelle pagine che traducono, nessun <option>, <summary> o <th> con del
 *      testo (lettere, non solo numeri o simboli) senza data-i18n: resterebbe
 *      in italiano in ogni lingua.
 *
 * Eccezioni MOTIVATE, come in check-style.js: `data-i18n-no="<perché>"` su
 * quell'elemento o su un suo antenato (per esempio i nomi delle lingue nel
 * selettore, che si scrivono ciascuno nella sua lingua). Senza il perché
 * l'eccezione non vale.
 *
 * Uso:  node tools/check-i18n.js
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const WEB = path.join(__dirname, '..', 'web');
let errori = 0, chiavi = 0, pagine = 0;
const err = (m) => { console.log('❌ ' + m); errori++; };
const leggi = (rel) => fs.readFileSync(path.join(WEB, rel), 'utf8');

/* Un oggetto letterale JS dentro un sorgente: lo valuta in una sandbox vuota.
   Sono dizionari di stringhe (anche template literal), niente codice. */
function valuta(sorgente, re, dove) {
  const m = sorgente.match(re);
  if (!m) { err(`${dove}: non trovo il dizionario`); return null; }
  try { return vm.runInNewContext('(' + m[1] + ')', {}); }
  catch (e) { err(`${dove}: dizionario non valutabile (${e.message})`); return null; }
}

/* 1. Le lingue di ogni chiave. */
function controllaLingue(dict, lingue, dove) {
  for (const [k, voce] of Object.entries(dict)) {
    chiavi++;
    if (!voce || typeof voce !== 'object') { err(`${dove}: «${k}» non è una voce {it,en,…}`); continue; }
    const manca = lingue.filter((l) => typeof voce[l] !== 'string' || !voce[l].trim());
    const extra = Object.keys(voce).filter((l) => !lingue.includes(l));
    if (manca.length) err(`${dove}: «${k}» senza ${manca.join(', ')}`);
    if (extra.length) err(`${dove}: «${k}» ha lingue che questo motore non conosce: ${extra.join(', ')}`);
  }
}

/* 2. Le chiavi usate nel markup. */
function chiaviDelMarkup(html) {
  const usate = new Set();
  /* Anche dentro gli <script>, dove l'HTML si costruisce a stringhe: lì però
     una chiave calcolata (`${d.k}`) non si può controllare, e si lascia stare. */
  for (const m of html.matchAll(/data-i18n(?:-html|-title)?="([^"]+)"/g)) usate.add(m[1]);
  for (const m of html.matchAll(/data-i18n-attr="([^"]+)"/g)) {
    for (const coppia of m[1].split(';')) {
      const k = (coppia.split(':')[1] || '').trim();
      if (k) usate.add(k);
    }
  }
  return new Set([...usate].filter((k) => /^[\w.-]+$/.test(k)));
}

/* 3. Testo nel markup che nessuno traduce. Un parser minimo: segue l'albero dei
   tag quanto basta per sapere se un antenato ha data-i18n-no, salta <script> e
   <style>, ignora i commenti. */
const VUOTI = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta',
  'source', 'track', 'wbr']);
const DA_TRADURRE = new Set(['option', 'summary', 'th']);
function testoNonTradotto(html, dove) {
  const pulito = html.replace(/<!--[\s\S]*?-->/g, (c) => c.replace(/[^\n]/g, ' '))
                     .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, (c) => c.replace(/[^\n]/g, ' '));
  const pila = [];
  const re = /<(\/?)([a-zA-Z][a-zA-Z0-9-]*)([^>]*)>/g;
  let m;
  while ((m = re.exec(pulito))) {
    const chiude = m[1] === '/', tag = m[2].toLowerCase(), attr = m[3];
    if (!chiude) {
      if (VUOTI.has(tag) || /\/\s*$/.test(attr)) continue;
      const motivo = (attr.match(/data-i18n-no="([^"]*)"/) || [])[1];
      if (motivo !== undefined && !motivo.trim()) err(`${dove}: data-i18n-no senza il perché`);
      const esente = (motivo && motivo.trim()) || (pila.length && pila[pila.length - 1].esente);
      pila.push({ tag, attr, inizio: re.lastIndex, esente: !!esente });
      continue;
    }
    /* Chiude fino al tag corrispondente (l'HTML perdona i tag non chiusi). */
    let i = pila.length - 1;
    while (i >= 0 && pila[i].tag !== tag) i--;
    if (i < 0) continue;
    const el = pila[i];
    pila.length = i;
    if (!DA_TRADURRE.has(tag) || el.esente || /data-i18n(-html)?="/.test(el.attr)) continue;
    const testo = pulito.slice(el.inizio, m.index).replace(/<[^>]*>/g, ' ')
      .replace(/&[a-z#0-9]+;/gi, ' ').replace(/\s+/g, ' ').trim();
    /* Numeri, simboli e valori esadecimali (0x91): niente da tradurre. */
    if (!/[A-Za-zÀ-ÿ]/.test(testo.replace(/\b0x[0-9a-f]+\b/gi, ''))) continue;
    const riga = pulito.slice(0, el.inizio).split('\n').length;
    err(`${dove}:${riga}: <${tag}>${testo}</${tag}> senza data-i18n (resta così in ogni lingua; ` +
        `se è voluto, data-i18n-no="<perché>")`);
  }
}

/* ---- motore web/i18n.js (it/en/es/fr/de) ---------------------------------- */
const L5 = ['it', 'en', 'es', 'fr', 'de'];
const SHARED = valuta(leggi('i18n.js'), /var SHARED = (\{[\s\S]*?\n {2}\});/, 'i18n.js');
if (SHARED) controllaLingue(SHARED, L5, 'i18n.js (condivise)');

/* ---- testi oXigen in comune (chron02 e cronometro) ------------------------ */
const OXIGEN = valuta(leggi('oxigen/testi.js'), /window\.OXIGEN_TESTI\s*=\s*(\{[\s\S]*?\n\});/, 'oxigen/testi.js');
if (OXIGEN) controllaLingue(OXIGEN, L5, 'oxigen/testi.js');
const caricaOxigen = (html) => /<script[^>]+src="(?:\.\.\/)?oxigen\/testi\.js(?:\?[^"]*)?"/.test(html);

/* ---- testi dei configuratori Bluetooth (car-config e remote-config) ------- */
const BLE = valuta(leggi('oxigen/ble.js'), /window\.OXIGEN_BLE_TESTI\s*=\s*(\{[\s\S]*?\n\});/, 'oxigen/ble.js');
if (BLE) controllaLingue(BLE, L5, 'oxigen/ble.js');
const caricaBle = (html) => /<script[^>]+src="(?:\.\.\/)?oxigen\/ble\.js(?:\?[^"]*)?"/.test(html);

/* ---- la fascia «Nuova versione disponibile» (tutte le pagine) ------------- */
const AGGIORNA = valuta(leggi('aggiorna.js'), /window\.AGGIORNA_TESTI\s*=\s*(\{[\s\S]*?\n\});/, 'aggiorna.js');
if (AGGIORNA) controllaLingue(AGGIORNA, L5, 'aggiorna.js');
const caricaAggiorna = (html) => /<script[^>]+src="(?:\.\.\/)?aggiorna\.js(?:\?[^"]*)?"/.test(html);

/* ---- motori con un dizionario per lingua (cronometro, DS200) -------------- */
const MOTORI5 = {};
for (const app of ['cronometro', 'ds200-ds300']) {
  const src = leggi(app + '/i18n.js');
  const lingue = valuta(src, /(?:var|const) LANGS = (\[[^\]]*\]);/, app + '/i18n.js');
  const dict = valuta(src, /(?:var|const) DICT = (\{[\s\S]*?\n {2}\});/, app + '/i18n.js');
  if (!lingue || !dict) continue;
  /* Da «una tabella per lingua» a «una voce per chiave», per controllarle
     allo stesso modo delle altre. */
  const perChiave = {};
  for (const l of Object.keys(dict)) {
    if (!lingue.includes(l)) err(`${app}/i18n.js: dizionario per «${l}», che non è in LANGS`);
    for (const [k, v] of Object.entries(dict[l])) (perChiave[k] = perChiave[k] || {})[l] = v;
  }
  controllaLingue(perChiave, lingue, app + '/i18n.js');
  MOTORI5[app] = perChiave;
}

/* ---- le pagine ------------------------------------------------------------ */
const html = [];
(function cerca(dir) {
  for (const voce of fs.readdirSync(path.join(WEB, dir), { withFileTypes: true })) {
    const rel = dir ? path.join(dir, voce.name) : voce.name;
    if (voce.isDirectory()) { if (voce.name !== 'firmware') cerca(rel); continue; }
    if (voce.name.endsWith('.html')) html.push(rel);
  }
})('');

for (const rel of html.sort()) {
  const testo = leggi(rel);
  const app = rel.split(path.sep)[0];
  /* La fascia «Aggiorna» la riempie aggiorna.js: senza, si accenderebbe vuota.
     Vale per ogni pagina, anche per quelle che non traducono. */
  if (/<[^>]+\bid="upd"/.test(testo) && !caricaAggiorna(testo)) {
    err(`${rel}: ha la fascia «Aggiorna» (id="upd") ma non carica aggiorna.js`);
  }
  let definite;
  if (/<script[^>]+src="(?:\.\.\/)?i18n\.js"/.test(testo) && !MOTORI5[app]) {
    /* Pagina del motore di web/i18n.js. */
    const proprie = /window\.I18N_STRINGS\s*=/.test(testo)
      ? valuta(testo, /window\.I18N_STRINGS\s*=\s*(\{[\s\S]*?\n\});/, rel) : {};
    if (!proprie) continue;
    controllaLingue(proprie, L5, rel);
    definite = new Set([...Object.keys(SHARED || {}), ...Object.keys(proprie)]);
  } else if (MOTORI5[app] && /i18n\.js/.test(testo)) {
    definite = new Set(Object.keys(MOTORI5[app]));
  } else {
    continue;                                   // pagina che non traduce (installer, stub)
  }
  if (OXIGEN && caricaOxigen(testo)) Object.keys(OXIGEN).forEach((k) => definite.add(k));
  if (BLE && caricaBle(testo)) Object.keys(BLE).forEach((k) => definite.add(k));
  pagine++;
  for (const k of chiaviDelMarkup(testo)) {
    if (!definite.has(k)) err(`${rel}: usa la chiave «${k}», che non esiste`);
  }
  testoNonTradotto(testo, rel);
}

if (errori) {
  console.log(`\n❌ ${errori} problemi di traduzione (${chiavi} chiavi, ${pagine} pagine)`);
  process.exit(1);
}
console.log(`✅ traduzioni complete: ${chiavi} chiavi in tutte le lingue del loro motore, ` +
            `${pagine} pagine senza testo non tradotto`);

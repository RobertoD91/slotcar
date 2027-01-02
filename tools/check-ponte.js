/* Le pagine che il ponte ESP32 serve da LittleFS sono lo STESSO codice di web/.
 *
 *   npm i -D acorn            (una volta; nella CI lo fa il workflow)
 *   node tools/check-ponte.js
 *
 * `esp32/scripts/copy_webapp.py` copia il cronometro in esp32/data/ ALLEGGERITO:
 * i .js e i .css senza commenti, senza rientri e senza righe vuote (interi non
 * entrano più nella partizione LittleFS del ponte: il perché è scritto lì).
 * Togliere i commenti da un file JavaScript senza un analizzatore vero è
 * delicato (`//` e `/*` stanno anche nelle stringhe e nelle espressioni
 * regolari), e un errore lì darebbe al ponte una pagina rotta che nessun altro
 * test apre. Questo controllo rifà la copia e confronta, file per file:
 *
 *   - .js   gli stessi token, uno per uno, con un analizzatore vero (acorn), e
 *           gli stessi a capo fra un token e l'altro (contano per il punto e
 *           virgola automatico); il file alleggerito si analizza per intero;
 *   - .css  tolti i commenti per un'altra strada e spezzato agli spazi, le
 *           stesse parole nello stesso ordine (un commento in mezzo a una riga,
 *           attaccato a quello che ha intorno, deve esserci ancora);
 *   - il resto (la pagina, il manifest, le icone) identico byte per byte;
 *   - ogni file che la pagina chiede (script, fogli di stile, manifest, icone)
 *     c'è, e `sw.js` no (la cache-first sul dispositivo non ha senso);
 *   - i commenti sono stati tolti davvero (se no la copia non entra).
 *
 * Che la pagina così servita funzioni lo guarda tools/test-ponte-pagine.js, nel
 * browser. Che l'immagine stia nella partizione lo dice la copia stessa (si
 * ferma con un errore) e, nella CI, `pio run -t buildfs`.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

let acorn;
try { acorn = require('acorn'); } catch (e) {
  console.error('❌ manca acorn (l\'analizzatore con cui si confrontano i token): npm i -D acorn');
  process.exit(1);
}

const RADICE = path.join(__dirname, '..');
const WEB = path.join(RADICE, 'web');
const DATA = path.join(RADICE, 'esp32', 'data');
let male = 0;
const guasto = m => { male++; console.log('  ❌ ' + m); };

const copia = spawnSync('python3', [path.join(RADICE, 'esp32', 'scripts', 'copy_webapp.py')], { encoding: 'utf8' });
process.stdout.write(copia.stdout || '');
if (copia.status !== 0) {
  process.stderr.write(copia.stderr || '');
  console.error('❌ la copia per il ponte è fallita');
  process.exit(1);
}
if (/copiato intero/.test(copia.stdout || '')) guasto('un file è stato copiato intero: la copia non ha saputo alleggerirlo (vedi sopra)');

/* I token di un file, con quello che li distingue, e per ognuno se prima c'è un a capo. */
function token(testo) {
  const out = [], capo = [];
  let fine = 0;
  for (const t of acorn.tokenizer(testo, { ecmaVersion: 'latest', sourceType: 'script' })) {
    const v = t.value;
    out.push(t.type.label + '\u0001' + (v && v.pattern !== undefined ? v.pattern + '/' + v.flags : v === undefined ? '' : String(v)));
    capo.push(/[\n\u2028\u2029]/.test(testo.slice(fine, t.start)) ? 1 : 0);
    fine = t.end;
  }
  return { out, capo: capo.slice(1).join('') };        // prima del primo token l'a capo non conta
}
/* Un foglio di stile ridotto alle sue parole. Un commento accanto a uno spazio
   vale lo spazio; in mezzo a due pezzi attaccati NO (li separa senza essere
   uno spazio: `1px/ * * /2px` non è `1px2px`), e lì resta un segno: se la copia
   lo togliesse, le parole non sarebbero più le stesse. */
const parole = css => css.replace(/\/\*[\s\S]*?\*\//g, '\u0001')
  .replace(/\s+\u0001(?:\s*\u0001)*\s*|\u0001(?:\s*\u0001)*\s+/g, ' ')
  .replace(/^\u0001+|\u0001+$/g, '')
  .split(/\s+/).filter(Boolean).join(' ');

let file = 0, quanti = 0, prima = 0, dopo = 0;
function giro(rel) {
  for (const nome of fs.readdirSync(path.join(DATA, rel)).sort()) {
    const r = path.join(rel, nome), copiato = path.join(DATA, r), sorgente = path.join(WEB, r);
    if (fs.statSync(copiato).isDirectory()) { giro(r); continue; }
    if (!fs.existsSync(sorgente)) { guasto(r + ': non viene da web/'); continue; }
    const a = fs.readFileSync(sorgente), b = fs.readFileSync(copiato);
    file++; prima += a.length; dopo += b.length;
    if (/\.js$/.test(nome)) {
      let ta, tb;
      try { ta = token(a.toString('utf8')); tb = token(b.toString('utf8')); acorn.parse(b.toString('utf8'), { ecmaVersion: 'latest', sourceType: 'script' }); }
      catch (e) { guasto(r + ': non si analizza (' + e.message + ')'); continue; }
      quanti += ta.out.length;
      if (ta.out.length !== tb.out.length) { guasto(r + ': ' + ta.out.length + ' token nel sorgente, ' + tb.out.length + ' nella copia'); continue; }
      const i = ta.out.findIndex((x, k) => x !== tb.out[k]);
      if (i >= 0) { guasto(r + ': il token ' + (i + 1) + ' è diverso («' + ta.out[i].replace('\u0001', ' ') + '» / «' + tb.out[i].replace('\u0001', ' ') + '»)'); continue; }
      if (ta.capo !== tb.capo) guasto(r + ': gli a capo fra i token non sono gli stessi (conta per il punto e virgola automatico)');
      if (b.length >= a.length) guasto(r + ': la copia non è più leggera del sorgente');
    } else if (/\.css$/.test(nome)) {
      if (parole(a.toString('utf8')) !== parole(b.toString('utf8'))) guasto(r + ': tolti i commenti, il foglio non è più lo stesso');
      if (b.length >= a.length) guasto(r + ': la copia non è più leggera del sorgente');
    } else if (!a.equals(b)) guasto(r + ': doveva restare identico');
  }
}
if (!fs.existsSync(DATA)) { console.error('❌ manca esp32/data/'); process.exit(1); }
giro('.');

/* Ogni file che la pagina chiede c'è (senza la query della versione). */
const pagina = path.join(DATA, 'cronometro', 'index.html');
if (!fs.existsSync(pagina)) guasto('manca cronometro/index.html');
else {
  const html = fs.readFileSync(pagina, 'utf8').replace(/<!--[\s\S]*?-->/g, '');
  const chiesti = [];
  html.replace(/<(?:script|link)\b[^>]*?\b(?:src|href)="([^"]+)"/g, (_, u) => { chiesti.push(u); return ''; });
  let trovati = 0;
  for (const u of chiesti) {
    if (/^[a-z]+:/i.test(u)) continue;
    const p = path.join(DATA, 'cronometro', u.replace(/[?#].*$/, ''));
    if (fs.existsSync(p) && fs.statSync(p).isFile()) trovati++;
    else guasto('la pagina chiede ' + u + ', che sul ponte non c\'è');
  }
  if (trovati < 20) guasto('la pagina chiede solo ' + trovati + ' file: il controllo non li sta leggendo');
}
if (fs.existsSync(path.join(DATA, 'cronometro', 'sw.js'))) guasto('cronometro/sw.js non deve stare sul ponte');
if (dopo > prima * 0.75) guasto('la copia pesa ' + Math.round(dopo / 1024) + ' KB su ' + Math.round(prima / 1024) + ': i commenti non sono stati tolti');

if (male) { console.log('\n❌ ' + male + ' problemi nelle pagine del ponte'); process.exit(1); }
console.log('✅ pagine del ponte: ' + file + ' file, ' + quanti + ' token JavaScript uguali uno per uno a quelli di web/, ' +
  Math.round(prima / 1024) + ' → ' + Math.round(dopo / 1024) + ' KB');

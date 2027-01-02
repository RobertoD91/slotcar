/* cronometro-viste.js — l'aiutante comune dei test del cronometro per le DUE VISTE.
 *
 * Dalla 0.11.0 il cronometro ha due viste nella stessa pagina: il TABELLONE
 * (striscia, classifica, barra dei comandi) e le IMPOSTAZIONI, in cinque
 * sezioni (pista, gara, guidatori, voce, registro). Una è sempre nascosta, e
 * un controllo nascosto non si tocca: prima di agire su un controllo va
 * aperta la vista (e la sezione) che lo contiene, come fa chi usa la pagina.
 *
 * Qui c'è, una volta sola, quel passo:
 *
 *   V.segui(browser)            da chiamare subito dopo `chromium.launch()`:
 *                               su ogni pagina aperta da quel browser, ogni
 *                               AZIONE di Playwright su un selettore (click,
 *                               fill, selectOption, check, press…, anche dai
 *                               `locator`) apre prima la vista che contiene
 *                               l'elemento, e così ogni SGUARDO a un elemento
 *                               preciso (isVisible, isHidden, innerText,
 *                               boundingBox, screenshot di un locator): per
 *                               vedere se una nota si vede si apre la sua
 *                               sezione, come fa chi usa la pagina. Su una
 *                               pagina che non è il cronometro non fa niente.
 *   V.tabellone(page)           porta al tabellone;
 *   V.impostazioni(page, sez)   porta alle impostazioni (`sez`: pista, gara,
 *                               guidatori, voce, registro; senza, l'elenco sul
 *                               telefono e l'ultima sezione sugli schermi
 *                               larghi);
 *   V.mostra(page, selettore)   porta a video la vista dell'elemento;
 *   V.inOgniVista(page, f)      chiama `f(vista, sezione)` nel tabellone,
 *                               nell'elenco delle impostazioni e in ognuna
 *                               delle cinque sezioni, poi torna dov'era; dà
 *                               l'elenco dei risultati. Per i controlli su
 *                               «quello che si vede» che prima guardavano una
 *                               pagina sola;
 *   V.tuttoIlTesto(page)        il testo a video di TUTTA la pagina, vista per
 *                               vista (per chi leggeva `body.innerText`);
 *   V.largo(page)               {doc, cli, dove}: la larghezza del documento
 *                               nella vista in cui è più largo, e quella della
 *                               finestra. Per «la pagina non scorre di lato»,
 *                               che prima misurava una pagina sola;
 *   V.dove(page)                {vista:'tab'|'imp', sez} di adesso.
 *
 * ⚠️ Chi LEGGE la pagina con una funzione sua (`page.evaluate`: misure, testo
 * a video di più elementi, schermate della pagina) deve dire da quale vista:
 * un elemento di una vista nascosta non ha dimensioni, e il suo `innerText` è
 * il testo grezzo (senza maiuscole né a capo del foglio di stile). Dopo
 * un'azione sulle impostazioni la pagina resta lì, come per chi la usa: per
 * leggere il tabellone, prima `V.tabellone(page)`.
 *
 * Il cambio di vista qui è immediato (lo stato della cronologia e l'evento
 * `popstate`, che la pagina ascolta, dentro una sola `evaluate`): funziona
 * anche con l'orologio finto di `page.clock`, dove un'attesa su
 * `requestAnimationFrame` non finirebbe mai. La navigazione vera (i
 * collegamenti, indietro e avanti del browser, la ricarica) la prova
 * tools/test-cronometro-viste.js, coi tocchi veri.
 */
'use strict';

const SEZIONI = ['pista', 'gara', 'guidatori', 'voce', 'registro'];

/* Le azioni di Playwright che vogliono l'elemento a video. */
const AZIONI = ['click', 'dblclick', 'tap', 'fill', 'clear', 'type', 'pressSequentially', 'press',
  'check', 'uncheck', 'setChecked', 'selectOption', 'hover', 'focus', 'selectText', 'setInputFiles'];
/* Gli sguardi a un elemento preciso: anche loro aprono la sua vista. */
const SGUARDI = ['isVisible', 'isHidden', 'innerText', 'boundingBox', 'screenshot', 'scrollIntoViewIfNeeded'];
/* I metodi di un locator che danno un altro locator. */
const CATENA = ['first', 'last', 'nth', 'locator', 'filter', 'and', 'or', 'getByText', 'getByRole', 'getByLabel'];

const ORIGINALE = Symbol('locator originale');

async function dove(page) {
  return page.evaluate(() => {
    const imp = document.querySelector('#vistaImp'), tab = document.querySelector('#vistaTab');
    if (!imp || !tab) return null;
    return { vista: imp.hidden ? 'tab' : 'imp', sez: imp.hidden ? '' : imp.getAttribute('data-sez') || '' };
  });
}

/* Il cambio di vista, subito: l'indirizzo (senza toccare la query, `?sistemi=`)
   e l'evento che la pagina ascolta. */
async function cambia(page, vista, sez) {
  await page.evaluate(([vista, sez]) => {
    if (!document.querySelector('#vistaImp')) return;
    const base = location.pathname + location.search;
    const hash = vista === 'imp' ? '#impostazioni' + (sez ? '/' + sez : '') : '';
    history.replaceState(vista === 'imp' ? { imp: 0 } : null, '', base + hash);
    window.dispatchEvent(new PopStateEvent('popstate'));
  }, [vista, sez || '']);
}

async function tabellone(page) {
  const d = await dove(page);
  if (d && d.vista !== 'tab') await cambia(page, 'tab');
}

async function impostazioni(page, sez) {
  if (sez && SEZIONI.indexOf(sez) < 0) throw new Error('cronometro-viste: sezione sconosciuta «' + sez + '»');
  const d = await dove(page);
  if (!d) return;
  if (d.vista !== 'imp' || (sez && d.sez !== sez)) await cambia(page, 'imp', sez);
}

/* `f` in ogni vista: il tabellone, l'elenco delle impostazioni (sugli schermi
   larghi è l'elenco con l'ultima sezione accanto) e le cinque sezioni. Su una
   pagina che non è il cronometro, una volta sola. */
async function inOgniVista(page, f) {
  const prima = await dove(page);
  if (!prima) return [await f(null, '')];
  const out = [];
  await cambia(page, 'tab');
  out.push(await f('tab', ''));
  await cambia(page, 'imp', '');
  out.push(await f('imp', ''));
  for (const sez of SEZIONI) {
    await cambia(page, 'imp', sez);
    out.push(await f('imp', sez));
  }
  await cambia(page, prima.vista, prima.sez);
  return out;
}

/* Il testo a video di tutta la pagina, vista per vista. */
async function tuttoIlTesto(page) {
  return (await inOgniVista(page, () => page.evaluate(() => document.body.innerText))).join('\n');
}

/* Lo scorrimento di lato, nella vista in cui il documento è più largo. */
async function largo(page) {
  const viste = await inOgniVista(page, (vista, sez) => page.evaluate((dove) => ({
    doc: document.documentElement.scrollWidth, cli: document.documentElement.clientWidth, dove
  }), vista === 'tab' ? 'tabellone' : vista ? 'impostazioni' + (sez ? '/' + sez : '') : 'pagina'));
  return viste.reduce((a, b) => (b.doc > a.doc ? b : a));
}

/* Dove sta l'elemento: nel tabellone, in una sezione delle impostazioni,
   nell'elenco delle sezioni, o nelle impostazioni fuori dalle sezioni
   (l'intestazione con lingua e tema, la riga della gara in corso). */
function postoDi(el) {
  if (el.closest('#vistaTab')) return { vista: 'tab' };
  if (!el.closest('#vistaImp')) return null;
  const s = el.closest('section[data-sez]');
  if (s) return { vista: 'imp', sez: s.getAttribute('data-sez') };
  if (el.closest('#impNav')) return { vista: 'imp', elenco: true };
  return { vista: 'imp' };
}

/* `cosa`: un selettore o un locator (anche uno di quelli restituiti da una
   pagina seguita). Se l'elemento non c'è (ancora), o la pagina non è il
   cronometro, non fa niente: l'azione dirà da sé che cosa non trova. */
async function mostra(page, cosa) {
  let loc = typeof cosa === 'string' ? (page[ORIGINALE] || page.locator).call(page, cosa) : cosa;
  if (loc && loc[ORIGINALE]) loc = loc[ORIGINALE];
  let posto = null;
  try { posto = await loc.first().evaluate(postoDi, null, { timeout: 1500 }); } catch (e) { return; }
  if (!posto) return;
  const d = await dove(page);
  if (!d) return;
  if (posto.vista === 'tab') { if (d.vista !== 'tab') await cambia(page, 'tab'); return; }
  if (posto.sez) { if (d.vista !== 'imp' || d.sez !== posto.sez) await cambia(page, 'imp', posto.sez); return; }
  if (posto.elenco) {
    /* l'elenco delle sezioni: sugli schermi larghi c'è sempre, sul telefono
       solo quando nessuna sezione è aperta */
    const visibile = d.vista === 'imp' && await loc.first().isVisible();
    if (!visibile) await cambia(page, 'imp', '');
    return;
  }
  if (d.vista !== 'imp') await cambia(page, 'imp', '');
}

function seguiLocator(page, loc) {
  return new Proxy(loc, {
    get(bersaglio, nome) {
      if (nome === ORIGINALE) return bersaglio;
      const v = bersaglio[nome];
      if (typeof v !== 'function') return v;
      if (AZIONI.indexOf(nome) >= 0 || SGUARDI.indexOf(nome) >= 0) {
        return async function () { await mostra(page, bersaglio); return v.apply(bersaglio, arguments); };
      }
      if (CATENA.indexOf(nome) >= 0) {
        return function () {
          const args = Array.prototype.map.call(arguments, a => (a && a[ORIGINALE]) || a);
          return seguiLocator(page, v.apply(bersaglio, args));
        };
      }
      return v.bind(bersaglio);
    }
  });
}

function seguiPagina(page) {
  if (page[ORIGINALE]) return page;
  const locator = page.locator;
  page[ORIGINALE] = locator;
  page.locator = function () { return seguiLocator(page, locator.apply(page, arguments)); };
  AZIONI.concat(['isVisible', 'isHidden', 'innerText']).forEach(nome => {
    const f = page[nome];
    if (typeof f !== 'function') return;
    page[nome] = async function (sel) {
      if (typeof sel === 'string') await mostra(page, sel);
      return f.apply(page, arguments);
    };
  });
  return page;
}

function seguiContesto(ctx) {
  if (ctx[ORIGINALE]) return ctx;
  const newPage = ctx.newPage;
  ctx[ORIGINALE] = newPage;
  ctx.newPage = async function () { return seguiPagina(await newPage.apply(ctx, arguments)); };
  return ctx;
}

/* `cosa`: un browser (tutte le pagine di tutti i suoi contesti), un contesto
   o una pagina. */
function segui(cosa) {
  if (typeof cosa.newContext === 'function') {
    if (cosa[ORIGINALE]) return cosa;
    const newContext = cosa.newContext, newPage = cosa.newPage;
    cosa[ORIGINALE] = newContext;
    cosa.newContext = async function () { return seguiContesto(await newContext.apply(cosa, arguments)); };
    cosa.newPage = async function () { return seguiPagina(await newPage.apply(cosa, arguments)); };
    return cosa;
  }
  if (typeof cosa.newPage === 'function') return seguiContesto(cosa);
  return seguiPagina(cosa);
}

module.exports = { SEZIONI, segui, mostra, dove, tabellone, impostazioni, inOgniVista, tuttoIlTesto, largo };

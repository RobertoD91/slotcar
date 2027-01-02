/* Il cambio di lingua a pagina aperta (cronometro 0.10.1, sito 2.48.0).
 *
 *   cd web && python3 -m http.server 8099 &
 *   NODE_PATH=/opt/node22/lib/node_modules node tools/test-cambio-lingua.js
 *
 * Al cambio di lingua il motore delle traduzioni riscrive gli elementi con
 * `data-i18n` col testo della loro chiave, e la pagina ridisegna il resto. Fino
 * alla 0.10.0 alcuni testi che il codice cambia con lo stato si cambiavano
 * senza la loro chiave: col cronometro collegato «Disconnetti» tornava
 * «Connetti» (e premerlo scollegava), nel contagiri DS200 «arrivano i frame»
 * tornava «nessun frame ricevuto», e la riga di avviso del cronometro restava
 * nella lingua di prima. Qui due controlli che valgono per ogni pagina, fatti
 * dopo ogni passo:
 *   1. ogni elemento con `data-i18n` (e `-html`, `-title`, `-attr`) dice
 *      esattamente il testo della sua chiave: chi cambia un testo con lo stato
 *      deve cambiare anche la chiave, o non usarla;
 *   2. dopo il cambio di lingua nessun testo VISIBILE è rimasto nella lingua di
 *      prima: si registrano le frasi del dizionario scritte in ogni lingua, e si
 *      cercano a video quelle della lingua di prima che la lingua nuova non ha
 *      scritto (il registro, che è storia, non conta).
 * E i casi da cui è nato: il pulsante del collegamento col sistema collegato
 * (simulazione, DS300, oXigen) deve dire «Disconnetti» nella lingua nuova e
 * scollegare; la pausa «Riprendi»; la riga di avviso; il collegamento del
 * contagiri DS200; il suggerimento del selettore della lingua. Nessun hardware.
 */
const { chromium } = require('playwright');
/* Le due viste del cronometro: ogni azione su un controllo apre prima la vista
   (tabellone o sezione delle impostazioni) che lo contiene. Chi LEGGE la pagina
   dice da quale vista: V.tabellone(page), V.impostazioni(page, sezione). */
const V = require('./cronometro-viste');
/* il dongle simulato del configuratore dongle, per il boot sul dongle */
const { dongleStub } = require('./test-o2bootloader.js');
const BASE = process.env.BASE || 'http://localhost:8099';
let fail = 0;
const ok = (c, m) => { console.log((c ? '  ✅ ' : '  ❌ ') + m); if (!c) fail++; };

/* ---- la spia, nella pagina (addInitScript) --------------------------------- */
function spia() {
  if (!sessionStorage.getItem('__pulito')) {
    try { localStorage.clear(); } catch (e) {}
    localStorage.setItem('lang', 'it');
    sessionStorage.setItem('__pulito', '1');
  }
  /* le frasi che il dizionario ha scritto, per lingua */
  const prodotte = new Map();
  const lingua = () => document.documentElement.lang || '?';
  let vero;
  const avvolgi = (I) => {
    if (!I || !I.t || I.__spia) return;
    const t0 = I.t;
    I.t = function () {
      const r = t0.apply(this, arguments);
      if (typeof r === 'string' && r.length >= 6) {
        const l = (this && (this.current || this.lang)) || lingua();
        if (!prodotte.has(r)) prodotte.set(r, new Set());
        prodotte.get(r).add(l);
      }
      return r;
    };
    I.__spia = 1;
  };
  Object.defineProperty(window, 'I18N', { configurable: true, get() { return vero; }, set(v) { vero = v; avvolgi(v); } });
  const dove = (el) => {
    let s = el.tagName.toLowerCase() + (el.id ? '#' + el.id : '');
    for (let p = el.parentElement, i = 0; p && i < 3 && !el.id; p = p.parentElement, i++) {
      s = p.tagName.toLowerCase() + (p.id ? '#' + p.id : '') + '>' + s;
      if (p.id) break;
    }
    return s;
  };
  const tmp = document.createElement('div');
  /* 1. le chiavi: il testo di ogni elemento con data-i18n è quello della chiave */
  window.__chiavi = () => {
    const out = [], T = (k) => vero.t(k);
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      if (el.tagName === 'TITLE') return;
      const k = el.getAttribute('data-i18n');
      if (el.textContent !== T(k)) out.push(dove(el) + ' [' + k + '] «' + el.textContent.slice(0, 50) + '»');
    });
    document.querySelectorAll('[data-i18n-html]').forEach((el) => {
      const k = el.getAttribute('data-i18n-html'); tmp.innerHTML = T(k);
      if (el.innerHTML !== tmp.innerHTML) out.push(dove(el) + ' [html ' + k + ']');
    });
    document.querySelectorAll('[data-i18n-title]').forEach((el) => {
      const k = el.getAttribute('data-i18n-title');
      if (el.title !== T(k)) out.push(dove(el) + ' [title ' + k + '] «' + el.title + '»');
    });
    document.querySelectorAll('[data-i18n-attr]').forEach((el) => {
      el.getAttribute('data-i18n-attr').split(';').forEach((sp) => {
        const p = sp.split(':'); if (p.length !== 2) return;
        if (el.getAttribute(p[0].trim()) !== T(p[1].trim())) out.push(dove(el) + ' [' + sp + '] «' + el.getAttribute(p[0].trim()) + '»');
      });
    });
    return out;
  };
  /* 2. le frasi della lingua di prima ancora a video */
  window.__vecchie = (prima) => {
    const ora = lingua(), out = new Set();
    const cand = [...prodotte].filter(([, l]) => l.has(prima) && !l.has(ora)).map(([s]) => s);
    const diOra = [...prodotte].filter(([, l]) => l.has(ora)).map(([s]) => s);
    const visibile = (el) => {
      const v = el.tagName === 'OPTION' ? el.closest('select') : el;
      return v && v.getClientRects().length && !v.closest('[hidden]');
    };
    const guarda = (txt, el, cosa) => {
      if (!txt || !el || el.closest('#log, pre, textarea, .log') || !visibile(el)) return;
      for (const s of cand) {
        /* le frasi corte (una parola: «nombre» è spagnolo e francese, «System»
           inglese e tedesco) contano solo se sono tutto il testo */
        if (s.length < 14 ? txt.trim() !== s : txt.indexOf(s) < 0) continue;
        if (diOra.some((o) => o.indexOf(s) >= 0 && txt.indexOf(o) >= 0)) continue;
        out.add(cosa + ' ' + dove(el) + ' «' + s.slice(0, 60) + '»');
      }
    };
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    for (let n; (n = w.nextNode());) {
      if (n.nodeType === 3) guarda(n.nodeValue, n.parentElement, 'testo');
      else for (const a of ['title', 'placeholder', 'aria-label']) guarda(n.getAttribute(a), n, a);
    }
    return [...out];
  };
  /* le finte che servono alle pagine: niente voce, niente audio veri */
  window.__detto = [];
  Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: {
    pending: false, speaking: false, paused: false, getVoices: () => [], cancel() {}, resume() {},
    speak(u) { if (u.text) window.__detto.push(String(u.text)); setTimeout(() => { if (u.onstart) u.onstart({}); if (u.onend) u.onend({}); }, 0); } } });
  window.SpeechSynthesisUtterance = function (t) { this.text = t; this.volume = 1; };
}

/* una porta seriale finta (DS200/DS300 e dongle oXigen): a ogni apertura un
   flusso nuovo; quello che la pagina scrive va in __scritto */
function porta(info) {
  let ctrl = null;
  window.__scritto = [];
  /* l'identificativo USB: di serie quello del dongle; {} = una porta senza
     identificativo USB, o il VID/PID di un adattatore seriale in mezzo */
  const id = info === undefined ? { usbVendorId: 0x1fee, usbProductId: 0x0002 } : info;
  const p = {
    _rs: null, opened: null,
    async open(o) { p.opened = o; p._rs = new ReadableStream({ start(c) { ctrl = c; } }); },
    async close() {}, async setSignals() {},
    getInfo() { return id; },
    get writable() { return { getWriter: () => ({ async write(b) { window.__scritto.push([...b]); }, releaseLock() {} }) }; },
    get readable() { return p._rs; }
  };
  window.__push = (a) => ctrl && ctrl.enqueue(new Uint8Array(a));
  Object.defineProperty(navigator, 'serial', { configurable: true,
    value: { requestPort: async () => p, getPorts: async () => [p], addEventListener() {} } });
}

/* i frame della centralina DS (21 byte, BCD, come nella cattura vera) */
function bcd(x) { return ((Math.floor(x / 10) % 10) << 4) | (x % 10); }
function frameDs(dev, fn, dt = 0, prog = 0) {
  const f = [0xE0, 0x21, 0x15, dev, 0, 0, 0, dt, fn, bcd(Math.floor(prog / 100)), bcd(prog % 100), 0, 0, 0, 0, 0, 0, 0, 0, 0, 0xEB];
  let s = 0; for (let i = 1; i <= 17; i++) s += f[i];
  f[18] = (s + f[19]) & 0xff;
  return f;
}
function giroDs(dev, lane, laps, ms) {
  const mask = dev === 0x03 ? 0x80 >> (lane - 1) : 1 << (lane - 1);
  const f = [0xE0, 0x22, 0x15, dev, 0, 0, 0, 0x1B, 0, 0, mask, bcd(Math.floor(laps / 100)), bcd(laps % 100),
    0, bcd(Math.floor(ms / 60000)), bcd(Math.floor(ms / 1000) % 60), bcd(Math.floor((ms % 1000) / 10)), bcd((ms % 10) * 10), 0, 0, 0xEB];
  let s = 0; for (let i = 1; i <= 17; i++) s += f[i];
  f[18] = (s + f[19]) & 0xff;
  return f;
}

const LINGUE = ['en', 'es', 'fr', 'de', 'it'];
const errori = [];
async function apri(browser, percorso, extra, arg) {
  const ctx = await browser.newContext({ serviceWorkers: 'block' });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errori.push(percorso + ': ' + String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errori.push(percorso + ': ' + m.text()); });
  page.on('dialog', (d) => d.accept());
  await page.addInitScript(spia);
  if (extra) await page.addInitScript(extra, arg);
  await page.goto(BASE + percorso, { waitUntil: 'networkidle' });
  return { ctx, page };
}
/* il selettore della lingua: quello del cronometro e del DS200 è nel markup,
   quello di i18n.js lo disegna lui */
async function cambia(page, l) {
  const sel = (await page.locator('#lang').count()) ? '#lang' : '#__langsel';
  const prima = await page.evaluate(() => document.documentElement.lang);
  await page.selectOption(sel, l);
  await page.waitForTimeout(60);
  return prima;
}
/* i due controlli, dopo ogni passo e dopo ogni cambio di lingua */
async function controlla(page, cosa, prima) {
  const c = await page.evaluate(() => window.__chiavi());
  ok(!c.length, cosa + ': ogni testo con la sua chiave dice il testo della chiave' + (c.length ? ' — ' + c.slice(0, 4).join(' · ') : ''));
  if (prima) {
    /* ⭐ «A video» vuol dire in OGNI vista: nel cronometro il tabellone e le
       impostazioni (l'elenco e le cinque sezioni) non si vedono mai insieme, e
       la lingua si cambia dalle impostazioni, col tabellone nascosto. Le altre
       pagine hanno una vista sola. */
    const perVista = await V.inOgniVista(page, () => page.evaluate((p) => window.__vecchie(p), prima));
    const v = [...new Set([].concat(...perVista))];
    ok(!v.length, cosa + ': niente rimasto nella lingua di prima (' + prima + ')' + (v.length ? ' — ' + v.slice(0, 4).join(' · ') : ''));
  }
}
/* un giro delle cinque lingue, coi due controlli a ogni cambio */
async function giroLingue(page, cosa, dopo) {
  for (const l of LINGUE) {
    const prima = await cambia(page, l);
    await controlla(page, cosa + ' ' + prima + '→' + l, prima);
    if (dopo) await dopo(l);
  }
}

(async () => {
  const browser = await chromium.launch();
  V.segui(browser);

  /* ================================================================ */
  console.log('\n== CRONOMETRO, SIMULAZIONE: COLLEGATA, IN GARA, IN PAUSA ==');
  {
    const { ctx, page } = await apri(browser, '/cronometro/');
    await page.selectOption('#sys', 'sim');
    await page.selectOption('#opt-sim-semaforo', '0');
    await page.selectOption('#opt-sim-speed', '30');
    await controlla(page, 'scollegata');
    await page.click('#connect');
    await page.waitForTimeout(250);
    await controlla(page, 'collegata');
    await giroLingue(page, 'collegata', async (l) => {
      const atteso = await page.evaluate(() => I18N.t('btn.disconnect'));
      ok(l !== 'it' ? atteso !== 'Disconnetti' : true, '   (il dizionario ha «' + atteso + '»)');
      ok((await page.locator('#connect').innerText()).trim() === atteso, '   il pulsante dice «' + atteso + '»: ' + await page.locator('#connect').innerText());
    });
    await page.click('#start');
    await page.waitForTimeout(1200);
    await page.click('#pause');
    await page.waitForTimeout(150);
    await controlla(page, 'in pausa');
    await giroLingue(page, 'in pausa', async (l) => {
      const atteso = await page.evaluate(() => I18N.t('btn.resume'));
      ok((await page.locator('#pause').innerText()).trim() === atteso, '   la pausa dice «' + atteso + '»: ' + await page.locator('#pause').innerText());
    });
    await page.click('#pause');
    await page.waitForTimeout(400);
    await controlla(page, 'in gara');
    await giroLingue(page, 'in gara');
    /* in inglese, il pulsante scollega davvero (e torna «Connect») */
    await cambia(page, 'en');
    await page.click('#connect');
    await page.waitForTimeout(250);
    ok((await page.locator('#connect').innerText()).trim() === 'Connect' && !(await page.locator('#sys').isDisabled()),
       'in inglese «Disconnect» scollega, e il pulsante torna «Connect»');
    await controlla(page, 'scollegata dopo la gara');
    await cambia(page, 'it');
    await ctx.close();
  }

  /* ================================================================ */
  console.log('\n== CRONOMETRO, LA RIGA DI AVVISO (PARTENZA ANNULLATA) ==');
  {
    const { ctx, page } = await apri(browser, '/cronometro/');
    await page.selectOption('#sys', 'sim');
    await page.selectOption('#opt-sim-semaforo', 'f1');
    await page.click('#connect');
    await page.waitForTimeout(200);
    await page.click('#start');
    await page.waitForTimeout(400);
    await page.click('#stop');
    await page.waitForTimeout(200);
    ok(/Partenza annullata/.test(await page.locator('#raceNote').innerText()), 'la riga: ' + await page.locator('#raceNote').innerText());
    const prima = await cambia(page, 'de');
    const r = (await page.locator('#raceNote').innerText()).trim();
    ok(r.length > 0 && !/Partenza annullata/.test(r), 'in tedesco la riga è tedesca: ' + r);
    await controlla(page, 'riga di avviso it→de', prima);
    await cambia(page, 'it');
    await ctx.close();
  }

  /* ================================================================ */
  console.log('\n== CRONOMETRO, DS300 COLLEGATO (E LA SERIE ACCESA) ==');
  {
    const { ctx, page } = await apri(browser, '/cronometro/', porta);
    await page.selectOption('#sys', 'ds300');
    await page.waitForTimeout(100);
    const casella = page.locator('#serieBox input[type="checkbox"]').first();
    if (await casella.count()) await casella.check();
    await page.click('#connect');
    await page.waitForTimeout(250);
    const dai = (lista) => page.evaluate((l) => { for (const f of l) for (let k = 0; k < 3; k++) window.__push(f); }, lista);
    await dai([frameDs(0x03, 0xA1, 0x3C, 25), frameDs(0x03, 0xA2), frameDs(0x03, 0xA3)]);
    await page.waitForTimeout(250);
    await dai([giroDs(0x03, 1, 1, 7000), giroDs(0x03, 2, 1, 7100), giroDs(0x03, 1, 2, 6900)]);
    await page.waitForTimeout(300);
    await controlla(page, 'DS300 in gara');
    await giroLingue(page, 'DS300 in gara', async (l) => {
      const atteso = await page.evaluate(() => I18N.t('btn.disconnect'));
      ok((await page.locator('#connect').innerText()).trim() === atteso, '   il pulsante dice «' + atteso + '»');
    });
    await dai([frameDs(0x03, 0xA4)]);
    await page.waitForTimeout(300);
    await controlla(page, 'DS300 fra le manche');
    await giroLingue(page, 'DS300 fra le manche');
    await ctx.close();
  }

  /* ================================================================ */
  console.log('\n== CRONOMETRO, DONGLE OXIGEN AGGANCIATO ==');
  {
    const { ctx, page } = await apri(browser, '/cronometro/', porta);
    await page.selectOption('#sys', 'oxigen');
    await page.click('#connect');
    await page.waitForTimeout(250);
    await page.evaluate(() => window.__push([0x04, 0x0f, 0x00, 0x00, 0x00]));
    await page.waitForTimeout(250);
    ok(/agganciato/.test(await page.locator('#sysState').innerText()), 'agganciato: ' + await page.locator('#sysState').innerText());
    /* un controller, l'ID 3 */
    await page.evaluate(() => window.__push([0x80, 3, 0, 0, 0, 0, 0, 0x80 | 40, 0x12, 0, 0, 0, 0]));
    await page.waitForTimeout(250);
    await controlla(page, 'oXigen agganciato');
    await giroLingue(page, 'oXigen agganciato', async (l) => {
      const atteso = await page.evaluate(() => I18N.t('btn.disconnect'));
      ok((await page.locator('#connect').innerText()).trim() === atteso, '   il pulsante dice «' + atteso + '»');
    });
    await cambia(page, 'fr');
    await page.click('#connect');
    await page.waitForTimeout(300);
    ok((await page.locator('#connect').innerText()).trim() === 'Connecter', 'in francese «Déconnecter» scollega: ' + await page.locator('#connect').innerText());
    await cambia(page, 'it');
    await ctx.close();
  }

  /* ================================================================ */
  console.log('\n== CONTAGIRI DS200/DS300: I FRAME CHE ARRIVANO ==');
  {
    const { ctx, page } = await apri(browser, '/ds200-ds300/', porta);
    await page.click('#connect');
    await page.waitForTimeout(200);
    await page.evaluate((f) => window.__push(f), frameDs(0x02, 0xA1, 0x3C, 25));
    await page.waitForTimeout(150);
    /* le fasi 2 e 3 sono frame di funzione: entrano nella lista «Eventi», che
       fino alla 1.7.5 restava nella lingua in cui erano arrivati */
    await page.evaluate((l) => { for (const f of l) window.__push(f); }, [frameDs(0x02, 0xA2), frameDs(0x02, 0xA3)]);
    await page.waitForTimeout(150);
    /* due giri, il secondo più veloce: il giro veloce entra anche lui negli eventi */
    await page.evaluate((l) => { for (const f of l) window.__push(f); }, [giroDs(0x02, 1, 1, 7000), giroDs(0x02, 1, 2, 6900)]);
    await page.waitForTimeout(150);
    ok((await page.locator('#events li').count()) >= 3, 'la lista «Eventi» ha le fasi del via e il giro veloce: ' + (await page.locator('#events').innerText()).replace(/\n/g, ' | '));
    await controlla(page, 'contagiri collegato');
    for (const l of LINGUE) {
      /* un frame appena arrivato, poi la lingua: il collegamento deve dire che
         i frame arrivano (prima, per mezzo secondo, «nessun frame ricevuto») */
      await page.evaluate((f) => window.__push(f), giroDs(0x02, 1, 2, 6900));
      await page.waitForTimeout(40);
      const prima = await page.evaluate(() => document.documentElement.lang);
      await page.selectOption('#lang', l);
      const link = (await page.locator('#link').innerText()).trim();
      const nessuno = await page.evaluate(() => I18N.t('link.none'));
      ok(link !== nessuno && (await page.getAttribute('#link', 'class')).includes('on'),
         prima + '→' + l + ': il collegamento dice che i frame arrivano: «' + link + '»');
      await page.waitForTimeout(60);
      await controlla(page, 'contagiri ' + prima + '→' + l, prima);
      const prog = (await page.locator('#prog').innerText()).trim();
      const tipo = await page.evaluate(() => I18N.t('dtype.programmed_by_laps_individual'));
      ok(prog.endsWith(tipo), '   il programma nella lingua nuova: «' + prog + '»');
      const ev = await page.evaluate(() => [document.getElementById('events').innerText, I18N.t('func.start_race_phase_2'), I18N.t('tag.fastlap')]);
      ok(ev[0].includes(ev[1]) && ev[0].includes(ev[2]), '   la lista «Eventi» nella lingua nuova (' + ev[1] + ', ' + ev[2] + '): ' + ev[0].replace(/\n/g, ' | ').slice(0, 120));
    }
    /* a gara finita la casella dello stato dice il vincitore, anche dopo un
       cambio di lingua (fino alla 1.7.5 ci tornava «Fine gara») */
    await page.evaluate((f) => window.__push(f), frameDs(0x02, 0xA4));
    await page.waitForTimeout(1800);
    const vince = (await page.locator('#race-state').innerText()).trim();
    ok(/^🏆/.test(vince), 'a gara finita: ' + vince);
    for (const l of ['de', 'it']) {
      const prima = await page.evaluate(() => document.documentElement.lang);
      await page.selectOption('#lang', l);
      const v = (await page.locator('#race-state').innerText()).trim();
      const corsia = await page.evaluate(() => I18N.t('lane'));
      ok(v === '🏆 ' + corsia + ' 1', '   in ' + l + ' il vincitore resta: «' + v + '»');
      await page.waitForTimeout(60);
      await controlla(page, 'contagiri a gara finita ' + prima + '→' + l, prima);
    }
    await ctx.close();
  }

  /* ================================================================ */
  console.log('\n== CHRON02 AGGANCIATO: L\'ESITO DEI COMANDI AI CONTROLLER ==');
  {
    const { ctx, page } = await apri(browser, '/chron02/', porta);
    await page.click('#btnConn');
    await page.waitForTimeout(250);
    await page.evaluate(() => window.__push([0x04, 0x0f, 0x00, 0x00, 0x00]));
    await page.waitForTimeout(300);
    ok(/agganciato/.test(await page.locator('#hs').innerText()), 'agganciato: ' + await page.locator('#hs').innerText());
    await page.evaluate(() => window.__push([0x80, 3, 0, 0, 0, 0, 0, 0x80 | 40, 0x12, 0, 0, 0, 0]));
    await page.waitForTimeout(250);
    ok((await page.locator('#devname').innerText()).includes('1fee'), 'la porta: ' + await page.locator('#devname').innerText());
    /* «Invia»: l'esito dice il comando, con le parole del dizionario */
    await page.click('#ccSend');
    await page.waitForTimeout(150);
    ok(/Inviato/.test(await page.locator('#ccMsg').innerText()), 'l\'esito di «Invia»: ' + await page.locator('#ccMsg').innerText());
    const esito = (atteso) => async () => {
      const [m, a] = await page.evaluate((k) => [document.getElementById('ccMsg').innerText.trim(), eval(k)], atteso);
      ok(m === a, '   l\'esito nella lingua nuova: «' + m + '»' + (m === a ? '' : ' invece di «' + a + '»'));
    };
    await giroLingue(page, 'chron02, dopo «Invia»', esito('I18N.t("msgQueued",{what:I18N.t("cmd1")+" ("+I18N.t("limAll")+") = 34"})'));
    /* «togli»: l'esito dice il valore neutro rimandato */
    await page.click('#limRows button');
    await page.waitForTimeout(150);
    ok((await page.locator('#ccMsg').innerText()).trim().length > 0, 'l\'esito di «togli»: ' + await page.locator('#ccMsg').innerText());
    await giroLingue(page, 'chron02, dopo «togli»');
    /* un errore: un ID fuori da 1..24 */
    await page.selectOption('#ccTo', 'one');
    await page.fill('#ccId', '99');
    await page.click('#ccSend');
    await page.waitForTimeout(150);
    await giroLingue(page, 'chron02, ID sbagliato', esito('I18N.t("errId",{id:"99"})'));
    /* cambiare comando cancella l'esito: al cambio di lingua non torna */
    await page.selectOption('#ccCmd', '2');
    await page.waitForTimeout(80);
    await cambia(page, 'de');
    ok((await page.locator('#ccMsg').innerText()).trim() === '', 'cambiato il comando, l\'esito resta vuoto anche dopo il cambio di lingua');
    await cambia(page, 'it');
    await ctx.close();
  }
  console.log('\n== CHRON02, UNA PORTA SENZA IDENTIFICATIVO USB ==');
  {
    const { ctx, page } = await apri(browser, '/chron02/', porta, {});
    await page.click('#btnConn');
    await page.waitForTimeout(250);
    await giroLingue(page, 'chron02, porta senza ID', async () => {
      const [d, a] = await page.evaluate(() => [document.getElementById('devname').innerText.trim(), I18N.t('portNoId')]);
      ok(d === a, '   la porta: «' + d + '»');
    });
    await page.click('#btnDisc');
    await page.waitForTimeout(150);
    await cambia(page, 'en');
    ok((await page.locator('#devname').innerText()).trim() === '', 'scollegato, la porta resta vuota anche dopo il cambio di lingua');
    await cambia(page, 'it');
    await ctx.close();
  }

  console.log('\n== O2-BOOTLOADER, UN ADATTATORE SERIALE IN MEZZO E UNA PORTA SENZA ID ==');
  for (const [nome, info] of [['VID/PID diverso', { usbVendorId: 0x2341, usbProductId: 0x8036 }], ['porta senza ID', {}]]) {
    const { ctx, page } = await apri(browser, '/o2-bootloader/', porta, info);
    await page.click('#btnConn');
    await page.waitForFunction(() => document.body.dataset.busy === 'false', null, { timeout: 5000 });
    await page.waitForTimeout(100);
    ok(await page.locator('#portWarn').isVisible(), nome + ': l\'avviso sulla porta: ' + await page.locator('#portWarn').innerText());
    await giroLingue(page, 'o2-bootloader, ' + nome, async () => {
      const [w, d, a] = await page.evaluate((info) => {
        const id = info.usbVendorId != null ? 'VID 2341/PID 8036' : I18N.t('portNoId');
        return [document.getElementById('portWarn').innerText.trim(), document.getElementById('devname').innerText.trim(), I18N.t('portOther', { id })];
      }, info);
      ok(w === a.trim() && (info.usbVendorId != null ? d.startsWith('VID 2341/PID 8036') : d.startsWith(await page.evaluate(() => I18N.t('portNoId')))),
         '   avviso e porta nella lingua nuova: «' + w.slice(0, 50) + '…» · «' + d + '»');
    });
    await page.click('#btnDisc');
    await page.waitForTimeout(150);
    await cambia(page, 'en');
    ok(!(await page.locator('#portWarn').isVisible()) && (await page.locator('#devname').innerText()).trim() === '',
       nome + ': scollegato, avviso e porta restano spenti anche dopo il cambio di lingua');
    await cambia(page, 'it');
    await ctx.close();
  }

  console.log('\n== O2-BOOTLOADER IN BOOT SUL DONGLE, CON LE LETTURE ==');
  {
    const { ctx, page } = await apri(browser, '/o2-bootloader/', dongleStub, {});
    const idle = () => page.waitForFunction(() => document.body.dataset.busy === 'false', null, { timeout: 20000 });
    const premi = async (sel) => { await page.click(sel); await page.waitForTimeout(40); await idle(); };
    await premi('#btnConn');
    await page.selectOption('#tgt', 'dongle');
    await premi('#btnBoot');
    ok((await page.locator('#infoOut').innerText()).includes('v4.15'), 'in boot sul dongle: ' + await page.locator('#infoOut').innerText());
    await giroLingue(page, 'o2-bootloader in boot sul dongle');
    /* READMACVL che tace (dongle fino alla 4.10a): una frase a parole */
    await page.evaluate(() => Object.assign(window.__sim, { noMacvl: true }));
    await premi('#btnMac');
    await premi('#btnReadAll');
    await giroLingue(page, 'o2-bootloader, MAC che tace');
    /* una lettura dalla console */
    await page.evaluate(() => Object.assign(window.__sim, { noMacvl: false }));
    await page.fill('#regA', '00'); await page.selectOption('#regOp', '11'); await page.fill('#regL', '2');
    await premi('#btnRead');
    ok((await page.locator('#regOut').innerText()).trim().length > 0, 'la lettura dalla console: ' + await page.locator('#regOut').innerText());
    await giroLingue(page, 'o2-bootloader, lettura dalla console');
    await ctx.close();
  }

  /* ================================================================ */
  console.log('\n== LE PAGINE DI i18n.js: IL SELETTORE E IL RESTO ==');
  for (const p of ['/', '/chron02/', '/o2-bootloader/', '/car-config/', '/remote-config/', '/lane-config/', '/ninco/', '/guida-oxigen/']) {
    const { ctx, page } = await apri(browser, p, porta);
    await controlla(page, p);
    for (const l of LINGUE) {
      const prima = await cambia(page, l);
      const t = await page.evaluate(() => { const s = document.getElementById('__langsel'); return [s.title, s.getAttribute('aria-label'), I18N.t('langLabel')]; });
      ok(t[0] === t[2] && t[1] === t[2], p + ' ' + prima + '→' + l + ': il selettore della lingua si chiama «' + t[2] + '»: ' + t[0]);
      await controlla(page, p + ' ' + prima + '→' + l, prima);
    }
    await ctx.close();
  }

  ok(!errori.length, 'nessun errore nelle pagine' + (errori.length ? ': ' + [...new Set(errori)].slice(0, 5).join(' | ') : ''));
  await browser.close();
  console.log(fail ? `\n❌ ${fail} controlli falliti` : '\n✅ il cambio di lingua lascia ogni testo giusto per lo stato in cui è');
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });

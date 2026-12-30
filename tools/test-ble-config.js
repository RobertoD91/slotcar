/* Test end-to-end dei due configuratori Bluetooth (web/car-config/ e
 * web/remote-config/, con la scheda del modulo Power Amplifier) con un Web
 * Bluetooth finto. Nessun hardware.
 *
 *   cd web && python3 -m http.server 8099 &
 *   node tools/test-ble-config.js
 *
 * Lo stub registra ogni frame scritto sulla caratteristica NUS e risponde con
 * una notifica, come fa il dispositivo: i byte del registro per una lettura,
 * "DO" per una scrittura con checksum giusto, "AB" se il checksum è sbagliato.
 * Imita anche i comportamenti che il client deve evitare, così il test fallisce
 * se l'app ci ricasca:
 *   - la versione (0x00) risponde solo al frame da 5 byte; con 3 byte tace;
 *   - la lettura di 0x9a sull'auto la "blocca" (lo stub se lo segna);
 *   - sull'auto la scrittura di 0x8e risponde sempre "AB";
 *   - il controller, al riavvio (`__riavvia()`), trasforma in "." gli spazi in
 *     posizione pari del nome; prima del riavvio rilegge quello che ha salvato;
 *   - il modulo PA (byte 0x0b) a un registro che non gestisce risponde "DO" lo
 *     stesso, e intanto riscrive tutta la sua pagina (lo stub lo conta);
 *   - ognuno risponde solo ai frame col SUO byte: il modulo si riconosce dal
 *     nome o, se il nome non lo dice, da chi risponde alla versione.
 * E si può guastare apposta, per provare i riscontri delle scritture:
 *   __muti[reg]   il registro tace (lettura e scrittura);
 *   __mutiR[reg]  tace solo in lettura (la rilettura dopo una scrittura);
 *   __rifiuta[reg] la scrittura risponde "AB" senza salvare;
 *   __abDopo[reg] la scrittura salva il valore e POI risponde "AB" (un
 *                 salvataggio che non si conferma: il valore è già dentro);
 *   __storto[reg] la scrittura salva quei byte invece di quelli mandati;
 *   __ritardo[reg] la risposta arriva dopo quei ms (oltre il tempo limite);
 *   __vuoto[reg]  la lettura risponde con una notifica vuota;
 *   __risposta[reg] la lettura risponde con quei byte (lunghezza sbagliata);
 *   __rotto       il frame non parte (writeValue lancia un errore).
 * E si scollega e si ricollega: «Disconnetti» manda gattserverdisconnected, e
 * __cambia({tipo, nome, regs}) fa diventare il dispositivo un altro (un'altra
 * auto, o il modulo al posto del controller) prima di «Connetti».
 *
 * Cosa conta qui, e che a leggere il diff non si vede: i frame che partono
 * davvero. I due esempi della specifica (09 02 84 32 bd e 0a 02 8f 01 86) sono
 * scritti a mano apposta: confrontare l'app con se stessa non proverebbe niente.
 */
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:8099';
let fail = 0;
const ok = (c, m) => { console.log((c ? '  ✅ ' : '  ❌ ') + m); if (!c) fail++; };

/* Lo stub vive nella pagina: va passato come funzione ad addInitScript. I valori
   dei registri sono di fantasia (niente MAC veri: la repo è pubblica). */
function stub() {
  const pagina = location.pathname.includes('remote-config') ? 0x0a : 0x09;
  let dev = window.__tipo || (pagina === 0x0a && /^SCP3A/i.test(window.__nome || '') ? 0x0b : pagina);
  const pad = (s) => [...s.padEnd(14, ' ')].map((c) => c.charCodeAt(0));
  /* Il controller trasforma gli spazi in posizione pari del nome in "." quando
     si riavvia: il nome di partenza è già passato da un riavvio. */
  const nomeTelecomando = (b) => b.map((x, i) => (x === 0x20 && i % 2 === 0 ? 0x2e : x));
  const MAC = [0x11, 0x22, 0x33, 0x44, 0x55, 0x66];
  const tabella = (dev) => dev === 0x09 ? {
    0x00: [4, 14, 0x63], 0x01: MAC, 0x81: [1, 2, 24, 10, 30],
    0x82: [0xff, 0xff, 0xff, 0xff], 0x83: pad('Auto prova'), 0x84: [200], 0x85: [0], 0x86: [255],
    0x87: [1], 0x8d: [255], 0x8e: [0], 0x8f: [4], 0x90: [0x12, 0x34], 0x91: [2], 0x94: [200],
    0x95: [4], 0xa1: [0, 0, 0, 0, 0, 0, 0, 0],
  } : dev === 0x0a ? {
    0x00: [4, 20, 0x61], 0x01: MAC, 0x81: [1, 2, 24, 10, 30],
    0x82: [0xff, 0xff, 0xff, 0xff], 0x83: nomeTelecomando(pad('Roberto')), 0x88: [0], 0x89: [255], 0x8b: [128],
    0x8c: [2], 0x8e: [0], 0x8f: [3], 0x90: [0x12, 0x34], 0x92: [0], 0x93: [200, 150, 100, 50, 5], 0x94: [0],
  } : {
    /* Il modulo PA: versione 4.16b, nome mai scritto (ff), attivato o no. Salva
       anche i registri del controller (0x88…0x90), che a lui non servono. */
    0x00: [4, 16, 0x62], 0x01: MAC,
    0x81: window.__paAttivo === false ? [0xff, 0xff, 0xff, 0xff, 0xff] : [25, 12, 26, 21, 0],
    0x82: [0xff, 0xff, 0xff, 0xff], 0x83: new Array(14).fill(0xff),
    0x88: [0], 0x89: [0], 0x8a: [0], 0x8b: [0], 0x8e: [0], 0x8f: [0], 0x90: [0, 0],
  };
  let regs = tabella(dev);
  let notify = null;
  window.__sent = [];
  window.__frozen = false;
  window.__paginaRiscritta = 0;
  const guasto = (nome, reg) => !!(window[nome] && window[nome][reg]);
  function risposta(f) {
    if (f[0] !== dev) return null;
    const reg = f[2];
    if (guasto('__muti', reg)) return null;
    if (f[1] === 0x12) {                       // lettura
      if (guasto('__mutiR', reg)) return null;
      if (reg === 0x9a && dev === 0x09) { window.__frozen = true; return null; }
      if (reg === 0x00 && !(f.length === 5 && f[3] === 0x00 && f[4] === 0x02)) return null;
      if (guasto('__vuoto', reg)) return [];
      if (guasto('__risposta', reg)) return window.__risposta[reg].slice();
      const v = regs[reg];
      return v ? v.slice() : null;
    }
    if (f[1] === 0x02) {                       // scrittura
      const x = f.slice(0, -1).reduce((a, b) => a ^ b, 0);
      if (x !== f[f.length - 1]) return [0x41, 0x42];
      if (guasto('__rifiuta', reg)) return [0x41, 0x42];
      if (guasto('__abDopo', reg)) { regs[reg] = f.slice(3, -1); return [0x41, 0x42]; }
      if (dev === 0x09 && (reg === 0x9a || reg === 0x9b)) return [reg];
      if (dev === 0x09 && reg === 0x8e) return [0x41, 0x42];
      if (dev === 0x0b && !(reg in regs)) { window.__paginaRiscritta++; return [0x44, 0x4f]; }
      if (reg === 0x9f) { regs[0x90] = [MAC[1], MAC[0]]; return [0x44, 0x4f]; }   // identità di fabbrica
      regs[reg] = window.__storto && window.__storto[reg] ? window.__storto[reg] : f.slice(3, -1);
      return [0x44, 0x4f];
    }
    return null;
  }
  window.__riavvia = () => { if (dev === 0x0a) regs[0x83] = nomeTelecomando(regs[0x83]); };
  const rx = {
    async writeValueWithoutResponse(buf) {
      if (window.__rotto) throw new Error('NetworkError: GATT Server is disconnected (finto)');
      const f = [...new Uint8Array(buf.buffer || buf)];
      window.__sent.push(f);
      const r = risposta(f);
      const ms = (window.__ritardo && window.__ritardo[f[2]]) || 20;
      if (r && notify) setTimeout(() => notify({ target: { value: new DataView(new Uint8Array(r).buffer) } }), ms);
    },
  };
  const tx = {
    async startNotifications() {},
    addEventListener(t, cb) { if (t === 'characteristicvaluechanged') notify = cb; },
  };
  const service = { async getCharacteristic(u) { return u.startsWith('6e400002') ? rx : tx; } };
  /* Come il browser: lo STESSO oggetto a ogni «Connetti», coi suoi gestori. */
  const ascolta = [];
  let collegato = false;
  const device = {
    name: window.__nome || (dev === 0x09 ? 'CarC -prova' : 'SCP3H-prova'), id: 'stub',
    addEventListener(t, cb) { if (t === 'gattserverdisconnected') ascolta.push(cb); },
    gatt: {
      get connected() { return collegato; },
      async connect() { collegato = true; return { async getPrimaryService() { return service; } }; },
      disconnect() { collegato = false; setTimeout(() => ascolta.forEach((cb) => cb({ target: device })), 0); },
    },
  };
  window.__gestori = () => ascolta.length;
  window.__cambia = (o) => {
    if (o.tipo) { dev = o.tipo; regs = tabella(dev); }
    if (o.regs) Object.assign(regs, o.regs);
    if (o.nome) device.name = o.nome;
  };
  Object.defineProperty(navigator, 'bluetooth', {
    configurable: true,
    value: { async requestDevice() { return device; } },
  });
}

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext();
  const errors = [];
  const dialogs = [];
  ctx.on('weberror', (e) => errors.push(String(e.error())));

  /* Apre la pagina con lo stub, preme «Connetti» e, se non si chiede altro,
     aspetta che la lettura automatica sia finita. `init` mette delle variabili
     nella pagina PRIMA dello stub (nome Bluetooth, guasti, tipo). */
  async function apri(path, nome, init = {}, attendi = true) {
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('dialog', (d) => { dialogs.push(d.message()); d.accept(); });
    /* I testi si controllano in italiano: il browser dei test è in inglese. */
    await page.addInitScript(() => { try { localStorage.setItem('lang', 'it'); } catch (e) { /* niente */ } });
    await page.addInitScript((o) => Object.assign(window, o), Object.assign(nome ? { __nome: nome } : {}, init));
    await page.addInitScript(stub);
    await page.goto(BASE + '/' + path, { waitUntil: 'networkidle' });
    await page.click('#btnConn');
    if (attendi) await fineLettura(page);
    return page;
  }
  async function fineLettura(p, timeout = 20000) {
    let finita = true;
    await p.waitForFunction(() => document.getElementById('rdStato').dataset.fase === 'fatta', null, { timeout })
      .catch(() => { finita = false; });
    return finita;
  }
  /* Dopo una riconnessione `fase` è già «fatta» (della lettura di prima): si
     aspetta il testo finale della lettura nuova. */
  async function attendiLettura(p, re, timeout = 15000) {
    return p.waitForFunction((src) => {
      const e = document.getElementById('rdStato');
      return e.dataset.fase === 'fatta' && new RegExp(src).test(e.textContent);
    }, re.source, { timeout }).then(() => true, () => false);
  }
  const hexs = (a) => a.map((x) => x.toString(16).padStart(2, '0')).join(' ');
  const sent = (p) => p.evaluate(() => window.__sent.map((a) => a.map((x) => x.toString(16).padStart(2, '0')).join(' ')));
  const sentRaw = (p) => p.evaluate(() => window.__sent);
  const scritture = async (p) => (await sentRaw(p)).filter((f) => f[1] === 0x02);
  const letture = async (p) => (await sentRaw(p)).filter((f) => f[1] === 0x12);
  const clear = (p) => p.evaluate(() => { window.__sent = []; });
  const xorOk = (f) => f.slice(0, -1).reduce((a, b) => a ^ b, 0) === f[f.length - 1];
  /* Un frame del nome: <dev> 02 83 + 14 byte ASCII stampabili + XOR. */
  function frameNome(f, devByte) {
    return f.length === 18 && f[0] === devByte && f[1] === 0x02 && f[2] === 0x83 &&
      f.slice(3, 17).every((x) => x >= 0x20 && x <= 0x7e) && xorOk(f);
  }
  const testoNome = (f) => String.fromCharCode(...f.slice(3, 17));
  /* Una scrittura ora aspetta il «DO» e poi rilegge: 600 ms bastano allo stub. */
  async function clic(p, sel, ms = 600) { await clear(p); await p.click(sel); await p.waitForTimeout(ms); }
  /* «Leggi configurazione» fa una ventina di letture, una dopo l'altra: si
     aspetta che parta la lettura dell'ultimo registro e che la pagina dica di
     aver finito.
     ⭐ Che ci arrivi è già un controllo: il timer di un'attesa scaduta azzerava
     il gestore della richiesta successiva, che restava appesa per sempre, e la
     lettura si fermava a metà senza un errore. */
  async function leggiTutto(p, ultimo) {
    await clear(p);
    await p.click('#btnReadAll');
    let arrivata = true;
    await p.waitForFunction((u) => window.__sent.some((f) =>
      f.map((x) => x.toString(16).padStart(2, '0')).join(' ') === u), ultimo, { timeout: 20000 })
      .catch(() => { arrivata = false; });
    ok(arrivata, 'la lettura completa arriva fino all\'ultimo registro (' + ultimo + ')' +
       (arrivata ? '' : ': si è fermata dopo ' + (await sent(p)).slice(-1)[0]));
    ok(await fineLettura(p), 'e la pagina dice di aver finito');
  }
  async function scrivi(p, reg, val, ms = 600) {
    await p.fill('#wReg', reg); await p.fill('#wVal', val);
    await clic(p, '[data-fn=rawwrite]', ms);
  }
  async function leggi(p, reg, ms = 300) {
    await p.fill('#rReg', reg);
    await clic(p, '[data-fn=rawread]', ms);
  }
  const msg = (p) => p.locator('#rawMsg').innerText();
  const testoDi = (p, sel) => p.locator(sel).innerText();
  const classeDi = (p, sel) => p.locator(sel).getAttribute('class');
  const registro = (p) => p.locator('#log').textContent();

  /* =============================== AUTO =============================== */
  console.log('\n== AUTO: LETTURA AUTOMATICA DOPO LA CONNESSIONE ==');
  let p = await apri('car-config/', null, {}, false);
  await p.waitForTimeout(150);
  ok(await p.locator('[data-fn=id]').isDisabled() && await p.locator('#btnReadAll').isDisabled() &&
     await p.locator('[data-fn=motor]').isDisabled(),
     'durante la lettura automatica i pulsanti che mandano frame sono spenti');
  ok(/lettura in corso/.test(await testoDi(p, '#rdStato')) && /\d+\/\d+/.test(await testoDi(p, '#rdProg')),
     'e lo stato lo dice: «' + await testoDi(p, '#rdStato') + ' ' + await testoDi(p, '#rdProg') + '»');
  /* Una scrittura chiesta lo stesso (da programma: il pulsante è spento) non deve
     infilarsi fra le letture. */
  await p.fill('#cId', '5');
  await p.evaluate(() => fns.id());
  ok(await fineLettura(p), 'la lettura automatica finisce da sola');
  let s = await sent(p);
  ok(s[0] === '09 12 00 00 02', 'parte dalla versione, col frame da 5 byte: ' + s[0]);
  ok(s[s.length - 1] === '09 12 a1', 'e arriva fino all\'ultimo registro (0xa1): ' + s[s.length - 1]);
  ok((await scritture(p)).length === 0, 'nessuna scrittura durante la lettura, nemmeno quella chiesta a metà');
  ok(!s.some((f) => /^09 12 (9a|9b|9c|9f|80)\b/.test(f)), 'mai letti 0x9a (test motore), 0x9b, 0x9c, 0x9f né 0x80');
  ok(!(await p.evaluate(() => window.__frozen)), 'l\'auto finta non si è bloccata');
  ok(s.length === 17, 'un frame per registro leggibile: ' + s.length);
  ok((await p.inputValue('#cName')) === 'Auto prova' && (await p.inputValue('#cId')) === '4',
     'campi riempiti senza premere niente: «' + await p.inputValue('#cName') + '», ID ' + await p.inputValue('#cId'));
  ok(/letti 17 registri/.test(await testoDi(p, '#rdStato')) && /\bok\b/.test(await classeDi(p, '#rdStato')),
     'alla fine: «' + await testoDi(p, '#rdStato') + '»');
  ok(await p.locator('[data-fn=id]').isEnabled(), 'e i pulsanti si riaccendono');
  ok((await p.locator('#v129').textContent()).includes('attivato il 01/02/2024 10:30'),
     'la data di attivazione detta a parole: ' + await p.locator('#v129').textContent());
  ok(await p.locator('.esito').evaluateAll((l) => l.every((e) => e.getAttribute('role') === 'status')),
     'ogni riscontro è una zona role="status" (annunciata dai lettori di schermo)');
  /* Vuota resta nell'albero dell'accessibilità: con display:none il primo testo
     entrerebbe insieme alla zona, e spesso non verrebbe annunciato. */
  ok(await p.locator('#eLimits').evaluate((e) => !e.textContent && getComputedStyle(e).display !== 'none' &&
     e.getBoundingClientRect().width <= 1), 'un riscontro vuoto è nascosto alla vista, non tolto (niente display:none)');
  await p.close();

  console.log('\n== AUTO: IL DISPOSITIVO SBAGLIATO, CHE NON RISPONDE NEMMENO ALLA VERSIONE ==');
  p = await apri('car-config/', null, { __tipo: 0x0a }, false);   // in realtà è un controller: ignora il byte 0x09
  let t0 = Date.now();
  let finita = await fineLettura(p, 8000);
  let dt = Date.now() - t0;
  ok(finita && dt < 2500, 'la lettura si ferma alla versione muta, senza tenere spenti i pulsanti per tutto l\'elenco: ' + dt + ' ms');
  s = await sent(p);
  ok(s.length === 1 && s[0] === '09 12 00 00 02', 'parte solo la versione: ' + s.join(' | '));
  ok(/la versione non ha risposto/.test(await testoDi(p, '#rdStato')) && /\bbad\b/.test(await classeDi(p, '#rdStato')),
     'e lo dice: «' + await testoDi(p, '#rdStato') + '»');
  ok(await p.locator('[data-fn=id]').isEnabled(), 'i pulsanti tornano accesi');
  await p.close();

  console.log('\n== AUTO: UNA RISPOSTA IN RITARDO NON FINISCE AL REGISTRO DOPO ==');
  /* 0x8e risponde dopo 1350 ms, oltre il tempo limite. Senza la quiete dopo il
     silenzio la sua risposta (0) la prendeva 0x8f, e il campo ID diceva 0. */
  p = await apri('car-config/', null, { __ritardo: { 0x8e: 1350 } });
  ok((await p.inputValue('#cId')) === '4', 'l\'ID (0x8f, letto subito dopo 0x8e) è quello vero: ' + await p.inputValue('#cId'));
  ok(/16 registri su 17; senza risposta: 0x8e$/.test(await testoDi(p, '#rdStato')), 'muto solo 0x8e: «' + await testoDi(p, '#rdStato') + '»');
  ok(/non la aspettava nessuno/.test(await registro(p)), 'e la risposta in ritardo nel registro è scartata');
  await p.close();

  console.log('\n== AUTO: NOTIFICA VUOTA E RISPOSTA DELLA LUNGHEZZA SBAGLIATA ==');
  p = await apri('car-config/', null, { __vuoto: { 0x8f: true }, __risposta: { 0x84: [1, 2] } });
  let st = await testoDi(p, '#rdStato');
  ok(/15 registri su 17/.test(st) && /0x84/.test(st) && /0x8f/.test(st), 'le due contano come senza risposta: «' + st + '»');
  ok((await p.inputValue('#cId')) === '' && (await p.locator('#cSpeedV').textContent()) === '–',
     'e i loro campi restano vuoti: ID «' + await p.inputValue('#cId') + '», velocità «' + await p.locator('#cSpeedV').textContent() + '»');
  ok(/risposta inattesa per 0x84 \(01 02\)/.test(await registro(p)), 'il registro dice della risposta da 2 byte su un registro da 1');
  await p.close();

  console.log('\n== AUTO: RICONNESSIONE A LETTURA IN CORSO ==');
  p = await apri('car-config/', null, {}, false);
  await p.waitForTimeout(400);
  await p.click('#btnDisc');
  await p.waitForTimeout(30);
  await p.evaluate(() => {
    window.__cambia({ nome: 'CarC -B', regs: { 0x83: [...'Auto B'.padEnd(14, ' ')].map((c) => c.charCodeAt(0)), 0x8f: [9] } });
    window.__sent = [];
  });
  await p.click('#btnConn');
  ok(await attendiLettura(p, /letti 17 registri/), 'la lettura della connessione nuova parte e finisce: «' + await testoDi(p, '#rdStato') + '»');
  s = await sent(p);
  ok(s.length === 17 && s[0] === '09 12 00 00 02', 'sull\'auto nuova partono solo i 17 frame della sua lettura, dalla versione: ' + s.length + ', primo ' + s[0]);
  ok((await p.inputValue('#cName')) === 'Auto B' && (await p.inputValue('#cId')) === '9',
     'e i campi sono della nuova: «' + await p.inputValue('#cName') + '», ID ' + await p.inputValue('#cId'));
  ok(await p.evaluate(() => window.__gestori()) === 1, 'un solo gestore di disconnessione, anche dopo due «Connetti»');
  await p.close();

  console.log('\n== AUTO: UN\'ALTRA AUTO, CON DUE REGISTRI MUTI ==');
  p = await apri('car-config/');
  await p.click('#btnDisc');
  await p.waitForTimeout(50);
  await p.evaluate(() => { window.__muti = { 0x8f: true, 0x83: true }; window.__cambia({ nome: 'CarC -C' }); });
  await p.click('#btnConn');
  ok(await attendiLettura(p, /15 registri su 17/), 'letta la seconda: «' + await testoDi(p, '#rdStato') + '»');
  ok((await p.inputValue('#cId')) === '' && (await p.inputValue('#cName')) === '',
     'ID e nome muti: i campi sono vuoti, non quelli dell\'auto di prima («' + await p.inputValue('#cName') + '», ID «' + await p.inputValue('#cId') + '»)');
  ok(/nessuna risp/.test(await p.locator('#v143').textContent()), 'in tabella 0x8f: ' + await p.locator('#v143').textContent());
  await p.click('#btnDisc');
  await p.waitForTimeout(50);
  ok(((await registro(p)).match(/\[disconnesso\]/g) || []).length === 2, 'due disconnessioni, due righe nel registro (non una per «Connetti» fatto)');
  await p.close();

  console.log('\n== AUTO: UN REGISTRO CHE NON RISPONDE NON FERMA LA LETTURA ==');
  p = await apri('car-config/', null, { __muti: { 0x94: true } });
  s = await sent(p);
  ok(s.includes('09 12 94') && s[s.length - 1] === '09 12 a1', 'dopo il silenzio di 0x94 si va avanti fino a 0xa1');
  ok(/16 registri su 17/.test(await testoDi(p, '#rdStato')) && /0x94/.test(await testoDi(p, '#rdStato')) &&
     /\bwarn\b/.test(await classeDi(p, '#rdStato')), 'e lo dice: «' + await testoDi(p, '#rdStato') + '»');
  ok(/nessuna risp/.test(await p.locator('#v148').textContent()), 'in tabella 0x94: ' + await p.locator('#v148').textContent());
  await p.close();

  console.log('\n== AUTO: LEGGI CONFIGURAZIONE (pulsante) ==');
  p = await apri('car-config/');
  ok(await p.locator('#btnReadAll').isEnabled(), 'connesso: «Leggi configurazione» acceso');
  await leggiTutto(p, '09 12 a1');
  s = await sent(p);
  ok(s[0] === '09 12 00 00 02', 'versione letta con il frame da 5 byte: ' + s[0]);
  ok(!s.some((f) => f.startsWith('09 12 9a')), 'nessuna lettura di 0x9a');
  ok(!(await p.evaluate(() => window.__frozen)), 'l\'auto finta non si è bloccata');
  ok(!s.some((f) => /^09 12 (9b|9f|80)\b/.test(f)), 'nessuna lettura dei comandi (0x9b, 0x9f) né di 0x80');
  ok(s.every((f) => f.length === 8 || f === '09 12 00 00 02'), 'tutte le altre letture sono da 3 byte');
  ok((await p.inputValue('#cName')) === 'Auto prova', 'nome riletto senza il riempimento: «' + await p.inputValue('#cName') + '»');
  ok((await p.inputValue('#cId')) === '4', 'ID riletto: ' + await p.inputValue('#cId'));
  ok((await p.locator('#v0').textContent()).includes('4.14c'), 'versione decodificata: ' + await p.locator('#v0').textContent());
  ok(await p.locator('tr:has(code:text-is("0x9a")) button').count() === 0, 'in tabella 0x9a non ha il pulsante «leggi»');

  console.log('\n== AUTO: NOME ==');
  await p.fill('#cName', 'Città è bella!!');
  ok((await p.inputValue('#cName')) === 'Citta e bella!', 'accenti tolti e taglio a 14 nel campo: «' + await p.inputValue('#cName') + '»');
  await clic(p, '[data-fn=name]');
  let f = (await sentRaw(p))[0] || [];
  ok(frameNome(f, 0x09), 'nome: 18 byte, 14 ASCII + XOR giusto → ' + hexs(f));
  ok(testoNome(f) === 'Citta e bella!', 'nome inviato: «' + testoNome(f) + '»');
  ok((await sent(p))[1] === '09 12 83', 'poi la rilettura del nome: ' + (await sent(p))[1]);
  ok(/scritto e riletto uguale/.test(await testoDi(p, '#eName')) && /riavvio/.test(await testoDi(p, '#eName')),
     'riscontro accanto al pulsante: «' + await testoDi(p, '#eName') + '»');
  await p.fill('#cName', 'Abc');
  await clic(p, '[data-fn=name]');
  f = (await sentRaw(p))[0] || [];
  ok(frameNome(f, 0x09) && testoNome(f) === 'Abc' + ' '.repeat(11), 'nome corto completato con spazi: «' + testoNome(f) + '»');
  await p.fill('#cName', '€€€');
  ok((await p.inputValue('#cName')) === '', 'i simboli non ASCII si scartano');
  dialogs.length = 0;
  await clic(p, '[data-fn=name]', 300);
  ok((await sent(p)).length === 0, 'nome vuoto: nessun frame');
  ok(/nome vuoto/.test(await testoDi(p, '#eName')) && dialogs.length === 0, 'e lo dice accanto al pulsante, senza finestre: «' + await testoDi(p, '#eName') + '»');

  console.log('\n== AUTO: CAMPI CHE NON VANNO, DETTI ACCANTO AL PULSANTE ==');
  for (const v of ['25', '', '0']) {
    await p.fill('#cId', v);
    await clic(p, '[data-fn=id]', 200);
    ok((await sent(p)).length === 0 && /ID non valido: da 1 a 20/.test(await testoDi(p, '#eId')),
       `ID «${v}»: nessun frame (niente correzione in silenzio), e lo dice: «` + await testoDi(p, '#eId') + '»');
  }
  await p.selectOption('#cMode', '');
  await clic(p, '[data-fn=mode]', 200);
  ok((await sent(p)).length === 0 && /modalità non scelta/.test(await testoDi(p, '#eMode')), 'modalità non scelta: «' + await testoDi(p, '#eMode') + '»');
  /* Tre cifre: prima partivano come 01 A2 (lo zero davanti), col bordo rosso. */
  for (const v of ['1a', '1a2']) {
    await p.fill('#cMac', v);
    await clic(p, '[data-fn=mac]', 200);
    ok((await sent(p)).length === 0 && /4 cifre/.test(await testoDi(p, '#eMac')), `abbinamento «${v}»: nessun frame → «` + await testoDi(p, '#eMac') + '»');
  }
  ok(dialogs.length === 0, 'nessuna finestra per un campo che non va');

  console.log('\n== AUTO: RISCONTRO DELLE SCRITTURE ==');
  await p.$eval('#cSpeed', (e) => { e.value = '150'; e.dispatchEvent(new Event('input')); });
  await clic(p, '[data-fn=speed]');
  s = await sent(p);
  ok(s[0] === '09 02 84 96 ' + (0x09 ^ 0x02 ^ 0x84 ^ 0x96).toString(16).padStart(2, '0') && s[1] === '09 12 84' && s.length === 2,
     'velocità max: scrittura, poi rilettura dello stesso registro → ' + s.join(' | '));
  ok(/✓ scritto e riletto uguale/.test(await testoDi(p, '#eSpeed')) && /\bok\b/.test(await classeDi(p, '#eSpeed')),
     'DO e valore riletto uguale: «' + await testoDi(p, '#eSpeed') + '»');
  ok(/= 0x84: ✓ scritto e riletto/.test(await registro(p)), 'e il registro lo dice');

  await p.evaluate(() => { window.__rifiuta = { 0x86: true }; });
  await p.$eval('#cBrake', (e) => { e.value = '200'; e.dispatchEvent(new Event('input')); });
  await clic(p, '[data-fn=brake]');
  s = await sent(p);
  ok(s.length === 2 && s[1] === '09 12 86', 'AB: poi si rilegge lo stesso registro, per dire cosa tiene → ' + s.join(' | '));
  ok(/rifiutato \(AB\): 0x86 vale ancora ff/.test(await testoDi(p, '#eBrake')) && /\bbad\b/.test(await classeDi(p, '#eBrake')),
     'AB, valore vecchio: «' + await testoDi(p, '#eBrake') + '»');
  /* Un AB che arriva quando il valore è già dentro (il salvataggio non si
     conferma): la rilettura lo mostra, e la pagina non dice «non salvato». */
  await p.evaluate(() => { window.__rifiuta = {}; window.__abDopo = { 0x86: true }; });
  await p.$eval('#cBrake', (e) => { e.value = '200'; e.dispatchEvent(new Event('input')); });   // la rilettura l'aveva rimesso a 255
  await clic(p, '[data-fn=brake]');
  ok(/rifiutato \(AB\), ma ora 0x86 vale c8, cioè il valore scritto/.test(await testoDi(p, '#eBrake')) && /\bbad\b/.test(await classeDi(p, '#eBrake')),
     'AB col valore già dentro: «' + await testoDi(p, '#eBrake') + '»');
  ok(!/non salvato/.test(await testoDi(p, '#eBrake')), 'mai «non salvato» dopo un AB');
  await p.evaluate(() => { window.__abDopo = {}; });

  await p.evaluate(() => { window.__muti = { 0x85: true }; });
  await clear(p);
  await p.click('[data-fn=minspeed]');
  await p.waitForTimeout(300);
  ok(/invio/.test(await testoDi(p, '#eMinSpeed')) && await p.locator('[data-fn=id]').isDisabled(),
     'in attesa della risposta: «' + await testoDi(p, '#eMinSpeed') + '», e gli altri pulsanti spenti');
  await p.waitForTimeout(2300);
  ok((await sent(p)).length === 1, 'silenzio: niente rilettura');
  ok(/nessuna risposta in 2 s/.test(await testoDi(p, '#eMinSpeed')) && /\bbad\b/.test(await classeDi(p, '#eMinSpeed')),
     'silenzio dopo il tempo limite: «' + await testoDi(p, '#eMinSpeed') + '»');
  ok(await p.locator('[data-fn=id]').isEnabled(), 'e i pulsanti si riaccendono');

  await p.evaluate(() => { window.__muti = {}; window.__rifiuta = {}; window.__storto = { 0x8f: [7] }; });
  await p.fill('#cId', '5');
  await clic(p, '[data-fn=id]');
  ok(/riletto 07 invece di 05/.test(await testoDi(p, '#eId')) && /\bbad\b/.test(await classeDi(p, '#eId')),
     'valore riletto diverso: «' + await testoDi(p, '#eId') + '»');
  ok((await p.inputValue('#cId')) === '7', 'e il campo mostra quello che c\'è davvero: ' + await p.inputValue('#cId'));

  await p.evaluate(() => { window.__storto = {}; window.__mutiR = { 0x91: true }; });
  await p.selectOption('#cMode', '3');
  await clic(p, '[data-fn=mode]', 1700);
  ok(/rilettura non ha risposto/.test(await testoDi(p, '#eMode')) && /\bwarn\b/.test(await classeDi(p, '#eMode')),
     'DO ma rilettura muta: «' + await testoDi(p, '#eMode') + '»');
  await p.evaluate(() => { window.__mutiR = {}; });

  await clic(p, '[data-fn=motor]');
  s = await sent(p);
  ok(s.length === 1 && s[0] === '09 02 9a 00 91', 'test motore: solo il comando, mai una lettura di 0x9a → ' + s.join(' | '));
  ok(/Test motore: ✓ eseguito/.test(await testoDi(p, '#eTest')) && !/riavvio/.test(await testoDi(p, '#eTest')),
     'test motore: «' + await testoDi(p, '#eTest') + '»');
  ok(!(await p.evaluate(() => window.__frozen)), 'l\'auto finta non si è bloccata');

  // cambio lingua: i riscontri si ridisegnano
  await p.selectOption('#__langsel', 'en');
  await p.waitForTimeout(150);
  ok(/written and read back the same/.test(await testoDi(p, '#eSpeed')) && /next restart/.test(await testoDi(p, '#eSpeed')),
     'riscontro tradotto: «' + await testoDi(p, '#eSpeed') + '»');
  /* 0.10.1 del sito: anche i valori della tabella dei registri (prima la data
     di attivazione a parole restava italiana fino alla lettura dopo) */
  ok((await p.locator('#v129').textContent()).includes('activated on 01/02/2024 10:30'),
     'la tabella dei registri tradotta: ' + await p.locator('#v129').textContent());
  await p.selectOption('#__langsel', 'it');
  ok((await p.locator('#v129').textContent()).includes('attivato il 01/02/2024 10:30'), 'e di nuovo in italiano');

  /* Un frame che non parte non è un silenzio: lo si dice subito. */
  await p.evaluate(() => { window.__rotto = true; });
  await clic(p, '[data-fn=limits]', 300);
  ok(/non inviato: il dispositivo non è collegato/.test(await testoDi(p, '#eLimits')) && !/2 s/.test(await testoDi(p, '#eLimits')),
     'frame che non parte: «' + await testoDi(p, '#eLimits') + '»');
  await p.evaluate(() => { window.__rotto = false; });

  console.log('\n== AUTO: CONSOLE GREZZA ==');
  await p.locator('details summary').first().click();
  await leggi(p, '9a');
  ok((await sent(p)).length === 0, 'lettura di 0x9a: nessun frame');
  ok(/0x9a/.test(await msg(p)) && (await msg(p)).length > 30, 'e lo dice: ' + (await msg(p)).slice(0, 70) + '…');
  ok(!(await p.evaluate(() => window.__frozen)), 'l\'auto finta non si è bloccata');
  await leggi(p, '9f');
  ok((await sent(p)).length === 0, 'lettura di 0x9f (comando): nessun frame');
  await leggi(p, '88');
  ok((await sent(p)).length === 0, 'lettura di un registro fuori tabella: nessun frame');
  await leggi(p, '00');
  ok((await sent(p))[0] === '09 12 00 00 02', 'lettura grezza della versione, 5 byte: ' + (await sent(p))[0]);

  await scrivi(p, '80', '00', 300);
  ok((await sent(p)).length === 0, 'scrittura di 0x80 (DFU): nessun frame');
  ok(/0x80/.test(await msg(p)), 'e lo dice: ' + (await msg(p)).slice(0, 70) + '…');
  await scrivi(p, '8e', '01', 300);
  ok((await sent(p)).length === 0, 'scrittura di 0x8e (sola lettura sull\'auto): nessun frame');
  ok(/0x8e/.test(await msg(p)), 'e lo dice: ' + (await msg(p)).slice(0, 70) + '…');
  await scrivi(p, '81', '01 02 18 0a 1e', 300);
  ok((await sent(p)).length === 0, 'scrittura di 0x81 (attivazione): nessun frame');
  await scrivi(p, '88', '01', 300);
  ok((await sent(p)).length === 0, 'scrittura di un registro fuori tabella: nessun frame');
  await scrivi(p, '84', '1a2b', 300);
  ok((await sent(p)).length === 0, 'lunghezza sbagliata (2 byte su 0x84): nessun frame');
  ok(/1/.test(await msg(p)) && /2/.test(await msg(p)), 'e lo dice: ' + (await msg(p)).slice(0, 70) + '…');
  await scrivi(p, '84', '32');
  ok((await sent(p))[0] === '09 02 84 32 bd', 'esempio della specifica: 09 02 84 32 bd → ' + (await sent(p))[0]);
  ok((await msg(p)) === '', 'scrittura lecita: nessun messaggio di blocco');
  ok(/scritto e riletto uguale/.test(await testoDi(p, '#eRaw')), 'e il riscontro accanto a «Scrivi»: «' + await testoDi(p, '#eRaw') + '»');
  await scrivi(p, '83', 'Nome da qui');
  f = (await sentRaw(p))[0] || [];
  ok(frameNome(f, 0x09) && testoNome(f) === 'Nome da qui   ', 'nome dalla console: testo completato a 14 → «' + testoNome(f) + '»');
  /* 0x94 è la finestra IR dei modi Carrera: valore × circa 1 ms, da 50 a 250. */
  await scrivi(p, '94', '20', 300);
  ok((await sent(p)).length === 0, 'finestra IR 0x94 = 32 (sotto 50): nessun frame');
  ok(/50/.test(await msg(p)) && /250/.test(await msg(p)), 'e lo dice: ' + (await msg(p)).slice(0, 70));
  await scrivi(p, '94', '64');
  ok((await sent(p))[0] === '09 02 94 64 fb', 'finestra IR 0x94 = 100: inviata → ' + (await sent(p))[0]);
  /* E7 E7 nell'abbinamento: si avvisa, non si vieta. */
  await scrivi(p, '90', 'e7 e7');
  ok((await scritture(p)).length === 1 && (await sent(p))[0].startsWith('09 02 90 e7 e7'), 'abbinamento E7 E7 dalla console: inviato → ' + (await sent(p))[0]);
  ok(/E7 E7/.test(await msg(p)) && /4\.12b/.test(await msg(p)), 'ma la console avvisa: ' + (await msg(p)).slice(0, 80));
  await scrivi(p, '9b', '00');
  ok((await sent(p)).length === 1 && /eseguito/.test(await testoDi(p, '#eRaw')), 'test luci dalla console: eseguito, niente rilettura');

  console.log('\n== AUTO: ABBINAMENTO E TEST ==');
  dialogs.length = 0;
  await p.fill('#cMac', '1a2b');
  await clic(p, '[data-fn=mac]');
  s = await sent(p);
  ok((await scritture(p)).length === 1 && s[0].startsWith('09 02 90 1a 2b') && xorOk((await sentRaw(p))[0]) && s[1] === '09 12 90',
     'abbina: una sola scrittura, su 0x90, poi la sua rilettura → ' + s.join(' | '));
  ok(dialogs.some((d) => /0x90/.test(d) && /1A2B/.test(d)), 'la conferma dice registro e valore: ' + (dialogs[0] || '').slice(0, 80));
  ok(/scritto e riletto uguale/.test(await testoDi(p, '#eMac')), 'riscontro: «' + await testoDi(p, '#eMac') + '»');
  dialogs.length = 0;
  await p.fill('#cMac', 'e7e7');
  await clic(p, '[data-fn=mac]');
  s = await sent(p);
  ok((await scritture(p)).length === 1 && s[0].startsWith('09 02 90 e7 e7'), 'abbina E7 E7: parte lo stesso → ' + s.join(' | '));
  ok(dialogs.some((d) => /E7 E7/.test(d) && /4\.12b/.test(d)), 'ma la conferma avvisa che dalla 4.12b non resta: ' + (dialogs[0] || '').slice(-90));
  await clic(p, '[data-fn=rstmac]');
  s = await sent(p);
  ok(s.length === 2 && s[0].startsWith('09 02 9f 00') && s[1] === '09 12 90', 'ripristina: 0x9f, poi rilegge 0x90 → ' + s.join(' | '));
  ok(/ora 0x90 vale 22 11/.test(await testoDi(p, '#eMac')) && (await p.inputValue('#cMac')) === '2211',
     'e mostra il valore di fabbrica: «' + await testoDi(p, '#eMac') + '», campo ' + await p.inputValue('#cMac'));
  ok(/\b20\b/.test(await p.locator('body').innerText()) && await p.locator('[data-i18n-html="idHint"]').isVisible(),
     'c\'è la nota sul chip non attivato (si abbina solo come ID 20)');
  const logAuto = await registro(p);
  ok(!/DO=ok/.test(logAuto), 'nel registro niente più «DO=ok»');
  ok(/\(DO: /.test(logAuto), 'il «DO» è annotato come frame accettato');
  await p.close();

  /* ============================ CONTROLLER ============================ */
  console.log('\n== CONTROLLER: LETTURA AUTOMATICA ==');
  p = await apri('remote-config/');
  s = await sent(p);
  ok(s[0] === '0a 12 00 00 02', 'parte dalla versione, col byte del controller: ' + s[0]);
  ok(s[s.length - 1] === '0a 12 94' && s.every((x) => x.startsWith('0a ')), 'fino a 0x94, tutto col byte 0x0a (niente 0x0b)');
  ok(!s.some((x) => /^0a 12 (9f|80)\b/.test(x)) && (await scritture(p)).length === 0, 'niente 0x9f né 0x80, nessuna scrittura');
  ok((await p.locator('#fFw').innerText()) === '4.20A', 'firmware senza premere niente: ' + await p.locator('#fFw').innerText());
  ok((await p.locator('#fDate').innerText()) === 'attivato il 01/02/2024 10:30', 'attivazione a parole: ' + await p.locator('#fDate').innerText());
  ok(await p.locator('#cardInfo').isVisible() && await p.locator('#cardPa').isHidden(), 'controller: le sue schede, non quella del modulo');
  ok(/letti 15 registri/.test(await testoDi(p, '#rdStato')), 'stato: «' + await testoDi(p, '#rdStato') + '»');
  ok(await p.locator('.note:has-text("funziona solo in parte")').count() === 0, 'niente più nota «funziona solo in parte»');

  console.log('\n== CONTROLLER: LEGGI CONFIGURAZIONE ==');
  const opzioni = await p.$$eval('#cBrake option', (o) => o.map((x) => x.value));
  ok(JSON.stringify(opzioni) === JSON.stringify(['', '0', '1']), 'modo freno: solo 0 e 1, niente 2 (Sweep) → ' + JSON.stringify(opzioni));
  await leggiTutto(p, '0a 12 94');
  s = await sent(p);
  ok(s[0] === '0a 12 00 00 02', 'versione letta con il frame da 5 byte: ' + s[0]);
  ok(!s.some((x) => x.startsWith('0a 12 8a')), 'nessuna lettura di 0x8a (non gestito)');
  ok(!s.some((x) => /^0a 12 (9f|80)\b/.test(x)), 'nessuna lettura di 0x9f né di 0x80');
  ok((await p.locator('#fFw').innerText()) === '4.20A', 'firmware: ' + await p.locator('#fFw').innerText());
  ok((await p.inputValue('#cName')) === 'Roberto', 'nome riletto, via i "." del riempimento: «' + await p.inputValue('#cName') + '»');
  ok((await p.inputValue('#cBrake')) === '', 'modo freno letto = 2: il menu resta vuoto');
  ok(/= 2/.test(await registro(p)), 'e il registro lo dice');

  console.log('\n== CONTROLLER: SCRITTURE E RISCONTRI ==');
  await p.fill('#cId', '1');
  await clic(p, '[data-fn=id]');
  s = await sent(p);
  ok(s[0] === '0a 02 8f 01 86' && s[1] === '0a 12 8f', 'esempio della specifica: 0a 02 8f 01 86, poi la rilettura → ' + s.join(' | '));
  ok(/scritto e riletto uguale/.test(await testoDi(p, '#eId')) && /riavvio/.test(await testoDi(p, '#eId')),
     'riscontro: «' + await testoDi(p, '#eId') + '»');
  await p.fill('#cId', '21');
  await clic(p, '[data-fn=id]', 200);
  ok((await sent(p)).length === 0 && /ID non valido/.test(await testoDi(p, '#eId')), 'ID 21: nessun frame, e lo dice: «' + await testoDi(p, '#eId') + '»');
  await p.fill('#cMac', '1a2');
  await clic(p, '[data-fn=clone]', 200);
  ok((await sent(p)).length === 0 && /4 cifre/.test(await testoDi(p, '#eMac')), 'MAC O2 a metà: «' + await testoDi(p, '#eMac') + '»');
  await p.fill('#cName', 'Roberto Scp3 A');
  await p.selectOption('#cBrake', '1');
  await clic(p, '[data-fn=write]', 1000);
  const fr = await scritture(p);
  ok(fr.length === 2 && frameNome(fr[0], 0x0a) && testoNome(fr[0]) === 'Roberto Scp3 A', 'Scrivi: nome da 14 byte ASCII + XOR → ' + hexs(fr[0] || []));
  ok(hexs(fr[1] || []) === '0a 02 8c 01 85', 'Scrivi: poi il modo freno 1 → ' + hexs(fr[1] || []));
  ok(JSON.stringify((await letture(p)).map(hexs)) === JSON.stringify(['0a 12 83', '0a 12 8c']), 'ognuno riletto dopo il suo «DO»');
  const eW = await testoDi(p, '#eWrite');
  ok(/Nome dispositivo: ✓ scritto e riletto/.test(eW) && /Impostazione freno: ✓ scritto e riletto/.test(eW),
     'un riscontro per campo nella stessa riga: «' + eW + '»');
  ok(/si rileggerà «Roberto Scp3\.A»/.test(eW), 'e dice come si rileggerà il nome dopo il riavvio');
  await p.evaluate(() => window.__riavvia());
  await leggiTutto(p, '0a 12 94');
  ok((await p.inputValue('#cName')) === 'Roberto Scp3.A', 'dopo il riavvio lo spazio in posizione pari è diventato «.»: «' + await p.inputValue('#cName') + '»');

  await p.evaluate(() => { window.__rifiuta = { 0x83: true }; });
  await p.fill('#cName', 'Primo');
  await clic(p, '[data-fn=write]', 800);
  ok((await scritture(p)).length === 1, 'nome rifiutato: il freno non parte');
  ok(/rifiutato/.test(await testoDi(p, '#eWrite')) && /fermo dopo l'errore/.test(await testoDi(p, '#eWrite')),
     'e lo dice: «' + await testoDi(p, '#eWrite') + '»');
  ok(/0x83 vale ancora «Roberto Scp3\.A»/.test(await testoDi(p, '#eWrite')), 'dopo l\'AB rilegge, e il nome lo mostra come testo, non in esadecimale');
  await p.evaluate(() => { window.__rifiuta = {}; });

  dialogs.length = 0;
  await p.fill('#cMac', '1a2b');
  await clic(p, '[data-fn=clone]');
  s = await sent(p);
  ok((await scritture(p)).length === 1 && s[0].startsWith('0a 02 90 1a 2b') && !s.some((x) => x.startsWith('0a 02 9f')),
     'MAC O2: solo 0x90, niente 0x9f dopo → ' + s.join(' | '));
  ok(/scritto e riletto uguale/.test(await testoDi(p, '#eMac')), 'riscontro: «' + await testoDi(p, '#eMac') + '»');
  ok(dialogs.length === 1 && !/commit/i.test(dialogs[0]) && /0x90/.test(dialogs[0]), 'conferma senza «commit»: ' + (dialogs[0] || '').slice(0, 80));
  ok(!/E7:E7/.test(dialogs[0] || ''), 'con un MAC qualunque niente avviso E7:E7');
  dialogs.length = 0;
  await p.fill('#cMac', 'e7e7');
  await clic(p, '[data-fn=clone]');
  ok((await scritture(p)).length === 1 && (await sent(p))[0].startsWith('0a 02 90 e7 e7'), 'MAC O2 E7:E7: parte lo stesso (avviso, non divieto)');
  ok(dialogs.length === 1 && /E7:E7/.test(dialogs[0]) && /4\.12b/.test(dialogs[0]),
     'ma la conferma avvisa che le auto dalla 4.12b non restano abbinate: ' + (dialogs[0] || '').slice(-100));

  console.log('\n== CONTROLLER: CONSOLE GREZZA ==');
  await p.locator('details summary').first().click();
  await scrivi(p, '8c', '02', 300);
  ok((await sent(p)).length === 0, 'modo freno 2 dalla console: nessun frame');
  ok(/Sweep/.test(await msg(p)), 'e lo dice: ' + (await msg(p)).slice(0, 70) + '…');
  await scrivi(p, '8a', '10', 300);
  ok((await sent(p)).length === 0, 'scrittura di 0x8a (non gestito): nessun frame');
  await scrivi(p, '8d', '10', 300);
  ok((await sent(p)).length === 0, 'scrittura di un registro fuori tabella: nessun frame');
  await scrivi(p, '80', '00', 300);
  ok((await sent(p)).length === 0, 'scrittura di 0x80 (DFU): nessun frame');
  await scrivi(p, '00', '04 14 61', 300);
  ok((await sent(p)).length === 0, 'scrittura di 0x00 (sola lettura): nessun frame');
  await scrivi(p, '93', '01 02', 300);
  ok((await sent(p)).length === 0, 'curva con 2 byte invece di 5: nessun frame');
  await scrivi(p, '8b', '40');
  s = await scritture(p);
  ok(s.length === 1 && hexs(s[0]).startsWith('0a 02 8b 40') && xorOk(s[0]), 'valore del freno 0x8b: ' + hexs(s[0] || []));
  ok(/scritto e riletto uguale/.test(await testoDi(p, '#eRaw')), 'riscontro della console: «' + await testoDi(p, '#eRaw') + '»');
  await leggi(p, '8a');
  ok((await sent(p)).length === 0, 'lettura di 0x8a: nessun frame');
  /* La nota giusta per registro: 0x8e torna a O2 al riavvio, 0x88 non ha effetto. */
  await scrivi(p, '8e', '01');
  ok(/torna a O2/.test(await testoDi(p, '#eRaw')) && !/prossimo riavvio/.test(await testoDi(p, '#eRaw')),
     '0x8e dalla console: «' + await testoDi(p, '#eRaw') + '»');
  await scrivi(p, '88', '01');
  ok(/scritto e riletto uguale/.test(await testoDi(p, '#eRaw')) && !/riavvio/.test(await testoDi(p, '#eRaw')),
     '0x88 (senza effetto): niente nota sul riavvio → «' + await testoDi(p, '#eRaw') + '»');

  /* 0x93: il 5° byte (offset di fine corsa) va da 1 a 9, e il controller non lo
     controlla. Fuori intervallo la console non lo manda. */
  await scrivi(p, '93', 'c8 96 64 32 0a', 300);
  ok((await sent(p)).length === 0, 'curva con offset 10: nessun frame');
  ok(/10/.test(await msg(p)) && /\b9\b/.test(await msg(p)), 'e lo dice: ' + (await msg(p)).slice(0, 80));
  await scrivi(p, '93', 'c8 96 64 32 00', 300);
  ok((await sent(p)).length === 0, 'curva con offset 0: nessun frame');
  await scrivi(p, '93', 'c8 96 64 32 05');
  s = await scritture(p);
  ok(s.length === 1 && hexs(s[0]).startsWith('0a 02 93 c8 96 64 32 05') && xorOk(s[0]), 'curva con offset 5: inviata → ' + hexs(s[0] || []));
  /* 0x94: soglia della rampa, solo da 0x0F a 0xFA. */
  for (const v of ['0e', 'fb', '00', 'ff']) {
    await scrivi(p, '94', v, 300);
    ok((await sent(p)).length === 0, `soglia rampa 0x${v}: nessun frame`);
  }
  ok(/0x0F/.test(await msg(p)) && /0xFA/.test(await msg(p)), 'e lo dice: ' + (await msg(p)).slice(0, 80));
  await scrivi(p, '94', '7f');
  ok((await sent(p))[0] === '0a 02 94 7f ' + (0x0a ^ 0x02 ^ 0x94 ^ 0x7f).toString(16).padStart(2, '0'), 'soglia rampa 0x7F: inviata → ' + (await sent(p))[0]);
  ok(/0x0F/.test(await p.locator('#regtab').innerText()) && /0x5A/.test(await p.locator('body').innerText()),
     'tabella e nota spiegano 0x93/0x94 (intervallo e il 0x5A possibile)');
  await scrivi(p, '90', 'e7 e7');
  ok((await scritture(p)).length === 1 && /E7:E7/.test(await msg(p)), 'MAC O2 E7:E7 dalla console: inviato, con l\'avviso → ' + (await msg(p)).slice(0, 70));
  await scrivi(p, '9f', '00');
  ok(/ora 0x90 vale 22 11/.test(await testoDi(p, '#eRaw')), '0x9f dalla console: mostra 0x90 riletto → «' + await testoDi(p, '#eRaw') + '»');

  // cambio lingua: il messaggio della console si ridisegna
  await scrivi(p, '80', '00', 300);
  await p.selectOption('#__langsel', 'en');
  await p.waitForTimeout(150);
  ok(/firmware update/.test(await msg(p)), 'messaggio della console tradotto: ' + (await msg(p)).slice(0, 60) + '…');
  ok(/activated on 01\/02\/2024/.test(await p.locator('#fDate').innerText()), 'data di attivazione tradotta: ' + await p.locator('#fDate').innerText());
  ok(/activated on 01\/02\/2024/.test(await p.locator('#v129').textContent()), 'anche nella tabella dei registri: ' + await p.locator('#v129').textContent());
  await p.selectOption('#__langsel', 'it');
  ok(!/DO=ok/.test(await registro(p)), 'nel registro niente più «DO=ok»');
  await p.close();

  /* ===================== MODULO POWER AMPLIFIER ===================== */
  console.log('\n== MODULO PA (SCP3A-inactive, attivato): LA SCHEDA ==');
  p = await apri('remote-config/', 'SCP3A-inactive');
  s = await sent(p);
  ok(s[0] === '0b 12 00 00 02', 'dal nome SCP3A-…: versione chiesta col byte 0x0b → ' + s[0]);
  ok(s.every((x) => x.startsWith('0b ')), 'tutti i frame col byte del modulo (niente 0x0a)');
  const lettePa = [...new Set((await letture(p)).map((x) => x[2]))].sort((a, b) => a - b).map((x) => x.toString(16));
  ok(JSON.stringify(lettePa) === JSON.stringify(['0', '1', '81', '83']), 'lettura automatica: solo 0x00, 0x01, 0x81, 0x83 → ' + lettePa.join(' '));
  ok((await scritture(p)).length === 0, 'nessuna scrittura durante la lettura');
  ok(await p.locator('#cardPa').isVisible(), 'la scheda del modulo si vede');
  ok(await p.locator('.solo-ctrl').evaluateAll((l) => l.every((e) => e.hidden)), 'le schede del controller sono nascoste');
  ok((await testoDi(p, '#pFw')) === '4.16B', 'versione del modulo: ' + await testoDi(p, '#pFw'));
  ok((await testoDi(p, '#pMac')) === '66:55:44:33:22:11', 'MAC del chip nell\'ordine a schermo: ' + await testoDi(p, '#pMac')); // allow-secret: MAC finto dello stub (11 22 33 44 55 66 rovesciato)
  ok((await testoDi(p, '#pAct')) === 'attivato il 25/12/2026 21:00', 'attivazione: ' + await testoDi(p, '#pAct'));
  ok((await testoDi(p, '#pBle')) === 'SCP3A-inactive', 'nome Bluetooth: ' + await testoDi(p, '#pBle'));
  ok(await p.locator('#paInactName').isVisible() && await p.locator('#paNoAct').isHidden(),
     'attivato col nome di serie: la pagina dice che conta la data, non il nome');
  ok(/mai provata/.test(await p.locator('#cardPa').innerText()), 'la scheda dice di essere nuova e mai provata');
  ok(/hAndLE/.test(await p.locator('#cardPa').innerText()) && /PA CHIP/.test(await p.locator('#cardPa').innerText()),
     'e spiega che ID e abbinamento si cambiano sul controller (hAndLE), e il firmware da dFU → PA CHIP');
  const righe = await p.$$eval('#regtab tbody code', (l) => l.map((x) => x.textContent));
  ok(JSON.stringify(righe) === JSON.stringify(['0x00', '0x01', '0x81', '0x83']), 'tabella della console: i registri del modulo → ' + righe.join(' '));
  ok(/letti 4 registri/.test(await testoDi(p, '#rdStato')), 'stato: «' + await testoDi(p, '#rdStato') + '»');
  ok(await p.locator('[data-i18n-html="curveHint"]').isHidden() && (await p.getAttribute('#rReg', 'placeholder')) === '0x83' &&
     (await p.getAttribute('#wVal', 'placeholder')) === 'nome per 0x83',
     'nella console niente curva né rampa del controller, e i suggerimenti sono registri del modulo');

  console.log('\n== MODULO PA: IL NOME ==');
  await p.fill('#paName', 'PA  rosso 1');
  await clic(p, '[data-fn=paname]');
  f = (await scritture(p))[0] || [];
  ok(frameNome(f, 0x0b), 'nome: 0b 02 83 + 14 byte ASCII + XOR giusto → ' + hexs(f));
  ok(testoNome(f) === 'PA  rosso 1   ', 'spazi conservati, niente punti: «' + testoNome(f) + '»');
  ok((await sent(p))[1] === '0b 12 83', 'poi la rilettura del nome: ' + (await sent(p))[1]);
  ok(/scritto e riletto uguale/.test(await testoDi(p, '#ePaName')) && /riaccensione/.test(await testoDi(p, '#ePaName')),
     'riscontro: «' + await testoDi(p, '#ePaName') + '»');
  ok((await p.inputValue('#paName')) === 'PA  rosso 1', 'campo riletto: «' + await p.inputValue('#paName') + '»');
  ok(await p.locator('#paInactName').isHidden() && (await testoDi(p, '#pBle')) === 'SCP3A-inactive',
     'col nome scritto la nota su «SCP3A-inactive» sparisce (conta 0x83, non il nome che il browser ricorda)');
  await p.fill('#paName', '   ');
  await clic(p, '[data-fn=paname]', 300);
  ok((await sent(p)).length === 0 && /vuoto/.test(await testoDi(p, '#ePaName')), 'nome vuoto: nessun frame, e lo dice');

  console.log('\n== MODULO PA: LA CONSOLE NON MANDA SCRITTURE PERICOLOSE ==');
  await p.locator('details summary').first().click();
  for (const [r, v, perche] of [['81', '01 02 18 0a 1e', /attivazione/], ['80', '00', /dFU/], ['8e', '00', /controller/],
    ['8f', '03', /controller/], ['90', '12 34', /controller/], ['88', '00', /controller/], ['8b', '40', /controller/],
    ['8c', '01', /pagina/], ['9f', '00', /pagina/], ['12', '00', /pagina/]]) {
    await scrivi(p, r, v, 200);
    ok((await sent(p)).length === 0 && perche.test(await msg(p)), `scrittura di 0x${r} al modulo: nessun frame → ` + (await msg(p)).slice(0, 70));
  }
  for (const r of ['8f', '90', '12']) {
    await leggi(p, r, 200);
    ok((await sent(p)).length === 0, `lettura di 0x${r} al modulo: nessun frame`);
  }
  await leggi(p, '83');
  ok((await sent(p))[0] === '0b 12 83', 'il nome si rilegge: ' + (await sent(p))[0]);
  await scrivi(p, '83', 'Da console');
  f = (await scritture(p))[0] || [];
  ok(frameNome(f, 0x0b) && testoNome(f) === 'Da console    ', 'il nome dalla console sì: «' + testoNome(f) + '»');
  const tutte = await p.evaluate(() => window.__paginaRiscritta);
  ok(tutte === 0, 'il modulo finto non ha mai dovuto riscrivere la pagina per un registro sconosciuto');
  await p.close();

  console.log('\n== MODULO PA: RICONOSCIUTO DAL BYTE, NON ATTIVATO ==');
  p = await apri('remote-config/', 'Modulo X', { __tipo: 0x0b, __paAttivo: false });
  s = await sent(p);
  ok(s[0] === '0a 12 00 00 02' && s[1] === '0b 12 00 00 02', 'il nome non lo dice: prima 0x0a, poi 0x0b → ' + s.slice(0, 2).join(' | '));
  ok(/0x0B/.test(await registro(p)), 'il registro dice che risponde col byte 0x0B');
  ok(await p.locator('#cardPa').isVisible() && await p.locator('#cardInfo').isHidden(), 'e la pagina passa alla scheda del modulo');
  ok(/^non attivato/.test(await testoDi(p, '#pAct')) && await p.locator('#paNoAct').isVisible() && await p.locator('#paInactName').isHidden(),
     'non attivato: «' + await testoDi(p, '#pAct') + '», con la spiegazione (niente radio dal modulo)');
  ok(/non fa la radio/.test(await p.locator('#paNoAct').innerText()), 'la spiegazione: ' + (await p.locator('#paNoAct').innerText()).slice(0, 80));
  ok((await scritture(p)).length === 0, 'nessuna scrittura (la data di attivazione si legge soltanto)');
  await p.close();

  console.log('\n== CONTROLLER: IL DISPOSITIVO SBAGLIATO (UN\'AUTO) ==');
  p = await apri('remote-config/', null, { __tipo: 0x09 }, false);
  t0 = Date.now();
  finita = await fineLettura(p, 10000);
  dt = Date.now() - t0;
  ok(finita && dt < 4000, 'due versioni mute (0x0a e 0x0b) e la lettura si ferma: ' + dt + ' ms');
  s = await sent(p);
  ok(JSON.stringify(s) === JSON.stringify(['0a 12 00 00 02', '0b 12 00 00 02']), 'solo le due versioni: ' + s.join(' | '));
  ok(/la versione non ha risposto/.test(await testoDi(p, '#rdStato')) && await p.locator('#cardInfo').isVisible() &&
     await p.locator('#cardPa').isHidden(), 'lo dice, e resta sulle schede del controller (dal nome)');
  await p.close();

  console.log('\n== CONTROLLER: VERSIONE IN RITARDO ==');
  /* La versione del controller arriva a 1,5 s, dopo il tempo limite. Senza la
     quiete la prendeva la domanda col byte del modulo, e la pagina mostrava la
     scheda del modulo per un controller. */
  p = await apri('remote-config/', null, { __ritardo: { 0x00: 1500 } }, false);
  ok(await attendiLettura(p, /versione non ha risposto/, 10000), 'la lettura si ferma: «' + await testoDi(p, '#rdStato') + '»');
  ok(await p.locator('#cardPa').isHidden() && await p.locator('#cardInfo').isVisible(), 'niente scheda del modulo per un controller lento');
  ok(!/è il modulo Power Amplifier, non il controller/.test(await registro(p)), 'e il registro non dice che è il modulo');
  ok(/non la aspettava nessuno/.test(await registro(p)), 'la risposta in ritardo è scartata');
  await p.close();

  console.log('\n== RICONNESSIONE: DAL CONTROLLER AL MODULO, A LETTURA IN CORSO ==');
  p = await apri('remote-config/', null, {}, false);
  await p.waitForTimeout(400);
  await p.click('#btnDisc');
  await p.waitForTimeout(30);
  await p.evaluate(() => { window.__cambia({ tipo: 0x0b, nome: 'SCP3A-inactive' }); window.__sent = []; });
  await p.click('#btnConn');
  ok(await attendiLettura(p, /letti 4 registri/), 'la lettura del modulo parte e finisce: «' + await testoDi(p, '#rdStato') + '»');
  s = await sent(p);
  ok(s.length === 4 && s.every((x) => x.startsWith('0b 12 ')), 'sul modulo solo le sue 4 letture, niente coda del controller: ' + s.join(' | '));
  ok(await p.locator('#cardPa').isVisible() && (await testoDi(p, '#pFw')) === '4.16B' && /attivato il 25\/12\/2026/.test(await testoDi(p, '#pAct')),
     'scheda del modulo piena: ' + await testoDi(p, '#pFw') + ', ' + await testoDi(p, '#pAct'));
  ok((await p.inputValue('#cName')) === '' && (await p.inputValue('#cId')) === '', 'e i campi del controller di prima sono vuoti');
  await p.close();

  console.log('\n== CONTROLLER: UNA SECONDA LETTURA A VERSIONE MUTA, POI LA LINGUA ==');
  /* La seconda «Leggi configurazione» con la versione che tace con tutti e due i
     byte rifà la tabella vuota (cambia il dispositivo per provare l'altro byte):
     fino alla 1.9.0 i valori della lettura di prima restavano in memoria, e il
     cambio di lingua li rimetteva nella tabella. */
  p = await apri('remote-config/');
  ok((await p.locator('#v129').textContent()).includes('attivato il'), 'prima lettura: la data di attivazione in tabella: ' + await p.locator('#v129').textContent());
  await p.evaluate(() => { window.__muti = { 0x00: true }; });
  await p.click('#btnReadAll');
  ok(await attendiLettura(p, /versione non ha risposto/, 10000), 'la seconda lettura si ferma: «' + await testoDi(p, '#rdStato') + '»');
  ok((await p.locator('#v129').textContent()) === '' && (await p.locator('#v0').textContent()) !== '',
     'la tabella è vuota, tranne la versione: 0x81 «' + await p.locator('#v129').textContent() + '», 0x00 «' + await p.locator('#v0').textContent() + '»');
  await p.selectOption('#__langsel', 'en');
  await p.waitForTimeout(150);
  ok((await p.locator('#v129').textContent()) === '', 'dopo il cambio di lingua 0x81 resta vuota: «' + await p.locator('#v129').textContent() + '»');
  ok(/no response/i.test(await p.locator('#v0').textContent()), 'e la versione dice «nessuna risposta» in inglese: «' + await p.locator('#v0').textContent() + '»');
  await p.selectOption('#__langsel', 'it');
  await p.close();

  console.log('\n== CONTROLLER CON UN NOME CHE SEMBRA DEL MODULO ==');
  p = await apri('remote-config/', 'SCP3A-strano', { __tipo: 0x0a });
  s = await sent(p);
  ok(s[0] === '0b 12 00 00 02' && s[1] === '0a 12 00 00 02', 'prima 0x0b (dal nome), poi 0x0a → ' + s.slice(0, 2).join(' | '));
  ok(await p.locator('#cardInfo').isVisible() && await p.locator('#cardPa').isHidden(), 'chi risponde a 0x0a è il controller: le sue schede');
  ok((await p.locator('#fFw').innerText()) === '4.20A', 'e i suoi registri: ' + await p.locator('#fFw').innerText());
  await p.close();

  console.log('\n== ERRORI JS ==');
  const veri = errors.filter((e) => !/Failed to load resource/.test(e));
  ok(veri.length === 0, 'nessun errore JS' + (veri.length ? ': ' + veri.join(' / ') : ''));

  await browser.close();
  console.log(fail ? `\n❌ ${fail} controlli falliti` : '\n✅ TUTTO OK');
  process.exit(fail ? 1 : 0);
})();

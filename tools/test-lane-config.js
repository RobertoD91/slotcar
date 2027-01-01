/* Test end-to-end del configuratore dello scambio (web/lane-config/) con un Web
 * Bluetooth finto. Nessun hardware.
 *
 *   cd web && python3 -m http.server 8099 &
 *   node tools/test-lane-config.js
 *
 * Lo stub si comporta come lo scambio: risponde solo ai frame col byte 0x0C,
 * la versione solo al frame da 5 byte, "DO" a ogni scrittura con checksum
 * giusto (anche a un registro che non gestisce, e anche a un valore fuori
 * intervallo: è proprio quello che la pagina deve evitare da sé), "AB" se il
 * checksum è sbagliato. Su richiesta del test rifiuta un registro ("AB") o
 * smette di rispondere, per vedere che «Scrivi» si fermi.
 *
 * I frame di riferimento (0c 02 84 04 8e, 0c 02 87 64 ed, 0c 02 8b 48 cd) sono
 * quelli che manda l'app ufficiale, scritti a mano apposta: confrontare la
 * pagina con se stessa non proverebbe niente. Il MAC è inventato (la repo è
 * pubblica), e il MAC atteso a video si costruisce dai byte.
 */
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:8099';
let fail = 0;
const ok = (c, m) => { console.log((c ? '  ✅ ' : '  ❌ ') + m); if (!c) fail++; };

const MAC = [0x66, 0x55, 0x44, 0x33, 0x22, 0x11];   // inventato, il meno significativo per primo

function stub(mac) {
  const dev = window.__devByte || 0x0c;
  const pad = (s) => [...s.padEnd(14, ' ')].map((c) => c.charCodeAt(0));
  const regs = {
    0x00: [4, 3, 0x62], 0x01: mac, 0x90: mac,
    0x81: window.__nonAttivato ? [0xff, 0xff, 0xff, 0xff, 0xff] : [8, 12, 26, 18, 34],
    0x82: [0xff, 0xff, 0xff, 0xff], 0x83: pad('Scambio prova'),
    0x84: [3], 0x85: [1], 0x86: [1], 0x87: [60], 0x88: [10], 0x89: [1], 0x8a: [0], 0x8b: [75], 0x8f: [0],
  };
  let notify = null;
  window.__sent = [];       // si azzera fra un passo e l'altro
  window.__tutti = [];      // tutti i frame della pagina, per i controlli di fondo
  window.__abOn = null;     // registro a cui rispondere "AB"
  window.__muto = false;    // true = non risponde più
  function risposta(f) {
    if (window.__muto || f[0] !== dev) return null;
    const reg = f[2];
    if (f[1] === 0x12) {                       // lettura
      if (reg === 0x00 && !(f.length === 5 && f[3] === 0x00 && f[4] === 0x02)) return null;
      return regs[reg] || null;
    }
    if (f[1] === 0x02) {                       // scrittura: lo scambio non controlla limiti né registro
      const x = f.slice(0, -1).reduce((a, b) => a ^ b, 0);
      if (x !== f[f.length - 1]) return [0x41, 0x42];
      if (reg === window.__abOn) return [0x41, 0x42];
      regs[reg] = f.slice(3, -1);
      return [0x44, 0x4f];
    }
    return null;
  }
  const rx = {
    async writeValueWithoutResponse(buf) {
      const f = [...new Uint8Array(buf.buffer || buf)];
      window.__sent.push(f);
      window.__tutti.push(f);
      const r = risposta(f);
      if (r && notify) setTimeout(() => notify({ target: { value: new DataView(new Uint8Array(r).buffer) } }), 20);
    },
  };
  const tx = {
    async startNotifications() {},
    addEventListener(t, cb) { if (t === 'characteristicvaluechanged') notify = cb; },
  };
  const service = { async getCharacteristic(u) { return u.startsWith('6e400002') ? rx : tx; } };
  /* «Disconnetti» manda gattserverdisconnected, come il browser; il nome si
     legge a ogni connessione (window.__nome), così il test si ricollega a un
     altro scambio */
  const ascolta = [];
  const device = {
    get name() { return window.__nome || 'LnChg-prova'; }, id: 'stub',
    addEventListener(t, f) { if (t === 'gattserverdisconnected') ascolta.push(f); },
    gatt: {
      connected: true,
      async connect() { device.gatt.connected = true; return { async getPrimaryService() { return service; } }; },
      disconnect() { device.gatt.connected = false; setTimeout(() => ascolta.forEach((f) => f({ target: device })), 0); },
    },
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
  ctx.on('weberror', (e) => errors.push(String(e.error())));

  const hex = (f) => f.map((x) => x.toString(16).padStart(2, '0')).join(' ');
  const sent = (p) => p.evaluate(() => window.__sent.map((a) => a.map((x) => x.toString(16).padStart(2, '0')).join(' ')));
  const sentRaw = (p) => p.evaluate(() => window.__sent);
  const clear = (p) => p.evaluate(() => { window.__sent = []; });
  const xorOk = (f) => f.slice(0, -1).reduce((a, b) => a ^ b, 0) === f[f.length - 1];
  const conXor = (s) => { const b = s.split(' ').map((x) => parseInt(x, 16)); return s + ' ' + b.reduce((a, c) => a ^ c, 0).toString(16).padStart(2, '0'); };
  const msg = (p) => p.locator('#wrMsg').innerText();
  const raw = (p) => p.locator('#rawMsg').innerText();

  async function apri(opz = {}) {
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('dialog', (d) => { errors.push('dialog inatteso: ' + d.message()); d.accept(); });
    /* Il browser dei test è in inglese: i messaggi si controllano in italiano. */
    await page.addInitScript(() => { try { localStorage.setItem('lang', 'it'); } catch (e) {} });
    await page.addInitScript((o) => { Object.assign(window, o); }, opz);
    await page.addInitScript(stub, MAC);
    await page.goto(BASE + '/lane-config/', { waitUntil: 'networkidle' });
    return page;
  }
  /* Aspetta che parta un certo frame (o che ne siano partiti n), poi un margine
     per la risposta. Che ci arrivi è già un controllo. */
  async function aspettaFrame(p, atteso, descr, timeout = 15000) {
    let arrivato = true;
    await p.waitForFunction((u) => window.__sent.some((f) =>
      f.map((x) => x.toString(16).padStart(2, '0')).join(' ') === u), atteso, { timeout })
      .catch(() => { arrivato = false; });
    ok(arrivato, descr + ' (' + atteso + ')' + (arrivato ? '' : ': ultimo frame ' + (await sent(p)).slice(-1)[0]));
    await p.waitForTimeout(400);
  }
  /* Una sequenza di scritture: si preme e si aspetta che la pagina abbia finito
     (il pulsante torna attivo). */
  async function scriviTutto(p) {
    await clear(p);
    await p.click('#btnWriteAll');
    await p.waitForTimeout(100);
    await p.waitForFunction(() => !document.getElementById('btnWriteAll').disabled, null, { timeout: 15000 });
  }
  async function scrivi(p, reg, val) {
    await p.fill('#wReg', reg); await p.fill('#wVal', val);
    await clear(p); await p.click('[data-fn=rawwrite]'); await p.waitForTimeout(250);
  }
  async function leggi(p, reg) {
    await p.fill('#rReg', reg);
    await clear(p); await p.click('[data-fn=rawread]'); await p.waitForTimeout(250);
  }

  /* ============================ INDICE E TESTI ============================ */
  console.log('\n== «FUNZIONA»: INDICE, NIENTE NOTA DELLA BETA, PULSANTE DA FUORI ==');
  {
    const q = await ctx.newPage();
    await q.addInitScript(() => { try { localStorage.setItem('lang', 'it'); } catch (e) {} });
    await q.goto(BASE + '/', { waitUntil: 'networkidle' });
    const b = q.locator('a.card[href="lane-config/"] .badge');
    ok(await b.evaluate((e) => e.classList.contains('ok') && !e.classList.contains('partial')) && (await b.innerText()).trim() === 'funziona',
       'nell\'indice la targhetta è «funziona» (verde, classe ok), non più «beta»: ' + await b.innerText());
    ok(/senza smontarlo/.test(await q.locator('a.card[href="lane-config/"] p').innerText()), 'e la card dice che non va smontato');
    await q.close();
  }
  let p = await apri();
  ok(await p.locator('#betaNote').count() === 0 && !/\bBeta\b/.test(await p.locator('body').innerText()) &&
     !(await p.evaluate(() => 'betaNote' in window.I18N_STRINGS)),
     'in cima alla pagina non c\'è più la nota della beta (né il suo testo nel dizionario)');
  /* Il pulsante: vicino al LED, da fuori, con un oggetto sottile; il LED diventa
     rosso. Nelle cinque lingue, e senza più il «va smontato». */
  const how2 = await p.evaluate(() => window.I18N_STRINGS.how2);
  const attesi = { it: [/da fuori/, /LED/, /rosso/, /spillo/], en: [/from outside/, /LED/, /red/, /pin/], es: [/desde fuera/, /LED/, /rojo/],
    fr: [/de l'extérieur/, /LED/, /rouge/], de: [/von außen/, /LED/, /rot/] };
  const vecchi = /va <b>smontato<\/b>|has to be <b>taken apart<\/b>|hay que <b>desmontar<\/b>|il faut <b>démonter<\/b>|muss die Weiche <b>zerlegt<\/b>/;
  for (const l of Object.keys(attesi)) {
    ok(attesi[l].every((re) => re.test(how2[l])) && !vecchi.test(how2[l]), `come si entra in configurazione (${l}): ` + how2[l].replace(/<[^>]+>/g, '').slice(0, 90) + '…');
  }
  /* La guida rapida rimanda al configuratore: deve dire la stessa cosa del pulsante. */
  {
    const g = await ctx.newPage();
    await g.goto(BASE + '/guida-oxigen/', { waitUntil: 'networkidle' });
    const r2 = await g.evaluate(() => window.I18N_STRINGS.lc_r2_action);
    for (const l of Object.keys(attesi)) {
      ok(attesi[l].every((re) => re.test(r2[l])) && !vecchi.test(r2[l]), `guida rapida, scambio già attivato (${l}): ` + r2[l].replace(/<[^>]+>/g, '').slice(0, 90) + '…');
    }
    await g.close();
  }

  /* ========================= CONNETTI = LEGGI TUTTO ========================= */
  console.log('\n== CONNETTI: LA LETTURA PARTE DA SOLA ==');
  ok(!(await p.locator('#btnReadAll').isEnabled()), 'scollegato: «Leggi tutto» spento');
  ok(!(await p.locator('#btnWriteAll').isEnabled()), 'scollegato: «Scrivi» spento');
  await p.click('#btnConn');
  /* La lettura si vede: «lettura in corso… n/m» accanto al pulsante, poi l'esito. */
  await p.waitForFunction(() => /\d+\/10/.test(document.getElementById('rdProg').textContent), null, { timeout: 5000 });
  ok(/lettura in corso/.test(await p.locator('#rdStato').innerText()) && /\d+\/10/.test(await p.locator('#rdProg').innerText()),
     'mentre legge: ' + await p.locator('#rdStato').innerText() + ' ' + await p.locator('#rdProg').innerText());
  ok(await p.locator('#btnWriteAll').isDisabled(), 'e intanto «Scrivi» è spento');
  await aspettaFrame(p, '0c 12 8b', 'dopo «Connetti» la lettura arriva fino all\'ultima opzione');
  await p.waitForFunction(() => document.getElementById('rdStato').dataset.fase === 'fatta', null, { timeout: 5000 });
  ok(/✓ letti 10 registri/.test(await p.locator('#rdStato').innerText()) && !(await p.locator('#rdProg').innerText()),
     'alla fine l\'esito: ' + await p.locator('#rdStato').innerText());
  let s = await sent(p);
  ok(s[0] === '0c 12 00 00 02', 'versione letta col frame da 5 byte: ' + s[0]);
  ok(s[1] === '0c 12 01 00 06', 'MAC del chip letto come l\'app ufficiale: ' + s[1]);
  ok(s.slice(2).every((f) => f.split(' ').length === 3 && f.startsWith('0c 12 ')), 'le altre letture sono da 3 byte col byte 0x0C');
  ok(JSON.stringify(s.slice(2).map((f) => f.slice(6))) === JSON.stringify(['81', '83', '84', '85', '86', '87', '89', '8b']),
     'registri letti: 81 83 84 85 86 87 89 8b → ' + s.slice(2).map((f) => f.slice(6)).join(' '));
  ok(!s.some((f) => /^0c 12 (80|82|88|8a|8f|90)\b/.test(f)), 'niente letture di 0x80, 0x82, 0x88, 0x8a, 0x8f, 0x90');
  ok((await p.locator('#fFw').innerText()) === '4.03b', 'firmware dal frame a 5 byte: ' + await p.locator('#fFw').innerText());
  const macAtteso = [...MAC].reverse().map((x) => x.toString(16).padStart(2, '0').toUpperCase()).join(':');
  ok((await p.locator('#fMac').innerText()) === macAtteso, 'MAC del chip dal più significativo, come l\'app ufficiale');
  ok((await p.locator('#fAct').innerText()).includes('08/12/2026 18:34'), 'data di attivazione: ' + await p.locator('#fAct').innerText());
  ok(!(await p.locator('#actNote').isVisible()), 'scambio attivato: nessun avviso di attivazione');
  ok(!(await p.locator('#notLc').isVisible()), 'è uno scambio: nessun avviso «non risponde come uno scambio»');
  ok((await p.locator('#fBle').innerText()) === 'LnChg-prova', 'nome Bluetooth mostrato');
  ok((await p.inputValue('#cName')) === 'Scambio prova', 'nome riletto senza il riempimento: «' + await p.inputValue('#cName') + '»');
  const campi = async () => p.evaluate(() => ['cLeft', 'cRight', 'cMode', 'cOpenN', 'cAnti', 'cReenN'].map((i) => document.getElementById(i).value).join(','));
  ok((await campi()) === '3,1,1,300,1,75', 'opzioni nei campi, tempi in ms (0x87 = 60 → 300 ms): ' + await campi());
  ok((await p.inputValue('#cOpen')) === '300' && (await p.inputValue('#cReen')) === '75', 'anche i cursori');
  /* Il MAC si legge dal vivo e non si salva da nessuna parte. */
  const salvato = (await p.evaluate(() => JSON.stringify(Object.assign({}, localStorage, sessionStorage)))).toLowerCase();
  const macHex = hex(MAC).replace(/ /g, ''), macHexRov = hex([...MAC].reverse()).replace(/ /g, '');
  ok(![macHex, macHexRov, macAtteso.toLowerCase()].some((m) => salvato.includes(m)), 'il MAC non finisce nel localStorage né nel sessionStorage');

  /* ============================= SCRIVI ============================= */
  console.log('\n== SCRIVI: NOME SOLO SE CAMBIATO, POI LE SEI OPZIONI ==');
  await scriviTutto(p);
  let r = await sentRaw(p);
  s = r.map(hex);
  ok(s.length === 6, 'nome invariato: 6 frame, solo le opzioni → ' + s.length);
  ok(JSON.stringify(s.map((f) => f.slice(0, 8))) === JSON.stringify(['0c 02 84', '0c 02 85', '0c 02 86', '0c 02 87', '0c 02 89', '0c 02 8b']),
     'nell\'ordine dell\'app: 84 85 86 87 89 8b');
  ok(r.every((f) => f.length === 5 && xorOk(f)), 'ognuno da 5 byte con lo XOR giusto');
  ok(s[3] === conXor('0c 02 87 3c') && s[5] === conXor('0c 02 8b 4b'), 'tempi: 300 ms → 3c, 75 ms → 4b');
  ok(/riavvio|avvio/.test(await msg(p)) && /6/.test(await msg(p)), 'e dice che valgono dal riavvio: ' + await msg(p));

  await p.selectOption('#cLeft', '4');
  await p.fill('#cOpenN', '500');
  await p.fill('#cReenN', '72');
  await scriviTutto(p);
  s = await sent(p);
  ok(s.includes('0c 02 84 04 8e'), 'flipper sinistro «Qualsiasi pulsante»: 0c 02 84 04 8e (come l\'app ufficiale)');
  ok(s.includes('0c 02 87 64 ed'), 'apertura 500 ms: 0c 02 87 64 ed (registro = ms ÷ 5)');
  ok(s.includes('0c 02 8b 48 cd'), 'riabilitazione 72 ms: 0c 02 8b 48 cd');
  ok((await p.inputValue('#cOpen')) === '500', 'il cursore segue il numero scritto a mano');

  await p.fill('#cName', 'Scambio box');
  await scriviTutto(p);
  r = await sentRaw(p);
  ok(r.length === 7 && r[0].length === 18 && hex(r[0]).startsWith('0c 02 83') && xorOk(r[0]),
     'nome cambiato: prima il nome (18 byte, XOR giusto) → ' + hex(r[0] || []));
  ok(String.fromCharCode(...r[0].slice(3, 17)) === 'Scambio box   ', 'nome completato a 14 con spazi: «' + String.fromCharCode(...r[0].slice(3, 17)) + '»');
  await scriviTutto(p);
  ok((await sent(p)).length === 6 && !(await sent(p)).some((f) => f.startsWith('0c 02 83')), 'riscrivendo senza cambiarlo il nome non riparte');

  await clear(p);
  await p.fill('#cName', 'Città è bella!!');
  ok((await p.inputValue('#cName')) === 'Citta e bella!', 'accenti tolti e taglio a 14 nel campo');
  await p.click('[data-fn=name]');
  await p.waitForTimeout(300);
  s = await sent(p);
  ok(s.length === 1 && s[0].startsWith('0c 02 83'), '«Imposta» del nome: solo il nome');
  ok(/LnChg-Citta e bella!/.test(await msg(p)), 'e dice come si chiamerà dal riavvio: ' + await msg(p));

  /* ============================== LIMITI ============================== */
  console.log('\n== LIMITI: NIENTE PARTE SE UN CAMPO NON VA ==');
  const nienteParte = async (descr) => {
    await clear(p); await p.click('#btnWriteAll'); await p.waitForTimeout(250);
    const n = (await sent(p)).length;
    ok(n === 0, descr + ': nessun frame → «' + (await msg(p)).slice(0, 70) + '»');
  };
  for (const v of ['333', '55', '505', '0', '62.5']) {
    await p.fill('#cOpenN', v);
    await nienteParte('apertura ' + v + ' ms');
  }
  ok(/60/.test(await msg(p)) && /500/.test(await msg(p)) && /5/.test(await msg(p)), 'il messaggio dice 60–500 a passi di 5');
  await p.fill('#cOpenN', '60');
  for (const v of ['0', '30', '49', '251', '1000']) {
    await p.fill('#cReenN', v);
    await nienteParte('riabilitazione ' + v + ' ms');
  }
  ok(/50/.test(await msg(p)) && /250/.test(await msg(p)), 'il messaggio dice 50–250');
  await p.fill('#cReenN', '');
  await nienteParte('riabilitazione vuota');
  await p.fill('#cReenN', '50');
  await p.selectOption('#cMode', '');
  await nienteParte('modo di apertura non scelto');
  await p.selectOption('#cMode', '0');
  await scriviTutto(p);
  s = await sent(p);
  ok(s.includes(conXor('0c 02 87 0c')) && s.includes(conXor('0c 02 8b 32')) && s.includes(conXor('0c 02 86 00')),
     'ai bordi (60 ms → 0c, 50 ms → 32) e Fisso → partono');

  /* ================== SI FERMA AL PRIMO "AB" O SILENZIO ================== */
  console.log('\n== SCRIVI SI FERMA AL PRIMO RIFIUTO O SILENZIO ==');
  await p.evaluate(() => { window.__abOn = 0x86; });
  await scriviTutto(p);
  s = await sent(p);
  ok(JSON.stringify(s.map((f) => f.slice(6, 8))) === JSON.stringify(['84', '85', '86']), '«AB» a 0x86: dopo non parte niente → ' + s.map((f) => f.slice(6, 8)).join(' '));
  ok(/0x86/.test(await msg(p)) && /AB/.test(await msg(p)), 'e lo dice: ' + await msg(p));
  await p.evaluate(() => { window.__abOn = null; window.__muto = true; });
  await scriviTutto(p);
  s = await sent(p);
  ok(s.length === 1, 'silenzio: dopo il primo frame senza risposta non parte niente → ' + s.length);
  ok(/0x84/.test(await msg(p)) && /3 minuti/.test(await msg(p)), 'e lo dice: ' + await msg(p));
  await p.evaluate(() => { window.__muto = false; });

  /* ======================== VALORI DI FABBRICA ======================== */
  console.log('\n== VALORI DI FABBRICA ==');
  await clear(p);
  await p.click('[data-fn=factory]');
  await p.waitForTimeout(150);
  ok((await campi()) === '3,1,1,300,1,75', 'i campi tornano a 3, 1, Dinamico, 300, attiva, 75 → ' + await campi());
  ok((await sent(p)).length === 0, 'e non parte niente');

  /* =========================== CONSOLE GREZZA =========================== */
  console.log('\n== CONSOLE: SOLO I REGISTRI DELLA TABELLA ==');
  await p.locator('details summary').first().click();
  for (const reg of ['80', '82', '88', '8a', '8f', '90', 'ff', 'aa']) {
    await leggi(p, reg);
    ok((await sent(p)).length === 0, `lettura di 0x${reg}: nessun frame → ${(await raw(p)).slice(0, 60)}`);
  }
  for (const [reg, val] of [['80', '00'], ['81', '01 02 18 0a 1e'], ['82', 'ff ff ff ff'], ['88', '0a'], ['8a', '01'], ['8f', '00'],
    ['90', '11 22 33 44 55 66'], ['00', '04 03 62'], ['01', '11 22 33 44 55 66'], ['ff', '00 00'], ['aa', '00']]) {
    await scrivi(p, reg, val);
    ok((await sent(p)).length === 0, `scrittura di 0x${reg}: nessun frame → ${(await raw(p)).slice(0, 60)}`);
  }
  await scrivi(p, '80', '00');
  ok(/0x80/.test(await raw(p)) && /firmware/.test(await raw(p)), 'per 0x80 dice che è l\'aggiornamento firmware');
  await scrivi(p, '81', '01 02 18 0a 1e');
  ok(/Slot\.it/.test(await raw(p)), 'per 0x81 rimanda all\'app ufficiale: ' + (await raw(p)).slice(0, 70));
  for (const [val, descr] of [['06', 'flipper 6'], ['0102', 'due byte']]) {
    await scrivi(p, '84', val);
    ok((await sent(p)).length === 0, `0x84 = ${val} (${descr}): nessun frame → ${(await raw(p)).slice(0, 60)}`);
  }
  for (const val of ['0b', '0a', '65', 'fa']) {
    await scrivi(p, '87', val);
    ok((await sent(p)).length === 0, `0x87 = ${val} (fuori da 60–500 ms): nessun frame`);
  }
  for (const val of ['00', '31', 'fb']) {
    await scrivi(p, '8b', val);
    ok((await sent(p)).length === 0, `0x8b = ${val} (fuori da 50–250 ms): nessun frame`);
  }
  ok(/75/.test(await raw(p)), 'e ricorda che sotto 50 torna a 75 ms: ' + (await raw(p)).slice(0, 80));
  await scrivi(p, '86', '02');
  ok((await sent(p)).length === 0, '0x86 = 2: nessun frame');
  await scrivi(p, '84', '04');
  ok((await sent(p))[0] === '0c 02 84 04 8e', 'console, flipper sinistro 4: 0c 02 84 04 8e → ' + (await sent(p))[0]);
  ok((await p.inputValue('#cLeft')) === '4', 'e il campo segue');
  await scrivi(p, '8b', '32');
  ok((await sent(p))[0] === conXor('0c 02 8b 32'), 'console, riabilitazione 50 ms: inviata');
  await leggi(p, '00');
  ok((await sent(p))[0] === '0c 12 00 00 02', 'console, versione col frame da 5 byte');
  await scrivi(p, '83', 'Da console');
  r = await sentRaw(p);
  ok(r.length === 1 && r[0].length === 18 && xorOk(r[0]) && String.fromCharCode(...r[0].slice(3, 17)) === 'Da console    ', 'console, nome in chiaro completato a 14');
  ok(await p.locator('#regtab tr:has(code:text-is("0x80"))').count() === 0, 'in tabella 0x80 non compare');

  /* Lingua: i messaggi si ridisegnano. Anche le celle della tabella dei
     registri (sito 2.48.0): un registro che tace dice «nessuna risposta», e al
     cambio di lingua prima restava in italiano. */
  await p.evaluate(() => { window.__muto = true; });
  await p.locator('#v129').locator('xpath=..').locator('button').click();
  await p.waitForTimeout(2600);
  await p.evaluate(() => { window.__muto = false; });
  const muta = await p.locator('#v129').textContent();
  await scrivi(p, '80', '00');
  await p.selectOption('#__langsel', 'en');
  await p.waitForTimeout(150);
  ok(/firmware update/.test(await raw(p)), 'messaggio della console tradotto: ' + (await raw(p)).slice(0, 60));
  ok((await p.locator('#st').innerText()) === 'connected', 'stato tradotto');
  ok((await p.locator('#fAct').innerText()).startsWith('activated on'), 'attivazione tradotta: ' + await p.locator('#fAct').innerText());
  const mutaEn = await p.locator('#v129').textContent();
  ok(/nessuna/.test(muta) && mutaEn === await p.evaluate(() => I18N.t('noResp')) && !/nessuna/.test(mutaEn),
     'la cella di un registro muto tradotta: «' + muta + '» → «' + mutaEn + '»');
  await p.selectOption('#__langsel', 'it');

  /* Di fondo: in tutta la sessione solo frame 0x0C con op 0x12 o 0x02, e mai 0x80. */
  const tutti = (await p.evaluate(() => window.__tutti)).map(hex);
  ok(tutti.every((f) => /^0c (12|02) /.test(f)), 'in tutta la sessione solo frame «0c 12» e «0c 02» (' + tutti.length + ' frame)');
  ok(!tutti.some((f) => /^0c 02 (80|81|82|88|8a|8f|90)\b/.test(f)), 'mai una scrittura di 0x80, 0x81, 0x82, 0x88, 0x8a, 0x8f, 0x90');
  await p.close();

  /* ============================ NON ATTIVATO ============================ */
  console.log('\n== SCAMBIO NON ATTIVATO ==');
  p = await apri({ __nonAttivato: true, __nome: 'LnChg-inactive' });
  await p.click('#btnConn');
  await aspettaFrame(p, '0c 12 8b', 'lettura completa');
  ok((await p.locator('#fAct').innerText()) === 'non attivato', 'attivazione: «non attivato»');
  ok(await p.locator('#actNote').isVisible() && /app ufficiale/.test(await p.locator('#actNote').innerText()), 'e l\'avviso rimanda all\'app ufficiale');
  await p.close();

  /* ============================ NON È UNO SCAMBIO ============================ */
  console.log('\n== NON È UNO SCAMBIO ==');
  p = await apri({ __devByte: 0x09, __nome: 'CarC -prova' });
  await p.click('#btnConn');
  await p.waitForTimeout(1800);
  s = await sent(p);
  ok(s.length === 1 && s[0] === '0c 12 00 00 02', 'solo la richiesta di versione, poi si ferma → ' + s.join(' | '));
  ok(await p.locator('#notLc').isVisible() && /configuratore auto/.test(await p.locator('#notLc').innerText()),
     'avviso: non è uno scambio, con i rimandi agli altri configuratori');
  ok(/versione non ha risposto/.test(await p.locator('#rdStato').innerText()), 'e lo stato della lettura dice dove si è fermata: ' + await p.locator('#rdStato').innerText());
  ok(/LnChg-/.test(await p.locator('#log').textContent()), 'il registro nota che il nome non comincia con LnChg-');
  await p.close();

  /* ====================== RICONNESSIONE A UN ALTRO SCAMBIO ====================== */
  /* Fino alla 1.1.0 la connessione nuova non svuotava niente: con uno scambio che
     non risponde (o non risponde a qualche registro) tabella, nome e opzioni
     restavano quelli di prima, e «Scrivi nome e opzioni» li avrebbe scritti sullo
     scambio nuovo. Come nei configuratori di auto e controller. */
  console.log('\n== RICONNESSIONE: UNO SCAMBIO CHE NON RISPONDE ==');
  p = await apri();
  await p.click('#btnConn');
  await p.waitForFunction(() => document.getElementById('rdStato').dataset.fase === 'fatta', null, { timeout: 8000 });
  ok((await p.locator('#v129').textContent()) !== '' && (await p.locator('#fAct').innerText()).includes('attivato') && (await p.inputValue('#cName')) === 'Scambio prova' && (await p.inputValue('#cLeft')) === '3',
     'prima connessione: tabella, nome e opzioni pieni');
  await p.click('#btnDisc');
  await p.waitForTimeout(100);
  await p.evaluate(() => { window.__muto = true; window.__nome = 'LnChg-altro'; });
  await p.click('#btnConn');
  await p.waitForFunction(() => { const e = document.getElementById('rdStato'); return e.dataset.fase === 'fatta' && /versione non ha risposto/.test(e.textContent); }, null, { timeout: 8000 })
    .catch(() => {});
  ok(/versione non ha risposto/.test(await p.locator('#rdStato').innerText()), 'la seconda lettura si ferma alla versione: ' + await p.locator('#rdStato').innerText());
  const resti = await p.evaluate(() => ({
    v129: document.getElementById('v129').textContent, v132: document.getElementById('v132').textContent,
    nome: document.getElementById('cName').value, sx: document.getElementById('cLeft').value,
    apertura: document.getElementById('cOpenN').value, fw: document.getElementById('fFw').textContent, act: document.getElementById('fAct').textContent,
  }));
  ok(!resti.v129 && !resti.v132 && !resti.nome && !resti.sx && !resti.apertura && resti.fw === '—' && resti.act === '—',
     'tabella, nome, opzioni e informazioni dello scambio di prima svuotati: ' + JSON.stringify(resti));
  await p.selectOption('#__langsel', 'en');
  await p.waitForTimeout(150);
  ok(!(await p.locator('#v129').textContent()), 'e il cambio di lingua non rimette i valori di prima');
  await p.selectOption('#__langsel', 'it');
  await clear(p);
  await p.click('#btnWriteAll');
  await p.waitForTimeout(300);
  ok(!(await sent(p)).some((f) => f.startsWith('0c 02')), '«Scrivi nome e opzioni» non scrive le opzioni di prima: ' + (await sent(p)).join(' | '));
  await p.close();

  console.log('\n== RICONNESSIONE A LETTURA IN CORSO ==');
  /* Disconnetti e Connetti mentre la lettura automatica gira: la sequenza vecchia
     si ferma, e quella nuova riparte da capo (prima la vecchia continuava sullo
     scambio nuovo da dove era rimasta, e la nuova, a coda occupata, non partiva) */
  p = await apri();
  await p.click('#btnConn');
  await p.waitForFunction(() => window.__sent.length >= 3, null, { timeout: 5000 });
  await p.click('#btnDisc');
  await p.evaluate(() => { window.__nome = 'LnChg-altro'; });
  await p.waitForTimeout(20);
  await clear(p);
  await p.click('#btnConn');
  await p.waitForFunction(() => { const e = document.getElementById('rdStato'); return e.dataset.fase === 'fatta' && /letti 10 registri/.test(e.textContent); }, null, { timeout: 10000 })
    .catch(() => {});
  s = await sent(p);
  ok(/✓ letti 10 registri/.test(await p.locator('#rdStato').innerText()), 'la lettura nuova finisce: ' + await p.locator('#rdStato').innerText());
  ok(s.length === 10 && s[0] === '0c 12 00 00 02' && new Set(s).size === 10,
     'dopo la riconnessione una lettura sola, dalla versione, ogni registro una volta: ' + s.join(' | '));
  await p.close();

  console.log('\n== RICONNESSIONE A SCRITTURA IN CORSO ==');
  /* «Scrivi nome e opzioni», poi Disconnetti e Connetti a metà: le opzioni dello
     scambio di prima non devono finire su quello nuovo */
  p = await apri();
  await p.click('#btnConn');
  await p.waitForFunction(() => document.getElementById('rdStato').dataset.fase === 'fatta', null, { timeout: 8000 });
  await p.selectOption('#cLeft', '1');
  await clear(p);
  await p.click('#btnWriteAll');
  await p.waitForFunction(() => window.__sent.filter((f) => f[1] === 0x02).length >= 2, null, { timeout: 5000 });
  await p.click('#btnDisc');
  await p.evaluate(() => { window.__nome = 'LnChg-altro'; });
  await p.waitForTimeout(20);
  await clear(p);
  await p.click('#btnConn');
  await p.waitForFunction(() => { const e = document.getElementById('rdStato'); return e.dataset.fase === 'fatta' && /letti 10 registri/.test(e.textContent); }, null, { timeout: 10000 })
    .catch(() => {});
  await p.waitForTimeout(500);
  s = await sent(p);
  ok(!s.some((f) => f.startsWith('0c 02')) && s[0] === '0c 12 00 00 02',
     'dopo la riconnessione nessuna scrittura della sequenza di prima, e la lettura riparte dalla versione: ' + s.join(' | '));
  await p.close();

  /* ========================== SENZA WEB BLUETOOTH ========================== */
  console.log('\n== SENZA WEB BLUETOOTH ==');
  const p2 = await ctx.newPage();
  await p2.goto(BASE + '/lane-config/', { waitUntil: 'networkidle' });
  const haBt = await p2.evaluate(() => !!navigator.bluetooth);
  if (!haBt) {
    ok(await p2.locator('#nobt').isVisible(), 'fascia «non supporta il Web Bluetooth» accesa');
    ok(await p2.locator('#btnConn').isDisabled(), '«Connetti» spento');
  } else console.log('  ℹ️  questo Chromium ha il Web Bluetooth: controllo della fascia saltato');
  await p2.close();

  console.log('\n== ERRORI JS ==');
  const veri = errors.filter((e) => !/Failed to load resource/.test(e));
  ok(veri.length === 0, 'nessun errore JS né finestre di dialogo' + (veri.length ? ': ' + veri.join(' / ') : ''));

  await browser.close();
  console.log(fail ? `\n❌ ${fail} controlli falliti` : '\n✅ TUTTO OK');
  process.exit(fail ? 1 : 0);
})();

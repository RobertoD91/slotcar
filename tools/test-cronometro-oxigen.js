/* Test end-to-end del sistema oXigen dentro il Cronometro web, con un dongle finto.
 *
 *   cd web && python3 -m http.server 8099 &
 *   NODE_PATH=/opt/node22/lib/node_modules node tools/test-cronometro-oxigen.js
 *
 * Il protocollo del dongle è lo stesso di chron02 (web/oxigen/dongle.js, provato
 * da tools/test-chron02.js e da web/oxigen/dongle.test.js). Qui si controlla
 * quello che succede fra il cronometro e il dongle, e che a leggere il diff non
 * si vede:
 *   - l'avvio (DTR, poi 0x06, poi l'aggancio) e lo stato accanto a «Connetti»;
 *   - i comandi del cronometro tradotti negli stati del dongle: STOP per tutto il
 *     semaforo e GARA solo al verde (e il cronometro e la voce partono lì, non al
 *     click), PAUSA, ripresa nello stato di prima, STOP al traguardo, gara libera
 *     con «Azzera»;
 *   - i giri dei controller in classifica, coi tempi del fattore; quelli arrivati
 *     durante il semaforo, in pausa o alla ripresa scartati;
 *   - Disconnetti durante una gara, la riconnessione, il dongle che non risponde,
 *     quello non attivato, quello vecchio, quello staccato a porta aperta.
 * Nessun hardware.
 */
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:8099';
let fail = 0;
const ok = (c, m) => { console.log((c ? '  ✅ ' : '  ❌ ') + m); if (!c) fail++; };
const hex = a => a.map(x => x.toString(16).padStart(2, '0')).join(' ');
const ascii = s => [...new TextEncoder().encode(s)];

/* Dati di un'auto, 13 byte, come li manda il dongle. In coda (byte 10-12) il
   tempo di gara del dongle in centesimi: quello dell'ultimo giro, e dopo uno Stop
   quello del momento dello Stop. Nel byte 7 il controller in Stop e in Pausa
   manda 80h (potenza 0); fuori, 80h + grilletto. */
function rec({ id, laps = 0, cnt = 0, trig = 0x80 | 40, ver = 0x12, b0 = 0x80, b9 = 0, t = 0 }) {
  return [b0 | 0x80, id, (cnt >> 8) & 255, cnt & 255, 0, laps & 255, (laps >> 8) & 255, trig, ver, b9,
          (t >> 16) & 255, (t >> 8) & 255, t & 255];
}
const VERSION = [0x04, 0x0f, 0x00, 0x00, 0x00];   // dongle 4.15
const st = b => b[0] & 0x1f;                       // stato gara: bit 0..4 del byte 0
const STOP = 0x01, RUN = 0x03, PAUSE = 0x04, PACE = 0x05, FREE = 0x0f;

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext();
  const errors = [];
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('__pulito')) { try { localStorage.clear(); } catch (e) {} sessionStorage.setItem('__pulito', '1'); }
    window.__ev = []; window.__sent = []; window.__at = []; window.__aperture = 0;
    let ctrl = null;
    /* Una porta che si può riaprire: a ogni apertura un flusso nuovo, come il
       Web Serial dopo una chiusura. Staccata, `readable` diventa null. */
    const fake = {
      _rs: null,
      async open() { window.__ev.push('open'); window.__aperture++; this._rs = new ReadableStream({ start(c) { ctrl = c; } }); },
      async close() { window.__ev.push('close'); },
      async setSignals(s) { window.__ev.push('signals:' + JSON.stringify(s)); },
      getInfo() { return { usbVendorId: 0x1fee, usbProductId: 0x0002 }; },
      get writable() { return { getWriter: () => ({ async write(b) { window.__ev.push('write'); window.__sent.push([...b]); window.__at.push(Date.now()); }, releaseLock() {} }) }; },
      get readable() { return this._rs; },
    };
    window.__push = arr => ctrl && ctrl.enqueue(new Uint8Array(arr));
    window.__stacca = () => { const c = ctrl; fake._rs = null; ctrl = null; c.close(); };
    Object.defineProperty(navigator, 'serial', {
      configurable: true,
      value: { async requestPort() { return fake; }, addEventListener() {} }
    });
    /* Finta sintesi vocale: registra quello che l'app AVREBBE detto, per sapere
       QUANDO dice «Via!». */
    window.__detto = [];
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: { pending: false, speaking: false, getVoices: () => [], cancel() {}, speak(u) { window.__detto.push(String(u.text)); } }
    });
    window.SpeechSynthesisUtterance = function (t) { this.text = t; };
  });
  await page.goto(BASE + '/cronometro/', { waitUntil: 'networkidle' });
  await page.selectOption('#lang', 'it');
  await page.locator('#tts').check();          // la voce va accesa: speak() esce subito se è spenta
  await page.waitForTimeout(100);

  const sent = () => page.evaluate(() => window.__sent);
  const count = async () => (await sent()).length;
  const since = async i => (await sent()).slice(i);
  const push = arr => page.evaluate(a => window.__push(a), arr);
  /* Il dongle manda ogni messaggio intero, ma il browser può consegnarlo in due
     letture: qui le due letture, separate da un attimo. */
  const spezza = async (arr, k) => { await push(arr.slice(0, k)); await wait(30); await push(arr.slice(k)); };
  const wait = ms => page.waitForTimeout(ms);
  const txt = s => page.locator(s).innerText();
  const logTxt = () => page.evaluate(() => document.getElementById('log').textContent);
  const board = () => page.evaluate(() =>
    [...document.querySelectorAll('#board tr')].map(tr => [...tr.children].map(td => td.innerText.trim())));
  const riga = async id => (await board()).find(r => new RegExp('Auto ' + id + '(?!\\d)').test(r[1])) || [];
  const stato = () => txt('#stateVal');

  console.log('\n== IL SISTEMA, PRIMA DI COLLEGARSI ==');
  const opt = await page.evaluate(() => {
    const o = [...document.querySelectorAll('#sys option')].find(x => x.value === 'oxigen');
    return o ? { t: o.textContent, off: o.disabled } : null;
  });
  ok(opt && !opt.off, 'oXigen nel menu dei sistemi, disponibile con la Web Serial: ' + (opt && opt.t));
  await page.selectOption('#sys', 'oxigen');
  await page.waitForTimeout(100);
  ok((await page.getAttribute('#sysBadge', 'class')).includes('untested') && /mai provato/.test(await txt('#sysBadge')),
     'targhetta gialla «mai provato su hardware»: ' + await txt('#sysBadge'));
  ok(await page.locator('#sysHelp details[open]').count() === 1, 'il riquadro «Perché il dongle veda il controller» è aperto');
  ok(/Perché il dongle veda il controller/.test(await txt('#sysHelp summary')), 'col titolo di chron02: ' + await txt('#sysHelp summary'));
  ok(await page.locator('#sysHelp li').count() === 4, 'le quattro condizioni di chron02');
  ok(/cartuccia analogica/.test(await txt('#sysHelp')) && /da 1 a 20/.test(await txt('#sysHelp')),
     'gli stessi testi: niente cartuccia analogica, ID da 1 a 20');
  ok(/da verificare/.test(await txt('#sysHelp .note')) &&
     (await page.getAttribute('#sysHelp .note a', 'href')) === '../guida-oxigen/#calamite',
     'la nota sulle calamite «da verificare», col rimando alla guida');
  ok(/semaforo/i.test(await txt('#ctrlNote')), 'cosa fanno i pulsanti: ' + (await txt('#ctrlNote')).slice(0, 70) + '…');
  ok(/^Auto 1$/.test((await page.locator('.slotrow .num').first().innerText()).trim()), 'i posti sono auto');
  ok(!(await page.evaluate(() => document.body.classList.contains('has-fuel'))), 'niente colonna benzina');
  ok((await page.inputValue('#opt-oxigen-semaforo')) === '3', 'semaforo predefinito: 3 s');
  await page.selectOption('#opt-oxigen-semaforo', '2');
  await page.locator('#sysOpts details summary').click();
  ok((await page.inputValue('#opt-oxigen-lapK')) === '99.25', 'fattore predefinito 99,25');
  ok((await page.inputValue('#opt-oxigen-fine')) === 'stop', 'a fine gara: Stop, auto ferme');
  await page.setViewportSize({ width: 320, height: 720 });
  await wait(120);
  let m = await page.evaluate(() => ({ doc: document.documentElement.scrollWidth, cli: document.documentElement.clientWidth }));
  ok(m.doc <= m.cli, '320 px col riquadro aperto: la pagina non scorre di lato (' + m.doc + ')');
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.selectOption('#mode', 'gp');
  await page.fill('#laps', '3');
  await page.locator('#laps').dispatchEvent('change');

  console.log('\n== AVVIO: DTR, POI 0x06, POI L\'AGGANCIO ==');
  await page.click('#connect');
  await wait(300);
  const ev = await page.evaluate(() => window.__ev);
  const iSig = ev.findIndex(e => e.startsWith('signals:') && e.includes('"dataTerminalReady":true'));
  ok(iSig >= 0 && iSig < ev.indexOf('write'), 'DTR prima della prima scrittura: ' + ev.slice(0, 4).join(', '));
  let s = await sent();
  ok(s.length === 1 && hex(s[0]) === '06 06 06 06', 'primo messaggio: quattro 0x06 → ' + (s[0] ? hex(s[0]) : '—'));
  ok(/attendo la versione/.test(await txt('#sysState')), 'stato: ' + await txt('#sysState'));
  await push(VERSION);
  await wait(200);
  s = await sent();
  ok(s.length === 2 && hex(s[1]) === '6f ff 00 00 00 00 00 00 00 00 00', 'dopo la versione il frame di aggancio, in gara libera: ' + hex(s[1] || []));
  ok(/dongle v4\.15 · agganciato/.test(await txt('#sysState')), 'stato: ' + await txt('#sysState'));
  ok((await page.getAttribute('#sysState', 'class')).includes('on'), 'in verde');
  ok(/Disconnetti/.test(await txt('#connect')) && await page.locator('#sys').isDisabled(), 'collegato: il pulsante dice Disconnetti');

  console.log('\n== UN CONTROLLER CHE RISPONDE DIVENTA UN POSTO ==');
  await push(rec({ id: 1 })); await push(rec({ id: 2 })); await push(rec({ id: 7 }));
  await wait(250);
  ok(await page.locator('.slotrow .num', { hasText: 'Auto 7' }).count() === 1, 'il controller 7 compare fra i guidatori');
  await push(rec({ id: 22 }));
  await wait(150);
  ok(await page.locator('.slotrow .num', { hasText: 'Auto 22' }).count() === 0 && /da 1 a 20/.test(await logTxt()),
     'un ID oltre il 20 resta nel registro, non in gara');

  console.log('\n== PRIMA DEL VIA I GIRI NON CONTANO ==');
  await push(rec({ id: 1, laps: 1, cnt: 4000 }));
  await wait(200);
  ok((await riga(1))[2] === '0', 'gara libera prima del via: giro passato, non contato → ' + (await riga(1))[2]);
  ok(/In attesa/.test(await stato()), 'stato: ' + await stato());

  console.log('\n== VIA: SEMAFORO CON LE AUTO FERME, GARA AL VERDE ==');
  await page.evaluate(() => { window.__detto = []; });
  m = await count();
  const t0 = await page.evaluate(() => Date.now());
  await page.click('#start');
  await wait(200);
  let nuovi = await since(m);
  ok(nuovi.length > 0 && st(nuovi[0]) === STOP && nuovi[0][1] === 0, 'subito uno STOP: ' + hex(nuovi[0] || []));
  ok(/Pronti/.test(await stato()), 'stato: ' + await stato());
  ok(await page.locator('#raceNote').isVisible() && /Semaforo/.test(await txt('#raceNote')) && /2 s/.test(await txt('#raceNote')),
     'il semaforo conta: ' + await txt('#raceNote'));
  ok((await txt('#clock')) === '0:00.00', 'il cronometro è fermo durante il semaforo');
  ok(!(await page.evaluate(() => window.__detto)).some(x => /Via/.test(x)), 'e la voce non dice ancora «Via!»');
  ok(await page.locator('#start').isDisabled(), '«Via!» spento durante il semaforo');
  await push(rec({ id: 1, laps: 2, cnt: 3000 }));
  await wait(150);
  ok((await riga(1))[2] === '0' && /durante il semaforo/.test(await logTxt()), 'un giro durante il semaforo è scartato');
  await wait(2000);
  nuovi = await since(m);
  const at = (await page.evaluate(() => window.__at)).slice(m);
  const iRun = nuovi.findIndex(b => st(b) === RUN);
  ok(iRun > 0 && nuovi.slice(0, iRun).every(b => st(b) === STOP), 'fino al verde solo STOP (' + iRun + ' frame), poi GARA');
  ok(iRun > 0 && at[iRun] - t0 >= 1900, 'GARA dopo il semaforo: ' + (at[iRun] - t0) + ' ms dal click');
  ok(iRun > 0 && [2, 3, 4, 5, 6].every(i => nuovi[iRun][i] === 0) && nuovi[iRun][1] === 0xff,
     'frame di GARA senza comandi, velocità piena: ' + hex(nuovi[iRun] || []));
  ok(/In gara/.test(await stato()), 'stato: ' + await stato());
  ok(await page.locator('#raceNote').isHidden(), 'la riga del semaforo se ne va al verde');
  const detto = (await page.evaluate(() => window.__detto)).join(' | ');
  ok(/Via!/.test(detto) && /3 giri/.test(detto), 'al verde la voce: "' + detto + '"');
  await wait(300);
  ok((await txt('#clock')) !== '0:00.00', 'e il cronometro parte: ' + await txt('#clock'));

  console.log('\n== GIRI E TEMPI DAI CONTROLLER ==');
  await push(rec({ id: 1, laps: 0 }));                // il dongle ha azzerato al verde
  await push(rec({ id: 2, laps: 0 }));
  await wait(50);
  await push(rec({ id: 1, laps: 1, cnt: 4000 }));
  await push(rec({ id: 2, laps: 1, cnt: 4100 }));
  await wait(250);
  ok((await riga(1))[2] === '1' && (await riga(1))[3] === '0:40.30', 'auto 1: 1 giro, 4000 conteggi / 99,25 = 0:40.30 → ' + (await riga(1)).slice(2, 4).join(' '));
  ok((await riga(2))[2] === '1' && (await riga(2))[3] === '0:41.30', 'auto 2: 1 giro, 0:41.30 → ' + (await riga(2)).slice(2, 4).join(' '));
  ok(/^\d+:\d\d\.\d\d$/.test((await riga(1))[3]), 'due decimali: il controller manda centesimi');
  await push(rec({ id: 2, laps: 1, cnt: 4100, b0: 0x90 }));
  await wait(250);
  ok(/box/.test((await riga(2))[1]), 'auto 2 in pit-lane: targhetta «box» accanto al nome');
  await push(rec({ id: 2, laps: 1, cnt: 4100 }));

  console.log('\n== UN DATO SPEZZATO IN DUE LETTURE NON STACCA IL DONGLE ==');
  /* Gli ultimi due byte da soli («00 05» qui, «05 DC» dopo una gara di 15 s)
     hanno la forma della versione di un dongle NON attivato. Prima la pagina ci
     credeva: «non attivato», e da lì nessun frame partiva più — Pausa e Stop
     compresi, mentre il dongle continuava a mandare GARA. */
  await spezza(rec({ id: 2, laps: 1, cnt: 4100, t: 0x0005 * 256 + 0xdc }), 11);
  await wait(150);
  ok(/dongle v4\.15 · agganciato/.test(await txt('#sysState')), 'dato arrivato in 11 + 2 byte: ' + await txt('#sysState'));
  ok(!/non attivato/.test(await txt('#sysState')) && await page.locator('#sysNote').isHidden(), 'niente «non attivato»');

  console.log('\n== PAUSA E RIPRESA ==');
  m = await count();
  await page.click('#pause');
  await wait(150);
  nuovi = await since(m);
  ok(nuovi.some(b => st(b) === PAUSE), 'Pausa → PAUSA: ' + hex(nuovi[0] || []));
  ok(/In pausa/.test(await stato()), 'stato: ' + await stato());
  await wait(600);
  await push(rec({ id: 1, laps: 2, cnt: 9000 }));
  await wait(200);
  ok((await riga(1))[2] === '1', 'giro arrivato in pausa: scartato');
  ok(!/non sta fermando/.test(await logTxt()), 'a meno di 1,5 s dalla Pausa un controller che manda ancora potenza non è un problema');
  await wait(800);
  await push(rec({ id: 2, laps: 1, cnt: 4100 }));
  await wait(150);
  ok(/controller 2: .*non sta fermando l'auto/.test(await logTxt()),
     'dopo 1,5 s il controller 2 manda ancora potenza: il registro lo dice (lo stato non gli è arrivato)');
  m = await count();
  await page.click('#pause');                          // ora dice «Riprendi»
  await wait(60);
  await push(rec({ id: 1, laps: 3, cnt: 9500 }));      // il dongle li consegna alla ripresa
  await wait(1100);
  nuovi = await since(m);
  ok(nuovi.some(b => st(b) === RUN) && !nuovi.some(b => st(b) === FREE || st(b) === PACE),
     'Riprendi → GARA, direttamente: ' + nuovi.map(b => hex(b.slice(0, 2))).join(' | '));
  ok((await riga(1))[2] === '1', 'il giro fatto in pausa e consegnato alla ripresa: scartato');
  await push(rec({ id: 1, laps: 4, cnt: 4200 }));
  await wait(250);
  ok((await riga(1))[2] === '2' && (await riga(1))[3] === '0:42.31', 'poi si conta di nuovo: 2 giri, 0:42.31 → ' + (await riga(1)).slice(2, 4).join(' '));

  console.log('\n== TRAGUARDO (GP a 3 giri): STOP ==');
  m = await count();
  await page.evaluate(() => { window.__detto = []; });
  await push(rec({ id: 1, laps: 5, cnt: 4000 }));
  await wait(250);
  nuovi = await since(m);
  ok(nuovi.some(b => st(b) === STOP && b[1] === 0), 'al traguardo lo STOP: tutte le auto ferme');
  ok(/Finita/.test(await stato()), 'stato: ' + await stato());
  ok((await board())[0][0] === '🏁' && /Auto 1/.test((await board())[0][1]), 'vince l\'auto 1');
  ok(/Vince/.test((await page.evaluate(() => window.__detto)).join(' ')), 'e la voce lo dice');
  await wait(700);
  await push(rec({ id: 2, laps: 2, cnt: 4000 }));
  await wait(250);
  ok((await riga(2))[2] === '1', 'a gara finita i giri non contano più');
  /* Il caso della prova in pista: dopo lo Stop il dongle mette in coda ai dati di
     ogni auto il tempo di gara allo Stop. Una gara di 15 s = 1500 centesimi =
     00 05 DC, e spezzato il dato restano «05 DC». */
  await spezza(rec({ id: 1, laps: 5, cnt: 4000, trig: 0x80, t: 1500 }), 11);
  await spezza(rec({ id: 2, laps: 2, cnt: 4000, trig: 0x80, t: 1500 }), 11);
  await wait(200);
  ok(/agganciato/.test(await txt('#sysState')) && !/non attivato/.test(await txt('#sysState')),
     'dopo lo Stop, dati spezzati col tempo di gara in coda: resta agganciato → ' + await txt('#sysState'));
  ok(/messaggio non riconosciuto/.test(await logTxt()) === false, 'e i pezzi si ricompongono: nessun «messaggio non riconosciuto»');

  console.log('\n== AZZERA: GARA LIBERA ==');
  m = await count();
  await page.click('#reset');
  await wait(900);
  nuovi = await since(m);
  const iPace = nuovi.findIndex(b => st(b) === PACE && b[1] === 0xff);
  const iFree = nuovi.findIndex(b => st(b) === FREE && b[1] === 0xff);
  ok(iPace >= 0 && iFree > iPace, 'dallo Stop prima la pace car a velocità piena, poi la gara libera: ' + nuovi.map(b => hex(b.slice(0, 2))).join(' | '));
  ok(/In attesa/.test(await stato()), 'stato: ' + await stato());

  console.log('\n== IL FATTORE È UNO SOLO, CON CHRON02 ==');
  await page.fill('#opt-oxigen-lapK', '100');
  await page.locator('#opt-oxigen-lapK').dispatchEvent('change');
  ok(await page.evaluate(() => localStorage.getItem('chron02.lapK')) === '100', 'salvato dove lo legge chron02');
  const c2 = await ctx.newPage();
  await c2.goto(BASE + '/chron02/', { waitUntil: 'networkidle' });
  ok((await c2.inputValue('#lapK')) === '100', 'e chron02 lo trova: ' + await c2.inputValue('#lapK'));
  await c2.close();
  await page.fill('#opt-oxigen-lapK', '30');
  await page.locator('#opt-oxigen-lapK').dispatchEvent('change');
  ok((await page.inputValue('#opt-oxigen-lapK')) === '100', 'un valore fuori da 50..200 non passa: torna 100');

  console.log('\n== PRATICA: SI GIRA IN GARA LIBERA, E LA PAUSA NON AZZERA ==');
  await page.selectOption('#mode', 'pratica');
  await push(rec({ id: 3, laps: 0 }));
  await wait(50);
  await push(rec({ id: 3, laps: 1, cnt: 5000 }));
  await wait(250);
  ok(/In gara/.test(await stato()), 'il primo passaggio fa partire la pratica: ' + await stato());
  ok((await riga(3))[2] === '1' && (await riga(3))[3] === '0:50.00', 'col fattore nuovo: 5000 / 100 = 0:50.00 → ' + (await riga(3)).slice(2, 4).join(' '));
  await spezza(rec({ id: 3, laps: 1, cnt: 5000, t: 0x0312 }), 11);   // in coda «03 12»
  await wait(100);
  m = await count();
  await page.click('#pause');
  await wait(300);
  await page.click('#pause');
  await wait(900);
  nuovi = await since(m);
  ok(nuovi.some(b => st(b) === PAUSE), 'Pausa → PAUSA');
  ok(!nuovi.some(b => st(b) === RUN), 'Riprendi NON manda GARA (azzererebbe il dongle a metà pratica)');
  const dopoPausa = nuovi.slice(nuovi.findIndex(b => st(b) === PAUSE) + 1);
  ok(dopoPausa.findIndex(b => st(b) === PACE) >= 0 && st(dopoPausa[dopoPausa.length - 1]) === FREE,
     'torna in gara libera, passando per la pace car: ' + dopoPausa.map(b => hex(b.slice(0, 2))).join(' | '));
  await wait(300);
  await push(rec({ id: 3, laps: 2, cnt: 5100 }));
  await wait(250);
  ok((await riga(3))[2] === '2', 'e i giri continuano: 2');

  console.log('\n== DISCONNETTI DURANTE UNA GARA ==');
  await page.click('#stop');
  await wait(200);
  await page.click('#start');
  await wait(2400);
  ok(/In gara/.test(await stato()), 'nuova gara partita: ' + await stato());
  m = await count();
  await page.click('#connect');
  await wait(400);
  nuovi = await since(m);
  ok(nuovi.length > 0 && st(nuovi[nuovi.length - 1]) === STOP, 'ultimo frame prima di chiudere = STOP: ' + hex(nuovi[nuovi.length - 1] || []));
  ok((await page.evaluate(() => window.__ev)).includes('close'), 'porta chiusa');
  ok(/Interrotta/.test(await stato()), 'la gara risulta interrotta: ' + await stato());
  ok(/Connetti/.test(await txt('#connect')) && !(await page.locator('#sys').isDisabled()), 'si può ricollegare');
  ok(await page.locator('#sysState').isHidden(), 'stato del collegamento spento');

  console.log('\n== RICONNESSIONE SENZA STACCARE: LA VERSIONE NON ARRIVA ==');
  m = await count();
  await page.click('#connect');
  await wait(1400);
  nuovi = await since(m);
  ok((await page.evaluate(() => window.__aperture)) === 2, 'porta riaperta');
  ok(nuovi.length === 1 && hex(nuovi[0]) === '06 06 06 06', 'la nuova sessione riparte dai quattro 0x06, e basta');
  ok(/nessuna risposta/.test(await txt('#sysState')), 'stato: ' + await txt('#sysState'));
  ok(await page.locator('#sysNote').isVisible() && /stacca e riattacca/.test(await txt('#sysNote')), 'e cosa fare: ' + (await txt('#sysNote')).slice(0, 60) + '…');
  await page.click('#start');
  await wait(200);
  ok((await since(m)).length === 1, '«Via!» senza aggancio non manda niente');
  ok(/non è pronto/.test(await txt('#raceNote')), 'e lo dice: ' + await txt('#raceNote'));
  /* Il dongle non ha risposto alla versione, ma i dati delle auto arrivano lo
     stesso (era rimasto agganciato alla sessione di prima): in pratica il primo
     passaggio fa partire il cronometro. Pausa però non può arrivare alle auto. */
  await push(rec({ id: 4, laps: 7 }));
  await wait(50);
  await push(rec({ id: 4, laps: 8, cnt: 4000 }));
  await wait(250);
  ok(/In gara/.test(await stato()), 'pratica partita coi dati di un dongle non agganciato: ' + await stato());
  await page.click('#pause');
  await wait(200);
  ok((await since(m)).length === 1, 'Pausa senza aggancio: nessun frame (il dongle non è agganciato)');
  ok(/In gara/.test(await stato()), 'e il cronometro NON dice «In pausa», perché le auto non si sono fermate: ' + await stato());
  ok(/non è arrivato alle auto/.test(await txt('#raceNote')), 'lo dice: ' + await txt('#raceNote'));
  await push([0x04, 0x0a, 0x00, 0x00, 0x00]);         // arriva in ritardo, ed è un 4.10
  await wait(250);
  nuovi = await since(m);
  ok(nuovi.length === 2 && hex(nuovi[1]) === '6f ff 00 00 00 00 00 00 00 00 00', 'versione in ritardo: aggancio');
  ok(/dongle v4\.10 · agganciato/.test(await txt('#sysState')), 'stato: ' + await txt('#sysState'));
  ok(/4\.13a/.test(await txt('#sysNote')) && /pit-lane/.test(await txt('#sysNote')), 'avviso del dongle vecchio: ' + (await txt('#sysNote')).slice(0, 70) + '…');

  console.log('\n== DONGLE STACCATO A PORTA APERTA ==');
  await page.evaluate(() => window.__stacca());
  await wait(300);
  ok(/staccato/.test(await txt('#sysState')), 'stato: ' + await txt('#sysState'));
  ok(/Connetti/.test(await txt('#connect')) && !(await page.locator('#sys').isDisabled()), 'si torna a poter scegliere e collegare');

  console.log('\n== DONGLE NON ATTIVATO ==');
  m = await count();
  await page.click('#connect');
  await wait(150);
  await push(ascii('ACTIVENOT'));
  await wait(100);
  await push([0x04, 0x0f]);
  await wait(300);
  ok(/non attivato/.test(await txt('#sysState')), 'stato: ' + await txt('#sysState'));
  ok((await page.getAttribute('#sysNote a', 'href')) === '../o2-bootloader/', 'avviso col link al configuratore dongle');
  ok((await since(m)).length === 1, 'nessun frame di gara verso un dongle non attivato');
  await page.click('#connect');
  await wait(200);
  ok(await page.locator('#sysNote').isVisible(), 'l\'avviso resta dopo Disconnetti (ha il link)');

  console.log('\n== SCHERMO STRETTO, CLASSIFICA PIENA ==');
  await page.setViewportSize({ width: 320, height: 720 });
  await wait(150);
  m = await page.evaluate(() => ({ doc: document.documentElement.scrollWidth, cli: document.documentElement.clientWidth }));
  ok(m.doc <= m.cli, '320 px: la pagina non scorre di lato (' + m.doc + ')');

  console.log('\n== LINGUA ==');
  await page.selectOption('#lang', 'de');
  await wait(150);
  ok(/Handregler/.test(await txt('#sysHelp summary')), 'il riquadro in tedesco: ' + await txt('#sysHelp summary'));
  ok(/Achtung|aktiviert/.test(await page.locator('#sysNote').innerText()), 'anche l\'avviso: ' + (await page.locator('#sysNote').innerText()).slice(0, 50));

  console.log('\n== ERRORI JS ==');
  const veri = errors.filter(e => !/Failed to load resource/.test(e));
  ok(veri.length === 0, 'nessun errore JS' + (veri.length ? ': ' + veri.slice(0, 3).join(' / ') : ''));

  await browser.close();
  console.log(fail ? `\n❌ ${fail} controlli falliti` : '\n✅ TUTTO OK');
  process.exit(fail ? 1 : 0);
})();

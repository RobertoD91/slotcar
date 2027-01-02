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
 *     quello non attivato, quello vecchio, quello staccato a porta aperta;
 *   - (0.8.2) un GP finito, Disconnetti e Connetti: la sessione nuova del dongle
 *     conta da 1, e al primo passaggio classifica finale, orologio, vincitore e
 *     CSV restano; poi «Via!» fa una gara nuova da zero;
 *   - `?sistemi=oxigen`: il menu col solo oXigen, già scelto, che resta dopo la
 *     ricarica e dopo «Aggiorna» e non si salva fra le preferenze;
 *   - la voce con una sintesi vocale finta che fa come Safari su iPhone e iPad
 *     (frasi buttate in silenzio finché non ne parte una dentro un tocco), un
 *     sintetizzatore che si pianta, il rimedio che il registro consiglia (seguito
 *     alla lettera) e un errore a ogni frase (una riga sola nel registro).
 * Nessun hardware.
 */
const { chromium } = require('playwright');
/* Le due viste del cronometro: ogni azione su un controllo apre prima la vista
   (tabellone o sezione delle impostazioni) che lo contiene. Chi LEGGE la pagina
   dice da quale vista: V.tabellone(page), V.impostazioni(page, sezione). */
const V = require('./cronometro-viste');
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
  V.segui(browser);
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
       QUANDO dice «Via!». Risponde come un browser che la voce la dà sempre
       (inizio e fine della frase), e conta a parte le frasi vuote e mute con cui
       l'app la accende su iPhone e iPad: qui ne deve partire una sola. */
    window.__detto = []; window.__mute = 0;
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: {
        pending: false, speaking: false, paused: false, getVoices: () => [], cancel() {}, resume() {},
        speak(u) {
          if (u.volume === 0 && !u.text) window.__mute++; else window.__detto.push(String(u.text));
          setTimeout(() => { if (u.onstart) u.onstart({}); if (u.onend) u.onend({}); }, 0);
        }
      }
    });
    window.SpeechSynthesisUtterance = function (t) { this.text = t; this.volume = 1; };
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
  /* «beta» fino al 01/01/2027; ora verde, come il DS200/DS300 provato su una centralina */
  ok(/\bok\b/.test(await page.getAttribute('#sysBadge', 'class')) && !(await page.getAttribute('#sysBadge', 'class')).includes('partial') &&
     (await txt('#sysBadge')).trim() === 'provato su hardware',
     'targhetta verde «provato su hardware» (classe ok), non più «beta»: ' + await txt('#sysBadge'));
  const wip = await txt('#wip');
  ok(/oXigen col dongle USB, provato su hardware vero/.test(wip) && !/beta/i.test(wip) && /gara a manche con oXigen/.test(wip) && /da provare/.test(wip),
     'la nota in cima dice lo stesso, e che la gara a manche con oXigen resta da provare: ' + wip.slice(0, 110) + '…');
  {
    /* la card dell'indice dice la stessa cosa della nota: vanno cambiate insieme */
    const idx = await page.context().newPage();
    await idx.addInitScript(() => { try { localStorage.setItem('lang', 'it'); } catch (e) {} });
    await idx.goto(BASE + '/', { waitUntil: 'networkidle' });
    const d = await idx.locator('a.hero[href="cronometro/"] p').innerText();
    ok(/oXigen col dongle USB/.test(d) && /provato su hardware vero, funziona/.test(d) && !/\bbeta\b/i.test(d) && /gara a manche resta da provare/.test(d),
       'e la card dell\'indice pure: …' + d.slice(d.indexOf('C\'è anche'), d.indexOf('Ninco arriva')));
    await idx.close();
  }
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
  ok((await page.inputValue('#opt-oxigen-semaforo')) === 'f1', 'semaforo predefinito: F1 (5 luci, via a sorpresa)');
  ok((await page.evaluate(() => [...document.querySelectorAll('#opt-oxigen-semaforo option')].map(o => o.value))).join() === 'f1,2,3,5',
     'le scelte: F1, 2, 3, 5 s (niente «Subito»: le auto vanno fermate prima del via)');
  await page.selectOption('#opt-oxigen-semaforo', '2');
  await page.locator('#sysOpts details summary').click();
  ok((await page.inputValue('#opt-oxigen-lapK')) === '99.25', 'fattore predefinito 99,25');
  ok((await page.inputValue('#opt-oxigen-fine')) === 'stop', 'a fine gara: Stop, auto ferme');
  await page.setViewportSize({ width: 320, height: 720 });
  await wait(120);
  let m = await V.largo(page);
  ok(m.doc <= m.cli, '320 px col riquadro aperto: la pagina non scorre di lato, in nessuna vista (' + m.doc + ', ' + m.dove + ')');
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
  ok(await page.locator('#luci').isVisible() && await page.locator('#luci .lamp').count() === 2 &&
     await page.locator('#luci .lamp.on').count() === 1, 'il semaforo da 2 s: due luci, la prima accesa');
  ok(await page.locator('#raceNote').isHidden(), 'niente più riga che conta alla rovescia');
  ok((await txt('#clock')) === '0:00.00', 'il cronometro è fermo durante il semaforo');
  ok(!(await page.evaluate(() => window.__detto)).some(x => /Via/.test(x)), 'e la voce non dice ancora «Via!»');
  ok(await page.locator('#start').isDisabled(), '«Via!» spento durante il semaforo');
  ok(!(await page.locator('#stop').isDisabled()), '«Stop» acceso: annulla la partenza');
  await push(rec({ id: 1, laps: 2, cnt: 3000 }));
  await wait(150);
  ok((await riga(1))[2] === '0' && /durante il semaforo/.test(await logTxt()), 'un giro durante il semaforo è scartato');
  await wait(850);
  ok(await page.locator('#luci .lamp.on').count() === 2, 'dopo 1 s la seconda luce');
  await wait(1000);
  nuovi = await since(m);
  const at = (await page.evaluate(() => window.__at)).slice(m);
  const iRun = nuovi.findIndex(b => st(b) === RUN);
  ok(iRun > 0 && nuovi.slice(0, iRun).every(b => st(b) === STOP), 'fino al verde solo STOP (' + iRun + ' frame), poi GARA');
  ok(iRun > 0 && at[iRun] - t0 >= 1900, 'GARA dopo il semaforo: ' + (at[iRun] - t0) + ' ms dal click');
  ok(iRun > 0 && [2, 3, 4, 5, 6].every(i => nuovi[iRun][i] === 0) && nuovi[iRun][1] === 0xff,
     'frame di GARA senza comandi, velocità piena: ' + hex(nuovi[iRun] || []));
  ok(/In gara/.test(await stato()), 'stato: ' + await stato());
  ok(await page.evaluate(() => document.getElementById('clockFace').classList.contains('go')) ||
     await page.locator('#luci').isHidden(), 'allo spegnimento la barra diventa il via (o se n\'è già andata)');
  await wait(1100);
  ok(await page.locator('#luci').isHidden(), 'e dopo un secondo se ne va');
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
  /* La tolleranza dopo la Pausa è di 1 s (era 0,6 s, come dopo lo Stop): in pausa
     il controller continua a contare, e un passaggio di poco prima arriva fino a
     0,9 s dopo. Un giro arrivato dopo è stato fatto da fermi. */
  await wait(1100);
  await push(rec({ id: 1, laps: 2, cnt: 9000 }));
  await wait(200);
  ok((await riga(1))[2] === '1', 'giro arrivato in pausa: scartato');
  ok(!/non sta fermando/.test(await logTxt()), 'a meno di 1,5 s dalla Pausa un controller che manda ancora potenza non è un problema');
  await wait(300);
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
  /* Il primo giro dopo «Riprendi» conta, ma non ha tempo: il controller non ferma
     il suo cronometro del giro in pausa, e i conteggi contengono la sosta (deciso
     il 01/01/2027; prima qui compariva 0:42.31). */
  ok((await riga(1))[2] === '2' && (await riga(1))[3] === '—', 'poi si conta di nuovo: 2 giri, e il primo dopo la ripresa è senza tempo → ' + (await riga(1)).slice(2, 4).join(' '));
  ok(/auto 1: giro 2, 4200 conteggi: conta, ma senza tempo/.test(await logTxt()), 'il registro lo dice, coi conteggi ricevuti');

  console.log('\n== TRAGUARDO (GP a 3 giri): STOP ==');
  m = await count();
  await page.evaluate(() => { window.__detto = []; });
  await push(rec({ id: 1, laps: 5, cnt: 4000 }));
  await wait(250);
  nuovi = await since(m);
  ok(nuovi.some(b => st(b) === STOP && b[1] === 0), 'al traguardo lo STOP: tutte le auto ferme');
  ok(/Finita/.test(await stato()), 'stato: ' + await stato());
  ok((await board())[0][0] === '🏁' && /Auto 1/.test((await board())[0][1]), 'vince l\'auto 1');
  /* La voce aspetta la fine della bandiera a scacchi (un suono di gara, ~0,8 s:
     dalla 0.8.0 la frase non ci cade sopra). */
  await page.waitForFunction(() => window.__detto.some(x => /Vince/.test(x)), null, { timeout: 2000 }).catch(() => {});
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

  console.log('\n== GP FINITO, DISCONNETTI E CONNETTI: LA CLASSIFICA FINALE RESTA ==');
  /* La sessione nuova del dongle parte in gara libera e i giri li conta da 1.
     Fino alla 0.8.1 il primo passaggio col numero più basso azzerava la
     classifica finale (magari prima di averla esportata) e faceva ripartire
     l'orologio sotto «Finita». Dalla 0.8.2, quando la gara la comanda l'app, a
     gara chiusa vale solo «il posto c'è»; una gara nuova la apre «Via!». */
  const csv = async () => {
    await page.evaluate(() => {
      window.__csv = null;
      if (window.__csvAgganciato) return;
      window.__csvAgganciato = true;
      const crea = URL.createObjectURL.bind(URL);
      URL.createObjectURL = (b) => { b.text().then((t) => { window.__csv = t; }); return crea(b); };
    });
    await page.click('#csv');
    await page.waitForFunction(() => window.__csv != null, null, { timeout: 2000 }).catch(() => {});
    return page.evaluate(() => window.__csv);
  };
  const finale = JSON.stringify(await board());
  const csvFinale = await csv();
  const orologioFinale = await txt('#clock');
  const giriUno = async () => ((await logTxt()).match(/auto 1: giro 1,/g) || []).length;
  const giriUnoPrima = await giriUno();
  ok(/^1;[^;]*;1;3;/.test((csvFinale || '').split('\n')[1] || ''), 'il CSV della gara finita: l\'auto 1 prima, con 3 giri → ' + JSON.stringify((csvFinale || '').split('\n')[1]));
  await page.click('#connect');                          // Disconnetti
  await wait(400);
  ok(/Finita/.test(await stato()), 'Disconnetti a gara finita: resta «Finita» (non è un\'interruzione) → ' + await stato());
  await page.click('#connect');                          // Connetti
  await wait(300);
  await push(VERSION);
  await wait(250);
  ok(/agganciato/.test(await txt('#sysState')), 'ricollegato: ' + await txt('#sysState'));
  /* il primo dato di ogni controller fa da punto di partenza, poi i giri da 1 */
  await push(rec({ id: 1, laps: 5 })); await push(rec({ id: 2, laps: 2 }));
  await wait(50);
  await push(rec({ id: 1, laps: 6, cnt: 4100 }));      // giro 1 della sessione nuova, l'auto 1 ne aveva 3
  await push(rec({ id: 2, laps: 3, cnt: 4100 }));
  await push(rec({ id: 2, laps: 4, cnt: 4100 }));
  await wait(700);
  ok((await giriUno()) === giriUnoPrima + 1, 'il dongle ha mandato il giro 1 della sessione nuova (registro)');
  ok(JSON.stringify(await board()) === finale, 'la classifica finale resta com\'era');
  ok((await txt('#clock')) === orologioFinale, 'l\'orologio resta fermo sul tempo della gara: ' + await txt('#clock'));
  ok(/Finita/.test(await stato()) && /Auto 1/.test(await txt('#targetVal')), 'stato «Finita» e vince ancora l\'auto 1: ' + await txt('#targetVal'));
  ok((await csv()) === csvFinale, 'e il CSV è lo stesso di prima');

  /* «Via!»: una gara nuova da zero, che conta normalmente i giri del controller */
  await page.click('#start');
  await wait(200);
  ok((await board()).every(r => r[2] === '0'), '«Via!»: la classifica riparte da zero');
  await wait(2200);
  ok(/In gara/.test(await stato()), 'al verde si corre: ' + await stato());
  await push(rec({ id: 1, laps: 0 })); await push(rec({ id: 2, laps: 0 }));   // il dongle azzera al verde
  await wait(50);
  await push(rec({ id: 1, laps: 1, cnt: 4000 }));
  await push(rec({ id: 2, laps: 1, cnt: 4100 }));
  await wait(250);
  ok((await riga(1))[2] === '1' && (await riga(1))[3] === '0:40.30' && (await riga(2))[2] === '1',
     'i giri della gara nuova contano dal primo: ' + (await riga(1)).slice(2, 4).join(' '));
  await push(rec({ id: 1, laps: 2, cnt: 4000 }));
  await push(rec({ id: 1, laps: 3, cnt: 4000 }));
  await wait(250);
  ok(/Finita/.test(await stato()) && (await riga(1))[2] === '3', 'e la gara nuova si chiude al traguardo: ' + await stato());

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

  /* ------------------------------------------------------------------------
   * ANNULLARE LA PARTENZA durante le luci. Si torna in GP; il semaforo è da 2 s.
   * ---------------------------------------------------------------------- */
  await page.selectOption('#mode', 'gp');
  const garaPartita = async () => { await page.click('#start'); await wait(200); };
  /* Si scollega e si ricollega (la porta finta si riapre, e il dongle risponde
     di nuovo alla versione). Fino alla 0.9.0 serviva anche alle opzioni, che
     valevano solo dal collegamento dopo; dalla 0.9.1 valgono subito (lo prova
     «Semaforo e «A fine gara» valgono dalla gara subito dopo», più sotto), e
     qui serve a ripartire da un dongle appena agganciato. */
  const ricollega = async () => {
    await page.click('#connect');                       // Disconnetti
    await wait(300);
    await page.click('#connect');
    await wait(150);
    await push(VERSION);
    await wait(250);
  };
  console.log('\n== STOP DURANTE LE LUCI, CON «A FINE GARA: GARA LIBERA» ==');
  await page.click('#stop');
  await wait(200);
  await page.selectOption('#opt-oxigen-fine', 'free');
  await ricollega();
  ok(/agganciato/.test(await txt('#sysState')), 'ricollegato con «A fine gara: Gara libera»: ' + await txt('#sysState'));
  m = await count();
  await garaPartita();
  await page.click('#stop');
  await wait(3000);
  nuovi = await since(m);
  ok(nuovi.length > 0 && nuovi.every(b => st(b) === STOP),
     'per 3 s solo STOP, nessun GARA né gara libera: le auto restano ferme (' + nuovi.length + ' frame)');
  ok(/Interrotta/.test(await stato()), 'stato: ' + await stato());
  ok(!(await page.locator('#start').isDisabled()), '«Via!» di nuovo acceso');
  ok(/partenza annullata con Stop/.test(await logTxt()), 'il registro: «partenza annullata con Stop»');
  ok(/Partenza annullata/.test(await txt('#raceNote')), 'e la riga: ' + await txt('#raceNote'));
  await page.selectOption('#opt-oxigen-fine', 'stop');   // vale subito, dal prossimo Stop

  console.log('\n== AZZERA DURANTE LE LUCI: GARA LIBERA, IN SILENZIO ==');
  m = await count();
  await garaPartita();
  await page.click('#reset');
  await wait(900);
  nuovi = await since(m);
  ok(st(nuovi[nuovi.length - 1]) === FREE && !nuovi.some(b => st(b) === RUN), 'si va in gara libera, mai in GARA: ' +
     nuovi.map(b => hex(b.slice(0, 2))).join(' | '));
  ok(/In attesa/.test(await stato()) && await page.locator('#luci').isHidden(), 'stato «In attesa», luci sparite');
  await wait(2000);
  ok(!(await since(m)).some(b => st(b) === RUN), 'e il via non arriva più');

  console.log('\n== LA PAGINA IN SECONDO PIANO DURANTE LE LUCI ==');
  m = await count();
  await garaPartita();
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.evaluate(() => { delete document.hidden; });
  await wait(2500);
  nuovi = await since(m);
  ok(nuovi.every(b => st(b) === STOP), 'resta in STOP: nessun GARA partito con la pagina nascosta');
  ok(/Interrotta/.test(await stato()) && /secondo piano/.test(await logTxt()), 'partenza annullata, e il registro dice perché');

  console.log('\n== F1: 5 LUCI E L\'ATTESA A SORPRESA ==');
  await page.selectOption('#opt-oxigen-semaforo', 'f1');
  await page.evaluate(() => { Math.random = () => 0; }); // l'attesa più corta: via a 4,5 s
  await ricollega();
  ok(/agganciato/.test(await txt('#sysState')), 'di nuovo agganciato: ' + await txt('#sysState'));
  m = await count();
  const tF1 = await page.evaluate(() => Date.now());
  await page.click('#start');
  await wait(150);
  ok(await page.locator('#luci .lamp').count() === 5 && await page.locator('#luci .lamp.on').count() === 1, 'F1: cinque luci, la prima accesa');
  await wait(4600);
  nuovi = await since(m);
  const atF1 = (await page.evaluate(() => window.__at)).slice(m);
  const iRunF1 = nuovi.findIndex(b => st(b) === RUN);
  ok(iRunF1 > 0 && atF1[iRunF1] - tF1 >= 4500, 'GARA a ' + (iRunF1 > 0 ? atF1[iRunF1] - tF1 : '—') + ' ms dal click (almeno 4500)');
  ok(iRunF1 > 0 && nuovi.slice(0, iRunF1).every(b => st(b) === STOP), 'e fino a lì solo STOP');
  await page.click('#stop');
  await wait(200);

  console.log('\n== SEMAFORO E «A FINE GARA» VALGONO DALLA GARA SUBITO DOPO, SENZA RICOLLEGARSI (0.9.1) ==');
  /* Il difetto della 0.9.0 (l'utente, 30/12/2026: «è attiva non subito, ma alla
     seconda gara»): il sistema leggeva le opzioni solo quando nasceva, cioè a
     «Connetti». Cambiate a dongle collegato, valevano solo dal collegamento dopo
     (Disconnetti e Connetti, il dongle perso e ripreso, la pagina riaperta).
     Qui si resta collegati: F1 → 3 s, e la gara subito dopo ha tre luci. */
  ok(/agganciato/.test(await txt('#sysState')), 'collegato, col semaforo F1: ' + await txt('#sysState'));
  await page.selectOption('#opt-oxigen-semaforo', '3');
  m = await count();
  const t3 = await page.evaluate(() => Date.now());
  await page.click('#start');
  await wait(150);
  ok(await page.locator('#luci .lamp').count() === 3, 'scelto «3 s» a dongle collegato: la gara subito dopo ha TRE luci (' +
     await page.locator('#luci .lamp').count() + ')');
  await wait(3200);
  nuovi = await since(m);
  let atZ = (await page.evaluate(() => window.__at)).slice(m);
  let iZ = nuovi.findIndex(b => st(b) === RUN);
  ok(iZ > 0 && atZ[iZ] - t3 >= 2900 && atZ[iZ] - t3 < 3400, 'GARA a ' + (iZ > 0 ? atZ[iZ] - t3 : '—') + ' ms dal click (3 s, non i 4,5 s e più della F1)');
  /* «A fine gara» cambiato a gara in corso: vale per lo Stop di questa gara. */
  await page.locator('#sysOpts details').evaluate(d => { d.open = true; });
  await page.selectOption('#opt-oxigen-fine', 'free');
  m = await count();
  await page.click('#stop');
  await wait(900);
  nuovi = await since(m);
  ok(nuovi.length > 0 && st(nuovi[nuovi.length - 1]) === FREE && !nuovi.some(b => st(b) === STOP),
     '«A fine gara: Gara libera» scelto a gara in corso: lo Stop di questa gara manda la gara libera, non STOP: ' +
     nuovi.map(b => hex(b.slice(0, 1))).join(' '));
  await page.selectOption('#opt-oxigen-fine', 'stop');
  /* Cambiato DURANTE le luci: quella partenza resta com'è. */
  await page.selectOption('#opt-oxigen-semaforo', '2');
  m = await count();
  const t2 = await page.evaluate(() => Date.now());
  await page.click('#start');
  await wait(150);
  await page.selectOption('#opt-oxigen-semaforo', '5');
  ok(await page.locator('#luci .lamp').count() === 2, 'cambiato in «5 s» durante le luci da 2 s: le luci restano due');
  await wait(2200);
  nuovi = await since(m);
  atZ = (await page.evaluate(() => window.__at)).slice(m);
  iZ = nuovi.findIndex(b => st(b) === RUN);
  ok(iZ > 0 && atZ[iZ] - t2 >= 1900 && atZ[iZ] - t2 < 2500, 'e la GARA arriva a 2 s: ' + (iZ > 0 ? atZ[iZ] - t2 : '—') + ' ms');
  m = await count();
  await page.click('#stop');
  await wait(300);
  ok((await since(m)).some(b => st(b) === STOP), 'Stop di nuovo con STOP («A fine gara: Stop», rimesso a gara collegata)');
  await page.click('#start');
  await wait(150);
  ok(await page.locator('#luci .lamp').count() === 5, 'la gara dopo ha le CINQUE luci scelte durante quella di prima');
  await page.click('#stop');                     // annulla la partenza
  await wait(200);
  await page.selectOption('#opt-oxigen-semaforo', '2');

  console.log('\n== DONGLE STACCATO DURANTE LE LUCI ==');
  await garaPartita();
  ok(/Pronti/.test(await stato()), 'luci accese: ' + await stato());
  await page.evaluate(() => window.__stacca());
  await wait(300);
  ok(/Interrotta/.test(await stato()), 'la gara risulta interrotta, non bloccata su «Pronti…»: ' + await stato());
  ok(/staccato/.test(await txt('#sysState')) && (await page.getAttribute('#sysState', 'class')).includes('error'),
     'targhetta rossa accanto a «Connetti»: ' + await txt('#sysState'));
  ok(/dongle si è staccato durante il semaforo/.test(await logTxt()), 'il registro dice perché');
  ok(!(await page.locator('#start').isDisabled()), '«Via!» usabile (ricollega e riparte)');
  await page.click('#connect');
  await wait(150);
  await push(VERSION);
  await wait(250);
  ok(/agganciato/.test(await txt('#sysState')), 'ricollegato: ' + await txt('#sysState'));
  await page.selectOption('#mode', 'pratica');           // come prima di questi blocchi

  console.log('\n== DISCONNETTI DURANTE UNA GARA ==');
  if (!(await page.locator('#stop').isDisabled())) await page.click('#stop');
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

  console.log('\n== VIA! DA SCOLLEGATI, E LA PAGINA SI NASCONDE PRIMA DELLA VERSIONE ==');
  /* «Via!» da scollegati aspetta la versione del dongle (fino a 1 s). Se in quel
     secondo la pagina va in secondo piano il semaforo non deve partire: a pagina
     nascosta nessuno lo annullerebbe (`visibilitychange` scatta solo al
     passaggio), e GARA uscirebbe in un istante che nessuno guarda. */
  const nascosteDi = async () => ((await logTxt()).match(/pagina in secondo piano/g) || []).length;
  const nascostePrima = await nascosteDi();
  m = await count();
  await page.click('#start');
  await wait(150);
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await push(VERSION);
  await wait(2800);
  nuovi = await since(m);
  ok(nuovi.length >= 2 && !nuovi.some(b => b.length > 4 && st(b) === RUN),
     'nessun GARA con la pagina nascosta (' + nuovi.length + ' frame, ' + nuovi.map(b => hex(b.slice(0, 1))).join(' ') + ')');
  ok(!/Pronti|In gara/.test(await stato()) && await page.locator('#luci').isHidden(), 'e nessun semaforo: ' + await stato());
  ok((await nascosteDi()) === nascostePrima + 1, 'il registro dice perché');
  ok(/agganciato/.test(await txt('#sysState')), 'il dongle resta agganciato: ' + await txt('#sysState'));
  ok(/Partenza annullata/.test(await txt('#raceNote')), 'e la riga lo dice: ' + await txt('#raceNote'));
  await page.evaluate(() => { delete document.hidden; });
  await page.click('#connect');                         // scollega, come prima di questo blocco
  await wait(400);

  console.log('\n== RICONNESSIONE SENZA STACCARE: LA VERSIONE NON ARRIVA ==');
  m = await count();
  const aperture = await page.evaluate(() => window.__aperture);
  await page.click('#connect');
  await wait(1400);
  nuovi = await since(m);
  ok((await page.evaluate(() => window.__aperture)) === aperture + 1, 'porta riaperta');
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
  m = await V.largo(page);
  ok(m.doc <= m.cli, '320 px: la pagina non scorre di lato, in nessuna vista (' + m.doc + ', ' + m.dove + ')');

  console.log('\n== LINGUA ==');
  await page.selectOption('#lang', 'de');
  await wait(150);
  ok(/Handregler/.test(await txt('#sysHelp summary')), 'il riquadro in tedesco: ' + await txt('#sysHelp summary'));
  ok(/Achtung|aktiviert/.test(await page.locator('#sysNote').innerText()), 'anche l\'avviso: ' + (await page.locator('#sysNote').innerText()).slice(0, 50));

  console.log('\n== VOCE: ALTROVE NON CAMBIA NIENTE ==');
  /* Su un browser che la voce la dà sempre, l'accensione per iPhone e iPad è una
     frase vuota e muta, una volta per pagina, e nient'altro. */
  ok((await page.evaluate(() => window.__mute)) === 1, 'una sola frase muta in tutta la pagina: ' + await page.evaluate(() => window.__mute));
  ok(!/non rispondeva|non è partita/.test(await logTxt()), 'e nel registro niente sulla voce');

  /* ------------------------------------------------------------------------
   * ?sistemi=oxigen — il menu limitato ai sistemi chiesti dall'indirizzo.
   * Contesto nuovo e senza service worker: la fascia «Aggiorna» ricarica
   * subito, e le preferenze partono da quelle scritte qui.
   * ---------------------------------------------------------------------- */
  console.log('\n== ?sistemi=oxigen: SOLO OXIGEN, GIÀ SCELTO ==');
  const ctx2 = await browser.newContext({ serviceWorkers: 'block' });
  const p2 = await ctx2.newPage();
  p2.on('pageerror', e => errors.push(String(e)));
  p2.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await p2.addInitScript(() => {
    if (!sessionStorage.getItem('__pulito')) {
      localStorage.clear();
      localStorage.setItem('lang', 'it');
      localStorage.setItem('cronometro.cfg', JSON.stringify({ sys: 'sim' }));   // l'ultima scelta: la simulazione
      sessionStorage.setItem('__pulito', '1');
    }
    Object.defineProperty(navigator, 'serial', {
      configurable: true, value: { async requestPort() { throw new Error('non serve qui'); }, addEventListener() {} }
    });
  });
  await p2.goto(BASE + '/cronometro/?sistemi=oxigen', { waitUntil: 'networkidle' });
  const menu = () => p2.evaluate(() => ({
    voci: [...document.querySelectorAll('#sys option')].map(o => o.value + (o.disabled ? '(spento)' : '')),
    scelto: document.getElementById('sys').value,
    salvato: (JSON.parse(localStorage.getItem('cronometro.cfg') || '{}')).sys,
    cerca: location.search
  }));
  let mn = await menu();
  ok(mn.voci.join() === 'oxigen' && mn.scelto === 'oxigen', 'nel menu solo oXigen, già scelto: ' + mn.voci.join(', ') + ' → ' + mn.scelto);
  ok(/\bok\b/.test(await p2.getAttribute('#sysBadge', 'class')) && (await p2.locator('#sysBadge').innerText()).trim() === 'provato su hardware',
     'con la sua targhetta «provato su hardware»');
  ok(await p2.locator('#sysHelp details').count() === 1 && /semaforo/i.test(await p2.locator('#ctrlNote').innerText()),
     'il riquadro «Perché il dongle veda il controller» e cosa fanno i pulsanti');
  ok(!(await p2.locator('#connect').isDisabled()), '«Connetti» acceso');
  ok(mn.salvato === 'sim', 'la scelta salvata resta la simulazione: il filtro non è una preferenza (' + mn.salvato + ')');
  ok(/il menu mostra solo oxigen/.test(await p2.evaluate(() => document.getElementById('log').textContent)),
     'il registro dice perché il menu è corto');
  await p2.selectOption('#lang', 'de');
  await p2.waitForTimeout(150);
  mn = await menu();
  ok(mn.voci.join() === 'oxigen' && mn.scelto === 'oxigen', 'cambiando lingua resta solo oXigen: ' + mn.voci.join(', '));
  ok((await p2.locator('#sysBadge').innerText()).trim() === 'auf Hardware erprobt', 'targhetta in tedesco: ' + await p2.locator('#sysBadge').innerText());
  await p2.selectOption('#lang', 'it');
  await p2.reload({ waitUntil: 'networkidle' });
  mn = await menu();
  ok(mn.cerca === '?sistemi=oxigen' && mn.voci.join() === 'oxigen' && mn.scelto === 'oxigen', 'dopo la ricarica: ancora solo oXigen');
  /* La fascia «Aggiorna»: ricarica lo stesso indirizzo, query compresa. */
  await p2.route('**/version.json*', r => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ site: '0.0.0', apps: { cronometro: '0.0.0' } }) }));
  await p2.reload({ waitUntil: 'networkidle' });
  ok(await p2.locator('#upd').isVisible(), 'con una versione nuova pubblicata compare «Aggiorna»');
  await Promise.all([p2.waitForEvent('load'), p2.click('#updBtn')]);
  await p2.waitForLoadState('networkidle');
  mn = await menu();
  ok(mn.cerca === '?sistemi=oxigen' && mn.voci.join() === 'oxigen', 'dopo «Aggiorna» il filtro c\'è ancora: ' + mn.cerca);
  await p2.unroute('**/version.json*');
  await p2.close();

  /* ------------------------------------------------------------------------
   * La voce su iPhone e iPad (ipotesi da confermare sull'iPad). La sintesi
   * finta fa come quella di Safari: finché in quella visita non è partita una
   * frase DENTRO un tocco vero (un click o un tasto, non un .click() da
   * programma), le frasi chieste fuori da un tocco si buttano senza nessun
   * evento. «Via!» parte dal timer del semaforo e i giri dai dati della pista:
   * fuori da un tocco, tutti e due. E la voce torna accesa da sola, dalle
   * preferenze, senza che nessuno la tocchi.
   * ---------------------------------------------------------------------- */
  const paginaVoce = async () => {
    const pv = await ctx2.newPage();
    pv.on('pageerror', e => errors.push(String(e)));
    pv.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await pv.addInitScript(() => {
      localStorage.setItem('lang', 'it');
      localStorage.setItem('cronometro.cfg', JSON.stringify({
        sys: 'oxigen', mode: 'gp', laps: 5, tts: true, slots: [1], opts: { oxigen: { semaforo: 2 } } }));
      let ctrl = null;
      const fake = {
        _rs: null,
        async open() { this._rs = new ReadableStream({ start(c) { ctrl = c; } }); },
        async close() {}, async setSignals() {},
        getInfo() { return { usbVendorId: 0x1fee, usbProductId: 0x0002 }; },
        get writable() { return { getWriter: () => ({ async write() {}, releaseLock() {} }) }; },
        get readable() { return this._rs; },
      };
      window.__push = arr => ctrl && ctrl.enqueue(new Uint8Array(arr));
      Object.defineProperty(navigator, 'serial', { configurable: true, value: { async requestPort() { return fake; }, addEventListener() {} } });
      /* L'orologio si può far saltare in avanti (per il sintetizzatore piantato). */
      const adesso = Date.now.bind(Date);
      window.__salto = 0;
      Date.now = () => adesso() + window.__salto;
      /* Il tocco come lo intende Safari: la parte sincrona di un click o di un tasto VERO. */
      window.__gesto = false;
      ['click', 'keydown'].forEach(k => window.addEventListener(k, e => {
        if (!e.isTrusted) return;
        window.__gesto = true; setTimeout(() => { window.__gesto = false; }, 0);
      }, true));
      window.__detto = []; window.__scartate = []; window.__annullate = 0; window.__blocca = false;
      window.__fallisce = null; window.__fallite = 0;
      const synth = {
        _ristretta: true, _coda: [], _cur: null, paused: false,
        get speaking() { return !!this._cur; },
        get pending() { return this._coda.length > 0; },
        getVoices() { return []; }, onvoiceschanged: null,
        speak(u) {
          if (window.__gesto) this._ristretta = false;
          else if (this._ristretta) { window.__scartate.push(String(u.text)); return; }   // niente eventi, niente coda
          this._coda.push(u); this._avanti();
        },
        _avanti() {
          if (this._cur || !this._coda.length) return;
          const u = this._cur = this._coda.shift();
          /* Ogni frase fallisce, con il codice in __fallisce: come Chromium senza
             nessuna voce installata («synthesis-failed»), o un audio occupato. */
          if (window.__fallisce) {
            window.__fallite++;
            setTimeout(() => {
              if (this._cur !== u) return;
              this._cur = null; if (u.onerror) u.onerror({ error: window.__fallisce }); this._avanti();
            }, 5);
            return;
          }
          window.__detto.push(u.volume === 0 ? '(muta)' : String(u.text));
          if (u.onstart) u.onstart({});
          if (window.__blocca) { window.__blocca = false; return; }    // questa non finisce mai
          setTimeout(() => { if (this._cur !== u) return; this._cur = null; if (u.onend) u.onend({}); this._avanti(); }, 40);
        },
        cancel() { window.__annullate++; this._coda = []; this._cur = null; },
        pause() {}, resume() {},
      };
      Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: synth });
      window.SpeechSynthesisUtterance = function (t) { this.text = t; this.volume = 1; };
    });
    await pv.goto(BASE + '/cronometro/?sistemi=oxigen', { waitUntil: 'networkidle' });
    return pv;
  };
  /* Connetti, versione, un controller, Via!, verde, un giro. `tocca` = click veri. */
  const garaVoce = async (pv, tocca) => {
    const clicca = sel => tocca ? pv.click(sel) : pv.evaluate(s => document.querySelector(s).click(), sel);
    const pp = arr => pv.evaluate(a => window.__push(a), arr);
    ok(await pv.locator('#tts').isChecked() && (await pv.inputValue('#sys')) === 'oxigen', 'voce accesa dalla visita prima, oXigen già scelto');
    await clicca('#connect');
    await pv.waitForTimeout(300);
    await pp(VERSION);
    await pv.waitForTimeout(300);
    await pp(rec({ id: 1 }));
    await pv.waitForTimeout(150);
    await clicca('#start');
    await pv.waitForTimeout(2500);
    await pp(rec({ id: 1, laps: 0 }));
    await pv.waitForTimeout(50);
    await pp(rec({ id: 1, laps: 1, cnt: 4000 }));
    await pv.waitForTimeout(400);
  };
  const leggiVoce = pv => pv.evaluate(() => ({
    detto: window.__detto.slice(), scartate: window.__scartate.slice(), annullate: window.__annullate,
    log: document.getElementById('log').textContent }));

  console.log('\n== VOCE (iPhone/iPad): IL PRIMO TOCCO LA ACCENDE ==');
  const v1 = await paginaVoce();
  await garaVoce(v1, true);
  let vv = await leggiVoce(v1);
  ok(vv.detto.some(x => /^Via!, gara a 5 giri$/.test(x)), 'al verde si sente «Via!»: ' + JSON.stringify(vv.detto));
  ok(vv.detto.some(x => /^Auto 1, giro 1, 40 secondi e 30/.test(x)), 'e il primo giro');
  ok(vv.scartate.length === 0, 'nessuna frase buttata: ' + JSON.stringify(vv.scartate));
  ok(vv.detto.filter(x => x === '(muta)').length === 1 && vv.detto[0] === '(muta)',
     'una frase muta sola, al primo tocco («Connetti»), prima di tutto il resto');
  ok(vv.annullate === 0, 'e nessuna coda svuotata');

  console.log('\n== VOCE: UN SINTETIZZATORE CHE SI PIANTA ==');
  /* Una frase che comincia e non finisce mai (un'interruzione dell'audio a metà):
     da lì `speaking` resta vero e la voce tacerebbe per sempre. */
  await v1.evaluate(() => { window.__blocca = true; });
  await v1.evaluate(a => window.__push(a), rec({ id: 1, laps: 2, cnt: 4100 }));
  await v1.waitForTimeout(300);
  ok(await v1.evaluate(() => speechSynthesis.speaking), 'la frase del giro 2 è piantata: il sintetizzatore resta «occupato»');
  await v1.evaluate(a => window.__push(a), rec({ id: 1, laps: 3, cnt: 4200 }));
  await v1.waitForTimeout(300);
  vv = await leggiVoce(v1);
  ok(!vv.detto.some(x => /giro 3/.test(x)) && vv.annullate === 0, 'subito dopo il giro 3 aspetta in coda: si potrebbe ancora sbloccare da sé');
  await v1.evaluate(() => { window.__salto = 13000; });          // passano 13 s senza un evento
  await v1.evaluate(a => window.__push(a), rec({ id: 1, laps: 4, cnt: 4300 }));
  /* Il giro 4 di 5 comincia l'ultimo giro: prima la campana (0,55 s), poi la voce. */
  await v1.waitForTimeout(1000);
  vv = await leggiVoce(v1);
  ok(vv.annullate === 1, 'dopo 12 s senza segni di vita la coda si svuota: ' + vv.annullate);
  ok(/non rispondeva/.test(vv.log), 'e il registro lo dice');
  ok(vv.detto.some(x => /^Auto 1, giro 4/.test(x)), 'e il giro 4 si sente: ' + JSON.stringify(vv.detto.slice(-2)));
  await v1.close();

  console.log('\n== VOCE: SENZA UN TOCCO VERO NON PARTE, E LO DICE ==');
  const v2 = await paginaVoce();
  await garaVoce(v2, false);
  vv = await leggiVoce(v2);
  ok(!vv.detto.some(x => /Via!/.test(x)) && vv.scartate.some(x => /^Via!, gara a 5 giri$/.test(x)),
     '«Via!» buttato in silenzio, come fa Safari: ' + JSON.stringify(vv.scartate));
  await v2.waitForTimeout(1600);
  vv = await leggiVoce(v2);
  ok(/la frase non è partita/.test(vv.log) && (vv.log.match(/la frase non è partita/g) || []).length === 1,
     'il registro lo dice, una volta: ' + ((vv.log.match(/voce:[^\n]*/) || [''])[0]).slice(0, 80) + '…');
  await v2.click('#pause');                                    // il primo tocco vero
  await v2.waitForTimeout(300);
  vv = await leggiVoce(v2);
  ok(vv.detto.some(x => /^Gara in pausa$/.test(x)), 'al primo tocco vero (Pausa) la voce riparte: ' + JSON.stringify(vv.detto));
  await v2.close();

  console.log('\n== VOCE: IL RIMEDIO CHE IL REGISTRO CONSIGLIA FUNZIONA ==');
  /* Il registro dice cosa fare quando la frase non parte, e il consiglio va
     seguito alla lettera: 🔊 è una casella, e con la voce accesa (è l'unico caso
     in cui compare il messaggio) un tocco solo la SPEGNE. «Tocca 🔊» era quindi
     un consiglio sbagliato; spegnerla e riaccenderla, invece, la accende dentro
     un tocco. */
  const v3 = await paginaVoce();
  await garaVoce(v3, false);
  await v3.waitForTimeout(1600);
  vv = await leggiVoce(v3);
  const consiglio = (vv.log.match(/voce: la frase non è partita[^\n]*/) || [''])[0];
  ok(/spegni e riaccendi 🔊/.test(consiglio) && !/tocca 🔊/.test(consiglio),
     'il consiglio è «spegni e riaccendi 🔊», non «tocca 🔊»: ' + consiglio.slice(-70));
  await v3.click('#tts');
  await v3.waitForTimeout(150);
  ok(!(await v3.locator('#tts').isChecked()), 'un tocco solo su 🔊 spegne la voce (ecco perché non va consigliato)');
  await v3.click('#tts');
  await v3.waitForTimeout(300);
  vv = await leggiVoce(v3);
  ok(await v3.locator('#tts').isChecked() && vv.detto.some(x => /^Annuncio vocale attivo$/.test(x)),
     'spenta e riaccesa, la voce parla: ' + JSON.stringify(vv.detto));
  await v3.evaluate(a => window.__push(a), rec({ id: 1, laps: 2, cnt: 4100 }));
  await v3.waitForTimeout(400);
  vv = await leggiVoce(v3);
  ok(vv.detto.some(x => /^Auto 1, giro 2/.test(x)), 'e da lì anche i giri che arrivano dalla pista: ' + JSON.stringify(vv.detto.slice(-1)));
  await v3.close();

  console.log('\n== VOCE: UN ERRORE A OGNI FRASE, UNA RIGA SOLA NEL REGISTRO ==');
  /* Un browser dove la sintesi non funziona dà lo stesso errore a ogni frase.
     Prima della correzione ogni errore era una riga: con la simulazione veloce
     il registro (400 righe) si riempiva in pochi secondi e spingeva fuori le
     righe da copiare (quelle dei controller, i giri scartati). */
  const v4 = await paginaVoce();
  await v4.evaluate(() => { window.__fallisce = 'synthesis-failed'; });
  await garaVoce(v4, true);
  for (let g = 2; g <= 7; g++) {
    await v4.evaluate(a => window.__push(a), rec({ id: 1, laps: g, cnt: 4000 + g * 10 }));
    await v4.waitForTimeout(120);
  }
  /* Campana dell'ultimo giro e bandiera a scacchi: la voce parla quando finiscono. */
  await v4.waitForTimeout(1200);
  vv = await leggiVoce(v4);
  let fallite = await v4.evaluate(() => window.__fallite);
  const righe = re => (vv.log.match(re) || []).length;
  ok(fallite >= 6, 'le frasi sono fallite davvero, una dopo l\'altra: ' + fallite);
  ok(righe(/voce: errore synthesis-failed/g) === 1, 'ma nel registro l\'errore compare una volta sola: ' + righe(/voce: errore synthesis-failed/g));
  ok(!/la frase non è partita/.test(vv.log), 'e niente «la frase non è partita»: il browser ha risposto, con un errore');
  /* Un codice diverso è un'informazione nuova: si scrive, anche lui una volta.
     La gara a 5 giri è finita, quindi si fa parlare la pagina spegnendo e
     riaccendendo 🔊 («Annuncio vocale attivo»), due volte. */
  await v4.evaluate(() => { window.__fallisce = 'audio-busy'; });
  for (let k = 0; k < 2; k++) {
    await v4.click('#tts'); await v4.waitForTimeout(80);
    await v4.click('#tts'); await v4.waitForTimeout(120);
  }
  await v4.waitForTimeout(200);
  fallite = await v4.evaluate(() => window.__fallite) - fallite;
  vv = await leggiVoce(v4);
  ok(fallite >= 2 && righe(/voce: errore audio-busy/g) === 1 && righe(/voce: errore synthesis-failed/g) === 1,
     'un codice diverso si scrive, una volta (' + fallite + ' frasi fallite): ' + righe(/voce: errore audio-busy/g));
  await v4.close();
  await ctx2.close();

  console.log('\n== ERRORI JS ==');
  const veri = errors.filter(e => !/Failed to load resource/.test(e));
  ok(veri.length === 0, 'nessun errore JS' + (veri.length ? ': ' + veri.slice(0, 3).join(' / ') : ''));

  await browser.close();
  console.log(fail ? `\n❌ ${fail} controlli falliti` : '\n✅ TUTTO OK');
  process.exit(fail ? 1 : 0);
})();

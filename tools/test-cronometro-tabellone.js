/* Test end-to-end del TABELLONE del Cronometro web, con la simulazione.
 *
 *   cd web && python3 -m http.server 8099 &
 *   NODE_PATH=/opt/node22/lib/node_modules node tools/test-cronometro-tabellone.js
 *
 * Le misure di orologio e classifica le prende app.js dalla pagina (vedi «il
 * tabellone: le misure»), quindi qui si guarda la pagina vera, su cinque
 * schermi (320×568, 390×844, iPad in verticale e in orizzontale, computer
 * 1440×900) e con 2, 4, 10 e 20 guidatori, a gara in corso. Le regole:
 *   - «Stop» dentro la finestra senza scorrere, e anche dopo aver portato in
 *     vista l'ultima riga (la barra dei comandi è appiccicata in fondo);
 *   - l'ultimo giro di ogni riga almeno 24 px, il nome almeno 16 px, l'orologio
 *     almeno 70 px: sotto quei minimi la classifica scorre, non rimpicciolisce;
 *   - nessuno scorrimento orizzontale, né della pagina né della classifica;
 *   - con 2 e 4 guidatori, sugli schermi grandi, tutte le righe in uno schermo,
 *     sopra la barra dei comandi;
 *   - il colore del posto: le prime otto righe hanno otto strisce diverse;
 *   - «giro veloce» e «record personale» scritti anche a parole, non solo col
 *     colore: la targhetta intera sotto il nome (righe singole) o nell'etichetta
 *     sopra il tempo (righe doppie), e il riquadro sul migliore della gara;
 *   - le misure si rifanno quando la finestra gira, senza ricaricare.
 * Nessun hardware.
 */
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:8099';
let fail = 0;
const ok = (c, m) => { console.log((c ? '  ✅ ' : '  ❌ ') + m); if (!c) fail++; };

const SCHERMI = [[320, 568], [390, 844], [820, 1180], [1180, 820], [1440, 900]];
const QUANTI = [2, 4, 10, 20];
const NOMI = ['Anna', 'Luca', 'Marta', 'Paolo', 'Elena', 'Davide', 'Chiara', 'Franco', 'Irene', 'Nicola',
              'Sara', 'Marco', 'Giulia', 'Pietro', 'Laura', 'Andrea', 'Silvia', 'Matteo', 'Elisa', 'Tommaso'];

function prepara({ n, nomi }) {
  if (sessionStorage.getItem('__pulito')) return;
  sessionStorage.setItem('__pulito', '1');
  localStorage.clear();
  localStorage.setItem('lang', 'it');
  const nn = {}; for (let i = 1; i <= n; i++) nn[i] = nomi[i - 1];
  localStorage.setItem('cronometro.nomi', JSON.stringify(nn));
  localStorage.setItem('cronometro.cfg', JSON.stringify({
    sys: 'sim', mode: 'gp', laps: 50, tts: false, suoni: false,
    slots: Array.from({ length: n }, (_, i) => i + 1),
    opts: { sim: { speed: 12, semaforo: '0', seed: 20260728 } }
  }));
}

/* Tutto quello che si misura, in una volta, nella pagina. */
function rileva() {
  const px = (el, p) => parseFloat(getComputedStyle(el, p).fontSize);
  const r = (el) => el.getBoundingClientRect();
  const righe = [...document.querySelectorAll('#board > tr')];
  const stop = r(document.getElementById('stop'));
  const dock = r(document.getElementById('dock'));
  const wrap = document.getElementById('tbwrap');
  const doppia = document.getElementById('race').dataset.righe === 'doppia';
  const striscia = (tr) => doppia ? getComputedStyle(tr).borderLeftColor : getComputedStyle(tr.children[0]).borderLeftColor;
  /* il colore di ogni posto (le righe sono in ordine di classifica, non di posto) */
  const perPosto = {};
  righe.forEach(tr => { (perPosto[tr.dataset.c] = perPosto[tr.dataset.c] || []).push(striscia(tr)); });
  return {
    vh: innerHeight, doppia,
    sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth,
    tsw: wrap.scrollWidth, tcw: wrap.clientWidth,
    stop: { top: stop.top, bottom: stop.bottom, vis: stop.width > 0 && stop.height > 0 },
    dockTop: dock.top,
    clk: px(document.getElementById('clock')),
    ultimo: righe.map(tr => px(tr.querySelector('td.last'))),
    nome: righe.map(tr => px(tr.querySelector('td.who'))),
    alte: righe.every(tr => r(tr.querySelector('td.last')).height > 0),
    fondoUltima: righe.length ? r(righe[righe.length - 1]).bottom : 0,
    strisce: Object.keys(perPosto).map(k => perPosto[k][0]),
    coerenti: Object.keys(perPosto).every(k => new Set(perPosto[k]).size === 1),
    posti: Object.keys(perPosto).length,
    fondoRiga: getComputedStyle(document.querySelector('#board td.who')).backgroundColor,
  };
}

/* Le targhette a parole delle righe che hanno un tempo colorato. */
function targhette() {
  const doppia = document.getElementById('race').dataset.righe === 'doppia';
  const parola = { ob: I18N.t('tbl.fast'), pb: I18N.t('tbl.pb') };
  const out = [];
  document.querySelectorAll('#board > tr').forEach(tr => {
    const last = tr.querySelector('td.last');
    const tipo = last.classList.contains('ob') ? 'ob' : last.classList.contains('pb') ? 'pb' : null;
    if (!tipo) return;
    const who = tr.querySelector('td.who');
    const etq = who.querySelector('.etq.' + tipo);
    let visibile = false, intera = false;
    if (doppia) {
      /* l'etichetta sopra il tempo: «ULTIMO GIRO · GIRO VELOCE» */
      const c = getComputedStyle(last, '::before').content || '';
      visibile = c.indexOf(parola[tipo]) >= 0 && getComputedStyle(last, '::before').display !== 'none';
      intera = visibile;
    } else if (etq) {
      const e = etq.getBoundingClientRect(), w = who.getBoundingClientRect();
      visibile = e.width > 0 && e.height > 0 && getComputedStyle(etq).visibility !== 'hidden';
      intera = e.left >= w.left - 1 && e.right <= w.right + 1;
    }
    out.push({ tipo, doppia, parola: parola[tipo], testo: etq ? etq.textContent : null, visibile, intera });
  });
  const bst = document.querySelector('#board td.bst.ob');
  return { out, riquadro: bst ? getComputedStyle(bst).boxShadow : null };
}

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  const visti = { ob: 0, pb: 0 };

  for (const [w, h] of SCHERMI) {
    for (const n of QUANTI) {
      const nome = `${w}×${h}, ${n} guidatori`;
      const ctx = await browser.newContext({ viewport: { width: w, height: h } });
      const p = await ctx.newPage();
      p.on('pageerror', e => errors.push(nome + ': ' + e));
      p.on('console', m => { if (m.type() === 'error') errors.push(nome + ': ' + m.text()); });
      await p.addInitScript(prepara, { n, nomi: NOMI });
      await p.goto(BASE + '/cronometro/', { waitUntil: 'networkidle' });
      await p.click('#start');
      /* abbastanza giri perché ci siano tempi, record e giro veloce */
      await p.waitForFunction((n) => document.querySelectorAll('#board > tr').length === n &&
        [...document.querySelectorAll('#board td.last')].filter(td => !td.classList.contains('vuoto')).length >= Math.min(n, 4),
        n, { timeout: 30000 });
      await p.waitForTimeout(400);
      /* ⚠️ `instant`: la pagina ha `scroll-behavior:smooth`, e uno scorrimento
         animato non è ancora finito quando si misura. */
      await p.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
      await p.waitForTimeout(150);
      const m = await p.evaluate(rileva);
      console.log(`\n== ${nome} (${m.doppia ? 'righe doppie' : 'una riga per guidatore'}, ultimo giro ${Math.min(...m.ultimo)} px, orologio ${m.clk} px) ==`);
      ok(m.stop.vis && m.stop.top >= 0 && m.stop.bottom <= m.vh, `«Stop» nella finestra senza scorrere (${Math.round(m.stop.top)}–${Math.round(m.stop.bottom)} su ${m.vh})`);
      ok(m.alte && Math.min(...m.ultimo) >= 24, `ultimo giro di ogni riga ≥ 24 px (${Math.min(...m.ultimo)})`);
      ok(Math.min(...m.nome) >= 16, `nome ≥ 16 px (${Math.min(...m.nome)})`);
      ok(m.clk >= 70, `orologio ≥ 70 px (${m.clk})`);
      ok(m.sw <= m.cw && m.tsw <= m.tcw + 1, `niente scorrimento orizzontale (pagina ${m.sw}/${m.cw}, classifica ${m.tsw}/${m.tcw})`);
      if (n <= 4 && w >= 820) {
        ok(m.fondoUltima <= m.dockTop + 1, `tutte le righe in uno schermo, sopra i comandi (ultima ${Math.round(m.fondoUltima)}, comandi ${Math.round(m.dockTop)})`);
      }
      const diverse = new Set(m.strisce).size;
      ok(m.posti === Math.min(n, 8) && diverse === m.posti && m.coerenti && !m.strisce.includes(m.fondoRiga),
         `il colore del posto: ${diverse} colori diversi per ${m.posti} posti, uguali per i posti che si ripetono dal nono`);

      /* l'ultima riga in vista: «Stop» resta raggiungibile */
      if (n >= 10) {
        await p.evaluate(() => document.querySelector('#board > tr:last-child').scrollIntoView({ block: 'center', behavior: 'instant' }));
        await p.waitForTimeout(150);
        const s = await p.evaluate(() => {
          const st = document.getElementById('stop').getBoundingClientRect();
          const ur = document.querySelector('#board > tr:last-child').getBoundingClientRect();
          const dk = document.getElementById('dock').getBoundingClientRect();
          return { top: st.top, bottom: st.bottom, vh: innerHeight, sopra: ur.bottom <= dk.top + 1 && ur.top >= 0 };
        });
        ok(s.top >= 0 && s.bottom <= s.vh && s.sopra, `con l'ultima riga in vista «Stop» è ancora nella finestra (${Math.round(s.top)}–${Math.round(s.bottom)}), e la riga sopra i comandi`);
        await p.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
      }

      /* giro veloce e record personale: anche a parole */
      try {
        await p.waitForFunction(() => document.querySelector('#board td.last.ob, #board td.last.pb'), null, { timeout: 15000 });
      } catch (e) {}
      const tg = await p.evaluate(targhette);
      for (const x of tg.out) {
        visti[x.tipo]++;
        ok(x.visibile && x.intera && (x.doppia || x.testo === x.parola),
           `${x.tipo === 'ob' ? 'giro veloce' : 'record personale'} scritto a parole («${x.parola}», ${x.doppia ? 'nell\'etichetta del tempo' : 'targhetta sotto il nome'}${x.intera ? '' : ', TAGLIATA'})`);
      }
      if (tg.riquadro != null) ok(tg.riquadro && tg.riquadro !== 'none', 'il migliore della gara ha anche il riquadro: ' + tg.riquadro);
      await ctx.close();
    }
  }
  ok(visti.ob > 0 && visti.pb > 0, `targhette viste: ${visti.ob} giri veloci, ${visti.pb} record personali`);

  console.log('\n== LA FINESTRA GIRA (iPad), SENZA RICARICARE ==');
  {
    const ctx = await browser.newContext({ viewport: { width: 1180, height: 820 } });
    const p = await ctx.newPage();
    await p.addInitScript(prepara, { n: 4, nomi: NOMI });
    await p.goto(BASE + '/cronometro/', { waitUntil: 'networkidle' });
    await p.click('#start');
    await p.waitForTimeout(1500);
    const prima = await p.evaluate(rileva);
    await p.setViewportSize({ width: 820, height: 1180 });
    await p.waitForTimeout(400);
    const dopo = await p.evaluate(rileva);
    ok(!prima.doppia && dopo.doppia, `in orizzontale una riga per guidatore, in verticale righe doppie (${prima.doppia} → ${dopo.doppia})`);
    ok(dopo.stop.bottom <= dopo.vh && dopo.fondoUltima <= dopo.dockTop + 1 && dopo.sw <= dopo.cw,
       `rimisurato: tutto in uno schermo, «Stop» compreso (ultima ${Math.round(dopo.fondoUltima)}, comandi ${Math.round(dopo.dockTop)})`);
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForTimeout(400);
    const tel = await p.evaluate(rileva);
    ok(tel.stop.bottom <= tel.vh && Math.min(...tel.ultimo) >= 24 && tel.sw <= tel.cw,
       `e su un telefono: «Stop» nella finestra, ultimo giro ${Math.min(...tel.ultimo)} px`);
    await ctx.close();
  }

  ok(errors.length === 0, 'nessun errore JS' + (errors.length ? ': ' + errors.slice(0, 5).join(' | ') : ''));
  await browser.close();
  console.log(fail ? `\n❌ ${fail} controlli falliti` : '\n✅ TUTTO OK');
  process.exit(fail ? 1 : 0);
})();

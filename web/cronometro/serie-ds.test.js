/* serie-ds.test.js — la serie a manche con la centralina DS200/DS300 (0.10.0),
 * senza browser.
 *
 *   node web/cronometro/serie-ds.test.js
 *
 * Le regole stanno in serie-ds.js: qui si provano da sole (rotazione, conto,
 * partenze perse, annulli, settori, proiezione, ricarica, nomi, correzioni),
 * coi frame veri passati per il decoder del contagiri e la traduzione del
 * sistema DS, duemila sessioni a caso con le loro invarianti, e la prova che il
 * motore non si accorge di niente (stessi eventi, stessa vista, con e senza la
 * serie attaccata). Che GP e pratica restino identici lo prova anche
 * tools/test-motore-gp.js, con la serie accesa su ogni scenario.
 */
'use strict';
const assert = require('assert');
const RACE = require('./race.js');
globalThis.RACE = RACE;
require('./manche.js');
const SERIEDS = require('./serie-ds.js');
require('./sistemi/registry.js');
globalThis.DS200 = require('../ds200-ds300/ds200.js').DS200;
require('./sistemi/ds200.js');
const DS = globalThis.SIS_DS200;

let conti = 0;
const eq = (a, b, m) => { assert.deepStrictEqual(a, b, m); conti++; };
const ok = (c, m) => { assert.ok(c, m); conti++; };

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---- strumenti ---------------------------------------------------------------- */
/* Una serie con un motore finto (chi comanda e lo stato bastano: la serie non
   chiede altro al motore), la rosa e i nomi di una gara del club. */
const NOMI = { 1: 'Anna', 2: 'Bruno', 3: 'Carla', 4: 'Davide', 5: 'Elena', 6: 'Fabio' };
function nuova(o = {}) {
  const race = o.race || { authority: 'sistema', state: 'idle' };
  const stato = { max: o.max || 8, iscritti: o.iscritti || [1, 2, 3, 4, 5, 6], nomi: o.nomi || NOMI };
  const s = new SERIEDS.Serie({
    race,
    cfg: Object.assign({ on: true, corsie: null, manche: null }, o.cfg),
    dati: o.dati === undefined ? null : o.dati,
    iscritti: () => stato.iscritti.slice(),
    nomeDi: (id) => stato.nomi[id] || null,
    maxCorsie: () => stato.max,
    segnaposto: (id) => 'G' + id,
    corsia: (c) => 'C' + c,
    now: () => 1767128700000
  });
  s.__race = race; s.__stato = stato;
  s.__ev = [];
  ['nata', 'aperta', 'chiusa', 'annullata', 'fuori', 'avviso'].forEach((k) => s.on(k, (e) => s.__ev.push([k, e])));
  return s;
}
const ST = (state) => ({ type: 'state', state });
const PROG = (kind = 'time', value = null) => ({ type: 'programme', kind, value });
const LAP = (slot, laps) => ({ type: 'lap', slot, laps, lapMs: laps > 1 ? 7000 : null });
/* Le funzioni della centralina come gruppi di eventi (un frame = un gruppo). */
const A1 = (kind, value) => [PROG(kind, value), ST('newrace')];
const A2 = () => [ST('countdown')], A3 = () => [ST('running')], A4 = () => [ST('finished')];
const A5 = () => [ST('paused')], A6 = () => [ST('running')], A7 = () => [ST('aborted')];
function dai(s, gruppi) { for (const g of gruppi) for (const ev of g) s.evento(ev); }
/* I passaggi di una manche: ogni corsia arriva ai suoi giri (`giri[corsia-1]`),
   a turno, come in pista. */
function passaggi(giri, da = 1) {
  const out = [], max = Math.max(...giri);
  for (let l = da; l <= max; l++) giri.forEach((g, i) => { if (l <= g) out.push([LAP(i + 1, l)]); });
  return out;
}
function manche(giri, kind = 'time') { return [A1(kind), A2(), A3()].concat(passaggi(giri), [A4()]); }
const tot = (s) => Object.fromEntries(s.foglio().persone.map((p) => [p.id, p.totale]));
const nomeCorsia = (s, slot) => s.nome({ slot, name: 'rosa' + slot });

/* ==== 1. la rotazione ========================================================== */
{
  const ATTESE = { 2: [1, 2], 3: [1, 3, 2], 4: [1, 3, 4, 2], 5: [1, 3, 5, 4, 2], 6: [1, 3, 5, 6, 4, 2],
                   7: [1, 3, 5, 7, 6, 4, 2], 8: [1, 3, 5, 7, 8, 6, 4, 2] };
  for (let n = 2; n <= 8; n++) {
    eq(SERIEDS.rotazione(n), ATTESE[n], 'rotazione a ' + n + ' corsie: le dispari salgono, le pari scendono');
    eq(SERIEDS.rotazione(n).slice().sort((a, b) => a - b), Array.from({ length: n }, (_, i) => i + 1), 'è una permutazione');
    for (let k = 1; k <= 2 * n; k++) {
      const viste = new Set();
      for (let id = 1; id <= n; id++) {
        const c = SERIEDS.corsiaDi(id, k, n);
        viste.add(c);
        eq(SERIEDS.chiDi(c, k, n), id, 'chiDi è l\'inverso di corsiaDi');
        eq(SERIEDS.corsiaDi(id, k + n, n), c, 'con più manche delle corsie il giro ricomincia');
      }
      eq(viste.size, n, 'ogni manche è una biiezione persone ↔ corsie (' + n + ' corsie, manche ' + k + ')');
    }
    for (let id = 1; id <= n; id++) {
      const fatte = new Set();
      for (let k = 1; k <= n; k++) fatte.add(SERIEDS.corsiaDi(id, k, n));
      eq(fatte.size, n, 'in ' + n + ' manche ognuno fa ogni corsia una volta');
    }
  }
  /* Gli esempi dell'amico del club. */
  eq([1, 2, 3, 4, 5, 6].map((k) => SERIEDS.corsiaDi(1, k, 6)), [1, 3, 5, 6, 4, 2], '6 corsie, da 1: 1,3,5,6,4,2');
  eq([1, 2, 3, 4, 5, 6].map((k) => SERIEDS.corsiaDi(4, k, 6)), [4, 2, 1, 3, 5, 6], '6 corsie, da 4: 4,2,1,3,5,6');
  eq([1, 2, 3, 4, 5, 6, 7, 8].map((k) => SERIEDS.corsiaDi(1, k, 8)), [1, 3, 5, 7, 8, 6, 4, 2], '8 corsie, da 1');
  eq([1, 2, 3, 4, 5, 6].map((id) => SERIEDS.corsiaDi(id, 2, 6)), [3, 1, 5, 2, 6, 4],
     'alla manche 2: Anna in 3, Bruno in 1, Carla in 5, Davide in 2, Elena in 6, Fabio in 4');
  /* norma: solo forma e limiti fissi */
  eq(SERIEDS.norma(null), { on: false, corsie: null, manche: null }, 'norma di niente: spenta, predefiniti');
  eq(SERIEDS.norma({ on: true, corsie: '6', manche: 3 }), { on: true, corsie: 6, manche: 3 }, 'numeri da testo');
  eq(SERIEDS.norma({ on: 1, corsie: 9, manche: 0 }), { on: false, corsie: null, manche: null }, 'fuori dai limiti: predefiniti');
  eq(SERIEDS.norma({ corsie: 1, manche: 17 }).corsie, null, 'una corsia sola non è una serie');
  eq(SERIEDS.norma({ corsie: 2.5, manche: 16 }), { on: false, corsie: null, manche: 16 }, 'interi soltanto');
}

/* ==== 2. il conto, da eventi costruiti a mano ================================= */
{
  const s = nuova({ cfg: { manche: 3 } });
  dai(s, manche([10, 11, 12, 13, 14, 15]));
  eq(s.info().chiuse, 1, 'manche 1 chiusa');
  eq(tot(s), { 1: 10, 2: 11, 3: 12, 4: 13, 5: 14, 6: 15 }, 'alla manche 1 ognuno è nella sua corsia');
  /* manche 2: corsia 1 → 20 giri, corsia 2 → 21, … */
  dai(s, manche([20, 21, 22, 23, 24, 25]));
  eq(tot(s), { 1: 32, 2: 31, 3: 36, 4: 34, 5: 39, 6: 38 }, 'totale = somma dei giri della corsia di ognuno in ogni manche');
  const f = s.foglio();
  eq(f.persone.find((p) => p.id === 1).celle.map((c) => c.corsia), [1, 3, 5], 'le corsie di Anna: 1, 3, 5');
  eq(f.persone.find((p) => p.id === 1).celle.map((c) => c.giri), [10, 22, null], 'e i suoi giri: la terza non è ancora corsa');
  /* fra le manche: la classifica della serie */
  const v = s.vista();
  eq(v.nome, 'serieDs', 'fra le manche la vista della serie');
  eq(v.colonne, ['totale', 'serieManche', 'finale', 'prossima'], 'totale, ultima manche, proiezione, prossima corsia');
  eq(v.righe.map((r) => r.g.persona), [5, 6, 3, 4, 1, 2], 'in ordine di totale');
  eq(v.righe.map((r) => r.prossima), [6, 2, 4, 3, 5, 1].map((x, i) => SERIEDS.corsiaDi(v.righe[i].g.persona, 3, 6)), 'la prossima corsia è la rotazione');
  eq(v.righe[0].g.slot, SERIEDS.corsiaDi(5, 3, 6), 'la striscia del colore: la corsia dopo');
  eq(v.righe.map((r) => r.distacco && r.distacco.giri), [null, 1, 3, 5, 7, 8], 'distacco in giri interi dal primo');
  eq(v.righe[0].serieManche, { giri: 25, corsia: 6 }, 'Elena: 25 giri in corsia 6 nella manche 2');
  ok(v.cifre >= 2, 'le cifre del totale per le misure');
  eq(s.traguardo({ tipo: 'finita' }), { tipo: 'serieTra', prossima: 3, di: 3 }, 'la cella guida: la prossima manche');
  eq(s.note().map((x) => x.k), ['note.serieTra'], 'sotto: ognuno nella sua prossima corsia');
  /* giri oltre le corsie, giri senza numero, giri a zero */
  const prima = s.toJSON();
  s.__ev.length = 0;
  dai(s, [A1('time'), A2(), A3(), [LAP(7, 1)], [LAP(7, 2)], [LAP(8, 1)], [{ type: 'lap', slot: 2, laps: null }], [LAP(3, 0)]]);
  eq(s.__ev.filter((e) => e[0] === 'avviso').map((e) => e[1].p.c), [7, 8], 'una corsia oltre la serie: un avviso, una volta per corsia e per manche');
  eq(s.toJSON().corrente.giri, {}, 'e niente conta: né le corsie oltre, né i giri senza numero o a zero');
  dai(s, [A7()]);
  eq(s.toJSON().manche, prima.manche, 'annullata: le manche chiuse non cambiano');
  /* quattro iscritti su sei corsie: un'auto messa in pista in una corsia «libera» conta lo stesso */
  const q = nuova({ iscritti: [1, 2, 3, 4], cfg: { corsie: 6, manche: 2 } });
  dai(q, [A1('time'), A2(), A3()].concat(passaggi([5, 5, 5, 5, 6, 0]), [A4()]));
  eq(q.foglio().persone.map((p) => p.id), [1, 2, 3, 4, 5], 'il guidatore della corsia 5 compare: ha girato');
  eq(q.foglio().persone.find((p) => p.id === 5).nome, 'Elena', 'col nome della rosa per quel posto, se c\'è');
  eq(q.toJSON().iscritti, [1, 2, 3, 4], 'gli iscritti restano quelli della rosa alla prima partenza');
}

/* ==== 3. coi frame veri: decoder del contagiri + sistema DS ==================== */
function bcd(x) { return ((Math.floor(x / 10) % 10) << 4) | (x % 10); }
function costruttore(dev) {
  let cnt = 0x20;
  const fin = (f) => { f[18] = DS200.calcChecksum(f); return f; };
  const base = () => [0xE0, (cnt++) & 0xff, 0x15, dev, 0, 0, 0];
  return {
    fn(code, dt = 0, prog = 0) { return fin(base().concat([dt, code, bcd(Math.floor(prog / 100)), bcd(prog % 100), 0, 0, 0, 0, 0, 0, 0, 0, 0, 0xEB])); },
    lap(lane, laps, ms) {
      const mask = dev === 0x03 ? 0x80 >> (lane - 1) : 1 << (lane - 1);
      const t = ms == null ? [0, 0xAA, 0xAA, 0xAA, 0xAA]
        : [0, bcd(Math.floor(ms / 60000)), bcd(Math.floor(ms / 1000) % 60), bcd(Math.floor((ms % 1000) / 10)), bcd((ms % 10) * 10)];
      return fin(base().concat([0x1B, 0, 0, mask, bcd(Math.floor(laps / 100)), bcd(laps % 100)], t, [0, 0, 0xEB]));
    }
  };
}
function coiFrame(dev, def, giriManche, kind) {
  const B = costruttore(dev);
  const race = new RACE.Race({ mode: 'gp', authority: 'sistema', guidatori: giriManche[0].map((_, i) => ({ slot: i + 1 })) });
  const s = nuova({ race, iscritti: giriManche[0].map((_, i) => i + 1), max: dev === 0x03 ? 8 : 2 });
  const sis = def.create({ values: {} });
  sis.on('event', (ev) => { race.feed(ev); s.evento(ev); });
  const tre = (f) => { for (let k = 0; k < 3; k++) sis._frame(f.slice()); };
  const motore = [];
  for (const giri of giriManche) {
    tre(B.fn(0xA1, kind === 'laps' ? 0x3C : 0x3A, kind === 'laps' ? 25 : 0));
    tre(B.fn(0xA2)); tre(B.fn(0xA3));
    const max = Math.max(...giri);
    for (let l = 1; l <= max; l++) giri.forEach((g, i) => { if (l <= g) tre(B.lap(i + 1, l, l === 1 ? null : 7123)); });
    motore.push(race.guidatori.map((g) => g.laps));
    tre(B.fn(0xA4));
  }
  return { s, race, motore };
}
{
  const { s, motore } = coiFrame(0x03, DS.defDs300, [[10, 11, 12, 13, 14, 15], [20, 21, 22, 23, 24, 25]], 'time');
  eq(motore[1], [20, 21, 22, 23, 24, 25], 'DS300: il motore vede i giri della centralina (riconta da 1 a ogni gara)');
  eq(tot(s), { 1: 32, 2: 31, 3: 36, 4: 34, 5: 39, 6: 38 }, 'DS300, ogni frame tre volte: gli stessi totali degli eventi a mano');
  eq(s.toJSON().manche[0].programma, { kind: 'time', value: 0 }, 'il programma della manche, dal frame di A1');
  const d2 = coiFrame(0x02, DS.def, [[7, 9], [8, 6]], 'laps');
  eq(tot(d2.s), { 1: 7 + 6, 2: 9 + 8 }, 'DS200, due corsie (maschera dal bit basso): la rotazione 1,2 scambia le corsie');
  eq(d2.s.toJSON().manche[1].programma, { kind: 'laps', value: 25 }, 'col programma a giri');
  ok(d2.s.__ev.some((e) => e[0] === 'avviso' && e[1].k === 'serie.progGiri'), 'e l\'avviso: a giri la serie la decide il settore');
}

/* ==== 4. ogni frame una, due o tre volte: lo stesso risultato =================== */
function sessione(rnd, n, m) {
  /* una serie di gare del club, con pause, un annullo, una partenza rifatta */
  const out = [];
  for (let k = 1; k <= m + 1; k++) {
    out.push(A1(rnd() < 0.5 ? 'time' : 'laps', 25), A2());
    if (rnd() < 0.15) { out.push(A7()); out.push(A1('time'), A2()); }
    out.push(A3());
    const giri = Array.from({ length: n }, () => 3 + Math.floor(rnd() * 6));
    const pp = passaggi(giri);
    const pausa = Math.floor(rnd() * pp.length);
    pp.forEach((p, i) => { if (i === pausa && rnd() < 0.5) out.push(A5(), A6(), A2(), A3()); out.push(p); });
    out.push(A4());
  }
  return out;
}
{
  for (let seme = 1; seme <= 40; seme++) {
    const rnd = mulberry32(seme), n = 2 + Math.floor(rnd() * 7), m = 1 + Math.floor(rnd() * 4);
    const gruppi = sessione(rnd, n, m);
    const a = nuova({ iscritti: Array.from({ length: n }, (_, i) => i + 1), cfg: { manche: m } });
    dai(a, gruppi);
    const b = nuova({ iscritti: Array.from({ length: n }, (_, i) => i + 1), cfg: { manche: m } });
    for (const g of gruppi) { const v = 1 + Math.floor(rnd() * 3); for (let k = 0; k < v; k++) for (const ev of g) b.evento(ev); }
    eq(b.toJSON(), a.toJSON(), 'seme ' + seme + ': ogni frame 1, 2 o 3 volte → stesso JSON');
    eq(a.info().chiuse, m, 'seme ' + seme + ': ' + m + ' manche chiuse');
    eq(a.info().fase, 'fuori', 'e la gara dopo la fine è fuori dalla serie');
  }
}

/* ==== 5. annulli, pausa ======================================================== */
{
  /* A7 durante le luci: niente manche, e la manche dopo ha le stesse corsie */
  const s = nuova();
  dai(s, [A1('time'), A2(), A7()]);
  eq(s.info().chiuse, 0, 'A7 durante le luci: nessuna manche');
  eq(s.__ev.filter((e) => e[0] === 'annullata').map((e) => [e[1].k, e[1].perche]), [[1, 'a7']], 'annullata la manche 1, per A7');
  dai(s, [A1('time'), A2(), A3(), [LAP(1, 1)], [LAP(1, 2)], A7()]);
  eq(s.info().chiuse, 0, 'A7 a gara in corso: nessuna manche');
  eq(nomeCorsia(s, 3), 'Carla', 'e la rotazione non avanza: la corsia 3 è ancora di Carla');
  dai(s, manche([4, 4, 4, 4, 4, 4]));
  eq(s.info().chiuse, 1, 'la manche 1 rifatta, e chiusa');
  /* un'interruzione del collegamento (`perso`) non è A7 */
  dai(s, [A1('time'), A2(), A3(), [LAP(1, 1)], [{ type: 'state', state: 'aborted', perso: true }]]);
  eq(s.info().fase, 'corre', 'un collegamento perso non annulla la manche: la manche resta aperta');
  dai(s, [A7()]);
  /* A4 durante le luci */
  dai(s, [A1('time'), A2(), A4()]);
  eq(s.info().chiuse, 1, 'A4 durante le luci: nessuna manche');
  eq(s.__ev.filter((e) => e[0] === 'annullata').slice(-1)[0][1].perche, 'luci', 'perché: durante le luci');
  /* pausa e ripresa (A5, A6, A2, A3) dentro la stessa manche */
  dai(s, [A1('time'), A2(), A3()].concat(passaggi([3, 3, 3, 3, 3, 3]), [A5(), A6(), A2(), A3()], passaggi([6, 6, 6, 6, 6, 6], 4), [A4()]));
  eq(s.info().chiuse, 2, 'la pausa sta dentro la manche: una manche sola');
  eq(tot(s), { 1: 10, 2: 10, 3: 10, 4: 10, 5: 10, 6: 10 }, 'con tutti i giri, prima e dopo la pausa');
}

/* ==== 6. partenze perse ========================================================= */
{
  const incerte = (s) => s.foglio().persone.map((p) => p.incerta);
  /* A1 perso: A2 apre la manche, «inizio non visto» non è incerto */
  let s = nuova({ iscritti: [1, 2], cfg: { corsie: 2, manche: 4 } });
  dai(s, [A1('time')]); dai(s, A7().map((x) => [x]));
  dai(s, [A2(), A3()].concat(passaggi([5, 6]), [A4()]));
  eq(s.info().chiuse, 1, 'A1 perso: la manche la apre A2');
  eq(s.toJSON().manche[0].inizioVisto, false, 'segnata «inizio non visto»');
  eq(incerte(s), [false, false], 'ma non incerta: i giri della centralina sono assoluti');
  /* A1 e A2 persi: la apre A3 */
  dai(s, [A3()].concat(passaggi([4, 4]), [A4()]));
  eq(s.info().chiuse, 2, 'A1 e A2 persi: la manche la apre A3');
  /* A3 perso: la apre il primo giro */
  dai(s, [A1('time'), A2()].concat(passaggi([3, 3]), [A4()]));
  eq(s.info().chiuse, 3, 'A3 perso: il primo giro la fa correre');
  eq(tot(s), { 1: 5 + 4 + 3, 2: 6 + 4 + 3 }, 'e i giri contano');
  /* A4 perso: A1 dopo la chiude come incompleta */
  s = nuova({ iscritti: [1, 2, 3], cfg: { manche: 3 } });
  dai(s, [A1('time'), A2(), A3()].concat(passaggi([5, 5, 5])));
  dai(s, [A1('time')]);
  eq(s.toJSON().manche[0].incompleta, true, 'A4 perso: il prossimo A1 chiude la manche come incompleta');
  eq(s.toJSON().manche[0].giri, { 1: 5, 2: 5, 3: 5 }, 'coi giri visti fin lì');
  eq(incerte(s), [true, true, true], 'e i totali sono incerti («~»)');
  eq(s.info().fase, 'pronta', 'e la manche 2 è pronta');
  /* una gara nuova non vista, dentro una manche: il giro più basso */
  dai(s, [A2(), A3()].concat(passaggi([8, 8, 8], 1).slice(0, 12)));
  dai(s, [[LAP(2, 1)]]);
  eq(s.info().chiuse, 2, 'un giro più basso a manche aperta: la centralina ha ricominciato, la manche si chiude');
  eq(s.toJSON().manche[1].incompleta, true, 'incompleta');
  eq(s.toJSON().corrente.contaminata, true, 'e la nuova è aperta da un giro più basso');
  eq(s.toJSON().corrente.giri, { 2: 1 }, 'col suo giro');
  /* fra le manche: Disconnetti e Connetti con la manche dopo già partita */
  s = nuova({ iscritti: [1, 2, 3], cfg: { manche: 3 } });
  dai(s, manche([10, 10, 10]));
  s.__ev.length = 0;
  dai(s, [[LAP(1, 10)], [LAP(2, 10)]]);
  eq([s.info().fase, s.__ev.length], ['attesa', 0], 'lo stesso numero dell\'ultimo passaggio della manche: una copia, in silenzio');
  dai(s, [[LAP(1, 11)]]);
  eq(s.info().fase, 'attesa', 'un giro più alto dopo A4 non apre niente');
  eq(s.__ev.map((e) => e[0] + ':' + e[1].k), ['avviso:note.serieDopoFine'], 'con un avviso');
  dai(s, [[LAP(1, 11)], [LAP(1, 12)]]);
  eq(s.__ev.length, 1, 'una volta per manche');
  dai(s, [[LAP(3, 2)], [LAP(1, 2)], [LAP(2, 2)], [LAP(3, 3)]]);
  eq(s.info().fase, 'corre', 'un giro più basso fra le manche apre la manche dopo (la centralina ha ricominciato)');
  eq(s.toJSON().corrente, { fase: 'corre', giri: { 1: 2, 2: 2, 3: 3 }, inizioVisto: false, contaminata: true, programma: { kind: 'time', value: null } },
     'contaminata, coi giri contati');
  dai(s, [A4()]);
  eq(incerte(s), [true, true, true], 'e da lì i totali sono incerti');
  eq(s.note().map((x) => x.k), ['note.serieTra', 'note.serieIncompleta'], 'sotto la classifica, la ragione della «~»');
}

/* ==== 6b. partenze rifatte e gare vuote ======================================== */
{
  let s = nuova();
  dai(s, [A1('time'), A2(), A3(), A1('time')]);
  eq(s.info().chiuse, 0, 'A1 con la manche in corso e nessun giro: la stessa manche, rifatta');
  eq(s.__ev.filter((e) => e[0] === 'annullata').map((e) => e[1].perche), ['senzaGiri'], 'come A7');
  dai(s, [A2(), A3(), A4()]);
  eq(s.info().chiuse, 0, 'A3 e subito A4 senza giri: nessuna manche');
  eq(s.__ev.filter((e) => e[0] === 'annullata').length, 2, 'annullata anche lei');
  /* la serie nasce solo da A1 */
  for (const primo of [A2(), A3(), [LAP(1, 1)], A4(), A7(), A5()]) {
    s = nuova();
    dai(s, [primo]);
    eq(s.toJSON(), null, 'nessuna serie nasce da ' + JSON.stringify(primo[0]));
  }
  dai(s, [A1('time')]);
  ok(s.toJSON() && s.info().fase === 'pronta', 'nasce da A1');
}

/* ==== 7. il settore come spareggio ============================================= */
{
  const s = nuova({ iscritti: [1, 2, 3], cfg: { corsie: 3, manche: 1 } });
  eq(s.settore(1, 40), false, 'prima della fine i settori non si scrivono');
  dai(s, manche([20, 20, 19]));
  eq(s.info().fase, 'finita', 'una manche sola: la serie è finita');
  eq(s.note().map((x) => x.k), ['note.serieFinita'], 'sotto: scrivi i settori');
  ok(s.settore(1, 40) && s.settore(2, 73) && s.settore(3, 99), 'settori 0..99');
  for (const x of [-1, 100, 3.5, 'x', '1e1', Infinity]) eq(s.settore(1, x), false, 'settore rifiutato: ' + x);
  eq(s.toJSON().settori, { 1: 40, 2: 73, 3: 99 }, 'e quello di prima resta');
  let v = s.vista();
  eq(v.nome, 'serieFine', 'a serie finita la classifica finale');
  eq(v.colonne, ['totale', 'serieManche', 'settore'], 'totale coi centesimi, ultima manche, settore');
  eq(v.righe.map((r) => [r.g.persona, r.pos, r.centesimi]), [[2, 1, 2073], [1, 2, 2040], [3, 3, 1999]],
     'a pari giri vince il settore più alto (in centesimi interi: giri × 100 + settore)');
  eq(v.righe[1].distacco, null, 'a pari giri nessun distacco in giri: la differenza la fa il settore');
  eq(v.righe[2].distacco, { giri: 1 }, 'un giro in meno: +1 giro');
  eq(s.traguardo({ tipo: 'giri' }).guidatore.persona, 2, 'la cella guida: vince Bruno');
  ok(s.settore(1, '73'), 'un settore uguale');
  v = s.vista();
  eq(v.righe.map((r) => [r.g.persona, r.pos]), [[1, 1], [2, 1], [3, 3]], 'pari giri e settore: ex aequo, in ordine di corsia di partenza');
  eq(s.traguardo({ tipo: 'giri' }), { tipo: 'serieFine', guidatore: null }, 'e nessun vincitore');
  ok(s.settore(2, null) && !('2' in s.toJSON().settori), 'un settore vuoto si toglie');
  eq(s.note().map((x) => x.k), ['note.serieFinita'], 'e la nota torna: ne manca uno');
}

/* ==== 8. la proiezione a fine serie ============================================= */
{
  const s = nuova({ iscritti: [1, 2], cfg: { corsie: 2, manche: 3 } });
  dai(s, manche([10, 7]));
  eq(s.vista().righe.map((r) => [r.g.persona, r.finale]), [[1, 30], [2, 21]], 'dopo la manche 1: giri × 3');
  dai(s, manche([5, 6]));
  /* Anna: 10 + 6 = 16 → 16/2×3 = 24; Bruno: 7 + 5 = 12 → 18 */
  eq(s.vista().righe.map((r) => [r.g.persona, r.finale]), [[1, 24], [2, 18]], 'dopo la manche 2: media per manche × manche');
  dai(s, manche([1, 1]));
  ok(s.vista().righe.every((r) => r.finale === undefined), 'a serie finita non c\'è');
}

/* ==== 9. la ricarica ============================================================= */
{
  const rnd = mulberry32(7);
  const gruppi = sessione(rnd, 6, 3);
  const intera = nuova({ cfg: { manche: 3 } });
  dai(intera, gruppi);
  for (let taglio = 0; taglio <= gruppi.length; taglio++) {
    const a = nuova({ cfg: { manche: 3 } });
    dai(a, gruppi.slice(0, taglio));
    const b = nuova({ cfg: { manche: 3 }, dati: JSON.parse(JSON.stringify(a.toJSON())) });
    ok(!b.scartata, 'ricaricata al passo ' + taglio);
    dai(b, gruppi.slice(taglio));
    eq(b.toJSON(), intera.toJSON(), 'tagliata e ricaricata al passo ' + taglio + ': stesso risultato');
  }
  eq(nuova({ dati: 'rotto' }).scartata, 'rotto', 'un JSON rotto si butta');
  eq(nuova({ dati: { v: 2, n: 6 } }).scartata, 'versione', 'una versione diversa si butta');
  eq(nuova({ dati: { v: 1, n: 12, m: 3, manche: [], iscritti: [] } }).scartata, 'rotto', 'dati fuori dai limiti si buttano');
  eq(nuova({ dati: { v: 2 } }).toJSON(), null, 'e la serie è vuota');
}

/* ==== 10. spenta = niente ======================================================== */
{
  const domande = (s, g) => [s.nome(g), s.vista(), s.traguardo({ tipo: 'giri' }), s.note(), s.vistaAttiva(), s.attiva()];
  const neutre = (g) => [g.name, null, null, [], false, false];
  const g = { slot: 3, name: 'rosa3', laps: 0 };
  const gruppi = manche([4, 4, 4, 4, 4, 4]);
  /* spenta prima di cominciare */
  let s = nuova({ cfg: { on: false } });
  dai(s, gruppi);
  eq(s.toJSON(), null, 'spenta: nessuna serie nasce');
  eq(domande(s, g), neutre(g), 'e ogni domanda dà il valore neutro');
  /* un altro sistema (comanda l'app) */
  s = nuova({ race: { authority: 'app', state: 'idle' } });
  dai(s, gruppi);
  eq(s.toJSON(), null, 'con un sistema che comanda l\'app la serie è sorda');
  /* una serie a 6 corsie e una centralina da 2 (un DS200 al posto del DS300) */
  s = nuova();
  dai(s, gruppi);
  const prima = JSON.stringify(s.toJSON());
  s.__stato.max = 2;
  dai(s, manche([9, 9]));
  eq(JSON.stringify(s.toJSON()), prima, 'una centralina con meno corsie della serie: la serie è sorda');
  eq(domande(s, g), neutre(g), 'e muta');
  s.__stato.max = 8;
  eq(s.attiva(), true, 'torna la centralina giusta: riprende');
  /* spenta a metà, poi riaccesa */
  s.cfg = { on: false, corsie: null, manche: null };
  dai(s, manche([5, 5, 5, 5, 5, 5]));
  eq(JSON.stringify(s.toJSON()), prima, 'spenta a metà: sospesa, non cancellata, e non ascolta');
  s.cfg = { on: true, corsie: null, manche: null };
  dai(s, manche([5, 5, 5, 5, 5, 5]));
  eq(s.info().chiuse, 2, 'riaccesa, riprende da dov\'era');
}

/* ==== 10b. la nascita ============================================================ */
{
  /* col ponte senza fili le corsie le dice il primo frame: alla nascita contano le caps di quel momento */
  const s = nuova({ iscritti: [1, 2, 3, 4, 5, 6] });
  eq(s.anteprima().n, 6, 'anteprima: la corsia più alta della rosa');
  s.__stato.max = 2;
  dai(s, [A1('time')]);
  eq([s.info().n, s.info().m], [2, 2], 'un DS200 al primo A1: serie a 2 corsie e 2 manche');
  eq(s.toJSON().iscritti, [1, 2], 'iscritti: la rosa entro le corsie');
  const a = nuova({ cfg: { corsie: 6 }, max: 2 });
  dai(a, [A1('time')]);
  eq([a.info().n, a.toJSON().abbassata], [2, 6], 'un valore scritto più alto delle corsie si abbassa, e si ricorda');
  ok(a.__ev.some((e) => e[0] === 'nata' && e[1].abbassata === 6), 'e lo dice');
  /* la rosa letta alla nascita; i nomi a ogni domanda */
  const b = nuova({ iscritti: [1, 2, 3] });
  dai(b, [A1('time')]);
  b.__stato.iscritti = [1, 2, 3, 4, 5];
  eq(b.foglio().persone.map((p) => p.id), [1, 2, 3], 'cambiare la rosa dopo non cambia chi compare');
  b.__stato.nomi = Object.assign({}, NOMI, { 2: 'Beppe' });
  eq(b.foglio().persone[1].nome, 'Beppe', 'i nomi sì: si leggono a ogni domanda');
}

/* ==== 11. i nomi per corsia ======================================================= */
{
  const scritte = [];
  const guidatore = (slot) => new Proxy({ slot, name: 'rosa' + slot, laps: 0 }, {
    set(o, k) { scritte.push(k); throw new Error('scrittura su un guidatore del motore: ' + String(k)); }
  });
  const race = new Proxy({ authority: 'sistema', state: 'idle' }, {
    get(o, k) {
      if (k === 'rename' || k === 'guidatore' || k === 'setGuidatori' || k === 'removeGuidatore') throw new Error('race.' + k);
      return o[k];
    },
    set(o, k, v) { o[k] = v; return true; }
  });
  const s = nuova({ race, iscritti: [1, 2, 3, 4, 5, 6] });
  const nomi = () => [1, 2, 3, 4, 5, 6, 7].map((c) => s.nome(guidatore(c)));
  eq(nomi(), ['rosa1', 'rosa2', 'rosa3', 'rosa4', 'rosa5', 'rosa6', 'rosa7'], 'prima della serie: i nomi del motore');
  dai(s, [A1('time')]);
  eq(nomi(), ['Anna', 'Bruno', 'Carla', 'Davide', 'Elena', 'Fabio', null], 'manche 1: ognuno nella sua corsia; la 7 è fuori dalla serie');
  dai(s, [A2(), A3()].concat(passaggi([2, 2, 2, 2, 2, 2]), [A4()]));
  race.state = 'finished';
  eq(nomi().slice(0, 6), ['Anna', 'Bruno', 'Carla', 'Davide', 'Elena', 'Fabio'], 'fra le manche, motore fermo: i nomi della manche appena finita');
  race.state = 'running';
  eq(nomi().slice(0, 6), ['Bruno', 'Davide', 'Anna', 'Fabio', 'Carla', 'Elena'], 'fra le manche col motore in gara: quella dopo');
  dai(s, [A1('time')]);
  race.state = 'countdown';
  eq(nomi().slice(0, 6), ['Bruno', 'Davide', 'Anna', 'Fabio', 'Carla', 'Elena'], 'manche 2: Bruno in 1, Davide in 2, Anna in 3…');
  s.__stato.nomi = Object.assign({}, NOMI, { 1: 'Annalisa' });
  eq(s.nome(guidatore(3)), 'Annalisa', 'un nome cambiato nella rosa: subito, dappertutto');
  s.__stato.nomi = {};
  eq(s.nome(guidatore(3)), 'G1', 'senza nome: il segnaposto della persona');
  s.__stato.nomi = NOMI;
  /* fino alla fine, poi fuori */
  dai(s, [A2(), A3()].concat(passaggi([1, 1, 1, 1, 1, 1]), [A4()]));
  for (let k = 3; k <= 6; k++) dai(s, manche([1, 1, 1, 1, 1, 1]));
  race.state = 'finished';
  eq(s.info().fase, 'finita', 'sei manche: finita');
  eq(nomi().slice(0, 6), [1, 2, 3, 4, 5, 6].map((c) => NOMI[SERIEDS.chiDi(c, 6, 6)]), 'a serie finita: i nomi dell\'ultima manche');
  dai(s, [A1('time')]);
  eq(s.info().fase, 'fuori', 'la gara dopo è fuori dalla serie');
  eq(nomi(), ['rosa1', 'rosa2', 'rosa3', 'rosa4', 'rosa5', 'rosa6', 'rosa7'], 'fuori: di nuovo i nomi della rosa');
  eq(scritte, [], 'e nessuna scrittura su un guidatore del motore');
}

/* ==== 12. le correzioni ============================================================ */
{
  const s = nuova({ iscritti: [1, 2, 3], cfg: { manche: 4 } });
  dai(s, [A1('time'), A2(), A3()].concat(passaggi([5, 6, 7])));
  dai(s, [A1('time')]);                     // A4 perso: manche 1 incompleta
  eq(nomeCorsia(s, 1), 'Bruno', 'manche 2 in corso: Bruno in corsia 1');
  ok(s.scarta(), 'scarta l\'ultima manche');
  eq([s.info().chiuse, nomeCorsia(s, 1)], [0, 'Anna'], 'la corrente torna la manche 1: Anna in corsia 1');
  ok(s.aggiungi(), 'aggiungi una manche a mano');
  eq([s.info().chiuse, nomeCorsia(s, 1)], [1, 'Bruno'], 'la corrente avanza: di nuovo la manche 2');
  eq(s.foglio().persone.map((p) => p.incerta), [true, true, true], 'la manche aggiunta è da controllare («~»)');
  ok(s.correggi(1, 1, 5), 'giri corretti a mano');
  eq(s.foglio().persone[0].celle[0], { k: 1, corsia: 1, giri: 5, amano: true, incerta: false, stato: 'chiusa' },
     'la cella corretta: ✎, senza «~»');
  eq(s.foglio().persone.map((p) => p.incerta), [false, true, true], 'le altre restano da controllare');
  eq(s.correggi(1, 1, -2), false, 'giri negativi rifiutati');
  eq(s.correggi(3, 1, 4), false, 'una manche non chiusa non si corregge');
  eq(tot(s), { 1: 5, 2: 0, 3: 0 }, 'il totale coi giri corretti');
  dai(s, [A2(), A3()].concat(passaggi([2, 2, 2]), [A4()]));
  dai(s, manche([1, 1, 1])); dai(s, manche([1, 1, 1]));
  eq(s.aggiungi(), false, 'a serie piena non si aggiunge');
  ok(s.nuova() && s.toJSON() === null, 'nuova serie: cancellata');
}

/* ==== 13. prova a caso ============================================================== */
{
  const giriDi = (d, id) => d.manche.reduce((x, mm) => x + (mm.giri[id] || 0), 0);
  for (let seme = 1; seme <= 2000; seme++) {
    const rnd = mulberry32(1000 + seme);
    const n = 2 + Math.floor(rnd() * 7), m = 1 + Math.floor(rnd() * 5);
    const race = { authority: 'sistema', state: 'idle' };
    let s = nuova({ race, iscritti: Array.from({ length: Math.min(n, 1 + Math.floor(rnd() * n)) }, (_, i) => i + 1), cfg: { manche: m, corsie: n } });
    let aperture = 0;
    const conta = (x) => x.on('aperta', () => { aperture++; });
    conta(s);
    const laps = {};
    const passi = 60 + Math.floor(rnd() * 200);
    for (let i = 0; i < passi; i++) {
      const x = rnd();
      let ev;
      if (x < 0.07) { ev = ST('newrace'); for (const k in laps) delete laps[k]; race.state = 'countdown'; }
      else if (x < 0.1) { ev = ST('countdown'); race.state = 'countdown'; }
      else if (x < 0.15) { ev = ST('running'); race.state = 'running'; }
      else if (x < 0.17) { ev = ST('paused'); race.state = 'paused'; }
      else if (x < 0.21) { ev = ST('finished'); race.state = 'finished'; }
      else if (x < 0.23) { ev = ST('aborted'); race.state = 'aborted'; }
      else if (x < 0.25) ev = PROG(rnd() < 0.5 ? 'time' : 'laps', 25);
      else if (x < 0.27) ev = { type: 'presence', slot: 1 + Math.floor(rnd() * 8) };
      else if (x < 0.28) ev = { type: 'semaforo', luci: 5, accese: 3 };
      else {
        const slot = 1 + Math.floor(rnd() * 9);
        const y = rnd();
        laps[slot] = y < 0.85 ? (laps[slot] || 0) + 1 : y < 0.9 ? 0 : y < 0.95 ? 1 : laps[slot] || 1;
        ev = rnd() < 0.03 ? { type: 'lap', slot, laps: null } : LAP(slot, laps[slot]);
      }
      Object.freeze(ev);
      const volte = rnd() < 0.1 ? 0 : 1 + Math.floor(rnd() * 3);   // perso, o una, due, tre volte
      for (let k = 0; k < volte; k++) s.evento(ev);
      if (rnd() < 0.02) {                                         // ricarica
        const j = JSON.parse(JSON.stringify(s.toJSON()));
        const r = nuova({ race, dati: j, iscritti: s.__stato.iscritti, cfg: { manche: m, corsie: n } });
        eq(r.toJSON(), j, 'seme ' + seme + ': il JSON regge l\'andata e ritorno');
        s = r; conta(s);
      }
      if (rnd() < 0.01) s.scarta();
      if (rnd() < 0.01) s.aggiungi();
      if (rnd() < 0.01 && s.info()) s.correggi(1 + Math.floor(rnd() * 3), 1 + Math.floor(rnd() * n), Math.floor(rnd() * 30));
      if (rnd() < 0.02 && s.info() && s.info().fase === 'finita') s.settore(1 + Math.floor(rnd() * n), Math.floor(rnd() * 100));
      /* le domande non cambiano niente e non lanciano */
      const prima = JSON.stringify(s.toJSON());
      s.vista(); s.traguardo({ tipo: 'giri' }); s.note(); s.foglio(); s.info(); s.vistaAttiva();
      for (let c = 1; c <= 9; c++) s.nome({ slot: c, name: 'x' });
      if (JSON.stringify(s.toJSON()) !== prima) throw new Error('seme ' + seme + ': una domanda ha cambiato la serie');
    }
    const d = s.toJSON();
    if (!d) continue;
    ok(d.manche.length <= d.m, 'seme ' + seme + ': mai più manche di quelle della serie');
    const f = s.foglio();
    for (const p of f.persone) {
      if (p.totale !== giriDi(d, p.id)) throw new Error('seme ' + seme + ': totale ≠ somma');
      for (const c of p.celle) if (c.stato === 'chiusa' && c.corsia !== SERIEDS.corsiaDi(p.id, c.k, d.n)) throw new Error('seme ' + seme + ': corsia sbagliata');
    }
    const v = s.vista();
    if (v) {
      const val = (r) => r.centesimi != null ? r.centesimi : r.totale * 100;
      v.righe.forEach((r, i) => {
        if (i && val(v.righe[i - 1]) < val(r)) throw new Error('seme ' + seme + ': classifica fuori ordine');
        const davanti = v.righe.filter((x) => val(x) > val(r)).length;
        if (r.pos !== davanti + 1) throw new Error('seme ' + seme + ': posizione incoerente col totale');
      });
    }
  }
  ok(true, 'duemila sessioni a caso: nessuna eccezione, invarianti rispettate');
}

/* ==== 14. il motore non si accorge di niente ======================================== */
{
  const serEv = (x) => JSON.stringify(x, (k, v) => (v && v.constructor && v.constructor.name === 'Race' ? '[race]' : v));
  for (let seme = 1; seme <= 30; seme++) {
    const giri = sessione(mulberry32(seme), 4, 3);
    const prova = (conSerie) => {
      let t = 1000;
      const race = new RACE.Race({ now: () => t, mode: 'gp', targetLaps: 5, authority: 'sistema', guidatori: [1, 2, 3, 4] });
      const log = [];
      race.on('*', (nome, e) => log.push(nome + ' ' + serEv(e)));
      const s = conSerie ? nuova({ race, iscritti: [1, 2, 3, 4] }) : null;
      for (const g of giri) for (const ev of g) {
        t += 900;
        Object.freeze(ev);
        race.feed(ev);
        if (s) { s.evento(ev); s.vista(); s.nome(race.guidatori[0]); s.note(); s.traguardo(race.traguardo()); s.foglio(); }
        log.push('vista ' + serEv(race.vista()));
      }
      return log;
    };
    eq(prova(true), prova(false), 'seme ' + seme + ': stessi eventi e stessa vista del motore, con e senza la serie');
  }
}

/* ==== 15. dopo A7: i giri della gara annullata non aprono niente ================== */
{
  for (const kind of ['laps', 'time']) {
    const s = nuova({ cfg: { manche: 6 } });
    dai(s, manche([10, 10, 10, 10, 10, 10], kind));
    dai(s, [A1(kind, 25), A2(), A3()].concat(passaggi([3, 3, 3, 3, 3, 3]), [A7()]));
    s.__ev.length = 0;
    /* un'auto che passa dopo l'annullo (se la centralina lo trasmette): la gara
       annullata continua a contare, 4 dopo 3 */
    dai(s, [[LAP(4, 4)], [LAP(4, 4)], [LAP(4, 5)]]);
    eq([s.info().fase, s.info().chiuse], ['attesa', 1], kind + ': un passaggio dopo A7 non apre una manche');
    eq(s.__ev.map((e) => e[0] + ':' + e[1].k), ['avviso:note.serieDopoAnnullo'], kind + ': un avviso, una volta');
    /* il motore, col programma a tempo in «pratica», riparte a quel passaggio */
    s.__race.state = 'running';
    eq(s.note().map((x) => x.k), ['note.serieAnnullata'], kind + ': sotto la classifica «si rifà», non «Aggiungi una manche»');
    eq(s.vista(), null, kind + ': col motore in gara il tabellone è quello del motore');
    eq(nomeCorsia(s, 1), 'Bruno', kind + ': coi nomi della manche da rifare (Bruno in corsia 1)');
    s.__race.state = 'aborted';
    eq(s.note().map((x) => x.k), ['note.serieAnnullata', 'note.serieTra'], kind + ': motore fermo: «si rifà», e la classifica della serie');
    /* la ricarica non lo dimentica */
    const r = nuova({ cfg: { manche: 6 }, dati: JSON.parse(JSON.stringify(s.toJSON())) });
    ok(!r.scartata, kind + ': ricaricata dopo A7');
    for (const x of [s, r]) {
      dai(x, [[LAP(2, 6)], A1(kind, 25), A2()]);
      eq([x.info().k, x.info().chiuse], [2, 1], kind + (x === r ? ', ricaricata' : '') + ': la partenza rifatta è ancora la manche 2');
      eq(nomeCorsia(x, 1), 'Bruno', kind + (x === r ? ', ricaricata' : '') + ': con le stesse corsie (Bruno in corsia 1)');
      ok(!x.__ev.some((e) => e[0] === 'aperta' && e[1].contaminata), kind + ': nessuna manche fantasma');
      eq(x.toJSON().annullo, undefined, kind + ': alla manche rifatta l\'annullo si dimentica');
    }
  }
  /* dopo A7 un giro PIÙ BASSO di quelli della gara annullata: la centralina ha
     ricominciato (una gara partita senza che la serie la vedesse) */
  const s = nuova({ cfg: { manche: 6 } });
  dai(s, manche([10, 10, 10, 10, 10, 10]));
  dai(s, [A1('time'), A2(), A3()].concat(passaggi([3, 3, 3, 3, 3, 3]), [A7()]));
  dai(s, [[LAP(1, 3)], [LAP(1, 1)]]);
  eq([s.info().fase, s.info().k], ['corre', 2], 'un giro più basso di quelli della gara annullata: la manche 2 è partita');
  eq(s.toJSON().corrente.contaminata, true, 'aperta da un giro più basso: da controllare');
  eq(nomeCorsia(s, 1), 'Bruno', 'con le corsie della manche 2');
  /* A7 durante le luci: niente giri, e nessun passaggio apre la manche fino a A1, A2 o A3 */
  const l = nuova({ cfg: { manche: 6 } });
  dai(l, manche([10, 10, 10, 10, 10, 10]));
  dai(l, [A1('time'), A2(), A7(), [LAP(1, 2)], [LAP(3, 11)]]);
  eq([l.info().fase, l.info().chiuse], ['attesa', 1], 'A7 durante le luci, poi due passaggi: nessuna manche');
  dai(l, [A2()]);
  eq([l.info().fase, l.info().k], ['pronta', 2], 'la apre A2');
}

/* ==== 16. una gara chiusa di cui la serie non ha visto la partenza ================== */
{
  const s = nuova({ cfg: { manche: 6 } });
  dai(s, manche([3, 3, 3, 3, 3, 3]));
  dai(s, [A4(), A4(), A4()]);
  eq(s.__ev.filter((e) => e[0] === 'avviso' && e[1].k === 'note.serieFineNonVista').length, 0, 'le copie di A4: niente');
  /* Disconnetti dopo la manche 1, Connetti quando la gara dopo ha già 4 giri su ogni corsia */
  dai(s, passaggi([9, 9, 9, 9, 9, 8], 4));
  dai(s, [A4(), A4()]);
  const av = s.__ev.filter((e) => e[0] === 'avviso' && e[1].k === 'note.serieFineNonVista');
  eq(av.length, 1, 'A4 dopo dei giri «dopo la fine»: un avviso, una volta');
  eq(av[0][1].p, { i: 2, v: 'C1 9 · C2 9 · C3 9 · C4 9 · C5 9 · C6 8' }, 'quale manche, e i giri visti per corsia');
  eq(s.info().chiuse, 1, 'la serie non la conta da sola (potrebbe essere un\'auto passata dopo la fine)');
  s.__race.state = 'finished';
  eq(s.note().map((x) => x.k), ['note.serieTra', 'note.serieFineNonVista'], 'la riga resta sotto la classifica');
  eq(s.note()[1].p, av[0][1].p, 'con gli stessi giri');
  ok(s.aggiungi(), 'Aggiungi una manche a mano');
  eq(s.note().map((x) => x.k), ['note.serieTra', 'note.serieIncompleta'], 'aggiunta: la riga se ne va (e la manche aggiunta è da controllare)');
  dai(s, [A1('time')]);
  eq(s.info().k, 3, 'e la gara dopo è la manche 3');
  eq(nomeCorsia(s, 1), NOMI[SERIEDS.chiDi(1, 3, 6)], 'con le corsie della manche 3');
  /* la riga se ne va anche alla partenza dopo, senza Aggiungi */
  const t = nuova({ cfg: { manche: 6 } });
  dai(t, manche([3, 3, 3, 3, 3, 3]).concat(passaggi([5, 5, 5, 5, 5, 5], 4), [A4()]));
  t.__race.state = 'finished';
  ok(t.note().some((x) => x.k === 'note.serieFineNonVista'), 'la riga c\'è');
  dai(t, [A1('time')]);
  ok(!t.note().some((x) => x.k === 'note.serieFineNonVista'), 'alla partenza dopo se ne va');
  /* un'auto che passa dopo la fine con lo stesso numero di giri (una copia): niente */
  const c = nuova({ cfg: { manche: 6 } });
  dai(c, manche([3, 3, 3, 3, 3, 3]).concat([[LAP(1, 3)], [LAP(2, 3)], A4()]));
  ok(!c.__ev.some((e) => e[0] === 'avviso' && e[1].k === 'note.serieFineNonVista'), 'copie dell\'ultimo passaggio, poi A4: niente');
}

/* ==== 17. una corsia di una persona che non c'è: nessun nome ======================= */
{
  /* la rosa 1, 2, 3, 5 (il 4 tolto): la serie nasce a 5 corsie, e la persona 4 non c'è */
  const s = nuova({ iscritti: [1, 2, 3, 5] });
  dai(s, [A1('time')]);
  eq(s.info().n, 5, 'cinque corsie (la corsia più alta della rosa)');
  eq([1, 2, 3, 4, 5].map((c) => nomeCorsia(s, c)), ['Anna', 'Bruno', 'Carla', null, 'Elena'],
     'manche 1: la corsia 4 non è di nessuno (null: a video «Corsia 4»), anche se la rosa ricorda un nome');
  dai(s, [A2(), A3(), [LAP(1, 1)], [LAP(4, 1)]]);
  eq(nomeCorsia(s, 4), 'Davide', 'ma se in corsia 4 gira un\'auto, conta (il nome lo dà chi lo chiede: nella pagina solo la rosa)');
  dai(s, [A4()]);
  s.__race.state = 'finished';
  ok(s.foglio().persone.some((p) => p.id === 4), 'e da lì la persona 4 c\'è');
  const r = nuova({ iscritti: [1, 2, 3, 5] });
  dai(r, manche([2, 2, 2, 0, 2]));
  r.__race.state = 'running';
  const k2 = [1, 2, 3, 4, 5].map((c) => SERIEDS.chiDi(c, 2, 5));
  eq([1, 2, 3, 4, 5].map((c) => nomeCorsia(r, c)), k2.map((id) => id === 4 ? null : NOMI[id]),
     'fra le manche col motore in gara: la corsia della persona 4 alla manche 2 senza nome');
  r.__race.state = 'finished';
  eq([1, 2, 3, 4, 5].map((c) => nomeCorsia(r, c)), [1, 2, 3, 4, 5].map((id) => id === 4 ? null : NOMI[id]),
     'motore fermo: i nomi della manche 1, e la corsia 4 senza nome');
  dai(r, [A1('time'), A2(), A3()]);
  const c4 = SERIEDS.corsiaDi(4, 2, 5);
  eq(nomeCorsia(r, c4), null, 'manche 2: la corsia ' + c4 + ' (della persona 4) senza nome');
  dai(r, [[LAP(c4, 1)]]);
  eq(nomeCorsia(r, c4), 'Davide', 'finché non ci gira un\'auto');
}

/* ==== 18. dati salvati e preferenze storte: mai un'eccezione ======================= */
{
  const veleni = [{ toString: 1 }, { valueOf: 1 }, { toString: 1, valueOf: 1 }, [{ toString: 1 }], Object.create(null)];
  for (const x of veleni) {
    let n;
    try { n = SERIEDS.norma({ on: true, corsie: x, manche: x }); } catch (e) { n = 'eccezione: ' + e.message; }
    eq(n, { on: true, corsie: null, manche: null }, 'norma con ' + JSON.stringify(x) + ': i predefiniti, senza eccezioni');
  }
  const rnd = mulberry32(99);
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  const val = (d) => {
    if (d > 3) return pick([0, 1, -1, 2.5, '3', '', null, true, false, 1e9]);
    return pick([
      () => pick([0, 1, 6, 9, 17, -2, '6', null, true, 'x', 1e12, { toString: 1 }, { valueOf: 1 }]),
      () => { const o = {}; const k = Math.floor(rnd() * 5); for (let i = 0; i < k; i++) o[pick(['1', '2', '3', '7', 'giri', 'fase', 'kind', 'value', 'toString', 'valueOf'])] = val(d + 1); return o; },
      () => Array.from({ length: Math.floor(rnd() * 4) }, () => val(d + 1))
    ])();
  };
  let rotte = 0;
  for (let i = 0; i < 20000; i++) {
    const x = { v: pick([1, 1, 1, 2, '1']), n: pick([2, 6, 8, 9, '6', null, { toString: 1 }]), m: pick([1, 6, 16, 17, { valueOf: 1 }]), creata: val(2),
      iscritti: pick([[1, 2, 3], val(1), [null, '2', 99, { toString: 1 }]]), manche: pick([[], val(1), [{ giri: val(1), amano: val(1), programma: val(1) }]]),
      corrente: pick([null, val(1), { fase: pick(['pronta', 'corre', 'x']), giri: val(1), programma: { kind: 'time', value: val(2) } }]),
      settori: val(1), fuori: val(2), abbassata: val(2), annullo: val(1) };
    try {
      const s = nuova({ dati: JSON.parse(JSON.stringify(pick([x, val(0), null])) || 'null'), cfg: SERIEDS.norma({ on: true, corsie: val(2), manche: val(2) }) });
      s.vista(); s.traguardo({ tipo: 'giri' }); s.note(); s.foglio(); s.info(); s.toJSON(); s.nome({ slot: 2, name: 'a' }); s.anteprima();
      s.evento(LAP(2, 3)); s.evento(ST('finished')); s.evento(ST('aborted')); s.evento(LAP(2, 1)); s.vista(); s.foglio();
    } catch (e) { rotte++; if (rotte < 3) console.log('   eccezione: ' + e.message); }
  }
  eq(rotte, 0, 'ventimila serie salvate storte (anche con «toString» e «valueOf» non funzioni): nessuna eccezione');
}

console.log('serie-ds.js: ' + conti + ' controlli, tutti passati');

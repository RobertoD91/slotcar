/* Test della gara a manche (manche.js), senza browser e senza hardware:
 *   node web/cronometro/manche.test.js
 * Come race.test.js: l'orologio lo decidiamo noi, quindi le manche scadono al
 * millisecondo. In fondo, la simulazione vera e il modulo del dongle oXigen
 * coi timer finti, e duemila gare a manche a caso con le loro invarianti.
 * Che il GP e la pratica non cambino lo prova tools/test-motore-gp.js, con e
 * senza questo file caricato. */
"use strict";
const assert = require("assert");
const RACE = require("./race.js");
require("./manche.js");
require("./sistemi/registry.js");
require("./sistemi/semaforo.js");
const SIM = require("./sistemi/sim.js");
const SISTEMI = globalThis.SISTEMI;
const S = RACE.STATE;
const M = RACE.MANCHE;

function eq(a, b, m) { assert.deepStrictEqual(a, b, m); }
function vicino(a, b, m) { assert.ok(Math.abs(a - b) < 1e-9, (m || "") + ": " + a + " invece di " + b); }

/* Una gara a manche con l'orologio finto: il via è a 1000, quindi il tempo di
   gara della manche 1 è c.t − 1000. */
function nuova(opts) {
  const c = { t: 1000 };
  const r = new RACE.Race(Object.assign({ now: () => c.t, mode: "manche",
    manche: { n: 2, durataMs: 60000, intervalloMs: 60000 }, guidatori: [1, 2] }, opts));
  const ev = [];
  r.on("*", (n, d) => { if (n !== "change" && n !== "roster") ev.push([n, d]); });
  return {
    r, c, ev,
    nomi: () => ev.map(([n, d]) => n + (d && d.state ? ":" + d.state : "")),
    di: (n) => ev.filter((x) => x[0] === n).map((x) => x[1])
  };
}
/* un passaggio a un istante preciso (ms dal via della prima manche) */
const a = (x, at, slot, laps, ms) => { x.c.t = 1000 + at; return x.r.feed({ type: "lap", slot, laps, lapMs: ms }); };
const riga = (righe, slot) => righe.find((x) => x.g.slot === slot);
/* feed() di un giro contato torna l'evento 'lap' (ha `prevLaps`); di un «il
   posto c'è» il guidatore; di un giro scartato null. */
const contato = (ret) => !!ret && "prevLaps" in ret;

/* ---------- 11. norma ---------- */
eq(M.norma(), { n: 4, durataMs: 240000, intervalloMs: 60000 }, "di serie: 4 manche da 4 minuti, un minuto fra l'una e l'altra");
eq(M.norma({ n: 0, durataMs: 1000, intervalloMs: -5 }), { n: 4, durataMs: 240000, intervalloMs: 60000 }, "fuori dai limiti: i valori di serie");
eq(M.norma({ n: 13, durataMs: 61 * 60000, intervalloMs: 11 * 60000 }), { n: 4, durataMs: 240000, intervalloMs: 60000 });
eq(M.norma({ n: "1", durataMs: "90000", intervalloMs: "0" }), { n: 1, durataMs: 90000, intervalloMs: 0 },
   "numeri scritti come testo; una manche sola (la gara a tempo); intervallo 0");
eq(M.norma({ n: 12, durataMs: 3600000, intervalloMs: 600000 }), { n: 12, durataMs: 3600000, intervalloMs: 600000 }, "i limiti valgono");
eq(M.norma({ n: 3, durataMs: 45000, intervalloMs: 40000 }), { n: 3, durataMs: 45000, intervalloMs: 40000 }, "nei limiti un valore resta com'è (il passo è dei campi)");
eq(M.norma({ n: 2.5, durataMs: "x" }).n, 4, "un numero di manche non intero non vale");
/* 0.10.1: una preferenza salvata storta non lancia (lanciava, in cima ad
   app.js, e la pagina non partiva con nessun sistema). Solo numeri e testi:
   un oggetto, un booleano, un elenco valgono come mancanti. */
{
  const DFLT = { n: 4, durataMs: 240000, intervalloMs: 60000 };
  const storti = [
    { n: { toString: 1 } }, { durataMs: { valueOf: 1, toString: 1 } }, { intervalloMs: { toString: 1 } },
    { n: Object.create(null) }, { n: [3] }, { n: true, durataMs: [90000], intervalloMs: false },
    { n: Symbol("x") }, { n: 10n }, 5, "ciao", true, [1, 2], null
  ];
  for (const o of storti) {
    let r = null, err = null;
    try { r = M.norma(o); } catch (e) { err = e; }
    assert.ok(!err, "norma non lancia: " + (err && err.message));
    eq(r, DFLT, "i valori di serie");
  }
  eq(M.norma({ n: { toString: 1 }, durataMs: 90000, intervalloMs: "30000" }), { n: 4, durataMs: 90000, intervalloMs: 30000 },
     "il campo storto torna di serie, gli altri restano");
}

/* ---------- modalità e sistemi ---------- */
eq(RACE.MODES.manche.serve, "control");
eq(RACE.modalitaAmmessa("manche", { control: true }), "manche", "la gara a manche coi sistemi che comandano la gara");
eq(RACE.modalitaAmmessa("manche", { control: false, raceState: true }), "gp", "col DS200 no: il GP");
eq(RACE.modalitaAmmessa("pratica", {}), "pratica");
eq(RACE.modalitaAmmessa("pippo", { control: true }), "gp", "un id che non esiste: il GP");
eq(RACE.modalitaAmmessa("toString", { control: true }), "gp", "nemmeno quelli dell'oggetto");
eq(RACE.MODES.gp.opzioni, ["laps"]);
eq(RACE.MODES.manche.opzioni, ["mancheN", "mancheMin", "intervalloMin"]);

/* ---------- 12. ritmo ---------- */
eq(M.ritmo([9000, 7000, 7200, 6900]), 7000, "la mediana degli ultimi tre");
eq(M.ritmo([7000, null, 7400, null]), 7200, "i tempi nulli (i primi passaggi di manche) si saltano; con due, la media");
eq(M.ritmo([null, 7000]), null, "con un tempo solo, niente ritmo");
eq(M.ritmo([]), null);
eq(M.ritmo([6000, 9000]), 7500, "con due tempi, la media");
eq(M.ritmo([6000, 6100, 9000, 6200, 30000]), 9000, "gli ultimi tre: 9000, 6200, 30000");
/* il ritmo si fa sugli intervalli fra i passaggi (lo stesso orologio della
   frazione), saltando i passaggi senza tempo */
eq(M.intervalli({ t: [5000, 12000, 19000, 19000, 30000], ms: [null, 7000, null, 7000, 11000] }), [7000, 0, 11000],
   "il primo (senza tempo) e il giro saltato (senza tempo) si saltano; quello dopo il salto ha 0, e il ritmo lo salta");
eq(M.ritmo(M.intervalli({ t: [5000, 12000, 19000, 19000, 30000], ms: [null, 7000, null, 7000, 11000] })), 9000);
eq(M.intervalli({ t: [], ms: [] }), []);

/* ---------- 13. frazione ---------- */
vicino(M.frazione(60000, 56500, 7000).f, 0.5, "passato 3,5 s prima dello scadere, ritmo 7 s: mezzo giro");
eq(M.frazione(60000, 56500, 7000).incerta, false);
vicino(M.frazione(60000, 53000, 7000).f, 0.99, "esattamente un ritmo: il tetto");
vicino(M.frazione(60000, 20000, 7000).f, 0.99 * 7 / 40, "ferma da 40 s: 0,173, non 0,99");
eq(M.frazione(60000, 20000, 7000).incerta, true, "in ritardo: incerta");
vicino(M.frazione(60000, 53000 - 1e-6, 7000).f, 0.99, "al confine non salta");
eq(M.frazione(60000, 50000, null), { f: 0, incerta: true }, "senza ritmo: 0, incerta");
eq(M.frazione(60000, 60000, 7000), { f: 0, incerta: false }, "passato allo scadere: 0");
vicino(M.frazione(60000, 60500, 7000).f, -500 / 7000, "passato DOPO (nella tolleranza): negativa, il pezzo che mancava");
eq(M.frazione(60000, 60500, 7000).incerta, false);
vicino(M.frazione(0, 10000, 1000).f, -0.99, "mai sotto −TETTO");
eq(M.frazione(60000, 60500, null), { f: 0, incerta: true }, "senza ritmo: 0, incerta, anche dopo");
eq(M.frazione(60000, 53000, 7000).incerta, false, "al confine esatto (un ritmo) non è ancora in ritardo");

/* ---------- 14. stima ---------- */
{
  const s = (o) => M.stima(Object.assign({ giri: 10, ultimo: 56000, ritmo: 7000, fine: 60000 }, o));
  vicino(s({ ora: 57000 }), s({ ora: 59000 }), "fra due passaggi non si muove");
  vicino(s({ ora: 60000 }), 10 + M.frazione(60000, 56000, 7000).f, "allo scadere vale giri + frazione");
  vicino(s({ ora: 70000 }), s({ ora: 60000 }), "dopo lo scadere resta quella dello scadere");
  vicino(s({ ora: 57000 }), 10 + (60000 - 56000) / 7000, "nel giro, la formula di prima: giri + (fine − ultimo) / ritmo");
  const r = (ora) => s({ ultimo: 40000, ora });
  eq(r(50000) < r(48000) && r(48000) < r(47100), true, "in ritardo cala col tempo");
  let su = false, sotto = false, prima = null;
  for (let ora = 40000; ora <= 60000; ora += 37) {
    const v = r(ora);
    if (prima != null && v > prima + 1e-9) su = true;
    if (v < 10) sotto = true;
    prima = v;
  }
  eq([su, sotto], [false, false], "fra due passaggi non cresce mai, e non scende sotto i giri fatti");
  eq(M.stima({ giri: 3, ultimo: 0, ritmo: null, fine: 60000, ora: 1000 }), null, "senza ritmo, niente stima");
}

/* ---------- 15. prima del via ---------- */
{
  const x = nuova({ manche: { n: 3, durataMs: 120000, intervalloMs: 30000 } });
  eq(x.r.traguardo(), { tipo: "tempo", restaMs: 120000, durataMs: 120000, indice: 1, di: 3 }, "la durata intera, manche 1 di 3");
  eq(x.r.vista().nome, "manche");
  eq(x.r.vista().colonne, ["giriManche", "ultimo", "stima", "migliore"], "la manche 1 non ha il totale (è uguale ai giri)");
  eq(x.r.infoManche(), { indice: 1, di: 3, fase: "pronta", prossima: null, durataMs: 120000, intervalloMs: 30000, chiuse: [], incerta: null });
  eq([x.r.scadenza(), x.r.tick(), x.r.pausaSeNascosta()], [null, false, false]);
}

/* ---------- 16. la partenza ---------- */
{
  const x = nuova();
  x.r.command("start");
  const st = x.di("state")[0];
  eq([st.state, st.partenza, st.manche], ["running", true, { indice: 1, di: 2, durataMs: 60000 }], "la partenza porta la manche 1");
  eq(x.r.scadenza(), 1000 + 60000, "scade al via + la durata");
  eq(x.r.pausaSeNascosta(), true, "a pagina nascosta, durante una manche che corre: pausa");
  x.r.mode = "gp"; x.r.targetLaps = 1;
  a(x, 7000, 1, 1, 7000);
  eq([x.r.state, x.r.scadenza(), x.r.traguardo().tipo], [S.RUNNING, 61000, "tempo"],
     "cambiare race.mode dopo il via non tocca la serie: le regole restano quelle della manche");
  eq(x.r.guidatore(1).lastLapMs, null, "il primo passaggio della manche non ha tempo");
  eq(x.di("lap")[0].lapMs, null, "nemmeno nell'evento (la voce lo salta)");
}

/* ---------- 17. lo scadere e la tolleranza ---------- */
{
  const x = nuova();
  x.r.command("start");
  for (let l = 1; l <= 8; l++) { a(x, 7000 * l, 1, l, 7000); a(x, 7000 * l + 300, 2, l, 7000); }
  eq(riga(x.r.vista().righe, 1).stima, 8, "la stima a fine manche, troncata: 8 + 4/7 = 8,57 → 8 (i giri interi allo scadere)");
  x.c.t = 1000 + 59999;
  eq(x.r.tick(), false, "un millisecondo prima: niente");
  x.c.t = 61000;
  eq(x.r.tick(), true, "allo scadere");
  const st = x.di("state").pop();
  eq([x.r.state, st.state, st.scaduta, st.t, x.r.elapsedMs()], [S.BREAK, "break", true, 61000, 60000],
     "fra le manche, con «scaduta», all'istante dello scadere, e l'orologio fermo alla durata");
  eq(x.r.traguardo(), { tipo: "scaduta", indice: 1, di: 2 }, "la cella guida: «Tempo!»");
  eq(x.r.scadenza(), 62000, "la tolleranza: un secondo da quando il motore se n'è accorto");
  eq(x.r.pausaSeNascosta(), false, "fra le manche niente pausa");
  x.c.t = 61500;
  eq(contato(x.r.feed({ type: "lap", slot: 2, laps: 9, lapMs: 7000 })), true, "un giro arrivato a 0,5 s conta");
  x.c.t = 61600;
  eq(contato(x.r.feed({ type: "lap", slot: 2, laps: 10, lapMs: 7000 })), false, "un secondo giro della stessa auto, ancora nella tolleranza, no");
  eq(x.r.guidatore(2).laps, 9);
  eq(x.di("mancheEnd").length, 0, "la manche non è ancora definitiva");
  x.c.t = 62100;
  eq(contato(x.r.feed({ type: "lap", slot: 1, laps: 9, lapMs: 7000 })), false, "a 1,1 s solo «il posto c'è»");
  eq(x.r.guidatore(1).laps, 8);
  const m = x.di("mancheEnd")[0];
  eq([m.indice, m.di, m.ultima, m.t, m.ritardoMs, m.durataMs, m.anticipata, m.interrotta, m.incerta],
     [1, 2, false, 61000, 0, 60000, false, false, null], "mancheEnd dopo la tolleranza");
  eq(m.righe.map((r) => [r.g.slot, r.pos, r.manche]), [[2, 1, { giri: 9, pos: 1 }], [1, 2, { giri: 8, pos: 2 }]]);
  vicino(riga(m.righe, 2).frazione, -500 / 7000,
         "il giro della tolleranza conta, ma chiuso 0,5 s dopo lo scadere: allo scadere mancava mezzo secondo di giro (frazione negativa)");
  vicino(riga(m.righe, 2).totale, 9 - 500 / 7000);
  vicino(riga(m.righe, 1).totale, 8 + 4 / 7, "il totale: giri + frazione");
  vicino(riga(m.righe, 1).distacco.giri, 9 - 500 / 7000 - (8 + 4 / 7));
  eq(riga(m.righe, 1).distacco.stimato, true);
  eq(m.righe.every((r) => r.incerta === false && r.variazione === null), true, "alla prima manche niente ▲▼");
  eq(riga(m.righe, 2).finale, 18, "la proiezione a fine gara: intera, arrotondata (17,86 → 18, non 17)");
  eq(riga(m.righe, 1).finale, 17, "arrotondata (17,14 → 17)");
  eq(x.nomi().filter((n) => n !== "lap" && n !== "lead"), ["state:running", "state:break", "mancheEnd"]);
  eq(x.r.traguardo(), { tipo: "intervallo", restaMs: 61000 + 60000 - 62100, prossima: 2, di: 2 }, "il conto dell'intervallo");
  x.c.t = 61000 + 70000;
  eq(x.r.traguardo().restaMs, 0, "mai sotto zero");
  eq(x.r.vista().nome, "esito");
  eq(x.r.vista().colonne, ["totale", "manche", "finale", "migliore"], "fra le manche l'esito, con la proiezione a fine gara");
  eq(x.r.infoManche().chiuse, [{ indice: 1, durataMs: 60000, anticipata: false, interrotta: false, fineAt: 61000, ritardoMs: 0 }]);
}

/* ---------- 18. il timer in ritardo: niente tolleranza, e da qui una stima ---------- */
{
  const x = nuova();
  x.r.command("start");
  for (let l = 1; l <= 8; l++) a(x, 7000 * l, 1, l, 7000);
  x.c.t = 61000 + 3000;
  x.r.tick();
  const st = x.di("state").filter((e) => e.state === "break");
  eq([st.length, st[0].scaduta, st[0].t], [1, true, 61000], "chiusa allo scadere, non a quando ce ne si è accorti");
  const m = x.di("mancheEnd")[0];
  eq([m.ritardoMs, m.incerta, x.r.elapsedMs()], [3000, "ritardo", 60000], "col ritardo detto, e i totali da qui sono una stima");
  eq(m.righe.every((r) => r.incerta), true, "«~» su tutte le righe");
  eq(contato(x.r.feed({ type: "lap", slot: 1, laps: 9, lapMs: 7000 })), false, "i giri dopo non contano");
  eq(x.r.infoManche().incerta, { motivo: "ritardo", indice: 1 });
  x.r.command("start");
  eq(x.r.vista().righe.every((r) => r.incerta), true, "e restano una stima anche nelle manche dopo");
}
{
  /* Lo scadere visto dal primo giro che arriva dopo (pagina nascosta, nessun
     timer): il giro trova la manche già chiusa. */
  const x = nuova();
  x.r.command("start");
  a(x, 7000, 1, 1, 7000);
  eq(contato(a(x, 64000, 1, 2, 7000)), false, "il passaggio a 4 s dallo scadere non conta");
  eq([x.r.state, x.di("mancheEnd")[0].ritardoMs], [S.BREAK, 4000]);
}

/* ---------- 19. fra le manche ---------- */
{
  const x = nuova({ manche: { n: 3, durataMs: 60000 } });
  x.r.command("start");
  for (let l = 1; l <= 3; l++) a(x, 7000 * l, 1, l, 7000);
  x.c.t = 61000; x.r.tick(); x.c.t = 62001; x.r.tick();
  eq(contato(x.r.feed({ type: "lap", slot: 1, laps: 1, lapMs: 7000 })), false, "un numero più basso fra le manche: il posto c'è");
  eq(contato(x.r.feed({ type: "lap", slot: 1, laps: 4, lapMs: 7000 })), false, "e anche uno più alto");
  eq([x.r.guidatore(1).laps, x.r.elapsedMs(), x.nomi().includes("restart")], [3, 60000, false], "niente restart");
  eq([x.r.command("pause"), x.r.command("resume")], [false, false], "Pausa e Riprendi fra le manche: no");
  eq(x.r.command("stop"), true, "Stop fra le manche chiude la gara");
  eq([x.r.state, x.di("end").length, x.di("mancheEnd").length], [S.FINISHED, 1, 1], "con le manche corse, senza inventarne una");
  const e = x.di("end")[0];
  eq([e.winner.slot, e.standings.map((g) => g.slot), "scaduta" in e], [1, [1, 2], false], "vince il primo; senza «scaduta» (la bandiera suona ora)");
  eq(x.r.traguardo(), { tipo: "vince", guidatore: x.r.guidatore(1) });
  eq(x.r.vista().colonne, ["totale", "manche", "migliore"], "a fine gara niente proiezione");
  eq(x.r.vista().righe.every((r) => r.finale === null), true);
}

/* ---------- 20. la manche 2 col via del sistema (newrace, luci, running) ---------- */
{
  const x = nuova();
  x.r.command("start");
  for (let l = 1; l <= 8; l++) { a(x, 7000 * l, 1, l, 7000); a(x, 7000 * l + 300, 2, l, 7000); }
  x.c.t = 61000; x.r.tick(); x.c.t = 62001; x.r.tick();
  const d1 = x.r.distacco(x.r.guidatore(2), x.r.guidatore(1));
  x.c.t = 90000;
  x.r.feed({ type: "state", state: "newrace" });
  eq([x.r.state, x.r.guidatore(1).laps, x.r.infoManche().chiuse.length, x.r.infoManche().prossima], [S.COUNTDOWN, 8, 1, 2],
     "newrace fra le manche: le luci della manche dopo, senza azzerare");
  eq(x.r.traguardo(), { tipo: "tempo", restaMs: 60000, durataMs: 60000, indice: 2, di: 2 }, "durante le luci, la manche che sta per partire");
  eq(x.r.vista().nome, "esito", "le luci coprono l'esito");
  x.c.t = 95000;
  x.r.feed({ type: "state", state: "running" });
  const st = x.di("state").pop();
  eq([st.state, st.partenza, st.manche], ["running", false, { indice: 2, di: 2, durataMs: 60000 }],
     "la manche 2: per l'orologio una ripresa");
  eq(x.r.elapsedMs(), 60000, "l'orologio riparte da dove si era fermato");
  eq(x.r.scadenza(), 95000 + 60000);
  eq(x.r.vista().colonne, ["giriManche", "totale", "ultimo", "stima", "migliore"], "dalla manche 2 il totale");
  x.c.t = 97000;
  x.r.feed({ type: "lap", slot: 1, laps: 1, lapMs: 7000 });
  eq([x.r.guidatore(1).laps, x.di("lap").pop().lapMs, x.r.guidatore(1).lastLapMs], [9, null, 7000],
     "i giri del sistema da 1, rinumerati; il primo passaggio senza tempo (l'ultimo giro resta quello di prima)");
  x.c.t = 104000;
  x.r.feed({ type: "lap", slot: 1, laps: 2, lapMs: 7000 });
  x.c.t = 104500;
  x.r.feed({ type: "lap", slot: 2, laps: 1, lapMs: 7000 });
  const v = x.r.vista();
  eq(v.righe.map((r) => [r.g.slot, r.giriManche, r.totale]), [[1, 2, 10], [2, 1, 9]], "giri della manche e totale");
  eq(v.righe.map((r) => r.giriPerManche), [[8, 2], [8, 1]], "i giri di ogni manche, quella in corso compresa (per il CSV a metà manche)");
  eq(v.righe[1].distacco, { giri: 1 }, "il distacco continua da una manche all'altra (e conta solo il tempo corso)");
  eq(x.di("riallineo"), [], "i giri da 1 della manche 2 sono la rinumerazione, non un riallineo");
  /* la stima a fine manche, intera: l'auto 1 ha 2 giri della manche, l'ultimo a
     tempo di gara 69 s, ritmo 7 s, la manche finisce a 120 s → 2 + 51/7 = 9,29 */
  eq(v.righe[0].stima, 9, "la stima a fine manche è intera, troncata");
  eq(v.righe[1].stima, 8, "l'auto 2: 1 giro della manche, l'ultimo a 69,5 s → 1 + 50,5 / 7 = 8,2");
  eq(d1, { ms: 300 });
}

/* ---------- 21. «Subito»: Via! fra le manche ---------- */
{
  const x = nuova();
  x.r.command("start");
  a(x, 7000, 1, 1, 7000);
  x.c.t = 61000; x.r.tick(); x.c.t = 62001; x.r.tick();
  x.c.t = 70000;
  eq(x.r.command("start"), true);
  eq([x.r.state, x.r.infoManche().indice, x.r.guidatore(1).laps, x.r.elapsedMs()], [S.RUNNING, 2, 1, 60000],
     "start fra le manche: la manche 2, senza azzerare niente");
}

/* ---------- 22. il conto: le auto restano dove si sono fermate ---------- */
{
  const x = nuova({ manche: { n: 2, durataMs: 60000, intervalloMs: 0 } });
  x.r.command("start");
  [4, 14, 24, 34, 44, 54].forEach((s, i) => a(x, s * 1000, 1, i + 1, i ? 10000 : null));   // a 0,6 del giro allo scadere
  [5, 15, 25, 35, 45, 55].forEach((s, i) => a(x, s * 1000, 2, i + 1, i ? 10000 : null));   // a 0,5
  x.c.t = 61000; x.r.tick(); x.c.t = 62001; x.r.tick();
  const m1 = x.di("mancheEnd")[0];
  vicino(riga(m1.righe, 1).totale, 6.6);
  vicino(riga(m1.righe, 2).totale, 6.5);
  x.c.t = 70000; x.r.command("start");            // la manche 2 riparte da lì: tempo di gara 60 s
  /* l'auto 1 chiude il giro dopo 4 s (il 0,4 che mancava), l'auto 2 dopo 5; il
     sistema riconta da 1, e il tempo che dà al primo passaggio non conta */
  [4, 14, 24, 34, 44, 54].forEach((s, i) => { x.c.t = 70000 + s * 1000; x.r.feed({ type: "lap", slot: 1, laps: i + 1, lapMs: 10000 }); });
  [5, 15, 25, 35, 45, 55].forEach((s, i) => { x.c.t = 70000 + s * 1000; x.r.feed({ type: "lap", slot: 2, laps: i + 1, lapMs: 10000 }); });
  x.c.t = 130000; x.r.tick(); x.c.t = 131001; x.r.tick();
  const e = x.di("end")[0];
  vicino(riga(e.totale, 1).totale, 12.6, "12 passaggi più 0,6: il pezzo di giro fra le manche non si conta due volte (sarebbe 13,2)");
  vicino(riga(e.totale, 2).totale, 12.5);
  eq(e.totale.map((r) => r.g.slot), [1, 2], "l'ordine della generale segue il totale");
  eq(riga(e.totale, 1).giriPerManche, [6, 6]);
  vicino(riga(e.totale, 1).totale, riga(e.totale, 1).giriPerManche.reduce((s, n) => s + n, 0) + riga(e.totale, 1).frazione, "totale = giri delle manche + frazione finale");
  eq(x.r.guidatore(1).bestLapMs, 10000, "il primo passaggio di manche (4 s) non è il migliore");
  eq(x.di("riallineo"), [], "nessun riallineo");
}

/* ---------- 23. l'ultima manche ---------- */
{
  const x = nuova();
  x.r.command("start");
  a(x, 7000, 1, 1, 7000); a(x, 8000, 2, 1, 8000); a(x, 14000, 1, 2, 7000); a(x, 16000, 2, 2, 8000);
  x.c.t = 61000; x.r.tick(); x.c.t = 62001; x.r.tick();
  x.c.t = 70000; x.r.command("start");
  [77000, 85000, 93000].forEach((t, i) => { x.c.t = t; x.r.feed({ type: "lap", slot: 2, laps: i + 1, lapMs: 8000 }); });
  const i0 = x.ev.length;
  x.c.t = 70000 + 60000; x.r.tick();
  eq(x.r.state, S.BREAK, "anche l'ultima manche passa per la tolleranza");
  x.c.t += 1001; x.r.tick();
  eq(x.ev.slice(i0).map(([n, d]) => n + (d && d.state ? ":" + d.state : "")), ["state:break", "state:finished", "mancheEnd", "end"],
     "break, tolleranza, finished, mancheEnd, end: in quest'ordine");
  const m = x.di("mancheEnd")[1], e = x.di("end")[0];
  eq(m.ultima, true);
  eq(Object.keys(e).sort(), ["scaduta", "standings", "t", "totale", "winner"], "end come nel GP, più la generale e «scaduta»");
  eq([e.winner.slot, e.standings.map((g) => g.slot), e.scaduta], [2, [2, 1], true], "vince il primo della generale");
  eq(x.r.traguardo(), { tipo: "vince", guidatore: x.r.guidatore(2) });
  eq(x.r.infoManche().fase, "finita");
}

/* ---------- 24. la pausa sposta lo scadere ---------- */
{
  const x = nuova();
  x.r.command("start");
  x.c.t += 20000;
  eq(x.r.command("pause"), true);
  eq([x.r.scadenza(), x.r.pausaSeNascosta()], [null, false], "in pausa non scade, e non c'è niente da mettere in pausa");
  x.c.t += 100000;
  eq(x.r.tick(), false, "in pausa non scade");
  x.r.command("resume");
  eq(x.r.scadenza(), 1000 + 60000 + 100000, "la ripresa sposta lo scadere di quanto è durata la pausa");
  eq(x.r.traguardo().restaMs, 40000);
}

/* ---------- 25. Stop a metà manche ---------- */
{
  const x = nuova({ manche: { n: 3, durataMs: 60000 } });
  x.r.command("start");
  for (let l = 1; l <= 3; l++) a(x, 7000 * l, 1, l, 7000);
  x.c.t = 1000 + 22000;
  eq(x.r.command("stop"), true);
  eq(x.r.state, S.FINISHED, "Stop a metà manche chiude tutta la gara");
  const m = x.di("mancheEnd")[0];
  eq([m.anticipata, m.durataMs, m.ultima, m.interrotta], [true, 22000, true, false], "la manche si chiude adesso, «anticipata»");
  vicino(riga(m.righe, 1).frazione, 1000 / 7000, "la frazione all'istante dello Stop");
  eq([x.di("end").length, "scaduta" in x.di("end")[0]], [1, false], "un end solo, senza «scaduta»");
  eq(x.nomi().slice(-3), ["state:finished", "mancheEnd", "end"]);
}

/* ---------- 26. Stop durante la tolleranza ---------- */
{
  const x = nuova({ manche: { n: 3, durataMs: 60000 } });
  x.r.command("start");
  a(x, 7000, 1, 1, 7000);
  x.c.t = 61000; x.r.tick();
  x.c.t = 61500;
  eq(x.r.command("stop"), true);
  eq(x.nomi().slice(-4), ["state:break", "mancheEnd", "state:finished", "end"], "prima la manche diventa definitiva, poi la gara finisce");
  eq(x.di("mancheEnd").length, 1);
}

/* ---------- 27. le luci annullate ---------- */
{
  const x = nuova({ manche: { n: 3, durataMs: 60000 } });
  x.r.command("start");
  a(x, 7000, 1, 1, 7000);
  x.c.t = 61000; x.r.tick(); x.c.t = 62001; x.r.tick();
  x.r.feed({ type: "state", state: "newrace" });
  eq(x.r.command("stop"), false, "Stop durante le luci della manche 2 non chiude la gara (lo annulla il sistema)");
  eq(x.r.state, S.COUNTDOWN);
  x.r.feed({ type: "state", state: "aborted" });
  eq([x.r.state, x.r.infoManche().chiuse.length, x.r.infoManche().prossima, x.di("mancheEnd").length],
     [S.BREAK, 1, 2, 1], "si torna all'intervallo: la serie è intatta, nessuna manche in più");
  eq("scaduta" in x.di("state").pop(), false, "senza «scaduta»");
  x.r.feed({ type: "state", state: "newrace" });
  x.c.t = 70000;
  x.r.feed({ type: "state", state: "running" });
  eq([x.r.state, x.r.infoManche().indice], [S.RUNNING, 2], "«Via!» rifà le luci e parte la manche 2");
}
{
  const x = nuova({ manche: { n: 3, durataMs: 60000 } });
  x.r.command("start"); a(x, 7000, 1, 1, 7000); x.c.t = 61000; x.r.tick(); x.c.t = 62001; x.r.tick();
  x.r.feed({ type: "state", state: "newrace" });
  x.r.feed({ type: "state", state: "aborted" });
  eq(x.r.command("stop"), true, "un secondo Stop chiude la gara");
  eq(x.r.state, S.FINISHED);
}
{
  const x = nuova();
  x.r.feed({ type: "state", state: "newrace" });
  x.r.feed({ type: "state", state: "aborted" });
  eq([x.r.state, x.r.serie], [S.ABORTED, null], "alle luci della manche 1: «Interrotta», come nel GP");
}

/* ---------- 28. l'interruzione a metà manche ---------- */
{
  const x = nuova({ manche: { n: 3, durataMs: 60000, intervalloMs: 0 } });
  x.r.command("start");
  for (let l = 1; l <= 8; l++) a(x, 7000 * l, 1, l, 7000);
  x.c.t = 61000; x.r.tick(); x.c.t = 62001; x.r.tick();
  x.c.t = 70000; x.r.command("start");
  x.c.t = 73000; x.r.feed({ type: "lap", slot: 1, laps: 1, lapMs: 7000 });
  x.c.t = 100000;
  x.r.feed({ type: "state", state: "aborted" });
  const m = x.di("mancheEnd")[1];
  eq([x.r.state, m.interrotta, m.durataMs, m.ultima, m.incerta], [S.BREAK, true, 30000, false, null],
     "chiusa a quell'istante, «interrotta»; si resta fra le manche");
  x.c.t = 110000; x.r.command("start");
  eq(x.r.scadenza() - 110000, 60000, "la manche 3 dura la sua durata intera");
  eq(x.r.infoManche().indice, 3);
  x.c.t = 120000;
  x.r.feed({ type: "state", state: "aborted" });
  eq([x.r.state, x.di("mancheEnd")[2].interrotta, x.di("mancheEnd")[2].ultima, x.di("end").length], [S.FINISHED, true, true, 1],
     "interrotta l'ultima: la gara finisce");
  eq(x.di("end")[0].winner.slot, 1);
  /* la proiezione a fine gara, con la manche 2 interrotta (34) */
  const m2 = x.di("mancheEnd")[1];
  eq(riga(m2.righe, 1).finale, Math.round(riga(m2.righe, 1).totale * (90000 + 60000) / 90000), "proiezione: tempo corso 90 s, resta una manche");
  eq(x.di("mancheEnd")[2].righe.every((r) => r.finale === null), true, "dopo l'ultima niente proiezione");
}
{
  /* L'aborted che arriva dopo lo scadere (la pagina torna, la porta risulta
     chiusa): prima si chiude la manche allo scadere, poi fra le manche
     l'interruzione non fa niente. */
  const x = nuova();
  x.r.command("start");
  a(x, 7000, 1, 1, 7000);
  x.c.t = 61000 + 5000;
  x.r.feed({ type: "state", state: "aborted", perso: true });
  const m = x.di("mancheEnd");
  eq([x.r.state, m.length, m[0].interrotta, m[0].ritardoMs, m[0].t], [S.BREAK, 1, false, 5000, 61000],
     "chiusa allo scadere, non «interrotta» all'istante del ritorno");
}
{
  const x = nuova({ manche: { n: 3, durataMs: 60000 } });
  x.r.command("start");
  a(x, 7000, 1, 1, 7000); a(x, 14000, 1, 2, 7000);
  x.c.t = 30000;
  x.r.feed({ type: "state", state: "aborted", perso: true });
  const m = x.di("mancheEnd")[0];
  eq([m.interrotta, m.incerta, m.righe.every((r) => r.incerta)], [true, "perso", true], "col dongle perso i totali sono una stima");
  x.r.command("start");
  eq(x.r.vista().righe.every((r) => r.incerta), true, "anche dopo");
}

/* ---------- 29. Azzera ---------- */
{
  const x = nuova();
  x.r.command("start"); a(x, 7000, 1, 1, 7000);
  x.c.t = 61000; x.r.tick();
  eq(x.r.command("reset"), true);
  eq([x.r.state, x.r.serie, x.r.guidatore(1).laps, x.r.infoManche().fase, x.r.scadenza()], [S.IDLE, null, 0, "pronta", null],
     "Azzera: tutto, serie compresa");
}
{
  const x = nuova();
  x.r.command("start"); a(x, 7000, 1, 1, 7000); x.c.t = 61000; x.r.tick(); x.c.t = 62001; x.r.tick();
  x.r.command("stop");
  x.r.command("newrace");
  eq([x.r.state, x.r.serie, x.r.guidatore(1).laps], [S.COUNTDOWN, null, 0], "a gara finita newrace azzera e butta la serie");
}

/* ---------- 30. giri all'indietro ---------- */
{
  const x = nuova();
  x.r.command("start");
  for (let l = 1; l <= 4; l++) { a(x, 7000 * l, 1, l, 7000); a(x, 7000 * l + 100, 2, l, 7000); }
  const scad = x.r.scadenza();
  a(x, 35000, 2, 1, 7000);                        // il sistema ha ricominciato a contare l'auto 2
  eq([x.r.guidatore(1).laps, x.r.guidatore(2).laps, x.r.scadenza()], [4, 5, scad], "riallineata: conta il giro, lo scadere non si sposta");
  eq(x.di("riallineo")[0], { slot: 2, laps: 1, base: 4 });
  a(x, 42000, 2, 2, 7000);
  eq(x.r.guidatore(2).laps, 6);
  eq(x.nomi().includes("restart"), false, "nessun restart a metà manche");
  x.c.t = 61000; x.r.tick(); x.c.t = 62001; x.r.tick();
  x.r.command("stop");
  const prima = x.r.standings().map((g) => [g.slot, g.laps]);
  eq(x.r.feed({ type: "lap", slot: 1, laps: 1, lapMs: 7000 }), null, "a gara finita un numero più basso: il posto c'è");
  eq([x.r.standings().map((g) => [g.slot, g.laps]), x.r.state], [prima, S.FINISHED], "la classifica finale resta");
}

/* ---------- 31. quando comanda il sistema ---------- */
{
  const x = nuova({ authority: "sistema" });
  x.r.feed({ type: "state", state: "newrace" });
  x.r.feed({ type: "state", state: "running" });
  x.c.t += 120000;
  eq([x.r.serie, x.r.scadenza(), x.r.tick(), x.r.state, x.r.infoManche()], [null, null, false, S.RUNNING, null],
     "nessuna serie, nessuna scadenza: la gara è della centralina");
}

/* ---------- 32. chi entra a metà, chi è tolto e rimesso ---------- */
{
  const x = nuova({ manche: { n: 3, durataMs: 60000, intervalloMs: 0 } });
  x.r.command("start");
  for (let l = 1; l <= 5; l++) a(x, 7000 * l, 2, l, 7000);
  x.r.removeGuidatore(2);
  a(x, 42000, 2, 6, 7000);                       // il sistema continua a contare dal suo numero
  eq(x.r.guidatore(2).laps, 6, "tolto e rimesso alla manche 1: prende i giri del sistema così come arrivano, come nel GP");
  x.c.t = 61000; x.r.tick(); x.c.t = 62001; x.r.tick();
  x.c.t = 70000; x.r.command("start"); x.c.t = 130000; x.r.tick(); x.c.t = 131001; x.r.tick();
  x.c.t = 140000; x.r.command("start");
  x.c.t = 145000; x.r.feed({ type: "lap", slot: 3, laps: 1, lapMs: 7000 });
  x.c.t = 152000; x.r.feed({ type: "lap", slot: 3, laps: 2, lapMs: 7000 });
  x.c.t = 200000; x.r.tick(); x.c.t = 201001; x.r.tick();
  const r3 = riga(x.di("end")[0].totale, 3);
  eq([r3.giri, r3.giriPerManche], [2, [0, 0, 2]], "chi entra alla manche 3: zero in quelle che non ha corso");
  eq(x.di("lap").filter((l) => l.slot === 3).map((l) => l.lapMs), [null, 7000], "e il suo primo passaggio è senza tempo");
}
{
  /* Tolto fra le manche: sparisce dall'esito. */
  const x = nuova();
  x.r.command("start"); a(x, 7000, 1, 1, 7000); a(x, 8000, 2, 1, 8000);
  x.c.t = 61000; x.r.tick(); x.c.t = 62001; x.r.tick();
  x.r.removeGuidatore(1);
  eq(x.r.vista().righe.map((r) => [r.g.slot, r.pos]), [[2, 1]], "tolto: sparisce dalla classifica");
}

/* ---------- 33. parità ---------- */
{
  const x = nuova();
  x.r.command("start");
  a(x, 20000, 1, 1, null); a(x, 10000, 2, 1, null);   // un giro ciascuno: niente ritmo, frazione 0
  x.c.t = 61000; x.r.tick(); x.c.t = 62001; x.r.tick();
  const m = x.di("mancheEnd")[0];
  eq(m.righe.map((r) => r.g.slot), [2, 1], "a pari totale, chi ci è arrivato prima");
  eq(m.righe.map((r) => r.manche.pos), [1, 2], "anche nella manche: chi ha chiuso prima l'ultimo");
  eq(m.righe.every((r) => r.incerta), true, "senza ritmo la frazione è incerta");
}

/* ---------- 35. rientranza ---------- */
for (const dove of ["state", "mancheEnd"]) {
  for (const n of [3, 1]) {
    const x = nuova({ manche: { n, durataMs: 60000 } });
    x.r.on(dove, (e) => { if (dove === "mancheEnd" || e.scaduta) { x.r.tick(); x.r.command("stop"); x.r.tick(); } });
    x.r.command("start");
    a(x, 7000, 1, 1, 7000);
    x.c.t = 61000; x.r.tick(); x.c.t = 62001; x.r.tick();
    eq([x.r.state, x.di("end").length, x.di("mancheEnd").length], [S.FINISHED, 1, 1],
       "Stop dentro '" + dove + "' (" + n + " manche): gara finita, un end, una manche");
  }
}

/* ---------- 38. la tolleranza: chi ha chiuso prima, comandi, ritardi ---------- */
{
  /* Due auto chiudono il giro nella tolleranza, a +0,2 e a +0,8 s: era avanti
     chi l'ha chiuso prima, anche se l'altra ha il giro migliore più veloce. */
  const x = nuova();
  x.r.command("start");
  for (let l = 1; l <= 8; l++) { a(x, 7000 * l - 200, 1, l, 7000); a(x, 6900 * l - 200, 2, l, 6900); }
  x.c.t = 61000; x.r.tick();
  x.c.t = 61200; x.r.feed({ type: "lap", slot: 1, laps: 9, lapMs: 7000 });
  x.c.t = 61800; x.r.feed({ type: "lap", slot: 2, laps: 9, lapMs: 6900 });
  x.c.t = 62500; x.r.tick();
  const m = x.di("mancheEnd")[0];
  eq(m.righe.map((r) => r.g.slot), [1, 2], "la generale: avanti chi ha chiuso prima (non chi ha il migliore)");
  vicino(riga(m.righe, 1).frazione, -200 / 7000, "auto 1: 0,2 s dopo lo scadere");
  vicino(riga(m.righe, 2).frazione, -800 / 6900, "auto 2: 0,8 s dopo");
  eq(m.righe.map((r) => [r.g.slot, r.manche.pos]), [[1, 1], [2, 2]], "anche nella manche: P1 a chi ha chiuso prima");
}
{
  /* Lo stesso, senza un ritmo (un giro solo a testa: la frazione è 0 per tutti
     e due, e i totali sono pari): decide chi ha chiuso prima sull'orologio del
     motore, non il tempo di gara (lì fermo allo scadere) e nemmeno il posto. */
  const x = nuova();
  x.r.command("start");
  x.c.t = 61000; x.r.tick();
  x.c.t = 61300; x.r.feed({ type: "lap", slot: 2, laps: 1, lapMs: null });
  x.c.t = 61700; x.r.feed({ type: "lap", slot: 1, laps: 1, lapMs: null });
  x.c.t = 62400; x.r.tick();
  const m = x.di("mancheEnd")[0];
  eq(m.righe.map((r) => [r.g.slot, r.totale, r.pos, r.manche.pos]), [[2, 1, 1, 1], [1, 1, 2, 2]],
     "a pari totale, nella generale e nella manche: avanti chi ha chiuso prima (l'auto 2, a +0,3 s)");
}
{
  /* Pausa e Riprendi nella tolleranza: rifiutati, e la tolleranza resta. */
  const x = nuova();
  x.r.command("start");
  for (let l = 1; l <= 8; l++) a(x, 7000 * l, 1, l, 7000);
  x.c.t = 61000; x.r.tick();
  x.c.t = 61400;
  eq([x.r.command("pause"), x.r.command("resume")], [false, false], "Pausa e Riprendi nella tolleranza: no");
  eq(x.r.serie.fase, "scade", "e non la chiudono");
  x.r.feed({ type: "state", state: "paused" });
  eq([x.r.state, x.r.serie.fase], [S.BREAK, "scade"], "nemmeno la pausa del sistema");
  x.c.t = 61700;
  eq(contato(x.r.feed({ type: "lap", slot: 1, laps: 9, lapMs: 7000 })), true, "il giro a +0,7 s conta ancora");
}
{
  /* Azzera nella tolleranza dell'ultima manche: niente manche definitiva, niente «Vince». */
  const x = nuova({ manche: { n: 1, durataMs: 60000 } });
  x.r.command("start");
  a(x, 7000, 1, 1, 7000);
  x.c.t = 61000; x.r.tick();
  x.c.t = 61300;
  eq(x.r.command("reset"), true);
  eq([x.r.state, x.r.serie, x.di("end").length, x.di("mancheEnd").length], [S.IDLE, null, 0, 0], "Azzera butta tutto, senza finire la gara");
}
for (const via of ["comando", "sistema"]) {
  /* «Via!» nella tolleranza dell'ultima manche: la gara finisce lì, e il via
     non ne apre una nuova sopra la classifica finale. */
  const x = nuova({ manche: { n: 1, durataMs: 60000 } });
  x.r.command("start");
  for (let l = 1; l <= 8; l++) a(x, 7000 * l, 1, l, 7000);
  x.c.t = 61000; x.r.tick();
  x.c.t = 61300;
  if (via === "comando") eq(x.r.command("start"), false, "start nella tolleranza dell'ultima manche: rifiutato");
  else x.r.feed({ type: "state", state: "newrace" });
  eq([x.r.state, x.r.guidatore(1).laps, x.di("end").length, x.r.traguardo().tipo], [S.FINISHED, 8, 1, "vince"],
     via + ": la gara è finita, con la sua classifica");
  x.c.t = 64000;
  x.r.feed({ type: "state", state: "running" });
  eq([x.r.state, x.r.guidatore(1).laps], [S.FINISHED, 8], via + ": un «In gara» del sistema dopo non apre niente");
  x.c.t = 70000;
  eq(x.r.command("start"), true, "il «Via!» dopo invece sì");
  eq([x.r.state, x.r.guidatore(1).laps, x.r.infoManche().indice, x.r.serie.chiuse.length], [S.RUNNING, 0, 1, 0], "una gara nuova");
}
{
  /* «Via!» nella tolleranza di una manche che non è l'ultima: la chiude e fa
     partire la manche dopo (con «Subito»). */
  const x = nuova();
  x.r.command("start");
  a(x, 7000, 1, 1, 7000); a(x, 14000, 1, 2, 7000);
  x.c.t = 61000; x.r.tick();
  x.c.t = 61300;
  eq(x.r.command("start"), true);
  eq([x.r.state, x.r.infoManche().indice, x.di("mancheEnd").length, x.r.guidatore(1).laps], [S.RUNNING, 2, 1, 2]);
}
{
  /* Lo scadere visto in ritardo, ma entro un secondo: la tolleranza dura un
     secondo da quando il motore se n'è accorto (è lì che parte l'alt). */
  const x = nuova();
  x.r.command("start");
  for (let l = 1; l <= 8; l++) { a(x, 7000 * l, 1, l, 7000); a(x, 7000 * l + 100, 2, l, 7000); }
  x.c.t = 61500; x.r.tick();
  eq([x.r.serie.fase, x.r.scadenza()], ["scade", 62500], "visto a +0,5 s: tolleranza fino a +1,5 s");
  x.c.t = 62400;
  eq(contato(x.r.feed({ type: "lap", slot: 1, laps: 9, lapMs: 7000 })), true, "un giro a +1,4 s conta");
  x.c.t = 62600;
  eq(contato(x.r.feed({ type: "lap", slot: 2, laps: 9, lapMs: 7000 })), false, "uno a +1,6 s no");
}
for (const [ritardo, grazia] of [[1000, true], [1001, false]]) {
  const x = nuova();
  x.r.command("start");
  a(x, 7000, 1, 1, 7000);
  x.c.t = 61000 + ritardo; x.r.tick();
  eq([x.r.serie.fase === "scade", x.di("mancheEnd").length ? x.di("mancheEnd")[0].incerta : null],
     [grazia, grazia ? null : "ritardo"], "scadere visto con " + ritardo + " ms di ritardo: " + (grazia ? "la tolleranza c'è" : "niente tolleranza, e una stima"));
}
{
  /* La pagina nascosta subito dopo lo scadere, prima del timer: la manche si
     chiude lì, e niente pausa. */
  const x = nuova();
  x.r.command("start");
  x.c.t = 61010;
  eq([x.r.pausaSeNascosta(), x.r.state, x.r.serie.fase], [false, S.BREAK, "scade"]);
}
{
  /* Stop dopo lo scadere, prima che il motore se ne accorga: vale lo scadere
     (la manche intera), non uno Stop a metà. */
  const x = nuova();
  x.r.command("start");
  a(x, 7000, 1, 1, 7000);
  x.c.t = 61300;
  eq(x.r.command("stop"), true);
  const m = x.di("mancheEnd")[0];
  eq([m.anticipata, m.durataMs, m.ritardoMs, x.r.state, x.r.elapsedMs()], [false, 60000, 300, S.FINISHED, 60000]);
}

/* ---------- 39. fra le manche: pause del sistema, ▲▼, chi vince, una gara nuova ---------- */
{
  /* Una pausa del sistema fra le manche non sposta l'orologio. */
  const x = nuova();
  x.r.command("start");
  a(x, 7000, 1, 1, 7000);
  x.c.t = 61000; x.r.tick(); x.c.t = 62001; x.r.tick();
  x.c.t = 63000; x.r.feed({ type: "state", state: "paused" });
  x.c.t = 90000; x.r.feed({ type: "state", state: "resumed" });
  eq([x.r.state, x.r.elapsedMs()], [S.BREAK, 60000], "fra le manche «paused» e «resumed» non contano");
  x.c.t = 100000; x.r.command("start");
  eq([x.r.elapsedMs(), x.r.scadenza()], [60000, 160000], "la manche 2 dura la sua durata intera");
}
{
  /* ▲▼: l'auto 2 sorpassa l'auto 1 fra la manche 1 e la 2. */
  const x = nuova({ manche: { n: 3, durataMs: 60000, intervalloMs: 0 } });
  x.r.command("start");
  for (let l = 1; l <= 8; l++) { a(x, 7000 * l, 1, l, 7000); a(x, 7300 * l, 2, l, 7300); }
  x.c.t = 61000; x.r.tick(); x.c.t = 62001; x.r.tick();
  eq(x.di("mancheEnd")[0].righe.map((r) => r.g.slot), [1, 2]);
  x.c.t = 70000; x.r.command("start");
  for (let l = 1; l <= 9; l++) { x.c.t = 70000 + 6500 * l; x.r.feed({ type: "lap", slot: 2, laps: l, lapMs: 6500 }); }
  for (let l = 1; l <= 7; l++) { x.c.t = 70000 + 8000 * l; x.r.feed({ type: "lap", slot: 1, laps: l, lapMs: 8000 }); }
  x.c.t = 130000; x.r.tick(); x.c.t = 131001; x.r.tick();
  const m = x.di("mancheEnd")[1];
  eq(m.righe.map((r) => [r.g.slot, r.variazione]), [[2, 1], [1, -1]], "chi guadagna una posizione ha +1, chi la perde −1");
}
{
  /* Stop subito dopo il via, senza un giro: nessun vincitore. */
  const x = nuova();
  x.r.command("start");
  x.c.t = 3000;
  x.r.command("stop");
  eq([x.di("end")[0].winner, x.r.traguardo()], [null, { tipo: "finita" }], "senza giri non vince nessuno");
}
{
  /* Una serie è una gara nuova anche se si arriva «In gara» senza un «Via!»
     (dopo un'interruzione): la classifica di prima non resta. */
  const x = nuova({ mode: "gp", targetLaps: 50 });
  x.r.command("start");
  for (let l = 1; l <= 5; l++) a(x, 7000 * l, 1, l, 7000);
  x.r.feed({ type: "state", state: "aborted" });
  x.r.mode = "manche";
  x.c.t = 60000;
  x.r.feed({ type: "state", state: "running" });
  eq([x.r.state, !!x.r.serie, x.r.guidatore(1).laps], [S.RUNNING, true, 0], "la serie nasce con la classifica a zero");
}
{
  /* Tolto e rimesso alla manche 2: il sistema conta dal suo numero (3 → 4), e
     il rimesso prende quello, non quello + i giri del guidatore di prima. */
  const x = nuova({ manche: { n: 3, durataMs: 60000, intervalloMs: 0 } });
  x.r.command("start");
  for (let l = 1; l <= 8; l++) a(x, 7000 * l, 2, l, 7000);
  x.c.t = 61000; x.r.tick(); x.c.t = 62001; x.r.tick();
  x.c.t = 70000; x.r.command("start");
  for (let l = 1; l <= 3; l++) { x.c.t = 70000 + 7000 * l; x.r.feed({ type: "lap", slot: 2, laps: l, lapMs: 7000 }); }
  eq(x.r.guidatore(2).laps, 11);
  x.r.removeGuidatore(2);
  x.c.t = 98000; x.r.feed({ type: "lap", slot: 2, laps: 4, lapMs: 7000 });
  eq(x.r.guidatore(2).laps, 4, "il rimesso: 4, non 12");
}

/* ---------- 40. le auto mosse fra una manche e l'altra: la stima comincia dalla manche dopo ---------- */
for (const come of ["segnaIncerta", "perso nelle luci"]) {
  const x = nuova({ manche: { n: 3, durataMs: 60000, intervalloMs: 0 } });
  x.r.command("start");
  for (let l = 1; l <= 8; l++) a(x, 7000 * l, 1, l, 7000);
  x.c.t = 61000; x.r.tick(); x.c.t = 62001; x.r.tick();
  if (come === "segnaIncerta") eq(x.r.segnaIncerta("perso"), true);
  else { x.r.feed({ type: "state", state: "newrace" }); x.r.feed({ type: "state", state: "aborted", perso: true }); }
  eq([x.r.state, x.r.infoManche().incerta], [S.BREAK, { motivo: "perso", indice: 2 }], come + ": da qui una stima, dalla manche 2");
  eq(riga(x.r.vista().righe, 1).incerta, false, come + ": l'esito della manche 1 resta a posto");
  x.c.t = 70000; x.r.command("start");
  eq(x.r.vista().righe.every((r) => r.incerta), true, come + ": la manche 2 è una stima");
  x.c.t = 130000; x.r.tick(); x.c.t = 131001; x.r.tick();
  eq(x.di("mancheEnd").map((m) => m.incerta), [null, "perso"], come + ": nella manche 1 no, nella 2 sì");
}

/* ---------- 41. il ritmo segue l'orologio dei passaggi, non i tempi del sistema ---------- */
{
  /* La simulazione a 5× manda tempi cinque volte più lunghi del tempo che passa
     fra due passaggi: frazione e stima seguono i passaggi. */
  const x = nuova();
  x.r.command("start");
  for (let l = 1; l <= 11; l++) a(x, 1000 + 2000 * (l - 1), 1, l, 10000);   // l'11° a 21 s
  eq(riga(x.r.vista().righe, 1).stima, 30, "stima a 21 s: 11 giri + 39 s / 2 s = 30,5 → 30 (col tempo del sistema: 14)");
  for (let l = 12; l <= 30; l++) a(x, 1000 + 2000 * (l - 1), 1, l, 10000);  // il 30° a 59 s
  x.c.t = 61000; x.r.tick(); x.c.t = 62001; x.r.tick();
  vicino(riga(x.di("mancheEnd")[0].righe, 1).frazione, 0.5, "allo scadere a metà del giro di 2 s");
}

/* ---------- la pagina nascosta: la pausa automatica la chiede l'interfaccia ---------- */
{
  const gp = new RACE.Race({ mode: "gp", targetLaps: 5 });
  gp.command("start");
  eq(gp.pausaSeNascosta(), false, "nel GP la pagina nascosta non mette in pausa");
  const pr = new RACE.Race({ mode: "pratica" });
  pr.command("start");
  eq(pr.pausaSeNascosta(), false, "nemmeno in pratica");
  const x = nuova();
  eq(x.r.segnaIncerta("nonFermate"), false, "prima del via non c'è niente da segnare");
  x.r.command("start");
  eq(x.r.segnaIncerta("nonFermate"), true);
  eq(x.r.infoManche().incerta, { motivo: "nonFermate", indice: 1 }, "l'alt o la pausa non partiti: da qui una stima");
}

/* ---------- 36. la simulazione vera, coi timer finti ---------- */
function timerGlobaliFinti(t0) {
  let ora = t0, id = 0, q = [];
  const salva = { st: globalThis.setTimeout, ct: globalThis.clearTimeout, now: Date.now };
  globalThis.setTimeout = (f, ms) => { const h = ++id; q.push({ at: ora + Math.max(0, ms || 0), f, h }); return h; };
  globalThis.clearTimeout = (h) => { q = q.filter((x) => x.h !== h); };
  Date.now = () => ora;
  return {
    avanza(ms) {
      const fine = ora + ms;
      for (;;) { q.sort((x, y) => x.at - y.at || x.h - y.h); const x = q[0]; if (!x || x.at > fine) break; q.shift(); ora = x.at; x.f(); }
      ora = fine;
    },
    get ora() { return ora; },
    /* il browser fermo per `ms` (la pagina nascosta): l'ora salta avanti, e i
       timer in coda arrivano tutti in ritardo, al risveglio */
    salta(ms) { ora += ms; q.forEach((x) => { x.at = Math.max(x.at, ora); }); },
    ripristina() { globalThis.setTimeout = salva.st; globalThis.clearTimeout = salva.ct; Date.now = salva.now; }
  };
}
/* La colla che metterà app.js, ridotta all'osso, senza regole: un timer solo
   puntato a scadenza() (riarmato a ogni stato e dopo ogni tick), `halt` allo
   scadere, `stop` alla fine. Con `timer: false` lo scadere lo scopre il primo
   giro che arriva, cioè il feed() dentro il ciclo della simulazione. */
function colla(race, sistema, o) {
  let h = null;
  const arma = () => {
    clearTimeout(h); h = null;
    const s = race.scadenza();
    if (s != null && o.timer !== false) h = setTimeout(() => { h = null; race.tick(); arma(); }, Math.max(0, s - Date.now()) + 5);
  };
  race.on("state", (e) => { if (e.scaduta) sistema.command("halt"); arma(); });
  race.on("end", () => sistema.command("stop"));
  sistema.on("event", (ev) => { if (ev.type !== "semaforo") race.feed(ev); });
}
{
  const T = timerGlobaliFinti(1e9);
  try {
    for (const timer of [true, false]) {
      const s = SISTEMI.create("sim", { values: { seed: 11, speed: 1, semaforo: "f1" }, cars: 3, settings: {} });
      const race = new RACE.Race({ now: () => Date.now(), mode: "manche", manche: { n: 3, durataMs: 60000, intervalloMs: 30000 } });
      const verdi = [], fermi = [];
      let riallinei = 0;
      race.on("riallineo", () => { riallinei++; });
      colla(race, s, { timer });
      /* dopo la colla: quando arriva qui, l'halt è già partito */
      race.on("state", (e) => { if (e.manche) verdi.push(Date.now()); if (e.scaduta) fermi.push(s._fermo); });
      const sistemaEv = [];
      s.on("event", (ev) => sistemaEv.push({ t: Date.now(), ev }));
      s.connect();
      for (let m = 1; m <= 3; m++) {
        eq(s.command("start"), true);
        T.avanza(7000 + 60000 + 8000);
        race.tick();                               // il disegno guarda l'ora (requestAnimationFrame)
        eq(race.state, m < 3 ? S.BREAK : S.FINISHED, (timer ? "col timer" : "dal giro") + ": manche " + m + " chiusa");
        eq(race.serie.fase, m < 3 ? "chiusa" : "finita");
        if (m === 1) {
          const n = sistemaEv.length;
          s.disconnect();
          eq(sistemaEv.slice(n).some((x) => x.ev.state === "aborted"), false, "Disconnetti fra le manche: nessun aborted");
          eq(race.state, S.BREAK);
          s.connect();
          /* la ricollegata ha perso il piano (è come un'istanza nuova): da qui ripartono dalla griglia */
        }
      }
      eq(fermi.every((f) => f === true), true, (timer ? "col timer" : "dal giro") + ": allo scadere la simulazione si ferma (halt)");
      if (!timer) {
        /* lo scadere l'ha visto un giro: l'halt è partito da DENTRO il ciclo dei
           giri, e dopo non è arrivato più niente fino al «Via!» */
        const e1 = race.serie.chiuse[0];
        const dopo = sistemaEv.filter((x) => x.ev.type === "lap" && x.t > e1.fineAt && x.t < verdi[1]);
        eq(dopo.length, 1, "dal giro: un giro solo dopo lo scadere (quello che l'ha scoperto), poi la pista finta è ferma");
      }
      eq(race.serie.chiuse.length, 3);
      eq(riallinei, 0, (timer ? "col timer" : "dal giro") + ": nessun riallineo (la simulazione riconta da 1 a ogni partenza)");
    }
    /* Dopo halt e Via! si riparte da dove si era: il primo passaggio arriva
       prima di un giro intero dal verde, coi giri da 1; e la manche 2 non è la
       manche 1 rifatta. */
    {
      const s = SISTEMI.create("sim", { values: { seed: 23, speed: 1, semaforo: 3 }, cars: 3, settings: {} });
      const race = new RACE.Race({ now: () => Date.now(), mode: "manche", manche: { n: 2, durataMs: 60000, intervalloMs: 0 } });
      colla(race, s, { timer: true });
      const evs = [], verdi = [];
      s.on("event", (ev) => evs.push({ t: Date.now(), ev }));
      race.on("state", (e) => { if (e.manche) verdi.push(Date.now()); });
      s.connect();
      s.command("start"); T.avanza(3000 + 60000 + 2000);
      s.command("start"); T.avanza(3000 + 30000);
      const dopo = evs.filter((x) => x.ev.type === "lap" && x.t > verdi[1]);
      for (const slot of [1, 2, 3]) {
        const primo = dopo.find((x) => x.ev.slot === slot);
        eq(primo.ev.laps, 1, "posto " + slot + ": dopo l'halt i giri del sistema ricominciano da 1");
        eq(primo.t - verdi[1] < primo.ev.lapMs, true, "posto " + slot + ": il primo passaggio arriva prima di un giro intero (" + (primo.t - verdi[1]) + " < " + primo.ev.lapMs + ")");
      }
      const tempi = (k) => evs.filter((x) => x.ev.type === "lap" && x.ev.slot === 1 && (k === 1 ? x.t < verdi[1] : x.t > verdi[1])).map((x) => x.ev.lapMs).slice(0, 4);
      assert.notDeepStrictEqual(tempi(2), tempi(1), "la manche 2 non è uguale alla manche 1");
      eq(race.guidatore(1).laps, race.serie.chiuse[0].giri.get(race.guidatore(1)) + race.vista().righe.find((r) => r.g.slot === 1).giriManche,
         "i giri della manche 2 si sommano a quelli della 1");
    }
    /* Una serie più lunga del piano (3 manche da 10 minuti, il piano basta per
       una ventina): giri fino alla fine. */
    {
      const s = SISTEMI.create("sim", { values: { seed: 7, speed: 1, semaforo: 0 }, cars: 4, settings: {} });
      const race = new RACE.Race({ now: () => Date.now(), mode: "manche", manche: { n: 3, durataMs: 600000, intervalloMs: 0 } });
      colla(race, s, { timer: true });
      const giri = [];
      race.on("lap", (e) => giri.push({ g: race.elapsedMs(), slot: e.slot }));
      s.connect();
      for (let m = 1; m <= 3; m++) { race.command("start"); s.command("start"); T.avanza(600000 + 2000); }
      eq(race.state, S.FINISHED);
      for (const slot of [1, 2, 3, 4]) {
        eq(giri.some((x) => x.slot === slot && x.g > 1740000), true, "posto " + slot + ": ci sono giri nell'ultimo minuto della manche 3");
      }
      eq(s._pezzi > 0, true, "il piano si è allungato");
    }
  } finally { T.ripristina(); }
}

/* ---------- la simulazione ferma a cavallo dello scadere ---------- */
{
  /* La pagina ferma 20 s a cavallo dello scadere: all'alt i giri che le auto
     finte hanno fatto intanto sono fatti, e al «Via!» dopo non arrivano tutti
     insieme. */
  const T = timerGlobaliFinti(7e8);
  try {
    const s = SISTEMI.create("sim", { values: { seed: 3, speed: 1, semaforo: 0 }, cars: 3, settings: {} });
    const race = new RACE.Race({ now: () => Date.now(), mode: "manche", manche: { n: 2, durataMs: 60000, intervalloMs: 0 } });
    colla(race, s, { timer: true });
    const evs = [];
    s.on("event", (ev) => evs.push({ t: Date.now(), ev }));
    s.connect();
    race.command("start"); s.command("start");
    T.avanza(50000);
    T.salta(20000);                                // la pagina ferma da 50 a 70 s
    T.avanza(1000);
    eq([race.state, race.infoManche().incerta && race.infoManche().incerta.motivo], [S.BREAK, "ritardo"]);
    T.avanza(10000);
    race.command("start"); s.command("start");
    const t0 = Date.now();
    T.avanza(50);
    eq(evs.filter((x) => x.ev.type === "lap" && x.t >= t0).length, 0, "al via della manche 2 niente ondata di giri vecchi");
    T.avanza(9000);
    const primi = evs.filter((x) => x.ev.type === "lap" && x.t >= t0);
    eq([1, 2, 3].every((k) => primi.find((x) => x.ev.slot === k).ev.laps === 1), true, "e i giri ripartono da 1");
  } finally { T.ripristina(); }
}

/* ---------- la simulazione ferma poco prima dello scadere: i giri arrivano dopo l'alt ---------- */
{
  /* La pagina ferma da poco prima dello scadere a poco dopo (meno di un
     secondo di ritardo: la tolleranza c'è). I giri che le auto finte hanno
     fatto nel frattempo, PRIMA dello scadere, contano: la simulazione li manda
     subito dopo l'alt, come la pista vera manda i dati rimasti indietro, e il
     motore ne prende uno per auto nella tolleranza. Prima l'alt li buttava in
     silenzio, senza «~». */
  const T = timerGlobaliFinti(6e8);
  try {
    const s = SISTEMI.create("sim", { values: { seed: 9, speed: 1, semaforo: 0 }, cars: 4, settings: {} });
    const race = new RACE.Race({ now: () => Date.now(), mode: "manche", manche: { n: 2, durataMs: 60000, intervalloMs: 0 } });
    colla(race, s, { timer: true });
    s.connect();
    race.command("start"); s.command("start");
    const t0 = Date.now();
    const piano = SIM.plan(s.settings).events.filter((e) => e.ev.type === "lap");
    /* un giro poco prima dello scadere: la pagina si ferma 50 ms prima */
    const giro = piano.find((e) => e.at > 59000 && e.at < 59800);
    eq(!!giro, true, "c'è un giro nell'ultimo secondo della manche (seme 9)");
    T.avanza(giro.at - 50);
    T.salta(60000 + 400 - (giro.at - 50));         // ferma fino a 0,4 s dopo lo scadere
    T.avanza(2000);
    eq([race.state, race.serie.fase, race.infoManche().incerta], [S.BREAK, "chiusa", null], "manche chiusa nella tolleranza, senza «~»");
    for (const slot of [1, 2, 3, 4]) {
      const dovuti = piano.filter((e) => e.ev.slot === slot && t0 + e.at <= t0 + 60000).length;
      eq(race.guidatore(slot).laps >= dovuti, true,
         "posto " + slot + ": i giri fatti prima dello scadere contano tutti (" + race.guidatore(slot).laps + " ≥ " + dovuti + ")");
    }
    eq(race.guidatore(giro.ev.slot).laps, giro.ev.laps, "il giro dell'ultimo secondo, arrivato dopo l'alt, c'è");
    /* e alla manche dopo i giri ripartono da 1, senza ondata */
    const evs = [];
    s.on("event", (ev) => evs.push({ t: Date.now(), ev }));
    race.command("start"); s.command("start");
    const t1 = Date.now();
    T.avanza(50);
    eq(evs.filter((x) => x.ev.type === "lap").length, 0, "al via della manche 2 niente ondata di giri vecchi");
    T.avanza(9000);
    const primi = evs.filter((x) => x.ev.type === "lap" && x.t >= t1);
    eq([1, 2, 3, 4].every((k) => primi.find((x) => x.ev.slot === k).ev.laps === 1), true, "e i giri del sistema ripartono da 1");
  } finally { T.ripristina(); }
}

/* ---------- il piano della simulazione che si allunga ---------- */
{
  const T = timerGlobaliFinti(5e8);
  try {
    const s = SISTEMI.create("sim", { values: { seed: 5, speed: 1, semaforo: 0 }, cars: 2, settings: { maxLaps: 4 } });
    const evs = [];
    s.on("event", (ev) => evs.push({ t: Date.now(), ev }));
    s.connect(); evs.length = 0;
    s.command("start");
    T.avanza(5 * 60000);
    const piano = SIM.plan(s.settings).events;
    const ultimo = {};
    piano.forEach((e) => { if (e.ev.type === "lap") ultimo[e.ev.slot] = e.at; });
    const k = piano.filter((e) => e.at <= Math.min(...Object.values(ultimo))).length;
    eq(evs.slice(1, 1 + k).map((x) => x.ev), piano.slice(0, k).map((e) => e.ev), "fino a quando la prima auto è in fondo, il piano di sempre");
    for (const slot of [1, 2]) {
      const l = evs.filter((x) => x.ev.type === "lap" && x.ev.slot === slot);
      eq(l.every((x, i) => x.ev.laps === i + 1), true, "posto " + slot + ": i giri continuano senza buchi");
      eq(l.every((x, i) => i === 0 || x.t > l[i - 1].t), true, "posto " + slot + ": in ordine di tempo");
      eq(l.length > 30, true, "posto " + slot + ": cinque minuti di giri (" + l.length + ")");
    }
    const t0 = evs[0].t;
    eq(evs.every((x) => x.ev.type !== "lap" || x.t - t0 <= 5 * 60000), true);
    /* un timer arrivato molto in ritardo (la pagina ferma): le auto finte non
       recuperano tutto in un colpo */
    const s2 = SISTEMI.create("sim", { values: { seed: 5, speed: 1, semaforo: 0 }, cars: 2, settings: { maxLaps: 4 } });
    const e2 = [];
    s2.on("event", (ev) => e2.push({ t: Date.now(), ev }));
    s2.command("start");
    T.salta(3600000);                              // il primo timer arriva fra un'ora
    const salta = T.ora;
    T.avanza(0);
    const nell = e2.filter((x) => x.ev.type === "lap" && x.t === salta).length;
    eq(nell, 8, "il ritardo consegna il piano rimasto (4 giri per auto), non un'ora di giri");
    T.avanza(60000);
    eq(e2.filter((x) => x.ev.type === "lap" && x.t > salta).length > 8, true, "e poi le auto finte continuano da adesso");
    /* la benzina continua da un pezzo all'altro: cala di 6 a giro, e torna piena
       solo con un pit */
    const s3 = SISTEMI.create("sim", { values: { seed: 5, speed: 1, semaforo: 0 }, cars: 2, settings: { maxLaps: 4 } });
    const e3 = [];
    s3.on("event", (ev) => { if (ev.type === "telemetry" && ev.slot === 1) e3.push(ev); });
    s3.command("start");
    T.avanza(5 * 60000);
    eq(e3.length > 12, true);
    eq(e3.every((x, i) => i === 0 || x.pit || x.fuel === e3[i - 1].fuel - 6), true,
       "la benzina non torna piena al cambio di pezzo: " + e3.slice(0, 12).map((x) => x.fuel + (x.pit ? "P" : "")).join(" "));
    s3.command("stop");
  } finally { T.ripristina(); }
}

/* ---------- 36b. oXigen col modulo del dongle vero e una porta finta ---------- */
(async () => {
  globalThis.I18N = { t: (k) => k };
  const OX = require("../oxigen/dongle.js");
  require("./sistemi/oxigen.js");
  const OXS = globalThis.SIS_OXIGEN;
  const rec = ({ id, laps = 0, cnt = 0 }) => [0x80 | 0x80, id, (cnt >> 8) & 255, cnt & 255, 0, laps & 255, (laps >> 8) & 255, 0xa8, 0x12, 0, 0, 0, 0];
  let ctl = null;
  const porta = {
    async open() {}, async close() {}, async setSignals() {},
    getInfo() { return { usbVendorId: OX.VID, usbProductId: OX.PID }; },
    writable: { getWriter: () => ({ async write() {}, releaseLock() {} }) },
    readable: new ReadableStream({ start(c) { ctl = c; } })
  };
  const asp = () => new Promise((r) => setImmediate(r));
  const arriva = async (b) => { ctl.enqueue(new Uint8Array(b)); for (let i = 0; i < 4; i++) await asp(); };
  globalThis.Seriale = { via: "serial", richiedi: async () => porta };

  /* ⚠️ I casi di questo blocco sono quelli della 0.10.1, così come sono: lì fra le
     manche si usava STOP, che dalla versione dopo è l'opzione «Fra le manche:
     Stop (come prima)». L'unica cosa aggiunta è l'opzione. La strada di serie,
     la PAUSA, ha il suo blocco più sotto (36c). */
  const s = OXS.def.create({ values: { semaforo: 2, fine: "free", fraManche: "stop" } });
  const raw = [];
  s.on("raw", (x) => raw.push(x));
  const pronto = s.connect();
  await asp();
  await arriva([4, 15, 0, 0, 0]);
  await pronto;
  eq(s.pronto(), true, "dongle agganciato");

  const T = timerGlobaliFinti(Date.now());
  try {
    const race = new RACE.Race({ now: () => Date.now(), mode: "manche", manche: { n: 4, durataMs: 30000 } });
    colla(race, s, { timer: true });
    s.command("start");                         // STOP, luci, GARA allo spegnimento
    T.avanza(2000);
    eq([race.state, s.sess.st, s.inGara], [S.RUNNING, OX.ST.RUN, true], "la manche 1 corre");
    await arriva([...rec({ id: 1 }), ...rec({ id: 2 })]);       // il primo dato: il punto di partenza
    for (let l = 1; l <= 4; l++) {
      T.avanza(7000); await arriva(rec({ id: 1, laps: l, cnt: 695 }));
      T.avanza(200); await arriva(rec({ id: 2, laps: l, cnt: 695 }));
    }
    eq([race.guidatore(1).laps, race.guidatore(2).laps], [4, 4]);
    let riallinei = 0;
    race.on("riallineo", () => { riallinei++; });
    T.avanza(30000 - 4 * 7200 + 10);            // scade (il timer arriva 5 ms dopo)
    eq([race.state, s.sess.st, s.inGara], [S.BREAK, OX.ST.STOP, false], "allo scadere STOP, anche con «A fine gara: Gara libera»");
    eq([s.command("pause"), s.command("resume"), s.sess.st], [false, false, OX.ST.STOP],
       "fra le manche Pausa e Riprendi non partono: Riprendi rimetterebbe le auto in GARA");
    T.avanza(490);
    await arriva(rec({ id: 1, laps: 5, cnt: 695 }));
    eq(race.guidatore(1).laps, 5, "un giro consegnato 0,5 s dopo l'alt arriva al motore e conta (la tolleranza)");
    T.avanza(300);
    await arriva(rec({ id: 2, laps: 5, cnt: 695 }));
    eq(race.guidatore(2).laps, 4, "uno a 0,8 s lo scarta già il modulo del dongle, anche se il motore lo prenderebbe");
    eq(raw.some((x) => /lapDrop/.test(x)), true, "e lo dice nel registro («Stop»)");
    T.avanza(2000);
    eq(race.infoManche().fase, "chiusa");
    /* la manche 2: «Via!» di nuovo (STOP, luci, GARA), il dongle riparte da 0 e
       il motore rinumera */
    s.command("start");
    T.avanza(2000);
    eq([race.state, race.infoManche().indice, s.sess.st], [S.RUNNING, 2, OX.ST.RUN]);
    const n0 = raw.length;
    await arriva([...rec({ id: 1, laps: 0 }), ...rec({ id: 2, laps: 0 })]);   // il dongle ha azzerato
    eq(raw.slice(n0).some((x) => /rifDopoVia/.test(x)), false, "il primo dato dopo il verde con 0 giri: niente da dire");
    T.avanza(3000); await arriva(rec({ id: 1, laps: 1, cnt: 695 }));
    eq([race.guidatore(1).laps, riallinei], [6, 0], "il primo giro della manche 2 è il 6°, senza riallineo");
    T.avanza(30000);
    T.avanza(2000);
    eq([race.state, race.infoManche().fase, race.infoManche().indice], [S.BREAK, "chiusa", 2], "la manche 2 chiusa");
    /* la manche 3: l'auto 1 era ferma a un soffio dalla linea, e il primo dato
       dopo GARA ha già il passaggio. Diventa il punto di partenza (quel giro si
       perde: non si distingue da un dato vecchio), ma il registro lo dice. */
    s.command("start");
    T.avanza(2000);
    const n1 = raw.length;
    await arriva([...rec({ id: 1, laps: 1, cnt: 695 }), ...rec({ id: 2, laps: 0 })]);
    eq(raw.slice(n1).filter((x) => /rifDopoVia/.test(x)).length, 1, "il primo dato dopo il verde con già un giro: una riga nel registro, per quell'auto");
    await arriva(rec({ id: 1, laps: 1, cnt: 695 }));
    eq(raw.slice(n1).filter((x) => /rifDopoVia/.test(x)).length, 1, "una volta sola");
    T.avanza(30000 + 2000);
    eq([race.state, race.infoManche().indice], [S.BREAK, 3]);
    /* Disconnetti fra le manche: nessun aborted */
    const stati = [];
    s.on("event", (ev) => { if (ev.type === "state") stati.push(ev.state); });
    T.ripristina();
    await s.disconnect();
    eq([stati, race.state], [[], S.BREAK], "Disconnetti fra le manche non interrompe niente");
  } finally { T.ripristina(); }

  /* oXigen, sessione finta: l'alt col dongle non agganciato non parte */
  {
    const x = OXS.def.create({ values: { semaforo: 2, fraManche: "stop" } });
    const k = [];
    x.sess = { fase: "version", stato(q) { k.push(q); return true; } };
    x.inGara = true;
    eq([x.command("halt"), x.inGara], [false, false], "col dongle non agganciato l'alt non parte (l'interfaccia lo dice, e segna la stima), ma la gara per il sistema non è più in corso");
    x.sess = { fase: "synced", st: OX.ST.RUN, stato(q) { k.push(q); return true; } };
    x.inGara = true;
    eq([x.command("halt"), k, x.inGara], [true, ["stop"], false], "agganciato: STOP, e la gara non è più in corso per il sistema");
    const ev = [];
    x.on("event", (e) => ev.push(e));
    x.sess = null; x.inGara = true;
    x._chiusa({ persa: true });
    eq(ev.pop(), { type: "state", state: "aborted", perso: true }, "il dongle perso a metà manche: aborted, «perso»");
  }

  await pausaFraLeManche(OX, OXS);

  /* ---------- 37. duemila gare a manche a caso ---------- */
  fuzz(2000);
  console.log("manche.js: all assertions passed");
})().catch((e) => { console.error(e); process.exit(1); });

/* ---------- 36c. oXigen, fra le manche la PAUSA: contro una pista che tiene i tempi ----------
   tools/oxigen-finto.js: controller e dongle finti che contano un passaggio
   mezzo secondo dopo, tolgono il primo giro sotto il secondo, azzerano in Stop,
   in Pausa continuano a contare, e (variante 4.15) in pausa trattengono il
   numero dei giri. È la prova in pista del 01/01/2027 rifatta a tavolino:
   un'auto ferma poco prima della linea allo scadere, che alla manche dopo taglia
   il traguardo T ms dopo il verde. */
async function pausaFraLeManche(OX, OXS) {
  const FINTO = require("../../tools/oxigen-finto.js");
  const asp = () => new Promise((r) => setImmediate(r));
  const VARIANTI = [["4.14", false], ["4.15", false], ["4.14", true], ["4.15", true]];
  const ASCOLTI = [10, 60, 130, "giro"];
  const nomeV = (v, pa) => "dongle " + v + (pa ? " col modulo PA" : "");
  /* Il sistema vero, il modulo del dongle vero, la pista finta, l'orologio finto. */
  async function banco(o) {
    const K = FINTO.orologio(7e8);
    const pista = FINTO.pista({ variante: o.variante, pa: o.pa, fase: o.fase, ascolto: o.ascolto, perse: o.perse, t0: K.ora });
    (o.auto || [1]).forEach((id) => pista.auto(id, {}));
    const porta = () => ({
      async open() {}, async close() {}, async setSignals() {},
      getInfo() { return { usbVendorId: OX.VID, usbProductId: OX.PID }; },
      writable: { getWriter: () => ({ async write() {}, releaseLock() {} }) },
      readable: new ReadableStream({ start() {} })
    });
    globalThis.Seriale = { via: "serial", richiedi: async () => porta() };
    const B = { K, pista, raw: [], ev: [], tx: [] };
    B.collega = async (valori) => {
      const sis = OXS.def.create({ values: Object.assign({ semaforo: 2 }, valori) });
      sis.on("raw", (x) => B.raw.push(x));
      sis.on("event", (ev) => { if (ev.type === "lap" || ev.type === "state") B.ev.push(Object.assign({ t: K.ora }, ev)); });
      const pronto = sis.connect();
      for (let i = 0; i < 6; i++) await asp();
      sis.sess.on("tx", (b) => { B.tx.push({ t: K.ora, st: b[0] & 0x1f }); pista.frame(b, K.ora); });
      sis.sess._ricevi(FINTO.VERSIONE[o.variante || "4.15"]);
      await pronto;
      B.sis = sis;
      return sis;
    };
    await B.collega(o.valori);
    K.ogniMs = (ora) => { if (B.sis && B.sis.sess) pista.fino(ora).forEach((d) => B.sis.sess._ricevi(d.bytes)); else pista.fino(ora); };
    B.avanza = (ms) => K.avanza(ms);
    B.passa = (id, fra) => pista.passaggio(id, K.ora + fra);
    B.giriDa = (t, id) => B.ev.filter((e) => e.type === "lap" && e.t >= t && e.slot === (id || 1));
    B.stati = (da) => B.tx.filter((x) => x.t >= da).map((x) => x.st).filter((x, i, a) => x !== a[i - 1]);
    B.chiudi = () => { K.ripristina(); if (B.sis && B.sis.sess) B.sis.sess._fermaTimer(); };
    return B;
  }
  const ST = OX.ST;

  /* --- la spazzata sul sistema: K giri nella manche di prima, alt, luci, verde, e
     il passaggio T ms dopo il verde, da 0 a 3000 a passi di 10 --- */
  async function spazzata(fra, giudica) {
    const esiti = [];
    for (const [v, pa] of VARIANTI) {
      const male = []; let n = 0, persi = 0, ultimoPerso = -1;
      for (const K of [0, 1, 7]) {
        for (let T = 0; T <= 3000; T += 10) {
          const b = await banco({ variante: v, pa, fase: (T * 7 + K * 31) % 300, ascolto: ASCOLTI[(T / 10 + K) % ASCOLTI.length], valori: { fraManche: fra } });
          b.sis.command("start"); b.avanza(2000);                 // STOP, luci, GARA
          for (let k = 0; k < K; k++) b.passa(1, 1200 + k * 1300);
          b.avanza(1200 + K * 1300 + 400);
          b.sis.command("halt"); b.avanza(2500);                   // lo scadere e l'intervallo
          b.sis.command("start"); b.avanza(2000);                  // le luci della manche dopo, e il verde
          const verde = b.K.ora;
          b.passa(1, T); b.avanza(T + 1600);
          const giri = b.giriDa(verde);
          const uno = giri.length === 1 && giri[0].laps === 1;
          const nessuno = giri.length === 0;
          if (!giudica(T, uno, nessuno)) male.push("K=" + K + " T=" + T + ": " + JSON.stringify(giri.map((g) => [g.t - verde, g.laps])));
          if (nessuno) { persi++; ultimoPerso = Math.max(ultimoPerso, T); }
          n++;
          b.chiudi();
        }
      }
      esiti.push({ nome: nomeV(v, pa), n, male, persi, ultimoPerso });
    }
    return esiti;
  }
  /* PAUSA fra le manche (di serie): il giro conta SEMPRE, una volta sola */
  for (const e of await spazzata("pausa", (T, uno) => uno)) {
    eq([e.male.length, e.persi], [0, 0], "«Fra le manche: Pausa», " + e.nome + ": " + e.n + " passaggi da 0 a 3 s dopo il verde della manche dopo, contati tutti, una volta" +
       (e.male.length ? " — " + e.male.slice(0, 4).join(" | ") : ""));
  }
  /* STOP fra le manche (come prima, il ripiego): il controller toglie il primo
     passaggio se cade entro circa mezzo secondo dal verde. È il difetto visto a
     tavolino, scritto qui perché resti chiaro cosa costa il ripiego: conta da
     0,8 s, sotto 0,4 s si perde, mai un giro in più. */
  for (const e of await spazzata("stop", (T, uno, nessuno) => (T >= 800 ? uno : T <= 400 ? nessuno : uno || nessuno))) {
    eq(e.male.length, 0, "«Fra le manche: Stop», " + e.nome + ": mai un giro in più" + (e.male.length ? " — " + e.male.slice(0, 4).join(" | ") : ""));
    eq(e.persi > 100 && e.ultimoPerso >= 400 && e.ultimoPerso < 800, true,
       "«Fra le manche: Stop», " + e.nome + ": il passaggio entro circa mezzo secondo dal verde si perde (" + e.persi + " su " + e.n + ", l'ultimo a " + e.ultimoPerso + " ms)");
  }

  /* --- la gara intera, col motore: 2 manche da 30 s --- */
  async function gara(o) {
    const b = await banco(o);
    const race = new RACE.Race({ now: () => Date.now(), mode: "manche", manche: { n: o.n || 2, durataMs: 30000, intervalloMs: 5000 } });
    b.race = race;
    b.riallinei = 0; b.lap = [];
    race.on("riallineo", () => { b.riallinei++; });
    race.on("lap", (e) => b.lap.push({ t: b.K.ora, laps: e.laps, lapMs: e.lapMs }));
    colla(race, b.sis, { timer: true });
    b.ricolla = () => colla(race, b.sis, { timer: true });
    return b;
  }
  /* la prova dell'utente: la manche 1 con 7 giri, l'auto si ferma poco prima
     della linea, e alla manche 2 taglia il traguardo T ms dopo il verde */
  for (const [v, pa] of VARIANTI) {
    const male = [];
    for (const K of [0, 1, 7]) {
      for (let T = 0; T <= 3000; T += 100) {
        const b = await gara({ variante: v, pa, fase: (T * 3 + K * 31) % 300, ascolto: ASCOLTI[(T / 100 + K) % ASCOLTI.length] });
        b.sis.command("start"); b.avanza(2000);
        for (let k = 0; k < K; k++) b.passa(1, 2500 + k * 3900);
        b.avanza(30000 + 1100 + 1500);
        const g = b.race.guidatore(1);
        const prima = [b.race.state, g.laps, b.sis.sess.st];
        b.sis.command("start"); b.avanza(2000);
        const verde = b.K.ora;
        b.passa(1, T); b.avanza(T + 1600);
        const vista = b.race.vista().righe[0];
        const esito = [b.race.state, g.laps, vista.giriManche, b.lap.filter((x) => x.t >= verde).length, b.riallinei];
        if (JSON.stringify(prima) !== JSON.stringify([S.BREAK, K, ST.PAUSE]) || JSON.stringify(esito) !== JSON.stringify([S.RUNNING, K + 1, 1, 1, 0])) {
          male.push("K=" + K + " T=" + T + ": prima " + JSON.stringify(prima) + " dopo " + JSON.stringify(esito));
        }
        b.chiudi();
      }
    }
    eq(male.length, 0, nomeV(v, pa) + ", la gara intera: il primo passaggio dopo il verde della manche 2 è il giro 1 della manche, K+1 in tutto, una volta, senza riallineo" +
       (male.length ? " — " + male.slice(0, 3).join(" | ") : ""));
  }

  /* lo scadere: il passaggio degli ultimi decimi conta nella manche scaduta
     (con la 4.15, che in pausa trattiene il numero, dal tempo nuovo), e alla
     manche dopo non conta una seconda volta */
  for (const [v, pa] of VARIANTI) {
    for (const prima of [900, 600, 300, 100]) {
      const b = await gara({ variante: v, pa, fase: 40 });
      b.sis.command("start"); b.avanza(2000);
      const verde1 = b.K.ora;
      for (let k = 0; k < 5; k++) b.passa(1, 3000 + k * 5000);
      b.passa(1, 30000 - prima);
      b.avanza(30000 + 1100 + 1500);
      const g = b.race.guidatore(1);
      eq([b.race.state, g.laps, b.race.infoManche().fase], [S.BREAK, 6, "chiusa"],
         nomeV(v, pa) + ": il passaggio di " + prima + " ms prima dello scadere conta nella manche scaduta (6 giri)");
      const fra = b.K.ora;
      b.sis.command("start"); b.avanza(2000);
      b.avanza(1500);
      eq([g.laps, b.giriDa(fra).length], [6, 0], nomeV(v, pa) + ": e dopo il verde della manche 2 non conta una seconda volta");
      b.passa(1, 0); b.avanza(1500);
      eq([g.laps, b.race.vista().righe[0].giriManche], [7, 1], nomeV(v, pa) + ": il passaggio vero dopo è il giro 1 della manche 2");
      void verde1;
      b.chiudi();
    }
  }
  /* ⭐ il passaggio IN FRENATA, dopo lo scadere: entro il secondo di tolleranza
     conta nella manche scaduta; più tardi (il dato arriva fino a 0,9 s dopo il
     passaggio) la manche è già chiusa, ma l'auto è oltre la linea: quel giro
     conta col primo passaggio della manche dopo (che vale due giri). Mai perso,
     mai contato due volte: a ogni istante da 0 a 0,9 s dopo lo scadere il totale
     dopo il primo passaggio della manche 2 è lo stesso. */
  for (const [v, pa] of VARIANTI) {
    const male = []; let inManche = 0, riportati = 0;
    for (let d = 0; d <= 900; d += 25) {
      const b = await gara({ variante: v, pa, fase: (d * 7) % 300, ascolto: ASCOLTI[(d / 25) % ASCOLTI.length] });
      b.sis.command("start"); b.avanza(2000);
      for (let k = 0; k < 5; k++) b.passa(1, 3000 + k * 5000);
      b.passa(1, 30000 + d);
      b.avanza(30000 + 1100 + 1900);
      const g = b.race.guidatore(1);
      const dopoM1 = g.laps, frenata = b.raw.filter((x) => /lapBraking/.test(x)).length;
      b.sis.command("start"); b.avanza(2000);
      const alVerde = g.laps;
      b.passa(1, 300); b.avanza(2000);
      const fine = g.laps, m2 = b.race.vista().righe[0].giriManche;
      if (dopoM1 === 6 && frenata === 0) inManche++; else if (dopoM1 === 5 && frenata === 1) riportati++;
      if (!(fine === 7 && alVerde === dopoM1 && ((dopoM1 === 6 && frenata === 0 && m2 === 1) || (dopoM1 === 5 && frenata === 1 && m2 === 2)))) {
        male.push("d=" + d + ": manche 1 " + dopoM1 + ", frenata " + frenata + ", al verde " + alVerde + ", dopo il primo passaggio " + fine + " (manche 2: " + m2 + ")");
      }
      b.chiudi();
    }
    eq(male.length, 0, nomeV(v, pa) + ": il passaggio in frenata da 0 a 0,9 s dopo lo scadere conta una volta (" + inManche + " nella manche scaduta, " + riportati +
       " col primo passaggio della manche dopo)" + (male.length ? " — " + male.slice(0, 3).join(" | ") : ""));
    eq(inManche > 0 && riportati > 0, true, nomeV(v, pa) + ": tutti e due i casi provati");
  }
  /* …ma un passaggio più di due secondi dopo lo scadere è di un'auto spostata a
     mano: non conta, e non si riporta */
  {
    const b = await gara({ variante: "4.15" });
    b.sis.command("start"); b.avanza(2000);
    b.passa(1, 5000);
    b.avanza(30000);
    b.passa(1, 1600); b.avanza(4000);
    b.sis.command("start"); b.avanza(2000);
    b.passa(1, 300); b.avanza(2000);
    eq([b.race.guidatore(1).laps, b.raw.filter((x) => /lapBraking/.test(x)).length, b.raw.filter((x) => /lapDrop/.test(x)).length], [2, 0, 1],
       "un passaggio 1,6 s dopo lo scadere (il dato arriva dopo i 2 s): scartato, non riportato");
    b.chiudi();
  }

  /* un'auto spinta a mano sul traguardo durante l'intervallo, o durante le
     luci: non conta, né subito né al verde */
  for (const [v, pa] of VARIANTI) {
    const b = await gara({ variante: v, pa, fase: 200 });
    b.sis.command("start"); b.avanza(2000);
    b.passa(1, 5000); b.passa(1, 10000);
    b.avanza(30000 + 1100);
    b.passa(1, 800);                                    // a mano, nell'intervallo
    b.avanza(3000);
    b.sis.command("start"); b.avanza(300);
    b.passa(1, 0);                                      // a mano, durante le luci
    b.avanza(1700);
    const verde = b.K.ora;
    b.avanza(1500);
    const g = b.race.guidatore(1);
    eq([g.laps, b.giriDa(verde).length], [2, 0], nomeV(v, pa) + ": i passaggi fatti da fermi (intervallo, luci) non contano, nemmeno al verde");
    eq(b.raw.filter((x) => /lapDrop/.test(x)).length >= 2, true, nomeV(v, pa) + ": e il registro dice che sono stati scartati");
    b.passa(1, 0); b.avanza(1500);
    eq([g.laps, b.race.vista().righe[0].giriManche], [3, 1], nomeV(v, pa) + ": poi il primo passaggio vero conta");
    b.chiudi();
  }

  /* gli stati mandati al dongle: mai STOP fra le manche; STOP solo per chiudere */
  {
    const b = await gara({ variante: "4.15", valori: { fine: "stop" } });
    b.sis.command("start"); b.avanza(2000);
    eq(b.stati(0).slice(-2), [ST.STOP, ST.RUN], "il primo «Via!» resta quello di sempre: STOP, luci, GARA");
    let t = b.K.ora;
    b.avanza(30000 + 200);
    eq([b.stati(t), b.sis.sess.st, b.sis.inGara, b.sis._alt], [[ST.RUN, ST.PAUSE], ST.PAUSE, false, true], "allo scadere PAUSA, non STOP");
    eq([b.sis.command("pause"), b.sis.command("resume"), b.sis.sess.st], [false, false, ST.PAUSE], "fra le manche Pausa e Riprendi non partono");
    b.avanza(2000);
    t = b.K.ora;
    b.sis.command("start"); b.avanza(500);
    b.avanza(700);
    eq([b.race.state, b.stati(t), b.sis.sess.st], [S.COUNTDOWN, [ST.PAUSE], ST.PAUSE], "«Via!» della manche 2: le luci, e il dongle resta in PAUSA (niente STOP)");
    /* Stop durante le luci: si annulla solo la partenza, e si resta in PAUSA */
    b.sis.command("stop"); b.avanza(1200);
    eq([b.race.state, b.stati(t), b.sis._alt, b.sis.inGara], [S.BREAK, [ST.PAUSE], true, false], "Stop durante le luci della manche 2: di nuovo fra le manche, ancora in PAUSA");
    eq([b.sis.command("pause"), b.sis.command("resume")], [false, false], "e Pausa e Riprendi restano spenti");
    b.sis.command("start"); b.avanza(2000);
    const verde = b.K.ora;
    b.avanza(60);                                     // il frame di GARA parte al più 50 ms dopo il verde (la pompa)
    eq([b.race.state, b.race.infoManche().indice, b.stati(t)], [S.RUNNING, 2, [ST.PAUSE, ST.RUN]], "«Via!» di nuovo: le luci, e al verde GARA");
    eq(b.raw.filter((x) => /greenPause/.test(x)).length, 1, "nel registro: al verde il dongle non azzera, e da dove si conta");
    b.passa(1, 0); b.avanza(1500);
    eq([b.race.guidatore(1).laps, b.giriDa(verde).length], [1, 1], "un passaggio 60 ms dopo il verde conta");
    /* la pausa a metà manche (la pagina nascosta) e la ripresa: come sempre */
    eq([b.sis.command("pause"), b.sis.sess.st], [true, ST.PAUSE]); b.race.command("pause");
    b.avanza(3000);
    eq([b.sis.command("resume"), b.sis.sess.st], [true, ST.RUN]); b.race.command("resume");
    b.passa(1, 200); b.avanza(1500);
    eq(b.race.guidatore(1).laps, 2, "Pausa e Riprendi dentro la manche: il passaggio dopo la ripresa conta");
    /* l'ultima manche: PAUSA allo scadere, e STOP quando la gara è chiusa */
    t = b.K.ora;
    b.avanza(30000);
    eq([b.race.state, b.stati(t), b.sis.sess.st], [S.FINISHED, [ST.RUN, ST.PAUSE, ST.STOP], ST.STOP], "allo scadere dell'ultima: PAUSA, e a gara chiusa STOP");
    b.chiudi();
  }
  {
    /* «A fine gara: Gara libera»: PAUSA allo scadere dell'ultima, poi la gara libera */
    const b = await gara({ variante: "4.14", n: 1, valori: { fine: "free" } });
    b.sis.command("start"); b.avanza(2000);
    const t = b.K.ora;
    b.avanza(30000 + 1100 + 1000);
    eq([b.race.state, b.stati(t), b.sis.sess.st], [S.FINISHED, [ST.RUN, ST.PAUSE, ST.PACE, ST.FREE], ST.FREE], "con «Gara libera»: PAUSA allo scadere, poi (a gara chiusa) la gara libera");
    b.chiudi();
  }
  {
    /* il passaggio nel secondo di tolleranza dell'ULTIMA manche: conta prima dello STOP */
    for (const v of ["4.14", "4.15"]) {
      const b = await gara({ variante: v, n: 1 });
      b.sis.command("start"); b.avanza(2000);
      for (let k = 0; k < 5; k++) b.passa(1, 3000 + k * 5000);
      b.passa(1, 30000 - 250);
      b.avanza(30000 + 1100 + 1500);
      eq([b.race.state, b.race.guidatore(1).laps], [S.FINISHED, 6], "dongle " + v + ", ultima manche: il passaggio di 0,25 s prima dello scadere conta (6 giri), poi STOP");
      b.chiudi();
    }
  }
  {
    /* «Fra le manche» si legge quando serve (allo scadere e al «Via!» dopo), e
       cambiarla a serie aperta non rompe il conto */
    const b = await gara({ variante: "4.15", n: 3 });
    b.sis.command("start"); b.avanza(2000);
    b.passa(1, 3000); b.passa(1, 8000);
    let t = b.K.ora;
    b.avanza(30000 + 1100 + 500);
    eq([b.sis.sess.st, b.race.guidatore(1).laps], [ST.PAUSE, 2], "manche 1 con «Pausa»: PAUSA allo scadere");
    /* cambiata durante l'intervallo, col dongle in PAUSA: il «Via!» dopo è quello
       di sempre (STOP, luci, GARA), e si riconta da zero */
    b.sis.aggiorna({ values: { semaforo: 2, fraManche: "stop" } });
    t = b.K.ora;
    b.sis.command("start"); b.avanza(2060);           // il frame di GARA parte al più 50 ms dopo il verde (la pompa)
    eq(b.stati(t).filter((x) => x !== ST.PAUSE), [ST.STOP, ST.RUN], "«Stop» scelto nell'intervallo: il «Via!» della manche 2 fa STOP, luci, GARA");
    b.passa(1, 1500); b.avanza(3000);
    eq([b.race.guidatore(1).laps, b.race.vista().righe[0].giriManche, b.riallinei], [3, 1, 0], "e il primo passaggio (1,5 s dopo il verde) è il giro 1 della manche 2");
    t = b.K.ora;
    b.avanza(30000);
    eq(b.sis.sess.st, ST.STOP, "allo scadere della manche 2: STOP");
    /* rimessa «Pausa» durante l'intervallo, col dongle in STOP: il «Via!» dopo
       è ancora quello con lo STOP (il dongle non è in PAUSA), e lo scadere
       dopo torna in PAUSA */
    b.sis.aggiorna({ values: { semaforo: 2, fraManche: "pausa" } });
    b.avanza(1500);
    t = b.K.ora;
    b.sis.command("start"); b.avanza(2060);
    eq(b.stati(t).slice(-2), [ST.STOP, ST.RUN], "«Pausa» rimessa col dongle in STOP: il «Via!» della manche 3 resta quello di sempre");
    b.passa(1, 2000); b.avanza(4000);
    eq([b.race.guidatore(1).laps, b.race.vista().righe[0].giriManche], [4, 1]);
    b.chiudi();
  }
  {
    /* Disconnetti e Connetti fra le manche: la sessione nuova non è in PAUSA (il
       dongle riparte in gara libera). L'alt la mette in PAUSA, «Via!» fa le luci
       da lì, e al verde il dongle azzera (è il suo primo GARA): il primo dato fa
       da punto di partenza, e il primo passaggio conta. */
    const b = await gara({ variante: "4.15", fase: 100 });
    b.sis.command("start"); b.avanza(2000);
    b.passa(1, 4000); b.passa(1, 9000);
    b.avanza(30000 + 1100 + 500);
    eq([b.race.state, b.race.guidatore(1).laps], [S.BREAK, 2]);
    const vecchio = b.sis;
    b.K.ripristina();
    await vecchio.disconnect();
    /* il dongle staccato e riattaccato: un dongle nuovo, in gara libera, coi
       controller che hanno ancora i loro giri */
    const K2 = FINTO.orologio(9e8);
    b.K = K2;
    const pista2 = FINTO.pista({ variante: "4.15", fase: 100, t0: K2.ora });
    pista2.auto(1, { giri: 2 });
    b.pista = pista2;
    globalThis.Seriale = { via: "serial", richiedi: async () => ({ async open() {}, async close() {}, async setSignals() {}, getInfo() { return {}; },
      writable: { getWriter: () => ({ async write() {}, releaseLock() {} }) }, readable: new ReadableStream({ start() {} }) }) };
    const sis = OXS.def.create({ values: { semaforo: 2 } });
    const pronto = sis.connect();
    for (let i = 0; i < 6; i++) await asp();
    const tx = [];
    sis.sess.on("tx", (x) => { tx.push(x[0] & 0x1f); pista2.frame(x, K2.ora); });
    sis.sess._ricevi(FINTO.VERSIONE["4.15"]);
    await pronto;
    const giri = [];
    sis.on("event", (ev) => { if (ev.type === "lap") giri.push(ev); if (ev.type !== "semaforo") b.race.feed(ev); });
    K2.ogniMs = (ora) => pista2.fino(ora).forEach((d) => sis.sess._ricevi(d.bytes));
    /* la colla di app.js: ricollegati fra le manche, l'alt appena il sistema è pronto */
    b.race.segnaIncerta("ricollegato");
    eq(sis.command("halt"), true);
    K2.avanza(2000);
    eq([sis.sess.st, tx.filter((x, i, a) => x !== a[i - 1])], [ST.PAUSE, [ST.FREE, ST.PAUSE]], "ricollegati fra le manche: l'alt mette il dongle nuovo in PAUSA");
    sis.command("start"); K2.avanza(2000);
    eq([b.race.state, b.race.infoManche().indice, sis.sess.st], [S.RUNNING, 2, ST.RUN], "«Via!»: le luci dalla PAUSA, e al verde GARA");
    pista2.passaggio(1, K2.ora + 150); K2.avanza(1500);
    eq([b.race.guidatore(1).laps, giri.length, giri[0] && giri[0].laps], [3, 1, 1], "il primo passaggio dopo il verde conta (il dongle nuovo ha azzerato: il primo dato fa da punto di partenza)");
    eq(b.race.infoManche().incerta, { motivo: "ricollegato", indice: 2 }, "e i totali da lì restano una stima («~»)");
    K2.ripristina(); sis.sess._fermaTimer();
  }

  /* --- i giri che si perdevano attorno a una pausa (dalla revisione della strada «Pausa») --- */
  /* Pausa e Riprendi come li manda la pagina: prima il motore, poi il sistema
     (solo se il motore li ha presi), dicendogli se è aperta una gara a manche */
  const ctx = (b) => ({ serie: b.race.inCorso() && !!b.race.infoManche() });
  const pausa = (b) => { if (b.race.command("pause")) { b.sis.command("pause", ctx(b)); b.sis.subito(); } };
  const riprendi = (b) => { if (b.race.command("resume")) b.sis.command("resume", ctx(b)); };
  async function garaGp(o) {
    const b = await banco(o);
    const race = new RACE.Race({ now: () => Date.now(), mode: "gp", targetLaps: 50 });
    b.race = race; b.lap = [];
    race.on("lap", (e) => b.lap.push({ t: b.K.ora, laps: e.laps, lapMs: e.lapMs }));
    colla(race, b.sis, { timer: true });
    return b;
  }

  /* ⭐ Il giro chiuso a cavallo dello scadere con lo STESSO tempo al conteggio
     del giro prima (giri regolari): il dongle 4.15 in pausa ne trattiene il
     numero, e il tempo uguale non dice niente. Esce al verde della manche dopo:
     è un giro vero, e conta (prima era scartato come «fatto in pausa»). */
  for (const [v, pa] of VARIANTI) {
    const male = []; let n = 0;
    for (const D of [-600, -300, -100, 200, 500]) {
      for (const fase of [20, 120, 220]) {
        const b = await gara({ variante: v, pa, fase });
        b.sis.command("start"); b.avanza(2000);
        let k = 0;
        for (let t = 30000 + D; t > 1600; t -= 4032) { b.passa(1, t); k++; }     // 4032 ms = 400 conteggi
        b.avanza(30000 + 1100 + 2000);
        const dopoM1 = b.race.guidatore(1).laps;
        b.sis.command("start"); b.avanza(2000);
        b.passa(1, 800); b.avanza(800 + 1700);
        const fine = b.race.guidatore(1).laps;
        if (fine !== k + 1) male.push("ultimo passaggio a " + D + " ms dallo scadere, fase " + fase + ": passaggi " + (k + 1) + ", contati " + fine + " (a fine manche 1: " + dopoM1 + " su " + k + ")");
        n++;
        b.chiudi();
      }
    }
    eq(male.length, 0, nomeV(v, pa) + ": " + n + " gare coi giri tutti uguali e l'ultimo passaggio da 0,6 s prima a 0,5 s dopo lo scadere: nessun giro perso, nessuno in più" +
       (male.length ? " — " + male.length + " no: " + male.slice(0, 3).join(" | ") : ""));
  }

  /* ⭐ Il giro arrivato nella tolleranza dopo una Pausa A METÀ gara: il modulo
     lo conta, ma il motore in pausa non conta. Il sistema lo tiene da parte e
     lo dà al motore alla ripresa (prima spariva: nel GP ricompariva col giro
     dopo, senza evento né tempo; nella gara a manche, se il giro dopo cadeva
     nella tolleranza dello scadere o non arrivava, era perso). */
  for (const v of ["4.14", "4.15"]) {
    for (const X of [3700, 4600, null]) {
      const b = await gara({ variante: v, fase: 100 });
      b.sis.command("start"); b.avanza(2000);
      let n = 0;
      for (const t of [2700, 6700, 10750, 14700, 18800, 22750, 24700]) { b.passa(1, t); n++; }
      b.avanza(25000); pausa(b);                     // la Pausa (a mano, o la pagina nascosta) 0,3 s dopo l'ultimo passaggio
      b.avanza(2000);
      const inPausa = b.race.guidatore(1).laps;
      riprendi(b);
      const allaRipresa = b.race.guidatore(1).laps;
      if (X != null) { b.passa(1, X); n++; }         // a 4,6 s dalla ripresa: nella tolleranza dello scadere (restavano 5 s)
      b.avanza(5000 + 1100 + 2000);
      b.sis.command("start"); b.avanza(2000);
      b.passa(1, 3000); n++; b.avanza(3000 + 1700);
      eq([inPausa, allaRipresa, b.race.guidatore(1).laps], [6, 7, n],
         "dongle " + v + ", Pausa a 5 s dalla fine con un passaggio 0,3 s prima, poi " + (X == null ? "nessun passaggio" : "un passaggio a " + X + " ms dalla ripresa") +
         ": il giro della tolleranza arriva al motore alla ripresa, e il totale è quello vero");
      eq(b.raw.filter((x) => /lapInPause/.test(x)).length, 1, "dongle " + v + ": e il registro dice che il cronometro lo conta alla ripresa");
      b.chiudi();
    }
  }
  for (const v of ["4.14", "4.15"]) {
    /* nel GP: alla ripresa il giro c'è, col suo evento e il suo tempo */
    const b = await garaGp({ variante: v, fase: 100 });
    b.sis.command("start"); b.avanza(2000);
    for (const t of [2700, 6700, 10750]) b.passa(1, t);
    b.avanza(11050); pausa(b);
    b.avanza(3000);
    const g = b.race.guidatore(1);
    const prima = [g.laps, b.lap.length];
    riprendi(b);
    const ult = b.lap[b.lap.length - 1];
    eq([prima, g.laps, b.lap.length, ult.laps, ult.lapMs > 3900 && ult.lapMs < 4200], [[2, 2], 3, 3, 3, true],
       "dongle " + v + ", GP: il giro chiuso 0,3 s prima della Pausa arriva al motore a «Riprendi», col suo tempo (" + Math.round(ult.lapMs) + " ms)");
    b.passa(1, 1000); b.avanza(2500);
    eq([g.laps, b.lap[b.lap.length - 1].lapMs], [4, null], "dongle " + v + ", GP: e il giro dopo è quello senza tempo (contiene la sosta)");
    /* Pausa e poi Stop: il giro arrivato in pausa non si può più consegnare (la
       gara è chiusa), e non resta in coda per la gara dopo */
    b.passa(1, 3700); b.avanza(4000); pausa(b); b.avanza(1500);
    b.race.command("stop"); b.sis.command("stop");
    b.avanza(1000);
    eq([b.race.state, b.sis._attesa.length], [S.FINISHED, 0], "dongle " + v + ", GP: Pausa e poi Stop: niente resta in coda");
    b.chiudi();
  }

  /* ⭐ Il passaggio IN FRENATA dopo una Pausa a metà manche (a mano, o la pausa
     automatica a pagina nascosta): il dato arriva fino a 0,9 s dopo il
     passaggio, e oltre il secondo di tolleranza il modulo lo scarta come «fatto
     in pausa». Ma l'auto è oltre la linea: nella gara a manche, fino a 2 s
     dalla Pausa conta, come allo scadere (prima era un giro perso per intero).
     Mai due volte.
     Nel GP (e in pratica) resta la regola di sempre: dopo la tolleranza un giro
     arrivato in pausa è scartato (cambiarla lì è una scelta dell'utente). Qui
     si fissa che il GP non cambia: nessun riporto, mai un giro in più. */
  for (const modo of ["manche", "gp"]) {
    for (const [v, pa] of VARIANTI) {
      const male = []; let n = 0, frenate = 0, persiGp = 0;
      for (let dp = -200; dp <= 700; dp += 50) {
        for (const dur of [1300, 2500, 4000]) {
          const o = { variante: v, pa, fase: (dp * 7 + dur + 300) % 300, ascolto: ASCOLTI[((dp + 200) / 50) % ASCOLTI.length] };
          const b = modo === "gp" ? await garaGp(o) : await gara(o);
          b.sis.command("start"); b.avanza(2000);
          b.passa(1, 2500); b.passa(1, 6400); b.passa(1, 10300);
          b.avanza(10300 - dp); pausa(b);              // il terzo passaggio cade dp ms DOPO la Pausa
          b.avanza(dur); riprendi(b);
          b.avanza(600);
          const allaRipresa = b.race.guidatore(1).laps;
          b.passa(1, 3300); b.avanza(3300 + 2000);
          const fine = b.race.guidatore(1).laps;
          frenate += b.raw.filter((x) => /lapBrakingPause/.test(x)).length;
          const intero = allaRipresa === 3 && fine === 4;
          if (modo === "gp") { if (!intero) persiGp++; if (!(intero || (allaRipresa === 2 && fine === 3))) male.push("passaggio a " + dp + " ms dalla Pausa, pausa di " + dur + " ms: " + allaRipresa + " poi " + fine); }
          else if (!intero) male.push("passaggio a " + dp + " ms dalla Pausa, pausa di " + dur + " ms: alla ripresa " + allaRipresa + " (attesi 3), alla fine " + fine + " (attesi 4)");
          n++;
          b.chiudi();
        }
      }
      if (modo === "gp") {
        eq([male.length, frenate], [0, 0], "GP, " + nomeV(v, pa) + ": " + n + " pause con un passaggio da 0,2 s prima a 0,7 s dopo: come prima (nessun riporto, mai un giro in più; " +
           persiGp + " passaggi in frenata arrivati oltre la tolleranza restano scartati)" + (male.length ? " — " + male.slice(0, 3).join(" | ") : ""));
      } else {
        eq(male.length, 0, "gara a manche, " + nomeV(v, pa) + ": " + n + " pause con un passaggio da 0,2 s prima a 0,7 s dopo: contato sempre, una volta (" +
           frenate + " in frenata oltre la tolleranza)" + (male.length ? " — " + male.length + " no: " + male.slice(0, 3).join(" | ") : ""));
        eq(frenate > 0, true, "gara a manche, " + nomeV(v, pa) + ": il caso oltre la tolleranza c'è davvero");
      }
    }
  }
  {
    /* …ma un passaggio più di due secondi dopo la Pausa è di un'auto spostata a
       mano: non conta, né in pausa né alla ripresa */
    for (const v of ["4.14", "4.15"]) {
      const b = await gara({ variante: v, fase: 100 });
      b.sis.command("start"); b.avanza(2000);
      b.passa(1, 2500); b.passa(1, 6400);
      b.avanza(8000); pausa(b);
      b.passa(1, 1700); b.avanza(5000);               // a mano, 1,7 s dopo la Pausa (il dato arriva dopo i 2 s)
      riprendi(b); b.avanza(1500);
      eq([b.race.guidatore(1).laps, b.raw.filter((x) => /lapBrakingPause/.test(x)).length, b.raw.filter((x) => /lapDrop/.test(x)).length >= 1], [2, 0, true],
         "dongle " + v + ": un passaggio 1,7 s dopo la Pausa (il dato arriva dopo i 2 s) è scartato, non contato alla ripresa");
      b.passa(1, 0); b.avanza(1500);
      eq(b.race.guidatore(1).laps, 3, "dongle " + v + ": e il passaggio vero dopo conta una volta");
      b.chiudi();
    }
  }

  /* --- il primo giro dopo «Riprendi» conta ma non ha tempo (GP, pratica, manche) --- */
  for (const mode of ["gp", "pratica", "manche"]) {
    const b = await banco({ variante: "4.15", auto: [1, 2] });
    const race = new RACE.Race({ now: () => Date.now(), mode, targetLaps: 50, manche: { n: 1, durataMs: 120000 } });
    const lap = [];
    race.on("lap", (e) => lap.push({ slot: e.slot, laps: e.laps, lapMs: e.lapMs, best: e.best, record: e.record }));
    colla(race, b.sis, { timer: true });
    b.sis.command("start"); b.avanza(2000);
    /* auto 1: giri da 4 s; auto 2: da 5 s */
    for (let k = 0; k < 4; k++) { b.passa(1, 3000 + k * 4000); b.passa(2, 3500 + k * 5000); }
    b.avanza(19500);                                 // auto 1 a 3 (4 con quello delle 15 s), auto 2 a 4? no: a 18,5 s il quarto
    const g1 = race.guidatore(1), g2 = race.guidatore(2);
    const prima = [g1.laps, g2.laps, g1.lastLapMs, g1.bestLapMs];
    race.command("pause"); b.sis.command("pause");
    b.avanza(20000);                                 // 20 s di pausa
    race.command("resume"); b.sis.command("resume");
    const ripresa = lap.length;
    b.passa(1, 1000); b.avanza(3000);                // l'auto 1 chiude il giro a cavallo della pausa
    eq([g1.laps, lap[ripresa] && lap[ripresa].slot, lap[ripresa] && lap[ripresa].lapMs], [prima[0] + 1, 1, null],
       mode + ": il primo giro dell'auto 1 dopo «Riprendi» conta, e non ha tempo");
    eq([g1.lastLapMs, g1.bestLapMs], [prima[2], prima[3]], mode + ": ultimo giro e migliore restano quelli di prima (niente 26 secondi)");
    eq(b.raw.filter((x) => /lapNoTime/.test(x)).length, 1, mode + ": il registro lo dice, una volta");
    b.passa(1, 1000); b.avanza(3000);                // il giro dopo: 3 s, col suo tempo
    const dopo = lap[lap.length - 1];
    eq([dopo.slot, dopo.laps, dopo.lapMs > 2900 && dopo.lapMs < 3100], [1, prima[0] + 2, true], mode + ": il giro dopo ha il suo tempo (" + Math.round(dopo.lapMs) + " ms)");
    /* l'auto 2 non è ancora passata dopo la ripresa: anche il suo primo giro è senza tempo */
    b.passa(2, 0); b.avanza(1500);
    const l2 = lap[lap.length - 1];
    eq([l2.slot, l2.laps, l2.lapMs], [2, prima[1] + 1, null], mode + ": anche l'auto 2, al suo primo giro dopo la ripresa");
    /* due pause di fila */
    race.command("pause"); b.sis.command("pause"); b.avanza(3000);
    race.command("resume"); b.sis.command("resume"); b.avanza(300);
    race.command("pause"); b.sis.command("pause"); b.avanza(3000);
    race.command("resume"); b.sis.command("resume");
    b.passa(1, 900); b.avanza(2500); b.passa(1, 1500); b.avanza(3000);
    const ultimi = lap.filter((x) => x.slot === 1).slice(-2);
    eq([ultimi[0].lapMs, ultimi[1].lapMs != null], [null, true], mode + ": dopo due pause di fila, un giro solo senza tempo, poi di nuovo un tempo");
    eq(race.bestLap() && race.bestLap().bestLapMs < 6000, true, mode + ": il giro veloce della gara non è mai un giro con la sosta");
    b.chiudi();
  }
}

/* Le invarianti, su gare a caso con solo quello che mandano i sistemi che l'app
   comanda: 'newrace' al tocco, 'running' allo spegnimento delle luci,
   'aborted' (anche «perso»); i comandi dell'interfaccia; giri contati dal
   sistema da 1 a ogni partenza, con doppioni, salti, conteggi che ripartono e
   giri senza numero; e gli istanti di confine della tolleranza. */
function fuzz(N) {
  function mulberry32(seed) {
    let q = seed >>> 0;
    return () => { q = (q + 0x6D2B79F5) >>> 0; let t = Math.imul(q ^ (q >>> 15), 1 | q); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const nonDefinito = (x, dove, visti) => {
    if (x === undefined) return dove;
    if (!x || typeof x !== "object" || visti.has(x)) return null;
    visti.add(x);
    for (const k of Object.keys(x)) { const p = nonDefinito(x[k], dove + "." + k, visti); if (p) return p; }
    return null;
  };
  let violazioni = 0;
  /* quante volte si è passati dai casi che contano: un fuzz che non ci arriva
     non prova niente */
  const visti = { manche2: 0, tolleranza: 0, ritardo: 0, riallineo: 0, interrotta: 0, perso: 0, anticipata: 0, finita: 0, luciAnnullate: 0 };
  for (let seme = 1; seme <= N; seme++) {
    const rnd = mulberry32(seme), scegli = (v) => v[Math.floor(rnd() * v.length)];
    const c = { t: 1000 };
    const D = scegli([30000, 45000, 60000]);
    const r = new RACE.Race({ now: () => c.t, mode: "manche", manche: { n: 1 + Math.floor(rnd() * 4), durataMs: D, intervalloMs: 30000 }, guidatori: [1, 2, 3] });
    const giriSis = {}, ultimiGiri = new WeakMap();
    let serie = null;
    const ko = (m) => { violazioni++; if (violazioni < 10) console.log("seme " + seme + ": " + m); };
    r.on("*", (n, d) => {
      const p = nonDefinito(d === r ? null : d, n, new WeakSet());
      if (p) ko("campo undefined in " + p);
      if (n === "restart" && r.serie && r.serie.fase !== "finita") ko("restart con la serie aperta");
      if (n === "lap" && r.serie) {
        const s = r.serie, tg = r.elapsedMs();
        if (s.fase === "corre" && (tg < s.inizio - 1e-9 || tg > s.inizio + s.durataMs + 1e-9)) ko("un giro fuori dalla manche: " + tg);
        if (s.fase === "scade" && Math.abs(tg - s.fine) > 1e-9) ko("un giro della tolleranza non allo scadere");
        if (s.fase !== "corre" && s.fase !== "scade") ko("un giro contato in fase " + s.fase);
      }
      if (n === "lap" && r.serie && r.serie.fase === "scade") visti.tolleranza++;
      if (n === "riallineo") visti.riallineo++;
      if (n === "end" && d.totale) visti.finita++;
      if (n === "state" && d.manche && d.manche.indice > 1) visti.manche2++;
      if (n === "state" && d.prev === S.COUNTDOWN && d.state === S.BREAK) visti.luciAnnullate++;
      if (n === "mancheEnd") {
        if (d.ritardoMs > M.GRAZIA_MS) visti.ritardo++;
        if (d.interrotta) visti.interrotta++;
        if (d.anticipata) visti.anticipata++;
        if (d.incerta === "perso") visti.perso++;
        if (d.durataMs > D + 1e-9) ko("una manche più lunga della durata");
        d.righe.forEach((x) => {
          /* negativa solo per chi ha chiuso il giro nella tolleranza, cioè dopo lo scadere */
          if (x.frazione < -M.TETTO - 1e-12 || x.frazione > M.TETTO + 1e-12) ko("frazione " + x.frazione);
          if (x.frazione < 0 && !(x.g.lastCrossAt > d.t)) ko("frazione negativa senza un giro dopo lo scadere");
          const somma = x.giriPerManche.reduce((q, k) => q + k, 0);
          if (Math.abs(x.totale - somma - x.frazione) > 1e-9) ko("totale " + x.totale + " ≠ " + somma + " + " + x.frazione);
          if (r.serie.incerta && r.serie.incerta.indice <= d.indice && !x.incerta) ko("una riga non incerta dopo una chiusura incerta");
        });
      }
    });
    try {
      for (let i = 0; i < 400; i++) {
        const x = rnd();
        if (x < 0.3) c.t += rnd() < 0.3 ? scegli([0, 1, 4, 5, 6, 999, 1000, 1001, 1005]) : Math.floor(rnd() * 9000);
        else if (x < 0.72) {
          const slot = 1 + Math.floor(rnd() * 4), y = rnd(), p = giriSis[slot] || 0;
          const laps = y < 0.8 ? p + 1 : y < 0.88 ? p : y < 0.93 ? 1 : y < 0.96 ? p + 2 : null;
          if (laps != null) giriSis[slot] = laps;
          r.feed({ type: "lap", slot, laps, lapMs: rnd() < 0.8 ? 5000 + Math.floor(rnd() * 4000) : null });
        } else if (x < 0.82) {
          const cmd = scegli(["start", "start", "newrace", "pause", "resume", "stop", "reset", "abort"]);
          if (cmd === "start" || cmd === "newrace" || cmd === "reset") Object.keys(giriSis).forEach((k) => { giriSis[k] = 0; });
          r.command(cmd);
        } else if (x < 0.92) {
          const st = scegli(["newrace", "running", "running", "aborted"]);
          if (st !== "aborted") Object.keys(giriSis).forEach((k) => { giriSis[k] = 0; });
          r.feed(st === "aborted" && rnd() < 0.5 ? { type: "state", state: st, perso: true } : { type: "state", state: st });
        } else if (x < 0.95) {
          if (r.pausaSeNascosta()) r.command("pause");
        } else if (x < 0.97) {
          const slot = 1 + Math.floor(rnd() * 4);
          if (rnd() < 0.5) r.removeGuidatore(slot); else r.guidatore(slot);
        } else r.tick();
        /* invarianti dopo ogni passo */
        const s = r.serie;
        if (s !== serie) { serie = s; }
        if (s) {
          const ok = { corre: [S.RUNNING, S.PAUSED], scade: [S.BREAK], chiusa: [S.BREAK, S.COUNTDOWN], finita: [S.FINISHED, S.ABORTED] }[s.fase];
          if (!ok || ok.indexOf(r.state) < 0) ko("fase " + s.fase + " con stato " + r.state);
          if (s.chiuse.length > s.di) ko("più manche chiuse del previsto");
          if (s.fase === "corre" && r.state === S.RUNNING && r.elapsedMs() > s.inizio + s.durataMs && c.t >= r.scadenza() && !r.tick()) ko("scaduta e non chiusa");
          r.guidatori.forEach((g) => {
            const prima = ultimiGiri.get(g);
            if (prima && prima.serie === s && g.laps < prima.laps) ko("giri che calano: " + prima.laps + " → " + g.laps);
            ultimiGiri.set(g, { serie: s, laps: g.laps });
          });
          r.vista(); r.traguardo(); r.infoManche();
        } else if (r.state === S.BREAK) ko("BREAK senza serie");
      }
    } catch (e) { ko("eccezione " + e.stack); }
  }
  if (violazioni) { console.log(violazioni + " violazioni"); process.exit(1); }
  const mai = Object.keys(visti).filter((k) => !visti[k]);
  if (mai.length) { console.log("fuzz: mai visti " + mai.join(", ")); process.exit(1); }
  console.log("fuzz: " + N + " gare a manche a caso, nessuna violazione (" +
    Object.keys(visti).map((k) => k + " " + visti[k]).join(", ") + ")");
}

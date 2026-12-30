/* test-motore-gp.js — la prova che il GP a giri e la pratica restano identici.
 *
 *   node tools/test-motore-gp.js                       il race.js della repo contro le impronte
 *   node tools/test-motore-gp.js <race.js>             un altro race.js contro le impronte
 *   node tools/test-motore-gp.js <vecchio> <nuovo>     due motori: per ogni scenario diverso,
 *                                                      il primo passo diverso
 *   node tools/test-motore-gp.js --aggiorna            riscrive le impronte (vedi sotto)
 *
 * Fa correre sul motore (web/cronometro/race.js) gare a seme fisso e registra
 * TUTTO quello che emette, evento per evento e col contenuto intero (i
 * guidatori con tutti i loro campi), più quello che si può chiedere al motore
 * dopo ogni passo: stato, modalità, traguardo, chi comanda, inizio e fine,
 * tempo trascorso, gara aperta, le due classifiche, il giro veloce e la
 * fotografia (`snapshot`). Di ogni scenario si tiene uno sha256: le impronte,
 * in tools/test-motore-gp.impronte.json, prese dal motore della 0.8.0 e
 * cambiate apposta una volta, nella 0.8.2: a gara finita o interrotta, quando
 * comanda l'app, un giro col numero più basso non azzera più la classifica
 * finale (32 scenari, `restartDopoFine` compreso; tutti gli altri identici).
 *
 * ⭐ Registra SOLO l'interfaccia della 0.8.0: una domanda nuova al motore (il
 * distacco, il traguardo della cella guida) qui non compare, un comportamento
 * diverso sì. Per questo i dati nuovi del motore non vanno sull'oggetto
 * guidatore, che viaggia negli eventi: se ci andassero, cambierebbero le
 * impronte del GP.
 *
 * ⭐ Le domande nuove però si FANNO, come le fa la pagina (dopo ogni passo e
 * dentro ogni evento: app.js le chiede ridisegnando, a ogni 'change' e a ogni
 * 'state'), e la risposta si butta (`domande`): una domanda che cambia
 * qualcosa (un risultato salvato sul guidatore, la classifica riordinata sul
 * posto, l'«ultimo giro» segnato come già detto) cambia le impronte. Senza,
 * tre difetti così passavano tutti e tre.
 *
 * ⭐ Un campo che vale `undefined` si scrive con un segno (NON_DEFINITO), non si
 * lascia a JSON.stringify, che lo butta: senza il segno un `manche: undefined`
 * nello stato del GP, o un campo nuovo vuoto sul guidatore, passerebbero
 * inosservati. Un campo nuovo si aggiunge a un evento solo quando c'è
 * qualcosa da dire, mai come chiave vuota.
 *
 * ⭐ Se accanto a race.js c'è manche.js (la gara a manche, dalla 0.9.0), lo
 * scenario gira due volte: senza, e con manche.js caricato dopo race.js come
 * nella pagina. Le impronte devono essere le stesse tutte e due le volte: è la
 * prova che una modalità nuova non tocca il GP. Le domande della gara a manche
 * (tick, scadenza, infoManche, pausaSeNascosta), che la pagina fa in tutte le
 * modalità, si fanno anche qui, e anche lì la risposta si butta.
 *
 * ⭐ Se accanto c'è anche serie-ds.js (la serie a manche con la centralina DS,
 * dalla 0.10.0), c'è una terza passata: manche.js e serie-ds.js caricati, e a
 * OGNI motore (anche quello della simulazione vera) si attacca una serie ACCESA,
 * a 8 corsie, con la rosa dello scenario, come la attacca la pagina: dopo ogni
 * `feed` del motore la serie riceve lo stesso evento, e poi le si fanno tutte le
 * sue domande (vista, nome di ogni guidatore, traguardo, note, foglio, JSON),
 * buttando la risposta. Negli scenari in cui comanda il sistema (il DS200 scritto
 * a mano, e i fuzz con `authority` «sistema») la serie lavora davvero; negli altri
 * è sorda. Le impronte devono restare le stesse: è la prova che la serie non
 * scrive nel motore né negli eventi. Qui la guardia della pagina (che spegne la
 * serie a un'eccezione) NON c'è, apposta: un'eccezione della serie finisce nel
 * passo come «ECCEZIONE …», cambia l'impronta e fa fallire la prova. ⚠️ Gli
 * scenari a caso col DS mandano gli stati del motore, non i frame: programma,
 * semaforo e copie triple ci sono solo in `ds200Ripresa`. Le regole della serie
 * le prova serie-ds.test.js; qui si prova soltanto che non toccano il motore.
 *
 * Gli scenari (414):
 *   - 8 scritti a mano: GP simulato; GP con pausa, stop, gara nuova e azzera;
 *     pratica che parte da sola; doppioni e giri senza numero; DS200 con la
 *     ripresa e i frame tripli; ultimo giro e record; guidatori e telemetria;
 *     restart dopo la fine;
 *   - 6 con la SIMULAZIONE VERA (sistemi/registry.js, semaforo.js, sim.js) a
 *     timer finti: semaforo «Subito», 3 s e F1, in GP e in pratica, con pausa,
 *     Stop durante le luci, azzera e disconnessione. Così le impronte coprono
 *     anche i sistemi: un cambio della simulazione che tocca il GP si vede,
 *     finché succede dentro il piano. ⚠️ Gli scenari non ci arrivano, in fondo
 *     al piano (a 3× un piano di serie dura ~830 s, uno scenario molto meno):
 *     quello che la pista finta fa dopo (dalla 0.9.0 il piano si allunga, e un
 *     GP più lungo del piano finisce) qui non si vede, e lo provano race.test.js
 *     e manche.test.js;
 *   - 400 a caso, a seme fisso: giri doppi, saltati, all'indietro, senza numero;
 *     comandi e stati in qualunque ordine; modalità (GP e pratica), traguardo e
 *     chi comanda cambiati a metà; e gli istanti di confine (0, 1, 299, 300,
 *     301, 499, 500, 501 ms): senza quelli, un `<` diventato `<=` sui doppioni
 *     passava inosservato.
 *
 * Le impronte si riscrivono (`--aggiorna`) SOLO per un cambio del GP o della
 * pratica approvato dall'utente, e nel messaggio di commit si dice quale. Per
 * vedere cosa è cambiato rispetto a prima: il motore vecchio da git, poi il
 * confronto a due,
 *   git show <commit>:web/cronometro/race.js > /tmp/race-vecchio.js
 *   node tools/test-motore-gp.js /tmp/race-vecchio.js web/cronometro/race.js
 */
"use strict";
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const RADICE = path.resolve(__dirname, "..");
const CRONO = path.join(RADICE, "web", "cronometro");
const SISTEMI_DIR = path.join(CRONO, "sistemi");
const IMPRONTE = path.join(__dirname, "test-motore-gp.impronte.json");
const N_FUZZ = 400;

/* ---- caricare un motore, da capo ------------------------------------------- */
/* Ogni motore si carica da zero, coi sistemi dopo di lui: registry.js prende
   l'emettitore da `globalThis.RACE`, cioè da questo motore. */
function dimentica(p) { delete require.cache[path.resolve(p)]; }
/* La serie della centralina da attaccare a ogni motore della passata (vedi
   `attacca`), o null. */
let SERIE = null;
/* `passata`: false (solo race.js), true (con manche.js), "serie" (con manche.js e
   serie-ds.js). */
function carica(motore, passata) {
  const abs = path.resolve(motore);
  dimentica(abs);
  delete globalThis.RACE; delete globalThis.SISTEMI; delete globalThis.SIM; delete globalThis.SERIEDS;
  const RACE = require(abs);
  globalThis.RACE = RACE;
  if (passata) {
    const m = path.join(path.dirname(abs), "manche.js");
    dimentica(m);
    require(m);
  }
  SERIE = null;
  if (passata === "serie") {
    const sd = path.join(path.dirname(abs), "serie-ds.js");
    dimentica(sd);
    SERIE = require(sd);
  }
  ["registry.js", "semaforo.js", "sim.js"].forEach((f) => dimentica(path.join(SISTEMI_DIR, f)));
  require(path.join(SISTEMI_DIR, "registry.js"));
  require(path.join(SISTEMI_DIR, "semaforo.js"));
  require(path.join(SISTEMI_DIR, "sim.js"));
  return { RACE, SISTEMI: globalThis.SISTEMI };
}
function haManche(motore) { return fs.existsSync(path.join(path.dirname(path.resolve(motore)), "manche.js")); }
function haSerie(motore) { return fs.existsSync(path.join(path.dirname(path.resolve(motore)), "serie-ds.js")); }

/* Nella terza passata: una serie ACCESA attaccata al motore, come nella pagina
   (il suo ascoltatore viene dopo quello del motore: prima race.feed, poi la
   serie, con lo stesso evento), e dopo ogni evento tutte le sue domande, con la
   risposta buttata. `feed` avvolto sull'istanza: digest non lo vede. */
function attacca(r, ora) {
  if (!SERIE) return;
  const s = new SERIE.Serie({
    race: r, cfg: { on: true, corsie: null, manche: null }, dati: null,
    iscritti: () => r.guidatori.map((g) => g.slot), nomeDi: (id) => (id % 2 ? "N" + id : null),
    maxCorsie: () => 8, segnaposto: (id) => "G" + id, corsia: (c) => "C" + c, now: ora
  });
  const feed = r.feed;
  r.feed = function (ev) {
    const out = feed.call(r, ev);
    s.evento(ev);
    s.vista(); r.guidatori.forEach((g) => s.nome(g)); s.traguardo(r.traguardo());
    s.note(); s.foglio(); s.info(); s.vistaAttiva(); s.toJSON();
    return out;
  };
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* Il piano della simulazione (lo stesso calcolo di SIM.plan coi suoi valori di
   serie): qui serve solo come sorgente di giri realistici, sempre uguale. Una
   copia apposta, così un cambio di sim.js non cambia gli scenari scritti a mano
   (quelli con la simulazione vera sono a parte). */
function piano(seed, cars, maxLaps) {
  const rnd = mulberry32(seed);
  const out = [];
  const passi = [];
  for (let i = 1; i <= cars; i++) passi.push({ slot: i, lapMs: Math.round(7200 * (1 + (rnd() - 0.5) * 0.28)) });
  passi.forEach((car) => {
    let at = 0, laps = 0;
    while (laps < maxLaps) {
      let lap = car.lapMs * (1 + (rnd() - 0.5) * 0.1);
      if (rnd() < 0.035) lap += 3500 * (0.5 + rnd());
      lap = Math.round(lap);
      at += lap; laps++;
      out.push({ at, ev: { type: "lap", slot: car.slot, laps, lapMs: lap } });
    }
  });
  out.sort((a, b) => a.at - b.at || a.ev.slot - b.ev.slot);
  return out;
}

/* ---- cosa si registra --------------------------------------------------------- */
const NON_DEFINITO = "\u2039undefined\u203a";
function serGuidatore(g) {
  const o = {};
  Object.keys(g).sort().forEach((k) => { o[k] = g[k] === undefined ? NON_DEFINITO : g[k]; });
  return o;
}
function ser(x, race) {
  if (race && x === race) return digest(race);
  if (Array.isArray(x)) return x.map((y) => ser(y, race));
  if (x && typeof x === "object") {
    if ("slot" in x && "laps" in x && "bestLapMs" in x) return serGuidatore(x);
    const o = {};
    Object.keys(x).sort().forEach((k) => { o[k] = x[k] === undefined ? NON_DEFINITO : ser(x[k], race); });
    return o;
  }
  return x;
}
/* Le domande che la pagina fa al motore: quelle della 0.8.1 (vista() chiede
   anche il distacco di ogni riga), con e senza la posizione dichiarata dal
   sistema, e quelle della 0.9.0 (il disegno guarda l'ora con tick(), il timer
   chiede scadenza(), la cella dello stato infoManche(), il ritorno della pagina
   pausaSeNascosta()). La risposta non si registra: conta solo che chiederla non
   cambi niente. */
function domande(r) {
  if (typeof r.vista === "function") { r.vista(); r.vista({ prefer: "reported" }); }
  if (typeof r.traguardo === "function") { r.traguardo(); r.traguardo({ prefer: "reported" }); }
  if (typeof r.tick === "function") r.tick();
  if (typeof r.scadenza === "function") r.scadenza();
  if (typeof r.infoManche === "function") r.infoManche();
  if (typeof r.pausaSeNascosta === "function") r.pausaSeNascosta();
}
/* Solo l'interfaccia pubblica della 0.8.0. */
function digest(r) {
  const b = r.bestLap();
  return ser({
    state: r.state, mode: r.mode, targetLaps: r.targetLaps, authority: r.authority,
    startedAt: r.startedAt, endedAt: r.endedAt, elapsed: r.elapsedMs(), inCorso: r.inCorso(),
    standings: r.standings().map(serGuidatore),
    reported: r.standings({ prefer: "reported" }).map((g) => g.slot),
    best: b ? b.slot : null,
    snapshot: r.snapshot(),
    guidatori: r.guidatori.map((g) => g.slot)
  }, null);
}

function Registro(RACE, opts) {
  const clock = { t: opts.t0 != null ? opts.t0 : 1000 };
  const r = new RACE.Race(Object.assign({ now: () => clock.t }, opts.race));
  attacca(r, () => clock.t);
  const log = [];
  r.on("*", (name, data) => { log.push(["ev", name, ser(data, r)]); domande(r); });
  return {
    r, clock, log,
    passo(nome, f) {
      let ret;
      try { ret = f(r, clock); } catch (e) { ret = "ECCEZIONE " + e.message; }
      domande(r);
      log.push(["passo", nome, ser(ret === r ? null : ret, r), digest(r)]);
    }
  };
}

/* ---- scenari scritti a mano --------------------------------------------------- */
const SCENARI = {
  gpSimulato({ RACE }) {
    const R = Registro(RACE, { race: { mode: "gp", targetLaps: 15, guidatori: [1, 2, 3, 4].map((s) => ({ slot: s })) } });
    R.passo("start", (r) => r.command("start"));
    for (const it of piano(99, 4, 40)) { R.passo("lap", (r, c) => { c.t = 1000 + it.at; return r.feed(it.ev); }); }
    return R.log;
  },
  gpPausaStop({ RACE }) {
    const R = Registro(RACE, { race: { mode: "gp", targetLaps: 30, guidatori: [{ slot: 1, name: "Ana" }, { slot: 2 }, { slot: 3 }] } });
    R.passo("start", (r) => r.command("start"));
    const p = piano(5, 3, 20);
    p.forEach((it, i) => {
      if (i === 12) { R.passo("pause", (r) => r.command("pause")); R.passo("adv", (r, c) => { c.t += 30000; }); R.passo("resume", (r) => r.command("resume")); }
      if (i === 30) R.passo("stop", (r) => r.command("stop"));
      R.passo("lap", (r, c) => { c.t = Math.max(c.t, 1000 + it.at + (i >= 12 ? 30000 : 0)); return r.feed(it.ev); });
    });
    R.passo("stop2", (r) => r.command("stop"));
    R.passo("newrace", (r) => r.command("newrace"));
    R.passo("running", (r) => r.feed({ type: "state", state: "running" }));
    R.passo("lap", (r, c) => { c.t += 7000; return r.feed({ type: "lap", slot: 2, laps: 1, lapMs: 7000 }); });
    R.passo("reset", (r) => r.command("reset"));
    return R.log;
  },
  praticaAutoStart({ RACE }) {
    const R = Registro(RACE, { race: { mode: "pratica", guidatori: [1, 2] } });
    for (const it of piano(7, 2, 12)) R.passo("lap", (r, c) => { c.t = 1000 + it.at; return r.feed(it.ev); });
    R.passo("pause", (r) => r.command("pause"));
    R.passo("lapInPausa", (r, c) => { c.t += 5000; return r.feed({ type: "lap", slot: 1, laps: 13, lapMs: 7000 }); });
    R.passo("resume", (r) => r.command("resume"));
    R.passo("lap", (r, c) => { c.t += 7000; return r.feed({ type: "lap", slot: 1, laps: 14, lapMs: 7000 }); });
    R.passo("stop", (r) => r.command("stop"));
    R.passo("newrace", (r) => r.command("newrace"));
    R.passo("lapInCountdown", (r, c) => { c.t += 7000; return r.feed({ type: "lap", slot: 1, laps: 1, lapMs: 7000 }); });
    return R.log;
  },
  doppioniESenzaNumero({ RACE }) {
    const R = Registro(RACE, { race: { mode: "pratica", minLapMs: 500 } });
    const L = (ev) => (r) => r.feed(ev);
    R.passo("a", L({ type: "lap", slot: 1 }));
    R.passo("adv", (r, c) => { c.t += 100; });
    R.passo("b", L({ type: "lap", slot: 1 }));
    R.passo("adv", (r, c) => { c.t += 7000; });
    R.passo("c", L({ type: "lap", slot: 1 }));
    R.passo("tot1", L({ type: "lap", slot: 2, laps: 1, totalMs: 9000 }));
    R.passo("tot2", L({ type: "lap", slot: 2, laps: 2, totalMs: 17500 }));
    R.passo("tot2bis", L({ type: "lap", slot: 2, laps: 2, totalMs: 17500 }));
    R.passo("salto", L({ type: "lap", slot: 2, laps: 5, lapMs: 7000 }));
    R.passo("indietro", L({ type: "lap", slot: 2, laps: 1, lapMs: null }));
    R.passo("lapMs0", L({ type: "lap", slot: 3, laps: 1, lapMs: 0 }));
    return R.log;
  },
  ds200Ripresa({ RACE }) {
    const R = Registro(RACE, { race: { mode: "gp", targetLaps: 25, authority: "sistema", guidatori: [1, 2] } });
    const S = (s) => (r) => r.feed({ type: "state", state: s });
    ["newrace", "newrace", "countdown", "countdown", "running", "running"].forEach((s) => R.passo(s, S(s)));
    R.passo("l1", (r, c) => { c.t += 5039; return r.feed({ type: "lap", slot: 1, laps: 1, lapMs: null }); });
    R.passo("l2", (r, c) => { c.t += 5039; return r.feed({ type: "lap", slot: 1, laps: 2, lapMs: 5039 }); });
    R.passo("l2b", (r) => r.feed({ type: "lap", slot: 1, laps: 2, lapMs: 5039 }));
    ["paused", "paused"].forEach((s) => R.passo(s, S(s)));
    R.passo("adv", (r, c) => { c.t += 30000; });
    ["running", "countdown", "countdown"].forEach((s) => R.passo(s, S(s)));
    R.passo("adv", (r, c) => { c.t += 2000; });
    R.passo("running", S("running"));
    for (let l = 3; l <= 27; l++) R.passo("l", (r, c) => { c.t += 5000; return r.feed({ type: "lap", slot: 2, laps: l - 2, lapMs: 5000 }); });
    ["finished", "finished", "finished"].forEach((s) => R.passo(s, S(s)));
    R.passo("stop", (r) => r.command("stop"));
    ["end", "aborted", "go", "pause", "resumed", "start", "abort", "boh"].forEach((s) => R.passo(s, S(s)));
    return R.log;
  },
  ultimoGiroERecord({ RACE }) {
    const R = Registro(RACE, { race: { mode: "gp", targetLaps: 4, guidatori: [1, 2] } });
    R.passo("start", (r) => r.command("start"));
    [[1, 1, 7200], [2, 1, 7000], [1, 2, 7100], [1, 3, 6900], [2, 2, 6950], [2, 3, 6800], [2, 3, 6800], [1, 4, 7000], [2, 4, 7000]]
      .forEach(([s, l, ms]) => R.passo("lap", (r, c) => { c.t += ms; return r.feed({ type: "lap", slot: s, laps: l, lapMs: ms }); }));
    R.passo("stop", (r) => r.command("stop"));
    R.passo("newrace", (r) => r.command("newrace"));
    R.passo("start", (r) => r.command("start"));
    [1, 2, 3].forEach((l) => R.passo("lap", (r, c) => { c.t += 7000; return r.feed({ type: "lap", slot: 2, laps: l, lapMs: 7000 }); }));
    R.passo("abort", (r) => r.command("abort"));
    return R.log;
  },
  guidatoriETelemetria({ RACE }) {
    const R = Registro(RACE, { race: { guidatori: [{ slot: 1, name: "Roberto" }, 2, { slot: 3, color: "x" }] } });
    R.passo("rename", (r) => r.rename(2, "  Ana "));
    R.passo("rename2", (r) => r.rename(2, "   "));
    R.passo("lap5", (r) => r.feed({ type: "lap", slot: 5, laps: 1, lapMs: 8000 }));
    R.passo("remove", (r) => r.removeGuidatore(2));
    R.passo("remove2", (r) => r.removeGuidatore(2));
    R.passo("tele", (r) => r.feed({ type: "telemetry", slot: 1, fuel: 42, reserve: false, pit: true, position: 2 }));
    R.passo("tele2", (r) => r.feed({ type: "telemetry", slot: 3, fuel: null, reserve: true, position: 1 }));
    R.passo("tele3", (r) => r.feed({ type: "telemetry", slot: 5, position: 3, battery: true }));
    R.passo("presence", (r) => r.feed({ type: "presence", slot: 7 }));
    R.passo("presence0", (r) => r.feed({ type: "presence", slot: 7, present: false }));
    R.passo("semaforo", (r) => r.feed({ type: "semaforo", luci: 5, accese: 2 }));
    R.passo("nulla", (r) => r.feed(null));
    R.passo("setGuidatori", (r) => r.setGuidatori([4, { slot: 1, name: "Z" }]));
    return R.log;
  },
  restartDopoFine({ RACE }) {
    /* ⭐ Dalla 0.8.2 è VOLUTO (decisione dell'utente del 26/12/2026): un giro col
       numero più basso a gara finita o interrotta (il sistema che ricomincia a
       contare da 1 dopo una riconnessione), quando la gara la comanda l'app,
       vale solo «il posto c'è», e la classifica finale resta. Fino alla 0.8.1
       faceva scattare la rete di sicurezza e la classifica si azzerava, con
       l'orologio che ripartiva sotto «Finita»: è il cambio che ha riscritto
       queste impronte (vedi `_lap` in race.js). Il seguito, «Via!» e una gara
       nuova da zero che conta normalmente, resta com'era. */
    const R = Registro(RACE, { race: { mode: "gp", targetLaps: 3, guidatori: [1, 2] } });
    const giro = (s, l) => R.passo("lap", (r, c) => { c.t += 7000; return r.feed({ type: "lap", slot: s, laps: l, lapMs: 7000 }); });
    R.passo("start", (r) => r.command("start"));
    [[1, 1], [2, 1], [1, 2], [2, 2], [1, 3]].forEach(([s, l]) => giro(s, l));
    R.passo("lapUguale", (r, c) => { c.t += 5000; return r.feed({ type: "lap", slot: 2, laps: 2, lapMs: 7000 }); });
    R.passo("lapBasso", (r, c) => { c.t += 5000; return r.feed({ type: "lap", slot: 2, laps: 1, lapMs: 7000 }); });
    R.passo("adv", (r, c) => { c.t += 5000; });
    R.passo("newrace", (r) => r.command("newrace"));
    R.passo("start", (r) => r.command("start"));
    [[1, 1], [2, 1], [1, 2], [2, 2]].forEach(([s, l]) => giro(s, l));
    R.passo("aborted", (r) => r.feed({ type: "state", state: "aborted" }));
    R.passo("lapBasso", (r, c) => { c.t += 5000; return r.feed({ type: "lap", slot: 1, laps: 1, lapMs: 7000 }); });
    R.passo("adv", (r, c) => { c.t += 5000; });
    return R.log;
  }
};

/* ---- la simulazione vera, col semaforo e con «Subito», a timer finti ---------- */
function conTimerFinti(f) {
  const salva = { st: globalThis.setTimeout, ct: globalThis.clearTimeout, now: Date.now };
  let ora = 5e8, id = 0, q = [];
  globalThis.setTimeout = (fn, ms) => { const h = ++id; q.push({ at: ora + Math.max(0, ms || 0), fn, h }); return h; };
  globalThis.clearTimeout = (h) => { q = q.filter((x) => x.h !== h); };
  Date.now = () => ora;
  const avanza = (ms) => {
    const fine = ora + ms;
    for (;;) {
      q.sort((a, b) => a.at - b.at || a.h - b.h);
      const x = q[0];
      if (!x || x.at > fine) break;
      q.shift(); ora = x.at; x.fn();
    }
    ora = fine;
  };
  try { return f(avanza); } finally { globalThis.setTimeout = salva.st; globalThis.clearTimeout = salva.ct; Date.now = salva.now; }
}
function scenarioSim({ RACE, SISTEMI }, semaforo, mode) {
  return conTimerFinti((avanza) => {
    const r = new RACE.Race({ now: () => Date.now(), mode, targetLaps: 6, guidatori: [1, 2, 3] });
    attacca(r, () => Date.now());
    const log = [];
    r.on("*", (name, data) => { log.push(["ev", name, ser(data, r)]); domande(r); });
    const s = SISTEMI.create("sim", { values: { seed: 4242, speed: 3, semaforo }, cars: 3, settings: {} });
    s.on("event", (ev) => { if (ev.type !== "semaforo") r.feed(ev); else log.push(["semaforo", ser(ev, r)]); });
    r.on("end", () => s.command("stop"));
    s.connect();
    /* come comando() in app.js: col semaforo del sistema il via non va al motore */
    const cmd = (c) => { if (!(c === "start" && s.caps.startSequence)) r.command(c); s.command(c); domande(r); log.push(["passo", c, digest(r)]); };
    cmd("start"); avanza(9000); cmd("pause"); avanza(20000); cmd("resume"); avanza(40000);
    cmd("stop"); cmd("start"); avanza(2500); cmd("stop"); cmd("start"); avanza(200000);
    cmd("reset"); cmd("start"); avanza(5000); s.disconnect(); domande(r); log.push(["passo", "disconnect", digest(r)]);
    return log;
  });
}
for (const sem of [0, 3, "f1"]) for (const m of ["gp", "pratica"]) SCENARI["sim_" + sem + "_" + m] = (M) => scenarioSim(M, sem, m);

/* ---- scenari a caso ------------------------------------------------------------- */
function fuzz({ RACE }, seme, passi) {
  const rnd = mulberry32(seme);
  const scegli = (a) => a[Math.floor(rnd() * a.length)];
  const modo = scegli(["gp", "pratica"]);
  const R = Registro(RACE, { race: { mode: modo, targetLaps: 1 + Math.floor(rnd() * 8), authority: rnd() < 0.3 ? "sistema" : "app",
    minLapMs: rnd() < 0.5 ? 500 : 300, finishAll: rnd() < 0.15, guidatori: [1, 2, 3].slice(0, 1 + Math.floor(rnd() * 3)) } });
  const giri = {};
  for (let i = 0; i < passi; i++) {
    const x = rnd();
    if (x < 0.25) { const ms = rnd() < 0.3 ? scegli([0, 1, 299, 300, 301, 499, 500, 501]) : Math.floor(rnd() * 9000); R.passo("adv " + ms, (r, c) => { c.t += ms; }); continue; }
    if (x < 0.62) {
      const slot = 1 + Math.floor(rnd() * 5);
      const y = rnd(); const prima = giri[slot] || 0;
      const laps = y < 0.7 ? prima + 1 : y < 0.8 ? prima : y < 0.85 ? prima + 2 : y < 0.88 ? Math.max(0, prima - 1 - Math.floor(rnd() * 3)) : null;
      if (laps != null) giri[slot] = laps;
      const ev = { type: "lap", slot };
      if (laps != null) ev.laps = laps;
      const z = rnd();
      if (z < 0.6) ev.lapMs = 3000 + Math.floor(rnd() * 6000);
      else if (z < 0.7) ev.lapMs = null;
      else if (z < 0.8) ev.totalMs = Math.floor(rnd() * 100000);
      if (rnd() < 0.05) ev.t = 1000 + Math.floor(rnd() * 50000);
      R.passo("lap " + JSON.stringify(ev), (r) => r.feed(ev));
      continue;
    }
    if (x < 0.75) { const cmd = scegli(["newrace", "start", "start", "pause", "resume", "stop", "abort", "reset", "arm", "boh"]); R.passo("cmd " + cmd, (r) => r.command(cmd)); continue; }
    if (x < 0.85) { const s = scegli(["countdown", "running", "paused", "finished", "aborted", "newrace", "start", "go", "end", "resumed", "pause", "abort", "boh"]); R.passo("state " + s, (r) => r.feed({ type: "state", state: s })); continue; }
    if (x < 0.9) { const slot = 1 + Math.floor(rnd() * 5); const ev = { type: "telemetry", slot, fuel: Math.floor(rnd() * 99), reserve: rnd() < 0.2, pit: rnd() < 0.2, position: rnd() < 0.5 ? 1 + Math.floor(rnd() * 5) : null }; R.passo("tele", (r) => r.feed(ev)); continue; }
    if (x < 0.93) {
      const slot = 1 + Math.floor(rnd() * 5); const op = scegli(["rename", "remove", "add", "presence"]);
      R.passo(op + " " + slot, (r) => op === "rename" ? r.rename(slot, rnd() < 0.5 ? "N" + slot : "")
        : op === "remove" ? r.removeGuidatore(slot) : op === "add" ? r.guidatore(slot) : r.feed({ type: "presence", slot }));
      continue;
    }
    if (x < 0.96) { const tl = Math.floor(rnd() * 8); R.passo("targetLaps " + tl, (r) => { r.targetLaps = tl || null; }); continue; }
    if (x < 0.98) { const m = scegli(["gp", "pratica"]); R.passo("mode " + m, (r) => { r.mode = m; }); continue; }
    { const a = scegli(["app", "sistema"]); R.passo("authority " + a, (r) => { r.authority = a; }); }
  }
  return R.log;
}

/* ---- registrare, riassumere, confrontare ------------------------------------- */
/* Ogni scenario si prende da un motore caricato da capo: uno scenario non deve
   poter cambiare il successivo. */
function registraTutto(motore, passata) {
  const out = {};
  for (const k of Object.keys(SCENARI)) out[k] = SCENARI[k](carica(motore, passata));
  for (let s = 1; s <= N_FUZZ; s++) out["fuzz" + s] = fuzz(carica(motore, passata), s, 250);
  SERIE = null;
  return out;
}
function impronta(log) { return crypto.createHash("sha256").update(JSON.stringify(log)).digest("hex").slice(0, 16); }
function sintesi(reg) {
  const s = {};
  for (const k of Object.keys(reg)) s[k] = impronta(reg[k]);
  return s;
}
function righe(reg) { return Object.values(reg).reduce((n, l) => n + l.length, 0); }

/* Le passate da fare su un motore: senza manche.js, con, se c'è, e con manche.js
   e serie-ds.js (una serie accesa attaccata a ogni motore), se ci sono tutti e due. */
function passate(motore) {
  if (!haManche(motore)) return [false];
  return haSerie(motore) ? [false, true, "serie"] : [false, true];
}
const nomePassata = (con) => (con === "serie" ? "con manche.js e serie-ds.js (serie accesa)" : con ? "con manche.js" : "senza manche.js");

function controllaImpronte(motore) {
  if (!fs.existsSync(IMPRONTE)) { console.log("❌ mancano le impronte: " + path.relative(RADICE, IMPRONTE)); return 1; }
  const salvate = JSON.parse(fs.readFileSync(IMPRONTE, "utf8"));
  let errori = 0;
  if (!haManche(motore)) console.log("  (manche.js non c'è accanto a " + path.relative(RADICE, path.resolve(motore)) + ": una passata sola)");
  for (const con of passate(motore)) {
    const reg = registraTutto(motore, con);
    const s = sintesi(reg);
    const diversi = Object.keys(salvate.scenari).filter((k) => s[k] !== salvate.scenari[k]);
    const nuovi = Object.keys(s).filter((k) => !(k in salvate.scenari));
    if (diversi.length || nuovi.length) {
      errori++;
      console.log("❌ " + nomePassata(con) + ": " + diversi.length + " scenari diversi dalle impronte" +
        (nuovi.length ? ", " + nuovi.length + " senza impronta" : "") + ": " + diversi.concat(nuovi).slice(0, 12).join(", ") +
        (diversi.length + nuovi.length > 12 ? ", …" : ""));
      console.log("   Il GP o la pratica sono cambiati. Per vedere dove, confronta col motore di prima:");
      console.log("     git show HEAD:web/cronometro/race.js > /tmp/race-prima.js");
      console.log("     node tools/test-motore-gp.js /tmp/race-prima.js " + path.relative(RADICE, path.resolve(motore)));
    } else {
      console.log("✅ " + nomePassata(con) + ": " + Object.keys(s).length + " scenari identici alle impronte (" +
        righe(reg) + " righe di registro, motore delle impronte: " + salvate.motore + ")");
    }
  }
  return errori ? 1 : 0;
}

function confronta(a, b) {
  let errori = 0;
  for (const con of passate(b)) {
    const A = registraTutto(a, false), B = registraTutto(b, con);
    let diversi = 0;
    for (const k of Object.keys(A)) {
      const la = A[k], lb = B[k] || [];
      const n = Math.max(la.length, lb.length);
      for (let i = 0; i < n; i++) {
        const sa = JSON.stringify(la[i]), sb = JSON.stringify(lb[i]);
        if (sa !== sb) {
          diversi++;
          console.log("DIVERSO in " + k + " al passo " + i + "\n  vecchio: " + (sa || "").slice(0, 600) + "\n  nuovo:   " + (sb || "").slice(0, 600));
          break;
        }
      }
    }
    console.log((diversi ? "❌ " + diversi + " scenari diversi" : "✅ identici: " + Object.keys(A).length + " scenari, " + righe(A) + " righe di registro") +
      " (il nuovo " + nomePassata(con) + ")");
    if (diversi) errori++;
  }
  return errori ? 1 : 0;
}

function aggiorna(motore, esplicito) {
  const passi = passate(motore).map((con) => sintesi(registraTutto(motore, con)));
  if (passi.some((p) => JSON.stringify(p) !== JSON.stringify(passi[0]))) {
    console.log("❌ le passate (senza e con manche.js, con serie-ds.js) non danno le stesse impronte: non si aggiornano");
    return 1;
  }
  let commit = "?";
  try { commit = require("child_process").execSync("git rev-parse --short HEAD", { cwd: RADICE }).toString().trim(); } catch (e) {}
  if (esplicito) commit = esplicito;
  const dati = { motore: commit, nota: "sha256 (16 cifre) del registro di ogni scenario: vedi tools/test-motore-gp.js", scenari: passi[0] };
  fs.writeFileSync(IMPRONTE, JSON.stringify(dati, null, 1) + "\n");
  console.log("impronte riscritte: " + Object.keys(passi[0]).length + " scenari, motore " + commit);
  return 0;
}

if (require.main === module) {
  const arg = process.argv.slice(2);
  const repo = path.join(CRONO, "race.js");
  let esito;
  /* --aggiorna [race.js [nome]]: il nome del motore scritto nelle impronte (un
     commit) quando si aggiorna da un file preso con git show */
  if (arg[0] === "--aggiorna") esito = aggiorna(arg[1] || repo, arg[2]);
  else if (arg.length >= 2) esito = confronta(arg[0], arg[1]);
  else esito = controllaImpronte(arg[0] || repo);
  process.exit(esito);
}
module.exports = { registraTutto, SCENARI, fuzz, sintesi, NON_DEFINITO };

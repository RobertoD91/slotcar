/* Test del motore di gara e del simulatore. Niente hardware, niente browser:
 *   node web/cronometro/race.test.js
 * Il motore e' scritto apposta senza DOM e con l'orologio iniettabile, cosi'
 * qui il tempo lo decidiamo noi e le gare sono ripetibili al millisecondo. */
const assert = require('assert');
const RACE = require('./race.js');
/* La gara a manche, come nella pagina: dopo race.js. Le sue prove stanno in
   manche.test.js; qui conta che con lei caricata tutto il resto non cambi. */
require('./manche.js');
require('./sistemi/registry.js');
const SEM = require('./sistemi/semaforo.js');   // prima di sim.js, come nella pagina
const SIM = require('./sistemi/sim.js');
const SISTEMI = globalThis.SISTEMI;
/* Il sistema DS200 col decoder vero del contagiri: si prova `_frame` con la
   cattura, senza porta seriale. */
globalThis.DS200 = require('../ds200-ds300/ds200.js').DS200;
require('./sistemi/ds200.js');
const DS = globalThis.SIS_DS200;

function eq(a, b, m) { assert.deepStrictEqual(a, b, m); }

/* Orologio finto: `clock.t` e' "adesso", lo muoviamo a mano. */
function fakeClock(t0) {
  const c = { t: t0 || 0 };
  c.now = () => c.t;
  c.adv = (ms) => { c.t += ms; return c.t; };
  return c;
}
function newRace(opts) {
  const clock = fakeClock(1000);
  const r = new RACE.Race(Object.assign({ now: clock.now }, opts));
  r._clock = clock;
  return r;
}

/* ---------- formattazione ---------- */
eq(RACE.formatMs(9500), '0:09.50');
eq(RACE.formatMs(75230), '1:15.23');
eq(RACE.formatMs(null), '—');
eq(RACE.formatClock(0), '0:00.00');
eq(RACE.formatClock(3661500), '1:01:01.50', 'oltre l\'ora compaiono le ore');

/* ---------- guidatori: si creano, si rinominano, si tolgono ---------- */
{
  const r = newRace({ guidatori: [{ slot: 1, name: 'Roberto' }, { slot: 2 }] });
  eq(r.guidatori.length, 2);
  eq(r.guidatore(1).name, 'Roberto');
  eq(r.guidatore(2).name, null, 'senza nome resta null: il nome lo mette la vista');

  r.rename(2, '  Ana  ');
  eq(r.guidatore(2).name, 'Ana', 'il nome viene ripulito dagli spazi');
  r.rename(2, '   ');
  eq(r.guidatore(2).name, null, 'nome vuoto = torna al valore predefinito');

  // un posto mai dichiarato compare da solo appena la pista ne parla
  r.feed({ type: 'lap', slot: 5, laps: 1, lapMs: 8000 });
  eq(r.guidatori.length, 3);
  eq(r.guidatori.map(g => g.slot), [1, 2, 5], 'sempre ordinati per posto');

  eq(r.removeGuidatore(2), true);
  eq(r.removeGuidatore(2), false, 'togliere due volte non esplode');
  eq(r.guidatori.map(g => g.slot), [1, 5]);
}

/* ---------- doppioni: i sistemi ripetono i pacchetti ---------- */
{
  const r = newRace({ guidatori: [{ slot: 1 }] });
  eq(!!r.feed({ type: 'lap', slot: 1, laps: 1, lapMs: 8000 }), true);
  eq(r.feed({ type: 'lap', slot: 1, laps: 1, lapMs: 8000 }), null, 'stesso giro = ripetizione');
  eq(r.feed({ type: 'lap', slot: 1, laps: 1, lapMs: 9999 }), null, 'anche con tempo diverso');
  eq(r.guidatore(1).laps, 1);
  eq(!!r.feed({ type: 'lap', slot: 1, laps: 2, lapMs: 7500 }), true);
  eq(r.guidatore(1).laps, 2);
}
{
  // sistema che NON dice il numero di giri: si guarda la distanza fra i passaggi
  const r = newRace({ guidatori: [{ slot: 1 }], minLapMs: 500 });
  const c = r._clock;
  eq(!!r.feed({ type: 'lap', slot: 1 }), true);
  c.adv(100);
  eq(r.feed({ type: 'lap', slot: 1 }), null, 'due passaggi a 100 ms = doppione');
  c.adv(7000);
  eq(!!r.feed({ type: 'lap', slot: 1 }), true);
  eq(r.guidatore(1).laps, 2);
  eq(r.guidatore(1).lastLapMs, 7100, 'tempo dal nostro orologio, ultima spiaggia');
}

/* ---------- tempo sul giro: le tre sorgenti ---------- */
{
  // 1) lo dice il sistema (DS200, oXigen)
  const r = newRace({ guidatori: [{ slot: 1 }] });
  r.feed({ type: 'lap', slot: 1, laps: 1, lapMs: 8123 });
  eq(r.guidatore(1).lastLapMs, 8123);
}
{
  // 2) differenza fra due totali (Ninco manda il tempo totale)
  const r = newRace({ guidatori: [{ slot: 1 }] });
  r.feed({ type: 'lap', slot: 1, laps: 1, totalMs: 9000 });
  eq(r.guidatore(1).lastLapMs, null, 'sul primo giro non c\'e\' un totale precedente');
  r.feed({ type: 'lap', slot: 1, laps: 2, totalMs: 17500 });
  eq(r.guidatore(1).lastLapMs, 8500);
  eq(r.guidatore(1).totalMs, 17500);
}

/* ---------- giro veloce: il primo giro non e' un record ---------- */
{
  const r = newRace({ guidatori: [{ slot: 1 }] });
  const rec = [];
  r.on('lap', (e) => rec.push(e.best));
  r.feed({ type: 'lap', slot: 1, laps: 1, lapMs: 9000 });
  r.feed({ type: 'lap', slot: 1, laps: 2, lapMs: 8000 });
  r.feed({ type: 'lap', slot: 1, laps: 3, lapMs: 8500 });
  eq(rec, [false, true, false], 'si annuncia solo quando si migliora davvero');
  eq(r.guidatore(1).bestLapMs, 8000);
  eq(r.bestLap().slot, 1);
}

/* ---------- pratica: parte da sola al primo passaggio ---------- */
{
  const r = newRace({ mode: 'pratica', guidatori: [{ slot: 1 }] });
  eq(r.state, RACE.STATE.IDLE);
  r.feed({ type: 'lap', slot: 1, laps: 1, lapMs: 8000 });
  eq(r.state, RACE.STATE.RUNNING, 'in pratica il via lo da\' il primo passaggio');
  r._clock.adv(5000);
  eq(r.elapsedMs(), 5000);
}

/* ---------- GP a giri: non parte da sola, finisce al traguardo ---------- */
{
  const r = newRace({ mode: 'gp', targetLaps: 3, guidatori: [{ slot: 1 }, { slot: 2 }] });
  const eventi = [];
  r.on('finish', (e) => eventi.push('finish:' + e.slot + ':' + e.position));
  r.on('end', (e) => eventi.push('end:' + (e.winner ? e.winner.slot : '-')));

  r.feed({ type: 'lap', slot: 1, laps: 1, lapMs: 8000 });
  eq(r.state, RACE.STATE.IDLE, 'in GP il passaggio da solo non fa partire niente');
  eq(r.guidatore(1).laps, 0, 'e i giri prima del via non contano');

  eq(r.command('start'), true);
  eq(r.state, RACE.STATE.RUNNING);

  const c = r._clock;
  for (let l = 1; l <= 3; l++) {
    c.adv(7000); r.feed({ type: 'lap', slot: 1, laps: l, lapMs: 7000 });
    c.adv(500);  r.feed({ type: 'lap', slot: 2, laps: l, lapMs: 7500 });
  }
  eq(r.state, RACE.STATE.FINISHED);
  eq(eventi, ['finish:1:1', 'end:1'], 'chi arriva primo a 3 giri vince e la gara chiude');
  // regola del GP a giri: alla bandiera si chiude, gli altri restano ai giri fatti
  eq(r.guidatore(2).laps, 2, 'il passaggio arrivato a gara chiusa non conta piu\'');
  eq(r.guidatore(2).finished, false);
  eq(r.standings().map(g => g.slot), [1, 2]);
}

/* ---------- classifica: giri, poi chi ci e' arrivato prima, poi giro veloce -- */
{
  const r = newRace({ guidatori: [{ slot: 1 }, { slot: 2 }, { slot: 3 }] });
  const c = r._clock;
  r.command('start');
  c.adv(7000); r.feed({ type: 'lap', slot: 2, laps: 1, lapMs: 7000 });
  c.adv(100);  r.feed({ type: 'lap', slot: 1, laps: 1, lapMs: 7100 });
  eq(r.standings().map(g => g.slot), [2, 1, 3], 'a pari giri e\' avanti chi e\' passato prima');
  c.adv(6000); r.feed({ type: 'lap', slot: 1, laps: 2, lapMs: 6000 });
  eq(r.standings().map(g => g.slot), [1, 2, 3], 'un giro in piu\' passa davanti');
  eq(r.standings()[2].slot, 3, 'chi non e\' mai passato resta ultimo');
}

/* ---------- classifica dichiarata dal sistema (la power base Ninco) ---------- */
{
  const r = newRace({ guidatori: [{ slot: 1 }, { slot: 2 }] });
  r.feed({ type: 'telemetry', slot: 1, position: 2 });
  eq(r.standings({ prefer: 'reported' }).map(g => g.slot), [1, 2],
    'con una sola posizione nota si resta sul calcolo nostro');
  r.feed({ type: 'telemetry', slot: 2, position: 1 });
  eq(r.standings({ prefer: 'reported' }).map(g => g.slot), [2, 1],
    'quando il sistema le da\' tutte, comandano le sue');
}

/* ---------- pausa: il tempo in pausa non si conta ---------- */
{
  const r = newRace({ mode: 'gp', guidatori: [{ slot: 1 }] });
  const c = r._clock;
  r.command('start');
  c.adv(10000);
  eq(r.command('pause'), true);
  eq(r.elapsedMs(), 10000);
  c.adv(60000);
  eq(r.elapsedMs(), 10000, 'in pausa il cronometro sta fermo');
  eq(r.command('resume'), true);
  c.adv(5000);
  eq(r.elapsedMs(), 15000);
  eq(r.command('resume'), false, 'un comando fuori posto non fa danni');
  r.command('stop');
  eq(r.state, RACE.STATE.FINISHED);
  c.adv(9999);
  eq(r.elapsedMs(), 15000, 'a gara finita il tempo e\' congelato');
}

/* ---------- stato annunciato dal sistema (il DS200 lo fa) ---------- */
{
  const r = newRace({ mode: 'gp', targetLaps: 5, guidatori: [{ slot: 1 }] });
  const stati = [];
  r.on('state', (e) => stati.push(e.state));
  r.feed({ type: 'state', state: 'countdown' });
  r.feed({ type: 'state', state: 'running' });
  r.feed({ type: 'lap', slot: 1, laps: 1, lapMs: 8000 });
  r.feed({ type: 'state', state: 'paused' });
  r.feed({ type: 'state', state: 'running' });
  r.feed({ type: 'state', state: 'finished' });
  eq(stati, ['countdown', 'running', 'paused', 'running', 'finished']);
  eq(r.guidatore(1).laps, 1, 'i giri fatti restano nella classifica finale');
}

/* ---------- il semaforo di RIPRESA non azzera la gara ----------------------
   Riproduce la sequenza vera del DS200 (catturata in pista): dopo la pausa la
   centralina rimanda le fasi 2 e 3, cioe' rifa' il semaforo. Il difetto stava
   qui: entrare in countdown azzerava tutto e la classifica spariva. */
{
  const r = newRace({ mode: 'gp', targetLaps: 25, guidatori: [{ slot: 1 }, { slot: 2 }] });
  const c = r._clock;
  r.feed({ type: 'state', state: 'newrace' });     // fase 1: gara nuova
  r.feed({ type: 'state', state: 'countdown' });   // fase 2
  r.feed({ type: 'state', state: 'running' });     // fase 3: via
  c.adv(5039); r.feed({ type: 'lap', slot: 1, laps: 1, lapMs: null });
  c.adv(5039); r.feed({ type: 'lap', slot: 1, laps: 2, lapMs: 5039 });
  eq(r.guidatore(1).laps, 2);

  c.adv(1000);
  r.feed({ type: 'state', state: 'paused' });      // A5
  c.adv(30000);                                    // 30 s di pausa
  r.feed({ type: 'state', state: 'running' });     // A6 fine pausa
  r.feed({ type: 'state', state: 'countdown' });   // A2 ← il semaforo di ripresa
  eq(r.guidatore(1).laps, 2, 'la classifica sopravvive al semaforo di ripresa');
  const fermo = r.elapsedMs();
  c.adv(2000);
  eq(r.elapsedMs(), fermo, 'e durante il semaforo il cronometro sta fermo');

  r.feed({ type: 'state', state: 'running' });     // A3
  c.adv(4000); r.feed({ type: 'lap', slot: 1, laps: 3, lapMs: 22197 });
  eq(r.guidatore(1).laps, 3, 'i giri riprendono da dove erano');
  eq(r.guidatore(1).bestLapMs, 5039, 'e il giro veloce non si perde');
  eq(r.elapsedMs(), 5039 + 5039 + 1000 + 4000, 'pausa e semaforo restano fuori dal tempo');
}

/* ---------- la fase 1 invece azzera davvero (gara nuova) ---------- */
{
  const r = newRace({ mode: 'gp', targetLaps: 5, guidatori: [{ slot: 1 }] });
  r.feed({ type: 'state', state: 'running' });
  r.feed({ type: 'lap', slot: 1, laps: 4, lapMs: 7000 });
  eq(r.guidatore(1).laps, 4);
  r.feed({ type: 'state', state: 'newrace' });
  eq(r.guidatore(1).laps, 0, 'la fase 1 apre una gara nuova');
  eq(r.state, RACE.STATE.COUNTDOWN);
  eq(r.elapsedMs(), 0);
}

/* ---------- rete di sicurezza: i giri non tornano indietro ---------- */
{
  const r = newRace({ guidatori: [{ slot: 1 }, { slot: 2 }] });
  const c = r._clock;
  r.command('start');
  c.adv(7000); r.feed({ type: 'lap', slot: 1, laps: 8, lapMs: 7000 });
  c.adv(7000); r.feed({ type: 'lap', slot: 2, laps: 7, lapMs: 7000 });
  let riavvii = 0;
  r.on('restart', () => riavvii++);
  // la pista ricomincia a contare: o siamo entrati a gara iniziata, o ne è partita una nuova
  c.adv(7000); r.feed({ type: 'lap', slot: 1, laps: 1, lapMs: null });
  eq(riavvii, 1, 'un giro che torna indietro = la pista ha ricominciato');
  eq(r.guidatore(1).laps, 1);
  eq(r.guidatore(2).laps, 0, 'azzerati tutti, non solo chi ha mandato l\'evento');
  eq(r.elapsedMs(), 0, 'e il cronometro riparte da zero');
}

/* ---------- la classifica finale resta (0.8.2) ----------
   A gara finita o interrotta, quando la gara la comanda l'app, un giro col
   numero più basso (il sistema che ricomincia a contare da 1: oXigen dopo
   Disconnetti e Connetti) vale solo «il posto c'è». Fino alla 0.8.1 la rete di
   sicurezza azzerava la classifica finale e faceva ripartire l'orologio sotto
   «Finita». */
{
  /* Una gara chiusa coi giri che fa il dongle: la sessione nuova conta da 1. */
  function chiusa(mode, come, target) {
    const r = newRace({ mode, targetLaps: target || 3, guidatori: [{ slot: 1, name: 'Marta' }, { slot: 2 }] });
    const c = r._clock;
    const ev = [];
    r.on('*', (n) => { if (n !== 'change') ev.push(n); });
    r.command('start');
    [[1, 1, 7000], [2, 1, 7400], [1, 2, 6900], [2, 2, 7300], [1, 3, 7100]].forEach(([s, l, ms]) => {
      c.adv(ms); r.feed({ type: 'lap', slot: s, laps: l, lapMs: ms });
    });
    if (come === 'stop') r.command('stop');
    else if (come === 'abort') r.feed({ type: 'state', state: 'aborted' });
    return { r, c, ev };
  }
  const foto = (r) => JSON.stringify({ st: r.standings(), stato: r.state, t: r.elapsedMs(), best: r.bestLap(), trg: r.traguardo() });
  /* il traguardo a 3 giri; Stop e interruzione a metà di una gara a 10 */
  for (const [mode, come, stato, target] of [['gp', 'traguardo', 'finished', 3], ['gp', 'stop', 'finished', 10],
                                             ['gp', 'abort', 'aborted', 10], ['pratica', 'stop', 'finished', 3]]) {
    const caso = mode + ' ' + come;
    const { r, c, ev } = chiusa(mode, come, target);
    eq(r.state, stato, caso);
    const prima = foto(r);
    ev.length = 0;
    /* riconnessione: la sessione nuova parte da 1, per tutti e due */
    c.adv(5000); eq(r.feed({ type: 'lap', slot: 2, laps: 1, lapMs: 7000 }), null, caso + ': il giro non conta');
    c.adv(7000); r.feed({ type: 'lap', slot: 1, laps: 1, lapMs: 7000 });
    c.adv(7000); r.feed({ type: 'lap', slot: 2, laps: 2, lapMs: 7000 });
    c.adv(9000);
    eq(foto(r), prima, caso + ': classifica, stato, orologio, giro veloce e vincitore restano quelli di prima');
    eq(ev, [], caso + ': niente «restart», niente giri');
    eq(r.guidatore(2).present, true, caso + ': il posto c\'è');
    if (mode === 'gp' && stato === 'finished') eq(r.traguardo(), { tipo: 'vince', guidatore: r.guidatore(1) }, caso + ': vince ancora Marta');

    /* «Via!» (come col dongle: 'newrace', poi 'running' allo spegnimento delle
       luci; il sistema riprende a contare da 1): una gara nuova da zero, che
       conta normalmente. */
    r.feed({ type: 'state', state: 'newrace' });
    eq(r.guidatori.map((g) => g.laps), [0, 0], caso + ': «Via!» azzera');
    r.feed({ type: 'state', state: 'running' });
    eq(r.elapsedMs(), 0, caso + ': l\'orologio parte dal via');
    const giri = [];
    r.on('lap', (e) => giri.push([e.slot, e.laps, e.prevLaps]));
    [[2, 1], [1, 1], [2, 2], [1, 2], [2, 3]].forEach(([s, l]) => { c.adv(7000); r.feed({ type: 'lap', slot: s, laps: l, lapMs: 7000 - s * 100 }); });
    eq(giri, [[2, 1, 0], [1, 1, 0], [2, 2, 1], [1, 2, 1], [2, 3, 2]], caso + ': i giri della gara nuova contano dal primo');
    eq(r.elapsedMs(), 35000, caso + ': e l\'orologio con loro');
    if (mode === 'gp' && target === 3) {
      eq(r.state, RACE.STATE.FINISHED, caso + ': la gara nuova si chiude al traguardo');
      eq(r.traguardo(), { tipo: 'vince', guidatore: r.guidatore(2) }, caso + ': col vincitore nuovo');
    } else {
      eq(r.state, RACE.STATE.RUNNING, caso + ': la gara nuova gira');
      eq([r.guidatore(1).bestLapMs, r.guidatore(2).bestLapMs], [6900, 6800], caso + ': coi tempi nuovi');
    }
  }

  /* Gara ancora in corso: la rete scatta come sempre (si è ricollegati a gara
     iniziata, il conto riparte da lì). */
  {
    const r = newRace({ mode: 'gp', targetLaps: 10, guidatori: [{ slot: 1 }, { slot: 2 }] });
    let riavvii = 0;
    r.on('restart', () => riavvii++);
    r.command('start');
    for (let l = 1; l <= 4; l++) { r._clock.adv(7000); r.feed({ type: 'lap', slot: 1, laps: l, lapMs: 7000 }); }
    r.command('pause'); r._clock.adv(3000);
    r.feed({ type: 'lap', slot: 1, laps: 1, lapMs: 7000 });
    eq(riavvii, 1, 'in pausa la gara è ancora aperta: la rete scatta');
    eq(r.state, RACE.STATE.PAUSED);
    r.command('resume');
    r._clock.adv(7000); r.feed({ type: 'lap', slot: 1, laps: 2, lapMs: 7000 });
    eq(r.guidatore(1).laps, 2, 'e i giri contano da lì');
  }

  /* La pratica interrotta riparte al primo passaggio (era già così, e resta):
     lì la rete azzera, o la pratica nuova continuerebbe quella vecchia. */
  {
    const { r, c } = chiusa('pratica', 'abort');
    eq(r.state, RACE.STATE.ABORTED);
    let riavvii = 0;
    r.on('restart', () => riavvii++);
    c.adv(5000); r.feed({ type: 'lap', slot: 2, laps: 1, lapMs: 7000 });
    eq(riavvii, 1, 'pratica interrotta: un numero più basso azzera');
    eq(r.state, RACE.STATE.RUNNING, 'e il passaggio la fa ripartire');
    eq(r.guidatori.map((g) => g.laps), [0, 1], 'da zero, col giro che l\'ha fatta ripartire');
    c.adv(7000); r.feed({ type: 'lap', slot: 1, laps: 1, lapMs: 7000 });
    eq(r.guidatori.map((g) => g.laps), [1, 1], 'e i giri della sessione nuova contano dal primo');
  }

  /* ⭐ Col DS200 (comanda la centralina) la rete resta com'era: la gara nuova la
     fa partire lei, e un numero più basso a gara finita è quella gara, di cui
     l'annuncio si è perso (ricollegati dopo il via: A1, A2 e A3 mai arrivati).
     Azzerare prepara il conto: quando la centralina ridice «In gara» (la ripresa
     dopo una pausa), i giri della gara nuova contano da zero, anche quelli che
     superano la gara vecchia. Se il passaggio valesse solo «il posto c'è», la
     classifica vecchia resterebbe, e il giro 7 della gara nuova si sommerebbe ai
     5 della vecchia, col suo giro veloce. */
  {
    const r = newRace({ mode: 'gp', targetLaps: 5, authority: 'sistema', guidatori: [{ slot: 1 }, { slot: 2 }] });
    const c = r._clock;
    const S = (s) => r.feed({ type: 'state', state: s });
    ['newrace', 'countdown', 'running'].forEach(S);
    for (let l = 1; l <= 5; l++) { c.adv(5000); r.feed({ type: 'lap', slot: 1, laps: l, lapMs: 4000 }); c.adv(100); r.feed({ type: 'lap', slot: 2, laps: l, lapMs: 5000 }); }
    S('finished');
    let riavvii = 0;
    r.on('restart', () => riavvii++);
    c.adv(60000); r.feed({ type: 'lap', slot: 1, laps: 2, lapMs: 6000 });   // gara nuova, già al giro 2
    eq(riavvii, 1, 'DS: a gara finita la rete scatta come prima');
    eq(r.guidatori.map((g) => g.laps), [0, 0], 'DS: la classifica vecchia non vale più');
    eq(r.state, RACE.STATE.FINISHED, 'DS: lo stato resta quello che ha detto la centralina');
    S('paused'); c.adv(10000); S('countdown'); S('running');
    c.adv(6000); r.feed({ type: 'lap', slot: 1, laps: 7, lapMs: 6000 });
    c.adv(100); r.feed({ type: 'lap', slot: 2, laps: 6, lapMs: 6100 });
    eq(r.guidatori.map((g) => g.laps), [7, 6], 'DS: dopo la ripresa la gara nuova si conta');
    eq(r.bestLap().bestLapMs, 6000, 'DS: col giro veloce della gara nuova, non dei 4 s della vecchia');
    /* e se A2 e A3 arrivano (si è perso solo A1), si conta già dal primo giro */
    const a = newRace({ mode: 'gp', targetLaps: 5, authority: 'sistema', guidatori: [{ slot: 1 }] });
    ['newrace', 'countdown', 'running'].forEach((s) => a.feed({ type: 'state', state: s }));
    for (let l = 1; l <= 5; l++) { a._clock.adv(5000); a.feed({ type: 'lap', slot: 1, laps: l, lapMs: 5000 }); }
    a.feed({ type: 'state', state: 'finished' });
    a.feed({ type: 'state', state: 'countdown' }); a.feed({ type: 'state', state: 'running' });
    a._clock.adv(5000); a.feed({ type: 'lap', slot: 1, laps: 1, lapMs: 5000 });
    eq([a.state, a.guidatore(1).laps], [RACE.STATE.RUNNING, 1], 'DS, A1 perso: la gara nuova si conta dal primo giro');
  }
}

/* ---------- quando comanda il sistema, il motore non chiude la gara ---------- */
{
  const r = newRace({ mode: 'gp', targetLaps: 3, authority: 'sistema', guidatori: [{ slot: 1 }] });
  const c = r._clock;
  r.feed({ type: 'state', state: 'running' });
  for (let l = 1; l <= 5; l++) { c.adv(7000); r.feed({ type: 'lap', slot: 1, laps: l, lapMs: 7000 }); }
  eq(r.state, RACE.STATE.RUNNING, 'oltre il traguardo si continua: la bandiera la dà la centralina');
  eq(r.guidatore(1).laps, 5);
  r.feed({ type: 'state', state: 'finished' });
  eq(r.state, RACE.STATE.FINISHED);

  const a = newRace({ mode: 'gp', targetLaps: 3, guidatori: [{ slot: 1 }] });
  a.command('start');
  for (let l = 1; l <= 3; l++) { a._clock.adv(7000); a.feed({ type: 'lap', slot: 1, laps: l, lapMs: 7000 }); }
  eq(a.state, RACE.STATE.FINISHED, 'con l\'autorità all\'app il traguardo chiude la gara');
}

/* ---------- chi comanda: la formula ---------- */
{
  const A = SISTEMI.authority;
  eq(A({ control: true, raceState: true }), 'app', 'se accetta comandi, comanda l\'app');
  eq(A({ control: false, raceState: true }), 'sistema', 'annuncia ma non obbedisce: comanda lui');
  eq(A({ control: false, raceState: false }), 'app', 'né l\'uno né l\'altro: comanda l\'app');
  eq(A(null), 'app');
  eq(A(SISTEMI.get('sim').caps), 'app', 'il simulatore obbedisce');
}

/* ---------- azzeramento ---------- */
{
  const r = newRace({ guidatori: [{ slot: 1, name: 'Roberto' }] });
  r.command('start');
  r.feed({ type: 'lap', slot: 1, laps: 4, lapMs: 8000 });
  r.command('reset');
  eq(r.state, RACE.STATE.IDLE);
  eq(r.guidatore(1).laps, 0);
  eq(r.guidatore(1).bestLapMs, null);
  eq(r.guidatore(1).name, 'Roberto', 'azzerare la gara NON cancella i guidatori');
  eq(r.elapsedMs(), 0);
}

/* ---------- telemetria ---------- */
{
  const r = newRace({ guidatori: [{ slot: 1 }] });
  r.feed({ type: 'telemetry', slot: 1, fuel: 42, reserve: false, pit: true });
  eq(r.guidatore(1).fuel, 42);
  eq(r.guidatore(1).pit, true);
  r.feed({ type: 'telemetry', slot: 1, fuel: null, reserve: true });
  eq(r.guidatore(1).reserve, true);
  eq(r.guidatore(1).pit, true, 'un campo non citato resta com\'era');
}

/* ---------- registro dei sistemi ---------- */
{
  const def = SISTEMI.get('sim');
  eq(def.id, 'sim');
  eq(def.caps.control, true);
  eq(def.caps.needsUserGesture, false, 'i valori dichiarati vincono sui predefiniti');
  eq(SISTEMI.available(def), true, 'il simulatore non ha bisogno di nessun bus');
  eq(SISTEMI.available({ bus: 'serial' }), typeof navigator !== 'undefined' && 'serial' in navigator);
  eq(SISTEMI.list().some(d => d.id === 'sim'), true);
  assert.throws(() => SISTEMI.create('inesistente'), /sconosciuto/);
}

/* ---------- ?sistemi= : quali sistemi mostrare nel menu ---------- */
{
  /* Gli id del cronometro, nell'ordine in cui la pagina li registra. Qui in node
     c'è solo la simulazione: la funzione prende l'elenco da fuori apposta. */
  const IDS = ['sim', 'ds200', 'ds300', 'esp32', 'ble', 'oxigen'];
  const f = (x) => SISTEMI.ammessi(x, IDS);
  eq(f(null), { elenco: null, ignoti: [] }, 'senza parametro nessun filtro: il menu ha tutto');
  eq(f('oxigen').elenco, ['oxigen']);
  eq(f('OXIGEN').elenco, ['oxigen'], 'maiuscole o minuscole non contano');
  eq(f('oxigen,ds200').elenco, ['ds200', 'oxigen'], "l'ordine è quello del menu, non quello dell'indirizzo");
  eq(f('oxigen sim').elenco, ['sim', 'oxigen'], 'anche separati da spazi (un «+» nell\'indirizzo diventa spazio)');
  eq(f('oxigen oxigen').elenco, ['oxigen'], 'un doppione vale una volta');
  eq(f('oxigen,,pippo'), { elenco: ['oxigen'], ignoti: ['pippo'] }, 'un nome sconosciuto si ignora, e si sa quale');
  eq(f(''), { elenco: null, ignoti: [] }, '?sistemi= vuoto: nessun filtro, non un menu vuoto');
  eq(f('pippo,pluto,pippo'), { elenco: null, ignoti: ['pippo', 'pluto'] },
     'nessun nome valido: nessun filtro (un menu vuoto lascerebbe la pagina senza niente)');
  eq(SISTEMI.ammessi('sim').elenco, ['sim'], 'di norma gli id sono quelli registrati');
  eq(SISTEMI.ammessi('oxigen').elenco, null, 'un sistema che la pagina non ha caricato non c\'è');
}

/* ---------- simulatore: stesso seme, stessa gara ---------- */
{
  const a = SIM.plan({ seed: 7, cars: 4, maxLaps: 10 });
  const b = SIM.plan({ seed: 7, cars: 4, maxLaps: 10 });
  eq(JSON.stringify(a.events), JSON.stringify(b.events), 'il seme rende la gara ripetibile');

  const d = SIM.plan({ seed: 8, cars: 4, maxLaps: 10 });
  assert.notStrictEqual(JSON.stringify(a.events), JSON.stringify(d.events), 'semi diversi, gare diverse');

  eq(a.cars.length, 4);
  eq(a.events.every((e, i, arr) => i === 0 || arr[i - 1].at <= e.at), true, 'eventi in ordine di tempo');

  const giri = a.events.filter(e => e.ev.type === 'lap');
  eq(giri.length, 40, '4 guidatori x 10 giri');
  eq(giri.every(e => e.ev.lapMs > 0 && e.ev.laps > 0), true);

  // benzina: cala, va in riserva, e ai box torna piena. Con 6 unita' a giro su
  // 99 il serbatoio dura ~16 giri, quindi qui serve una gara piu' lunga.
  const lunga = SIM.plan({ seed: 7, cars: 2, maxLaps: 20 });
  const tele = lunga.events.filter(e => e.ev.type === 'telemetry').map(e => e.ev);
  eq(tele.some(e => e.reserve), true, 'prima o poi si va in riserva');
  eq(tele.some(e => e.pit), true, 'e prima o poi si rifornisce');
  eq(tele.every(e => e.fuel >= 0 && e.fuel <= SIM.DEFAULTS.fuelStart), true);
  // il giro del rifornimento e' piu' lungo: la sosta si vede nei tempi. Il
  // confronto e' con il giro piu' veloce di QUELLA auto, non con un numero
  // fisso: ogni guidatore ha il suo passo.
  const soste = lunga.events.filter(e => e.ev.type === 'telemetry' && e.ev.pit);
  eq(soste.length > 0, true, 'nei 20 giri ci sta almeno una sosta');
  soste.forEach((s) => {
    const giro = lunga.events.find(e => e.ev.type === 'lap' && e.at === s.at && e.ev.slot === s.ev.slot);
    const veloce = Math.min(...lunga.events
      .filter(e => e.ev.type === 'lap' && e.ev.slot === s.ev.slot).map(e => e.ev.lapMs));
    eq(giro.ev.lapMs > veloce + SIM.DEFAULTS.pitMs * 0.8, true, 'il giro con sosta e\' molto piu\' lento');
  });
}

/* ---------- simulatore + motore: una gara intera, in automatico ---------- */
{
  const p = SIM.plan({ seed: 99, cars: 4, maxLaps: 60 });
  const clock = fakeClock(0);
  const r = new RACE.Race({
    now: clock.now, mode: 'gp', targetLaps: 15,
    guidatori: [{ slot: 1 }, { slot: 2 }, { slot: 3 }, { slot: 4 }]
  });
  let fine = null;
  r.on('end', (e) => { if (!fine) fine = e; });
  r.command('start');
  for (const item of p.events) {
    clock.t = item.at;
    r.feed(item.ev);
    if (fine) break;
  }
  eq(r.state, RACE.STATE.FINISHED, 'la gara finisce da sola');
  eq(fine.winner.laps >= 15, true, 'il vincitore ha tagliato il traguardo');
  eq(fine.winner.finishPos, 1);
  eq(fine.standings[0].slot, fine.winner.slot);
  // nessuno puo' avere piu' giri del vincitore quando la bandiera e' gia' scesa
  eq(fine.standings.every(g => g.laps <= fine.winner.laps), true);
  // ognuno ha un giro veloce sensato
  eq(fine.standings.every(g => g.bestLapMs > 3000 && g.bestLapMs < 30000), true);
}

/* ---------- frame ripetuti: la centralina li manda TRE volte ---------- */
{
  /* Il DS200 ripete ogni frame tre volte. Chiudere una gara gia' chiusa non e'
     un evento: senza la guardia in _finish, la voce annunciava il vincitore
     tre volte di fila. */
  const r = newRace({ mode: 'gp', targetLaps: 3 });
  let fini = 0;
  r.on('end', () => fini++);
  r.feed({ type: 'state', state: 'running' });
  r._clock.adv(5000);
  r.feed({ type: 'lap', slot: 1, laps: 1, lapMs: 5000 });

  r.feed({ type: 'state', state: 'finished' });
  r.feed({ type: 'state', state: 'finished' });
  r.feed({ type: 'state', state: 'finished' });
  eq(fini, 1, "'end' una volta sola anche se il frame arriva tre volte");

  // e nemmeno lo stop manuale la richiude
  r.command('stop');
  eq(fini, 1, 'nemmeno uno stop dopo la fine riapre e richiude la gara');

  // ma una gara NUOVA puo' finire di nuovo
  r.command('newrace');
  r.feed({ type: 'state', state: 'running' });
  r.feed({ type: 'state', state: 'finished' });
  eq(fini, 2, 'una gara nuova pero' + String.fromCharCode(39) + ' finisce davvero');
}

/* ---------- rinominare non e' un cambio di roster ---------- */
{
  /* 'roster' vuol dire "chi c'e' e' cambiato", e chi ascolta ridisegna l'elenco
     da capo — cancellando la casella di testo sotto le dita di chi sta
     scrivendo. Rinominare non cambia chi c'e'. */
  const r = newRace({});
  r.guidatore(1);
  let roster = 0, rename = 0;
  r.on('roster', () => roster++);
  r.on('rename', () => rename++);

  'Roberto'.split('').forEach((_, i) => r.rename(1, 'Roberto'.slice(0, i + 1)));
  eq(roster, 0, 'sette lettere, zero eventi roster');
  eq(rename, 7, 'ma sette eventi rename, uno per lettera');
  eq(r.bySlot[1].name, 'Roberto');

  // aggiungere e togliere invece SI'
  r.guidatore(2);
  eq(roster, 1, 'un posto nuovo cambia il roster');
  r.removeGuidatore(2);
  eq(roster, 2, 'e toglierlo pure');
}

/* ======================= il semaforo ======================================= */

/* Una coda di timer finti, ordinata per scadenza: il tempo lo muoviamo noi.
   `scatta(ritardo)` fa partire il prossimo timer `ritardo` ms DOPO la sua
   scadenza, come un browser che arriva tardi. */
function codaTimer(t0) {
  let ora = t0 || 0, id = 0, q = [];
  const T = {
    now: () => ora,
    setTimeout: (f, ms) => { const h = ++id; q.push({ at: ora + Math.max(0, ms || 0), f, h }); return h; },
    clearTimeout: (h) => { q = q.filter((x) => x.h !== h); },
    prossimo: () => { q.sort((a, b) => a.at - b.at || a.h - b.h); return q[0] || null; },
    scatta: (ritardo) => { const x = T.prossimo(); if (!x) return false; q.shift(); ora = x.at + (ritardo || 0); x.f(); return true; },
    avanza: (ms) => {
      const fine = ora + ms;
      for (let x = T.prossimo(); x && x.at <= fine; x = T.prossimo()) { q.shift(); ora = x.at; x.f(); }
      ora = fine;
    },
    get ora() { return ora; }, get coda() { return q.length; }
  };
  return T;
}
/* Gli stessi timer finti al posto di quelli globali (setTimeout, clearTimeout,
   Date.now), per i sistemi che usano quelli del browser. Da rimettere a posto. */
function timerGlobaliFinti(t0) {
  const salva = { st: globalThis.setTimeout, ct: globalThis.clearTimeout, now: Date.now };
  const T = codaTimer(t0);
  globalThis.setTimeout = T.setTimeout; globalThis.clearTimeout = T.clearTimeout; Date.now = T.now;
  T.ripristina = () => { globalThis.setTimeout = salva.st; globalThis.clearTimeout = salva.ct; Date.now = salva.now; };
  return T;
}
/* Un sistema finto che raccoglie quello che manda, con l'istante. */
function raccogli(T) { const evs = []; return { evs, send: (ev) => evs.push({ t: T.now(), ev }) }; }

/* ---------- semaforo: il piano (funzione pura) ---------- */
{
  let p = SEM.piano('f1', () => 0);
  eq(p.luci, 5);
  eq(p.passi.map((x) => x.at), [0, 1000, 2000, 3000, 4000], 'F1: una luce al secondo, la prima subito');
  eq(p.passi.map((x) => x.accese), [1, 2, 3, 4, 5]);
  eq(p.viaMs, 4500, 'F1 con l\'attesa più corta: via a 4,5 s dal tocco');
  p = SEM.piano('f1', () => 0.9999);
  eq(Math.abs(p.viaMs - 6500) <= 1, true, 'F1 con l\'attesa più lunga: via a ~6,5 s (' + p.viaMs + ')');
  let tutti = true;
  for (let i = 0; i < 1000; i++) { const v = SEM.piano('f1', Math.random).viaMs; if (v < 4500 || v > 6500) tutti = false; }
  eq(tutti, true, '1000 semafori F1 a caso: il via sempre fra 4,5 e 6,5 s');
  p = SEM.piano(3);
  eq(p.passi.map((x) => x.at), [0, 1000, 2000], '3 s: tre luci, una al secondo');
  eq(p.viaMs, 3000, 'e il via a 3 s esatti, come prima');
  eq(SEM.piano(2).viaMs, 2000);
  eq(SEM.piano(5).viaMs, 5000);
  eq(SEM.piano(5).luci, 5);
  eq(SEM.valido('x'), false); eq(SEM.valido(4), false); eq(SEM.valido(null), false);
  eq(SEM.valido(0), false, '«Subito» non vale per oXigen');
  eq(SEM.valido(0, true), true, 'vale per la simulazione');
  eq(SEM.valido('3'), true, 'un numero salvato come testo resta valido');
  eq(SEM.norma('5'), 5);
  eq(SEM.valori(false).map((x) => x.v), ['f1', 2, 3, 5]);
  eq(SEM.valori(true).map((x) => x.v), ['f1', 2, 3, 5, 0], '«Subito» in fondo, solo per la simulazione');
  eq(SEM.DFLT, 'f1', 'di serie la partenza F1');
}

/* ---------- semaforo: la catena di timer ---------- */
{
  const T = codaTimer(10000);
  const sis = raccogli(T);
  let verdi = 0;
  const h = SEM.parti(sis, 'f1', { rnd: () => 0, alVerde: () => { verdi++; return true; }, timers: T });
  eq(sis.evs.map((x) => x.ev), [{ type: 'semaforo', luci: 5, accese: 1 }], 'la prima luce parte SUBITO, dentro il tocco');
  eq(h.attivo(), true);
  T.avanza(10000);
  eq(sis.evs.map((x) => [x.t - 10000, x.ev.type, x.ev.accese || x.ev.state]),
     [[0, 'semaforo', 1], [1000, 'semaforo', 2], [2000, 'semaforo', 3], [3000, 'semaforo', 4], [4000, 'semaforo', 5],
      [4500, 'state', 'running']], 'cinque luci ai loro istanti, poi UN solo running allo spegnimento');
  eq(verdi, 1, 'alVerde chiamata una volta');
  eq(h.attivo(), false, 'dopo il via il semaforo è spento');
  eq(h.annulla(), false, 'e annullarlo non fa niente');
  eq(T.coda, 0, 'nessun timer rimasto');
}
{
  const T = codaTimer(0);
  const sis = raccogli(T);
  const h = SEM.parti(sis, 'f1', { rnd: () => 0.5, timers: T });
  T.avanza(2500);
  eq(h.annulla(), true, 'annullato a metà: torna true');
  eq(h.annulla(), false, 'una seconda volta: false');
  const n = sis.evs.length;
  T.avanza(10000);
  eq(sis.evs.length, n, 'e dopo non esce più niente');
  eq(sis.evs.some((x) => x.ev.type === 'state'), false, 'annulla() non manda eventi: li manda chi annulla');
}
{
  const T = codaTimer(0);
  const sis = raccogli(T);
  SEM.parti(sis, 3, { alVerde: () => false, timers: T });
  T.avanza(10000);
  const stati = sis.evs.filter((x) => x.ev.type === 'state').map((x) => x.ev.state);
  eq(stati, ['aborted'], 'se al via il sistema non parte: un solo aborted, nessun running');
}
{
  /* Un timer che arriva tardi non sposta i passi dopo: la catena è ancorata
     all'istante del tocco, non all'ultimo timer. */
  const T = codaTimer(0);
  const sis = raccogli(T);
  SEM.parti(sis, 5, { timers: T });
  T.scatta(300);                                   // la seconda luce arriva a 1300
  eq(sis.evs[1].t, 1300);
  eq(T.prossimo().at, 2000, 'la terza resta a 2000, non a 2300');
  T.avanza(10000);
  eq(sis.evs.map((x) => x.t), [0, 1300, 2000, 3000, 4000, 5000], 'il via a 5 s esatti anche con un passo in ritardo');
}

/* ---------- la simulazione col semaforo (timer globali finti) ---------- */
{
  const T = timerGlobaliFinti(1000000);
  try {
    const crea = (sem, seed) => {
      const s = SISTEMI.create('sim', { values: { seed: seed || 11, speed: 1, semaforo: sem }, cars: 2, settings: { maxLaps: 3 } });
      const evs = [];
      s.on('event', (ev) => evs.push({ t: Date.now(), ev }));
      s.connect();
      evs.length = 0;
      return { s, evs };
    };
    const fine = () => T.avanza(60 * 60 * 1000);
    /* Dalla 0.9.0 il piano non finisce: quando la prima auto arriva in fondo ne
       comincia un altro, coi giri che continuano (sim.js, «Il piano non
       finisce»). Fin lì gli eventi sono ESATTAMENTE quelli di SIM.plan(); dopo,
       quelli del piano rimasti ci sono tutti e in ordine, mescolati coi nuovi. */
    const comeIlPiano = (evs, piano, msg) => {
      const ultimo = {};
      piano.forEach((e) => { if (e.ev.type === 'lap') ultimo[e.ev.slot] = e.at; });
      const primaFine = Math.min(...Object.values(ultimo));
      const k = piano.filter((e) => e.at <= primaFine).length;
      eq(evs.slice(0, k).map((x) => x.ev), piano.slice(0, k).map((e) => e.ev), msg);
      let j = 0;
      evs.forEach((x) => { if (j < piano.length && JSON.stringify(x.ev) === JSON.stringify(piano[j].ev)) j++; });
      eq(j, piano.length, msg + ' (e dopo, tutto il resto del piano, in ordine)');
    };

    /* «Subito»: la sequenza di sempre, identica. */
    let { s, evs } = crea(0);
    eq(s.caps.startSequence, false, '«Subito»: il via lo dà il motore, come prima');
    eq(SIM.def.caps.startSequence, false, 'e nella definizione resta falso');
    eq(s.command('start'), true);
    fine();
    const pianoT = SIM.plan(s.settings).events;
    eq(evs[0].ev, { type: 'state', state: 'running' });
    comeIlPiano(evs.slice(1), pianoT, '«Subito»: running, poi gli eventi di SIM.plan(), identici fino alla prima auto in fondo al piano');
    {
      const giri = evs.filter((x) => x.ev.type === 'lap' && x.ev.slot === 1).map((x) => x.ev.laps);
      eq(giri.length > 3 && giri.every((l, i) => l === i + 1), true,
         'dopo il piano (3 giri) la pista finta continua, coi giri che continuano: 1, 2, 3, 4, …');
    }

    /* «3 s»: newrace, tre luci, running a +3 s, poi lo stesso piano. */
    ({ s, evs } = crea(3));
    eq(s.caps.startSequence, true, 'con un semaforo il via lo dà la simulazione');
    const t0 = Date.now();
    s.command('start');
    eq(s.command('start'), false, 'un secondo «Via!» durante le luci non rifà il semaforo');
    fine();
    eq(evs.slice(0, 5).map((x) => [x.t - t0, x.ev.type, x.ev.state || x.ev.accese]),
       [[0, 'state', 'newrace'], [0, 'semaforo', 1], [1000, 'semaforo', 2], [2000, 'semaforo', 3], [3000, 'state', 'running']],
       '«3 s»: newrace, tre luci, il via a 3 s');
    comeIlPiano(evs.slice(5), pianoT, 'e dopo il via la stessa gara, evento per evento');
    eq(evs[5].t - t0, 3000 + SIM.plan(s.settings).events[0].at, 'col piano che parte dal via');

    /* F1: stesso seme, stesso semaforo (un generatore suo, separato dalla gara). */
    const viaDi = (seed) => {
      const x = crea('f1', seed); const t = Date.now(); x.s.command('start'); fine();
      return x.evs.find((e) => e.ev.type === 'state' && e.ev.state === 'running').t - t;
    };
    const v1 = viaDi(11), v2 = viaDi(11);
    eq(v1, v2, 'F1 con lo stesso seme in due istanze: lo stesso via (' + v1 + ' ms)');
    eq(v1, SEM.piano('f1', SIM.mulberry32((11 ^ SIM.MESCOLA_SEM) >>> 0)).viaMs, 'e lo si sa calcolare da fuori');
    eq(v1 >= 4500 && v1 <= 6500, true);
    eq(JSON.stringify(SIM.plan({ seed: 11, cars: 2, maxLaps: 3 }).events),
       JSON.stringify(SIM.plan({ seed: 11, cars: 2, maxLaps: 3 }).events), 'e plan() non cambia');

    /* ⭐ Un GP più lungo del piano finisce (dalla 0.9.0: il piano si allunga).
       Prima la pista finta si fermava in fondo al piano, e un GP a 250 giri con
       la simulazione di serie non arrivava mai alla bandiera. */
    {
      const g = SISTEMI.create('sim', { values: { seed: 11, speed: 1, semaforo: 0 }, cars: 2, settings: { maxLaps: 3 } });
      const r = new RACE.Race({ now: () => Date.now(), mode: 'gp', targetLaps: 10 });
      g.on('event', (ev) => r.feed(ev));
      g.connect();
      r.command('start'); g.command('start');
      fine();
      eq([r.state, r.standings()[0].laps], ['finished', 10], 'un GP a 10 giri con un piano da 3 arriva alla bandiera');
      g.command('stop');
    }

    /* Stop durante le luci: interrotta, e niente via. */
    ({ s, evs } = crea('f1'));
    s.command('start');
    T.avanza(2500);
    eq(s.command('stop'), true);
    eq(evs[evs.length - 1].ev, { type: 'state', state: 'aborted' }, 'Stop durante le luci: aborted');
    T.avanza(10000);
    eq(evs.some((x) => x.ev.state === 'running' || x.ev.type === 'lap'), false, 'e dopo 10 s nessun via, nessun giro');

    /* Azzera durante le luci: niente eventi, niente via. */
    ({ s, evs } = crea('f1'));
    s.command('start');
    T.avanza(1500);
    const n = evs.length;
    eq(s.command('reset'), true);
    eq(evs.length, n, 'Azzera durante le luci: nessun evento (le spegne il motore, che va «In attesa»)');
    T.avanza(10000);
    eq(evs.length, n, 'e dopo niente');

    /* ⭐ Azzera durante la gara FERMA la simulazione (prima no: il primo giro
       dopo faceva ripartire il cronometro a giri avanzati). */
    ({ s, evs } = crea(0));
    s.command('start');
    T.avanza(9000);
    eq(evs.some((x) => x.ev.type === 'lap'), true, 'la gara gira');
    s.command('reset');
    const m = evs.length;
    T.avanza(60 * 1000);
    eq(evs.length, m, 'Azzera durante la gara: nessun giro dopo');

    /* Disconnetti durante le luci: interrotta. */
    ({ s, evs } = crea('f1'));
    s.command('start');
    T.avanza(1000);
    s.disconnect();
    eq(evs[evs.length - 1].ev, { type: 'state', state: 'aborted' }, 'Disconnetti durante le luci: aborted');
    T.avanza(10000);
    eq(evs.some((x) => x.ev.state === 'running'), false);

    /* ⭐ Disconnetti a gara in corso: interrotta anche lei, col motore vero
       dietro. Prima il motore restava «In gara» e il cronometro scorreva su una
       gara che nessuno correva più (e si poteva passare a un altro sistema col
       motore ancora «In gara» e «Via!» spento). */
    for (const sem of [0, 'f1']) {
      ({ s, evs } = crea(sem));
      const r = new RACE.Race({ now: () => Date.now(), mode: 'pratica' });
      s.on('event', (ev) => r.feed(ev));
      if (sem === 0) r.command('start');                   // «Subito»: il via lo dà il motore
      s.command('start');
      T.avanza(12000);
      eq(r.state, RACE.STATE.RUNNING, (sem || 'Subito') + ': la gara gira');
      s.disconnect();
      eq(evs[evs.length - 1].ev, { type: 'state', state: 'aborted' }, (sem || 'Subito') + ': Disconnetti a gara in corso → aborted');
      eq(r.state, RACE.STATE.ABORTED, 'e il motore la dà per interrotta');
      const fermo = r.elapsedMs();
      T.avanza(5000);
      eq(r.elapsedMs(), fermo, 'col cronometro fermo');
    }
    /* Ma una gara già chiusa (Stop) o azzerata non si interrompe di nuovo. */
    for (const cmd of ['stop', 'reset']) {
      ({ s, evs } = crea(0));
      s.command('start');
      T.avanza(9000);
      s.command(cmd);
      const n = evs.length;
      s.disconnect();
      eq(evs.length, n, 'Disconnetti dopo ' + cmd + ': nessun evento');
    }
    /* E in pausa: interrotta. */
    ({ s, evs } = crea(0));
    s.command('start');
    T.avanza(9000);
    s.command('pause');
    s.disconnect();
    eq(evs[evs.length - 1].ev, { type: 'state', state: 'aborted' }, 'Disconnetti in pausa: aborted');

    /* ⭐ (0.9.1) Le opzioni cambiate a simulazione collegata: `aggiorna`. Fino
       alla 0.9.0 valevano solo per una simulazione nuova (l'utente: «il
       semaforo è attivo non subito, ma alla seconda gara»). */
    {
      const luciDi = (evs) => evs.filter((x) => x.ev.type === 'semaforo').map((x) => x.ev.luci)[0];
      ({ s, evs } = crea('f1'));
      const capsEv = [];
      s.on('caps', (c) => capsEv.push(c.startSequence));
      const opz = (v, extra) => Object.assign({ values: Object.assign({ seed: 11, speed: 1, semaforo: 'f1' }, v), cars: 2 }, extra);
      s.aggiorna(opz({ semaforo: 2 }));
      s.command('start');
      eq(luciDi(evs), 2, 'semaforo cambiato a simulazione collegata: il via subito dopo ha due luci');
      T.avanza(10000);
      s.command('stop');
      /* durante le luci: la partenza resta com'è, la scelta vale dopo */
      evs.length = 0;
      s.command('start');
      s.aggiorna(opz({ semaforo: 5 }));
      eq(s.tipoSem, 2, 'cambiato durante le luci: la partenza in corso resta da 2 s');
      T.avanza(2000);
      eq(evs.filter((x) => x.ev.type === 'state').map((x) => x.ev.state), ['newrace', 'running'], 'via a 2 s');
      eq(s.tipoSem, 5, 'spente le luci, vale il semaforo nuovo');
      s.command('stop');
      /* «Subito»: cambia chi dà il via, e l'interfaccia lo sa subito (evento caps) */
      s.aggiorna(opz({ semaforo: 0 }));
      eq([s.caps.startSequence, capsEv[capsEv.length - 1]], [false, false], '«Subito»: startSequence falso, detto con l\'evento caps');
      /* … ma durante le luci no: si aspetta che si spengano (con l'annullo) */
      s.aggiorna(opz({ semaforo: 3 }));
      evs.length = 0;
      s.command('start');
      s.aggiorna(opz({ semaforo: 0 }));
      eq(s.caps.startSequence, true, 'scelto «Subito» durante le luci: la partenza in corso resta del sistema');
      s.command('stop');
      eq([evs[evs.length - 1].ev.state, s.caps.startSequence], ['aborted', false], 'annullata la partenza, vale «Subito»');
      /* seme, velocità e posti: dalla prossima gara, non a metà */
      ({ s, evs } = crea(0, 11));
      s.command('start');
      s.aggiorna(opz({ seed: 99, speed: 2, semaforo: 0 }, { cars: 3, posti: [1, 2, 4] }));
      eq([s.settings.seed, s.speed, s._posti().join()], [11, 1, '1,2'], 'a gara in corso seme, velocità e posti restano');
      s.command('stop');
      const raw = [];
      s.on('raw', (r) => raw.push(r));
      evs.length = 0;
      const t1 = Date.now();
      s.command('start');
      eq([s.settings.seed, s.speed, s._posti().join()], [99, 2, '1,2,4'], 'alla gara dopo li prende tutti');
      eq(raw.some((r) => /seme 99/.test(r) && /velocità 2×/.test(r) && /3 guidatori/.test(r)), true, 'e il registro lo dice: ' + raw.join(' | '));
      T.avanza(60000);
      const atteso = SIM.plan({ seed: 99, cars: 3, posti: [1, 2, 4], maxLaps: 3 }).events.filter((e) => e.ev.type === 'lap');
      const visti = evs.filter((x) => x.ev.type === 'lap');
      eq(visti.slice(0, 3).map((x) => [x.ev.slot, x.ev.lapMs, x.t - t1]),
         atteso.slice(0, 3).map((e) => [e.ev.slot, e.ev.lapMs, e.at / 2]),
         'la gara del seme 99, a 2×, coi posti 1, 2 e 4');
      s.command('stop');
      /* fra le manche (dopo un halt) non cambia niente: è la stessa gara */
      ({ s, evs } = crea(0, 11));
      s.command('start');
      T.avanza(20000);
      s.command('halt');
      s.aggiorna(opz({ seed: 99, speed: 2, semaforo: 0 }));
      s.command('start');
      eq([s.settings.seed, s.speed], [11, 1], 'dopo un halt (la manche dopo) seme e velocità restano');
      s.command('stop');
      s.command('start');
      eq([s.settings.seed, s.speed], [99, 2], 'e valgono dalla gara dopo la serie');
      s.command('stop');
      /* ⭐ Un guidatore tolto a gara iniziata esce SUBITO: la pista finta smette
         di mandarne i giri fino alla gara dopo. Senza, al giro dopo il motore
         lo ricreava (un posto di cui la pista parla compare da solo), e alla
         gara dopo restava una riga ferma a zero giri. Chi si aggiunge, anche chi
         era stato tolto, corre dalla gara dopo. Vale anche fra le manche. */
      const giriDi = (evs, slot) => evs.filter((x) => x.ev.type === 'lap' && x.ev.slot === slot).length;
      const daSlot = (evs, slot) => evs.filter((x) => x.ev.slot === slot).length;
      ({ s, evs } = crea(0, 11));
      s.aggiorna(opz({ semaforo: 0 }, { cars: 3, posti: [1, 2, 3] }));
      s.command('start');
      eq(s._posti().join(), '1,2,3', 'tre guidatori simulati');
      T.avanza(20000);
      eq(giriDi(evs, 2) > 0, true, 'l\'auto 2 corre');
      s.aggiorna(opz({ semaforo: 0 }, { cars: 2, posti: [1, 3] }));
      evs.length = 0;
      T.avanza(30000);
      eq([daSlot(evs, 2), giriDi(evs, 1) > 0, giriDi(evs, 3) > 0], [0, true, true], 'tolta a gara in corso: dell\'auto 2 non arriva più niente, le altre corrono');
      s.aggiorna(opz({ semaforo: 0 }, { cars: 3, posti: [1, 2, 3] }));
      T.avanza(30000);
      eq(daSlot(evs, 2), 0, 'rimessa nell\'elenco a gara in corso: corre dalla gara dopo, non da adesso');
      s.aggiorna(opz({ semaforo: 0 }, { cars: 2, posti: [1, 3] }));
      s.command('stop');
      evs.length = 0;
      s.command('start');
      T.avanza(30000);
      eq([s._posti().join(), daSlot(evs, 2)], ['1,3', 0], 'la gara dopo, senza l\'auto 2: niente di suo');
      s.aggiorna(opz({ semaforo: 0 }, { cars: 3, posti: [1, 2, 3] }));
      s.command('stop');
      evs.length = 0;
      s.command('start');
      T.avanza(30000);
      eq(giriDi(evs, 2) > 0, true, 'rimessa fra una gara e l\'altra: la gara dopo corre');
      s.command('stop');
      /* fra le manche: tolta durante l'intervallo, non torna alla manche dopo */
      ({ s, evs } = crea(0, 11));
      s.aggiorna(opz({ semaforo: 0 }, { cars: 2, posti: [1, 2] }));
      s.command('start');
      T.avanza(20000);
      s.command('halt');
      T.avanza(10);
      s.aggiorna(opz({ semaforo: 0 }, { cars: 1, posti: [1] }));
      evs.length = 0;
      s.command('start');
      T.avanza(30000);
      eq([daSlot(evs, 2), giriDi(evs, 1) > 0], [0, true], 'tolta fra le manche: alla manche dopo l\'auto 2 non corre, l\'auto 1 sì');
      s.command('stop');
      /* con i posti 1..n la gara è identica a quella di sempre */
      eq(JSON.stringify(SIM.plan({ seed: 7, cars: 3 }).events), JSON.stringify(SIM.plan({ seed: 7, cars: 3, posti: [1, 2, 3] }).events),
         'plan() coi posti 1..n: identico a prima');
      eq(SISTEMI.create('sim', { values: {}, cars: 2 }).caps.slots, 8, 'collegata, la simulazione regge sempre 8 posti (non si stringe su quelli di adesso)');
    }
  } finally { T.ripristina(); }
}

/* ---------- oXigen: il semaforo e gli annulli (sessione del dongle finta) ---------- */
{
  /* Caricato qui e non in cima: il test di `?sistemi=` qui sopra vuole oXigen
     NON registrato. La sessione del dongle è finta: conta gli stati chiesti, e
     può rifiutare GARA come farebbe un dongle non più agganciato. */
  require('../oxigen/dongle.js');
  require('./sistemi/oxigen.js');
  const OXS = globalThis.SIS_OXIGEN;
  const T = timerGlobaliFinti(5000000);
  try {
    const crea = (values) => {
      const s = OXS.def.create({ values: values || {} });
      const evs = [], raw = [], stati = [];
      s.on('event', (ev) => evs.push(ev));
      s.on('raw', (r) => raw.push(r));
      s.sess = { fase: 'synced', st: 0x0f, rifiuta: false,
                 stato(k) { stati.push(k); return !(k === 'run' && this.rifiuta); } };
      return { s, evs, raw, stati, statiGara: () => evs.filter((e) => e.type === 'state').map((e) => e.state) };
    };
    eq(crea({}).s.tipoSem, 'f1', 'oXigen senza una scelta salvata: F1');
    eq(crea({ semaforo: 3 }).s.tipoSem, 3, 'un 3 salvato con le versioni di prima resta 3');
    eq(crea({ semaforo: 0 }).s.tipoSem, 'f1', '«Subito» non vale per oXigen: F1');
    eq(OXS.def.options.find((o) => o.id === 'semaforo').dflt, 'f1');

    /* ⭐ (0.9.1) Le opzioni cambiate a dongle collegato valgono subito: il
       semaforo dal «Via!» dopo (le luci accese restano quelle), «A fine gara»
       dallo Stop dopo, anche della gara in corso. */
    {
      const y = crea({ semaforo: 'f1', fine: 'stop' });
      y.s.aggiorna({ values: { semaforo: 3, fine: 'free' } });
      y.s.command('start');
      eq(y.evs.filter((e) => e.type === 'semaforo')[0].luci, 3, 'semaforo cambiato a dongle collegato: il via subito dopo ha tre luci');
      y.s.aggiorna({ values: { semaforo: 5, fine: 'free' } });
      T.avanza(3000);
      eq(y.statiGara(), ['newrace', 'running'], 'cambiato durante le luci: la partenza in corso resta da 3 s');
      y.s.command('stop');
      eq(y.stati.slice(-1), ['free'], '«A fine gara: Gara libera» scelto a gara collegata: lo Stop manda la gara libera');
      y.evs.length = 0;
      y.s.command('start');
      eq(y.evs.filter((e) => e.type === 'semaforo')[0].luci, 5, 'e il via dopo ha le cinque luci scelte durante le luci di prima');
      y.s.command('stop');
      eq(OXS.def.options.every((o) => !o.vale), true, 'con oXigen nessuna opzione aspetta il collegamento dopo');
    }

    let x = crea({ semaforo: 2 });
    x.s.command('start');
    T.avanza(5000);
    eq(x.statiGara(), ['newrace', 'running'], 'la partenza normale: newrace, poi running allo spegnimento');
    eq(x.stati, ['stop', 'run'], 'al dongle: STOP al tocco, GARA allo spegnimento');

    /* ⭐ GARA rifiutato al via: prima si usciva in silenzio e il cronometro restava
       su «Pronti…» con «Via!» spento. */
    x = crea({ semaforo: 2 });
    x.s.sess.rifiuta = true;
    x.s.command('start');
    T.avanza(5000);
    eq(x.statiGara(), ['newrace', 'aborted'], 'GARA rifiutato allo spegnimento: la partenza risulta interrotta');
    eq(x.raw.includes('sys.oxigen.goFailed'), true, 'e il registro dice perché');

    /* Stop durante le luci, anche con «A fine gara: Gara libera»: il dongle resta in STOP. */
    x = crea({ semaforo: 'f1', fine: 'free' });
    x.s.command('start');
    T.avanza(2000);
    eq(x.s.command('stop'), true);
    eq(x.stati, ['stop', 'stop'], 'Stop durante le luci: il dongle resta in STOP, non in gara libera');
    eq(x.statiGara(), ['newrace', 'aborted']);
    eq(x.raw.includes('sys.oxigen.lightsStop'), true);
    T.avanza(10000);
    eq(x.stati.includes('run') || x.statiGara().includes('running'), false, 'e il via non arriva più');

    /* ⭐ Il dongle perso durante le luci: prima l'interruzione partiva solo a gara
       in corso, e il cronometro restava su «Pronti…». */
    x = crea({ semaforo: 'f1' });
    x.s.command('start');
    T.avanza(1000);
    x.s._chiusa({ persa: true });
    eq(x.statiGara(), ['newrace', 'aborted'], 'dongle staccato durante le luci: interrotta');
    eq(x.raw.includes('sys.oxigen.lightsLost'), true);
    T.avanza(10000);
    eq(x.statiGara().includes('running'), false);

    /* Azzera durante le luci: gara libera, in silenzio (nessun aborted: lo stato
       «In attesa» lo mette il motore). */
    x = crea({ semaforo: 'f1' });
    x.s.command('start');
    T.avanza(1000);
    x.s.command('reset');
    eq(x.stati, ['stop', 'free'], 'Azzera durante le luci: gara libera');
    eq(x.statiGara(), ['newrace'], 'senza nessun aborted');
    T.avanza(10000);
    eq(x.stati.includes('run'), false, 'e niente via');

    /* Un giro durante le luci è scartato. */
    x = crea({ semaforo: 'f1' });
    x.s.command('start');
    x.s._auto({ d: { id: 1, cnt: 4000 }, contati: 0, nuovoRif: false });
    x.s._auto({ d: { id: 1, cnt: 4000 }, contati: 1, giro: {} });
    eq(x.evs.some((e) => e.type === 'lap'), false, 'un giro durante le luci non arriva al motore');
    eq(x.raw.some((r) => /lapDrop/.test(r)), true, 'ma finisce nel registro');
  } finally { T.ripristina(); }
}

/* ---------- motore: niente autoStart in «Pronti…», e il flag `partenza` ---------- */
{
  const r = newRace({ mode: 'pratica', guidatori: [{ slot: 1 }] });
  r.command('newrace');
  r.feed({ type: 'lap', slot: 1, laps: 1, lapMs: 8000 });
  eq(r.state, RACE.STATE.COUNTDOWN, 'in pratica un giro durante il semaforo non fa partire niente');
  eq(r.guidatore(1).laps, 0, 'e non conta');
}
{
  const r = newRace({ mode: 'gp', guidatori: [{ slot: 1 }] });
  const ev = [];
  r.on('state', (e) => ev.push(e));
  r.command('newrace');
  r.feed({ type: 'state', state: 'running' });
  eq(ev[ev.length - 1].prev, 'countdown');
  eq(ev[ev.length - 1].partenza, true, 'newrace → running: è una partenza');

  const p = newRace({ mode: 'pratica', guidatori: [{ slot: 1 }] });
  const pe = [];
  p.on('state', (e) => pe.push(e));
  p.feed({ type: 'lap', slot: 1, laps: 1, lapMs: 8000 });
  eq(pe[0].state === 'running' && pe[0].prev === 'idle' && pe[0].partenza, true, 'il via della pratica al primo passaggio: partenza');
}
{
  /* La ripresa del DS200: … → paused → running → countdown → running. L'ultimo
     non è una partenza: la voce non deve ridire «Via!». */
  const r = newRace({ mode: 'gp', targetLaps: 25, guidatori: [{ slot: 1 }] });
  const ev = [];
  r.on('state', (e) => ev.push(e));
  r.feed({ type: 'state', state: 'newrace' });
  r.feed({ type: 'state', state: 'countdown' });
  r.feed({ type: 'state', state: 'running' });
  r._clock.adv(5000); r.feed({ type: 'lap', slot: 1, laps: 1, lapMs: 5000 });
  r.feed({ type: 'state', state: 'paused' });
  r.feed({ type: 'state', state: 'running' });
  r.feed({ type: 'state', state: 'countdown' });
  r.feed({ type: 'state', state: 'running' });
  eq(ev.map((e) => e.state), ['countdown', 'running', 'paused', 'running', 'countdown', 'running']);
  eq(ev.map((e) => e.partenza), [false, true, false, false, false, false], 'partenza solo al via vero');
  eq(ev[ev.length - 1].prev, 'countdown');
  eq(r.guidatore(1).laps, 1, 'e la classifica resta');
}

/* ---------- DS200: le fasi della centralina accendono le luci, a ogni frame ---------- */
{
  const CATTURA = [
    'E0 20 15 02 00 00 00 3C A1 00 25 00 00 00 00 00 00 00 39 00 EB',   // fase 1 + programma
    'E0 21 15 02 00 00 00 00 A2 00 00 00 00 00 00 00 00 00 DA 00 EB',   // fase 2
    'E0 22 15 02 00 00 00 00 A3 00 00 00 00 00 00 00 00 00 DC 00 EB',   // fase 3 = via
    'E0 23 15 02 00 00 00 1B A9 00 01 00 01 00 AA AA AA AA A8 00 EB',
    'E0 24 15 02 00 00 00 1B 00 00 02 00 01 00 AA AA AA AA 01 00 EB',
    'E0 25 15 02 00 00 00 1B A9 A8 01 00 02 00 00 05 03 94 47 00 EB',
    'E0 26 15 02 00 00 00 1B 00 A8 02 00 02 00 00 05 05 80 8E 00 EB',
    'E0 27 15 02 00 00 00 00 A5 00 00 00 00 00 00 00 00 00 E3 00 EB',   // pausa
    'E0 28 15 02 00 00 00 00 A6 00 00 00 00 00 00 00 00 00 E5 00 EB',   // fine pausa
    'E0 29 15 02 00 00 00 00 A2 00 00 00 00 00 00 00 00 00 E2 00 EB',   // fase 2 di ripresa
    'E0 2A 15 02 00 00 00 00 A3 00 00 00 00 00 00 00 00 00 E4 00 EB',   // fase 3
    'E0 2B 15 02 00 00 00 1B A9 00 01 00 03 00 00 22 19 71 B6 00 EB',
    'E0 2C 15 02 00 00 00 1B 00 00 02 00 03 00 00 22 31 08 BE 00 EB',
  ].map((h) => h.split(' ').map((x) => parseInt(x, 16)));
  const s = DS.def.create({ values: {} });
  const luci = [], r = newRace({ mode: 'gp', authority: 'sistema', guidatori: [{ slot: 1 }, { slot: 2 }] });
  const stati = [];
  r.on('state', (e) => stati.push(e.state + (e.partenza ? '!' : '')));
  s.on('event', (ev) => {
    if (ev.type === 'semaforo') luci.push(ev.accese + '/' + ev.luci + '@' + r.state);
    else r.feed(ev);
  });
  for (const f of CATTURA) for (let k = 0; k < 3; k++) s._frame(f);   // ogni frame TRE volte
  /* L'evento dice com'è il semaforo, come lo stato dice com'è la gara: parte a
     ogni frame, e il bip unico lo garantisce chi suona (solo se le luci accese
     aumentano: tools/test-cronometro.js). */
  const tre = (x) => [x, x, x];
  eq(luci, [].concat(tre('0/5@countdown'), tre('5/5@countdown'), tre('5/5@countdown')),
     'A1 = barra spenta, A2 = tutte rosse, l\'A2 di ripresa = di nuovo rosse: a ogni frame, come lo stato');
  eq(stati, ['countdown', 'running!', 'paused', 'running', 'countdown', 'running'],
     'gli stati di sempre, con la partenza solo al primo via');
  eq(r.guidatore(1).laps, 3, 'e i giri come prima');

  /* ⭐ Azzera fra due copie di A2: col DS è solo locale (la centralina non riceve
     comandi), e le copie dopo rimettono il motore in «Pronti…». Le luci devono
     tornare con lui: prima una cache nel sistema («questa fase l'ho già detta»)
     sopravviveva all'Azzera, e il via arrivava senza barra né suono. */
  const s2 = DS.def.create({ values: {} });
  const r2 = newRace({ mode: 'gp', authority: 'sistema', guidatori: [{ slot: 1 }, { slot: 2 }] });
  const luci2 = [];
  s2.on('event', (ev) => {
    if (ev.type === 'semaforo') luci2.push(ev.accese + '@' + r2.state);
    else r2.feed(ev);
  });
  for (let k = 0; k < 3; k++) s2._frame(CATTURA[0]);
  s2._frame(CATTURA[1]);
  eq(r2.command('reset'), true);
  eq(r2.state, RACE.STATE.IDLE, 'Azzera: «In attesa»');
  luci2.length = 0;
  s2._frame(CATTURA[1]); s2._frame(CATTURA[1]);
  eq(r2.state, RACE.STATE.COUNTDOWN, 'le copie dopo di A2 rimettono «Pronti…»');
  eq(luci2, ['5@countdown', '5@countdown'], 'e con loro le cinque luci rosse');
}

/* ---------- DS200: A7 o A4 durante il semaforo di ripresa ----------
   La sosta del semaforo di ripresa resta fuori dal tempo di gara anche se la
   gara si chiude lì: prima la si sommava solo uscendo da «In pausa». */
for (const fine of ['aborted', 'finished']) {
  const r = newRace({ mode: 'pratica', authority: 'sistema', guidatori: [{ slot: 1 }] });
  const c = r._clock;
  r.command('newrace');
  r.feed({ type: 'state', state: 'countdown' });
  r.feed({ type: 'state', state: 'running' });          // A3, t = 0
  c.adv(10000); r.feed({ type: 'state', state: 'paused' });     // A5 a 10 s
  c.adv(60000); r.feed({ type: 'state', state: 'running' });    // A6 a 70 s
  r.feed({ type: 'state', state: 'countdown' });                // A2 di ripresa
  c.adv(5000); r.feed({ type: 'state', state: fine });          // A7 / A4 a 75 s
  eq(r.elapsedMs(), 10000, fine + ' durante il semaforo di ripresa: 10 s di gara, non 15 (' + r.elapsedMs() + ')');
  c.adv(5000);
  eq(r.elapsedMs(), 10000, 'e il tempo resta fermo');
}

/* ---------- una gara chiusa senza nessun giro non ha un vincitore ---------- */
{
  const r = newRace({ mode: 'gp', targetLaps: 5, guidatori: [{ slot: 1 }, { slot: 2 }] });
  let fine = null;
  r.on('end', (e) => { fine = e; });
  r.command('start');
  r._clock.adv(2000);
  r.command('stop');
  eq(fine && fine.winner, null, 'Stop a giri zero: nessun vincitore (la voce diceva «Vince Auto 1!»)');
  const r2 = newRace({ mode: 'gp', targetLaps: 5, guidatori: [{ slot: 1 }, { slot: 2 }] });
  let fine2 = null;
  r2.on('end', (e) => { fine2 = e; });
  r2.command('start');
  r2._clock.adv(7000); r2.feed({ type: 'lap', slot: 2, laps: 1, lapMs: 7000 });
  r2.command('stop');
  eq(fine2 && fine2.winner && fine2.winner.slot, 2, 'con un giro fatto, vince chi è in testa');
}

/* ---------- record della gara e ultimo giro (voce e suoni di gara) ---------- */
{
  const r = newRace({ mode: 'gp', targetLaps: 4, guidatori: [{ slot: 1 }, { slot: 2 }] });
  const giri = [], ultimi = [];
  r.on('lap', (e) => giri.push([e.slot, e.laps, e.best, e.record]));
  r.on('lastLap', (e) => ultimi.push([e.slot, e.laps]));
  r.command('start');
  const giro = (slot, laps, lapMs) => { r._clock.adv(lapMs); r.feed({ type: 'lap', slot, laps, lapMs }); };
  giro(1, 1, 7200);     // il primo dato della gara: né migliore né record
  giro(2, 1, 7000);     // più veloce dell'auto 1, ma è il SUO primo giro: non è un record
  giro(1, 2, 7100);     // migliore personale (7100 < 7200), non record (c'è il 7000)
  giro(1, 3, 6900);     // migliore e record; e l'auto 1 comincia l'ultimo giro (3 = 4 - 1)
  giro(2, 2, 6950);     // migliore personale, non record (c'è il 6900)
  giro(2, 3, 6800);     // migliore e record; l'ultimo giro è già stato detto
  r.feed({ type: 'lap', slot: 2, laps: 3, lapMs: 6800 });   // doppione: niente
  eq(giri, [[1, 1, false, false], [2, 1, false, false], [1, 2, true, false],
            [1, 3, true, true], [2, 2, true, false], [2, 3, true, true]],
     'record solo se è anche il migliore personale, e se batte il migliore della gara');
  eq(giri.every(([, , best, record]) => !record || best), true, 'record implica migliore personale');
  eq(ultimi, [[1, 3]], 'ultimo giro: una volta sola, al primo che lo comincia');

  // una gara nuova lo riannuncia
  r.command('stop'); r.command('newrace'); r.command('start');
  giro(2, 1, 7000); giro(2, 2, 7000); giro(2, 3, 7000);
  eq(ultimi, [[1, 3], [2, 3]], 'gara nuova: l\'ultimo giro si riannuncia');
  eq(giri.slice(-3).map((x) => x[3]), [false, false, false], 'e i record ripartono da zero (il primo giro non lo è)');
}
{
  // in pratica non c'è un ultimo giro; con un traguardo di 1 giro nemmeno (il primo È l'ultimo)
  const ultimi = [];
  const p = newRace({ mode: 'pratica', targetLaps: 4 });
  p.on('lastLap', (e) => ultimi.push(e.slot));
  for (let n = 1; n <= 5; n++) p.feed({ type: 'lap', slot: 1, laps: n, lapMs: 7000 });
  const uno = newRace({ mode: 'gp', targetLaps: 1 });
  uno.on('lastLap', (e) => ultimi.push(e.slot));
  uno.command('start');
  uno.feed({ type: 'lap', slot: 1, laps: 1, lapMs: 7000 });
  eq(ultimi, [], 'niente ultimo giro in pratica né con un traguardo di un giro');

  // quando il traguardo è della centralina (DS200), l'ultimo giro è comunque un fatto
  const ds = newRace({ mode: 'gp', targetLaps: 3, authority: 'sistema' });
  ds.on('lastLap', (e) => ultimi.push(e.slot));
  ds.feed({ type: 'state', state: 'running' });
  ds.feed({ type: 'lap', slot: 2, laps: 1, lapMs: 7000 });
  ds.feed({ type: 'lap', slot: 2, laps: 2, lapMs: 7000 });
  eq(ultimi, [2], 'col traguardo della centralina: ultimo giro detto lo stesso');

  // e prima del via, quando i giri non contano, nemmeno
  const pre = newRace({ mode: 'gp', targetLaps: 2 });
  pre.on('lastLap', (e) => ultimi.push('pre'));
  pre.feed({ type: 'lap', slot: 1, laps: 1, lapMs: 7000 });
  eq(ultimi, [2], 'prima del via niente ultimo giro');
}

/* ---------- distacco: la regola, pura (0.8.1) ---------- */
{
  const D = RACE.distaccoTempi;
  eq(D([10, 20], 2, [9, 19], 2), { ms: 1 }, 'stesso giro: un tempo, al passaggio di chi insegue');
  eq(D([10, 20], 2, [9, 19, 25], 3), { ms: 1 }, 'il primo passa il giro dopo, ma DOPO chi insegue: ancora un tempo');
  eq(D([10, 30], 2, [9, 19, 29], 3), { giri: 1 }, 'il primo ha passato il giro dopo PRIMA di chi insegue: 1 giro');
  eq(D([10, 20], 2, [9, 19, 25, 31], 4), { giri: 1 }, 'due giri avanti da allora: al prossimo passaggio sarà comunque doppiato');
  eq(D([], 0, [9], 1), null, 'chi insegue a 0 giri, col primo a 1: non si sa');
  eq(D([], 0, [9, 19, 29], 3), { giri: 2 }, 'chi insegue a 0 giri, col primo a 3: 2 giri');
  eq(D([10, 20, 30], 3, [9, 19], 2), null, 'chi insegue ha più giri del primo: non è il primo, non si sa');
  eq(D([10, 20, 30], 3, [9, 19, 29, 39], 4), { ms: 1 }, 'il secondo, a gara finita, non doppiato: il tempo al suo ultimo passaggio');
  eq(D([10, 20, 50], 3, [11, 21, 51, 57.5], 4), null, 'sorpasso: al giro 3 chi insegue era davanti, il primo ha passato il 4 dopo: non si sa (non «+0.0»)');
  eq(D([10, 20, 50], 3, [11, 21, 50], 3), { ms: 0 }, 'due passaggi nello stesso istante: +0.0, che è vero');
  eq(RACE.formatGap(2340), '+2.3');
  eq(RACE.formatGap(62300), '+1:02.3');
  eq(RACE.formatGap(80), '+0.0');
  eq(RACE.formatGap(null), '—');
  eq(RACE.formatGap(-50), '+0.0', 'un tempo negativo (due passaggi nello stesso istante) non diventa «+-0.1»');
  // la ricerca binaria contro quella lineare, su elenchi a caso
  let s = 7;
  const rnd = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
  for (let k = 0; k < 2000; k++) {
    const kP = Math.floor(rnd() * 12), kI = Math.floor(rnd() * 12);
    const tP = [], tI = [];
    let a = 0, b = 0;
    for (let i = 0; i < kP; i++) { a += 1 + Math.floor(rnd() * 3); tP.push(a); }   // anche istanti uguali
    for (let i = 0; i < kI; i++) { b += Math.floor(rnd() * 3); tI.push(b); }
    let atteso;
    if (kI === 0) atteso = kP >= 2 ? { giri: kP - 1 } : null;
    else if (kI > kP) atteso = null;
    else {
      const n = tP.filter((x) => x <= tI[kI - 1]).length;
      const giri = Math.max(n - kI, kP - kI - 1);
      const ms = tI[kI - 1] - tP[kI - 1];
      atteso = giri >= 1 ? { giri } : ms >= 0 ? { ms } : null;
    }
    eq(D(tI, kI, tP, kP), atteso, 'distaccoTempi come la regola scritta per esteso: ' + JSON.stringify({ tI, tP }));
  }
}

/* ---------- distacco: coi passaggi del motore (0.8.1) ---------- */
{
  /* il difetto della 0.8.0: il primo passa sul traguardo, chi è 2 s dietro
     diventava «+1 giro» finché non passava anche lui */
  const r = newRace({ mode: 'gp', targetLaps: 30, guidatori: [{ slot: 1 }, { slot: 2 }] });
  const c = r._clock;
  const giro = (slot, laps, ms) => { c.adv(ms); r.feed({ type: 'lap', slot, laps, lapMs: 7000 }); };
  r.command('start');
  giro(1, 1, 7000); giro(2, 1, 2000);           // l'auto 2 passa 2 s dopo
  giro(1, 2, 5000);                             // il primo passa il giro 2, l'auto 2 è ancora a 1
  const v = r.vista();
  eq(v.righe.map((x) => x.g.slot), [1, 2]);
  eq(v.righe[1].distacco, { ms: 2000 }, 'il primo passa il giro 2, chi insegue è a 2 s: «+2.0», non «1 giro»');
  eq(RACE.formatGap(v.righe[1].distacco.ms), '+2.0');
  eq(v.righe[0].distacco, null, 'il primo non ha distacco');

  /* una pausa fra i due passaggi resta fuori: 7 s, non 67 */
  const p = newRace({ mode: 'gp', targetLaps: 30, guidatori: [{ slot: 1 }, { slot: 2 }] });
  p.command('start');
  p._clock.adv(7000); p.feed({ type: 'lap', slot: 1, laps: 1, lapMs: 7000 });
  p._clock.adv(3000); p.command('pause');
  p._clock.adv(60000); p.command('resume');
  p._clock.adv(4000); p.feed({ type: 'lap', slot: 2, laps: 1, lapMs: 14000 });
  eq(p.distacco(p.guidatore(2), p.guidatore(1)), { ms: 7000 }, 'in tempo di gara, pause escluse: 7 s');

  /* giri saltati (il sistema passa da 5 a 7): stesso istante, elenco in ordine */
  const q = newRace({ mode: 'gp', targetLaps: 30, guidatori: [{ slot: 1 }, { slot: 2 }] });
  q.command('start');
  for (let l = 1; l <= 5; l++) { q._clock.adv(7000); q.feed({ type: 'lap', slot: 1, laps: l, lapMs: 7000 }); }
  q._clock.adv(14000); q.feed({ type: 'lap', slot: 1, laps: 7, lapMs: 7000 });
  const pass = q._passaggi.get(q.guidatore(1));
  eq(pass.t, [7000, 14000, 21000, 28000, 35000, 49000, 49000], 'i giri mancanti prendono lo stesso istante');
  eq(pass.ms, [7000, 7000, 7000, 7000, 7000, null, 7000], 'e il tempo solo l\'ultimo');
  for (let l = 1; l <= 6; l++) { q._clock.adv(100); q.feed({ type: 'lap', slot: 2, laps: l, lapMs: 7000 }); }
  eq(q.distacco(q.guidatore(2), q.guidatore(1)), { giri: 1 }, 'chi insegue a 6, il primo a 7 passato prima: 1 giro');

  /* Azzera, gara nuova, via e rete di sicurezza azzerano i passaggi */
  const z = newRace({ mode: 'gp', targetLaps: 30, guidatori: [{ slot: 1 }, { slot: 2 }] });
  const conta = () => z.guidatori.map((g) => (z._passaggi.get(g) || { t: [] }).t.length);
  const due = () => { z._clock.adv(7000); z.feed({ type: 'lap', slot: 1, laps: z.guidatore(1).laps + 1, lapMs: 7000 }); };
  z.command('start'); due(); due();
  eq(conta(), [2, 0]);
  z.command('reset'); eq(conta(), [0, 0], 'Azzera: niente passaggi');
  z.command('start'); due(); z.command('stop'); z.command('newrace'); eq(conta(), [0, 0], 'gara nuova: niente passaggi');
  z.command('start'); due(); z.command('stop'); z.command('start'); eq(conta(), [0, 0], 'il via: niente passaggi');
  due(); due(); due();
  z._clock.adv(7000); z.feed({ type: 'lap', slot: 1, laps: 1, lapMs: 7000 });   // ha ricominciato a contare
  eq(conta(), [1, 0], 'la rete di sicurezza: si riparte dal giro che ha riavviato il conto');
  /* un guidatore tolto e rimesso è un oggetto nuovo: niente passaggi di prima */
  z.removeGuidatore(1); z.guidatore(1);
  eq(conta(), [0, 0], 'tolto e rimesso: da capo');

  /* GP finito: il vincitore arrivato, gli altri col tempo al loro ultimo
     passaggio se non erano doppiati, coi giri se lo erano */
  const f = newRace({ mode: 'gp', targetLaps: 3, guidatori: [{ slot: 1 }, { slot: 2 }, { slot: 3 }] });
  f.command('start');
  const g3 = (slot, laps, ms) => { f._clock.adv(ms); f.feed({ type: 'lap', slot, laps, lapMs: 7000 }); };
  g3(1, 1, 7000); g3(2, 1, 1500); g3(3, 1, 3000);
  g3(1, 2, 2500); g3(2, 2, 1500);
  g3(1, 3, 5500);                                 // traguardo: auto 2 è a 2 giri, l'auto 3 a 1
  eq(f.state, RACE.STATE.FINISHED);
  const vf = f.vista();
  eq(vf.righe.map((x) => [x.g.slot, x.arrivato]), [[1, true], [2, false], [3, false]]);
  eq(vf.righe[1].distacco, { ms: 1500 }, 'il secondo, non doppiato: il distacco al suo ultimo passaggio');
  eq(vf.righe[2].distacco, { giri: 1 }, 'il terzo, doppiato prima della fine: 1 giro');

  /* in pratica il distacco non c'è: lì «+3 giri» vorrebbe dire «è entrato dopo» */
  const pr = newRace({ mode: 'pratica', guidatori: [{ slot: 1 }, { slot: 2 }] });
  pr.feed({ type: 'lap', slot: 1, laps: 1, lapMs: 7000 });
  pr._clock.adv(7000); pr.feed({ type: 'lap', slot: 1, laps: 2, lapMs: 7000 });
  pr._clock.adv(1000); pr.feed({ type: 'lap', slot: 2, laps: 1, lapMs: 7000 });
  eq(pr.vista().righe.map((x) => x.distacco), [null, null], 'pratica: distacco null');
  eq(pr.distacco(pr.guidatore(2), pr.guidatore(1)), null);

  /* il sorpasso, coi passaggi del motore: l'auto 2 è davanti di 1 s al giro 5,
     l'auto 1 la passa e taglia il 6 per prima. Finché l'auto 2 non ripassa il
     distacco non si sa (prima diceva «+0.0»), poi torna un tempo. */
  const so = newRace({ mode: 'gp', targetLaps: 30, guidatori: [{ slot: 1 }, { slot: 2 }] });
  so.command('start');
  const sg = (slot, at) => { so._clock.t = at; so.feed({ type: 'lap', slot, laps: so.guidatore(slot).laps + 1, lapMs: 7000 }); };
  for (let l = 1; l <= 5; l++) { sg(2, l * 10000); sg(1, l * 10000 + 1000); }
  eq(so.vista().righe.map((x) => [x.g.slot, x.distacco]), [[2, null], [1, { ms: 1000 }]], 'al giro 5 l\'auto 2 è davanti di 1 s');
  sg(1, 57500);
  eq(so.vista().righe.map((x) => [x.g.slot, x.distacco]), [[1, null], [2, null]], 'subito dopo il sorpasso: non si sa');
  sg(2, 58000);
  eq(so.vista().righe[1].distacco, { ms: 500 }, 'quando l\'auto 2 ripassa: +0.5');

  /* a «In gara» senza un via (un sistema che manda «paused» da fermo e poi
     «running»): l'orologio resta a zero, ma il distacco è giusto */
  const nv = newRace({ mode: 'gp', targetLaps: 30, authority: 'sistema', guidatori: [{ slot: 1 }, { slot: 2 }] });
  nv._clock.t = 1000; nv.feed({ type: 'state', state: 'paused' });
  nv._clock.t = 2000; nv.feed({ type: 'state', state: 'running' });
  eq(nv.startedAt, null, 'senza via non c\'è un inizio');
  nv.feed({ type: 'lap', slot: 1, laps: 1, lapMs: 7000 });
  nv._clock.t = 9000; nv.feed({ type: 'lap', slot: 2, laps: 1, lapMs: 7000 });
  nv._clock.t = 10000; nv.feed({ type: 'lap', slot: 1, laps: 2, lapMs: 7000 });
  eq(nv.distacco(nv.guidatore(2), nv.guidatore(1)), { ms: 7000 }, 'senza un inizio: il distacco in tempo, 7 s (prima «+1 giro»)');
  eq(nv.elapsedMs(), 0, 'e l\'orologio resta quello di prima');
}

/* ---------- traguardo(): la cella guida del tabellone (0.8.1) ---------- */
{
  const r = newRace({ mode: 'gp', targetLaps: 3, guidatori: [{ slot: 1 }, { slot: 2 }] });
  eq(r.traguardo(), { tipo: 'giri', n: 3 }, 'GP prima del via');
  r.command('start');
  eq(r.traguardo(), { tipo: 'giri', n: 3, mancano: 3 }, 'in gara: mancano 3');
  r._clock.adv(7000); r.feed({ type: 'lap', slot: 2, laps: 1, lapMs: 7000 });
  r._clock.adv(7000); r.feed({ type: 'lap', slot: 2, laps: 2, lapMs: 7000 });
  eq(r.traguardo(), { tipo: 'giri', n: 3, mancano: 1 }, 'all\'ultimo giro: mancano 1');
  r.command('pause');
  eq(r.traguardo().mancano, 1, 'anche in pausa');
  r.command('resume');
  r._clock.adv(7000); r.feed({ type: 'lap', slot: 2, laps: 3, lapMs: 7000 });
  eq(r.traguardo(), { tipo: 'vince', guidatore: r.guidatore(2) }, 'al traguardo vince il primo arrivato');

  // Stop a metà: vince il primo, se ha almeno un giro (come dice la voce)
  const s = newRace({ mode: 'gp', targetLaps: 10, guidatori: [{ slot: 1 }, { slot: 2 }] });
  s.command('start');
  s._clock.adv(7000); s.feed({ type: 'lap', slot: 1, laps: 1, lapMs: 7000 });
  s.command('stop');
  eq(s.traguardo(), { tipo: 'vince', guidatore: s.guidatore(1) }, 'Stop a metà: vince chi è in testa');
  const z = newRace({ mode: 'gp', targetLaps: 10, guidatori: [{ slot: 1 }] });
  z.command('start'); z.command('stop');
  eq(z.traguardo(), { tipo: 'finita' }, 'finita senza giri: nessun vincitore');

  eq(newRace({ mode: 'pratica' }).traguardo(), { tipo: 'pratica' }, 'pratica');
  /* in pratica, a gara chiusa, nessuno «vince» sul tabellone: chi ha più giri è
     solo entrato prima (come nella 0.8.0); l'evento 'end' il vincitore lo porta
     lo stesso, e la voce lo dice come prima */
  const pf = newRace({ mode: 'pratica', guidatori: [{ slot: 1 }] });
  let finePratica = null;
  pf.on('end', (e) => { finePratica = e; });
  pf.feed({ type: 'lap', slot: 1, laps: 1, lapMs: 7000 });
  pf._clock.adv(7000); pf.feed({ type: 'lap', slot: 1, laps: 2, lapMs: 7000 });
  pf.command('stop');
  eq(pf.state, RACE.STATE.FINISHED);
  eq(pf.traguardo(), { tipo: 'pratica' }, 'pratica dopo Stop: «Pratica», non «Vince»');
  eq(finePratica.winner, pf.guidatore(1), 'l\'evento end porta il vincitore come prima');

  /* chi ascolta 'state' alla fine gara sente già chi ha vinto */
  for (const comeFinisce of ['traguardo', 'stop', 'centralina']) {
    const o = newRace({ mode: 'gp', targetLaps: 2, guidatori: [{ slot: 1 }, { slot: 2 }] });
    const visti = [];
    o.on('state', (e) => { if (e.state === 'finished') visti.push(['state', o.traguardo().tipo]); });
    o.on('end', () => visti.push(['end', o.traguardo().tipo]));
    o.command('start');
    o._clock.adv(7000); o.feed({ type: 'lap', slot: 1, laps: 1, lapMs: 7000 });
    if (comeFinisce === 'traguardo') { o._clock.adv(7000); o.feed({ type: 'lap', slot: 1, laps: 2, lapMs: 7000 }); }
    else if (comeFinisce === 'stop') o.command('stop');
    else o.feed({ type: 'state', state: 'finished' });
    eq(visti, [['state', 'vince'], ['end', 'vince']], comeFinisce + ': il vincitore c\'è già durante l\'evento state');
  }
  /* col DS prima che parli i giri non si sanno: l'interfaccia mette null */
  const ng = newRace({ mode: 'gp', authority: 'sistema' });
  ng.targetLaps = null;
  eq(ng.traguardo(), { tipo: 'giri', n: null }, 'giri non noti (il DS prima che parli)');
  ng.feed({ type: 'state', state: 'running' });
  eq(ng.traguardo(), { tipo: 'giri', n: null }, 'giri non noti in gara: niente «mancano»');

  /* il vincitore lo azzera la rete di sicurezza, dove a gara finita scatta
     ancora (col DS, che comanda lui): dopo una classifica azzerata non resta
     «Vince». Quando comanda l'app, dalla 0.8.2 lì la rete non scatta e il
     vincitore resta (vedi «la classifica finale resta»). */
  const d = newRace({ mode: 'gp', targetLaps: 2, authority: 'sistema', guidatori: [{ slot: 1 }, { slot: 2 }] });
  d.feed({ type: 'state', state: 'running' });
  [[1, 1], [2, 1], [1, 2]].forEach(([sl, l]) => { d._clock.adv(7000); d.feed({ type: 'lap', slot: sl, laps: l, lapMs: 7000 }); });
  d.feed({ type: 'state', state: 'finished' });
  eq(d.traguardo().tipo, 'vince');
  d._clock.adv(5000); d.feed({ type: 'lap', slot: 1, laps: 1, lapMs: 7000 });   // la centralina riparte da 1
  eq(d.state, RACE.STATE.FINISHED, 'lo stato resta «Finita» finché la centralina non dice altro');
  eq(d.traguardo(), { tipo: 'finita' }, 'ma il vincitore non resta: la classifica è a zero');
  const da = newRace({ mode: 'gp', targetLaps: 2, guidatori: [{ slot: 1 }, { slot: 2 }] });
  da.command('start');
  [[1, 1], [2, 1], [1, 2]].forEach(([sl, l]) => { da._clock.adv(7000); da.feed({ type: 'lap', slot: sl, laps: l, lapMs: 7000 }); });
  da._clock.adv(5000); da.feed({ type: 'lap', slot: 1, laps: 1, lapMs: 7000 });   // il sistema riparte da 1
  eq(da.traguardo(), { tipo: 'vince', guidatore: da.guidatore(1) }, 'quando comanda l\'app il vincitore resta');

  // mancano guarda lo stesso primo della classifica, anche con la posizione del sistema
  const n = newRace({ mode: 'gp', targetLaps: 10, guidatori: [{ slot: 1 }, { slot: 2 }] });
  n.command('start');
  n._clock.adv(7000); n.feed({ type: 'lap', slot: 1, laps: 1, lapMs: 7000 });
  n._clock.adv(7000); n.feed({ type: 'lap', slot: 1, laps: 2, lapMs: 7000 });
  n.feed({ type: 'telemetry', slot: 1, position: 2 }); n.feed({ type: 'telemetry', slot: 2, position: 1 });
  eq(n.traguardo().mancano, 8, 'col nostro primo');
  eq(n.traguardo({ prefer: 'reported' }).mancano, 10, 'col primo dichiarato dal sistema');
}

/* ---------- vista(): colonne e ordine (0.8.1) ---------- */
{
  for (const mode of ['gp', 'pratica']) {
    const r = newRace({ mode, targetLaps: 10, guidatori: [{ slot: 1 }, { slot: 2 }, { slot: 3 }] });
    r.command('start');
    [[2, 1], [3, 1], [2, 2], [1, 1]].forEach(([s, l]) => { r._clock.adv(3000); r.feed({ type: 'lap', slot: s, laps: l, lapMs: 7000 }); });
    const v = r.vista();
    eq(v.nome, 'giri');
    eq(v.colonne, ['giri', 'ultimo', 'migliore'], mode + ': colonne dalla definizione della modalità');
    eq(v.righe.map((x) => x.g), r.standings(), mode + ': l\'ordine di standings()');
    eq(v.righe.map((x) => x.pos), [1, 2, 3]);
    v.colonne.push('pippo');
    eq(r.vista().colonne.length, 3, 'le colonne sono una copia: chi le tocca non cambia la modalità');
  }
}

/* ---------- il contratto delle opzioni: `vale` e `aggiorna` (0.9.1) ---------- */
{
  /* Tutti i sistemi del menu, come nella pagina (oXigen è già caricato qui sopra).
     Un'opzione senza `vale` promette «subito»: allora il sistema deve avere
     `aggiorna`, oppure l'opzione si legge da sé a ogni uso (`leggi`). Senza
     questo controllo un sistema nuovo con un'opzione letta solo nel
     costruttore direbbe «subito» e varrebbe dal collegamento dopo, cioè il
     difetto del semaforo «alla seconda gara». E il testo accanto all'opzione
     (`opt.vale.<vale>`) è una chiave calcolata, che check-i18n.js non vede: qui
     si guarda che esista (che abbia tutte e cinque le lingue lo dice lui). */
  require('./sistemi/esp32.js');
  require('./sistemi/ble.js');
  const I18N = require('./i18n.js').I18N;
  /* I testi oXigen in comune con chron02 (../oxigen/testi.js, che nella pagina
     scrive su window): il dizionario del cronometro li cerca lì. */
  const vm = require('vm'), fs = require('fs'), path = require('path');
  const finestra = {};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../oxigen/testi.js'), 'utf8'), { window: finestra });
  const esiste = (k) => I18N.t(k) !== k || !!(finestra.OXIGEN_TESTI && finestra.OXIGEN_TESTI[k]);
  const VALE = ['gara', 'collegamento'];
  const defs = SISTEMI.list();
  eq(defs.map((d) => d.id).sort(), ['ble', 'ds200', 'ds300', 'esp32', 'oxigen', 'sim'], 'tutti i sistemi del menu');
  for (const d of defs) {
    for (const o of d.options || []) {
      const dove = d.id + '.' + o.id;
      eq(esiste(o.labelKey), true, dove + ': l\'etichetta ' + o.labelKey + ' esiste');
      if (o.vale !== undefined) {
        eq(VALE.includes(o.vale), true, dove + ': vale = ' + o.vale + ' (subito, "gara" o "collegamento")');
        eq(esiste('opt.vale.' + o.vale), true, dove + ': il testo opt.vale.' + o.vale + ' esiste');
      } else if (!o.leggi) {
        const s = SISTEMI.create(d.id, { values: {}, cars: 2, posti: [1, 2] });
        eq(typeof s.aggiorna, 'function', dove + ': vale subito, e il sistema ha aggiorna()');
      }
    }
    if (d.postiNotaKey) eq(esiste(d.postiNotaKey), true, d.id + ': la nota sui guidatori ' + d.postiNotaKey + ' esiste');
    if (d.optionsHintKey) eq(esiste(d.optionsHintKey), true, d.id + ': ' + d.optionsHintKey + ' esiste');
  }
}

/* ---------- simulatore: riproduzione a tempo reale (accelerata) ---------- */
(async () => {
  /* «Subito»: senza semaforo, il percorso di sempre (il semaforo ha i suoi
     test qui sopra, con l'orologio finto). */
  const s = SISTEMI.create('sim', {
    values: { seed: 3, speed: 400, semaforo: 0 }, cars: 3, settings: { maxLaps: 6 }
  });
  const clock = fakeClock(0);
  const r = new RACE.Race({ now: () => Date.now(), mode: 'pratica' });
  s.on('event', (ev) => r.feed(ev));
  await s.connect();
  eq(s.status, SISTEMI.STATUS.ON);
  eq(r.guidatori.length, 3, 'i posti compaiono appena il sistema si collega');

  s.command('start');
  await new Promise((res) => setTimeout(res, 600));
  s.command('stop');
  await s.disconnect();
  eq(r.guidatori.every(g => g.laps > 0), true, 'a 400x in mezzo secondo hanno tutti girato');
  eq(s.status, SISTEMI.STATUS.OFF);

  console.log('race.js + sim.js: all assertions passed');
})().catch((e) => { console.error(e); process.exit(1); });

/* sistemi/sim.js — pista finta.
 *
 * Serve a due cose, e vale la pena tenerle a mente perche' guidano il progetto:
 *   1. si prova l'applicazione (gara, classifica, voce, traduzioni) senza avere
 *      una pista sul tavolo;
 *   2. si prova il MOTORE in automatico: `plan()` e' una funzione pura con un
 *      generatore di numeri casuali a seme fisso, quindi la stessa gara esce
 *      identica tutte le volte e si puo' verificare da riga di comando.
 *
 * La riproduzione (`play`) e' l'unica parte che usa i timer del browser.
 *
 * ⭐ Il semaforo. Di serie la simulazione parte col semaforo, come oXigen (la
 * tendina «Semaforo»: F1, 2/3/5 s, oppure «Subito»): sul sito pubblicato aperto
 * da iPhone o iPad c'è solo lei, ed è l'unico modo di vedere le luci senza
 * hardware. Le luci vanno in tempo reale anche a 30× (sono per chi guarda, non
 * per la gara), e al via parte il piano. L'attesa a sorpresa della F1 la estrae
 * un generatore suo, col seme della simulazione ma separato da quello della
 * gara: `plan()` resta identico, e con lo stesso seme escono la stessa gara e la
 * stessa sequenza di semafori. Con «Subito» il percorso è quello di sempre: il
 * via lo dà il motore (`caps.startSequence` falso), senza luci né suoni.
 *
 * ⭐ La gara a manche. Allo scadere arriva `halt`: le auto finte si fermano dove
 * sono, cioè il piano si SOSPENDE (come in pausa, ma senza dire niente al
 * motore), e il «Via!» dopo lo RIPRENDE da dove era, coi giri contati da 1 (il
 * contratto: a ogni partenza si riconta). Rifatto da capo, il piano riporterebbe
 * le auto alla linea, cioè correrebbe un altro conto da quello del motore (le
 * auto ferme dove sono), e le manche sarebbero tutte uguali. Il GP non manda mai
 * `halt`: lì non cambia niente.
 *
 * ⭐ Il piano non finisce. `plan()` ne fa uno lungo `maxLaps` giri o `maxMs` (coi
 * valori di serie, 200 giri: una ventina di minuti per l'auto più veloce), e
 * resta com'è (il seme è uno per tutte le auto: allungarlo cambierebbe anche
 * le auto dopo, e le gare di prima). Quando la prima auto arriva in fondo, in
 * coda se ne attacca un altro, con un seme derivato e le stesse auto, coi giri
 * che continuano: una serie di manche (fino a 12 da un'ora) ha giri fino alla
 * fine. Prima la pista finta si fermava da sola dopo il suo piano.
 */
(function (global) {
  "use strict";

  var SISTEMI = global.SISTEMI || (typeof require === "function" ? require("./registry.js") : null);
  if (!SISTEMI) throw new Error("sim.js: serve registry.js caricato prima");
  var SEM = SISTEMI.semaforo || (typeof require === "function" ? require("./semaforo.js") : null);
  if (!SEM) throw new Error("sim.js: serve sistemi/semaforo.js caricato prima");

  /* Il seme del semaforo: quello della simulazione, mescolato con una costante,
     così i due generatori non escono uguali. */
  var MESCOLA_SEM = 0x5E3AF0;

  /* Generatore a seme fisso (mulberry32): due righe, nessuna dipendenza, e la
     stessa sequenza in Node e nel browser. Non serve che sia crittografico. */
  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  var DEFAULTS = {
    seed: 20260728,
    cars: 4,
    baseLapMs: 7200,      // giro tipico di una pista casalinga
    skillSpread: 0.14,    // quanto sono diversi fra loro i guidatori
    lapJitter: 0.05,      // variabilita' giro per giro dello stesso guidatore
    spinChance: 0.035,    // probabilita' di testacoda a giro
    spinMs: 3500,
    fuel: true,
    fuelStart: 99,
    fuelPerLap: 6,
    pitMs: 4000,
    maxLaps: 200,
    maxMs: 30 * 60 * 1000
  };

  /* Costruisce la lista dei guidatori finti: ognuno con il suo passo. I posti
     sono 1..cars, oppure quelli di `cfg.posti` (i guidatori dell'elenco, dalla
     0.9.1): stessi numeri casuali nello stesso ordine, quindi con i posti 1..n
     la gara è identica a quella di prima. */
  function makeCars(cfg, rnd) {
    var out = [], i;
    for (i = 1; i <= cfg.cars; i++) {
      // passo distribuito attorno al giro base: il primo e' il piu' veloce solo
      // per caso, non per costruzione
      var k = 1 + (rnd() - 0.5) * 2 * cfg.skillSpread;
      out.push({ slot: cfg.posti ? cfg.posti[i - 1] : i, lapMs: Math.round(cfg.baseLapMs * k) });
    }
    return out;
  }

  /* Genera l'intera gara come lista di eventi ordinati per istante (ms dal via).
     Pura: stesso seme, stessa gara. */
  function plan(opts) {
    var cfg = Object.assign({}, DEFAULTS, opts || {});
    var rnd = mulberry32(cfg.seed);
    var cars = cfg.carList || makeCars(cfg, rnd);
    var events = [];

    cars.forEach(function (car) {
      /* `car.fuel`: la benzina con cui parte (solo quando il piano si allunga:
         l'auto ha quella che le resta, non il pieno). */
      var at = 0, laps = 0, fuel = car.fuel != null ? car.fuel : cfg.fuelStart;
      while (laps < cfg.maxLaps && at < cfg.maxMs) {
        var lap = car.lapMs * (1 + (rnd() - 0.5) * 2 * cfg.lapJitter);
        var spin = rnd() < cfg.spinChance;
        if (spin) lap += cfg.spinMs * (0.5 + rnd());
        var pit = false;
        if (cfg.fuel) {
          fuel -= cfg.fuelPerLap;
          if (fuel <= 0) { pit = true; lap += cfg.pitMs; fuel = cfg.fuelStart; }
        }
        lap = Math.round(lap);
        at += lap;
        if (at > cfg.maxMs) break;
        laps++;
        events.push({
          at: at,
          ev: { type: "lap", slot: car.slot, laps: laps, lapMs: lap }
        });
        if (cfg.fuel) {
          events.push({
            at: at,
            ev: {
              type: "telemetry", slot: car.slot,
              fuel: fuel, reserve: fuel <= 12, pit: pit
            }
          });
        }
      }
    });

    events.sort(function (a, b) { return a.at - b.at || a.ev.slot - b.ev.slot; });
    return { cfg: cfg, cars: cars, events: events };
  }

  /* Il seme del pezzo `k` di un piano che si allunga (k = 1, 2, …): diverso per
     ogni pezzo, sempre lo stesso per lo stesso seme. */
  function semeDerivato(seed, k) { return ((seed ^ Math.imul(k, 0x9E3779B1)) >>> 0) || 1; }

  /* Dove è arrivata ogni auto di un piano: posto → {at, laps, fuel}
     dell'ultimo giro (la benzina dall'ultima telemetria, se c'è); e quando la
     prima auto finisce i suoi giri (`primaFine`). */
  function fondo(events) {
    var fine = Object.create(null), benzina = Object.create(null), prima = Infinity, s;
    events.forEach(function (x) {
      if (x.ev.type === "lap") fine[x.ev.slot] = { at: x.at, laps: x.ev.laps };
      else if (x.ev.type === "telemetry" && x.ev.fuel != null) benzina[x.ev.slot] = x.ev.fuel;
    });
    for (s in fine) { fine[s].fuel = s in benzina ? benzina[s] : null; prima = Math.min(prima, fine[s].at); }
    return { fine: fine, primaFine: prima };
  }

  /* ---- il sistema vero e proprio ------------------------------------------- */

  /* I posti da simulare, da `opts` (quelli di create() e di aggiorna()): i
     guidatori dell'elenco (`posti`), oppure quanti sono (`cars`, 1..cars). */
  function postiDi(opts, settings) {
    var p = Array.isArray(opts.posti) ? opts.posti.filter(function (x) { return x > 0; }) : null;
    if (p && p.length) return { cars: p.length, posti: p.slice().sort(function (a, b) { return a - b; }) };
    return { cars: Math.max(1, Number(opts.cars) || (settings && settings.cars) || DEFAULTS.cars), posti: null };
  }
  /* I posti come li simula makeCars: quelli di `posti`, oppure 1..cars. */
  function elencoPosti(pt) {
    var out = [], i;
    if (pt.posti) return pt.posti.slice();
    for (i = 1; i <= pt.cars; i++) out.push(i);
    return out;
  }

  function SimSistema(def, opts) {
    SISTEMI.Sistema.call(this, def, opts);
    opts = opts || {};
    var v = opts.values || {};
    this.speed = Number(v.speed) || 1;
    this.settings = Object.assign({}, DEFAULTS, opts.settings, { seed: Number(v.seed) || DEFAULTS.seed },
                                  postiDi(opts, opts.settings));
    this._plan = null;
    this._i = 0;
    this._t0 = null;
    this._pausedAt = null;
    this._timer = null;
    this._fermo = false;     // dopo un `halt`: il piano è sospeso, e il «Via!» lo riprende
    this._fermoAt = null;
    this._pezzi = 0;         // quante volte il piano si è allungato
    this._mandati = Object.create(null);  // posto → l'ultimo giro mandato, nel conto del piano
    this._sottrai = Object.create(null);  // posto → i giri del piano prima dell'ultima partenza
    this.tipoSem = SEM.scelta(v.semaforo, true);
    this._sem = null;
    this._rndSem = mulberry32((this.settings.seed ^ MESCOLA_SEM) >>> 0);
    this._prossime = null;   // le opzioni cambiate a simulazione collegata (aggiorna)
    this._tolti = Object.create(null);   // posto → tolto dall'elenco in questa gara (aggiorna)
    /* Il via lo dà lei solo se c'è un semaforo: con «Subito» resta al motore,
       come sempre. I posti restano quelli della definizione (quanti ne regge):
       fino alla 0.9.0 qui si stringevano su quelli simulati, e a simulazione
       collegata «Aggiungi guidatore» si spegneva («Sei al massimo: questa pista
       gestisce 2 posti»), anche se la pista finta ne regge 8. Dalla 0.9.1 segue
       l'elenco dalla gara dopo (aggiorna). */
    this.caps = Object.assign({}, this.caps, { startSequence: this.tipoSem !== 0 });
  }
  SimSistema.prototype = Object.create(SISTEMI.Sistema.prototype);
  SimSistema.prototype.constructor = SimSistema;

  /* I posti che la pista finta simula adesso. */
  SimSistema.prototype._posti = function () { return elencoPosti(this.settings); };

  SimSistema.prototype.connect = function () {
    var self = this;
    this.setStatus(SISTEMI.STATUS.ON, "seed " + this.settings.seed);
    // i posti esistono da subito, cosi' la tabella non e' vuota prima del via
    this._posti().forEach(function (i) { self.send({ type: "presence", slot: i, present: true }); });
    this.raw("simulazione pronta — " + this.settings.cars + " guidatori, seme " + this.settings.seed);
    return Promise.resolve();
  };

  /* ⭐ Le opzioni cambiate a simulazione collegata (il contratto: `aggiorna` in
     registry.js). Fino alla 0.9.0 la simulazione le leggeva solo nascendo, e
     una scelta fatta dopo valeva dal collegamento dopo: l'utente l'ha visto col
     semaforo («è attiva non subito, ma alla seconda gara»). Ognuna vale da
     quando lo dice la sua definizione (`vale`, qui sotto):
       semaforo   dalla prossima partenza, cioè subito: il via dopo usa questo.
                  Se le luci sono accese, quella partenza resta com'è e il
                  nuovo vale da quando si spengono. Con «Subito» cambia anche
                  chi dà il via (caps.startSequence), e l'interfaccia lo deve
                  sapere PRIMA del tocco su «Via!»: per questo si prende qui e
                  non al via;
       seme, velocità e guidatori aggiunti
                  dalla prossima gara (un piano nuovo): a gara in corso, e fra
                  una manche e l'altra, le auto finte restano quelle, col loro
                  ritmo. Cambiarli a metà vorrebbe dire un'altra gara, o tempi e
                  distacchi misurati su due orologi diversi. (Disconnetti e
                  Connetti fra due manche fanno una simulazione nuova, che
                  prende subito quelli di adesso: è il caso che la serie segna
                  già con «~».)
       guidatori tolti
                  subito (`_tolti`). */
  SimSistema.prototype.aggiorna = function (opts) {
    this._prossime = opts || {};
    this._togli(this._prossime.posti);
    this._prendiSemaforo();
  };
  SimSistema.prototype._prendiSemaforo = function () {
    var o = this._prossime;
    if (!o || this._semAcceso()) return;
    this.tipoSem = SEM.scelta((o.values || {}).semaforo, true);
    this.setCaps({ startSequence: this.tipoSem !== 0 });
  };
  /* ⭐ Un guidatore tolto dall'elenco a gara iniziata esce SUBITO: la pista
     finta smette di mandarne i dati fino alla gara dopo. Senza, al suo giro
     dopo il motore lo ricreava (un posto di cui la pista parla compare da
     solo): l'elenco tornava a mostrarlo, le preferenze salvate no, e alla gara
     dopo, che non lo simulava più, restava una riga ferma a zero giri. Chi si
     aggiunge, anche chi era stato tolto, corre invece dalla gara dopo: a metà
     gara non ha un piano (o il suo l'ha lasciato a metà). */
  SimSistema.prototype._togli = function (posti) {
    if (!Array.isArray(posti)) return;
    var tolti = this._tolti;
    this._posti().forEach(function (s) { if (posti.indexOf(s) < 0) tolti[s] = true; });
  };
  /* Una gara nuova (un piano nuovo): seme, velocità e posti di adesso. Il seme
     nuovo rifà anche il generatore del semaforo, come una simulazione nuova con
     quel seme (stessa gara e stessi semafori). Il registro lo dice. */
  SimSistema.prototype._prendiGara = function () {
    this._tolti = Object.create(null);   // la gara nuova ha i posti dell'elenco di adesso
    var o = this._prossime;
    if (!o) return;
    var v = o.values || {}, cambi = [];
    var seed = Number(v.seed) || DEFAULTS.seed, speed = Number(v.speed) || 1, pt = postiDi(o, this.settings);
    if (seed !== this.settings.seed) {
      this.settings.seed = seed;
      this._rndSem = mulberry32((seed ^ MESCOLA_SEM) >>> 0);
      cambi.push("seme " + seed);
    }
    if (speed !== this.speed) { this.speed = speed; cambi.push("velocità " + speed + "×"); }
    if (elencoPosti(pt).join() !== this._posti().join()) {
      this.settings.cars = pt.cars; this.settings.posti = pt.posti;
      cambi.push(pt.cars + " guidatori");
    }
    if (cambi.length) this.raw("simulazione, dalla gara che parte adesso: " + cambi.join(", "));
  };
  /* Le luci accese: un semaforo che si può ancora annullare (lo stesso nome in
     oxigen.js). */
  SimSistema.prototype._semAcceso = function () { return !!(this._sem && this._sem.attivo()); };

  SimSistema.prototype.disconnect = function () {
    /* Interrotta durante le luci, ma anche a gara partita e non chiusa (il piano
       c'è finché Stop, Azzera o la fine gara non lo tolgono): senza, il motore
       restava «In gara» e il cronometro scorreva su una gara che nessuno corre
       più. È quello che fa oXigen con `inGara`. Fra una manche e l'altra (piano
       fermo dopo un `halt`) invece non c'è niente da interrompere. */
    var interrotta = this._annullaSem() || (!!this._plan && !this._fermo);
    this._butta();
    if (interrotta) this.send({ type: "state", state: "aborted" });
    this.setStatus(SISTEMI.STATUS.OFF);
    return Promise.resolve();
  };

  /* Niente più piano (Stop, Azzera, Disconnetti, una gara nuova). */
  SimSistema.prototype._butta = function () {
    this._stopTimer();
    this._plan = null;
    this._pausedAt = null;
    this._fermo = false;
    this._fermoAt = null;
  };

  SimSistema.prototype._stopTimer = function () {
    if (this._timer) { clearTimeout(this._timer); this._timer = null; }
  };
  /* Spegne il semaforo, se è acceso, senza mandare niente. Torna true se lo era.
     Spente le luci, vale la scelta del semaforo fatta mentre erano accese. */
  SimSistema.prototype._annullaSem = function () {
    var era = !!(this._sem && this._sem.annulla());
    if (era) this._prendiSemaforo();
    return era;
  };

  /* Il via: dopo un `halt` il piano riprende da dove era, altrimenti ne parte
     uno nuovo (con o senza semaforo). */
  SimSistema.prototype._parti = function () {
    if (this._fermo) { this._riprendi(); return; }
    this._plan = plan(this.settings);
    Object.assign(this._plan, fondo(this._plan.events));
    this._i = 0;
    this._t0 = Date.now();
    this._pausedAt = null;
    this._pezzi = 0;
    this._mandati = Object.create(null);
    this._sottrai = Object.create(null);
  };
  /* La ripresa dopo un `halt`: l'origine dei tempi si sposta di quanto è stato
     fermo (come `resume`), e da qui i giri si contano da 1: a ogni posto si
     tolgono quelli già mandati. */
  SimSistema.prototype._riprendi = function () {
    this._t0 += Date.now() - this._fermoAt;
    this._fermo = false;
    this._fermoAt = null;
    this._sottrai = Object.assign(Object.create(null), this._mandati);
  };

  SimSistema.prototype.command = function (cmd) {
    var self = this;
    switch (cmd) {
      case "start":
        /* Una gara nuova (non la manche dopo: lì il piano fermo riprende)
           prende seme, velocità e posti di adesso, prima del semaforo: la sua
           attesa a sorpresa viene dal seme nuovo. */
        if (!this._fermo && !this._semAcceso()) this._prendiGara();
        if (this.tipoSem !== 0) {
          if (this._semAcceso()) return false;
          if (!this._fermo) this._butta(); else this._stopTimer();
          this.send({ type: "state", state: "newrace" });
          this._sem = SEM.parti(this, this.tipoSem, {
            rnd: this._rndSem,
            /* spente le luci, vale la scelta del semaforo fatta mentre erano accese */
            alVerde: function () { self._parti(); self._schedule(); self._prendiSemaforo(); return true; }
          });
          return true;
        }
        this._parti();
        this.send({ type: "state", state: "running" });
        this._schedule();
        return true;
      case "halt":
        /* Lo scadere di una manche: le auto si fermano dove sono. Il piano resta,
           sospeso; al motore non si dice niente (lo scadere l'ha visto lui). */
        if (!this._plan || this._fermo) return false;
        this._stopTimer();
        this._fermoAt = this._pausedAt != null ? this._pausedAt : Date.now();
        this._pausedAt = null;
        this._fermo = true;
        this._consegnaScaduti();
        return true;
      case "pause":
        if (!this._plan || this._fermo || this._pausedAt != null) return false;
        this._stopTimer();
        this._pausedAt = Date.now();
        this.send({ type: "state", state: "paused" });
        return true;
      case "resume":
        if (!this._plan || this._fermo || this._pausedAt == null) return false;
        this._t0 += Date.now() - this._pausedAt;
        this._pausedAt = null;
        this.send({ type: "state", state: "running" });
        this._schedule();
        return true;
      case "stop":
        /* Durante le luci annulla la partenza: la gara risulta interrotta (o,
           alla manche dopo, si torna all'intervallo: il piano fermo resta). */
        if (this._annullaSem()) { this.send({ type: "state", state: "aborted" }); return true; }
        this._butta();
        return true;
      case "reset":
        /* ⚠️ Azzera ferma anche la simulazione. Prima non lo faceva: il motore
           tornava «In attesa» ma il piano continuava, e in pratica il primo giro
           che arrivava faceva ripartire il cronometro da solo, a giri già
           avanzati. Durante le luci, si spengono in silenzio. */
        this._annullaSem();
        this._butta();
        return true;
      default:
        return false;
    }
  };

  SimSistema.prototype._schedule = function () {
    var self = this;
    if (!this._plan || this._fermo) return;
    var ev = this._plan.events;
    /* La prima auto è in fondo al piano: se ne attacca un altro (vedi in cima),
       che fa un elenco nuovo. */
    if (this._i >= ev.length || ev[this._i].at > this._plan.primaFine) { this._allunga(); ev = this._plan.events; }
    if (this._i >= ev.length) return;
    var next = ev[this._i];
    var due = this._t0 + next.at / this.speed;
    var delay = Math.max(0, due - Date.now());
    this._timer = setTimeout(function () {
      self._timer = null;
      if (!self._plan || self._fermo) return;
      /* Con velocita' alte piu' eventi cadono nello stesso istante: li sparo
         tutti quelli scaduti, altrimenti il ritmo si allunga da solo.
         `self._plan` (e `_fermo`) va ricontrollato ad ogni giro e non solo
         all'ingresso: un evento puo' far finire la gara, o scadere la manche, e
         chi ascolta reagisce fermando il simulatore — Stop toglie il piano,
         `halt` lo sospende — mentre siamo ancora qui dentro. L'indice avanza
         PRIMA di mandare: chi ascolta può anche far partire un piano nuovo, che
         riparte da 0, e un avanzamento dopo ne salterebbe il primo evento. */
      var ora = Date.now();
      while (self._plan && !self._fermo && self._i < self._plan.events.length &&
             self._t0 + self._plan.events[self._i].at / self.speed <= ora) {
        var x = self._plan.events[self._i];
        self._i++;
        self._manda(x.ev);
      }
      self._schedule();
    }, delay);
  };

  /* Un evento del piano al motore, se il suo posto non è stato tolto
     dall'elenco in questa gara (`_togli`). */
  SimSistema.prototype._manda = function (ev) {
    if (ev.slot != null && this._tolti[ev.slot]) return;
    this.send(this._evento(ev));
  };
  /* L'evento del piano come lo vede il motore: i giri contati dall'ultima
     partenza (dopo un `halt` si riparte da 1). */
  SimSistema.prototype._evento = function (ev) {
    if (ev.type !== "lap") return ev;
    this._mandati[ev.slot] = ev.laps;
    var meno = this._sottrai[ev.slot] || 0;
    return meno ? Object.assign({}, ev, { laps: ev.laps - meno }) : ev;
  };

  /* All'alt, i giri che le auto finte hanno già fatto e che il timer non ha
     ancora mandato (un timer in ritardo, la pagina ferma a cavallo dello
     scadere): sono fatti, e si mandano SUBITO DOPO l'alt, come fa la pista vera
     coi dati rimasti indietro (il dongle li consegna quando la pagina torna a
     leggere). Il motore ne prende al più uno per auto nella tolleranza, o
     nessuno se lo scadere l'ha visto tardi (e lì segna i totali come stima):
     la regola è sua. Prima si buttavano in silenzio, anche quelli di prima
     dello scadere, che la tolleranza esiste proprio per prendere: due giri in
     meno a un'auto, senza «~». Dopo questi non si manda più niente fino al
     «Via!», e alla manche dopo i giri ripartono da 1 da dove le auto sono
     davvero (senza, al «Via!» arrivavano tutti insieme).
     Con un timer a 0 ms, non dentro questa chiamata: l'alt arriva da chi
     ascolta lo scadere, cioè da dentro il motore, che non si richiama da
     dentro sé stesso (vedi la rientranza in `_schedule`). Stop, Azzera, un
     piano nuovo o Disconnetti prima del timer lo spengono (`_stopTimer`). */
  SimSistema.prototype._consegnaScaduti = function () {
    var self = this, ev = this._plan.events, fino = this._fermoAt, da = this._i;
    while (this._i < ev.length && this._t0 + ev[this._i].at / this.speed <= fino) this._i++;
    var dovuti = ev.slice(da, this._i);
    if (!dovuti.length) return;
    var h = this._timer = setTimeout(function () {
      if (self._timer === h) self._timer = null;
      dovuti.forEach(function (x) { if (self._plan && self._fermo) self._manda(x.ev); });
    }, 0);
  };

  /* Il piano si allunga: un piano nuovo, col seme del pezzo e le stesse auto,
     attaccato in coda a ognuna, coi giri che continuano. Ogni auto riparte dal
     suo ultimo passaggio, o da adesso se la simulazione è in ritardo (un timer
     arrivato molto tardi, la pagina ferma): le auto finte non recuperano in un
     colpo il tempo perso. */
  SimSistema.prototype._allunga = function () {
    var p = this._plan;
    this._pezzi++;
    /* le stesse auto, ognuna con la benzina che le resta: senza, al cambio di
       pezzo la benzina tornava piena senza un pit */
    var auto = p.cars.map(function (c) {
      var f = p.fine[c.slot];
      return Object.assign({}, c, { fuel: f && f.fuel != null ? f.fuel : null });
    });
    var altro = plan(Object.assign({}, this.settings, {
      seed: semeDerivato(this.settings.seed, this._pezzi), carList: auto
    }));
    var adesso = (Date.now() - this._t0) * this.speed;
    var da = Object.create(null), s;
    for (s in p.fine) da[s] = Math.max(p.fine[s].at, adesso);
    var nuovi = altro.events.map(function (x) {
      var f = p.fine[x.ev.slot], ev = Object.assign({}, x.ev);
      if (ev.type === "lap") ev.laps += f ? f.laps : 0;
      return { at: x.at + (x.ev.slot in da ? da[x.ev.slot] : adesso), ev: ev };
    });
    var resto = p.events.slice(this._i).concat(nuovi);
    resto.sort(function (a, b) { return a.at - b.at || a.ev.slot - b.ev.slot; });
    p.events = p.events.slice(0, this._i).concat(resto);
    Object.assign(p, fondo(p.events));
  };

  var def = {
    id: "sim",
    labelKey: "sys.sim",
    descKey: "sys.sim.desc",
    bus: "none",
    optionsHintKey: "sys.sim.seedHint",
    /* Accanto ai guidatori: con la simulazione, a gara iniziata, chi togli esce
       subito e chi aggiungi corre dalla gara dopo (`aggiorna`, `_togli`). */
    postiNotaKey: "sys.sim.postiNote",
    options: [
      /* `vale`: da quando vale un'opzione cambiata a simulazione collegata (vedi
         `aggiorna`); senza, subito. L'interfaccia lo scrive accanto. */
      { id: "seed", labelKey: "sys.sim.seed", type: "number", dflt: DEFAULTS.seed, min: 1, vale: "gara" },
      { id: "speed", labelKey: "sys.sim.speed", type: "select", dflt: 5, vale: "gara",
        values: [{ v: 1, label: "1×" }, { v: 2, label: "2×" }, { v: 5, label: "5×" },
                 { v: 10, label: "10×" }, { v: 30, label: "30×" }] },
      /* Lo stesso semaforo di oXigen, più «Subito» (il via immediato di prima). */
      { id: "semaforo", labelKey: "sem.label", type: "select", dflt: SEM.DFLT,
        values: SEM.valori(true) }
    ],
    caps: {
      slotLabel: "car",
      /* ⚠️ NON `DEFAULTS.cars`: quello e' quanti guidatori si trova in tavola
         all'inizio, non quanti ne regge. La pista finta segue il TUO elenco —
         alla connessione riceve i posti, e dalla 0.9.1 a ogni gara nuova quelli
         di adesso — quindi qui va il massimo che accetta, altrimenti "aggiungi
         guidatore" nasce spento su una pista che sarebbe felice di seguirti.
         (Le caps si applicano appena scegli il sistema: un limite finto qui
         diventa un divieto vero a video.) */
      slots: 8,
      lapTime: true,
      position: false,
      fuel: true,
      pit: true,
      battery: false,
      raceState: true,
      control: true,
      /* Falso nella DEFINIZIONE: vero nell'istanza solo se c'è un semaforo (vedi
         il costruttore). */
      startSequence: false,
      needsUserGesture: false
    },
    create: function (opts) { return new SimSistema(def, opts); }
  };

  SISTEMI.register(def);

  var SIM = { plan: plan, mulberry32: mulberry32, DEFAULTS: DEFAULTS, def: def, MESCOLA_SEM: MESCOLA_SEM,
              semeDerivato: semeDerivato, Sistema: SimSistema };
  global.SIM = SIM;
  if (typeof module !== "undefined" && module.exports) module.exports = SIM;
})(typeof window !== "undefined" ? window : globalThis);

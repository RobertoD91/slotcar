/* race.js — motore di gara del "Cronometro web".
 *
 * Non tocca il DOM, non apre porte, non usa timer di sistema: prende eventi
 * gia' normalizzati (li produce un "sistema", vedi sistemi/registry.js) oppure
 * comandi dall'interfaccia, e tiene lo stato della gara. Cosi' si prova da riga
 * di comando (race.test.js) senza browser e senza pista.
 *
 * Vocabolario del progetto — vale in tutto il codice:
 *   guidatore  chi guida. Ha un nome modificabile ed e' legato a un posto.
 *   posto      la corsia (DS200/DS300) o il numero dell'auto (Ninco, oXigen).
 *              Nel codice si chiama `slot` perche' e' l'unico termine neutro
 *              fra i due; a video diventa "Corsia N" o "Auto N" a seconda del
 *              sistema collegato (lo dichiara lui, in caps.slotLabel).
 *   sistema    il pezzo che parla con la pista e produce gli eventi.
 *
 * Modalita' (per ora due):
 *   pratica    nessun traguardo, non finisce mai da sola, parte al primo
 *              passaggio. Serve per girare e guardare i tempi.
 *   gp         gara a numero di giri: vince chi arriva per primo a targetLaps.
 *
 * Il motore accetta lo stato gara da DUE parti, e le tratta allo stesso modo:
 *   - dall'interfaccia (command), per i sistemi che non dicono niente (Ninco)
 *     o che si comandano davvero (oXigen);
 *   - dal sistema (feed di un evento 'state'), per chi lo annuncia (DS200).
 */
(function (global) {
  "use strict";

  var STATE = {
    IDLE: "idle",           // niente in corso
    COUNTDOWN: "countdown", // semaforo / fasi di partenza annunciate dal sistema
    RUNNING: "running",
    PAUSED: "paused",
    FINISHED: "finished",   // conclusa regolarmente
    ABORTED: "aborted"      // interrotta
  };

  /* Cosa sa ogni modalità, scritto nella sua definizione e non in rami sparsi
     nell'interfaccia: `autoStart` (parte al primo passaggio), `target` (su cosa
     si chiude: "laps" = giri, null = mai da sola), `distacco` (se ha senso dire
     quanto manca dal primo: in pratica no, lì «+3 giri» vorrebbe dire solo «è
     entrato dopo»), `vincitore` (se il tabellone, a gara chiusa, scrive chi ha
     vinto: in pratica no, per lo stesso motivo; l'evento 'end' il suo vincitore
     lo porta lo stesso, in tutte e due), `vista` e `colonne` (cosa mostra la
     classifica, nell'ordine: la benzina la aggiunge l'interfaccia, se il
     sistema ce l'ha). */
  var MODES = {
    pratica: { autoStart: true, target: null, distacco: false, vincitore: false,
               vista: "giri", colonne: ["giri", "ultimo", "migliore"] },
    gp: { autoStart: false, target: "laps", distacco: true, vincitore: true,
          vista: "giri", colonne: ["giri", "ultimo", "migliore"] }
  };

  /* Due passaggi piu' ravvicinati di questo, per lo stesso posto, sono un
     doppione: nessuna slot car gira in mezzo secondo. Serve solo quando il
     sistema NON ci dice il numero di giri (se ce lo dice, si va di numero). */
  var MIN_LAP_MS = 500;

  /* ---- emettitore di eventi minimo (lo riusa anche il registro dei sistemi) -- */
  function Emitter() { this._h = Object.create(null); }
  Emitter.prototype.on = function (name, fn) {
    (this._h[name] || (this._h[name] = [])).push(fn);
    return this;
  };
  Emitter.prototype.off = function (name, fn) {
    var a = this._h[name];
    if (a) { var i = a.indexOf(fn); if (i >= 0) a.splice(i, 1); }
    return this;
  };
  Emitter.prototype.emit = function (name, data) {
    var a = this._h[name], i;
    if (a) for (i = 0; i < a.length; i++) a[i](data);
    var b = this._h["*"];
    if (b) for (i = 0; i < b.length; i++) b[i](name, data);
    return this;
  };

  /* ---- guidatore ----------------------------------------------------------- */
  function makeGuidatore(slot, name) {
    return {
      slot: slot,
      name: name != null ? name : null,   // null = l'interfaccia mostra "Posto N"
      laps: 0,
      lastLapMs: null,
      bestLapMs: null,
      totalMs: null,          // tempo totale dichiarato dal sistema, se ce l'ha
      raceMs: 0,              // somma dei giri completati, calcolata da noi
      lastCrossAt: null,      // istante dell'ultimo passaggio (clock del motore)
      reportedPosition: null, // posizione dichiarata dal sistema (Ninco la da')
      fuel: null,
      reserve: false,
      pit: false,
      battery: false,
      present: false,         // ha dato segno di vita almeno una volta
      finished: false,
      finishedAt: null,
      finishPos: null
    };
  }

  /* ---- gara ---------------------------------------------------------------- */
  function Race(opts) {
    Emitter.call(this);
    opts = opts || {};
    this.now = opts.now || function () { return Date.now(); };
    this.minLapMs = opts.minLapMs != null ? opts.minLapMs : MIN_LAP_MS;
    this.mode = MODES[opts.mode] ? opts.mode : "pratica";
    this.targetLaps = opts.targetLaps != null ? opts.targetLaps : 20;
    /* In GP la gara finisce quando il primo taglia il traguardo. Con finishAll
       resta aperta finche' non arrivano tutti (per ora non usata: la lascio
       perche' e' l'unico punto in cui la regola vive). */
    this.finishAll = !!opts.finishAll;

    /* Chi comanda la gara: 'app' o 'sistema'. Col DS200 comanda la centralina —
       partenza, pausa e bandiera li decide lei — quindi il motore NON deve
       chiudere la gara per conto suo quando vede il traguardo: aspetta che sia
       la centralina a dirlo, altrimenti bastano un giro perso o un conteggio
       sfasato per chiudere una gara che in pista sta ancora andando.
       Lo stesso valore spegne i pulsanti nell'interfaccia. */
    this.authority = opts.authority === "sistema" ? "sistema" : "app";

    this.state = STATE.IDLE;
    this.startedAt = null;
    this.endedAt = null;
    this._pausedAt = null;
    this._pausedMs = 0;
    this._finishCount = 0;
    this._leader = null;
    this._ultimoDetto = false;   // «ultimo giro» già annunciato in questa gara
    this._vincitore = null;      // chi ha vinto, come l'ha detto l'evento 'end'
    /* I passaggi di ogni guidatore, per il distacco: guidatore → {t:[], ms:[]},
       per ogni giro l'istante in tempo di gara e il tempo sul giro (o null).
       Il distacco legge solo `t`; `ms` servirà al ritmo della gara a manche
       (0.9.0), e oggi lo legge solo race.test.js.
       ⚠️ In una WeakMap e NON sull'oggetto guidatore: quello viaggia negli
       eventi, e un campo in più lo cambierebbe (il GP deve restare identico:
       tools/test-motore-gp.js); e un guidatore tolto e rimesso è un oggetto
       nuovo, che non si porta dietro i passaggi di prima. */
    this._passaggi = new WeakMap();

    this.guidatori = [];
    this.bySlot = Object.create(null);
    if (opts.guidatori) this.setGuidatori(opts.guidatori);
  }
  Race.prototype = Object.create(Emitter.prototype);
  Race.prototype.constructor = Race;

  Race.prototype.STATE = STATE;

  /* -- guidatori: creazione, rinomina, rimozione ----------------------------- */

  Race.prototype.guidatore = function (slot, create) {
    var g = this.bySlot[slot];
    if (!g && create !== false) {
      g = makeGuidatore(slot, null);
      this.bySlot[slot] = g;
      this.guidatori.push(g);
      this.guidatori.sort(function (a, b) { return a.slot - b.slot; });
      this.emit("roster", this.guidatori);
    }
    return g || null;
  };

  Race.prototype.setGuidatori = function (list) {
    var self = this;
    this.guidatori = [];
    this.bySlot = Object.create(null);
    (list || []).forEach(function (x) {
      var slot = typeof x === "number" ? x : x.slot;
      if (slot == null) return;
      var g = makeGuidatore(slot, typeof x === "object" ? x.name : null);
      if (typeof x === "object" && x.color) g.color = x.color;
      self.bySlot[slot] = g;
      self.guidatori.push(g);
    });
    this.guidatori.sort(function (a, b) { return a.slot - b.slot; });
    this.emit("roster", this.guidatori);
    this.emit("change", this);
    return this;
  };

  Race.prototype.rename = function (slot, name) {
    var g = this.guidatore(slot);
    g.name = name && String(name).trim() ? String(name).trim() : null;
    /* ⚠️ NON emette 'roster'. 'roster' vuol dire "chi c'e' e' cambiato" —
       qualcuno e' entrato o uscito — e chi ascolta ridisegna l'elenco da capo.
       Rinominare non cambia chi c'e', e ridisegnare l'elenco mentre stai
       scrivendo distrugge la casella che hai sotto le dita: si perdeva il fuoco
       ad ogni lettera, e bisognava ricliccare per scrivere la successiva. */
    this.emit("rename", { slot: g.slot, guidatore: g });
    this.emit("change", this);
    return g;
  };

  Race.prototype.removeGuidatore = function (slot) {
    var g = this.bySlot[slot];
    if (!g) return false;
    delete this.bySlot[slot];
    this.guidatori.splice(this.guidatori.indexOf(g), 1);
    this.emit("roster", this.guidatori);
    this.emit("change", this);
    return true;
  };

  /* -- cronometro ------------------------------------------------------------ */

  Race.prototype.elapsedMs = function () {
    if (this.startedAt == null) return 0;
    return Math.max(0, this._tempoGara(this.now()));
  };

  /* Il tempo di gara di un istante, pause escluse: lo usano l'orologio e il
     distacco (con una pausa fra due passaggi il distacco giusto è 7 s, con l'ora
     sarebbero 67). `_pausedAt` valorizzato vuol dire "orologio in sosta", e non
     solo nello stato di pausa: anche il semaforo di ripresa ferma il cronometro;
     a gara chiusa il tempo resta quello della fine. Senza un inizio (si arriva
     a «In gara» da una pausa senza via: un sistema che ripete «paused» e poi
     «running») si conta dallo zero dell'orologio: l'istante non vuol dire
     niente, ma la differenza fra due passaggi sì, e il distacco resta giusto
     (l'orologio della gara invece resta a zero: elapsedMs ha il suo controllo). */
  Race.prototype._tempoGara = function (t) {
    var inizio = this.startedAt != null ? this.startedAt : 0;
    var fine = this.endedAt != null ? this.endedAt
             : (this._pausedAt != null ? this._pausedAt : t);
    return fine - inizio - this._pausedMs;
  };

  /* Un giro contato: si ricorda quando (in tempo di gara) e in quanto. Se il
     sistema salta dei giri (da 5 a 7) quelli che mancano prendono lo stesso
     istante: è un limite superiore, e l'elenco resta in ordine, che è quello che
     serve alla ricerca del distacco. */
  Race.prototype._passaggio = function (g, prima, t, lapMs) {
    var p = this._passaggi.get(g);
    if (!p) { p = { t: [], ms: [] }; this._passaggi.set(g, p); }
    var tg = this._tempoGara(t);
    if (p.t.length && tg < p.t[p.t.length - 1]) tg = p.t[p.t.length - 1];
    for (var k = prima + 1; k <= g.laps; k++) {
      p.t.push(tg);
      p.ms.push(k === g.laps ? lapMs : null);
    }
  };

  /* -- stato ----------------------------------------------------------------- */

  /* Una gara e' "aperta" se ha avuto il via e non e' ancora finita. Serve a
     distinguere il semaforo di PARTENZA da quello di RIPRESA: sono lo stesso
     stato, ma il primo apre una gara nuova e il secondo no. */
  Race.prototype.inCorso = function () {
    return this.startedAt != null && this.endedAt == null &&
           this.state !== STATE.FINISHED && this.state !== STATE.ABORTED;
  };

  Race.prototype._setState = function (next, t) {
    if (next === this.state) return;
    var prev = this.state;
    var partenza = false;
    t = t != null ? t : this.now();

    if (next === STATE.RUNNING) {
      /* Si riparte da una sosta: pausa vera, oppure il countdown di ripresa
         (il DS200 dopo la pausa rimanda le fasi 2 e 3, cioe' rifa' il semaforo). */
      if (this._pausedAt != null) {
        this._pausedMs += t - this._pausedAt;
        this._pausedAt = null;
      } else if (prev !== STATE.RUNNING && !this.inCorso()) {
        // vera partenza
        this._resetTiming(t);
        partenza = true;
      }
    } else if (next === STATE.PAUSED) {
      this._pausedAt = t;
    } else if (next === STATE.COUNTDOWN) {
      /* ⚠️ Il countdown NON azzera niente: azzerare e' un'azione esplicita
         (command('newrace')), non un effetto collaterale di uno stato. Era il
         difetto che cancellava la classifica ad ogni ripresa dalla pausa.
         A gara aperta il semaforo vale come sosta, e il cronometro si ferma. */
      if (this.inCorso()) { if (this._pausedAt == null) this._pausedAt = t; }
      else { this.startedAt = null; this.endedAt = null; this._pausedAt = null; this._pausedMs = 0; }
    } else if (next === STATE.FINISHED || next === STATE.ABORTED) {
      if (this.startedAt != null && this.endedAt == null) {
        /* La sosta in corso si chiude qui, da qualunque stato: non solo dalla
           pausa, anche dal semaforo di ripresa del DS200 (A7 o A4 mentre le
           luci della ripresa sono accese). Prima valeva solo da «In pausa», e
           da «Pronti…» il semaforo di ripresa finiva nel tempo di gara. */
        if (this._pausedAt != null) this._pausedMs += t - this._pausedAt;
        this.endedAt = t;
      }
      this._pausedAt = null;
    }

    this.state = next;
    /* `partenza` = questa è la partenza di una gara (o della pratica), non una
       ripresa. Chi ascolta non lo deve dedurre da `prev`: col DS200 la ripresa
       dopo la pausa passa da «Pronti…» (la centralina rifà il semaforo), e
       prendere ogni «Pronti… → In gara» per una partenza faceva ridire «Via!,
       gara a 25 giri» a metà gara. */
    this.emit("state", { state: next, prev: prev, t: t, partenza: partenza });
    this.emit("change", this);
  };

  Race.prototype._resetTiming = function (t) {
    this.startedAt = t;
    this.endedAt = null;
    this._pausedAt = null;
    this._pausedMs = 0;
  };

  Race.prototype._resetScores = function () {
    this._finishCount = 0;
    this._leader = null;
    this._ultimoDetto = false;
    /* Anche il vincitore: col DS che riparte a contare a gara finita (la rete
       di sicurezza, in `_lap`) la classifica si azzera, e un vincitore rimasto
       direbbe «Vince Marta» con Marta a 0 giri. */
    this._vincitore = null;
    this._passaggi = new WeakMap();
    this.guidatori.forEach(function (g) {
      g.laps = 0;
      g.lastLapMs = null;
      g.bestLapMs = null;
      g.totalMs = null;
      g.raceMs = 0;
      g.lastCrossAt = null;
      g.reportedPosition = null;
      g.finished = false;
      g.finishedAt = null;
      g.finishPos = null;
    });
  };

  /* Comandi dall'interfaccia. Ritorna true se il comando aveva senso adesso. */
  Race.prototype.command = function (cmd, t) {
    t = t != null ? t : this.now();
    switch (cmd) {
      case "newrace":                   // gara nuova: azzera e aspetta il via
        this._resetScores();
        this.startedAt = null;
        this.endedAt = null;
        this._pausedAt = null;
        this._pausedMs = 0;
        this._setState(STATE.COUNTDOWN, t);
        this.emit("change", this);
        return true;
      case "arm":                       // sinonimo storico
        return this.command("newrace", t);
      case "start":
        if (this.state === STATE.RUNNING) return false;
        if (this.state !== STATE.PAUSED) this._resetScores();
        this._setState(STATE.RUNNING, t);
        return true;
      case "pause":
        if (this.state !== STATE.RUNNING) return false;
        this._setState(STATE.PAUSED, t);
        return true;
      case "resume":
        if (this.state !== STATE.PAUSED) return false;
        this._setState(STATE.RUNNING, t);
        return true;
      case "stop":                      // bandiera a scacchi anticipata
        if (this.state !== STATE.RUNNING && this.state !== STATE.PAUSED) return false;
        this._finish(t, null);
        return true;
      case "abort":
        if (this.state === STATE.IDLE) return false;
        this._setState(STATE.ABORTED, t);
        return true;
      case "reset":
        this._resetScores();
        this.startedAt = null;
        this.endedAt = null;
        this._pausedAt = null;
        this._pausedMs = 0;
        this._setState(STATE.IDLE, t);
        this.emit("change", this);
        return true;
      default:
        return false;
    }
  };

  Race.prototype._finish = function (t, winner) {
    /* ⚠️ La centralina ripete OGNI frame tre volte, quindi "fine gara" arriva
       tre volte. `_setState` da solo si difende (esce subito se lo stato non
       cambia), ma l'evento 'end' lo emette questa funzione: senza la guardia
       qui, la voce annunciava il vincitore tre volte di fila.
       Chiudere una gara gia' chiusa non e' un evento. */
    if (this.state === STATE.FINISHED || this.state === STATE.ABORTED) return;
    /* La classifica e il vincitore si fanno PRIMA di cambiare lo stato (la
       classifica non dipende dallo stato): chi ascolta 'state' e chiede
       traguardo() deve sentirsi già dire chi ha vinto, non «finita» senza
       nessuno. */
    var st = this.standings();
    /* Vince chi è in testa, ma solo se ha fatto almeno un giro: una gara chiusa
       senza un giro (Stop subito dopo il via, la centralina che chiude durante
       il semaforo) non ha un vincitore, e la voce diceva «Vince Corsia 1!». */
    var primo = st[0] && st[0].laps > 0 ? st[0] : null;
    /* Il vincitore lo ricorda il motore, così schermo e voce dicono la stessa
       cosa: prima, dopo uno Stop a metà gara, la voce diceva «Vince X» e lo
       schermo nessuno (guardava solo chi aveva tagliato il traguardo). */
    this._vincitore = winner || primo;
    this._setState(STATE.FINISHED, t);
    this.emit("end", { winner: this._vincitore, standings: st, t: t });
  };

  /* -- eventi dal sistema ---------------------------------------------------- */

  /* Un evento normalizzato. Tipi accettati:
       {type:'lap', slot, laps?, lapMs?, totalMs?, t?}
       {type:'state', state:'countdown|running|paused|finished|aborted', t?}
       {type:'presence', slot, present?}
       {type:'telemetry', slot, fuel?, reserve?, pit?, battery?, position?}
     Tutto il resto viene ignorato dal motore (l'interfaccia puo' comunque
     ascoltarlo dal sistema, per il log grezzo). Anche {type:'semaforo'}: le luci
     sono dell'interfaccia, e l'esito del semaforo il motore lo sa dagli stati. */
  Race.prototype.feed = function (ev) {
    if (!ev || !ev.type) return null;
    var t = ev.t != null ? ev.t : this.now();
    switch (ev.type) {
      case "lap": return this._lap(ev, t);
      case "state": return this._stateEvent(ev, t);
      case "presence": {
        var gp = this.guidatore(ev.slot);
        gp.present = ev.present !== false;
        this.emit("change", this);
        return gp;
      }
      case "telemetry": {
        var g = this.guidatore(ev.slot);
        g.present = true;
        if ("fuel" in ev) g.fuel = ev.fuel;
        if ("reserve" in ev) g.reserve = !!ev.reserve;
        if ("pit" in ev) g.pit = !!ev.pit;
        if ("battery" in ev) g.battery = !!ev.battery;
        if (ev.position != null) g.reportedPosition = ev.position;
        this.emit("change", this);
        return g;
      }
      default: return null;
    }
  };

  Race.prototype._stateEvent = function (ev, t) {
    /* 'newrace' e 'countdown' finiscono nello stesso stato ma NON sono la
       stessa cosa: il primo apre una gara nuova (azzera), il secondo e' solo
       il semaforo — che il DS200 rimanda anche dopo ogni pausa. */
    if (ev.state === "newrace") { this.command("newrace", t); return this.state; }

    var map = {
      countdown: STATE.COUNTDOWN, start: STATE.COUNTDOWN,
      running: STATE.RUNNING, go: STATE.RUNNING,
      paused: STATE.PAUSED, pause: STATE.PAUSED,
      resumed: STATE.RUNNING,
      finished: STATE.FINISHED, end: STATE.FINISHED,
      aborted: STATE.ABORTED, abort: STATE.ABORTED
    };
    var next = map[ev.state];
    if (!next) return null;
    if (next === STATE.FINISHED) { this._finish(t, null); return this.state; }
    this._setState(next, t);
    return this.state;
  };

  Race.prototype._lap = function (ev, t) {
    var g = this.guidatore(ev.slot);
    g.present = true;

    /* In pratica il primo passaggio fa partire il cronometro da solo. Ma non
       durante il semaforo: lì il via lo danno le luci, e un giro arrivato prima
       (un'auto che anticipa, un dato in ritardo) non deve far partire niente.
       Oggi lo evitano i sistemi, che quei giri li scartano; qui non deve
       dipendere da loro. Si decide qui, una volta: serve anche alla rete di
       sicurezza, qui sotto. */
    var parte = MODES[this.mode].autoStart && this.state !== STATE.RUNNING &&
        this.state !== STATE.PAUSED && this.state !== STATE.FINISHED &&
        this.state !== STATE.COUNTDOWN;

    /* Doppioni. Tutti e tre i sistemi ripetono i pacchetti: il DS200 manda lo
       stesso frame tre volte, la power base Ninco ripete i risultati finche'
       non cambia qualcosa. Se il numero di giri arriva dal sistema quello e' il
       criterio buono; se non arriva, ci si affida alla distanza fra i passaggi. */
    if (ev.laps != null) {
      /* Rete di sicurezza: il numero di giri non torna MAI indietro. Se torna
         indietro, la pista ha ricominciato a contare — ci siamo collegati a
         gara iniziata, oppure e' partita una gara nuova e l'annuncio non ci e'
         arrivato. In ogni caso quello che avevamo in classifica non vale piu'. */
      if (ev.laps < g.laps) {
        /* ⭐ Tranne a gara chiusa (finita o interrotta) quando la gara la
           comanda l'app (0.8.2). Lì, nel GP e nella pratica fermata con Stop,
           una gara nuova comincia solo da un comando dell'app («Via!», Azzera),
           mai da un passaggio: un numero più basso vuol dire soltanto che il
           sistema ha ricominciato a contare per conto suo (oXigen, dopo
           Disconnetti e Connetti, conta da 1). Il passaggio
           vale «il posto c'è», come ogni passaggio a gara chiusa, e la
           classifica finale resta: prima si azzerava, con l'orologio che
           ripartiva sotto «Finita», magari prima di averla esportata.
           La rete resta com'era in due casi:
             - quando comanda il sistema (DS200/DS300): le gare le fa partire la
               centralina, e un numero più basso è la gara nuova di cui
               l'annuncio si è perso (ci si è ricollegati dopo il via). Azzerare
               lì non fa contare niente subito (la gara resta «Finita», con
               l'orologio che riparte da quel passaggio), ma prepara il conto da
               zero per quando la centralina ridice «In gara» (dopo una pausa):
               senza, i giri della gara nuova che superano quelli della vecchia
               si sommerebbero alla sua classifica;
             - quando questo passaggio riapre la gara (`parte`: la pratica
               interrotta riparte al primo passaggio): la classifica vecchia si
               azzera, com'era. Solo se il numero è più basso, però: se passa
               per primo chi aveva meno giri di quelli che conta adesso, la
               pratica nuova continua la vecchia, e la azzera il primo che passa
               con un numero più basso (anche questo com'era; se cambiarlo lo
               decide l'utente, vedi CLAUDE.md). */
        if (this.authority === "app" && !parte &&
            (this.state === STATE.FINISHED || this.state === STATE.ABORTED)) {
          this.emit("change", this);
          return null;
        }
        this._resetScores();
        this._resetTiming(t);
        this.emit("restart", { slot: ev.slot, laps: ev.laps, t: t });
        g = this.guidatore(ev.slot);
      } else if (ev.laps <= g.laps) {
        return null;
      }
    } else if (g.lastCrossAt != null && (t - g.lastCrossAt) < this.minLapMs) {
      return null;
    }

    if (parte) this._setState(STATE.RUNNING, t);

    /* Si contano solo i giri fatti a gara in corso. Prima del via le auto
       girano per scaldare le gomme e la power base li trasmette lo stesso; a
       gara ferma o finita passa chi si sta rimettendo in pista. In tutti questi
       casi il passaggio serve solo a dire "questo posto e' occupato". */
    if (this.state !== STATE.RUNNING) {
      this.emit("change", this);
      return null;
    }

    /* Tempo sul giro: prima quello del sistema, poi la differenza fra due
       totali (Ninco fa cosi'), infine la distanza fra due passaggi (l'ultima
       spiaggia: e' il nostro orologio, non quello della pista). */
    var lapMs = null;
    if (ev.lapMs != null && ev.lapMs > 0) {
      lapMs = ev.lapMs;
    } else if (ev.totalMs != null && g.totalMs != null && ev.totalMs > g.totalMs) {
      lapMs = ev.totalMs - g.totalMs;
    } else if (ev.totalMs == null && g.lastCrossAt != null) {
      lapMs = t - g.lastCrossAt;
    }

    var prevLaps = g.laps;
    g.laps = ev.laps != null ? ev.laps : g.laps + 1;
    if (ev.totalMs != null) g.totalMs = ev.totalMs;
    g.lastCrossAt = t;
    this._passaggio(g, prevLaps, t, lapMs);

    /* Il giro più veloce della gara PRIMA di questo, di chiunque (anche dello
       stesso guidatore): serve a dire se questo è un record della gara. */
    var primaDiQuesto = this.bestLap();
    var isBest = false, isRecord = false;
    if (lapMs != null && lapMs > 0) {
      g.lastLapMs = lapMs;
      g.raceMs += lapMs;
      if (g.bestLapMs == null || lapMs < g.bestLapMs) {
        // il primissimo giro non e' un "record": e' solo il primo dato
        isBest = g.bestLapMs != null;
        g.bestLapMs = lapMs;
      }
      /* ⭐ Record della gara = il giro migliore del guidatore che batte anche
         tutti gli altri. Solo se è anche un giro migliore personale: il primo
         giro di ognuno contiene la partenza e non si confronta con niente, e
         senza questa regola, al primo giro, chi passa più veloce di chi l'ha
         preceduto «batteva il record» a ogni gara. Così `record` implica
         `best`, e chi dice «giro veloce» sui `best` dice il vero anche qui. */
      isRecord = isBest && primaDiQuesto != null && lapMs < primaDiQuesto.bestLapMs;
    }

    var out = {
      slot: g.slot, guidatore: g, laps: g.laps, prevLaps: prevLaps,
      lapMs: lapMs, best: isBest, record: isRecord, t: t
    };
    this.emit("lap", out);

    // cambio di leader
    var st = this.standings();
    var lead = st.length ? st[0].slot : null;
    if (lead !== this._leader) {
      this._leader = lead;
      if (lead != null) this.emit("lead", { slot: lead, guidatore: st[0], t: t });
    }

    /* L'ultimo giro (solo GP a giri): quando il PRIMO guidatore lo comincia,
       cioè quando qualcuno arriva a un giro dal traguardo. Una volta per gara.
       Vale anche quando la regola di fine gara è della centralina: che manchi un
       giro al numero che lei ha annunciato è un fatto, la bandiera resta sua. */
    if (MODES[this.mode].target === "laps" && this.targetLaps > 1 && !this._ultimoDetto &&
        this.state === STATE.RUNNING && g.laps === this.targetLaps - 1) {
      this._ultimoDetto = true;
      this.emit("lastLap", { slot: g.slot, guidatore: g, laps: g.laps, t: t });
    }

    /* Traguardo (solo GP a giri, e solo se la regola e' nostra: quando comanda
       la centralina, la bandiera la sventola lei con un evento 'finished'). */
    if (this.authority === "app" &&
        MODES[this.mode].target === "laps" && this.targetLaps > 0 &&
        this.state === STATE.RUNNING && !g.finished && g.laps >= this.targetLaps) {
      g.finished = true;
      g.finishedAt = t;
      g.finishPos = ++this._finishCount;
      this.emit("finish", { slot: g.slot, guidatore: g, position: g.finishPos, t: t });
      var tutti = this.guidatori.length > 0 && this.guidatori.every(function (x) { return x.finished; });
      if (!this.finishAll || tutti) this._finish(t, g);
    }

    this.emit("change", this);
    return out;
  };

  /* -- classifica ------------------------------------------------------------ */

  /* prefer:'reported' usa la posizione dichiarata dal sistema quando c'e'
     (la power base Ninco la calcola lei, ed e' piu' precisa della nostra
     perche' vede anche la posizione dentro il giro). */
  Race.prototype.standings = function (opts) {
    var list = this.guidatori.slice();
    var prefer = opts && opts.prefer;

    if (prefer === "reported") {
      var tuttiNoti = list.length > 0 && list.every(function (g) { return g.reportedPosition != null; });
      if (tuttiNoti) {
        list.sort(function (a, b) { return a.reportedPosition - b.reportedPosition || a.slot - b.slot; });
        return list;
      }
    }

    list.sort(function (a, b) {
      // chi ha tagliato il traguardo sta davanti, nell'ordine d'arrivo
      if (a.finished !== b.finished) return a.finished ? -1 : 1;
      if (a.finished && b.finished) return a.finishPos - b.finishPos;
      // poi conta il numero di giri
      if (a.laps !== b.laps) return b.laps - a.laps;
      // a pari giri e' avanti chi ci e' arrivato prima
      if (a.lastCrossAt != null && b.lastCrossAt != null && a.lastCrossAt !== b.lastCrossAt) {
        return a.lastCrossAt - b.lastCrossAt;
      }
      if ((a.lastCrossAt == null) !== (b.lastCrossAt == null)) return a.lastCrossAt == null ? 1 : -1;
      // ultimo criterio: il giro veloce
      var ba = a.bestLapMs == null ? Infinity : a.bestLapMs;
      var bb = b.bestLapMs == null ? Infinity : b.bestLapMs;
      if (ba !== bb) return ba - bb;
      return a.slot - b.slot;
    });
    return list;
  };

  /* Il giro veloce assoluto della gara. */
  Race.prototype.bestLap = function () {
    var best = null;
    this.guidatori.forEach(function (g) {
      if (g.bestLapMs != null && (best === null || g.bestLapMs < best.bestLapMs)) best = g;
    });
    return best;
  };

  /* -- distacco, traguardo, vista: le domande dello schermo -------------------
     Sono regole di gara, quindi stanno qui e non nell'interfaccia, che le
     formatta soltanto. Nessuna cambia lo stato e nessuna emette eventi. */

  /* Il distacco di `g` da `primo`, coi passaggi del motore. null se la modalità
     non ha distacco (la pratica), se `g` è il primo o se non si sa. */
  Race.prototype.distacco = function (g, primo) {
    var def = MODES[this.mode] || MODES.pratica;
    if (!def.distacco || !g || !primo || g === primo) return null;
    var a = this._passaggi.get(g) || { t: [] }, b = this._passaggi.get(primo) || { t: [] };
    /* i passaggi sono quelli dei giri contati: se non tornano coi giri, il
       distacco non lo sappiamo (meglio niente che un numero inventato) */
    if (a.t.length !== g.laps || b.t.length !== primo.laps) return null;
    return distaccoTempi(a.t, g.laps, b.t, primo.laps);
  };

  /* La cella guida del tabellone: che cosa scrivere al posto del traguardo.
       {tipo:'giri', n}            GP prima del via (n null se i giri non si sanno)
       {tipo:'giri', n, mancano}   GP in gara o in pausa: quanti giri mancano al primo
       {tipo:'pratica'}            pratica, anche a gara chiusa
       {tipo:'vince', guidatore}   gara finita, col vincitore dell'evento 'end'
       {tipo:'finita'}             gara finita senza vincitore (nessun giro)
     Chi ha vinto si scrive solo dove la modalità ha un vincitore
     (`MODES.*.vincitore`): in pratica chi ha più giri non ha vinto, è entrato
     prima. `opts.prefer` è quello di standings(): «mancano» guarda lo stesso
     primo della classifica. */
  Race.prototype.traguardo = function (opts) {
    var def = MODES[this.mode] || MODES.pratica;
    if (this.state === STATE.FINISHED && def.vincitore) {
      return this._vincitore ? { tipo: "vince", guidatore: this._vincitore } : { tipo: "finita" };
    }
    if (def.target !== "laps") return { tipo: "pratica" };
    var n = this.targetLaps != null && this.targetLaps > 0 ? this.targetLaps : null;
    var out = { tipo: "giri", n: n };
    if (n != null && (this.state === STATE.RUNNING || this.state === STATE.PAUSED)) {
      var st = this.standings(opts);
      if (st.length) out.mancano = n - st[0].laps;
    }
    return out;
  };

  /* Cosa mostra la classifica: le colonne (dalla definizione della modalità) e
     una riga per guidatore, nell'ordine di standings(opts), col distacco già
     calcolato. */
  Race.prototype.vista = function (opts) {
    var def = MODES[this.mode] || MODES.pratica;
    var st = this.standings(opts);
    var primo = st[0] || null;
    var self = this;
    return {
      nome: def.vista,
      colonne: def.colonne.slice(),
      righe: st.map(function (g, i) {
        return { g: g, pos: i + 1, arrivato: !!g.finished, distacco: self.distacco(g, primo) };
      })
    };
  };

  Race.prototype.snapshot = function () {
    return {
      mode: this.mode,
      targetLaps: this.targetLaps,
      state: this.state,
      elapsedMs: this.elapsedMs(),
      standings: this.standings().map(function (g) {
        return {
          slot: g.slot, name: g.name, laps: g.laps,
          lastLapMs: g.lastLapMs, bestLapMs: g.bestLapMs,
          fuel: g.fuel, reserve: g.reserve, pit: g.pit,
          finished: g.finished, finishPos: g.finishPos
        };
      })
    };
  };

  /* -- formattazione (usata da interfaccia, voce e CSV: sta qui una volta sola) */

  /* `dec` = decimali di secondo. Il valore lo decide il SISTEMA collegato
     (`caps.timeDecimals`), non l'interfaccia: scrivere quattro cifre dove ne
     arrivano due significa inventarne due. Il predefinito e' 2 — i centesimi,
     che e' come si citano i tempi e come li dice la voce. */
  function formatMs(ms, dec) {
    if (ms == null || !isFinite(ms)) return "—";
    dec = dec == null ? 2 : dec;
    var neg = ms < 0; ms = Math.abs(ms);
    var m = Math.floor(ms / 60000),
        s = Math.floor(ms % 60000 / 1000),
        f = Math.floor((ms % 1000) * Math.pow(10, dec - 3));
    return (neg ? "-" : "") + m + ":" + String(s).padStart(2, "0") +
           (dec > 0 ? "." + String(f).padStart(dec, "0") : "");
  }

  function formatClock(ms, dec) {
    if (ms == null || !isFinite(ms)) return "0:00.00";
    var h = Math.floor(ms / 3600000);
    var rest = formatMs(ms % 3600000, dec);
    return h > 0 ? h + ":" + (rest.length < 8 ? "0" : "") + rest : rest;
  }

  /* -- il distacco: la regola, pura ----------------------------------------------
     Chi insegue ha `kI` giri, il primo `kP`; `tI` e `tP` sono gli istanti dei loro
     passaggi in tempo di gara (pause escluse), uno per giro e in ordine.
       - chi insegue è a 0 giri: col primo a 2 o più è doppiato di kP−1 giri,
         altrimenti non si sa;
       - chi insegue ha più giri del primo: non si sa (non è il primo);
       - altrimenti n = i giri del primo all'istante dell'ultimo passaggio di chi
         insegue, e giri = max(n − kI, kP − kI − 1). Con giri ≥ 1 è doppiato (il
         secondo termine: se da allora il primo ne ha passati due, al prossimo
         passaggio lo sarà comunque); altrimenti il distacco è un tempo, misurato
         al passaggio di chi insegue: tI[kI−1] − tP[kI−1]. Se è negativo (a
         quel giro chi insegue era davanti: il primo l'ha passato dopo, di
         solito perché l'altro è uscito di pista), non si sa: il distacco vero
         lo dirà il prossimo passaggio, e «+0.0» sarebbe un numero inventato.
     ⭐ Prima (0.8.0) la regola era «ha meno giri del primo»: appena il primo
     passava sul traguardo, chi era due secondi dietro diventava «+1 giro» finché
     non passava anche lui (il 18% dei distacchi, in gare simulate).
     Torna {ms} | {giri} | null. */
  function distaccoTempi(tI, kI, tP, kP) {
    if (kI === 0) return kP >= 2 ? { giri: kP - 1 } : null;
    if (kI > kP) return null;
    var tu = tI[kI - 1];
    /* n: quanti passaggi del primo sono arrivati entro tu (ricerca binaria) */
    var lo = 0, hi = kP;
    while (lo < hi) {
      var m = (lo + hi) >> 1;
      if (tP[m] <= tu) lo = m + 1; else hi = m;
    }
    var giri = Math.max(lo - kI, kP - kI - 1);
    if (giri >= 1) return { giri: giri };
    var ms = tI[kI - 1] - tP[kI - 1];
    return ms >= 0 ? { ms: ms } : null;
  }

  /* Il distacco in tempo come sui tabelloni dei circuiti: «+2.3», «+1:02.3».
     Un decimale solo: l'istante del passaggio è quello d'arrivo del dato (con
     oXigen fino a 0,3 s dopo il passaggio vero). I giri li scrive l'interfaccia,
     che ha le parole. */
  function formatGap(ms) {
    if (ms == null || !isFinite(ms)) return "—";
    var d = Math.floor(Math.max(0, ms) / 100);           // decimi di secondo
    var m = Math.floor(d / 600), s = Math.floor(d % 600 / 10);
    return "+" + (m > 0 ? m + ":" + String(s).padStart(2, "0") : String(s)) + "." + (d % 10);
  }

  var RACE = {
    Race: Race, Emitter: Emitter,
    STATE: STATE, MODES: MODES, MIN_LAP_MS: MIN_LAP_MS,
    formatMs: formatMs, formatClock: formatClock,
    distaccoTempi: distaccoTempi, formatGap: formatGap
  };

  global.RACE = RACE;
  if (typeof module !== "undefined" && module.exports) module.exports = RACE;
})(typeof window !== "undefined" ? window : globalThis);

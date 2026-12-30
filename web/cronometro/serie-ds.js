/* serie-ds.js — la serie a manche con la centralina DS200/DS300 (0.10.0).
 *
 * Come la fanno nei club con l'analogico e il DS300: più gare della centralina,
 * una per corsia, e a ogni gara ognuno cambia corsia (le dispari salgono, le pari
 * scendono: a sei corsie 1 → 3 → 5 → 6 → 4 → 2). Alla manche dopo si riparte
 * dallo stesso punto della pista, sulla corsia successiva. Il totale di ognuno è
 * la somma dei giri che la centralina gli ha dato in ogni manche; a fine serie si
 * scrive a mano il settore (0..99) in cui si è fermata ogni auto, e vale come
 * spareggio (totale = giri + settore/100).
 *
 * ⭐ Comanda la centralina: ogni sua gara è una manche, qualunque programma
 * (giri, tempo, F1). A1 (la partenza vera) apre la manche, A4 (fine gara) la
 * chiude, A7 (gara annullata) la fa rifare con le stesse corsie; pausa e ripresa
 * (A5, A6, A2, A3) restano dentro la stessa manche. I giri sono il conto della
 * centralina, per corsia: non importa se conta il primo passaggio, è il conto
 * dei club.
 *
 * ⭐ Un modulo ACCANTO al motore, non dentro: ascolta gli stessi eventi
 * normalizzati che il sistema DS manda al motore (sistemi/ds200.js: A1 →
 * `newrace`, A2 → `countdown`, A3 e A6 → `running`, A4 → `finished`, A5 →
 * `paused`, A7 → `aborted`, e `lap` coi giri della centralina per corsia), senza
 * toccarli, e tiene da sé la serie. race.js, manche.js e i sistemi non sanno che
 * esiste: lo prova tools/test-motore-gp.js, che la attacca accesa a ogni scenario
 * e pretende le stesse impronte. Al motore chiede solo chi comanda
 * (`race.authority`) e in che stato è (`race.state`); non gli scrive mai, e non
 * scrive mai sui suoi guidatori (viaggiano negli eventi). Le righe della sua
 * classifica sono oggetti suoi.
 *
 * All'interfaccia risponde a poche domande: che nome ha questa corsia (`nome`),
 * quale classifica mostrare (`vista`: solo fra le manche e a serie finita;
 * durante una manche il tabellone è quello di sempre, coi nomi della rotazione),
 * cosa scrivere nella cella guida (`traguardo`), che righe sotto la classifica
 * (`note`), cosa c'è nel foglio della serie (`foglio`, anche per il CSV). Spenta,
 * con un altro sistema o con una centralina che ha meno corsie della serie, è
 * SORDA (non guarda gli eventi) e ogni domanda dà il valore neutro.
 *
 * Come race.js: niente DOM, niente timer, niente Date.now (l'ora la passa chi la
 * crea, solo per scrivere quando è cominciata). Si prova da node:
 * serie-ds.test.js.
 *
 * Vocabolario: la PERSONA della serie ha un `id` = la corsia di partenza (il
 * posto della rosa: «Corsia 3» nei guidatori è chi parte in 3), e ce n'è una per
 * ogni corsia da 1 a n, così un giro su una corsia della serie ha sempre
 * qualcuno a cui contare. Il nome è quello della rosa per quel posto, letto a
 * ogni domanda: la serie la rosa la legge, non la scrive mai.
 */
(function (global) {
  "use strict";

  var RACE = global.RACE || (typeof require === "function" ? require("./race.js") : null);
  if (!RACE) throw new Error("serie-ds.js: serve race.js caricato prima");
  var Emitter = RACE.Emitter;

  var LIMITI = { corsieMin: 2, corsieMax: 8, mancheMin: 1, mancheMax: 16, settoreMax: 99, giriMax: 9999 };
  /* Il motore è in una gara della centralina (semaforo, in gara, in pausa). */
  var IN_GARA = { countdown: true, running: true, paused: true };

  /* ---- la rotazione (funzioni pure) ----------------------------------------- */

  /* Le dispari crescenti, poi le pari decrescenti: 6 → 1,3,5,6,4,2. Chi è in
     una corsia va nella successiva di questo giro. */
  function rotazione(n) {
    var d = [], p = [];
    for (var i = 1; i <= n; i++) (i % 2 ? d : p).push(i);
    return d.concat(p.reverse());
  }
  /* La corsia di chi parte in `id`, alla manche `k` (da 1). Con più manche delle
     corsie il giro ricomincia. */
  function corsiaDi(id, k, n) {
    var c = rotazione(n), i = c.indexOf(id);
    if (i < 0 || !(k >= 1)) return null;
    return c[(i + k - 1) % n];
  }
  /* Il contrario: chi (la corsia di partenza) sta in `corsia` alla manche `k`. */
  function chiDi(corsia, k, n) {
    var c = rotazione(n), i = c.indexOf(corsia);
    if (i < 0 || !(k >= 1)) return null;
    return c[((i - (k - 1)) % n + n) % n];
  }

  /* Solo numeri e testi: Number() su un oggetto chiama il suo toString o
     valueOf, e in un JSON salvato a mano (o rovinato) «"toString":1» non è una
     funzione, e lancia. Qui un'eccezione fermerebbe tutta la pagina: la serie
     nasce in cima ad app.js, fuori dalla guardia. */
  function intero(x, min, max) {
    if ((typeof x !== "number" && typeof x !== "string") || x === "") return null;
    var v = Number(x);
    return Number.isInteger(v) && v >= min && v <= max ? v : null;
  }
  function numeroOZero(x) {
    return typeof x === "number" || typeof x === "string" ? Number(x) || 0 : 0;
  }
  /* La preferenza: accesa o no, corsie e manche (null = predefinito: si
     calcola alla nascita della serie, con le corsie vere della centralina).
     Qui solo forma e limiti fissi. */
  function norma(o) {
    o = o && typeof o === "object" ? o : {};
    return {
      on: o.on === true,
      corsie: intero(o.corsie, LIMITI.corsieMin, LIMITI.corsieMax),
      manche: intero(o.manche, LIMITI.mancheMin, LIMITI.mancheMax)
    };
  }
  function prog(x) {
    if (!x || typeof x !== "object" || typeof x.kind !== "string") return null;
    var t = typeof x.value;
    var v = (t === "number" || t === "string") && isFinite(Number(x.value)) ? Number(x.value) : null;
    return { kind: x.kind, value: v };
  }
  function stessoProg(a, b) { return JSON.stringify(a) === JSON.stringify(b); }
  function aGiri(p) { return !!p && (p.kind === "laps" || p.kind === "lapsTotal"); }

  /* ---- i dati salvati (v:1): da un JSON, o buttati -------------------------- */
  function giriDi(o, n) {
    var out = {};
    for (var id = 1; id <= n; id++) out[id] = (o && intero(o[id], 0, LIMITI.giriMax)) || 0;
    return out;
  }
  function veri(o, n) {
    var out = {};
    if (o && typeof o === "object") for (var id = 1; id <= n; id++) if (o[id] === true) out[id] = true;
    return out;
  }
  function valida(x) {
    if (x == null) return { d: null };
    if (typeof x !== "object" || Array.isArray(x)) return { d: null, scartata: "rotto" };
    if (x.v !== 1) return { d: null, scartata: "versione" };
    var n = intero(x.n, LIMITI.corsieMin, LIMITI.corsieMax), m = intero(x.m, LIMITI.mancheMin, LIMITI.mancheMax);
    if (n == null || m == null || !Array.isArray(x.manche) || x.manche.length > m || !Array.isArray(x.iscritti)) {
      return { d: null, scartata: "rotto" };
    }
    var d = { v: 1, creata: numeroOZero(x.creata), n: n, m: m, iscritti: [], manche: [], corrente: null, settori: {}, fuori: !!x.fuori };
    var ab = intero(x.abbassata, LIMITI.corsieMin, LIMITI.corsieMax);
    if (ab != null) d.abbassata = ab;
    x.iscritti.forEach(function (s) {
      var v = intero(s, 1, n);
      if (v != null && d.iscritti.indexOf(v) < 0) d.iscritti.push(v);
    });
    d.iscritti.sort(function (a, b) { return a - b; });
    for (var i = 0; i < x.manche.length; i++) {
      var mm = x.manche[i];
      if (!mm || typeof mm !== "object" || !mm.giri || typeof mm.giri !== "object") return { d: null, scartata: "rotto" };
      d.manche.push({ programma: prog(mm.programma), giri: giriDi(mm.giri, n), incompleta: !!mm.incompleta,
                      contaminata: !!mm.contaminata, inizioVisto: !!mm.inizioVisto, aggiunta: !!mm.aggiunta,
                      amano: veri(mm.amano, n) });
    }
    var c = x.corrente;
    if (c != null) {
      if (typeof c !== "object" || (c.fase !== "pronta" && c.fase !== "corre") || !c.giri || typeof c.giri !== "object" ||
          d.manche.length >= m) return { d: null, scartata: "rotto" };
      var g = {};
      for (var s = 1; s <= n; s++) { var v = intero(c.giri[s], 1, LIMITI.giriMax); if (v != null) g[s] = v; }
      d.corrente = { fase: c.fase, giri: g, inizioVisto: !!c.inizioVisto, contaminata: !!c.contaminata, programma: prog(c.programma) };
    }
    if (x.settori && typeof x.settori === "object") {
      for (var p = 1; p <= n; p++) { var st = intero(x.settori[p], 0, LIMITI.settoreMax); if (st != null) d.settori[p] = st; }
    }
    /* i giri della gara annullata, finché non parte la manche rifatta (vedi _giro) */
    if (x.annullo && typeof x.annullo === "object" && !Array.isArray(x.annullo) && !d.corrente) {
      var an = {};
      for (var q = 1; q <= n; q++) { var va = intero(x.annullo[q], 1, LIMITI.giriMax); if (va != null) an[q] = va; }
      d.annullo = an;
    }
    return { d: d };
  }

  /* ---- la serie -------------------------------------------------------------- */
  /* opts: race (il motore: si legge `authority` e `state`), cfg (la preferenza,
     `norma`), dati (la serie salvata, o null), iscritti() (i posti della rosa:
     si leggono alla nascita della serie), nomeDi(id) (il nome della rosa per quel
     posto, o null: si legge a ogni domanda), maxCorsie() (le corsie della
     centralina adesso), segnaposto(id) («Guidatore 3»), corsia(c) («C3»), now().
     Il costruttore non chiama nessuna di queste: legge solo `dati`. */
  function Serie(o) {
    Emitter.call(this);
    o = o || {};
    this.race = o.race || null;
    this.cfg = o.cfg || norma(null);
    this._iscritti = o.iscritti || function () { return []; };
    this._nomeDi = o.nomeDi || function () { return null; };
    this._max = o.maxCorsie || function () { return LIMITI.corsieMax; };
    this._segnaposto = o.segnaposto || function (id) { return "#" + id; };
    this._corsia = o.corsia || function (c) { return "C" + c; };
    this._now = o.now || function () { return 0; };
    this._prog = null;                       // l'ultimo programma visto (arriva col frame di A1)
    this._avvisati = Object.create(null);    // avvisi già dati, in questa visita
    this._visti = null;                      // fra le manche: i giri più alti dell'ultima chiusura/annullo, per corsia
    this._nonVista = null;                   // una gara chiusa senza averne visto la partenza: {i, v}
    var v = valida(o.dati);
    this.d = v.d;
    if (v.scartata) this.scartata = v.scartata;
  }
  Serie.prototype = Object.create(Emitter.prototype);
  Serie.prototype.constructor = Serie;

  /* Ascolta gli eventi: accesa, comanda la centralina, e la centralina ha almeno
     le corsie della serie (un DS200 al posto del DS300: ferma). */
  Serie.prototype.ascolta = function () {
    if (!this.cfg || this.cfg.on !== true || !this.race || this.race.authority !== "sistema") return false;
    return !this.d || this.d.n <= this._maxCorsie();
  };
  /* Attiva: ascolta, e la serie c'è. Altrimenti ogni domanda dà il neutro. */
  Serie.prototype.attiva = function () { return !!this.d && this.ascolta(); };
  Serie.prototype._maxCorsie = function () {
    var x = Number(this._max());
    return isFinite(x) && x > 0 ? Math.floor(x) : LIMITI.corsieMax;
  };
  Serie.prototype._finita = function () { return !!this.d && this.d.manche.length >= this.d.m; };
  Serie.prototype._inGara = function () { return !!this.race && IN_GARA[this.race.state] === true; };
  /* attesa | pronta | corre | finita | fuori (null senza serie) */
  Serie.prototype._fase = function () {
    var d = this.d;
    if (!d) return null;
    if (d.fuori) return "fuori";
    if (this._finita()) return "finita";
    return d.corrente ? d.corrente.fase : "attesa";
  };
  Serie.prototype._cambiato = function () { this.emit("change", this); };
  Serie.prototype._avvisa = function (chiave, k, p) {
    if (this._avvisati[chiave]) return;
    this._avvisati[chiave] = true;
    this.emit("avviso", { k: k, p: p || {} });
  };

  /* Corsie e manche che avrebbe una serie nata adesso: le corsie scritte, o la
     corsia più alta della rosa; mai più di quelle della centralina (un valore
     scritto più alto si abbassa, e si ricorda). Manche: tante quante le corsie,
     se non sono scritte. Gli iscritti: la rosa entro le corsie. */
  Serie.prototype.anteprima = function () {
    var max = Math.max(LIMITI.corsieMin, Math.min(LIMITI.corsieMax, this._maxCorsie()));
    var rosa = [];
    (this._iscritti() || []).forEach(function (s) {
      var v = intero(s, 1, 99);
      if (v != null && rosa.indexOf(v) < 0) rosa.push(v);
    });
    rosa.sort(function (a, b) { return a - b; });
    var chieste = this.cfg ? intero(this.cfg.corsie, LIMITI.corsieMin, LIMITI.corsieMax) : null;
    var alta = rosa.length ? rosa[rosa.length - 1] : LIMITI.corsieMin;
    var n = chieste != null ? chieste : Math.max(LIMITI.corsieMin, Math.min(max, alta));
    var abbassata = null;
    if (n > max) { abbassata = n; n = max; }
    var m = (this.cfg && intero(this.cfg.manche, LIMITI.mancheMin, LIMITI.mancheMax)) || n;
    return {
      n: n, m: m, abbassata: abbassata,
      iscritti: rosa.filter(function (s) { return s <= n; }),
      fuoriRosa: rosa.filter(function (s) { return s > n; })
    };
  };

  /* ---- gli eventi del sistema -------------------------------------------------- */
  /* Lo stesso oggetto che riceve race.feed, MAI modificato. Ogni regola è
     idempotente: la centralina manda ogni frame tre volte. */
  Serie.prototype.evento = function (ev) {
    if (!ev || typeof ev !== "object" || !this.ascolta()) return;
    if (ev.type === "programme") {
      this._prog = prog(ev);
      var c = this.d && !this._finita() && !this.d.fuori ? this.d.corrente : null;
      if (c && c.fase === "pronta" && !stessoProg(c.programma, this._prog)) { c.programma = this._prog; this._cambiato(); }
      return;
    }
    if (ev.type === "state") return this._stato(ev);
    if (ev.type === "lap") return this._giro(ev);
  };

  Serie.prototype._stato = function (ev) {
    var s = ev.state;
    /* Un'interruzione del collegamento (`perso`) non è una gara annullata dalla
       centralina. */
    if (ev.perso) return;
    var avvio = s === "newrace" || s === "countdown" || s === "running";
    if (!this.d) {
      /* La serie nasce solo dalla partenza vera (A1): A2, A3 o un giro senza
         serie non creano niente. */
      if (s !== "newrace") return;
      this._nasce();
    }
    var d = this.d;
    if (d.fuori) return;
    if (this._finita()) { if (avvio) this._fuori(); return; }
    var c = d.corrente;
    if (s === "newrace") {
      if (c && c.fase === "corre") {
        /* A1 con una manche che corre: se nessuno ha girato è una partenza
           rifatta (come A7: la stessa manche); altrimenti la fine non è
           arrivata, e la manche si chiude coi giri visti fin lì, incompleta. */
        if (haGiri(c)) {
          this._chiudi(true);
          if (this._finita()) { this._fuori(); return; }
        } else this._annulla("senzaGiri");
      }
      if (!d.corrente) this._apri("pronta", true, false);
      return;
    }
    if (s === "countdown") { if (!c) this._apri("pronta", false, false); return; }
    if (s === "running") {
      if (!c) this._apri("corre", false, false);
      else if (c.fase === "pronta") { c.fase = "corre"; this._cambiato(); }
      return;
    }
    if (s === "finished") {
      if (!c) { this._fineNonVista(); return; }
      if (c.fase === "pronta") this._annulla("luci");
      else if (!haGiri(c)) this._annulla("senzaGiri");      // una manche senza un giro non esiste
      else this._chiudi(false);
      return;
    }
    if (s === "aborted") { if (c) this._annulla("a7"); }
  };

  Serie.prototype._giro = function (ev) {
    var d = this.d;
    if (!d || d.fuori || this._finita()) return;
    var laps = ev.laps, slot = ev.slot;
    /* Un giro senza numero, o a zero, non fa scattare niente: non si sa se la
       centralina ne mandi, e chiudere una manche per un frame strano costa la
       rotazione. */
    if (typeof laps !== "number" || !Number.isInteger(laps) || laps < 1) return;
    if (typeof slot !== "number" || !Number.isInteger(slot) || slot < 1) return;
    var c = d.corrente, chiuse = d.manche.length;
    if (slot > d.n) {
      if (c) this._avvisa("oltre:" + (chiuse + 1) + ":" + slot, "note.serieOltre", { c: slot, n: d.n });
      return;
    }
    if (!c) {
      /* Fra le manche. Il riferimento è l'ultimo numero che la centralina ha
         contato su quella corsia: i giri della manche chiusa, o, dopo un
         annullo (A7), quelli della gara annullata, finché la manche non si
         rifà (la centralina conta ancora quella: un'auto che passa dopo A7 non
         apre una manche, e la rotazione non avanza). Un giro più basso: la
         centralina ha ricominciato a contare, cioè è partita una gara che non
         abbiamo visto partire (Disconnetti e Connetti fra le manche, la pagina
         riaperta). Uno più alto: un'auto che passa dopo la fine (o dopo
         l'annullo), e non conta. */
      var ann = d.annullo, prima;
      if (ann) prima = ann[slot] || 0;
      else {
        var ult = d.manche[chiuse - 1];
        if (!ult) return;
        prima = ult.giri[chiDi(slot, chiuse, d.n)] || 0;
      }
      if (laps < prima) {
        this._apri("corre", false, true);
        this._conta(slot, laps);
        return;
      }
      /* lo stesso numero dell'ultimo passaggio: una copia, in silenzio */
      if (laps === prima) return;
      /* più alto: si ricorda, per dire qualcosa se poi la centralina chiude una
         gara (A4) che la serie non ha visto partire */
      if (!this._visti) this._visti = {};
      if (!(this._visti[slot] >= laps)) this._visti[slot] = laps;
      if (ann) this._avvisa("dopoA:" + (chiuse + 1), "note.serieDopoAnnullo", { i: chiuse + 1 });
      else this._avvisa("dopo:" + chiuse, "note.serieDopoFine", { i: chiuse });
      return;
    }
    var cambiato = false;
    if (c.fase === "pronta") { c.fase = "corre"; cambiato = true; }   // A3 perso: il primo giro fa correre
    var ora = c.giri[slot] || 0;
    if (laps < ora) {
      /* A manche aperta un giro più basso: la centralina ha ricominciato a
         contare (una gara che non abbiamo visto partire). La manche si chiude
         incompleta, e se ne apre un'altra da questo giro. */
      this._chiudi(true);
      if (this._finita()) { this._fuori(); return; }
      this._apri("corre", false, true);
      this._conta(slot, laps);
      return;
    }
    if (laps > ora) { c.giri[slot] = laps; cambiato = true; }
    if (cambiato) this._cambiato();
  };

  function haGiri(c) { for (var k in c.giri) if (c.giri[k] > 0) return true; return false; }

  Serie.prototype._conta = function (slot, laps) {
    var c = this.d.corrente;
    if (laps > (c.giri[slot] || 0)) { c.giri[slot] = laps; this._cambiato(); }
  };
  Serie.prototype._nasce = function () {
    var a = this.anteprima();
    this.d = { v: 1, creata: numeroOZero(this._now()), n: a.n, m: a.m, iscritti: a.iscritti,
               manche: [], corrente: null, settori: {}, fuori: false };
    if (a.abbassata != null) this.d.abbassata = a.abbassata;
    this._avvisati = Object.create(null);
    this.emit("nata", { n: a.n, m: a.m, abbassata: a.abbassata, fuoriRosa: a.fuoriRosa });
  };
  Serie.prototype._apri = function (fase, inizioVisto, contaminata) {
    var d = this.d;
    delete d.annullo;
    this._visti = null; this._nonVista = null;
    d.corrente = { fase: fase, giri: {}, inizioVisto: !!inizioVisto, contaminata: !!contaminata, programma: this._prog };
    var k = d.manche.length + 1;
    this._cambiato();
    this.emit("aperta", { k: k, di: d.m, inizioVisto: !!inizioVisto, contaminata: !!contaminata });
    if (aGiri(this._prog)) this._avvisa("progGiri", "serie.progGiri", {});
  };
  Serie.prototype._chiudi = function (incompleta) {
    var d = this.d, c = d.corrente, k = d.manche.length + 1, giri = {};
    for (var id = 1; id <= d.n; id++) giri[id] = c.giri[corsiaDi(id, k, d.n)] || 0;
    d.manche.push({ programma: c.programma, giri: giri, incompleta: !!incompleta, contaminata: !!c.contaminata,
                    inizioVisto: !!c.inizioVisto, aggiunta: false, amano: {} });
    d.corrente = null;
    this._visti = null;
    this._cambiato();
    this.emit("chiusa", { k: k, di: d.m, incompleta: !!incompleta, ultima: d.manche.length >= d.m });
  };
  /* La manche si rifà: si ricordano i giri che la centralina aveva contato
     (corsia → giri) fino alla manche rifatta, perché un passaggio dopo A7 conta
     ancora la gara annullata (vedi _giro). */
  Serie.prototype._annulla = function (perche) {
    var d = this.d, k = d.manche.length + 1;
    d.annullo = Object.assign({}, d.corrente ? d.corrente.giri : {});
    this._visti = null;
    d.corrente = null;
    this._cambiato();
    this.emit("annullata", { k: k, perche: perche });
  };
  Serie.prototype._fuori = function () {
    this.d.fuori = true;
    this._cambiato();
    this.emit("fuori", {});
  };
  /* A4 fra le manche, dopo dei giri «dopo la fine»: la centralina ha chiuso
     una gara di cui la serie non ha visto la partenza (Disconnetti e Connetti
     quando ogni corsia aveva già più giri della manche chiusa). Potrebbe anche
     essere un'auto passata dopo la fine e un A4 ripetuto: per questo la serie
     non la conta da sola, ma lo dice (una volta, con i giri visti per corsia), e
     la riga resta sotto la classifica finché non parte la manche dopo o non la
     si aggiunge a mano. */
  Serie.prototype._fineNonVista = function () {
    var visti = this._visti, self = this;
    this._visti = null;
    if (!visti) return;
    var v = Object.keys(visti).map(Number).sort(function (a, b) { return a - b; })
      .map(function (c) { return self._corsia(c) + " " + visti[c]; }).join(" · ");
    var p = { i: this.d.manche.length + 1, v: v };
    this._nonVista = p;
    this._avvisa("fineNV:" + this.d.manche.length, "note.serieFineNonVista", p);
    this._cambiato();
  };

  /* ---- i conti ------------------------------------------------------------------ */
  /* Chi compare: gli iscritti (la rosa alla prima partenza) e chi ha fatto almeno
     un giro in una manche chiusa. */
  Serie.prototype._persone = function () {
    var d = this.d, out = d.iscritti.slice();
    d.manche.forEach(function (mm) {
      for (var id = 1; id <= d.n; id++) if (mm.giri[id] > 0 && out.indexOf(id) < 0) out.push(id);
    });
    return out.sort(function (a, b) { return a - b; });
  };
  Serie.prototype._tot = function (id, fino) {
    var t = 0, mm = this.d.manche;
    for (var i = 0; i < fino && i < mm.length; i++) t += mm[i].giri[id] || 0;
    return t;
  };
  /* In centesimi interi: giri × 100 + settore. Mai coi decimali (152 + 47/100
     in virgola mobile può non essere uguale a un altro 152,47). */
  Serie.prototype._valore = function (id, fino, conSettore) {
    return this._tot(id, fino) * 100 + (conSettore ? (this.d.settori[id] || 0) : 0);
  };
  /* La classifica: valore decrescente; a pari valore ex aequo (stessa
     posizione), in ordine di corsia di partenza. */
  Serie.prototype._classifica = function (ids, fino, conSettore) {
    var self = this, val = {};
    ids.forEach(function (id) { val[id] = self._valore(id, fino, conSettore); });
    var ord = ids.slice().sort(function (a, b) { return val[b] - val[a] || a - b; });
    var pos = {};
    ord.forEach(function (id) { pos[id] = 1 + ord.filter(function (x) { return val[x] > val[id]; }).length; });
    return { ord: ord, pos: pos, val: val };
  };
  /* Una cella da controllare: una manche incompleta, aperta da un giro più
     basso o aggiunta a mano, e non corretta a mano per quella persona. «Inizio
     non visto» da solo no: i giri della centralina sono assoluti. */
  function cellaIncerta(mm, id) { return (mm.incompleta || mm.contaminata || mm.aggiunta) && !mm.amano[id]; }
  Serie.prototype._incerta = function (id) {
    return this.d.manche.some(function (mm) { return cellaIncerta(mm, id); });
  };
  Serie.prototype._nomePersona = function (id) {
    var x = this._nomeDi(id);
    return x != null && String(x).trim() ? String(x).trim() : this._segnaposto(id);
  };
  /* Le righe della classifica della serie: oggetti suoi, con la forma che il
     tabellone sa disegnare (mai un guidatore del motore). */
  function pseudo(id, slot, tot) {
    return { persona: id, slot: slot, laps: tot, lastLapMs: null, bestLapMs: null, pit: false,
             finished: false, name: null };
  }

  /* La manche a cui si riferiscono i nomi: quella che corre; fra le manche, col
     motore fermo, l'ultima chiusa (il tabellone parla della gara appena
     finita), col motore in gara la prossima (una gara che la serie non ha visto
     partire: è quella che si corre in pista); a serie finita l'ultima. */
  Serie.prototype._riferimento = function () {
    var d = this.d, chiuse = d.manche.length;
    if (d.corrente) return chiuse + 1;
    if (this._finita()) return chiuse;
    if (this._inGara()) return chiuse + 1;
    return Math.max(1, chiuse);
  };
  /* Fra le manche, col motore fermo: lì il tabellone è la classifica della serie. */
  Serie.prototype._fraManche = function () {
    return this._fase() === "attesa" && this.d.manche.length >= 1 && !this._inGara();
  };

  /* ---- le domande dell'interfaccia --------------------------------------------- */

  /* Il nome da mostrare per un guidatore del motore (la corsia `g.slot`: la
     persona che, nella manche di riferimento, sta lì; null oltre le corsie della
     serie) o per una riga della serie (`g.persona`). Spenta o fuori: g.name. */
  Serie.prototype.nome = function (g) {
    if (!g) return null;
    if (!this.attiva() || this.d.fuori) return g.name;
    if (g.persona != null) return this._nomePersona(g.persona);
    var slot = g.slot;
    if (typeof slot !== "number" || slot < 1 || slot > this.d.n) return null;
    var id = chiDi(slot, this._riferimento(), this.d.n);
    /* La corsia di una persona che non c'è (né iscritta, né con un giro in una
       manche chiusa, né con un giro su questa corsia nella manche che corre):
       nessun nome, e a video «Corsia 4». Un nome rimasto nella memoria della
       rosa (un guidatore tolto) non deve ricomparire su una corsia vuota. */
    var c = this.d.corrente;
    if (this._persone().indexOf(id) < 0 && !(c && c.giri[slot] > 0)) return null;
    return this._nomePersona(id);
  };

  /* La classifica della serie, o null (durante una manche il tabellone è quello
     del motore). Fra le manche {nome:"serieDs"}: totale, l'ultima manche (giri e
     corsia), la proiezione a fine serie e la prossima corsia, a misura piena (la
     striscia del colore è quella della corsia dopo: dove devi andare). A serie
     finita {nome:"serieFine"}: il totale coi centesimi del settore, l'ultima
     manche, il settore. `cifre`: quelle del totale più alto, per le misure. */
  Serie.prototype.vista = function () {
    if (!this.attiva()) return null;
    var d = this.d, f = this._fase(), chiuse = d.manche.length, self = this;
    var fine = f === "finita";
    if (!fine && !this._fraManche()) return null;
    var ids = this._persone();
    var cl = this._classifica(ids, chiuse, fine);
    var prima = chiuse > 1 ? this._classifica(ids, chiuse - 1, false).pos : null;
    var primoTot = cl.ord.length ? this._tot(cl.ord[0], chiuse) : 0;
    var ult = d.manche[chiuse - 1];
    var max = 0;
    var righe = cl.ord.map(function (id) {
      var tot = self._tot(id, chiuse);
      if (tot > max) max = tot;
      var pos = cl.pos[id];
      var r = {
        g: pseudo(id, fine ? id : corsiaDi(id, chiuse + 1, d.n), tot),
        pos: pos, arrivato: false,
        distacco: tot < primoTot ? { giri: primoTot - tot } : null,
        totale: tot, incerta: self._incerta(id),
        variazione: prima ? (prima[id] - pos) || null : null,
        serieManche: { giri: ult.giri[id] || 0, corsia: corsiaDi(id, chiuse, d.n) }
      };
      if (fine) {
        r.centesimi = cl.val[id];
        r.settore = d.settori[id] != null ? d.settori[id] : null;
      } else {
        r.finale = Math.round(tot / chiuse * d.m);
        r.prossima = corsiaDi(id, chiuse + 1, d.n);
      }
      return r;
    });
    return fine
      ? { nome: "serieFine", colonne: ["totale", "serieManche", "settore"], righe: righe, cifre: Math.max(2, String(max).length), centesimi: true }
      : { nome: "serieDs", colonne: ["totale", "serieManche", "finale", "prossima"], righe: righe, cifre: Math.max(2, String(max).length) };
  };

  /* La cella guida, o null (quella del motore):
       {tipo:"serieManche", base, indice, di}  durante una manche: quella del
                                motore (`base`), con «Manche 3 di 6» accanto;
       {tipo:"serieTra", prossima, di}        fra le manche, col motore fermo
                                (la stessa condizione della vista della serie);
       {tipo:"serieFine", guidatore}          a serie finita: chi vince (una riga
                                della serie), o null a pari totale. */
  Serie.prototype.traguardo = function (trg) {
    if (!this.attiva()) return null;
    var d = this.d, f = this._fase(), chiuse = d.manche.length;
    if (f === "pronta" || f === "corre") return { tipo: "serieManche", base: trg || null, indice: chiuse + 1, di: d.m };
    if (this._fraManche()) return { tipo: "serieTra", prossima: chiuse + 1, di: d.m };
    if (f === "finita") {
      var ids = this._persone(), cl = this._classifica(ids, chiuse, true), primo = cl.ord[0];
      var soli = primo != null && this._tot(primo, chiuse) > 0 && cl.ord.filter(function (x) { return cl.pos[x] === 1; }).length === 1;
      return { tipo: "serieFine", guidatore: soli ? pseudo(primo, primo, this._tot(primo, chiuse)) : null };
    }
    return null;
  };

  /* Le righe sotto la classifica: [{k, p}], chiavi di traduzione. */
  Serie.prototype.note = function () {
    if (!this.attiva()) return [];
    var d = this.d, f = this._fase(), chiuse = d.manche.length, out = [], self = this;
    if (f === "pronta") {
      /* Il motore mostra solo le corsie che conosce: la riga intera delle
         corsie di questa manche, per controllare che ognuno sia al suo posto. */
      var k = chiuse + 1;
      var v = this._persone().map(function (id) { return { c: corsiaDi(id, k, d.n), id: id }; })
        .sort(function (a, b) { return a.c - b.c; })
        .map(function (x) { return self._corsia(x.c) + " " + self._nomePersona(x.id); }).join(" · ");
      out.push({ k: "note.serieCorsie", p: { i: k, v: v } });
    }
    if (f === "attesa") {
      /* dopo A7, finché non si rifà: «si rifà con le stesse corsie», e non
         «Aggiungi una manche» anche se il motore è ripartito (col programma a
         tempo un passaggio dopo l'annullo lo rimette in gara) */
      if (d.annullo) out.push({ k: "note.serieAnnullata", p: { i: chiuse + 1 } });
      if (chiuse >= 1) {
        if (!this._inGara()) out.push({ k: "note.serieTra", p: {} });
        else if (!d.annullo) out.push({ k: "note.serieNonVista", p: {} });
      }
      if (this._nonVista) out.push({ k: "note.serieFineNonVista", p: this._nonVista });
    }
    if (f === "finita" && this._persone().some(function (id) { return d.settori[id] == null; })) out.push({ k: "note.serieFinita", p: {} });
    if (this._fraManche() || f === "finita") {
      var incerte = [], ids = this._persone();
      d.manche.forEach(function (mm, i) { if (ids.some(function (id) { return cellaIncerta(mm, id); })) incerte.push(i + 1); });
      if (incerte.length) out.push({ k: "note.serieIncompleta", p: { i: incerte.join(", ") } });
    }
    return out;
  };

  /* Il CSV del tabellone è quello della serie (anche durante una manche: quello
     della gara avrebbe i nomi della rosa). */
  Serie.prototype.vistaAttiva = function () { return this.attiva() && !this.d.fuori; };

  /* A che punto è: {fase, chiuse, k (la manche che corre, o null), prossima, n,
     m, creata, abbassata}, o null senza serie. */
  Serie.prototype.info = function () {
    var d = this.d;
    if (!d) return null;
    var chiuse = d.manche.length, fin = this._finita();
    return { fase: this._fase(), chiuse: chiuse, k: d.corrente && !fin ? chiuse + 1 : null,
             prossima: fin ? null : chiuse + 1, n: d.n, m: d.m, creata: d.creata,
             abbassata: d.abbassata != null ? d.abbassata : null };
  };

  /* Il foglio della serie (per il riquadro e per il CSV): una riga per persona,
     in ordine di corsia di partenza, con la corsia e i giri di ogni manche (le
     manche future con la corsia soltanto: prima della prima manche è il PIANO).
     Della manche in corso solo la corsia: i giri che arrivano non cambiano il
     foglio, e il foglio non si riscrive sotto le dita. */
  Serie.prototype.foglio = function () {
    var d = this.d, self = this;
    if (!d) {
      var a = this.anteprima();
      return {
        piano: true, fase: null, n: a.n, m: a.m, chiuse: 0, k: null, creata: null, abbassata: a.abbassata,
        fuoriRosa: a.fuoriRosa, progGiri: false,
        manche: Array.from({ length: a.m }, function (_, i) { return { indice: i + 1, stato: "futura" }; }),
        persone: a.iscritti.map(function (id) {
          return { id: id, nome: self._nomePersona(id), pos: null, totale: 0, centesimi: null, settore: null, incerta: false,
                   celle: Array.from({ length: a.m }, function (_, i) {
                     return { k: i + 1, corsia: corsiaDi(id, i + 1, a.n), giri: null, amano: false, incerta: false, stato: "futura" };
                   }) };
        })
      };
    }
    var chiuse = d.manche.length, fin = this._finita(), ids = this._persone();
    var cl = this._classifica(ids, chiuse, fin);
    var rosa = (this._iscritti() || []).map(Number).filter(function (s) { return s > d.n; });
    var ultimaProg = d.corrente ? d.corrente.programma : (d.manche[chiuse - 1] || {}).programma;
    return {
      piano: false, fase: this._fase(), n: d.n, m: d.m, chiuse: chiuse, k: d.corrente && !fin ? chiuse + 1 : null,
      creata: d.creata, abbassata: d.abbassata != null ? d.abbassata : null,
      fuoriRosa: rosa.filter(function (s, i) { return rosa.indexOf(s) === i; }).sort(function (x, y) { return x - y; }),
      progGiri: aGiri(ultimaProg),
      manche: Array.from({ length: d.m }, function (_, i) {
        var mm = d.manche[i];
        if (mm) return { indice: i + 1, stato: "chiusa", programma: mm.programma, incompleta: mm.incompleta,
                         contaminata: mm.contaminata, aggiunta: mm.aggiunta, inizioVisto: mm.inizioVisto };
        return { indice: i + 1, stato: i === chiuse && d.corrente ? "corrente" : "futura" };
      }),
      persone: ids.map(function (id) {
        return {
          id: id, nome: self._nomePersona(id), pos: chiuse ? cl.pos[id] : null,
          totale: self._tot(id, chiuse), centesimi: fin ? cl.val[id] : null,
          settore: d.settori[id] != null ? d.settori[id] : null, incerta: self._incerta(id),
          celle: Array.from({ length: d.m }, function (_, i) {
            var mm = d.manche[i];
            return {
              k: i + 1, corsia: corsiaDi(id, i + 1, d.n),
              giri: mm ? mm.giri[id] || 0 : null,
              amano: !!(mm && mm.amano[id]), incerta: !!(mm && cellaIncerta(mm, id)),
              stato: mm ? "chiusa" : i === chiuse && d.corrente ? "corrente" : "futura"
            };
          })
        };
      })
    };
  };

  /* ---- le correzioni a mano (il foglio) ------------------------------------------ */

  /* Il settore (0..99) dove si è fermata un'auto: solo a serie finita. Vuoto
     (null, "") lo toglie. Torna false se il valore non va: chi lo scrive rimette
     quello di prima. */
  Serie.prototype.settore = function (id, v) {
    var d = this.d;
    if (!d || !this._finita() || intero(id, 1, d.n) == null) return false;
    if (v === null || v === undefined || (typeof v === "string" && !v.trim())) {
      if (d.settori[id] != null) { delete d.settori[id]; this._cambiato(); }
      return true;
    }
    if (typeof v === "string" && !/^\s*\d{1,2}\s*$/.test(v)) return false;
    var x = intero(typeof v === "string" ? v.trim() : v, 0, LIMITI.settoreMax);
    if (x == null) return false;
    if (d.settori[id] !== x) { d.settori[id] = x; this._cambiato(); }
    return true;
  };
  /* I giri di una persona in una manche chiusa, corretti a mano (✎): la cella
     non è più da controllare. */
  Serie.prototype.correggi = function (k, id, giri) {
    var d = this.d;
    if (!d || intero(k, 1, d.manche.length) == null || intero(id, 1, d.n) == null) return false;
    if (typeof giri === "string" && !/^\s*\d{1,4}\s*$/.test(giri)) return false;
    var x = intero(typeof giri === "string" ? giri.trim() : giri, 0, LIMITI.giriMax);
    if (x == null) return false;
    var mm = d.manche[k - 1];
    if (mm.giri[id] === x && mm.amano[id]) return true;
    mm.giri[id] = x; mm.amano[id] = true;
    this._cambiato();
    return true;
  };
  /* Toglie l'ultima manche chiusa (una gara di prova finita nella serie, una
     partenza rifatta dopo che qualcuno aveva girato): la manche in corso, se
     c'è, torna quella, con le sue corsie. */
  Serie.prototype.scarta = function () {
    var d = this.d;
    if (!d || !d.manche.length) return false;
    d.manche.pop();
    d.fuori = false;
    this._visti = null; this._nonVista = null;
    this._cambiato();
    return true;
  };
  /* Una manche che la serie non ha visto (pagina chiusa per tutta la gara): a
     zero giri e da controllare, finché non si correggono. La manche in corso, se
     c'è, avanza di una. */
  Serie.prototype.aggiungi = function () {
    var d = this.d;
    if (!d || d.manche.length + (d.corrente ? 1 : 0) >= d.m) return false;
    d.manche.push({ programma: null, giri: giriDi(null, d.n), incompleta: false, contaminata: false,
                    inizioVisto: false, aggiunta: true, amano: {} });
    this._visti = null; this._nonVista = null;
    this._cambiato();
    return true;
  };
  /* Cancella la serie: la prossima partenza della centralina ne crea una nuova,
     con la rosa di quel momento. */
  Serie.prototype.nuova = function () {
    this.d = null;
    this._avvisati = Object.create(null);
    this._visti = null; this._nonVista = null;
    this._cambiato();
    return true;
  };

  Serie.prototype.toJSON = function () { return this.d ? JSON.parse(JSON.stringify(this.d)) : null; };

  var SERIEDS = {
    Serie: Serie, LIMITI: LIMITI,
    rotazione: rotazione, corsiaDi: corsiaDi, chiDi: chiDi, norma: norma
  };
  global.SERIEDS = SERIEDS;
  if (typeof module !== "undefined" && module.exports) module.exports = SERIEDS;
})(typeof window !== "undefined" ? window : globalThis);

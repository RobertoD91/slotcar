/* tools/oxigen-finto.js — una pista oXigen finta per i test: auto, controller e
 * dongle che si comportano come quelli veri NEI TEMPI, non solo nei byte.
 *
 * I finti di prima erano copioni scritti a mano: il test spingeva «0 giri» dopo
 * il verde e «1 giro» quando gli pareva. Erano più educati del dongle vero in
 * cinque modi (riportavano ogni passaggio, subito; azzeravano al verde per
 * costruzione; tacevano da fermi; non toglievano mai un giro; consegnavano
 * anche quello che il controller vero butta), e così una regola sbagliata sul
 * primo passaggio dopo il verde non la poteva vedere nessun test. Qui i dati
 * nascono da un modello a tempo, che risponde ai frame che la pagina manda.
 *
 * Il comportamento, come lo vede chi sta dalla parte del PC (letto dal
 * comportamento dei dispositivi, ⚠️ NON misurato in pista: soglie e latenze
 * vanno confermate sull'hardware):
 *
 *   L'AUTO alza un segno «sono passata sul traguardo» e lo tiene alzato finché
 *   il controller non lo conferma.
 *
 *   IL CONTROLLER parla con l'auto ogni ~7 ms. Visto il segno, aspetta circa
 *   mezzo secondo (0,53 s; 0,51 s col modulo Power Amplifier), poi chiude il
 *   giro: tempo = il suo cronometro del giro, in conteggi da ~10,08 ms, che
 *   riparte da zero; giri + 1. Il cronometro del giro NON si ferma in pausa.
 *   Quando risponde al dongle, se l'ultimo giro chiuso è durato meno di 100
 *   conteggi (circa un secondo) lo toglie: giri e tempo tornano quelli di
 *   prima (il cronometro resta ripartito).
 *   In STOP azzera di continuo giri, tempo e cronometro, e non conferma il
 *   segno all'auto (un passaggio fatto in STOP resta «in sospeso» fino a GARA,
 *   dove vale come un giro da mezzo secondo, che viene tolto). GARA dopo uno
 *   STOP azzera ancora. In PAUSA frena e basta: continua a contare i passaggi,
 *   e GARA dopo non azzera niente. Una PAUSA che arriva dopo uno STOP resta
 *   uno STOP.
 *
 *   IL DONGLE interroga ogni controller circa ogni 300 ms e ne riceve giri e
 *   tempo, che manda al PC (13 byte per auto, a ogni interrogazione, anche da
 *   fermi). Lo stato di gara arriva al controller poco dopo il frame del PC:
 *   quanto dopo non si sa (qui `ascolto`, di serie 60 ms; con "giro" solo alla
 *   sua interrogazione, cioè fino a 300 ms dopo: il caso peggiore). Tiene un totale per auto: se il
 *   numero del controller cala, il totale resta fermo, e riparte a salire dal
 *   primo giro nuovo (col tempo a zero). GARA dopo uno STOP azzera i totali di
 *   tutte le auto. Ha un orologio di gara in centesimi, fermo in STOP e in
 *   PAUSA.
 *   Variante «4.15»: in PAUSA tiene FERMO il numero dei giri (il tempo del giro
 *   invece cambia subito) e lo consegna al primo dato dopo la ripresa; non lo
 *   fa solo se la pausa cade nei primi 2 s dopo il tempo di gara che l'orologio
 *   segnava all'ultimo Stop. Variante «4.14»: non trattiene niente.
 *
 * Uso (in node e nella pagina: nessuna dipendenza):
 *   const p = OXFINTO.pista({ variante: "4.15", pa: false, fase: 120 });
 *   p.auto(2, { giri: 7 });              // un controller acceso, coi giri che aveva
 *   p.frame(bytes, t);                   // un frame dal PC all'istante t (ms)
 *   p.passaggio(2, t);                   // l'auto 2 passa sul traguardo a t
 *   const dati = p.fino(t);              // fa passare il tempo: [{t, bytes}] per il PC
 */
(function (global) {
  "use strict";

  var PACCHETTO_MS = 7;          // controller ↔ auto
  var GIRO_MS = 300;             // ogni quanto il dongle interroga lo stesso controller
  var CONTEGGIO_MS = 10.08;      // un conteggio del cronometro del giro
  var ATTESA_MS = 528, ATTESA_PA_MS = 509;   // dal segno dell'auto alla chiusura del giro
  var MINIMO = 100;              // conteggi: sotto, il giro appena chiuso viene tolto
  var TRATTIENE_CS = 200;        // variante 4.15: i 2 s in cui in pausa non trattiene

  function Controller(pa) {
    this.pa = !!pa;
    this.crono = 0; this._resto = 0;
    this.giri = 0; this.tempo = 0; this.giriPrima = 0; this.tempoPrima = 0;
    this.primo = true; this.visto = false; this.attesa = 0; this.daChiudere = false; this.caricato = false;
    this.sentito = { stop: false, pausa: false };
    this.stop = false;
    this.ackPrima = null;
    this.segno = false; this.segnoAck = false;      // l'auto
  }
  Controller.prototype.azzera = function () {
    this.crono = 0; this.giri = 0; this.tempo = 0; this.giriPrima = 0; this.tempoPrima = 0;
    this.visto = false; this.primo = true;
  };
  Controller.prototype.passa = function (ms) {
    this._resto += ms;
    while (this._resto >= CONTEGGIO_MS) { this._resto -= CONTEGGIO_MS; if (this.crono < 0xFFFF) this.crono++; }
    if (this.attesa > 0) this.attesa = Math.max(0, this.attesa - ms);
  };
  /* lo stato di gara, sentito dal dongle nella propria interrogazione */
  Controller.prototype.sente = function (st) {
    if (st === "stop") this.sentito.stop = true;
    else if (st === "pausa") this.sentito.pausa = true;
    else if (st === "gara" || st === "pace") {
      if (this.sentito.stop && !this.pa) this.azzera();
      this.sentito.stop = false; this.sentito.pausa = false;
    } else if (st === "libera") { this.sentito.stop = false; this.sentito.pausa = false; }
  };
  /* un pacchetto all'auto, e la sua risposta (che porta il segno com'era al
     pacchetto prima) */
  Controller.prototype.pacchetto = function () {
    this.stop = this.sentito.stop;
    if (this.stop) this.azzera();
    var conferma = this.visto;
    if (conferma) this.caricato = false;
    var ack = this.segnoAck;
    if (conferma) this.segno = false;
    this.segnoAck = this.segno;
    if (this.ackPrima === ack) {
      if (!ack) {
        if (this.visto) this.visto = false;
        if (this.attesa === 0 && this.daChiudere) { this.daChiudere = false; this.chiude(); }
      } else if (!this.visto) {
        this.attesa = this.pa ? ATTESA_PA_MS : ATTESA_MS; this.daChiudere = true; this.visto = true;
      }
    }
    this.ackPrima = ack;
  };
  Controller.prototype.chiude = function () {
    if (this.caricato) return;
    this.caricato = true;
    this.primo = false;
    this.tempoPrima = this.tempo; this.giriPrima = this.giri;
    this.tempo = this.crono & 0xFFFF;
    this.crono = 0;
    this.giri++;
  };
  /* la risposta al dongle */
  Controller.prototype.risponde = function () {
    if (this.tempo < MINIMO) { this.tempo = this.tempoPrima; this.giri = this.giriPrima; }
    return { giri: this.giri, tempo: this.tempo };
  };

  function Pista(o) {
    o = o || {};
    this.v415 = String(o.variante || "4.15") === "4.15";
    this.pa = !!o.pa;
    this.fase = o.fase == null ? 150 : o.fase;      // quando cade l'interrogazione, dentro i 300 ms
    this.ascolto = o.ascolto == null ? 60 : o.ascolto;   // ms dal frame a quando i controller lo sentono, o "giro"
    this.sentono = [];                              // {t, st}: gli stati in viaggio verso i controller
    this.perse = o.perse || null;                   // funzione (id, t) → true: l'interrogazione va persa
    this.t = o.t0 || 0;
    this.stato = "libera";                          // lo stato che il dongle trasmette
    this.tiene = "gara";                            // l'ultimo stato che conta per il blocco dei giri
    this.inGara = false;                            // c'è stato un GARA dall'ultimo STOP
    this.orologio = 0; this.orologioVa = false; this._cs = 0;   // centesimi
    this.fermoA = 0;                                // l'orologio all'ultimo ingresso in STOP
    this.ctrl = Object.create(null);                // id → {c: Controller, tot: {...}, passaggi: []}
    this.frames = [];                               // {t, st} da applicare
  }
  Pista.prototype.auto = function (id, o) {
    o = o || {};
    var c = new Controller(this.pa);
    /* i giri che aveva già (una gara libera di prima): con un tempo vero, che
       la regola del giro troppo corto non tocca */
    if (o.giri > 0) { c.giri = c.giriPrima = o.giri; c.tempo = c.tempoPrima = o.tempo || 400; c.primo = false; }
    /* acceso adesso: lo stato di gara lo sente subito */
    c.sente(this.stato);
    /* la fase dell'interrogazione: i controller hanno ognuno il suo momento */
    this.ctrl[id] = { c: c, tot: { totale: c.giri, base: 0, prima: c.giri, calato: false, zero: false, tempo: c.tempo },
                      passaggi: [], fase: (this.fase + (id - 1) * 10) % GIRO_MS, ultimoPk: this.t };
    return this;
  };
  Pista.prototype.passaggio = function (id, t) { this.ctrl[id].passaggi.push(t); this.ctrl[id].passaggi.sort(function (a, b) { return a - b; }); return this; };

  /* Un frame dal PC: conta il byte 0 (lo stato di gara). Il messaggio coi
     quattro 0x06 dell'avvio e quelli più corti non sono frame di gara. */
  Pista.prototype.frame = function (bytes, t) {
    if (!bytes || bytes.length < 8 || bytes[0] === 0x06) return this;
    var s = bytes[0] & 0x1f;
    var st = s === 0x01 ? "stop" : s === 0x03 || s === 0x02 ? "gara" : s === 0x04 ? "pausa" : s === 0x05 || s === 0x15 ? "pace" : s === 0x0f ? "libera" : null;
    if (st) this.frames.push({ t: t == null ? this.t : t, st: st });
    return this;
  };
  Pista.prototype._applica = function (st) {
    var id;
    if (st === "stop") {
      this.orologioVa = false; this.stato = "stop";
      if (this.tiene !== "stop") { this.fermoA = this.orologio; this.tiene = "stop"; }
      this.inGara = false;
    } else if (st === "gara") {
      this.orologioVa = true; this.stato = "gara"; this.tiene = "gara";
      if (!this.inGara) {
        for (id in this.ctrl) this.ctrl[id].tot = { totale: 0, base: 0, prima: 0, calato: false, zero: false, tempo: 0 };
        this.orologio = 0; this.inGara = true;
        this.orologioVa = false;                  // riparte al frame di GARA dopo (la pagina lo ripete ogni secondo)
      }
    } else if (st === "pausa") { this.orologioVa = false; this.stato = "pausa"; this.tiene = "pausa"; }
    else if (st === "pace") { this.orologioVa = true; this.stato = "pace"; this.tiene = "pace"; }
    else if (st === "libera") { this.stato = "libera"; }
  };
  /* il totale del dongle per un'auto, dalla risposta del controller */
  Pista.prototype._totale = function (x, r) {
    var tot = x.tot, giri = r.giri;
    tot.tempo = r.tempo;
    if (this.v415 && (this.tiene === "stop" || this.tiene === "pausa") && giri !== tot.prima &&
        ((this.orologio - this.fermoA) >>> 0) > TRATTIENE_CS) giri = tot.prima;
    if (giri < tot.prima) tot.calato = true;
    if (giri !== 0 && tot.calato) {
      tot.calato = false;
      if (giri === 1) { tot.tempo = 0; tot.base += tot.prima; tot.zero = true; }
    }
    if (giri < 2 && tot.zero) tot.tempo = 0; else tot.zero = false;
    if (!tot.calato) { tot.totale = tot.base + giri; tot.prima = giri; }
    return { giri: tot.totale, tempo: tot.tempo };
  };
  function byteDi(id, giri, tempo, fermo) {
    return [0x80, id, (tempo >> 8) & 255, tempo & 255, 0, giri & 255, (giri >> 8) & 255, fermo ? 0x80 : 0x80 | 40, 0x12, 0, 0, 0, 0];
  }
  /* Fa passare il tempo fino a `fine` (ms). Torna i dati per il PC, in ordine:
     [{t, id, giri, tempo, bytes}]. */
  Pista.prototype.fino = function (fine) {
    var out = [], id, x;
    while (this.t < fine) {
      var t = this.t;
      while (this.frames.length && this.frames[0].t <= t) {
        var fr = this.frames.shift();
        this._applica(fr.st);
        if (this.ascolto !== "giro") this.sentono.push({ t: t + this.ascolto, st: fr.st });
      }
      while (this.sentono.length && this.sentono[0].t <= t) {
        var se = this.sentono.shift();
        for (id in this.ctrl) this.ctrl[id].c.sente(se.st);
      }
      if (this.orologioVa) { this._cs += 1; if (this._cs >= 10) { this._cs -= 10; this.orologio++; } }
      for (id in this.ctrl) {
        x = this.ctrl[id];
        while (x.passaggi.length && x.passaggi[0] <= t) { x.passaggi.shift(); x.c.segno = true; }
        x.c.passa(1);
        if (t - x.ultimoPk >= PACCHETTO_MS) { x.ultimoPk = t; x.c.pacchetto(); }
        if (((t % GIRO_MS) + GIRO_MS) % GIRO_MS === x.fase) {
          if (this.perse && this.perse(Number(id), t)) continue;
          if (this.ascolto === "giro") x.c.sente(this.stato);
          var r = this._totale(x, x.c.risponde());
          out.push({ t: t, id: Number(id), giri: r.giri, tempo: r.tempo,
                     bytes: byteDi(Number(id), r.giri, r.tempo, this.stato === "stop" || this.stato === "pausa") });
        }
      }
      this.t = t + 1;
    }
    return out;
  };

  /* Un orologio finto per i test da riga di comando: Date.now, setTimeout e
     setInterval (la pompa dei frame del modulo del dongle gira su un
     intervallo) vanno avanti solo con `avanza(ms)`, un millisecondo alla volta,
     e a ogni millisecondo chiamano `o.ogniMs(ora)` (lì il test fa passare il
     tempo sulla pista finta e consegna i dati). `ripristina()` rimette quelli
     veri. */
  function orologio(t0, o) {
    o = o || {};
    var ora = t0 || 1e9, n = 0, coda = [];
    var veri = { st: global.setTimeout, ct: global.clearTimeout, si: global.setInterval, ci: global.clearInterval, now: Date.now };
    global.setTimeout = function (f, ms) { var h = ++n; coda.push({ at: ora + Math.max(0, ms || 0), f: f, h: h }); return h; };
    global.setInterval = function (f, ms) { var h = ++n; coda.push({ at: ora + Math.max(1, ms || 1), f: f, h: h, ogni: Math.max(1, ms || 1) }); return h; };
    global.clearTimeout = global.clearInterval = function (h) { coda = coda.filter(function (x) { return x.h !== h; }); };
    Date.now = function () { return ora; };
    var K = {
      ogniMs: o.ogniMs || null,
      avanza: function (ms) {
        for (var fine = ora + ms; ora < fine;) {
          ora++;
          for (;;) {
            var x = null;
            for (var i = 0; i < coda.length; i++) if (coda[i].at <= ora && (!x || coda[i].at < x.at || (coda[i].at === x.at && coda[i].h < x.h))) x = coda[i];
            if (!x) break;
            if (x.ogni) x.at += x.ogni; else coda.splice(coda.indexOf(x), 1);
            x.f();
          }
          if (K.ogniMs) K.ogniMs(ora);
        }
      },
      ripristina: function () {
        global.setTimeout = veri.st; global.clearTimeout = veri.ct; global.setInterval = veri.si; global.clearInterval = veri.ci; Date.now = veri.now;
      }
    };
    Object.defineProperty(K, "ora", { get: function () { return ora; } });
    return K;
  }

  var OXFINTO = {
    pista: function (o) { return new Pista(o); },
    orologio: orologio,
    VERSIONE: { "4.14": [0x04, 0x0e, 0, 0, 0], "4.15": [0x04, 0x0f, 0, 0, 0] },
    GIRO_MS: GIRO_MS, MINIMO: MINIMO
  };
  global.OXFINTO = OXFINTO;
  if (typeof module !== "undefined" && module.exports) module.exports = OXFINTO;
})(typeof window !== "undefined" ? window : globalThis);

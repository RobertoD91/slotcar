/* sistemi/oxigen.js — oXigen col dongle USB Slot.it.
 *
 * ⭐ Il protocollo del dongle NON sta qui: è `../oxigen/dongle.js`, lo stesso che
 * usa il contagiri `chron02/` (come il decoder del DS200 è quello del suo
 * contagiri). Qui c'è solo la traduzione fra le due parti:
 *   comandi del cronometro  →  stati di gara del dongle
 *   dati delle auto         →  eventi normalizzati per il motore
 *
 * Cosa dà questo sistema, e cosa no:
 *   ✔ comandi — l'UNICO che li accetta davvero: la gara la comanda l'app.
 *   ✔ tempo sul giro e numero di giri — li calcola il controller e il dongle li
 *     copia; qui si trasformano i conteggi in millisecondi col fattore (uno solo,
 *     in comune con chron02).
 *   ✔ box e batteria del controller — dal byte di stato e dal byte dei pulsanti.
 *   ✘ posizione — la calcola il motore dai giri.
 *   ✘ benzina — oXigen non la gestisce.
 *
 * ⭐ Come si mappano i comandi sugli stati del dongle:
 *   Via!      STOP subito (auto ferme), poi il semaforo (sistemi/semaforo.js: di
 *             serie «F1», 5 luci e un'attesa a sorpresa; oppure 2/3/5 s), e GARA
 *             allo spegnimento delle luci. Il motore lo sa dagli eventi: 'newrace'
 *             alla prima luce, 'running' allo spegnimento. È il motivo di
 *             `caps.startSequence`: se il motore partisse al click, cronometro e
 *             voce anticiperebbero il via. Passare per lo Stop serve anche al
 *             dongle: «Avvia» dopo uno Stop azzera i suoi giri e tempi, quindi
 *             ogni gara riparte da zero.
 *             Durante le luci la partenza si ANNULLA con Stop (il dongle resta in
 *             STOP, anche con «A fine gara: Gara libera»: le auto erano ferme e
 *             tali restano), con la pagina che va in secondo piano (lo chiede
 *             app.js con uno 'stop'), col dongle perso, con Disconnetti e con un
 *             dongle che al via non accetta GARA: in tutti questi casi la gara
 *             risulta interrotta. Con Azzera invece si torna in gara libera, in
 *             silenzio, come sempre.
 *   Pausa     PAUSA (auto ferme: il controller frena come in STOP, ma non azzera
 *             i giri). Vale solo se arriva: col dongle non agganciato il comando
 *             non parte, e il motore non va «In pausa» (`pronto`, e `comando` in
 *             app.js).
 *   Riprendi  si torna allo stato di prima della pausa: GARA, oppure gara libera
 *             se si stava girando in pratica senza aver dato il via (andare in
 *             GARA da lì farebbe azzerare il dongle a metà pratica).
 *   Stop e    STOP (auto ferme), oppure gara libera se nelle avanzate si sceglie
 *   traguardo così. Stop è la scelta predefinita perché è quella sicura: a gara
 *             finita nessuna auto riparte da sola.
 *   Azzera    gara libera: è lo stato «in attesa», lo stesso di quando il dongle
 *             si accende.
 *   Disconnetti durante una gara: prima uno STOP (il dongle non ha timeout), e la
 *             gara risulta interrotta. Col dongle PERSO (staccato, caduto) lo STOP
 *             non parte: l'interruzione lo dice (`perso`), perché senza dongle le
 *             auto possono essersi mosse (la gara a manche segna i totali come
 *             stima).
 *   halt      lo scadere di una manche (la gara a manche): STOP SEMPRE, anche con
 *             «A fine gara: Gara libera» (quello vale solo a fine gara), perché fra
 *             una manche e l'altra le auto devono restare dove sono. Da lì la gara
 *             non è più «in corso» per il sistema: Disconnetti fra le manche non
 *             interrompe niente, e Pausa e Riprendi non partono (Riprendi
 *             rimetterebbe le auto in GARA fra due manche). Il «Via!» della manche
 *             dopo è quello di sempre (STOP, luci, GARA): il dongle azzera i suoi
 *             giri, e si riconta da 1.
 *
 * I giri che non contano (arrivati in Stop o in Pausa, o fatti in pausa e
 * consegnati alla ripresa) li scarta il modulo, con le stesse regole di chron02;
 * quelli arrivati durante il semaforo li scarta questo file. Al motore arriva il
 * numero di giri del controller, contato da quando il motore ha cominciato a
 * guardare (il via, oppure «Azzera»): quindi comanda quello, e un giro perso per
 * strada si ritrova al giro dopo.
 *
 * Posti: 20. Sono gli ID che un controller SCP-3 può avere (da 1 a 20). Il
 * dongle ne gestisce 24, e chron02 li mostra tutti perché serve a guardare i
 * dati; qui si fa una gara con i controller che esistono, e un dato da un ID
 * oltre il 20 si scrive nel registro e basta.
 */
(function (global) {
  "use strict";

  var SISTEMI = global.SISTEMI;
  if (!SISTEMI) throw new Error("oxigen.js: serve registry.js caricato prima");
  var OX = global.OXIGEN;
  if (!OX) throw new Error("oxigen.js: serve ../oxigen/dongle.js caricato prima");

  var POSTI = 20;
  var SEM = SISTEMI.semaforo;
  if (!SEM) throw new Error("oxigen.js: serve sistemi/semaforo.js caricato prima");

  function tr(k, p) { return global.I18N ? global.I18N.t(k, p) : k; }

  function OxigenSistema(def, opts) {
    SISTEMI.Sistema.call(this, def, opts);
    this._opzioni(opts);
    this.sess = null;
    this._sem = null;           // il semaforo (SEM.parti): acceso fino al via o all'annullo
    this.inGara = false;        // dal verde alla fine: la gara l'abbiamo fatta partire noi
    this._alt = false;          // dopo un `halt` (fra due manche), fino al «Via!» dopo
    this._rif = null;           // dopo il verde: le auto di cui è arrivato il primo dato
    this._ripresa = "run";      // dove si torna dopo la pausa
    this._base = Object.create(null);    // id -> giri del modulo quando il motore ha cominciato a guardare
    this._contati = Object.create(null); // id -> ultimi giri del modulo
    this._tele = Object.create(null);    // id -> ultima telemetria mandata
    this._fuori = Object.create(null);   // id oltre i posti, già segnalati
  }
  OxigenSistema.prototype = Object.create(SISTEMI.Sistema.prototype);
  OxigenSistema.prototype.constructor = OxigenSistema;

  /* Le opzioni, alla nascita e quando cambiano a dongle collegato (`aggiorna`,
     il contratto in registry.js). Valgono tutte subito, ognuna nel momento in
     cui serve: il semaforo al prossimo «Via!» (le luci accese restano quelle
     della partenza in corso: il loro piano è già fatto), «A fine gara» al
     prossimo Stop o traguardo, anche della gara in corso; il fattore lo legge
     il modulo a ogni giro. Fino alla 0.9.0 si leggevano solo nascendo, cioè a
     «Connetti», e una scelta fatta dopo valeva dal collegamento dopo: l'utente
     l'ha visto col semaforo («è attiva non subito, ma alla seconda gara»).
     Un 2, 3 o 5 salvato con le versioni di prima resta valido: l'opzione si
     chiama ancora `semaforo`. Senza una scelta salvata, la partenza «F1». */
  OxigenSistema.prototype._opzioni = function (opts) {
    var v = (opts && opts.values) || {};
    this.tipoSem = SEM.scelta(v.semaforo, false);
    this.fine = v.fine === "free" ? "free" : "stop";
  };
  OxigenSistema.prototype.aggiorna = function (opts) { this._opzioni(opts); };

  OxigenSistema.prototype.connect = async function () {
    var self = this, S = SISTEMI.STATUS;
    if (!global.Seriale || !global.Seriale.via) throw new Error("Web Serial / WebUSB non disponibili");
    this.setStatus(S.CONNECTING);
    /* Nessun filtro sul selettore, come in chron02: un filtro IMPONE il
       dispositivo, e con un VID/PID diverso la finestra esce vuota. Dopo, il
       modulo dice se la porta scelta ha l'aria del dongle. */
    var port = await global.Seriale.richiedi();
    var sess = new OX.Sessione({ t: tr });
    this.sess = sess;
    sess.on("log", function (s) { self.raw(s); });
    sess.on("aperta", function (a) {
      if (global.Seriale.via === "usb") self.raw(tr("logViaUsb"));
      var id = a.id || tr("portNoId");
      self.raw(tr(a.atteso ? "portOk" : "portOther", { id: id }));
    });
    sess.on("fase", function (f) { self._fase(f); });
    sess.on("auto", function (e) { self._auto(e); });
    sess.on("chiusa", function (c) { self._chiusa(c); });
    await sess.apri(port);
    /* Si aspetta l'esito dell'avvio (al massimo un secondo): così «Via!» premuto
       senza essere collegati parte davvero, invece di trovare il dongle ancora
       muto. Anche «nessuna risposta» e «non attivato» sono un esito: la porta
       resta aperta, e lo stato accanto a «Connetti» dice cosa fare. */
    await sess.esito;
  };

  OxigenSistema.prototype._fase = function (f) {
    var S = SISTEMI.STATUS, s = this.sess;
    if (!s) return;
    if (f === "version") this.setStatus(S.CONNECTING, null, { detailKey: "hsWait" });
    else if (f === "synced") {
      var vecchio = OX.vecchio(s.verMain, s.verSub);
      this.setStatus(S.ON, "v" + s.ver, {
        detailKey: "hsSynced", detailParams: { v: s.ver },
        noteKey: vecchio ? "sys.oxigen.old" : null, noteParams: { v: s.ver }
      });
    } else if (f === "nover") this.setStatus(S.WARN, null, { detailKey: "hsNoVer", noteKey: "noVerBanner" });
    else if (f === "notact") this.setStatus(S.WARN, null, { detailKey: "hsNotAct", noteKey: "notActBanner" });
  };

  /* Un dato di un'auto (vedi `Sessione._auto` nel modulo). */
  OxigenSistema.prototype._auto = function (e) {
    var d = e.d, id = d.id;
    if (id > POSTI) {
      if (!this._fuori[id]) { this._fuori[id] = 1; this.raw(tr("sys.oxigen.outside", { id: id, n: POSTI })); }
      return;
    }
    var nuovo = !(id in this._base);
    /* Il primo dato di un controller, o il primo dopo che il dongle ha azzerato,
       fa da punto di partenza: non è un giro. */
    if (nuovo || e.nuovoRif) this._base[id] = e.contati;
    /* Il primo dato dopo il verde che ha già dei giri: diventa il punto di
       partenza, quindi un passaggio fatto subito dopo il via (un'auto ferma a
       un soffio dalla linea, come fra due manche) non conta, e senza questa
       riga non lo diceva nessuno. Può essere anche un dato di prima che il
       controller avesse ricevuto GARA (il numero di giri vecchio): la riga dice
       quanti giri aveva, e la prova in pista dirà quale dei due casi succede. */
    if (e.nuovoRif && this._rif && !this._rif[id]) {
      this._rif[id] = true;
      if (e.contati > 0) this.raw(tr("sys.oxigen.rifDopoVia", { id: id, n: e.contati }));
    }
    this._contati[id] = e.contati;
    if (nuovo) this.send({ type: "presence", slot: id, present: true });

    var pit = !!d.pit, batt = !!d.batt, tl = this._tele[id];
    if (!tl || tl.pit !== pit || tl.batt !== batt) {
      this._tele[id] = { pit: pit, batt: batt };
      this.send({ type: "telemetry", slot: id, pit: pit, battery: batt });
    }

    if (!e.giro) return;
    if (e.giro.why) { this.raw(tr("sys.oxigen.lapDrop", { id: id, why: tr("lapDisc" + e.giro.why) })); return; }
    if (this._semAcceso()) { this.raw(tr("sys.oxigen.lapDrop", { id: id, why: tr("sys.oxigen.lapLights") })); return; }
    /* ⚠️ NON si arrotonda, come col DS200: a video si mostrano i centesimi
       (`caps.timeDecimals`), ma il confronto fra due giri si fa su tutte le
       cifre. Con 0 conteggi il controller non ha un tempo da dare. */
    var ms = d.cnt > 0 ? d.cnt * 1000 / OX.fattore.leggi() : null;
    var giri = e.contati - this._base[id];
    this.raw(tr("sys.oxigen.lap", { id: id, n: giri, cnt: d.cnt, s: ms == null ? "—" : (ms / 1000).toFixed(2) }));
    if (giri > 0) this.send({ type: "lap", slot: id, laps: giri, lapMs: ms });
  };

  OxigenSistema.prototype._chiusa = function (c) {
    var eraSem = this._annullaSem();
    if (!c.persa) return;
    /* Il dongle è sparito a porta aperta: niente più dati, la gara non si può
       più cronometrare. ⚠️ Anche durante le luci: prima l'interruzione partiva
       solo con `inGara`, che durante il rosso è falso, e il cronometro restava
       su «Pronti…» con «Via!» spento finché non si premeva Azzera. */
    if (eraSem) this.raw(tr("sys.oxigen.lightsLost"));
    if (this.inGara || eraSem) this.send({ type: "state", state: "aborted", perso: true });
    this.inGara = false;
    this.sess = null;
    this.setStatus(SISTEMI.STATUS.ERROR, tr("sys.oxigen.lost"));
  };

  OxigenSistema.prototype.disconnect = async function () {
    var interrotta = this._annullaSem() || this.inGara;
    var s = this.sess;
    this.sess = null;
    if (s) { try { await s.chiudi(); } catch (e) {} }
    if (interrotta) this.send({ type: "state", state: "aborted" });
    this.inGara = false;
    this.setStatus(SISTEMI.STATUS.OFF);
  };

  OxigenSistema.prototype._semAcceso = function () { return !!(this._sem && this._sem.attivo()); };
  /* Spegne il semaforo, se è acceso, senza mandare niente: l'esito lo manda chi
     chiama, che sa perché. Torna true se era acceso. */
  OxigenSistema.prototype._annullaSem = function () { return !!(this._sem && this._sem.annulla()); };

  /* Il semaforo: le auto sono già ferme (STOP). Allo spegnimento GARA, e il
     motore parte; se il dongle non la accetta (non è più agganciato), la
     partenza è annullata e si dice perché — prima si usciva senza dire niente, e
     il cronometro restava su «Pronti…». */
  OxigenSistema.prototype._semaforo = function () {
    var self = this;
    this._sem = SEM.parti(this, this.tipoSem, {
      rnd: Math.random,
      alVerde: function () {
        if (!self.sess || !self.sess.stato("run")) { self.raw(tr("sys.oxigen.goFailed")); return false; }
        self.inGara = true;
        self._rif = Object.create(null);
        return true;
      }
    });
  };

  /* I comandi arrivano alle auto solo col dongle agganciato. Il cronometro lo
     chiede prima di Pausa e Riprendi: se non è così, il motore non cambia stato
     (vedi `comando` in app.js). */
  OxigenSistema.prototype.pronto = function () { return !!this.sess && this.sess.fase === "synced"; };
  /* Lo stato appena cambiato, al dongle adesso (vedi Sessione.subito): la
     pompa dei frame gira su un timer, e a pagina nascosta il browser lo
     rallenta. */
  OxigenSistema.prototype.subito = function () { return !!this.sess && this.sess.subito(); };

  OxigenSistema.prototype.command = function (cmd) {
    var s = this.sess;
    /* Stop durante le luci annulla la partenza: le auto sono in STOP dal tocco
       su «Via!» e lì restano, qualunque cosa dica «A fine gara» (una partenza
       annullata non è una fine gara: nessuno ha corso). Si annulla anche se il
       dongle non fosse più agganciato, perché le luci non restino accese. */
    if (cmd === "stop" && this._annullaSem()) {
      if (s && s.fase === "synced") s.stato("stop");
      this.raw(tr("sys.oxigen.lightsStop"));
      this.send({ type: "state", state: "aborted" });
      return true;
    }
    /* Azzera durante le luci: si spengono in silenzio, e sotto si va in gara
       libera come sempre. */
    if (cmd === "reset") this._annullaSem();
    /* Lo scadere di una manche: auto ferme dove sono (vedi in cima). Al motore
       non si dice niente: lo scadere l'ha visto lui. La gara per il sistema non
       è più in corso anche se lo STOP non parte (il dongle non agganciato: lo
       dice il false, e l'interfaccia segna i totali come stima). */
    if (cmd === "halt") {
      this.inGara = false;
      this._alt = true;
      return !!s && s.fase === "synced" && s.stato("stop");
    }
    if (!s || s.fase !== "synced") return false;
    switch (cmd) {
      case "start":
        if (this._semAcceso()) return false;
        this.inGara = false;
        this._alt = false;
        s.stato("stop");
        /* 'newrace' azzera la classifica e mette il motore in «Pronti…». Da qui
           il motore conta da zero; il dongle lo farà al verde. */
        this._base = Object.create(null);
        this.send({ type: "state", state: "newrace" });
        this._semaforo();
        return true;
      case "pause":
        /* Fra due manche (dopo un `halt`) non c'è niente da mettere in pausa, e
           Riprendi rimetterebbe le auto in GARA: tutte e due no. */
        if (this._alt || s.st === OX.ST.PAUSE) return false;
        this._ripresa = s.st === OX.ST.FREE ? "free" : "run";
        return s.stato("pause");
      case "resume":
        if (this._alt) return false;
        return s.stato(this._ripresa);
      case "stop":
        this.inGara = false;
        this._alt = false;
        return s.stato(this.fine);
      case "reset":
        this.inGara = false;
        this._alt = false;
        /* Il motore riparte da zero, il dongle no (in gara libera non azzera):
           da qui i giri si contano dal valore di adesso. */
        for (var id in this._contati) this._base[id] = this._contati[id];
        return s.stato("free");
      default:
        return false;
    }
  };

  var def = {
    id: "oxigen",
    labelKey: "sys.oxigen",
    descKey: "sys.oxigen.desc",
    bus: "dongle",
    /* Provato su hardware vero, e funziona: dal sito su computer col dongle, e su
       iPad con la pagina servita da un dispositivo collegato. Era «beta» fino al
       01/01/2027. La gara a manche in pista resta da provare. */
    fiducia: "ok",
    /* Le stesse condizioni che chron02 scrive accanto a «Connetti»: i testi sono
       quelli, in ../oxigen/testi.js, non una copia. */
    help: { titleKey: "howTitle", items: ["how1", "how2", "how3", "how4"], noteKey: "magNote" },
    ctrlKey: "sys.oxigen.ctrl",
    optionsHintKey: "sys.oxigen.factorHint",
    options: [
      /* Stesso id di prima (`semaforo`): un 2, 3 o 5 salvato resta valido. */
      { id: "semaforo", labelKey: "sem.label", type: "select", dflt: SEM.DFLT,
        values: SEM.valori(false) },
      { id: "fine", labelKey: "sys.oxigen.end", type: "select", dflt: "stop", advanced: true,
        values: [{ v: "stop", labelKey: "sys.oxigen.endStop" }, { v: "free", labelKey: "sys.oxigen.endFree" }] },
      /* Il fattore non sta nelle opzioni del cronometro: è dell'hardware, e lo
         tiene il modulo, in comune con chron02 (`leggi`/`salva`). */
      { id: "lapK", labelKey: "lblFactor", type: "number", decimali: true, step: 0.01,
        min: OX.fattore.MIN, max: OX.fattore.MAX, dflt: OX.fattore.DEF, advanced: true,
        leggi: OX.fattore.leggi, salva: OX.fattore.salva }
    ],
    caps: {
      slotLabel: "car",
      slots: POSTI,
      lapTime: true,
      timeDecimals: 2,
      position: false,
      fuel: false,
      pit: true,
      battery: true,
      raceState: true,
      control: true,
      startSequence: true,
      needsUserGesture: true
    },
    create: function (opts) { return new OxigenSistema(def, opts); }
  };

  SISTEMI.register(def);
  global.SIS_OXIGEN = { def: def, Sistema: OxigenSistema, POSTI: POSTI };
})(typeof window !== "undefined" ? window : globalThis);

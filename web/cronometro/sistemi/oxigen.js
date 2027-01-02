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
 *   halt      lo scadere di una manche (la gara a manche): le auto si fermano
 *             SEMPRE, anche con «A fine gara: Gara libera» (quello vale solo a fine
 *             gara), perché fra una manche e l'altra devono restare dove sono. Da
 *             lì la gara non è più «in corso» per il sistema: Disconnetti fra le
 *             manche non interrompe niente, e Pausa e Riprendi non partono
 *             (Riprendi rimetterebbe le auto in GARA fra due manche).
 *             ⭐ COME si fermano lo dice l'opzione «Fra le manche»:
 *             «Pausa» (di serie) — PAUSA allo scadere, per tutto
 *               l'intervallo e durante le luci della manche dopo; GARA al verde;
 *               STOP solo per chiudere la gara. In PAUSA il controller frena e
 *               basta: continua a contare i passaggi, e al verde né lui né il
 *               dongle azzerano. Così il primo passaggio dopo il verde conta
 *               sempre, anche 50 ms dopo, e il passaggio degli ultimi decimi
 *               prima dello scadere non si perde. I giri del dongle fra le manche
 *               diventano cumulativi: al motore, che a ogni partenza si aspetta
 *               un sistema che riconta da 1, si mandano i giri contati dal verde
 *               (`_base` al verde = i giri validi di quel momento). Un passaggio
 *               in frenata arrivato dopo il secondo di tolleranza conta col
 *               primo giro della manche dopo (FRENATA_MS, più sotto).
 *             «Stop (come prima)» — STOP allo scadere e il «Via!» di sempre (STOP,
 *               luci, GARA: il dongle azzera e si riconta da 1). È il
 *               comportamento fino alla 0.10.2, tenuto come ripiego finché la
 *               strada nuova non è provata in pista. Ha due finestre, tutte e
 *               due nel controller, che dal PC non si vedono: dopo un GARA che
 *               segue uno STOP il primo passaggio entro circa mezzo secondo dal
 *               verde non viene contato, e allo STOP si perde il passaggio degli
 *               ultimi 0,5-0,8 s. Con le auto che ripartono da dove sono, ogni
 *               giro perso così è un giro intero.
 *             Il primo «Via!» di una gara (e il via di GP e pratica) resta quello
 *             di sempre in tutti e due i casi: STOP, luci, GARA. Lì, dopo lo
 *             Stop, un passaggio entro circa mezzo secondo dal verde il
 *             controller non lo conta.
 *
 * I giri che non contano (arrivati in Stop o in Pausa, o fatti in pausa e
 * consegnati alla ripresa) li scarta il modulo, con le stesse regole di chron02;
 * quelli arrivati durante il semaforo li scarta questo file. Al motore arriva il
 * numero di giri del controller, contato da quando il motore ha cominciato a
 * guardare (il via, oppure «Azzera»): quindi comanda quello, e un giro perso per
 * strada si ritrova al giro dopo.
 *
 * ⭐ I giri attorno a una Pausa A METÀ gara (a mano, o quella automatica della
 * gara a manche a pagina nascosta). Il motore in pausa non conta, e il dato di
 * un passaggio arriva fino a ~0,9 s dopo. Quindi:
 *   - il giro che il modulo conta nella tolleranza dopo la Pausa (il passaggio
 *     di poco prima) si tiene da parte e va al motore a «Riprendi», col suo
 *     tempo (`_attesa`). Prima il motore lo buttava: nel GP ricompariva col giro
 *     dopo, senza evento né tempo; nella gara a manche, se il giro dopo cadeva
 *     nella tolleranza dello scadere o non arrivava, era perso;
 *   - il passaggio IN FRENATA, arrivato dopo la tolleranza ma entro FRENATA_MS
 *     dalla Pausa: il modulo lo scarta come «fatto in pausa», ma l'auto è
 *     oltre la linea, e quel giro sarebbe perso per intero. NELLA GARA A MANCHE
 *     conta, come allo scadere: anche lui va al motore a «Riprendi». Dopo
 *     FRENATA_MS un passaggio è di un'auto spostata a mano, e non conta.
 *     Che sia una gara a manche lo dice chi manda il comando (`command('pause',
 *     {serie: true})`, il contratto in registry.js): il sistema non sa in che
 *     modalità si corre. Nel GP e in pratica resta la regola di sempre (dopo la
 *     tolleranza un giro arrivato in pausa è scartato): cambiarla lì è una
 *     scelta dell'utente.
 * Dopo Pausa e poi Stop non c'è una ripresa: quei giri non si possono più dare
 * al motore (la gara è chiusa), e si buttano.
 *
 * ⭐ Il primo giro che ogni auto chiude dopo un «Riprendi» conta, ma NON HA
 * TEMPO (`senzaTempo` nell'evento del giro): il controller non ferma il suo
 * cronometro del giro in pausa, quindi quel tempo contiene anche la sosta (26 s
 * per un giro da 4, nella prova del 01/01/2027), e un tempo stimato da qui
 * avrebbe l'errore di quando arriva il dato. Il registro lo dice, coi conteggi
 * ricevuti. Vale anche per il primo giro dopo il verde di una manche partita
 * dalla PAUSA (che per il motore è comunque un passaggio senza tempo).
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
  /* Dopo la PAUSA dello scadere un'auto può tagliare il traguardo mentre frena.
     Il dato arriva fino a ~0,9 s dopo il passaggio: entro il secondo di
     tolleranza conta nella manche scaduta; più tardi il motore ha già chiuso la
     manche, e il modulo lo scarta come «fatto in pausa». Ma l'auto ora è OLTRE
     la linea, e quel giro sarebbe perso per intero: fino a FRENATA_MS dall'alt
     lo si tiene da parte, e conta col primo passaggio della manche dopo
     (`_riporto`). Dopo, un passaggio è di un'auto spostata a mano, e non conta.
     Lo stesso tempo vale dopo una Pausa a metà di una manche (lì il giro va al
     motore alla ripresa: vedi in cima).
     TOLLERANZA_MS è il secondo di tolleranza del motore (manche.js, GRAZIA_MS)
     e del modulo dopo la Pausa (GRACE_PAUSE_MS). ⚠️ Tempi letti, non misurati. */
  var FRENATA_MS = 2000;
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
    this._daPausa = false;      // il semaforo acceso è quello di una manche che parte dalla PAUSA
    this._altPausaAt = 0;       // quando è partita la PAUSA dello scadere (0: l'alt non è una pausa)
    this._riporto = Object.create(null); // id -> giri chiusi in frenata dopo la tolleranza (vedi FRENATA_MS)
    this._pausaAt = 0;          // quando è partita la Pausa a metà di una manche (0: nessuna, o non è una gara a manche)
    this._attesa = [];          // i giri arrivati a motore in pausa: vanno al motore a «Riprendi»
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
    /* «Fra le manche» si legge quando serve: allo scadere (`halt`) e al «Via!»
       della manche dopo. Cambiarla a serie aperta non rompe il conto: il «Via!»
       della manche dopo parte dalla PAUSA solo se il dongle è davvero in PAUSA
       (altrimenti è il via di sempre, con lo STOP, che azzera e riconta). */
    this.fraManche = v.fraManche === "stop" ? "stop" : "pausa";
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
    /* il dongle azzera (Avvia dopo uno Stop, o il primo Avvia della sessione) */
    sess.on("nuovagara", function () { self._azzerato = true; });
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
       fa da punto di partenza: non è un giro. (`base`: i giri validi da cui si
       riparte; di solito quelli di adesso.) */
    if (e.nuovoRif) this._base[id] = e.base != null ? e.base : e.contati;
    else if (nuovo) this._base[id] = e.contati;
    /* ⭐ Cosa è successo al primo dato dopo il via, perché si possa copiare dal
       registro. Dopo un via dato da fermi in STOP il dongle azzera, e il primo
       dato dovrebbe portare 0 giri (niente da dire). Se ne porta di più:
         - è il giro fatto dopo il verde, arrivato col primo dato perché le
           interrogazioni di prima si sono perse (`dopoZero`): conta, e lo si
           dice;
         - oppure è il numero di PRIMA del via (un dato che era già in viaggio,
           o un controller che non ha ancora ricevuto lo stato): fa da punto di
           partenza, e al dato dopo cala a 0. */
    if (e.nuovoRif && this._rif && !this._rif[id]) {
      this._rif[id] = true;
      if (e.giro && e.giro.dopoZero) this.raw(tr("sys.oxigen.rifGiro", { id: id, cnt: d.cnt }));
      else if (e.contati > 0) this.raw(tr("sys.oxigen.rifDopoVia", { id: id, n: e.contati }));
    }
    this._contati[id] = e.contati;
    if (nuovo) this.send({ type: "presence", slot: id, present: true });

    var pit = !!d.pit, batt = !!d.batt, tl = this._tele[id];
    if (!tl || tl.pit !== pit || tl.batt !== batt) {
      this._tele[id] = { pit: pit, batt: batt };
      this.send({ type: "telemetry", slot: id, pit: pit, battery: batt });
    }

    /* Il dongle ha consegnato adesso il numero di giri che tratteneva in pausa:
       erano già contati (dal loro tempo, nella tolleranza) o già scartati. */
    if (e.rientrati) this.raw(tr("sys.oxigen.heldBack", { id: id, n: e.rientrati.contati, x: e.rientrati.scartati }));

    if (!e.giro) return;
    /* ⚠️ NON si arrotonda, come col DS200: a video si mostrano i centesimi
       (`caps.timeDecimals`), ma il confronto fra due giri si fa su tutte le
       cifre. Con 0 conteggi il controller non ha un tempo da dare. */
    var ms = d.cnt > 0 ? d.cnt * 1000 / OX.fattore.leggi() : null;
    var adesso = Date.now();
    if (e.giro.why) {
      /* il passaggio in frenata dopo lo scadere, arrivato dopo la tolleranza */
      if (e.giro.why === "Pause" && (this._alt || this._daPausa) && this._altPausaAt && adesso - this._altPausaAt < FRENATA_MS) {
        this._riporto[id] = (this._riporto[id] || 0) + 1;
        this.raw(tr("sys.oxigen.lapBraking", { id: id, cnt: d.cnt, s: ((adesso - this._altPausaAt) / 1000).toFixed(1) }));
        return;
      }
      /* …e quello dopo una Pausa a metà di una manche (vedi in cima): il
         modulo l'ha scartato («arrivato in Pausa», o «alla ripresa» se la pausa
         è durata meno di FRENATA_MS), quindi i suoi giri validi non lo
         contengono: la base scende di uno, e il giro va al motore (alla
         ripresa, se è ancora in pausa). Il tempo è buono: la sosta sta nel
         giro DOPO. */
      if ((e.giro.why === "Pause" || e.giro.why === "Resume") && !this._alt && !this._daPausa &&
          this._pausaAt && adesso - this._pausaAt < FRENATA_MS) {
        this._base[id] -= 1;
        var gf = e.contati - this._base[id];
        this.raw(tr("sys.oxigen.lapBrakingPause", { id: id, n: gf, cnt: d.cnt, s: ((adesso - this._pausaAt) / 1000).toFixed(1) }));
        if (gf > 0) this._consegna({ type: "lap", slot: id, laps: gf, lapMs: ms });
        return;
      }
      this.raw(tr("sys.oxigen.lapDrop", { id: id, why: tr("lapDisc" + e.giro.why) }));
      return;
    }
    if (this._semAcceso()) { this.raw(tr("sys.oxigen.lapDrop", { id: id, why: tr("sys.oxigen.lapLights") })); return; }
    var giri = e.contati - this._base[id];
    var p = { id: id, n: giri, cnt: d.cnt, s: ms == null ? "—" : (ms / 1000).toFixed(2) };
    /* Il primo giro dopo una ripresa: conta, ma il suo tempo contiene la sosta
       (vedi in cima). Al motore va senza tempo, detto in modo esplicito. */
    if (e.giro.sosta) {
      this.raw(tr("sys.oxigen.lapNoTime", p));
      if (giri > 0) this._consegna({ type: "lap", slot: id, laps: giri, lapMs: null, senzaTempo: true });
      return;
    }
    /* `tardi`: il giro che il dongle tratteneva dalla pausa senza che si
       potesse vedere (stesso tempo del giro prima), uscito alla ripresa */
    this.raw(tr(e.giro.tardi ? "sys.oxigen.lapLate" : e.giro.trattenuto ? "sys.oxigen.lapHeld" : "sys.oxigen.lap", p));
    if (giri > 0) this._consegna({ type: "lap", slot: id, laps: giri, lapMs: ms });
  };

  /* Un giro per il motore. Con la gara in Pausa (a metà gara: non fra due
     manche, dove il motore è nella sua tolleranza o ha già chiuso) il motore non
     conta: il giro aspetta «Riprendi», e il registro lo dice. */
  OxigenSistema.prototype._inPausa = function () {
    return !!this.sess && this.sess.st === OX.ST.PAUSE && !this._alt && !this._daPausa;
  };
  OxigenSistema.prototype._consegna = function (ev) {
    if (!this._inPausa()) { this.send(ev); return; }
    this._attesa.push(ev);
    this.raw(tr("sys.oxigen.lapInPause", { id: ev.slot, n: ev.laps }));
  };
  /* A «Riprendi», col motore già ripartito (app.js comanda prima il motore). */
  OxigenSistema.prototype._consegnaAttesa = function () {
    var a = this._attesa;
    this._attesa = [];
    for (var i = 0; i < a.length; i++) this.send(a[i]);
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
    this._attesa = []; this._pausaAt = 0;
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
    this._attesa = []; this._pausaAt = 0;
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
        var daPausa = self._daPausa;
        self._daPausa = false;
        self._azzerato = false;
        if (!self.sess || !self.sess.stato("run")) { self.raw(tr("sys.oxigen.goFailed")); return false; }
        self.inGara = true;
        if (daPausa && !self._azzerato) {
          /* ⭐ La manche dopo, partita dalla PAUSA: il dongle non ha azzerato, e
             i suoi giri continuano. Il motore si aspetta un sistema che riconta
             da 1 a ogni partenza: da qui gli si mandano i giri contati dal
             verde. Il punto di partenza è quello di ADESSO, non il primo dato
             che arriva: il primo passaggio dopo il verde conta, qualunque cosa
             portino i dati nel frattempo. Nel registro, i giri di ogni auto al
             verde. */
          var elenco = [];
          for (var id in self._contati) {
            /* un passaggio in frenata tenuto da parte: la manche comincia un
               giro «indietro», e il primo passaggio vale due giri */
            var rip = self._riporto[id] || 0;
            self._base[id] = self._contati[id] - rip;
            elenco.push(id + " = " + self._contati[id] + (rip ? " (+" + rip + ")" : ""));
          }
          self._rif = null;
          self.raw(tr("sys.oxigen.greenPause", { elenco: elenco.join(", ") || "—" }));
        } else self._rif = Object.create(null);
        self._riporto = Object.create(null);
        self._altPausaAt = 0;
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

  OxigenSistema.prototype.command = function (cmd, ctx) {
    var s = this.sess;
    /* Stop durante le luci annulla la partenza: le auto sono in STOP dal tocco
       su «Via!» e lì restano, qualunque cosa dica «A fine gara» (una partenza
       annullata non è una fine gara: nessuno ha corso). Si annulla anche se il
       dongle non fosse più agganciato, perché le luci non restino accese. */
    if (cmd === "stop" && this._annullaSem()) {
      /* Le luci della manche dopo, partite dalla PAUSA: le auto sono in PAUSA
         dallo scadere e lì restano (uno STOP qui farebbe azzerare controller e
         dongle, e la manche dopo ripartirebbe con le due finestre dello STOP).
         Si torna fra le manche, come prima del «Via!». */
      if (this._daPausa) { this._daPausa = false; this._alt = true; }
      else if (s && s.fase === "synced") s.stato("stop");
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
      this._attesa = []; this._pausaAt = 0;
      if (!s || s.fase !== "synced") return false;
      this._riporto = Object.create(null);
      this._altPausaAt = 0;
      if (this.fraManche === "stop") return s.stato("stop");
      /* PAUSA (vedi in cima), e subito: lo scadere è il momento in cui le auto
         si devono fermare, e la pompa dei frame può tardare di 50 ms. */
      var fermate = s.stato("pause");
      s.subito();
      if (fermate) this._altPausaAt = Date.now();
      return fermate;
    }
    if (!s || s.fase !== "synced") return false;
    switch (cmd) {
      case "start":
        if (this._semAcceso()) return false;
        /* ⭐ La manche dopo, con le auto in PAUSA dallo scadere: niente STOP.
           Restano in PAUSA per tutte le luci, e al verde GARA (vedi in cima e
           `_semaforo`). Solo se il dongle è davvero in PAUSA: in ogni altro
           caso (la prima partenza, il GP, «Stop (come prima)», l'opzione
           cambiata durante l'intervallo) il via di sempre. */
        this._daPausa = this._alt && this.fraManche === "pausa" && s.st === OX.ST.PAUSE;
        this.inGara = false;
        this._alt = false;
        this._attesa = []; this._pausaAt = 0;
        if (!this._daPausa) {
          s.stato("stop");
          /* Da qui il motore conta da zero; il dongle lo farà al verde. */
          this._base = Object.create(null);
          this._riporto = Object.create(null);
          this._altPausaAt = 0;
        }
        /* 'newrace' azzera la classifica e mette il motore in «Pronti…» (fra
           le manche di una serie vuol dire solo «le luci della manche dopo»). */
        this.send({ type: "state", state: "newrace" });
        this._semaforo();
        return true;
      case "pause":
        /* Fra due manche (dopo un `halt`) non c'è niente da mettere in pausa, e
           Riprendi rimetterebbe le auto in GARA: tutte e due no. */
        if (this._alt || s.st === OX.ST.PAUSE) return false;
        this._ripresa = s.st === OX.ST.FREE ? "free" : "run";
        if (!s.stato("pause")) return false;
        /* nella gara a manche (`ctx.serie`: lo dice chi comanda), da qui e per
           FRENATA_MS un passaggio è di un'auto che sta frenando, e conta */
        this._pausaAt = ctx && ctx.serie ? Date.now() : 0;
        return true;
      case "resume":
        if (this._alt) return false;
        if (!s.stato(this._ripresa)) return false;
        /* i giri arrivati a motore in pausa (vedi in cima): il motore è già
           ripartito, e li conta adesso. `_pausaAt` resta: un passaggio in
           frenata può arrivare anche subito dopo la ripresa di una pausa corta */
        this._consegnaAttesa();
        return true;
      case "stop":
        this.inGara = false;
        this._alt = false;
        this._daPausa = false;
        this._attesa = []; this._pausaAt = 0;
        return s.stato(this.fine);
      case "reset":
        this.inGara = false;
        this._alt = false;
        this._daPausa = false;
        this._attesa = []; this._pausaAt = 0;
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
      /* Come si fermano le auto fra una manche e l'altra (vedi `halt` in cima).
         «Stop (come prima)» è il ripiego, finché la pausa non è provata in
         pista. */
      { id: "fraManche", labelKey: "sys.oxigen.between", type: "select", dflt: "pausa", advanced: true,
        valeKey: "sys.oxigen.betweenWhen",
        values: [{ v: "pausa", labelKey: "sys.oxigen.betweenPause" }, { v: "stop", labelKey: "sys.oxigen.betweenStop" }] },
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

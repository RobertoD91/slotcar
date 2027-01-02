/* oxigen/dongle.js — il dongle USB oXigen, per chi gli parla dal browser.
 *
 * ⭐ Un posto solo per il protocollo. Lo usano il contagiri `chron02/` e il
 * sistema oXigen del Cronometro web (`cronometro/sistemi/oxigen.js`), come il
 * decoder del DS200 (`ds200-ds300/ds200.js`) lo usano il contagiri DS200 e il
 * cronometro. Prima stava tutto dentro la pagina di chron02: per avere oXigen nel
 * cronometro andava o copiato — e due copie di un protocollo divergono, è la
 * storia di questa repo — o tirato fuori. È stato tirato fuori così com'era,
 * regole e commenti compresi: chron02 si comporta come prima, e lo controlla
 * `tools/test-chron02.js` senza aver cambiato una sola attesa.
 *
 * Qui dentro c'è quello che il dongle IMPONE a chi gli parla; quello che si fa
 * vedere (tabelle, pulsanti, testi) resta nelle pagine:
 *   - l'avvio: DTR, poi un messaggio con lo 0x06, poi il frame di aggancio;
 *   - il frame di gara (11 byte, il dongle ne legge 8) e quando mandarlo;
 *   - gli stati di gara e i passaggi fra uno e l'altro (gara libera dopo Stop o
 *     Pausa, Avvia dopo Stop che azzera il dongle);
 *   - i dati che arrivano (auto, versione, risposte testuali), letti come un
 *     flusso perché il browser può spezzare un messaggio in due letture, e quali
 *     giri non vanno contati;
 *   - le code dei comandi ai controller (5 codici per destinatario);
 *   - il fattore che trasforma i conteggi del controller in secondi.
 *
 * Il modulo NON tocca il DOM e NON traduce da sé: le righe del registro le
 * scrive con la funzione `t(chiave, parametri)` che gli passa chi lo usa, e le
 * chiavi stanno in `oxigen/testi.js`, in comune fra le due pagine. La porta la
 * dà `seriale.js` (Web Serial su computer, WebUSB su Android): qui si usa solo
 * quello che le due strade hanno in comune.
 *
 * Uso:
 *   var s = new OXIGEN.Sessione({ t: I18N.t, impostazioni: fn, descrivi: fn });
 *   s.on("fase" | "aperta" | "chiusa" | "stato" | "tx" | "log" | "auto" |
 *        "nuovagara" | "coda", fn);
 *   await s.apri(porta);  await s.esito;   // "synced" | "nover" | "notact" | "idle"
 *   s.stato("run" | "pause" | "stop" | "free" | "pace" | "pacelc");
 *   s.invia({scope, id, code, arg, neutral});  s.togli(chiave);
 *   await s.chiudi();
 */
(function (global) {
  "use strict";

  var VID = 0x1fee, PID = 0x0002;

  /* ===== Protocollo =====
   *
   * PC → dongle: un frame di 11 byte per scrittura. Il dongle legge i byte 0..7;
   * l'8, il 9 e il 10 li ignora e vanno a ZERO (vedi «aggancio» più sotto).
   *   [0] bit 0..4 stato gara, bit 5..7 giri in pit-lane
   *   [1] velocità massima      [2] ID dell'auto per il comando singolo (1..24)
   *   [3]/[4] comando per tutte e argomento (bit 7 del codice a 0)
   *   [5]/[6] comando per una sola auto e argomento (bit 7 del codice a 1)
   *   [7] bit 7: il campo grilletto riporta la media del PWM invece del grilletto
   *
   * Stati (bit 0..4 del byte 0). Il dongle parte in gara libera. Lo 0 vuol dire
   * «nessuna azione» ed è lecito; il 2 viene trattato come il 3, quindi non c'è un
   * pulsante a parte; un valore fuori elenco i controller lo scartano (mai FFh). */
  var ST = { FREE: 0x0F, STOP: 0x01, RUN: 0x03, PAUSE: 0x04, PACE: 0x05, PACE_LC: 0x15 };
  var KEY_OF = { free: ST.FREE, run: ST.RUN, pause: ST.PAUSE, stop: ST.STOP, pace: ST.PACE, pacelc: ST.PACE_LC };
  var RUNNING = new Set([ST.RUN, ST.PACE, ST.PACE_LC]);   // auto in gara, cronometro acceso
  var HALTED = new Set([ST.STOP, ST.PAUSE]);              // auto ferme, giri che non contano

  var T = {
    FRAME_LEN: 11, MAX_WRITE: 32,
    PUMP_MS: 50,          // al massimo un frame ogni 50 ms: il dongle li tratta uno per volta
    KEEPALIVE_MS: 1000,   // ripete lo stato corrente: è innocuo e copre un frame perso
    VER_TIMEOUT_MS: 1000, // la versione arriva in pochi ms; dopo 1 s qualcosa non va
    FREE_HOLD_MS: 600,    // pace car a velocità piena prima di tornare in gara libera
    GRACE_MS: 600,        // tolleranza dopo lo Stop per il giro appena chiuso
    GRACE_PAUSE_MS: 1000, // tolleranza dopo la Pausa: lì il controller continua a contare (vedi «I giri»)
    RESUME_MS: 450,       // dopo la ripresa: un giro vero non può arrivare prima (vedi «I giri»)
    GARA_MIN_MS: 900,     // dopo Avvia da Stop: prima, un giro vero non può arrivare
    HALT_CHECK_MS: 1500   // dopo Stop/Pausa ogni controller ha mandato almeno un dato da fermo
  };
  /* Il controller non riporta un primo giro più corto di così, in conteggi
     (circa un secondo): vedi «I giri». */
  var CNT_MIN = 100;
  var ID_MIN = 1, ID_MAX = 24;
  var PIT_DEF = 0x60;      // giri in pit-lane: non contati (il primo valore del menu di chron02)

  /* Comandi ai controller: codice → intervallo, valore neutro (quello che toglie
   * il limite) e valore proposto quando lo si sceglie. Il 6 non c'è apposta: i
   * controller non lo gestiscono. */
  var CMD = {
    1: { max: 255, neutral: null, sug: 34 },
    2: { max: 255, neutral: 255, sug: 255 },
    3: { max: 255, neutral: 0, sug: 0 },
    4: { max: 3, neutral: 3, sug: 3, globalOnly: true },
    5: { max: 255, neutral: 255, sug: 255 },
    7: { max: 255, neutral: 0, sug: 0 }
  };
  var QUEUE_MAX = 5;       // codici diversi per destinatario che il dongle tiene in coda

  var hex = function (b) { return Array.prototype.map.call(b, function (x) { return x.toString(16).padStart(2, "0"); }).join(" "); };
  var pad2 = function (n) { return String(n).padStart(2, "0"); };
  var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };

  /* ---- il fattore del tempo sul giro ---------------------------------------
   * Il tempo sul giro arriva in CONTEGGI del controller. Il documento ufficiale
   * dice di dividere per 99,25, ma il contatore del controller ne fa circa 97,7
   * al secondo: il valore giusto va misurato in pista. È una proprietà
   * dell'hardware, non di una pagina, quindi si misura una volta e vale per
   * chron02 e per il cronometro: cambiato in uno, cambia anche nell'altro.
   * La chiave si chiama ancora `chron02.lapK` perché è lì che è nata: così chi
   * l'aveva già misurato non lo perde. */
  var LAPK_DEF = 99.25, LAPK_MIN = 50, LAPK_MAX = 200, LAPK_KEY = "chron02.lapK";
  var lapKMem = null;
  var fattore = {
    DEF: LAPK_DEF, MIN: LAPK_MIN, MAX: LAPK_MAX,
    valido: function (v) { return typeof v === "number" && v >= LAPK_MIN && v <= LAPK_MAX; },
    leggi: function () {
      try {
        var v = parseFloat(global.localStorage.getItem(LAPK_KEY));
        if (fattore.valido(v)) return v;
      } catch (e) {}
      return lapKMem != null ? lapKMem : LAPK_DEF;
    },
    /* Ritorna il valore che resta in vigore: quello nuovo se è valido, altrimenti
       quello di prima (chi chiama lo rimette nella casella). */
    salva: function (v) {
      v = typeof v === "number" ? v : parseFloat(v);
      if (!fattore.valido(v)) return fattore.leggi();
      lapKMem = v;
      try { global.localStorage.setItem(LAPK_KEY, String(v)); } catch (e) {}
      return v;
    }
  };

  /* ---- versioni ------------------------------------------------------------ */
  /* Dongle vecchi. Dalla 4.13a valgono le regole di queste pagine. Fino alla
     4.10a i bit dei giri in pit-lane (byte 0, bit 5-6) e il byte 7 non arrivano
     ai controller; nella 4.00 (a e b rispondono uguale) i comandi per una sola
     auto hanno un altro formato. Fra 4.10a e 4.13a non si sa: si avvisa lo stesso.
     -> null | "old" | "v400" */
  function vecchio(main, sub) {
    if (main !== 4 || sub >= 13) return null;
    return sub === 0 ? "v400" : "old";
  }
  /* Byte [8] dei dati di un'auto: bit 7 a 0 controller, a 1 auto (80h = non
     ancora nota); negli altri bit (main−4)·32 + sub. -> null (non c'è), "" (non
     ancora nota) oppure "4.18". */
  function versioneDato(v) {
    if (v == null) return null;
    var x = v & 0x7F;
    if (x === 0) return "";
    return (4 + ((x >> 5) & 3)) + "." + pad2(x & 0x1F);
  }

  /* ---- TX: il frame di gara ------------------------------------------------ */
  /* o = {max, pit, b7, g, i, holding}. In gara libera (e durante il passaggio in
     pace car che la precede) il byte 1 non conta per i controller: ci va FFh,
     così il frame contiene sempre il pattern di aggancio «0x0F, FFh» al byte 0.
     In Stop va 0, come fa il cronometro ufficiale (61 00 …). */
  function buildFrame(st, o) {
    o = o || {};
    var s = o.holding ? ST.PACE : st;
    var b = new Array(T.FRAME_LEN).fill(0);              // 8..10 restano a zero
    b[0] = (s & 0x1F) | ((o.pit == null ? PIT_DEF : o.pit) & 0xE0);
    b[1] = (s === ST.FREE || o.holding) ? 0xFF : s === ST.STOP ? 0x00 : ((o.max == null ? 255 : o.max) & 0xFF);
    if (o.g) { b[3] = o.g.code & 0x7F; b[4] = o.g.arg & 0xFF; }
    if (o.i) { b[2] = o.i.id; b[5] = 0x80 | (o.i.code & 0x7F); b[6] = o.i.arg & 0xFF; }
    b[7] = (o.b7 | 0) & 0x80;
    return b;
  }

  /* ---- RX: si distingue per lunghezza e primo byte ----------------------------
   * 13 o 26 byte = dati di 1 o 2 auto (primo byte con bit 7 a 1)
   *  5 byte      = versione «MAIN SUB 00 00 00»
   *  2 byte      = versione da un dongle non attivato
   *  9 byte      = risposta testuale (ACTIVENOT, …)
   *  6 byte      = BOOTOK
   *
   * ⭐ Il dongle manda ogni messaggio in un trasferimento USB, ma il browser NON
   * li consegna così: una lettura della Web Serial può contenerne due attaccati,
   * o finire a metà di uno e lasciare il resto alla lettura dopo (succede, per
   * esempio, quando la pagina resta indietro). Prima ogni lettura era un
   * messaggio a sé, e il resto di un messaggio spezzato veniva letto come un
   * messaggio nuovo: gli ultimi due byte dei dati di un'auto (il tempo di gara
   * del dongle, dopo una gara corta «00 05 DC» e simili) diventavano «05 DC»,
   * cioè la forma della versione di un dongle non attivato, e la pagina smetteva
   * di comandare la gara. Quindi i byte si leggono come un FLUSSO: quello che
   * resta in fondo a una lettura e può ancora diventare un messaggio aspetta la
   * lettura dopo (`taglia` lo rende come `resto`).
   *
   * Un dato di un'auto vero ha l'ID da 1 a 24 e il byte 4 a zero (tutti i
   * dongle rilasciati lo mandano così). Se non torna, la lettura è fuori
   * allineamento: si scarta tutta, invece di inventare un'auto. */
  function comincia(a, s) {          // i byte di `a` sono l'inizio della parola `s`?
    for (var i = 0; i < a.length && i < s.length; i++) if (a[i] !== s.charCodeAt(i)) return false;
    return true;
  }
  function datoValido(f) { return f[1] >= ID_MIN && f[1] <= ID_MAX && f[4] === 0; }

  /* -> {msgs: [...], resto: [byte che aspettano la lettura dopo]}. Pura. */
  function taglia(u8) {
    var a = Array.prototype.slice.call(u8), out = [], resto = [];
    var ignoto = function () { out.push({ t: "unknown", bytes: a }); };
    while (a.length) {
      var x = a[0];
      if (x & 0x80) {
        if (a.length < 13) { resto = a; break; }
        if (!datoValido(a)) { ignoto(); break; }
        out.push({ t: "car", f: a.slice(0, 13) }); a = a.slice(13); continue;
      }
      if (x === 0x41) {                                     // 'A': ACTIVENOT, ACTIVDONE, ACT+6…
        if (!comincia(a, "ACT")) { ignoto(); break; }
        if (a.length < 9) { resto = a; break; }
        var tok = a.slice(0, 9);
        var bin = tok.slice(3).some(function (c) { return c < 32 || c > 126; });
        var txt = bin ? "ACT " + hex(tok.slice(3)) : String.fromCharCode.apply(null, tok);
        out.push(txt === "ACTIVENOT" ? { t: "activenot", bytes: tok } : { t: "token", s: txt, bytes: tok });
        a = a.slice(9); continue;
      }
      if (x === 0x42) {                                     // 'B': BOOTOK
        if (!comincia(a, "BOOTOK")) { ignoto(); break; }
        if (a.length < 6) { resto = a; break; }
        out.push({ t: "token", s: "BOOTOK", bytes: a.slice(0, 6) }); a = a.slice(6); continue;
      }
      if (x >= 1 && x <= 15) {
        var zeri = true;
        for (var i = 2; i < a.length && i < 5; i++) if (a[i] !== 0) zeri = false;
        if (zeri && a.length >= 5) { out.push({ t: "version", main: x, sub: a[1], bytes: a.slice(0, 5) }); a = a.slice(5); continue; }
        /* Da 1 a 4 byte con gli zeri al loro posto: metà della versione, oppure la
           versione corta di un dongle non attivato. Lo dice quello che arriva
           dopo; se non arriva niente, decide la sessione allo scadere dell'attesa
           della versione. */
        if (zeri) { resto = a; break; }
        out.push({ t: "shortver", main: x, sub: a[1], bytes: a.slice(0, 2) }); a = a.slice(2); continue;
      }
      ignoto(); break;
    }
    return { msgs: out, resto: resto };
  }
  /* Una lettura sola, presa per intera: quello che resterebbe in attesa si decide
     subito (due byte da 1..15 = versione corta, il resto non riconosciuto). */
  function parse(u8) {
    var r = taglia(u8), a = r.resto;
    if (a.length === 2 && a[0] >= 1 && a[0] <= 15) r.msgs.push({ t: "shortver", main: a[0], sub: a[1], bytes: a });
    else if (a.length) r.msgs.push({ t: "unknown", bytes: a });
    return r.msgs;
  }

  /* Dati di un'auto, 13 byte:
   *   [0] 80h + bit 0 auto appena riavviata, bit 1 collegamento con l'auto perso O
   *       ritrovato (un evento, non uno stato), bit 4 auto in pit-lane
   *   [1] ID 1..24        [2]/[3] ultimo tempo sul giro, conteggi, big-endian
   *   [4] sempre 0: non è una velocità, e non si mostra
   *   [5]/[6] giri, little-endian
   *   [7] bit 7 auto collegata, bit 0..6 media del grilletto (o del PWM) ÷ 2
   *   [8] versione: bit 7 a 0 controller, a 1 auto (80h = non ancora nota);
   *       negli altri bit (main−4)·32 + sub
   *   [9] bit 2 batteria scarica, bit 3 track call, bit 5/6 frecce su/giù,
   *       bit 7 pulsante del freno (sull'SCP-3 è il tondo)
   *   [10..12] timer gara del dongle, centesimi
   * Con il modulo Power Amplifier nell'SCP-3 (dal PC non si vede): [8] è la
   * versione del modulo, il tondo arriva nel bit 3 (track call), i bit 2 e 7 non
   * arrivano mai, e i bit 0 e 1 del byte 0 restano accesi per circa 1 s (2-4 dati
   * di fila). Per questo riavvii e collegamenti persi si contano per FRONTI. */
  function decodeCar(f) {
    return {
      id: f[1], cnt: f[2] * 256 + f[3], laps: f[5] | (f[6] << 8),
      reset: f[0] & 1, link: (f[0] >> 1) & 1, pit: (f[0] >> 4) & 1,
      connected: (f[7] >> 7) & 1, power: f[7] & 0x7F,
      ver: f[8], verAuto: !!(f[8] & 0x80),
      batt: (f[9] >> 2) & 1, call: (f[9] >> 3) & 1, up: (f[9] >> 5) & 1, dn: (f[9] >> 6) & 1, round: (f[9] >> 7) & 1,
      raceT: (f[10] << 16) | (f[11] << 8) | f[12]
    };
  }

  /* ---- la sessione col dongle ----------------------------------------------- */

  /* Le sessioni aperte: le avvisano la porta staccata (seriale.js) e la pagina
     che si chiude. Un ascolto solo per tutte, messo alla prima apertura. */
  var attive = new Set();
  var ascolti = false;
  function ascolta() {
    if (ascolti || typeof window === "undefined") return;
    ascolti = true;
    if (global.Seriale && global.Seriale.on) {
      global.Seriale.on("disconnect", function (p) {
        attive.forEach(function (s) { if (s.porta && p === s.porta) s._persa(); });
      });
    }
    /* Pagina chiusa durante una gara: tentativo di Stop, senza garanzie. */
    window.addEventListener("pagehide", function () { attive.forEach(function (s) { s.fermaSubito(); }); });
  }

  var limKey = function (scope, id, code) { return scope === "g" ? "g:" + code : "i:" + id + ":" + code; };

  function Sessione(opts) {
    this._h = Object.create(null);
    this.opts = opts || {};
    this.t = this.opts.t || function (k) { return k; };
    this.porta = null;
    this.connesso = false;
    this.fase = "idle";            // idle | version | synced | nover | notact
    this.esito = Promise.resolve("idle");
    this._esito = null;
    this._writer = null; this._reader = null; this._leggo = false; this._chiudoIo = false;
    this._wq = Promise.resolve();
    this._timer = null; this._verTimer = null;
    this.limiti = new Map();       // limiti impostati, da rimandare dopo Avvia da Stop
    this.auto = Object.create(null); // id -> contagiri (vedi `_auto`)
    this._azzera();
  }

  Sessione.prototype.on = function (n, fn) { (this._h[n] || (this._h[n] = [])).push(fn); return this; };
  Sessione.prototype.emit = function (n, d) {
    var a = this._h[n];
    if (a) for (var i = 0; i < a.length; i++) a[i](d);
    return this;
  };
  Sessione.prototype._log = function (s) { this.emit("log", s); };

  /* Stato di una sessione: si riparte da zero ad ogni connessione, perché ogni
     avvio riuscito vuol dire un dongle appena acceso (gara libera, code vuote).
     I limiti e i contagiri delle auto invece restano, come prima in chron02. */
  Sessione.prototype._azzera = function () {
    this.st = ST.FREE; this.holdUntil = 0; this.dirty = false; this.bareNext = false;
    this.lastTxAt = 0; this.lastLogged = "";
    this.dongleRacing = false;     // il dongle ha già avuto un Avvia dopo l'ultimo Stop
    this.blockedSince = 0; this.resumeAt = 0; this.pausaDa = 0; this.garaAt = 0;
    this.ver = ""; this.verMain = 0; this.verSub = 0;
    this._rx = [];                 // inizio di un messaggio arrivato a metà (vedi `taglia`)
    this.outQ = [];                // comandi da mandare: {scope,id,code,arg,neutral}
    this.queued = { g: new Set(), cars: {} };   // codici che il dongle ha in coda, per destinatario
  };

  Sessione.prototype._fase = function (p) {
    this.fase = p;
    if (this._esito && p !== "version") { var r = this._esito; this._esito = null; r(p); }
    this.emit("fase", p);
  };

  /* ---- connessione ---- */
  Sessione.prototype.apri = async function (port) {
    var self = this;
    ascolta();
    this.porta = port;
    await port.open({ baudRate: 9600 });      // il baud non conta: è una COM virtuale
    /* Senza DTR il dongle non legge e non scrive. */
    try { if (port.setSignals) await port.setSignals({ dataTerminalReady: true }); }
    catch (e) { this._log(this.t("logDtr", { e: String(e) })); }
    this._writer = port.writable.getWriter(); this._wq = Promise.resolve();
    var i = port.getInfo ? port.getInfo() : {};
    var atteso = (i.usbVendorId === VID && i.usbProductId === PID);
    var idtxt = i.usbVendorId != null
      ? ("VID " + i.usbVendorId.toString(16).padStart(4, "0") + "/PID " + i.usbProductId.toString(16).padStart(4, "0"))
      : null;
    this._azzera();
    this._chiudoIo = false; this.connesso = true;
    attive.add(this);
    this.esito = new Promise(function (r) { self._esito = r; });
    this.emit("aperta", { info: i, atteso: atteso, id: idtxt });
    this._leggi();
    this._timer = setInterval(function () { self.pump(); }, T.PUMP_MS);
    /* Avvio: il PRIMO messaggio deve contenere un byte 0x06. Accende la radio
       verso i controller e il dongle risponde con la versione; senza, la radio
       resta spenta. Un dongle non attivato risponde ACTIVENOT (o 2 byte).
       Sono QUATTRO 0x06 nello STESSO messaggio, e servono tutti: sui dongle 4.01
       e 4.10a il quarto spegne un controllo CRC sulla USB che altrimenti resta
       acceso — con un solo 0x06 i frame senza CRC vengono scartati in silenzio e
       i dati delle auto arrivano lunghi 14/27 byte, con lo XOR in coda. Dalla
       4.13a quel CRC non c'è, e i quattro 0x06 sono innocui. */
    this._fase("version");
    await this.write([0x06, 0x06, 0x06, 0x06]);
    this._log("-> 06 06 06 06");
    this._verTimer = setTimeout(function () {
      self._verTimer = null;
      if (self.fase !== "version") return;
      /* Rimasti in attesa due byte da 1..15 e nient'altro: è la versione corta di
         un dongle non attivato (che di solito si è già presentato con ACTIVENOT).
         Un pezzo di versione più lungo che non si è mai completato non si sa cos'è. */
      var r = self._rx;
      if (r.length && r[0] >= 1 && r[0] <= 15) {
        self._rx = [];
        if (r.length === 2) { self._nonAttivo(self.t("logShortVer", { v: r[0] + "." + pad2(r[1]) })); return; }
        self._log(self.t("logUnknown", { n: r.length, hex: hex(r) }));
      }
      self._fase("nover"); self._log(self.t("logNoVer"));
    }, T.VER_TIMEOUT_MS);
  };

  /* Il dongle non ha timeout: chiuso il programma continuerebbe a trasmettere
     l'ultimo stato. Durante una gara si ferma tutto prima di andarsene.
     Ritorna true se ha dovuto fermare le auto. */
  Sessione.prototype.chiudi = async function () {
    this._chiudoIo = true;
    var fermate = false;
    try {
      if (this.fase === "synced" && RUNNING.has(this.st)) {
        this.st = ST.STOP; this.holdUntil = 0;
        var b = this._frame(null, null);
        await this.write(b); this.emit("tx", b); this._log("-> " + hex(b)); this._log(this.t("logStopOnDisc"));
        fermate = true;
        await sleep(80);
      }
    } catch (e) {}
    await this._chiudiPorta(false);
    return fermate;
  };

  /* La porta è caduta da sola (dongle staccato). Lo si viene a sapere da due
     strade, la lettura in corso rifiutata e l'evento `disconnect` del browser:
     arrivano tutte e due, in un ordine che non è promesso, e la seconda può
     cadere mentre la prima sta ancora aspettando la close() della porta. Vale la
     prima: una riga nel registro e una chiusura sola (prima, con la lettura
     rifiutata per prima, il registro lo diceva due volte e la porta veniva
     chiusa due volte). */
  Sessione.prototype._persa = function () {
    if (this._chiudoIo || !this.connesso) return Promise.resolve();
    this._chiudoIo = true;
    this._log(this.t("logLost"));
    return this._chiudiPorta(true);
  };

  Sessione.prototype._chiudiPorta = async function (persa) {
    this._leggo = false; this._fermaTimer();
    try { if (this._reader) await this._reader.cancel().catch(function () {}); } catch (e) {}
    try { if (this._writer) this._writer.releaseLock(); } catch (e) {}
    try { if (this.porta) await this.porta.close(); } catch (e) {}
    this._reader = this._writer = null; this.porta = null;
    var era = this.connesso;
    this.connesso = false;
    attive.delete(this);
    this._fase("idle");
    if (era) this.emit("chiusa", { persa: !!persa });
  };

  Sessione.prototype._fermaTimer = function () {
    if (this._timer) { clearInterval(this._timer); this._timer = null; }
    if (this._verTimer) { clearTimeout(this._verTimer); this._verTimer = null; }
  };

  Sessione.prototype._leggi = async function () {
    this._leggo = true;
    while (this._leggo && this.porta && this.porta.readable) {
      this._reader = this.porta.readable.getReader();
      try {
        for (;;) {
          var r = await this._reader.read();
          if (r.done) break;
          if (r.value && r.value.length) this._ricevi(r.value);
        }
      } catch (e) {} finally { try { this._reader.releaseLock(); } catch (e2) {} }
    }
    await this._persa();      // il ciclo è finito senza che la porta l'abbiamo chiusa noi
  };

  /* Al massimo 32 byte per scrittura: oltre, il dongle smette di seguire il PC
     finché non si riapre la porta, Stop compreso. Le scritture vanno in fila. */
  Sessione.prototype.write = function (bytes) {
    if (!this._writer) return Promise.resolve();
    if (bytes.length > T.MAX_WRITE) { this._log(this.t("logTooLong", { n: bytes.length })); return Promise.resolve(); }
    var self = this, w = this._writer, u = new Uint8Array(bytes);
    this._wq = this._wq.then(function () { return w.write(u); })
      .catch(function (e) { self._log(self.t("logErr", { e: String(e) })); });
    return this._wq;
  };

  /* Pagina che si chiude durante una gara: uno Stop, senza aspettare niente. */
  Sessione.prototype.fermaSubito = function () {
    if (this.fase === "synced" && RUNNING.has(this.st)) {
      this.st = ST.STOP; this.holdUntil = 0; this.write(this._frame(null, null));
    }
  };

  /* ---- TX: frame di gara ---- */
  Sessione.prototype._frame = function (g, i) {
    var imp = this.opts.impostazioni ? this.opts.impostazioni() : {};
    return buildFrame(this.st, {
      max: imp.max, pit: imp.pit, b7: imp.b7, g: g, i: i,
      holding: !!(this.holdUntil && Date.now() < this.holdUntil)
    });
  };
  Sessione.prototype._prendi = function (scope) {
    var k = this.outQ.findIndex(function (q) { return q.scope === scope; });
    return k < 0 ? null : this.outQ.splice(k, 1)[0];
  };
  /* Cambiato qualcosa che va nel frame (velocità massima, giri in pit-lane…):
     parte al prossimo giro della pompa. */
  Sessione.prototype.aggiorna = function () { this.dirty = true; };

  Sessione.prototype.pump = function () {
    if (this.fase !== "synced" || !this._writer) return;
    var now = Date.now();
    if (now - this.lastTxAt < T.PUMP_MS - 10) return;
    if (this.holdUntil && now >= this.holdUntil) { this.holdUntil = 0; this.dirty = true; this.emit("stato", this.st); }
    var g = null, i = null;
    if (!this.bareNext) { g = this._prendi("g"); i = this._prendi("i"); }
    this.bareNext = false;
    if (!this.dirty && !g && !i && now - this.lastTxAt < T.KEEPALIVE_MS) return;
    this.dirty = false;
    this._invia(this._frame(g, i));
  };
  /* Lo stato di adesso, SUBITO, senza aspettare il prossimo giro della pompa:
     chi chiama sa che la pompa può tardare (la pagina che va in secondo piano:
     lì il browser rallenta i timer, a un secondo e oltre, e su iPhone e iPad
     può fermarli). La pompa tiene i frame a 50 ms l'uno dall'altro, e uno
     stato cambiato da meno di 40 ms dall'ultimo frame aspettava il suo timer:
     così la pausa della pagina nascosta, nel 4% dei casi (il frame che si
     ripete ogni secondo), restava indietro, con le auto in gara. Parte un frame
     nudo, senza comandi (quelli in coda non partono due volte), e la pompa lo
     ripete al suo giro, coi comandi: `dirty` resta acceso. Due frame di stato
     ravvicinati vanno bene, come quello che parte alla chiusura della pagina
     (`fermaSubito`): ogni trasferimento USB è un messaggio, e il dongle tiene
     l'ultimo stato che riceve. Niente se lo stato è già partito. */
  Sessione.prototype.subito = function () {
    if (this.fase !== "synced" || !this._writer || !this.dirty) return false;
    this._invia(this._frame(null, null));
    return true;
  };
  Sessione.prototype._invia = function (b) {
    this.lastTxAt = Date.now();
    var s = hex(b);
    this.emit("tx", b);
    if (s !== this.lastLogged) { this._log("-> " + s); this.lastLogged = s; }   // le ripetizioni identiche non intasano il registro
    return this.write(b);
  };

  /* Aggancio. Dopo la versione il dongle cerca nel frame un pattern: un byte con
     bit 0..4 = 0x0F seguito da FFh (oppure 0x61). Se lo trova più volte vince
     l'ULTIMO, e da lì prende l'allineamento dei frame successivi: per questo sta
     al byte 0, i comandi in questo primo frame non ci sono, e i byte 8..10 sono
     zero invece che un timer che potrebbe valere 0x06 o 0x61 per caso. */
  Sessione.prototype._aggancia = function () {
    this.st = ST.FREE; this.holdUntil = 0;
    this._invia(this._frame(null, null));
    this._log(this.t("logSync"));
  };

  /* Cambia lo stato di gara. kind = free | run | pause | stop | pace | pacelc.
     Ritorna false se il dongle non è agganciato o lo stato non esiste. */
  Sessione.prototype.stato = function (kind) {
    if (this.fase !== "synced") return false;
    var st = KEY_OF[kind]; if (st == null) return false;
    var prev = this.st, now = Date.now();
    this.holdUntil = 0;
    /* Gara libera da Stop o Pausa: lì i controller hanno velocità zero, e in gara
       libera tengono quella che avevano. Un passaggio breve in pace car a velocità
       piena la rimette al massimo; poi si va in gara libera. */
    if (st === ST.FREE && (prev === ST.STOP || prev === ST.PAUSE)) this.holdUntil = now + T.FREE_HOLD_MS;
    if (HALTED.has(st) && !HALTED.has(prev)) this.blockedSince = now;
    if (prev === ST.PAUSE && !HALTED.has(st)) {
      /* Si riparte dalla pausa. Per RESUME_MS un aumento del numero dei giri è
         un giro fatto da fermi (o trattenuto dal dongle), e il primo giro che
         ogni auto chiude da qui contiene la sosta: il controller non ferma il
         suo cronometro del giro in pausa (`sosta`). `pausaDa`: quando era
         cominciata la pausa che finisce adesso (vedi «una pausa corta»). */
      this.resumeAt = now; this.pausaDa = this.blockedSince;
      for (var k in this.auto) {
        var a = this.auto[k];
        /* una sosta ancora da segnare (nessun giro dalla ripresa di prima): il
           giro che arriva la contiene comunque, anche dopo una pausa corta */
        if (a.sosta) a.sostaDaPrima = true;
        a.resumePending = true; a.sosta = true;
      }
    }
    var clears = false;
    if (st === ST.RUN && !this.dongleRacing) { clears = true; this.dongleRacing = true; }
    if (st === ST.STOP) this.dongleRacing = false;
    this.st = st; this.dirty = true;
    if (clears) {
      /* Avvia dopo Stop (o il primo Avvia): il dongle azzera giri, tempi e code
         dei comandi. Il frame di Avvia parte da solo, poi si rimandano i limiti. */
      this.garaAt = now;
      this._nuovaGara(prev); this.bareNext = true; this._rimandaLimiti(); this.emit("coda");
    }
    this.emit("stato", this.st);
    this.pump();
    return true;
  };

  /* Avvia dopo Stop: il dongle ricomincia da zero, e i contagiri anche.
     `zero`: si arriva da uno Stop, dove anche il controller ha azzerato i suoi
     giri e il suo cronometro del giro (il primo dato dopo dovrebbe portare 0:
     vedi `_auto`). Se invece si arriva da una Pausa senza Stop in mezzo (una
     sessione appena aperta, fermata e fatta partire: il dongle azzera, il
     controller no) il primo giro contiene la sosta. */
  Sessione.prototype._nuovaGara = function (prev) {
    for (var k in this.auto) {
      var c = this.auto[k];
      c.raw = undefined; c.discard = 0; c.resumePending = false; c.ant = 0; c.att = 0;
      c.zero = prev === ST.STOP; c.sosta = prev === ST.PAUSE; c.sostaDaPrima = false;
    }
    this.emit("nuovagara");
  };
  /* Dimentica le auto viste (il pulsante «Azzera dati» di chron02): il prossimo
     dato di ognuna fa da punto di partenza, senza contare un giro. */
  Sessione.prototype.dimenticaAuto = function () { this.auto = Object.create(null); };

  /* ---- comandi ai controller ---- */
  Sessione.prototype._carSet = function (id) { return this.queued.cars[id] || (this.queued.cars[id] = new Set()); };
  /* Mette un comando in uscita. Controlla la coda del dongle (5 codici diversi per
     destinatario: il sesto lo butterebbe senza dirlo). Torna "full" o null. */
  Sessione.prototype._accoda = function (item, opts) {
    opts = opts || {};
    var self = this;
    var set = item.scope === "g" ? this.queued.g : this._carSet(item.id);
    if (!set.has(item.code) && set.size >= QUEUE_MAX) return "full";
    set.add(item.code);
    /* La velocità minima per tutte azzera nel dongle quelle per auto: lo stesso
       codice entra nella coda di ogni auto, e i valori per auto non valgono più. */
    if (item.scope === "g" && item.code === 3) {
      for (var id = ID_MIN; id <= ID_MAX; id++) this._carSet(id).add(3);
      if (!opts.resend) Array.from(this.limiti.keys()).forEach(function (k) { if (/^i:\d+:3$/.test(k)) self.limiti.delete(k); });
      this.outQ = this.outQ.filter(function (q) { return !(q.scope === "i" && q.code === 3); });
    }
    var same = this.outQ.find(function (q) { return q.scope === item.scope && q.id === item.id && q.code === item.code; });
    if (same) { same.arg = item.arg; same.neutral = item.neutral; }
    else this.outQ.push(Object.assign({}, item));
    return null;
  };
  Sessione.prototype._descrivi = function (it) {
    return this.opts.descrivi ? this.opts.descrivi(it) : (it.scope === "g" ? "*" : it.id) + ":" + it.code + "=" + it.arg;
  };
  Sessione.prototype._rimandaLimiti = function () {
    var self = this;
    var keep = this.outQ.filter(function (q) { return q.neutral; });
    this.outQ = []; this.queued = { g: new Set(), cars: {} };
    /* prima quelli per tutte: una velocità minima per tutte azzera quelle per auto */
    var all = keep.concat(Array.from(this.limiti.values()))
      .sort(function (a, b) { return (a.scope === "g" ? 0 : 1) - (b.scope === "g" ? 0 : 1); });
    /* L'app rimanda solo codici che il dongle aveva già in coda prima dello Stop:
       non può riempire le code da sola. Se succedesse, lo dice invece di tacere. */
    all.forEach(function (it) {
      if (self._accoda(it, { resend: true })) self._log(self.t("logResendFail", { what: self._descrivi(it), e: self.t("errFull") }));
    });
    if (all.length) this._log(this.t("logResend", { n: all.length }));
  };
  /* Un comando dell'utente. it = {scope:"g"|"i", id, code, arg, neutral}.
     Torna null se è partito (in coda), "full" se la coda del dongle è piena. */
  Sessione.prototype.invia = function (it) {
    var err = this._accoda(it);
    if (err) return err;
    var k = limKey(it.scope, it.id, it.code);
    if (it.neutral) this.limiti.delete(k);
    else this.limiti.set(k, { scope: it.scope, id: it.id, code: it.code, arg: it.arg });
    return null;
  };
  /* Toglie un limite: lo rimanda col valore neutro. La velocità in pit-lane non
     ne ha uno e si toglie solo dall'elenco. -> null (non c'era), {L, pit:true},
     {L, v} oppure {L, errore:"full"}. */
  Sessione.prototype.togli = function (k) {
    var L = this.limiti.get(k);
    if (!L) return null;
    var nv = CMD[L.code].neutral;
    if (nv == null) { this.limiti.delete(k); return { L: L, pit: true }; }
    var err = this._accoda({ scope: L.scope, id: L.id, code: L.code, arg: nv, neutral: true });
    if (err) return { L: L, errore: err };
    this.limiti.delete(k);
    return { L: L, v: nv };
  };
  /* Quanti dei 5 posti per destinatario sono presi nella coda del dongle: un posto
     resta preso anche dopo «togli», fino ad Avvia dopo uno Stop. */
  Sessione.prototype.occupati = function (scope, id) {
    return scope === "g" ? this.queued.g.size : (this.queued.cars[id] || new Set()).size;
  };

  /* ---- RX ----
   * I byte si leggono come un flusso (vedi `taglia`): l'inizio di un messaggio
   * arrivato a metà aspetta la lettura dopo. */
  Sessione.prototype._ricevi = function (u8) {
    var self = this;
    var r = taglia(this._rx.concat(Array.prototype.slice.call(u8)));
    this._rx = r.resto;
    r.msgs.forEach(function (m) { self._messaggio(m); });
  };
  Sessione.prototype._messaggio = function (m) {
    var ignoto = function (self) { self._log(self.t("logUnknown", { n: m.bytes.length, hex: hex(m.bytes) })); };
    if (m.t === "car") return this._auto(m.f);
    if (m.t === "token") return this._log(this.t("logToken", { s: m.s }));
    /* ⭐ Versione, versione corta e ACTIVENOT arrivano solo all'avvio, in risposta
       ai quattro 0x06. Dopo l'aggancio con la versione da 5 byte il dongle manda
       soltanto dati delle auto (lo 0x06 non lo cerca più fino alla prossima
       apertura della porta): una «versione» o un «non attivato» a quel punto non
       possono essere veri, e cambiare fase vorrebbe dire smettere di mandare i
       frame di gara — Pausa e Stop compresi — mentre il dongle continua a
       trasmettere l'ultimo stato. Si annotano nel registro, e basta. */
    if (this.fase === "synced") return ignoto(this);
    if (m.t === "activenot") return this._nonAttivo(this.t("logNotAct"));
    if (m.t === "shortver") return this._nonAttivo(this.t("logShortVer", { v: m.main + "." + pad2(m.sub) }));
    if (m.t === "version") return this._versione(m.main, m.sub);
    ignoto(this);
  };
  Sessione.prototype._versione = function (main, sub) {
    /* Solo numeri: la lettera della versione non viene trasmessa (4.15a e 4.15b
       rispondono entrambe 04 0F), e una lettera che non si conosce non si mostra. */
    this.ver = main + "." + pad2(sub); this.verMain = main; this.verSub = sub;
    this._log("<- " + this.t("logVer", { v: this.ver }));
    if (this.fase !== "version" && this.fase !== "nover") return;
    if (this._verTimer) { clearTimeout(this._verTimer); this._verTimer = null; }
    this._fase("synced");
    this._aggancia();
  };
  Sessione.prototype._nonAttivo = function (msg) {
    this._log("<- " + msg);
    if (this._verTimer) { clearTimeout(this._verTimer); this._verTimer = null; }
    if (this.fase !== "notact") this._fase("notact");
  };

  /* I giri. Il numero che manda il dongle non torna mai indietro, salvo quando
     lui stesso azzera (Avvia dopo Stop): allora si riparte da lì. I giri che
     arrivano in Stop o in Pausa non contano (il dongle li passa lo stesso), e
     nemmeno quelli fatti in pausa, che alcuni dongle consegnano tutti insieme
     alla ripresa.

     ⭐ Le regole, e i fatti su cui stanno (il comportamento di controller e
     dongle, visto dal PC; ⚠️ letto, non ancora misurato in pista):

     - Un passaggio arriva al PC da 0,55 a 0,9 s dopo: il controller chiude il
       giro circa mezzo secondo dopo il traguardo, e il dongle lo interroga
       ogni ~300 ms.
     - STOP: il controller azzera giri e cronometro del giro, e un giro non
       ancora consegnato si perde con loro. Al PC dopo lo Stop arriva al più il
       giro che il controller aveva già in mano: tolleranza GRACE_MS.
     - PAUSA: il controller frena e basta, e continua a contare. Un passaggio
       di poco prima della pausa arriva fino a 0,9 s dopo: tolleranza
       GRACE_PAUSE_MS (fino alla 0.10.2 del cronometro era la stessa dello
       Stop, 0,6 s, e il giro di chi tagliava il traguardo negli ultimi decimi
       prima della pausa poteva essere scartato). Dopo, un giro che arriva è
       stato fatto da fermi (un'auto spinta a mano): non conta.
     - Alcuni dongle (la 4.15) in PAUSA tengono fermo il NUMERO dei giri e lo
       consegnano al primo dato dopo la ripresa; il TEMPO del giro invece
       cambia subito. Quindi in pausa un tempo nuovo con lo stesso numero è un
       giro che il dongle sta trattenendo (`trattenuto`): nella tolleranza
       conta SUBITO, come con gli altri dongle (prima, con la 4.15, il giro
       chiuso un attimo prima della pausa usciva solo alla ripresa, e veniva
       scartato); dopo la tolleranza è scartato subito. In tutti e due i casi,
       quando il numero arriva, non conta una seconda volta (`ant`, `att`). Se
       due giri di fila hanno lo stesso tempo al conteggio, quello trattenuto
       in pausa non si vede: esce alla ripresa (`tardi`, qui sotto).
     - Ripresa dalla pausa: per RESUME_MS un aumento del numero è un giro fatto
       in pausa (o trattenuto) e non conta. Un passaggio vero dopo la ripresa
       non può arrivare prima di ~0,55 s; quelli trattenuti arrivano col primo
       dato, entro ~0,35 s. (Fino alla 0.10.2 si scartava l'aumento portato dal
       primo dato se arrivava entro un secondo: con due interrogazioni perse
       poteva essere un giro vero.) Due casi contano lo stesso:
         · `tardi`: UN giro in più col tempo IDENTICO a quello visto per tutta
           la pausa. È il giro trattenuto che non si poteva vedere: quello
           chiuso a cavallo della pausa con lo stesso tempo al conteggio del
           giro prima (con giri regolari capita una volta su dieci o venti).
           Un giro fatto da fermi ha un altro tempo: contiene l'attesa.
         · una pausa corta, più corta di GRACE_PAUSE_MS (un doppio tocco): lì
           dentro nessun giro può essere stato fatto da fermi (in pausa, per
           quel tempo, ogni giro conta), e quello che arriva subito dopo la
           ripresa è il passaggio di prima.
     - Il cronometro del giro del controller NON si ferma in pausa: il primo
       giro che ogni auto chiude dopo la ripresa contiene la sosta (`sosta`).
       Qui si segna e basta: i conteggi restano quelli arrivati. Non è «dopo la
       ripresa» un giro `tardi`, né uno arrivato entro GRACE_PAUSE_MS
       dall'INIZIO della pausa (una pausa corta: il passaggio è di prima):
       quelli tengono il loro tempo, e la sosta resta al giro dopo. Se però
       l'auto aspettava ancora la sosta di una pausa di prima (due pause senza
       un giro in mezzo), il giro che arriva la contiene comunque: anche quello
       arrivato, o visto dal tempo nuovo, nella tolleranza della seconda pausa.
     - Avvia dopo Stop: dongle e controller ripartono da zero, e il controller
       toglie da sé il primo giro se dura meno di CNT_MIN conteggi (circa un
       secondo dal verde, cioè un passaggio entro circa mezzo secondo dal
       verde): quel giro al PC non arriva, e nessuna regola qui lo può vedere.
       Il primo dato dopo l'Avvia fa da punto di partenza, qualunque numero
       porti: di solito 0; il numero di prima, se il dato era già in viaggio
       (poi cala a 0, e si riparte da lì). Un caso solo conta subito: il primo
       dato che arriva più di GARA_MIN_MS dopo l'Avvia (le interrogazioni di
       prima si sono perse) con 1 giro e un tempo che sta fra il minimo del
       controller e il tempo passato dall'Avvia: è un giro fatto dopo il verde
       (`dopoZero`).

     Evento "auto": {d (i 13 byte decodificati), at, contati (giri validi),
     scartati, nuovoRif (questo dato fa da nuovo punto di partenza), base (con
     nuovoRif: i giri validi da cui si riparte; 0 col giro `dopoZero`), rientrati
     (null, oppure {contati, scartati}: il dongle ha consegnato adesso il numero
     di giri già contati o già scartati dal loro tempo), giro (null, oppure
     {n, cnt, why, trattenuto, tardi, sosta, dopoZero} con why = null | "Stop" |
     "Pause" | "Resume")}. */
  Sessione.prototype._auto = function (f) {
    var d = decodeCar(f);                  // l'ID da 1 a 24 l'ha già controllato `taglia`
    var now = Date.now();
    var c = this.auto[d.id];
    if (!c) { c = { raw: undefined, discard: 0, resumePending: false, ant: 0, att: 0, cnt: undefined, sosta: false, sostaDaPrima: false, zero: false }; this.auto[d.id] = c; }
    /* In Stop e in Pausa il controller frena e nel byte 7 manda 0 (con l'auto
       collegata, 80h). Se dopo un po' manda ancora potenza, lo stato non gli è
       arrivato: è proprio il caso «ho premuto Pausa e le auto vanno», e qui si
       vede dal PC. Una riga nel registro, una volta per auto e per fermata. Con il
       modulo Power Amplifier il byte 7 segue il grilletto anche da fermo, e dal PC
       non si distingue: la riga lo dice, invece di tacere per tutti. */
    if (HALTED.has(this.st) && d.connected && d.power > 0 && now - this.blockedSince > T.HALT_CHECK_MS &&
        c.fermoAvvisato !== this.blockedSince) {
      c.fermoAvvisato = this.blockedSince;
      this._log(this.t("logNotHalted", { id: d.id, p: d.power }));
    }
    /* subito dopo la ripresa da una pausa vera (non più corta della tolleranza) */
    var ripresa = !!c.resumePending && (now - this.resumeAt <= T.RESUME_MS);
    if (!ripresa) c.resumePending = false;
    var resumeHit = ripresa && (this.resumeAt - this.pausaDa >= T.GRACE_PAUSE_MS);
    /* da fermi, passata la tolleranza (più lunga in Pausa: vedi sopra) */
    var fermo = HALTED.has(this.st) &&
      (this.st === ST.PAUSE ? now - this.blockedSince >= T.GRACE_PAUSE_MS : now - this.blockedSince > T.GRACE_MS);
    var giro = null, nuovoRif = false, base = null, rientrati = null;
    if (c.raw === undefined || d.laps < c.raw) {
      var zero = c.zero && c.raw === undefined; c.zero = false;
      var el = now - this.garaAt;
      c.raw = d.laps; c.discard = 0; c.ant = 0; c.att = 0; nuovoRif = true;
      if (zero && d.laps === 1 && d.cnt >= CNT_MIN && el >= T.GARA_MIN_MS && d.cnt * 10 <= el + 200 && !HALTED.has(this.st)) {
        /* il giro fatto dopo il verde, arrivato col primo dato (vedi sopra) */
        base = 0; c.sosta = false; c.sostaDaPrima = false;
        giro = { n: 1, cnt: d.cnt, why: null, dopoZero: true };
      } else base = c.raw;
    } else if (d.laps > c.raw) {
      c.zero = false;
      var delta = d.laps - c.raw; c.raw = d.laps;
      /* prima i giri che il dongle tratteneva: già contati, o già scartati */
      var x = Math.min(delta, c.ant); c.ant -= x; delta -= x;
      var y = Math.min(delta, c.att); c.att -= y; c.discard += y; delta -= y;
      if (x || y) rientrati = { contati: x, scartati: y };
      if (delta > 0) {
        var why = null, tardi = false;
        if (fermo) why = this.st === ST.STOP ? "Stop" : "Pause";
        else if (resumeHit) {
          /* un giro solo, col tempo identico a quello visto per tutta la pausa:
             il dongle lo tratteneva e non si poteva vedere (vedi sopra) */
          if (delta === 1 && c.cnt !== undefined && d.cnt === c.cnt && d.cnt >= CNT_MIN) tardi = true;
          else why = "Resume";
        }
        if (why) c.discard += delta;
        giro = { n: why ? null : c.raw - c.discard + c.ant, cnt: d.cnt, why: why };
        if (tardi) { giro.trattenuto = true; giro.tardi = true; }
        /* la sosta sta nel primo giro chiuso DOPO la ripresa: non in uno
           arrivato entro la tolleranza dall'inizio della pausa (pausa corta),
           a meno che aspetti ancora la sosta di una pausa di prima */
        else if (!why && c.sosta && (c.sostaDaPrima || HALTED.has(this.st) || now - this.pausaDa >= T.GRACE_PAUSE_MS)) {
          giro.sosta = true; c.sosta = false; c.sostaDaPrima = false;
        }
      }
    } else {
      c.zero = false;
      if (this.st === ST.PAUSE && c.cnt !== undefined && d.cnt > 0 && d.cnt !== c.cnt) {
        /* in pausa, un tempo nuovo con lo stesso numero: il dongle lo trattiene */
        if (fermo) { c.att++; giro = { n: null, cnt: d.cnt, why: "Pause", trattenuto: true }; }
        else {
          c.ant++; giro = { n: c.raw - c.discard + c.ant, cnt: d.cnt, why: null, trattenuto: true };
          /* una sosta ancora da segnare, qui in pausa, è quella di una pausa
             di PRIMA (nessun giro dalla ripresa): questo giro la contiene */
          if (c.sosta) { giro.sosta = true; c.sosta = false; c.sostaDaPrima = false; }
        }
      }
    }
    c.cnt = d.cnt;
    this.emit("auto", { d: d, at: now, contati: c.raw - c.discard + c.ant, scartati: c.discard + c.att,
                        nuovoRif: nuovoRif, base: base, rientrati: rientrati, giro: giro });
  };

  var OXIGEN = {
    VID: VID, PID: PID, ST: ST, KEY_OF: KEY_OF, RUNNING: RUNNING, HALTED: HALTED, T: T, CNT_MIN: CNT_MIN,
    ID_MIN: ID_MIN, ID_MAX: ID_MAX, CMD: CMD, QUEUE_MAX: QUEUE_MAX,
    fattore: fattore, vecchio: vecchio, versioneDato: versioneDato,
    buildFrame: buildFrame, parse: parse, taglia: taglia, decodeCar: decodeCar, hex: hex, limKey: limKey,
    Sessione: Sessione
  };
  global.OXIGEN = OXIGEN;
  if (typeof module !== "undefined" && module.exports) module.exports = OXIGEN;
})(typeof window !== "undefined" ? window : globalThis);

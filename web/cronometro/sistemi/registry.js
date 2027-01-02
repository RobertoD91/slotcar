/* sistemi/registry.js — il contratto fra il cronometro e le piste.
 *
 * Un "sistema" e' il pezzo che parla con una pista e traduce quello che dice in
 * eventi normalizzati, gli stessi per tutti (vedi race.js). Il motore di gara
 * non sa se dall'altra parte c'e' un DS200, una power base Ninco, un dongle
 * oXigen o il simulatore: vede solo eventi.
 *
 * (Il nome scontato per questo ruolo sarebbe "driver", ma qui "guidatore" e'
 * gia' una persona in carne e ossa e si farebbe confusione. Quindi: sistema.)
 *
 * I tre sistemi veri NON sono simmetrici, ed e' il motivo per cui esistono le
 * caps: ognuno dichiara cosa sa fare e l'interfaccia si adatta.
 *
 *              tempo giro   posizione   benzina   pit/batteria   stato gara   comandi
 *   DS200/300     dato       calcolata     no          no         annunciato     no
 *   Ninco       differenza     data        si       pit indiretto   dedotto      no
 *   oXigen      telemetria   calcolata     no          si         deciso da noi  si
 *   simulatore     dato       calcolata     no          no         deciso da noi si
 *
 * Un sistema espone:
 *   id, caps
 *   connect()      Promise — apre la porta / avvia
 *   disconnect()   Promise
 *   command(cmd, ctx)
 *                  solo se caps.control: 'start' | 'pause' | 'resume' | 'stop' |
 *                  'reset' | 'halt'. Torna false se adesso non lo può eseguire.
 *                  `ctx` è facoltativo: {serie: true} quando è aperta una gara
 *                  a manche (lo dice l'interfaccia: il sistema non sa in che
 *                  modalità si corre). Lì le auto ripartono da dove si fermano,
 *                  e un passaggio perso è un giro intero: oXigen, dopo una
 *                  'pause' con `serie`, conta anche il passaggio in frenata
 *                  arrivato oltre la sua tolleranza (vedi sistemi/oxigen.js).
 *                  Chi non ne ha bisogno lo ignora.
 *                  'halt' lo manda la gara a manche allo scadere: ferma le auto
 *                  dove sono, senza annunciare niente al motore (lo scadere l'ha
 *                  visto lui) e senza azzerare; chi non lo sa fare torna false.
 *                  Dopo un 'halt' non c'è una gara da interrompere: Disconnetti
 *                  fra una manche e l'altra non manda 'aborted', e 'pause' e
 *                  'resume' tornano false fino al 'start' dopo (un Riprendi
 *                  farebbe ripartire le auto fra due manche). Il 'start' dopo
 *                  un 'halt' riparte da dove le auto sono, se nel frattempo non
 *                  ci si è scollegati: dopo Disconnetti e Connetti la
 *                  simulazione è un'istanza nuova (le auto finte ripartono
 *                  dalla griglia), e oXigen riparte in gara libera (le auto si
 *                  possono guidare finché non arriva un comando). Lì il conto
 *                  della manche dopo non regge più: l'interfaccia lo segna
 *                  (race.segnaIncerta).
 *                  ⭐ A ogni partenza ('start', dopo il verde se c'è il semaforo)
 *                  il sistema riconta i giri da 1: la gara a manche li rinumera
 *                  sulla sua serie (oXigen li conta dal verde: con «Fra le
 *                  manche: Pausa» il dongle non azzera e il punto di partenza è
 *                  quello del verde, con «Stop» azzera anche il dongle; la
 *                  simulazione conta dall'ultima partenza). Un sistema che non
 *                  lo facesse vedrebbe i giri sommati due volte.
 *   pronto()       facoltativo, solo se caps.control: false quando i comandi
 *                  adesso non arriverebbero alla pista (oXigen: dongle non
 *                  agganciato). Pausa e Riprendi allora non cambiano il motore.
 *   aggiorna(opts) facoltativo: le opzioni cambiate a sistema collegato, nella
 *                  stessa forma di create() ({values, cars, posti}: i valori
 *                  delle opzioni, quanti guidatori e quali posti). L'interfaccia
 *                  la chiama a ogni opzione cambiata e a ogni guidatore
 *                  aggiunto o tolto dall'elenco (non per uno che il motore
 *                  ricrea da sé perché la pista ne parla). Il sistema prende
 *                  ogni opzione da quando la sua definizione dice (`vale`, più
 *                  sotto) e in quel momento: fino alla 0.9.0 le opzioni si
 *                  leggevano solo nel costruttore, e una scelta fatta a
 *                  sistema collegato valeva dal collegamento dopo, senza che
 *                  nessuno lo dicesse. Chi non ce l'ha ha solo opzioni che
 *                  valgono dal collegamento dopo, o che legge da sé ogni volta
 *                  (il fattore di oXigen). Lo controlla race.test.js.
 *   subito()       facoltativo, solo se caps.control: manda adesso quello che
 *                  l'ultimo comando ha cambiato, senza aspettare i timer del
 *                  sistema. Lo chiama la pagina che va in secondo piano, dopo
 *                  la pausa automatica della gara a manche: lì il browser
 *                  rallenta i timer, e la pausa deve arrivare alle auto dentro
 *                  il gestore. Chi manda già tutto dentro command() non ce l'ha.
 *   on/off/emit    'event'  → evento normalizzato per il motore. Un giro
 *                             ({type:'lap', slot, laps, lapMs}) può portare
 *                             `senzaTempo: true`: il giro conta, ma il sistema sa
 *                             che un tempo che valga non c'è (oXigen, il primo
 *                             giro dopo una pausa: il tempo del controller
 *                             contiene la sosta). Il motore allora non gli dà un
 *                             tempo, nemmeno di ripiego. In più, solo
 *                             per l'interfaccia (il motore lo ignora),
 *                             {type:'semaforo', luci, accese}: quante luci del
 *                             semaforo sono accese. Lo manda chi il via lo dà da
 *                             sé (sistemi/semaforo.js) e il DS200, che mostra le
 *                             fasi della centralina. L'ESITO — via o annullo —
 *                             non è un evento: è lo stato del motore che esce
 *                             da «Pronti…» (verso «In gara» = via).
 *                             {type:'state', state:'aborted', perso:true}: la
 *                             gara si è interrotta perché il collegamento si è
 *                             perso da solo (le auto possono essersi mosse:
 *                             la gara a manche segna i totali come stima)
 *                  'status' → {state, detail, detailKey?, detailParams?,
 *                              noteKey?, noteParams?} per lo stato accanto a
 *                              «Connetti»: detailKey/noteKey sono chiavi di
 *                              traduzione, la nota è un avviso più lungo
 *                  'raw'    → testo grezzo, per il registro
 *
 * Le opzioni (`options`): {id, labelKey, type, dflt, …}, e `vale`, da quando
 * vale un'opzione cambiata a sistema collegato:
 *   (nessuno)      subito: nel momento in cui serve (il semaforo al prossimo
 *                  «Via!», «A fine gara» al prossimo Stop). Il sistema ha
 *                  `aggiorna`, oppure la legge ogni volta che gli serve;
 *   "gara"         dalla prossima gara (la simulazione: seme e velocità; la gara
 *                  in corso, e una serie di manche, resta com'è; Disconnetti e
 *                  Connetti però fanno un sistema nuovo, che le prende subito);
 *   "collegamento" dal prossimo collegamento (il baud del DS200, l'indirizzo
 *                  del ponte: aprono la porta).
 * Accanto a un'opzione con `vale` l'interfaccia scrive da quando vale
 * (`opt.vale.<vale>`), invece di lasciare l'utente a indovinare. Un'opzione
 * che vale subito ma in un momento che non è ovvio può dirlo con `valeKey`
 * (una chiave sua, scritta nello stesso posto: oXigen, «Fra le manche», «dal
 * prossimo scadere»).
 *
 * Nella definizione, oltre a caps e opzioni, un sistema può dichiarare:
 *   postiNotaKey  una riga accanto ai guidatori, quando è il sistema scelto (la
 *             simulazione: a gara iniziata chi togli esce subito, chi aggiungi
 *             corre dalla gara dopo)
 *   fiducia   la targhetta di stato: ok, untested, … (le classi di ui.css), oppure
 *             beta = classe partial col testo «beta», come nell'indice: provato
 *             poco, va, ma non sappiamo ancora tutto
 *   help      {titleKey, items:[chiavi], noteKey}: cosa serve perché funzioni,
 *             mostrato in «Impostazioni», sotto il sistema, appena lo scegli
 *             («Connetti» sta nella barra dei comandi del tabellone)
 *   ctrlKey   due righe su cosa fanno i pulsanti di gara con quel sistema
 */
(function (global) {
  "use strict";

  var Emitter = (global.RACE && global.RACE.Emitter) ||
                (typeof require === "function" ? require("../race.js").Emitter : null);
  if (!Emitter) throw new Error("registry.js: serve race.js caricato prima");

  var STATUS = {
    OFF: "off",             // mai connesso / disconnesso
    CONNECTING: "connecting",
    ON: "on",
    /* Collegato, ma qualcosa non va e c'è da dirlo: il dongle oXigen che non
       risponde alla richiesta di versione, o che non è attivato. La porta resta
       aperta (una versione in ritardo rimette tutto a posto), quindi non è un
       errore che chiude il collegamento. */
    WARN: "warn",
    ERROR: "error"
  };

  /* Valori di riferimento: un sistema dichiara solo cio' che si discosta. */
  var CAPS_DEFAULT = {
    slotLabel: "car",   // 'lane' (corsia) | 'car' (auto): come si chiama il posto
    slots: 8,           // quanti posti gestisce la pista
    lapTime: false,     // fornisce il tempo sul giro
    /* Quanti decimali di secondo quel sistema puo' davvero giustificare.
       Non e' un vezzo grafico: il DS200 trasmette DIECIMILLESIMI (4), il Ninco
       manda MMSSCC cioe' centesimi (2), e oXigen centesimi via telemetria.
       Mostrarne quattro dove ne arrivano due sarebbe inventare due cifre. */
    timeDecimals: 2,
    position: false,    // fornisce la posizione in classifica
    fuel: false,
    pit: false,
    battery: false,
    raceState: false,   // annuncia partenza/pausa/fine
    control: false,     // accetta comandi di gara
    /* Il via lo dà il sistema, col semaforo: «Via!» va a lui e non al motore, e
       lui annuncia 'newrace' (auto ferme, si accendono le luci) e poi 'running'
       allo spegnimento. Serve a oXigen, dove prima del via le auto devono
       restare ferme davvero: se il motore partisse al click, cronometro e voce
       anticiperebbero il via di qualche secondo. La simulazione lo dichiara
       nell'istanza, solo se la sua tendina «Semaforo» non è su «Subito», e dalla
       0.9.1 lo cambia anche a simulazione collegata, con `setCaps` (evento
       'caps'), quando cambia la scelta (`aggiorna`): l'interfaccia lo deve
       sapere prima del tocco su «Via!». Con
       startSequence il sistema accetta anche 'stop' durante le luci: annulla la
       partenza. */
    startSequence: false,
    needsUserGesture: true  // l'apertura della porta va fatta da un click
  };

  /* ---- classe base --------------------------------------------------------- */
  function Sistema(def, opts) {
    Emitter.call(this);
    this.id = def.id;
    this.def = def;
    this.caps = Object.assign({}, CAPS_DEFAULT, def.caps || {});
    this.opts = opts || {};
    this.status = STATUS.OFF;
  }
  Sistema.prototype = Object.create(Emitter.prototype);
  Sistema.prototype.constructor = Sistema;

  Sistema.prototype.setStatus = function (state, detail, extra) {
    this.status = state;
    this.emit("status", Object.assign({ state: state, detail: detail || null }, extra || {}));
  };
  /* Alcune cose si sanno solo dopo esserci collegati: il DS200 e il DS300
     parlano lo stesso protocollo ma gestiscono 2 corsie contro 8, e chi dei due
     sia lo dice ogni frame. Quindi le caps possono cambiare a collegamento
     fatto, e l'interfaccia deve accorgersene. */
  Sistema.prototype.setCaps = function (patch) {
    var cambiato = false, k;
    for (k in patch) if (this.caps[k] !== patch[k]) { this.caps[k] = patch[k]; cambiato = true; }
    if (cambiato) this.emit("caps", this.caps);
    return cambiato;
  };
  /* Scorciatoia usata dalle implementazioni per mandare un evento al motore. */
  Sistema.prototype.send = function (ev) { this.emit("event", ev); };
  Sistema.prototype.raw = function (text) { this.emit("raw", text); };

  Sistema.prototype.connect = function () { return Promise.resolve(); };
  Sistema.prototype.disconnect = function () { return Promise.resolve(); };
  Sistema.prototype.command = function () { return false; };

  /* ---- registro ------------------------------------------------------------ */
  var defs = [];
  var byId = Object.create(null);

  /* def = {id, labelKey, descKey, bus, caps, create(opts)->Sistema} */
  function register(def) {
    if (!def || !def.id || typeof def.create !== "function") {
      throw new Error("registry: definizione di sistema incompleta");
    }
    if (byId[def.id]) throw new Error("registry: sistema gia' registrato: " + def.id);
    def.caps = Object.assign({}, CAPS_DEFAULT, def.caps || {});
    byId[def.id] = def;
    defs.push(def);
    return def;
  }

  function list() { return defs.slice(); }
  function get(id) { return byId[id] || null; }

  /* Un sistema e' utilizzabile solo se il browser ha il bus che gli serve.
     Serve a spiegare all'utente PERCHE' una voce e' grigia, invece di lasciarlo
     davanti a un errore quando clicca. */
  function available(def) {
    if (!def) return false;
    if (def.bus === "serial") return typeof navigator !== "undefined" && "serial" in navigator;
    if (def.bus === "bluetooth") return typeof navigator !== "undefined" && "bluetooth" in navigator;
    /* Il dongle oXigen: Web Serial su computer, WebUSB su Android, attraverso
       ../seriale.js. Safari su iPhone e iPad non ha né l'uno né l'altro: lì
       c'è solo se la pagina la serve un dispositivo che le dà la porta. */
    if (def.bus === "dongle") return !!(global.Seriale && global.Seriale.via);
    return true;
  }

  /* ⭐ Quali sistemi mostrare nel menu, dal parametro `sistemi` dell'indirizzo:
   *   cronometro/?sistemi=oxigen          solo oXigen (ed è già scelto)
   *   cronometro/?sistemi=oxigen,sim      oXigen e la simulazione
   * Serve a un dispositivo che serve il sito: apre il cronometro limitato ai
   * sistemi che offre, invece di proporre cavi e Bluetooth che da lì non possono
   * funzionare. Senza parametro il menu ha tutto, come sempre.
   *
   * Funzione pura (si prova da node): `testo` è il valore del parametro, o null
   * se non c'è; `ids` gli id conosciuti, per i test (di norma quelli registrati).
   * Torna {elenco, ignoti}: `elenco` gli id da mostrare, nell'ordine del
   * registro e non in quello dell'indirizzo, oppure null = nessun filtro;
   * `ignoti` i nomi chiesti che non sono sistemi, da dire nel registro.
   * ⚠️ Se non resta nessun nome valido (`?sistemi=`, `?sistemi=pippo`) il filtro
   * non vale: un menu vuoto lascerebbe la pagina senza niente da collegare. */
  function ammessi(testo, ids) {
    var noti = ids || defs.map(function (d) { return d.id; });
    if (testo == null) return { elenco: null, ignoti: [] };
    /* Virgole e spazi: URLSearchParams trasforma un «+» in spazio. */
    var chiesti = String(testo).toLowerCase().split(/[\s,;]+/).filter(Boolean);
    var ignoti = [];
    chiesti.forEach(function (x) {
      if (noti.indexOf(x) < 0 && ignoti.indexOf(x) < 0) ignoti.push(x);
    });
    var elenco = noti.filter(function (id) { return chiesti.indexOf(id) >= 0; });
    return { elenco: elenco.length ? elenco : null, ignoti: ignoti };
  }

  function create(id, opts) {
    var def = get(id);
    if (!def) throw new Error("registry: sistema sconosciuto: " + id);
    return def.create(opts || {});
  }

  /* Chi comanda la gara. Se il sistema accetta comandi, comanda l'applicazione
     e lui esegue (simulatore, oXigen). Se non li accetta ma annuncia lo stato,
     comanda lui e noi registriamo (DS200/DS300). Se non fa ne' l'uno ne'
     l'altro, comanda l'applicazione perche' non c'e' nessun altro (Ninco). */
  function authority(caps) {
    if (!caps) return "app";
    if (caps.control) return "app";
    return caps.raceState ? "sistema" : "app";
  }

  var SISTEMI = {
    Sistema: Sistema,
    STATUS: STATUS,
    CAPS_DEFAULT: CAPS_DEFAULT,
    register: register, list: list, get: get, create: create,
    available: available, authority: authority, ammessi: ammessi
  };

  global.SISTEMI = SISTEMI;
  if (typeof module !== "undefined" && module.exports) module.exports = SISTEMI;
})(typeof window !== "undefined" ? window : globalThis);

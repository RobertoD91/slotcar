/* app.js — l'interfaccia del Cronometro web.
 *
 * Qui dentro c'e' SOLO interfaccia: leggere i controlli, disegnare, parlare.
 * Le regole di gara stanno in race.js, il dialogo con la pista nei sistemi
 * (sistemi/*.js). Se ti trovi a scrivere una regola qui, e' nel posto sbagliato.
 */
(function () {
  "use strict";

  var APP_VERSION = "0.11.0";
  var LS = { nomi: "cronometro.nomi", cfg: "cronometro.cfg", serieDs: "cronometro.serieDs" };

  var $ = function (id) { return document.getElementById(id); };
  var t = function (k, p) { return I18N.t(k, p); };

  var els = {
    lang: $("lang"), tts: $("tts"), snd: $("snd"),
    annunci: $("annunci"), voceBox: $("voceBox"), suoniBox: $("suoniBox"),
    voceQuali: $("voceQuali"), voceProva: $("voceProva"),
    sys: $("sys"), sysDesc: $("sysDesc"), mode: $("mode"), laps: $("laps"),
    lapsFld: $("lapsFld"), connect: $("connect"), sysOpts: $("sysOpts"),
    sysState: $("sysState"), sysNote: $("sysNote"), sysHelp: $("sysHelp"), sysBadge: $("sysBadge"),
    modeFld: $("modeFld"), progVal: $("progVal"), modeHint: $("modeHint"), modeDesc: $("modeDesc"),
    mancheN: $("mancheN"), mancheMin: $("mancheMin"), intervalloMin: $("intervalloMin"),
    intervalloFld: $("intervalloFld"), mancheSum: $("mancheSum"), mancheNote: $("mancheNote"),
    roster: $("roster"), addDriver: $("addDriver"), slotNote: $("slotNote"), postiNota: $("postiNota"),
    ctrlNote: $("ctrlNote"), raceNote: $("raceNote"),
    clock: $("clock"), stateVal: $("stateVal"), bestVal: $("bestVal"), targetVal: $("targetVal"),
    targetLbl: $("targetLbl"), guida: $("guida"), stateBox: $("stateBox"), bestBox: $("bestBox"),
    start: $("start"), pause: $("pause"), stop: $("stop"), reset: $("reset"), csv: $("csv"),
    board: $("board"), boardEmpty: $("boardEmpty"),
    bestWho: $("bestWho"), toGo: $("toGo"),
    race: $("race"), testata: $("cima"), dock: $("dock"), tbwrap: $("tbwrap"),
    testa: document.querySelector("#race .testa"), boardTable: document.querySelector("#race table.board"),
    boardHead: document.querySelector("#race table.board thead"), boardHeadRow: $("boardHead"),
    clockFace: $("clockFace"), luci: $("luci"),
    clockLbl: $("clockLbl"), semLbl: $("semLbl"), semProg: $("semProg"), semSr: $("semSr"),
    log: $("log"), clearLog: $("clearLog"), install: $("install"), appver: $("appver"),
    upd: $("upd"),
    /* le due viste: tabellone e impostazioni (vedi «le due viste», più sotto) */
    vistaTab: $("vistaTab"), vistaImp: $("vistaImp"), impNav: $("impNav"), impPannelli: $("impPannelli"),
    titoloTab: $("titoloTab"), impTitolo: $("impTitolo"),
    garaBar: $("garaBar"), gbStato: $("gbStato"), gbTempo: $("gbTempo"), gbGuida: $("gbGuida"),
    gbG1: $("gbG1"), gbG2: $("gbG2"), gbSr: $("gbSr"), gbTorna: $("gbTorna"),
    gbPause: $("gbPause"), gbStop: $("gbStop"), gbNota: $("gbNota"),
    invito: $("invito"), invConnetti: $("invConnetti"), invPista: $("invPista"), invConn: $("invConn"), invVia: $("invVia"),
    invRPista: $("invRPista"), invRGara: $("invRGara"), invRSem: $("invRSem"), invRSemRiga: $("invRSemRiga"), invRDrv: $("invRDrv"),
    sumPista: $("sumPista"), sumGara: $("sumGara"), sumGuidatori: $("sumGuidatori"), sumVoce: $("sumVoce"), sumRegistro: $("sumRegistro"),
    connect2: $("connect2"), sysState2: $("sysState2"), sysNote2: $("sysNote2"), sysLock: $("sysLock"), garaLock: $("garaLock"),
    sysOptsBox: $("sysOptsBox"), garaOpts: $("garaOpts"), garaSem: $("garaSem"), semBox: $("semBox"),
    tts2: $("tts2"), snd2: $("snd2"), copyLog: $("copyLog"), saveLog: $("saveLog"), logEsito: $("logEsito")
  };

  /* ---- memoria locale ------------------------------------------------------ */
  function load(key, dflt) {
    try { return JSON.parse(localStorage.getItem(key)) || dflt; } catch (e) { return dflt; }
  }
  function save(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {}
  }
  /* ⭐ Le preferenze salvate si leggono CAMPO PER CAMPO, e ognuno passa solo con
     la forma che la pagina stessa ci scrive (un testo, un numero, un elenco di
     posti, un sì o no): altrimenti vale quello di serie, e il registro dice quali
     campi sono stati buttati (`cfgStorti`). Fino alla 0.10.0 si prendevano così
     com'erano (`Object.assign`), e un `cronometro.cfg` scritto a mano o rovinato
     fermava la pagina con ogni sistema: un oggetto col suo `toString` che non è
     una funzione (`"manche":{"n":{"toString":1}}`, `"mode":{…}`) lancia appena lo
     si converte in testo o in numero, qui in cima o disegnando un campo; un
     elenco di posti che non è un elenco non ha `map`; e in modo stretto
     un'opzione su un numero (`"opts":5`) lancia alla prima scrittura. Un valore
     buono resta com'era, intero: chi ha salvato le sue scelte non perde niente.
     Le opzioni dei sistemi passano anche da `valoriOpzioni`, che le confronta
     con la loro definizione. */
  var cfgStorti = [];
  function oggetto(x) { return !!x && typeof x === "object" && !Array.isArray(x); }
  function posto(x) {
    var v = typeof x === "number" || typeof x === "string" ? Number(x) : NaN;
    return Number.isInteger(v) && v >= 1 && v <= 999 ? v : null;
  }
  function normaCfg(x) {
    x = oggetto(x) ? x : {};
    var storti = [];
    var prendi = function (k, buono, dflt) {
      if (!(k in x) || x[k] === undefined) return dflt;
      if (buono(x[k])) return x[k];
      storti.push(k);
      return dflt;
    };
    var testo = function (v) { return typeof v === "string"; };
    var c = {
      sys: prendi("sys", testo, "sim"),
      mode: prendi("mode", testo, "pratica"),
      /* i giri: un intero da 1 in su (anche scritto come testo, come i posti) */
      laps: Number(prendi("laps", function (v) {
        var n = typeof v === "number" || typeof v === "string" ? Number(v) : NaN;
        return Number.isInteger(n) && n >= 1;
      }, 20)),
      tts: prendi("tts", function (v) { return typeof v === "boolean"; }, false),
      suoni: prendi("suoni", function (v) { return typeof v === "boolean"; }, true),
      slots: [1, 2, 3, 4],
      opts: {},                           // opzioni per sistema: { sim:{seed,speed}, ... }
      aiuto: {}
    };
    /* i posti: un elenco, coi soli numeri interi (anche scritti come testo),
       senza doppioni; un elenco vuoto resta vuoto (si possono togliere tutti) */
    if ("slots" in x) {
      if (Array.isArray(x.slots)) {
        var visti = {};
        c.slots = x.slots.map(posto).filter(function (n) {
          if (n == null || visti[n]) return false;
          return (visti[n] = true);
        });
        if (c.slots.length !== x.slots.length) storti.push("slots");
      } else storti.push("slots");
    }
    /* le opzioni: un oggetto per sistema; i valori li guarda `valoriOpzioni` */
    if ("opts" in x) {
      if (oggetto(x.opts)) Object.keys(x.opts).forEach(function (id) {
        if (oggetto(x.opts[id])) c.opts[id] = Object.assign({}, x.opts[id]);
        else storti.push("opts." + id);
      });
      else storti.push("opts");
    }
    /* il riquadro «Perché il dongle veda il controller», aperto o chiuso */
    if ("aiuto" in x) {
      if (oggetto(x.aiuto)) Object.keys(x.aiuto).forEach(function (id) {
        if (typeof x.aiuto[id] === "boolean") c.aiuto[id] = x.aiuto[id];
      });
      else storti.push("aiuto");
    }
    /* voce e suoni di gara: le chiavi conosciute, un sì o no ciascuna (e «quali»);
       una chiave che manca prende il predefinito (vedi VOCE_DFLT più sotto) */
    ["voce", "suoniGara"].forEach(function (k) {
      if (!(k in x)) return;
      if (!oggetto(x[k])) { storti.push(k); return; }
      c[k] = {};
      Object.keys(x[k]).forEach(function (q) {
        var v = x[k][q];
        if (typeof v === "boolean" || (k === "voce" && q === "quali" && typeof v === "string")) c[k][q] = v;
        else storti.push(k + "." + q);
      });
    });
    /* La gara a manche (manche.js): quante manche, quanto dura ognuna e
       l'intervallo, passati per le regole del motore (valori fuori dai limiti →
       quelli di serie). Senza manche.js la modalità non c'è, e nemmeno questo. */
    c.manche = RACE.MANCHE ? RACE.MANCHE.norma(x.manche) : null;
    if ("manche" in x && RACE.MANCHE && (!oggetto(x.manche) || ["n", "durataMs", "intervalloMs"].some(function (k) {
      var v = x.manche[k];
      return v != null && typeof v !== "number" && typeof v !== "string";
    }))) storti.push("manche");
    /* la serie della centralina: la normalizza il suo modulo, più sotto */
    if ("serieDs" in x) c.serieDs = x.serieDs;
    cfgStorti = storti;
    return c;
  }
  /* I nomi dei guidatori: posto → testo; un nome che non è un testo si butta. */
  function normaNomi(x) {
    var n = {};
    if (!oggetto(x)) { if (x != null) cfgStorti.push("nomi"); return n; }
    Object.keys(x).forEach(function (k) {
      if (typeof x[k] === "string") n[k] = x[k];
      else cfgStorti.push("nomi." + k);
    });
    return n;
  }
  /* Dentro un try, come la nascita della serie: questo codice gira prima di
     tutto il resto. Se la normalizzazione stessa lanciasse, le preferenze di
     serie (e il registro lo dice). */
  var cfg, nomi, cfgGuasta = null;
  try { cfg = normaCfg(load(LS.cfg, {})); }
  catch (e) { cfgGuasta = String((e && e.message) || e); cfg = normaCfg({}); }
  var cfgStortiCfg = cfgStorti;
  try { cfgStorti = []; nomi = normaNomi(load(LS.nomi, {})); }   // { "1": "Roberto", ... }
  catch (e) { cfgGuasta = String((e && e.message) || e); nomi = {}; }
  cfgStorti = cfgStortiCfg.concat(cfgStorti);
  /* La serie a manche con la centralina DS (serie-ds.js): accesa o no, corsie e
     manche (null = predefinito). ⚠️ `window.SERIEDS`, non il nome nudo: senza il
     file un nome globale mai dichiarato fermerebbe la pagina. */
  /* Dentro un try, come la nascita della serie più sotto: questo codice gira
     prima di tutto il resto, e un'eccezione qui fermerebbe la pagina con ogni
     sistema. Se il modulo lancia, la serie non c'è per questa visita (lo dice il
     registro) e la preferenza salvata resta com'era. */
  var serieGuastaAllAvvio = null;
  if (window.SERIEDS) {
    try { cfg.serieDs = SERIEDS.norma(cfg.serieDs); }
    catch (e) { serieGuastaAllAvvio = String((e && e.message) || e); }
  } else cfg.serieDs = null;

  /* ⭐ Cosa dice la voce e cosa suona, parte per parte (il riquadro «Voce e
     suoni» nelle impostazioni). I predefiniti della voce sono gli annunci di
     prima, nome, giro, tempo, «giro veloce», chi passa in testa, via e fine, più
     «Ultimo giro» (dalla 0.8.1 acceso di serie: succede una volta per gara, e i
     due rintocchi della campana da soli non dicono di chi è) e, nella gara a
     manche, «Un minuto» (0.9.0: chi guida non guarda lo schermo). Dei suoni di gara
     il passaggio parte spento: con tante auto, un tic a ogni giro è rumore. Si
     salvano con le altre preferenze; una chiave che manca (una preferenza
     salvata da una versione di prima) prende il predefinito. */
  var VOCE_DFLT = { chi: true, giro: true, tempo: true, veloce: true, testa: true,
                    ultimo: true, minuto: true, gara: true, quali: "tutti" };
  var SUONI_DFLT = { passaggio: false, personale: true, record: true, ultimo: true, bandiera: true };
  cfg.voce = Object.assign({}, VOCE_DFLT, cfg.voce);
  cfg.suoniGara = Object.assign({}, SUONI_DFLT, cfg.suoniGara);
  if (cfg.voce.quali !== "veloci") cfg.voce.quali = "tutti";

  /* ---- gara e sistema ------------------------------------------------------ */
  var race = new RACE.Race({ mode: cfg.mode, targetLaps: cfg.laps, manche: cfg.manche });
  var sistema = null;
  var caps = SISTEMI.CAPS_DEFAULT;
  /* La serie della centralina (serie-ds.js; null senza il file): accanto al
     motore, ascolta gli stessi eventi del sistema DS e non tocca né il motore né
     la rosa. Il nome `serieDs` e non `serie`: qui «serie» è già la gara a manche
     del motore (serieAperta, race.serie). Ogni chiamata passa da `sds` (la
     guardia, nella sezione «la serie della centralina»). */
  var serieDs = null;
  if (window.SERIEDS && !serieGuastaAllAvvio) {
    try {
      serieDs = new SERIEDS.Serie({
        race: race, cfg: cfg.serieDs, dati: caricaSerie(),
        iscritti: function () { return cfg.slots || []; },
        /* il nome della rosa, solo per chi nella rosa c'è: un guidatore tolto
           lascia il nome nella memoria dei nomi (`nomi`), e non deve tornare su
           una corsia della serie («Guidatore 4», non «Davide») */
        nomeDi: function (id) {
          var c = [].concat(cfg.slots || []).some(function (s) { return Number(s) === id; });
          return c ? String(nomi[id] || "").trim() || null : null;
        },
        maxCorsie: function () { return caps.slots; },
        segnaposto: function (id) { return t("serie.persona", { n: id }); },
        corsia: function (c) { return t("tbl.lane", { n: c }); },
        now: Date.now
      });
    } catch (e) { serieDs = null; serieGuastaAllAvvio = String((e && e.message) || e); }
  }

  /* ---- voce ---------------------------------------------------------------- */
  var ttsOk = "speechSynthesis" in window;
  /* ⭐ La voce si sceglie a OGNI FRASE: quella della lingua di adesso, presa
     dalla lista di voci di adesso. Fino alla 0.9.0 si sceglieva una volta,
     appena caricato questo file, quando la lingua della pagina non era ancora
     decisa (I18N.current vale «en» finché I18N.init(), in avvio(), non legge
     quella salvata). Se il browser aveva già le voci pronte (Safari quasi
     sempre; Chrome quando le ha già caricate, per esempio tornando sulla pagina
     nella stessa scheda) usciva una voce inglese, l'evento «voci cambiate» non
     arrivava più a correggerla, e la frase italiana la diceva lei: l'utente lo
     sentiva «a volte», tornando sulla pagina (30/12/2026). Scegliendo al
     momento di parlare non c'è più un prima e un dopo: niente lingua non ancora
     decisa, niente voce rimasta da una lista vecchia (i browser rifanno la
     lista, con oggetti nuovi, anche senza dirlo). Prima la voce della regione
     della pagina (`tag`, fr-FR, es-ES: il browser mette le voci di una lingua
     nel suo ordine, Safari spesso alfabetico, e fr-CA veniva prima di fr-FR),
     poi una qualunque della lingua. Se la lingua non ha voci, nessuna voce:
     resta `lang`, e sceglie il browser (vedi `speak`). */
  function voceDi(lang, tag) {
    var vs = speechSynthesis.getVoices() || [];
    var forma = function (x) { return String(x || "").replace("_", "-").toLowerCase(); };
    return vs.find(function (v) { return forma(v.lang) === forma(tag); }) ||
           vs.find(function (v) { return new RegExp("^" + lang + "[-_]", "i").test(v.lang); }) ||
           vs.find(function (v) { return (v.lang || "").toLowerCase().indexOf(lang) === 0; }) || null;
  }
  /* Le lingue per cui si è già detto nel registro che non c'è una voce. */
  var senzaVoce = {};
  /* Chrome comincia a caricare le voci alla prima domanda: si chiede subito, e
     alla prima frase saranno pronte. La risposta non serve. */
  if (ttsOk) speechSynthesis.getVoices();

  /* ⭐ Safari su iPhone e iPad (ipotesi da confermare sull'iPad, vedi CLAUDE.md):
     la sintesi vocale si accende solo con una frase pronunciata DENTRO un tocco,
     e vale per quella visita della pagina. Prima di allora, una frase chiesta
     fuori da un tocco viene buttata senza dire niente: nessun errore, nessun
     evento. Qui quasi tutto parla fuori da un tocco — «Via!» al verde del
     semaforo, i giri che arrivano dalla pista — e la voce torna accesa da sola
     alla riapertura, senza che nessuno la tocchi: la gara poteva restare muta
     fino alla prima Pausa. Allora al primo tocco qualunque (Connetti, Via!, …),
     con la voce accesa e il sintetizzatore fermo, si pronuncia una frase vuota e
     muta, che basta ad accenderla. Si riprova a ogni tocco finché il browser non
     dà un segno di vita (onstart/onend/onerror). Altrove è una frase vuota in
     più, una volta per pagina, che non si sente. */
  var voceViva = 0;          // ultimo segno di vita del sintetizzatore (Date.now())
  var voceRisponde = false;  // ne ha mai dato uno, in questa visita
  var voceAvvisata = false;  // «la voce non è partita» già scritto nel registro
  function segnoDiVita() { voceViva = Date.now(); voceRisponde = true; }
  function sbloccaVoce() {
    if (voceRisponde || !ttsOk || !els.tts.checked) return;
    if (speechSynthesis.speaking || speechSynthesis.pending) return;
    var u = new SpeechSynthesisUtterance("");
    u.volume = 0;
    u.onstart = u.onend = u.onerror = segnoDiVita;
    voceViva = Date.now();
    speechSynthesis.speak(u);
  }
  if (ttsOk) {
    /* In cattura, sul documento: arriva prima di chiunque altro, ancora dentro il
       tocco. `click` basta (su iPhone un tocco su un pulsante è un click). */
    document.addEventListener("click", sbloccaVoce, true);
    document.addEventListener("keydown", sbloccaVoce, true);
  }

  /* ---- suoni ---------------------------------------------------------------- */
  /* I bip del semaforo (suoni.js). Come la voce, l'audio il browser lo accende
     solo dentro un tocco: si sblocca in cattura sul documento, a ogni click,
     tasto e fine di un tocco, finché il contesto non è pronto (su iPhone e iPad
     si ferma da solo dopo una chiamata o lo schermo spento, e il tocco dopo lo
     riprende). La casella è già cambiata quando arriva il click: accenderla è un
     tocco che sblocca. Solo i tocchi VERI (`isTrusted`): un click da programma
     non accende l'audio, e chiedergli di farlo vorrebbe dire contare su una
     ripresa che non arriverà. */
  var suoniOk = !!(window.SUONI && SUONI.disponibile);
  function sbloccaSuoni(e) {
    if (e && !e.isTrusted) return;
    if (suoniOk && els.snd.checked && !SUONI.pronto()) SUONI.sblocca();
  }
  if (suoniOk) {
    ["click", "keydown", "touchend"].forEach(function (k) {
      document.addEventListener(k, sbloccaSuoni, true);
    });
  }
  /* Un suono che il browser tiene spento (nessun tocco ancora, o il contesto
     fermato dal sistema) si dice nel registro una volta per pagina: si
     ripeterebbe a ogni luce. */
  var suoniAvvisati = false;
  /* Torna true se il suono è partito davvero (chi parla dopo aspetta che finisca). */
  function suono(nome) {
    if (!suoniOk || !els.snd.checked) return false;
    if (SUONI.suona(nome)) return true;
    if (!suoniAvvisati) { suoniAvvisati = true; logga(t("snd.blocked")); }
    return false;
  }

  /* Il sintetizzatore che non dà più segni di vita: una frase la cui fine non
     arriva mai (può succedere quando il sistema interrompe l'audio a metà: una
     chiamata, un'altra app, lo schermo che si spegne). Da lì `speaking` e
     `pending` restano veri, la regola sulla coda qui sotto salta tutte le frasi
     e le urgenti si accodano dietro: silenzio. Le nostre frasi durano pochi
     secondi, quindi dopo 12 s senza un evento si svuota la coda e si riparte. */
  var VOCE_FERMA_MS = 12000;

  /* Gli errori della voce già scritti nel registro, per codice. Si scrivono una
     volta per pagina: un browser dove la sintesi non funziona (nessuna voce
     installata, l'audio occupato) dà lo stesso errore a OGNI frase, e il
     registro si riempiva di righe uguali che spingevano fuori quelle utili. */
  var erroriVoce = {};

  function speak(text, urgente) {
    if (!ttsOk || !els.tts.checked) return;
    var occupata = speechSynthesis.speaking || speechSynthesis.pending;
    if (occupata && Date.now() - voceViva > VOCE_FERMA_MS) {
      speechSynthesis.cancel();
      logga(t("tts.stuck"));
      occupata = false;
    }
    if (speechSynthesis.paused) speechSynthesis.resume();
    /* A simulazione accelerata gli eventi arrivano molto piu' in fretta di
       quanto si riesca a pronunciarli: se c'e' gia' coda si salta, altrimenti
       la voce resta indietro di minuti. Partenza e vincitore passano sempre. */
    if (!urgente && speechSynthesis.pending) return;
    var u = new SpeechSynthesisUtterance(text);
    u.lang = I18N.bcp47();
    /* Nessuna voce della lingua, con le voci già arrivate (una lista vuota vuol
       dire solo che non sono ancora pronte): parla quella che sceglie il
       browser, spesso inglese. È lo stesso sintomo della voce sbagliata, per
       un'altra ragione, e si dice nel registro una volta per lingua. */
    var v = voceDi(I18N.current, u.lang);
    if (v) u.voice = v;
    else if (!senzaVoce[u.lang] && speechSynthesis.getVoices().length) {
      senzaVoce[u.lang] = true;
      logga(t("tts.noVoice", { l: u.lang }));
    }
    u.rate = 1.05;
    u.onstart = u.onend = segnoDiVita;
    u.onerror = function (e) {
      segnoDiVita();
      /* «interrupted» e «canceled» li provochiamo noi (voce spenta, coda svuotata). */
      var err = e && e.error;
      if (!err || err === "interrupted" || err === "canceled" || erroriVoce[err]) return;
      erroriVoce[err] = true;
      logga(t("tts.error", { e: err }));
    };
    if (!occupata) voceViva = Date.now();
    speechSynthesis.speak(u);
    /* La frase buttata in silenzio (sopra): non c'è un evento da aspettare, ma
       si vede che non è successo niente. Lo si dice una volta, nel registro. */
    if (!voceRisponde && !voceAvvisata) {
      setTimeout(function () {
        if (voceRisponde || voceAvvisata || !els.tts.checked) return;
        if (speechSynthesis.speaking || speechSynthesis.pending) return;
        voceAvvisata = true;
        logga(t("tts.ignored"));
      }, 1500);
    }
  }

  function spokenTime(ms) {
    if (ms == null) return "";
    var m = Math.floor(ms / 60000), s = Math.floor(ms % 60000 / 1000);
    var cc = String(Math.floor(ms % 1000 / 10));
    if (cc.length < 2) cc = "0" + cc;
    var parts = [];
    if (m > 0) parts.push(t("time.min", { n: m }));
    parts.push(t("time.secAnd", { s: s, cc: cc }));
    return parts.join(" ");
  }

  /* Come si chiama un guidatore a voce e a video: il nome se c'e', altrimenti
     "Corsia 3" o "Auto 3" a seconda del sistema collegato. */
  function nomeDi(g) {
    var n = nomeProprio(g);
    if (n) return n;
    return t("slot." + (caps.slotLabel || "car")) + " " + g.slot;
  }
  /* Il nome scritto, se c'è: con la serie della centralina quello della persona
     che in questa manche sta in quella corsia (la rosa non cambia), altrimenti
     g.name. */
  function nomeProprio(g) {
    return sicura(function () {
      var x = serieDs.nome(g);
      if (x != null && typeof x !== "string") throw new Error("nome: " + typeof x);
      return x;
    }, g.name);
  }

  /* ---- registro ------------------------------------------------------------ */
  var logLines = [];
  function logga(s) {
    logLines.push(s);
    if (logLines.length > 400) logLines = logLines.slice(-300);
    els.log.textContent = logLines.join("\n");
    els.log.scrollTop = els.log.scrollHeight;
    riassuntoRegistro();
  }
  /* La riga di riassunto del registro nell'elenco delle sezioni. */
  function riassuntoRegistro() {
    var x = t(logLines.length === 1 ? "sum.log1" : "sum.log", { n: logLines.length, v: APP_VERSION });
    if (els.sumRegistro.textContent !== x) els.sumRegistro.textContent = x;
    /* il registro vuoto lo dice (il CSS lo scrive dove starebbero le righe) */
    els.log.setAttribute("data-vuoto", t("log.empty"));
    els.copyLog.disabled = els.saveLog.disabled = els.clearLog.disabled = !logLines.length;
  }

  /* ---- elenchi a tendina --------------------------------------------------- */
  /* ⚠️ Le bandierine sono coppie di "indicatori regionali": su Windows non
     esistono nel font di sistema e si vedono le due lettere. Va bene lo stesso —
     erano gia' due lettere prima — ma per questo resta anche il nome. */
  var BANDIERE = { it: "🇮🇹", en: "🇬🇧", es: "🇪🇸", fr: "🇫🇷", de: "🇩🇪" };
  var NOMI_LINGUA = { it: "Italiano", en: "English", es: "Español", fr: "Français", de: "Deutsch" };

  function fillLang() {
    els.lang.innerHTML = "";
    I18N.langs.forEach(function (l) {
      var o = document.createElement("option");
      o.value = l;
      o.textContent = (BANDIERE[l] || "") + " " + (NOMI_LINGUA[l] || l.toUpperCase());
      els.lang.appendChild(o);
    });
    els.lang.value = I18N.current;
  }

  /* ⭐ Solo alcuni sistemi: `?sistemi=oxigen` (o più nomi con la virgola) lascia
     nel menu solo quelli. Lo usa un dispositivo che serve il sito, per aprire il
     cronometro coi soli sistemi che offre; le regole stanno in
     SISTEMI.ammessi. Si legge una volta, dall'indirizzo, e NON si salva: non è
     una preferenza, è il posto da cui hai aperto la pagina (e resta nella
     ricarica e nella fascia «Aggiorna», che ricaricano lo stesso indirizzo). */
  var filtro = (function () {
    var testo = null;
    try { testo = new URLSearchParams(location.search).get("sistemi"); } catch (e) {}
    var f = SISTEMI.ammessi(testo);
    f.presente = testo != null;
    return f;
  })();

  function sistemiDelMenu() {
    var tutti = SISTEMI.list();
    if (!filtro.elenco) return tutti;
    return tutti.filter(function (d) { return filtro.elenco.indexOf(d.id) >= 0; });
  }

  /* Cosa dice il registro del filtro, una volta all'avvio: chi legge deve sapere
     perché il menu è corto, e un nome sbagliato non deve sparire in silenzio. */
  function registraFiltro() {
    if (filtro.ignoti.length) logga(t("sys.filter.unknown", { v: filtro.ignoti.join(", ") }));
    if (filtro.elenco) logga(t("sys.filter.on", { v: filtro.elenco.join(", ") }));
    else if (filtro.presente) logga(t("sys.filter.none"));
  }

  function fillSystems() {
    els.sys.innerHTML = "";
    var voci = sistemiDelMenu();
    voci.forEach(function (d) {
      var o = document.createElement("option");
      o.value = d.id;
      var ok = SISTEMI.available(d);
      o.textContent = t(d.labelKey) + (ok ? "" : " — " + t("sys.noBus"));
      o.disabled = !ok;
      els.sys.appendChild(o);
    });
    var wanted = SISTEMI.get(cfg.sys);
    var scelto;
    if (wanted && voci.indexOf(wanted) >= 0 && SISTEMI.available(wanted)) scelto = wanted;
    else if (!filtro.elenco) scelto = SISTEMI.get("sim");
    /* Col filtro la simulazione può non esserci: il primo che questo browser sa
       usare, altrimenti il primo e basta (grigio: «Connetti» resta spento e il
       menu dice perché). */
    else scelto = voci.find(function (d) { return SISTEMI.available(d); }) || voci[0];
    els.sys.value = scelto ? scelto.id : "";
  }

  /* Il sistema scelto si può usare in questo browser? Senza filtro c'è sempre
     almeno la simulazione; col filtro no. */
  function sceltoUsabile() { return SISTEMI.available(SISTEMI.get(els.sys.value)); }

  /* Le modalità del menu sono quelle che il motore conosce (RACE.MODES: la gara
     a manche c'è se c'è manche.js). Si rifà quando cambiano le caps e la
     lingua; quali si possono scegliere lo dice `aggiornaModalita`. */
  function fillModes() {
    els.mode.innerHTML = "";
    Object.keys(RACE.MODES).forEach(function (m) {
      var o = document.createElement("option");
      o.value = m;
      els.mode.appendChild(o);
    });
    aggiornaModalita();
    els.mode.value = race.mode;
  }
  /* Una modalità che chiede al sistema qualcosa che non ha (`serve`: la gara a
     manche vuole un sistema che fermi le auto allo scadere) resta nel menu,
     spenta, con scritto perché. Una modalità a più parti (`Serie`: la gara a
     manche) non si sceglie a gara in corso: un GP che diventa gara a manche a
     metà non finirebbe più (la serie nasce al via). Fra GP e pratica il menu
     resta com'era, anche a gara in corso. Si guarda a ogni cambio di stato. */
  function aggiornaModalita() {
    var inCorso = race.inCorso();
    Array.prototype.forEach.call(els.mode.options, function (o) {
      var def = RACE.MODES[o.value];
      var perche = def.serve && !caps[def.serve] ? "mode.needsControl" : def.Serie && inCorso ? "mode.notNow" : null;
      var testo = t("mode." + o.value) + (perche ? " — " + t(perche) : "");
      if (o.textContent !== testo) o.textContent = testo;
      o.disabled = !!perche;
    });
  }

  /* ---- guidatori ----------------------------------------------------------- */
  function applicaNomiSalvati() {
    race.guidatori.forEach(function (g) {
      if (g.name == null && nomi[g.slot]) g.name = nomi[g.slot];
    });
  }

  function renderRoster() {
    /* ⚠️ Qui l'elenco si ricostruisce da capo, e se stai scrivendo un nome la
       casella sotto le dita sparisce col fuoco dentro. Rinominare non passa piu'
       di qui (vedi race.rename), ma un'altra via resta aperta: se mentre scrivi
       arriva il giro di un posto ancora sconosciuto, il roster cambia davvero e
       ridisegnarlo e' giusto. Allora ci si ricorda dov'era il cursore. */
    var attivo = document.activeElement;
    var slotAttivo = null, sel = 0;
    if (attivo && attivo.tagName === "INPUT" && els.roster.contains(attivo)) {
      slotAttivo = attivo.dataset.slot;
      sel = attivo.selectionStart;
    }

    els.roster.innerHTML = "";
    race.guidatori.forEach(function (g) {
      var row = document.createElement("div");
      row.className = "slotrow";

      var num = document.createElement("span");
      num.className = "num";
      /* Il pallino col colore del posto, lo stesso della striscia nel tabellone. */
      var pallino = document.createElement("i");
      pallino.className = "pallino";
      pallino.setAttribute("data-c", String(((g.slot - 1) % 8 + 8) % 8 + 1));
      pallino.setAttribute("aria-hidden", "true");
      num.appendChild(pallino);
      num.appendChild(document.createTextNode(t("slot." + (caps.slotLabel || "car")) + " " + g.slot));

      var inp = document.createElement("input");
      inp.type = "text";
      inp.value = g.name || "";
      inp.placeholder = t("hdr.driver");
      inp.dataset.slot = g.slot;
      inp.setAttribute("aria-label", num.textContent);
      inp.addEventListener("input", function () {
        race.rename(g.slot, inp.value);
        nomi[g.slot] = inp.value;
        save(LS.nomi, nomi);
        renderBoard();
        renderSerieDs();          // i nomi del foglio della serie (il piano)
        renderRiassunti();
      });

      var del = document.createElement("button");
      del.className = "del";
      del.type = "button";
      del.textContent = t("setup.remove");
      del.addEventListener("click", function () {
        race.removeGuidatore(g.slot);
        salvaSlots();
        aggiornaSistema();
      });

      row.appendChild(num); row.appendChild(inp); row.appendChild(del);
      els.roster.appendChild(row);
    });
    renderLimite();
    renderRiassunti();

    if (slotAttivo != null) {
      var tornato = els.roster.querySelector('input[data-slot="' + slotAttivo + '"]');
      if (tornato) { tornato.focus(); try { tornato.setSelectionRange(sel, sel); } catch (e) {} }
    }
  }

  /* Anche il riquadro della serie: prima della prima manche il suo foglio è il
     piano, fatto con la rosa di adesso (chi c'è, quante corsie). */
  function salvaSlots() {
    cfg.slots = race.guidatori.map(function (g) { return g.slot; });
    save(LS.cfg, cfg);
    renderSerieDs();
  }

  els.addDriver.addEventListener("click", function () {
    if (race.guidatori.length >= limitePosti()) return;
    var n = 1;
    while (race.bySlot[n]) n++;
    race.guidatore(n);
    applicaNomiSalvati();
    salvaSlots();
    aggiornaSistema();
    renderRoster();
    renderBoard();
  });

  /* ---- classifica ---------------------------------------------------------- */
  /* Quanti decimali scrivere: lo dichiara il SISTEMA collegato, non l'interfaccia.
     Il DS200 manda diecimillesimi e li mostriamo; Ninco e oXigen mandano
     centesimi e mostrarne quattro sarebbe inventarne due. Il tempo trascorso,
     nella striscia, resta a due: e' un tempo di gara, non un tempo sul giro, e
     a distanza le cifre in piu' sono rumore. Anche la voce dice sempre i
     centesimi. */
  function dec() { return caps.timeDecimals == null ? 2 : caps.timeDecimals; }
  function tempo(ms) { return RACE.formatMs(ms, dec()); }

  /* Il distacco dal primo lo decide il motore (race.vista(): la regola è una
     regola di gara, e sta in race.js); qui si scrive soltanto, come sui
     tabelloni dei circuiti: «+2.3», «+1:02.3» (RACE.formatGap: un decimale,
     perché l'istante del passaggio è quello d'arrivo del dato), «+1 giro»,
     «+3 giri». In pratica il motore non lo dà: lì «+3 giri» vorrebbe dire solo
     «è entrato dopo». */
  function testoDistacco(d, riga, primo) {
    if (!d) return "";
    /* All'esito della gara a manche il distacco è in giri con la frazione
       («+0,9 giri»), e la frazione è una stima (`stimato`): un decimale, con la
       virgola della lingua. È la differenza fra i due totali COME SI VEDONO
       (troncati al decimo, vedi `decimo`): dalla differenza vera, arrotondata,
       uscivano «+0,0 giri» fra 26,0 e 25,9 e «+8,1» fra 100,4 e 92,4. */
    if (d.stimato) return t("gap.laps", { n: numero(Math.max(0, Math.round((decimo(primo.totale) - decimo(riga.totale)) * 10) / 10), 1) });
    if (d.giri != null) return d.giri === 1 ? t("gap.lap") : t("gap.laps", { n: d.giri });
    return RACE.formatGap(d.ms);
  }

  /* Un numero coi decimali della lingua («48,6» in italiano, «48.6» in
     inglese), senza separatore delle migliaia: a video e nel CSV. */
  var formati = Object.create(null);
  function numero(x, d) {
    var k = I18N.current + d;
    if (!formati[k]) formati[k] = new Intl.NumberFormat(I18N.bcp47(), { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: false });
    return formati[k].format(x);
  }
  /* Il totale della gara a manche con un decimale: troncato, non arrotondato,
     così la parte intera resta quella dei giri (47,96 è «47,9»: il 48° giro non
     è finito). */
  function decimo(x) { return Math.floor(x * 10 + 1e-6) / 10; }
  /* Minuti e secondi, arrotondati in su: «0:00» arriva esattamente allo
     scadere, non un secondo prima. */
  function mss(ms) {
    var s = Math.ceil(Math.max(0, ms) / 1000 - 1e-9);
    return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
  }

  /* ---- il tabellone: la classifica ------------------------------------------ */
  var esc = function (s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  };

  /* Le cifre di un tempo con gli zeri davanti a parte («0:0» di 0:07.23), che
     il CSS rimpicciolisce e smorza: l'occhio va subito ai secondi. Il testo
     della cella resta lo stesso, «0:07.23», come lo leggono i test, il CSV e il
     lettore di schermo. */
  function cifre(s) {
    var m = /^(-?0:0?)(\d.*)$/.exec(s);
    return m ? '<span class="zz">' + m[1] + "</span>" + esc(m[2]) : esc(s);
  }

  /* ⭐ Il giro appena arrivato si accende per un attimo nella classifica, così a
     due metri si vede DI CHI è il passaggio. La tabella si ridisegna da capo
     (anche dieci volte al secondo con la simulazione accelerata), quindi non
     basta un'animazione: si ricorda fino a quando ogni posto resta acceso, e lo
     si rimette a ogni ridisegno. Un ridisegno in più spegne l'ultimo. */
  var LAMPO_MS = 1200;
  var giriVisti = Object.create(null);    // posto → giri all'ultimo ridisegno
  var lampoFino = Object.create(null);    // posto → fino a quando resta acceso
  var lampoTimer = null;
  function lampoDopo(ms) {
    if (lampoTimer) return;
    lampoTimer = setTimeout(function () { lampoTimer = null; renderBoard(); }, ms);
  }
  /* Il giro che ha fatto il record personale di ognuno, come lo dice il motore
     (`best` nell'evento del giro: mai il primo giro). Giri e tempo insieme: dopo
     un Azzera i giri ripartono da zero, e il giro 3 della gara nuova non è il
     record del giro 3 di quella di prima. */
  var recordDi = Object.create(null);     // posto → {laps, ms}
  /* ⭐ L'ultimo passaggio di un posto è stato contato SENZA tempo (il primo di
     ogni manche, che è un pezzo di giro; con oXigen il primo giro dopo una
     pausa, che contiene la sosta): il posto e i suoi giri in quel momento, come
     li dice il motore (`lapMs` nullo nell'evento del giro). Serve al tabellone:
     il motore non tocca «ultimo giro» per un giro senza tempo, e la cella
     restava col tempo del giro PRIMA. Nella prova in pista del 01/01/2027 il
     primo passaggio della manche 2 era stato contato (giri della manche da 0 a
     1, totale da 9 a 10), ma il lampo si accendeva sul tempo vecchio, identico
     a prima: «non mi sembra abbia preso il giro». Ora quel passaggio accende
     la cella dei GIRI, e «ultimo giro» dice «—» con «senza tempo» finché non
     arriva un giro col suo tempo. */
  var senzaTempoDi = Object.create(null); // posto → giri
  function senzaTempo(g) { return senzaTempoDi[g.slot] === g.laps && g.laps > 0; }

  /* ⭐ Le colonne della classifica, scritte una volta: l'intestazione (`h`, o
     `titolo()` se dipende dalla gara: «Manche 2»), la classe della cella (che il
     CSS usa per misura e posto), quanto è larga per le misure (in px, per una
     misura `fs`) e cosa ci va dentro. QUALI colonne ci sono lo dice la modalità
     (race.vista().colonne, dalla sua definizione in race.js e manche.js); la
     benzina la aggiunge l'interfaccia, se il sistema ce l'ha. L'intestazione
     della tabella e le misure girano sullo stesso elenco.
     Le righe doppie hanno una griglia loro, con aree fisse per ogni vista
     (styles.css, «doppia»), e misure loro (`dp`): `larga` (la colonna col suo
     numero o la sua etichetta sopra) e `alta`; `pila` vuol dire che sta a
     destra, sopra o sotto le altre col `pila` (il migliore e la benzina: si
     sommano in altezza, si confrontano in larghezza); `testa`, che sta sulla
     riga del nome, a destra (il totale, dal vivo nella gara a manche). Una
     colonna nuova si scrive qui, e la sua area in styles.css.
     Una colonna che cambia da una vista all'altra (il totale: piccolo e intero
     dal vivo, a misura piena e col decimale all'esito) ha in `viste` quello che
     cambia (`colonna`). `cede`: la colonna si toglie quando nessuna
     disposizione entra in larghezza al minimo (le proiezioni: vedi misura).
     La cella riceve il guidatore, i colori della riga (`ob` il giro più veloce
     della gara, `pb` il record personale, `suoMigliore` se il migliore della
     gara è suo) e la riga della vista (i numeri della gara a manche li porta
     lei: l'interfaccia li formatta soltanto). */
  function titolo(col) { return col.titolo ? col.titolo() : t(col.h); }
  /* Le righe doppie: un numero a misura piena con la sua etichetta sopra (le
     etichette vanno a capo su due righe dove serve: `aCapo`), o uno più
     piccolo, alto `px(fs)`. */
  function altaPiena(fs, lf, aCapo) { return lf * (aCapo ? 2 : 1) * 1.25 + fs * 1.08; }
  function altaPiccola(px) { return function (fs, lf, aCapo) { return lf * (aCapo ? 2 : 1) * 1.25 + px(fs) * 1.1; }; }
  /* La stima a fine manche e la proiezione a fine gara: 0,6 della misura, mai
     sotto i 14 px, come il migliore. */
  function piccola(fs) { return Math.max(MIN_BST, fs * 0.6); }
  /* All'esito, quello che sta accanto alle cifre, MISURATO col carattere vero
     (una stima a frazioni di misura sbagliava di una lettera e mezza, e la
     pagava il nome): nel totale («~48,6») «~», se qualche totale è incerto, e
     la virgola con la cifra dopo, più piccole (`.dd`, 0,62); nella manche
     («25 P10») lo spazio e la targhetta `.mpos` (0,6 della cella, padding .4em
     per parte, .15em prima), col posto più lungo che c'è. */
  function codaTotale(fs, m) {
    return (m.circa ? largoTesto("~", fs, 800) + fs * 0.05 : 0) + largoTesto(numero(0.8, 1).slice(-2), fs * 0.62, 800);
  }
  function postoManche(px, m) {
    var p = px * 0.6;
    return largoTesto(" ", px, 800) + px * 0.15 + largoTesto(t("tbl.mPos", { n: "8".repeat(m.posCifre || 1) }), p, 800) + p * 0.8;
  }
  var COLONNE = {
    giri: { h: "hdr.laps", cls: "laps",
      larga: function (fs, m) { return fs * (m.cifre * CIFRA + RIGA.pad); },
      dp: { larga: function (fs, m, lab) { return Math.max(fs * m.cifre * CIFRA, lab); }, alta: altaPiena },
      cella: function (g) { return { html: String(g.laps) }; } },
    /* La gara a manche, dal vivo: i giri di questa manche, alla misura piena
       (sono quelli che si guardano: «quanti ne ho fatti adesso»). */
    giriManche: { h: "hdr.lapsManche", cls: "laps",
      larga: function (fs, m) { return fs * (m.cifre * CIFRA + RIGA.pad); },
      dp: { larga: function (fs, m, lab) { return Math.max(fs * m.cifre * CIFRA, lab); }, alta: altaPiena },
      cella: function (g, colori, r) { return { html: String(r.giriManche) }; } },
    /* Il totale: dal vivo i giri di tutta la gara, interi, a 0,7 della misura
       (con le righe doppie sulla riga del nome, con l'etichetta accanto);
       all'esito il totale con la frazione stimata, a misura piena (vedi
       `totaleHtml`). */
    totale: { h: "hdr.total", cls: "tot",
      larga: function (fs, m) { return fs * (0.7 * m.cifre * CIFRA + RIGA.pad); },
      dp: { testa: true,
        larga: function (fs, m, lab, et, lf) {
          return largoTesto(t("hdr.total"), lf, 700, true, 0.06) + lf * 0.5 + Math.max(MIN_NOME, fs * 0.5) * m.cifre * CIFRA;
        },
        alta: function (fs) { return Math.max(MIN_NOME, fs * 0.5) * 1.1; } },
      cella: function (g, colori, r) { return { html: String(r.totale) }; },
      viste: { esito: {
        larga: function (fs, m) { return fs * (m.cifre * CIFRA + RIGA.pad) + codaTotale(fs, m); },
        dp: { larga: function (fs, m, lab) { return Math.max(fs * m.cifre * CIFRA + codaTotale(fs, m), lab); }, alta: altaPiena },
        cella: function (g, colori, r) { return { html: totaleHtml(r) }; } } } },
    ultimo: { h: "hdr.last", cls: "last",
      larga: function (fs, m) { return fs * (RIGA.tempo + m.dd * RIGA.dec + RIGA.pad); },
      /* con le righe doppie l'etichetta sopra il numero può essere «GIRO
         VELOCE» o «RECORD PERSONALE»: deve starci intera */
      dp: { larga: function (fs, m, lab, et) {
              return Math.max(fs * (RIGA.tempo + m.dd * RIGA.dec), Math.max(lab, et(t("tbl.fast")), et(t("tbl.pb")))) + fs * 0.16;
            }, alta: altaPiena },
      /* Con le righe doppie la parola sta nell'etichetta sopra il tempo, al
         posto di «ULTIMO GIRO»: «GIRO VELOCE» o «RECORD PERSONALE» sopra il
         numero grande dice già che cos'è (la targhetta sotto il nome, con le
         righe doppie, non si vede). */
      cella: function (g, colori) {
        /* l'ultimo passaggio non ha tempo: «—», e al posto di «ULTIMO GIRO» la
           ragione (vedi `senzaTempoDi`) */
        if (colori.st) {
          /* Se prima c'era un tempo, il trattino ne tiene la larghezza (il tempo
             resta sotto, invisibile: `innerText` non lo legge): con le righe
             doppie le celle sono larghe quanto il contenuto, e la stima accanto
             saltava a sinistra per un giro e poi tornava. */
          var segno = g.lastLapMs == null ? "—"
            : '<span class="nt"><span class="nt0" aria-hidden="true">' + cifre(tempo(g.lastLapMs)) + '</span><span class="nt1">—</span></span>';
          return { html: segno, cls: "vuoto", etichetta: t("tbl.noTime") };
        }
        return { html: cifre(tempo(g.lastLapMs)), cls: colori.ob ? "ob" : colori.pb ? "pb" : "",
                 etichetta: colori.ob ? t("tbl.fast") : colori.pb ? t("tbl.pb") : null };
      } },
    /* La gara a manche, dal vivo: i giri che avrà fatto allo scadere, interi
       («→26»: allo scadere sono i giri della manche). Il motore la dà solo
       quando c'è un ritmo. */
    stima: { h: "hdr.proj", cls: "stima", cede: true,
      larga: function (fs, m) { return piccola(fs) * (m.cifre + 1.5) * CIFRA + fs * RIGA.pad; },
      dp: { larga: function (fs, m, lab) { return Math.max(piccola(fs) * (m.cifre + 1.5) * CIFRA, lab); }, alta: altaPiccola(piccola) },
      cella: function (g, colori, r) { return { html: r.stima == null ? "—" : "→" + r.stima }; } },
    /* All'esito: i giri della manche appena chiusa, col posto nella manche
       («25 P1»: P1, in verde, ha vinto la manche; a parole per il lettore di
       schermo, «1° nella manche»). */
    manche: { cls: "mch",
      titolo: function () {
        var im = race.infoManche(), c = im && im.chiuse.length ? im.chiuse[im.chiuse.length - 1] : null;
        return t("hdr.mancheN", { i: c ? c.indice : 1 });
      },
      larga: function (fs, m) { return fs * (0.7 * m.cifre * CIFRA + RIGA.pad) + postoManche(fs * 0.7, m); },
      dp: { larga: function (fs, m, lab) { return Math.max(fs * 0.7 * m.cifre * CIFRA + postoManche(fs * 0.7, m), lab); },
            alta: altaPiccola(function (fs) { return fs * 0.7; }) },
      cella: function (g, colori, r) {
        var p = r.manche.pos;
        return { html: String(r.manche.giri) + (p == null ? "" :
          ' <span class="mpos' + (p === 1 ? " p1" : "") + '" aria-hidden="true">' + esc(t("tbl.mPos", { n: p })) + "</span>" +
          '<span class="sr">' + esc(t("tbl.mPosSr", { n: p })) + "</span>") };
      } },
    /* All'esito, se restano manche: i giri a fine gara col ritmo medio della
       gara fin qui, interi («→97», come la stima a fine manche: è la stessa
       idea, «arriverà a»; sbaglia dei giri che restano da fare). Non «~97»:
       «~» vuol dire «totale incerto», e sulla stessa riga «~50,6» e «~97»
       facevano leggere la spiegazione del primo anche per il secondo. */
    finale: { h: "hdr.final", cls: "fin", cede: true,
      /* la freccia vale circa una cifra e mezza, e la proiezione può avere una
         cifra più del totale (55 giri dopo la prima manche → 110) */
      larga: function (fs, m) { return piccola(fs) * (m.cifre + 2.5) * CIFRA + fs * RIGA.pad; },
      dp: { larga: function (fs, m, lab) { return Math.max(piccola(fs) * (m.cifre + 2.5) * CIFRA, lab); }, alta: altaPiccola(piccola) },
      cella: function (g, colori, r) { return { html: r.finale == null ? "—" : "→" + r.finale }; } },
    /* Il migliore è «in sott'ordine»: metà misura, mai sotto i 14 px. */
    migliore: { h: "hdr.best", cls: "bst",
      larga: function (fs, m) { return misuraMigliore(fs) * (RIGA.tempo + m.dd * RIGA.dec) + fs * RIGA.pad; },
      dp: { pila: true,
        larga: function (fs, m, lab, et, lf) {
          return Math.max(misuraMigliore(fs) * (RIGA.tempo + m.dd * RIGA.dec + 0.6), largoTesto(t("hdr.best"), lf, 700, true, 0.06)) - fs * 0.12;
        },
        alta: function (fs, lf) { return lf * 1.25 + misuraMigliore(fs) * 1.42; } },
      cella: function (g, colori) { return { html: cifre(tempo(g.bestLapMs)), cls: colori.suoMigliore ? "ob" : "" }; } },
    benzina: { h: "hdr.fuel", cls: "fuelCol",
      larga: function (fs) {
        return Math.max(fs * RIGA.benzina, largoTag(t("tbl.reserve"), Math.max(MIN_TAG, fs * 0.21)) + fs * RIGA.pad);
      },
      /* con le righe doppie: «BENZINA 63», oppure la sola targhetta «riserva» */
      dp: { pila: true,
        larga: function (fs, m, lab, et, lf) {
          return Math.max(largoTesto(t("hdr.fuel"), lf, 700, true, 0.06) + lf * 0.5 + fs * 0.4 * CIFRA * 2,
                          largoTag(t("tbl.reserve"), Math.max(MIN_TAG, fs * 0.2)));
        },
        alta: function (fs) { return fs * 0.4 * 1.1; } },
      /* Un'auto in riserva ha `fuel === null`: la targhetta va guardata prima. */
      cella: function (g) {
        if (g.reserve) return { html: '<span class="tag res">' + esc(t("tbl.reserve")) + "</span>", cls: "riserva" };
        return { html: g.fuel != null ? String(g.fuel) : "—" };
      } }
  };
  /* La colonna `k` com'è nella vista `vista` (vedi `viste`). */
  function colonna(k, vista) {
    var c = COLONNE[k], v = c.viste && c.viste[vista];
    return v ? Object.assign({}, c, v) : c;
  }
  function colonneDi(v) { return v.colonne.concat(caps.fuel ? ["benzina"] : []); }
  function preferenza() { return { prefer: caps.position ? "reported" : null }; }

  /* Il totale all'esito della gara a manche: giri + frazione con un decimale
     (la cifra dopo la virgola più piccola e smorzata, come gli zeri dei tempi:
     è una stima), e «~» quando la stima è incerta (l'auto era ferma o lenta, o
     da una manche di prima il conto non regge: la ragione la dice la riga sotto
     la classifica). Il testo resta «48,6» per il lettore di schermo e i test. */
  function totaleHtml(r) {
    var s = numero(decimo(r.totale), 1), m = /^(-?\d+)(\D\d)$/.exec(s);
    var circa = r.incerta ? '<span class="circa" title="' + esc(t("tbl.estimate")) + '">~</span>' : "";
    return circa + (m ? esc(m[1]) + '<span class="dd">' + esc(m[2]) + "</span>" : esc(s));
  }

  /* L'intestazione: dalle stesse colonne delle righe. Si riscrive solo se
     cambiano i titoli o la lingua (la classifica invece si ridisegna a ogni
     giro). */
  var chiaveIntestazione = null;
  function renderIntestazione(cols) {
    var titoli = cols.map(titolo);
    var chiave = cols.map(function (c) { return c.cls; }).join() + "|" + titoli.join("|") + "|" + I18N.current;
    if (chiave === chiaveIntestazione) return;
    chiaveIntestazione = chiave;
    els.boardHeadRow.innerHTML = "";
    [["pos", t("hdr.pos")], ["who", t("hdr.driver")]]
      .concat(cols.map(function (c, i) { return [c.cls + (c.cede ? " cede" : ""), titoli[i]]; }))
      .forEach(function (c) {
        var th = document.createElement("th");
        th.setAttribute("role", "columnheader");
        th.className = c[0];
        th.textContent = c[1];
        els.boardHeadRow.appendChild(th);
      });
  }

  /* Quante cifre hanno i giri: a 100 la colonna si allarga. */
  function cifreGiri(v) {
    if (Number.isInteger(v.cifre) && v.cifre > 0) return v.cifre;   // la serie della centralina: le cifre del totale
    var max = 0;
    v.righe.forEach(function (r) { if (r.g.laps > max) max = r.g.laps; });
    return Math.max(2, String(max).length);
  }
  /* Le posizioni guadagnate o perse accanto al nome («▲2», all'esito della gara a
     manche): quante cifre ha la più lunga, 0 se nessuna riga ne ha. Il posto lo
     tengono le misure (`largoVariazione`): senza, il nome cedeva le lettere
     proprio sulle righe con la freccia («Ch… ▲2»). */
  function cifreVariazione(v) {
    var max = 0;
    v.righe.forEach(function (r) { if (r.variazione) max = Math.max(max, String(Math.abs(r.variazione)).length); });
    return max;
  }

  /* La classifica della serie (fra le manche e a fine serie) si disegna DENTRO
     la guardia: un dato storto del modulo (una riga senza un campo) spegne la
     serie, e si ridisegna quella del motore. Senza, l'eccezione restava nel
     ridisegno: tabellone vuoto per tutto l'intervallo, e, dentro il gestore di
     un frame, la porta della centralina chiusa. */
  function renderBoard() {
    var opts = preferenza();
    var vs = sds("vista", opts, null);
    if (vs && sicura(function () {
      if (!Array.isArray(vs.righe) || !Array.isArray(vs.colonne)) throw new Error("vista: forma");
      disegnaBoard(vs, opts);
      return true;
    }, false)) return;
    disegnaBoard(race.vista(opts), opts);
  }
  function disegnaBoard(v, opts) {
    var colonne = colonneDi(v);
    var cols = colonne.map(function (k) { return colonna(k, v.nome); });
    var migliore = race.bestLap();
    var ora = Date.now();
    var prossimoLampo = null;
    renderIntestazione(cols);
    /* Quale vista: «giri» (GP e pratica), e nella gara a manche «manche» (dal
       vivo) ed «esito» (fra le manche e a fine gara). Il CSS la legge per le
       misure delle colonne e per la griglia delle righe doppie. */
    els.race.setAttribute("data-vista", v.nome);
    els.board.innerHTML = "";
    /* L'invito (pista scollegata, nessuna gara a video) prende il posto della
       classifica vuota; mai di una classifica vera (`invitoVisibile`). */
    renderInvito(v);
    els.boardEmpty.hidden = v.righe.length > 0 || !els.invito.hidden;

    v.righe.forEach(function (riga, i) {
      var g = riga.g;
      var tr = document.createElement("tr");
      tr.setAttribute("role", "row");
      /* Il colore del posto (la striscia a sinistra): dal nono si ricomincia. */
      tr.setAttribute("data-c", String(((g.slot - 1) % 8 + 8) % 8 + 1));
      /* Il primo si distingue solo quando c'è una classifica: prima del primo
         giro l'ordine è quello dei posti, e «primo» non vuol dire niente. */
      if (i === 0 && (g.laps > 0 || g.finished)) tr.classList.add("lead");

      /* Giri cresciuti dall'ultimo ridisegno, con un tempo: è un passaggio. Se
         calano (Azzera, gara nuova) si riparte da lì, senza accendere niente. */
      /* Un passaggio contato senza tempo si accende lo stesso, sulla cella dei
         giri (`st`): è il numero che è cambiato. */
      var st = senzaTempo(g);
      var prima = giriVisti[g.slot];
      if (prima != null && g.laps > prima && (g.lastLapMs != null || st)) lampoFino[g.slot] = ora + LAMPO_MS;
      giriVisti[g.slot] = g.laps;
      if (st) tr.classList.add("st");
      if (lampoFino[g.slot] > ora) {
        tr.classList.add("nuovo");
        var resta = lampoFino[g.slot] - ora;
        if (prossimoLampo == null || resta < prossimoLampo) prossimoLampo = resta;
      }

      var td = function (html, cls, etichetta) {
        var c = document.createElement("td");
        c.setAttribute("role", "cell");
        if (cls) c.className = cls;
        if (html === "—") c.classList.add("vuoto");
        if (etichetta) c.setAttribute("data-l", etichetta);
        c.innerHTML = html;
        return c;
      };

      tr.appendChild(td(riga.arrivato ? "🏁" : String(riga.pos), "pos"));

      /* I colori dei tempi, come ai box: viola il giro più veloce della gara,
         verde il record personale. ⭐ Mai SOLO il colore: chi non distingue il
         viola dal verde (o guarda in pieno sole) legge la targhetta a parole
         sotto il nome, «giro veloce» o «record personale». */
      var suoMigliore = !!migliore && migliore.slot === g.slot && g.bestLapMs != null;
      var ob = !st && suoMigliore && g.lastLapMs != null && g.lastLapMs === g.bestLapMs;
      var r = recordDi[g.slot];
      var pb = !st && !ob && g.lastLapMs != null && !!r && r.laps === g.laps && r.ms === g.lastLapMs;

      /* Sulla riga del nome, dopo il nome e il box, il DISTACCO dal primo: a
         0,8 del nome e mai sotto i 16 px, intero (i puntini li prende il
         nome), e con le righe singole allineato a destra, accanto ai giri.
         Sotto, in piccolo, la
         targhetta (intera) e il posto (se il guidatore ha un nome), che se non
         ci sta finisce coi puntini: il colore del posto lo dice già. Il
         distacco non ha una colonna sua (una colonna in più toglie larghezza ai
         numeri), ma nemmeno la misura della riga piccola: lì, con le righe
         singole, era il numero più piccolo del tabellone. */
      var etq = ob ? '<b class="etq ob">' + esc(t("tbl.fast")) + "</b>"
              : pb ? '<b class="etq pb">' + esc(t("tbl.pb")) + "</b>"
              : st ? '<b class="etq st">' + esc(t("tbl.noTime")) + "</b>" : "";
      var gap = testoDistacco(riga.distacco, riga, v.righe[0]);
      var posto = nomeProprio(g) ? t("slot." + (caps.slotLabel || "car")) + " " + g.slot : "";
      /* Il box sta accanto al nome, con tutti i sistemi. I puntini li prende il
         nome, non la riga: targhetta e distacco restano interi anche con un
         nome lungo. */
      var box = g.pit ? '<span class="tag pit">' + esc(t("tbl.pit")) + "</span>" : "";
      /* All'esito della gara a manche, accanto al nome, le posizioni guadagnate
         o perse dall'esito di prima: freccia e numero, verde e rosso, e a
         parole per il lettore di schermo (mai il solo colore). */
      var vr = riga.variazione, varia = !vr ? "" :
        '<span class="var ' + (vr > 0 ? "su" : "giu") + '"><span aria-hidden="true">' + (vr > 0 ? "▲" : "▼") + Math.abs(vr) +
        '</span><span class="sr">' + esc(t(vr > 0 ? "tbl.up" : "tbl.down", { n: Math.abs(vr) })) + "</span></span>";
      tr.appendChild(td(
        '<div class="nm"><span class="nome">' + esc(nomeDi(g)) + "</span>" + varia + box +
        (gap ? '<span class="gap">' + esc(gap) + "</span>" : "") + "</div>" +
        /* la riga piccola c'è sempre, anche vuota (il primo senza nome non ha
           né targhetta né posto): così tutte le righe sono alte uguali, e non
           cambiano quando cambia chi è in testa */
        "<small>" + etq + '<span class="resto">' + esc(posto) + "</span></small>", "who"));

      var colori = { ob: ob, pb: pb, st: st, suoMigliore: suoMigliore };
      cols.forEach(function (col) {
        var c = col.cella(g, colori, riga);
        tr.appendChild(td(c.html, col.cls + " num" + (col.cede ? " cede" : "") + (c.cls ? " " + c.cls : ""), c.etichetta || titolo(col)));
      });

      els.board.appendChild(tr);
    });
    if (prossimoLampo != null) lampoDopo(prossimoLampo + 20);

    els.bestVal.innerHTML = migliore ? cifre(tempo(migliore.bestLapMs)) : "—";
    els.bestVal.classList.toggle("vuoto", !migliore);
    els.bestWho.textContent = migliore ? nomeDi(migliore) : "";
    renderTesta(opts);
    renderNotaManche(v);

    /* Le misure del tabellone dipendono da quante righe ci sono, dai decimali,
       dalle colonne (e dalla vista, che cambia la misura del totale) e da
       quante cifre hanno i giri: si rifanno solo se cambia una di queste. */
    daMisurare = {
      colonne: colonne, vista: v.nome, cifre: cifreGiri(v), varia: cifreVariazione(v),
      /* all'esito della gara a manche: «~» nel totale, il posto nella manche
         più lungo («P10»), il distacco col decimale («+12,8 giri») */
      circa: v.righe.some(function (r) { return r.incerta; }),
      posCifre: String(v.righe.length).length,
      gapDec: v.righe.some(function (r) { return !!r.distacco && !!r.distacco.stimato; }),
      /* ⭐ La targhetta «box» di solito non ha un posto suo: in gara entra ed
         esce, e le misure di tutta la classifica cambierebbero a ogni pit. All'
         esito invece la classifica sta ferma per tutto l'intervallo (le auto
         rimaste in corsia box ci restano), e senza il suo posto il nome di chi
         è ai box restava senza lettere. */
      box: v.nome === "esito" && v.righe.some(function (r) { return !!r.g.pit; }),
      /* la serie della centralina a fine serie: il totale coi centesimi del settore */
      centesimi: !!v.centesimi
    };
    var chiave = [v.righe.length, dec(), v.nome, colonne.join(), daMisurare.cifre, daMisurare.varia,
                  daMisurare.circa, daMisurare.posCifre, daMisurare.gapDec, daMisurare.box, daMisurare.centesimi].join("|");
    if (chiave !== chiaveMisure) { chiaveMisure = chiave; chiediMisura(); }
  }

  /* ---- la gara a manche: la riga sotto la classifica -------------------------
     Resta finché vale (non sparisce da sola come le righe in alto: chi torna
     alla pagina deve trovarla) e dice, nell'ordine: perché la manche è in pausa
     (la pagina è andata in secondo piano: si riprende solo con «Riprendi»);
     cosa fare fra una manche e l'altra (lasciare le auto dove sono); perché dei
     totali hanno «~» (da quale manche il conto è una stima, e perché; oppure
     un'auto ferma o lenta allo scadere). Nel GP e in pratica non c'è. */
  var pausaDaNascosta = false;          // la pausa l'ha messa la pagina in secondo piano
  var ultimaVista = null;
  function renderNotaManche(v) {
    if (v) ultimaVista = v;
    var im = race.infoManche(), righe = [];
    sicura(function () {
      return serieDs.note().map(function (n) {
        var x = t(n.k, n.p);
        if (typeof x !== "string") throw new Error("note: " + typeof x);
        return x;
      });
    }, []).forEach(function (x) { righe.push(x); });
    if (im) {
      if (race.state === "paused" && pausaDaNascosta) righe.push(t("note.autoPause"));
      if (race.traguardo().tipo === "intervallo") righe.push(t("hint.mancheFerme"));
      if (im.incerta) {
        /* i motivi sono quelli di manche.js e di segnaIncerta: ritardo, perso,
           nonFermate, ricollegato (ognuno ha la sua frase) */
        righe.push(t("note.uncertain." + im.incerta.motivo, { i: im.incerta.indice }));
      } else if (ultimaVista && ultimaVista.righe.some(function (r) { return r.incerta; })) {
        righe.push(t("tbl.uncertain"));
      }
    }
    var testo = righe.join(" ");
    if (els.mancheNote.textContent !== testo) els.mancheNote.textContent = testo;
    els.mancheNote.hidden = !testo;
  }

  /* ---- la striscia: la cella guida ------------------------------------------
     ⭐ La disegna il TIPO del traguardo che dice il motore (race.traguardo()),
     mai la modalità: «quanti giri mancano», «chi ha vinto» e «da quando c'è un
     vincitore» sono regole di gara, e una modalità nuova porta il suo tipo. Una
     funzione per tipo, che torna etichetta, valore, nota e classe:
       giri     prima del via «TRAGUARDO · 30 giri»; in gara «MANCANO · su 30 ·
                6 giri»; a un giro dalla fine «TRAGUARDO · Ultimo giro», in ambra;
       pratica  «TRAGUARDO · Pratica» (anche a gara chiusa: in pratica nessuno
                «vince», lo dice il motore);
       vince    «VINCE · 🏁 Marta»: chi ha vinto, come l'ha detto l'evento 'end'
                (la voce dice lo stesso nome, anche dopo uno Stop a metà gara);
       finita   a gara chiusa senza nessun giro, «TRAGUARDO · 🏁».
     E quelli della gara a manche (manche.js):
       tempo      il tempo che resta, «RESTANO · Manche 2 di 4 · 3:42» (prima del
                  via, in gara, in pausa, alle luci della manche dopo; con una
                  manche sola «di 4:00»); nell'ultimo minuto in ambra (`minuto`),
                  negli ultimi dieci secondi la cella rovesciata (`dieci`, fissa:
                  niente lampeggi), solo a manche aperta. ⭐ Il numero della manche
                  sta nella nota, e la nota resta intera (`intera`: cede prima
                  l'etichetta «RESTANO»): nell'etichetta dello stato, a 12 px,
                  da 2 m non si leggeva. Durante le luci lo scrive anche la banda
                  del semaforo (`prog`, in `#semProg`), che copre la striscia;
       scaduta    il secondo di tolleranza dopo lo scadere, «MANCHE 2 DI 4 · Tempo!»,
                  rovesciata;
       intervallo fra le manche, «INTERVALLO · poi manche 3 · 0:45», e finito
                  il conto «MANCHE 3 DI 4 · premi Via!» in ambra: la manche dopo
                  non parte da sola. (Con «PRONTI» nell'etichetta il numero
                  stava nella nota, e accanto a «premi Via!» usciva «poi ma…».)
     `vivo` vuol dire che il valore cambia col tempo: il disegno
     (`renderClock`) la riscrive a ogni fotogramma, se la stringa cambia.
     Un tipo che qui non c'è (una modalità nuova che lo porta prima che
     l'interfaccia lo sappia disegnare) si scrive «—», non «🏁»: una gara finita
     inventata sarebbe peggio di niente.
     `ds` è il programma della centralina (DS200/DS300), che prende il posto
     del nostro traguardo: vedi renderTesta. */
  var GUIDA = {
    giri: function (trg, ds) {
      if (trg.mancano >= 2) return { lbl: "info.left", val: t("info.targetLaps", { n: trg.mancano }), sub: t("info.ofLaps", { n: trg.n }) };
      /* «Ultimo giro» basta da solo: «su 30» accanto finiva coi puntini. */
      if (trg.mancano === 1) return { lbl: "info.target", val: t("info.finalLap"), cls: "ultimo" };
      /* Prima del via: il numero di giri, e col DS accanto, piccolo, come conta
         la centralina («individuali», «totali»). Il programma intero («25 giri
         (individuali)») alla misura della guida non ci stava mai. */
      if (trg.n != null) return { lbl: "info.target", val: t("info.targetLaps", { n: trg.n }), sub: ds ? ds.qual : "" };
      return { lbl: "info.target", val: ds ? ds.testo : "—" };
    },
    pratica: function (trg, ds) { return { lbl: "info.target", val: ds ? ds.testo : t("mode.pratica") }; },
    vince: function (trg) { return { lbl: "info.winner", val: "🏁 " + nomeDi(trg.guidatore), cls: "vince", adatta: true }; },
    finita: function () { return { lbl: "info.target", val: "🏁" }; },
    tempo: function (trg) {
      var aperta = race.state === "running" || race.state === "paused";
      var manche = trg.di > 1 ? t("info.manche", { i: trg.indice, n: trg.di }) : "";
      return { lbl: "info.remaining", val: mss(trg.restaMs), sub: manche || t("info.ofTime", { t: mss(trg.durataMs) }),
               intera: !!manche, prog: manche, vivo: true,
               cls: !aperta ? "" : trg.restaMs <= 10000 ? "dieci" : trg.restaMs <= 60000 ? "minuto" : "" };
    },
    /* «MANCHE 2 DI 4 · Tempo!»: «RESTANO · Tempo!» non voleva dire niente */
    scaduta: function (trg) { return { lbl: "info.manche", lblArgs: { i: trg.indice, n: trg.di }, val: t("info.timeUp"), cls: "dieci" }; },
    intervallo: function (trg) {
      if (trg.restaMs > 0) return { lbl: "state.break", val: mss(trg.restaMs), sub: t("info.next", { i: trg.prossima }), vivo: true };
      /* «appuyez sur Départ !» è lunga: la misura si adatta alla cella, come il
         nome del vincitore (`adatta`); a 320 px in francese usciva dalla pagina */
      return { lbl: "info.manche", lblArgs: { i: trg.prossima, n: trg.di }, val: t("info.pressGo", { via: t("btn.start") }), cls: "ultimo", adatta: true };
    }
  };
  function guidaIgnota() { return { lbl: "info.target", val: "—" }; }
  /* Quello che la cella guida mostra adesso: si riscrive solo se cambia (il
     disegno la chiede a ogni fotogramma, quando il valore è `vivo`). */
  var chiaveGuida = null, guidaViva = false;
  var ultimaGuida = null;      // etichetta, valore e nota di adesso (anche per la riga «gara in corso»)
  function renderTesta(opts) {
    var trg = race.traguardo(opts || preferenza());
    /* Col DS la cella riporta il programma DELLA CENTRALINA, non il nostro
       numero: prima che lei parli non sappiamo se sta correndo a giri, a tempo
       o in F1, e scriverci «Pratica» sarebbe un dato inventato. È l'unico ramo,
       e guarda chi comanda (race.authority), non la modalità. Il programma va
       anche sulla banda del semaforo: arriva nello stesso frame della fase 1,
       quando la banda (luci spente) copre già la striscia. */
    var ds = traguardoDelSistema() ? { testo: testoProgramma(), qual: qualificaProgramma() } : null;
    /* La serie della centralina: «Manche 3 di 6» accanto alla cella del DS, o
       la sua cella fra le manche e a fine serie (i tipi serie* di GUIDA). La
       cella si calcola dentro la guardia: se il modulo risponde storto, la
       serie si spegne e la cella è quella del motore. */
    var ts = sds("traguardo", trg, null), c = null;
    if (ts) c = sicura(function () {
      var x = (GUIDA[ts.tipo] || guidaIgnota)(ts, ds);
      if (!x || typeof x.lbl !== "string" || typeof x.val !== "string") throw new Error("cella guida: forma");
      return x;
    }, null);
    if (c) trg = ts;
    else c = (GUIDA[trg.tipo] || guidaIgnota)(trg, ds);
    guidaViva = !!c.vivo;
    var etichetta = t(c.lbl, c.lblArgs);
    ultimaGuida = { lbl: etichetta, val: c.val, sub: c.sub || "", cls: c.cls || "" };
    scriviGuidaBar();
    var chiave = [etichetta, c.val, c.sub || "", c.cls || "", c.intera ? 1 : 0, c.adatta ? 1 : 0, c.prog || "", ds && programma ? ds.testo : "", I18N.current, c.progSerie || "", c.valcede ? 1 : 0].join("|");
    if (chiave === chiaveGuida) return trg;
    chiaveGuida = chiave;
    els.semProg.textContent = c.progSerie || (ds && programma ? ds.testo : (c.prog || ""));
    /* Il nome del vincitore ha la lunghezza che ha («Giovanni Battista»), e
       così «premi Via!» nelle cinque lingue (`adatta`): la misura la fa il CSS
       sulla larghezza della cella (`cqi`), e qui gli si dice solo quanto è largo
       il testo per ogni pixel di misura e quanto prende l'etichetta accanto.
       Niente letture della pagina: si rifà da solo quando la finestra cambia. */
    /* (col valore della serie le cifre si misurano come «0»: il valore ha le
       cifre tabulari, e «11 vueltas» col canvas usciva più stretto di 10 px) */
    if (c.adatta || c.valcede) {
      var misurato = c.valcede ? c.val.replace(/\d/g, "0") : c.val;
      els.targetVal.style.setProperty("--adatta-k", (largoTesto(misurato, 100, 800) / 100 * 1.04).toFixed(3));
    } else els.targetVal.style.removeProperty("--adatta-k");
    if (c.adatta) els.targetVal.style.setProperty("--adatta-l", Math.ceil(largoTesto(etichetta, 12, 700, true, 0.07) + 20) + "px");
    else els.targetVal.style.removeProperty("--adatta-l");
    els.targetLbl.textContent = etichetta;
    els.targetVal.textContent = c.val;
    els.targetVal.classList.toggle("vuoto", c.val === "—");
    els.toGo.textContent = c.sub || "";
    els.guida.className = "cella guida" + (c.cls ? " " + c.cls : "") + (c.intera ? " intera" : "") + (c.adatta ? " adatta" : "") +
                          (c.valcede ? " valcede" : "");
    etichetteIntere();
    return trg;
  }

  /* ---- la serie della centralina (serie-ds.js) -------------------------------
     ⭐ La serie a manche col DS200/DS300, come la fanno nei club: ogni gara della
     centralina è una manche, e a ogni manche ognuno cambia corsia. Le regole
     stanno in serie-ds.js, un modulo ACCANTO al motore che ascolta gli stessi
     eventi del sistema e non scrive né nel motore né nella rosa; qui ci sono solo
     gli agganci, tutti neutri a funzione spenta o senza il file (il nome a video,
     la vista fra le manche, la cella guida, le righe sotto la classifica, il CSV),
     il riquadro nelle impostazioni («Gara») col foglio della serie, e la voce a fine
     manche. Durante una manche il tabellone è quello di sempre, coi nomi della
     rotazione.
     ⭐ La guardia: ogni chiamata alla serie passa di qui, e un difetto del modulo
     spegne la serie per il resto della visita (una riga nel registro, una nota
     nel riquadro) e dà il valore neutro. Non arriva mai al tabellone, alla voce o
     al sistema: un'eccezione nell'ascoltatore degli eventi risalirebbe fino al
     ciclo di lettura della centralina, che la prenderebbe per un guasto della
     porta e chiuderebbe il collegamento. La funzione è «se ci riusciamo, bene»:
     non deve poter rompere il cronometro. */
  var serieRotta = false;
  function sicura(fn, neutro) {
    if (!serieDs || serieRotta) return neutro;
    try { return fn(); }
    catch (e) {
      serieRotta = true;
      logga(t("log.serieGuasta", { e: String((e && e.message) || e) }));
      try { renderSerieDs(); } catch (e2) {}
      /* e, finito quello che stava facendo, il tabellone e la striscia di
         nuovo, senza la serie (una vista della serie disegnata prima del guasto
         resterebbe a video fino al prossimo giro) */
      setTimeout(function () { try { renderBoard(); renderState(); } catch (e3) {} }, 0);
      return neutro;
    }
  }
  function sds(metodo, arg, neutro) { return sicura(function () { return serieDs[metodo](arg); }, neutro); }
  /* La serie salvata: un JSON che non si legge arriva al modulo come "rotto"
     (lo butta, e lo dice). */
  function caricaSerie() {
    var x = null;
    try { x = localStorage.getItem(LS.serieDs); } catch (e) { return null; }
    if (x == null) return null;
    try { return JSON.parse(x); } catch (e) { return "rotto"; }
  }
  function salvaSerie() {
    var j = sicura(function () { return serieDs.toJSON(); }, undefined);
    if (j === undefined) return;
    try { if (j) localStorage.setItem(LS.serieDs, JSON.stringify(j)); else localStorage.removeItem(LS.serieDs); } catch (e) {}
  }
  function colorePosto(c) { return String(((c - 1) % 8 + 8) % 8 + 1); }

  /* La cella guida della serie (i tipi di serieDs.traguardo):
       serieManche  durante una manche la cella del DS (il programma, «Mancano 23
                    giri su 25»), con «Manche 3 di 6» accanto, intera; e sulla
                    banda del semaforo «Manche 3 di 6 · 25 giri (individuali)»;
       serieTra     fra le manche «PROSSIMA · Manche 3 di 6»;
       serieFine    a serie finita «VINCE · 🏁 Anna», o «🏁» a pari totale. */
  GUIDA.serieManche = function (trg, ds) {
    var base = trg.base || { tipo: null };
    var c = (GUIDA[base.tipo] || guidaIgnota)(base, ds);
    var man = t("info.manche", { i: trg.indice, n: trg.di });
    /* La nota del DS («su 25», «individuali») lascia il posto al numero della
       manche: accodati non ci stavano (a 667 px in tedesco il valore usciva
       dalla cella, a 320 px «Manga…»), e il programma intero sta già sulla
       banda del semaforo. Il numero resta intero (`intera`); se non ci sta, cede
       prima l'etichetta e poi il VALORE, che si rimpicciolisce (`valcede`). */
    return Object.assign({}, c, { sub: man, intera: true, valcede: true, adatta: false,
                                  progSerie: man + (ds && programma ? " · " + ds.testo : "") });
  };
  GUIDA.serieTra = function (trg) {
    return { lbl: "info.serieNext", val: t("info.manche", { i: trg.prossima, n: trg.di }), adatta: true };
  };
  GUIDA.serieFine = function (trg) {
    return trg.guidatore ? { lbl: "info.winner", val: "🏁 " + nomeDi(trg.guidatore), cls: "vince", adatta: true }
                         : { lbl: "info.target", val: "🏁" };
  };

  /* Le colonne della classifica della serie (vista «serieDs» fra le manche,
     «serieFine» a serie finita). Il totale a misura piena (intero; a fine serie
     coi centesimi del settore, più piccoli, «152,47»); i giri dell'ultima manche
     con la sua corsia («31 C3», la targhetta col contorno del colore di quella
     corsia); la proiezione («→186», cede come le altre); la prossima corsia, a
     misura piena; il settore. */
  function targaCorsia(px) {
    var p = px * 0.6;
    return largoTesto(" ", px, 800) + px * 0.15 + largoTesto(t("tbl.lane", { n: 8 }), p, 800) + p * 0.8;
  }
  function codaSerie(fs, m) {
    return (m.circa ? largoTesto("~", fs, 800) + fs * 0.05 : 0) +
           (m.centesimi ? largoTesto(numero(0.88, 2).slice(-3), fs * 0.62, 800) : 0);
  }
  function totaleSerieHtml(r) {
    var circa = r.incerta ? '<span class="circa" title="' + esc(t("serie.controlla")) + '">~</span>' : "";
    if (r.centesimi == null) return circa + esc(String(r.totale));
    var s = numero(r.centesimi / 100, 2), m = /^(-?\d+)(\D\d+)$/.exec(s);
    return circa + (m ? esc(m[1]) + '<span class="dd">' + esc(m[2]) + "</span>" : esc(s));
  }
  var totaleSerie = {
    larga: function (fs, m) { return fs * (m.cifre * CIFRA + RIGA.pad) + codaSerie(fs, m); },
    dp: { larga: function (fs, m, lab) { return Math.max(fs * m.cifre * CIFRA + codaSerie(fs, m), lab); }, alta: altaPiena },
    cella: function (g, colori, r) { return { html: totaleSerieHtml(r) }; }
  };
  COLONNE.totale.viste.serieDs = totaleSerie;
  COLONNE.totale.viste.serieFine = totaleSerie;
  /* la proiezione è la stessa colonna dell'esito della gara a manche, ma qui
     arriva a fine SERIE: «A fine gara» farebbe pensare alla gara della centralina */
  COLONNE.finale.viste = { serieDs: { h: "hdr.serieFinal" } };
  COLONNE.serieManche = { cls: "mch",
    titolo: function () { var i = sds("info", null, null); return t("hdr.mancheN", { i: i && i.chiuse ? i.chiuse : 1 }); },
    larga: function (fs, m) { return fs * (0.7 * m.cifre * CIFRA + RIGA.pad) + targaCorsia(fs * 0.7); },
    dp: { larga: function (fs, m, lab) { return Math.max(fs * 0.7 * m.cifre * CIFRA + targaCorsia(fs * 0.7), lab); },
          alta: altaPiccola(function (fs) { return fs * 0.7; }) },
    cella: function (g, colori, r) {
      var c = r.serieManche.corsia;
      return { html: String(r.serieManche.giri) + ' <span class="mpos corsia" data-c="' + colorePosto(c) + '" aria-hidden="true">' +
        esc(t("tbl.lane", { n: c })) + '</span><span class="sr">' + esc(t("tbl.laneSr", { n: c })) + "</span>" };
    } };
  COLONNE.prossima = { h: "hdr.nextLane", cls: "prox",
    larga: function (fs) { return fs * (CIFRA + RIGA.pad); },
    dp: { larga: function (fs, m, lab) { return Math.max(fs * CIFRA, lab); }, alta: altaPiena },
    cella: function (g, colori, r) { return { html: String(r.prossima) }; } };
  COLONNE.settore = { h: "hdr.sector", cls: "sett",
    larga: function (fs) { return fs * (2 * CIFRA + RIGA.pad); },
    dp: { larga: function (fs, m, lab) { return Math.max(fs * 2 * CIFRA, lab); }, alta: altaPiena },
    cella: function (g, colori, r) { return { html: r.settore == null ? "—" : String(r.settore) }; } };

  /* Il riquadro nella sezione «Gara» (solo quando comanda la centralina): la
     casella, corsie e manche (spenti a serie cominciata: la serie va avanti con
     le regole con cui è nata), lo stato, gli avvisi, il foglio e i pulsanti. */
  var sb = {
    box: $("serieBox"), on: $("serieOn"), corsie: $("serieCorsie"), manche: $("serieManche"), sum: $("serieSum"),
    stato: $("serieStato"), avvisi: $("serieAvvisi"), foglio: $("serieFoglio"), nuova: $("serieNuova"),
    scarta: $("serieScarta"), aggiungi: $("serieAggiungi"), csv: $("serieCsv"), rosa: $("serieRosa")
  };
  var suoSerie = false;            // comanda la centralina (l'ultimo renderTraguardo)
  var serieRiaccesa = false;       // riaccesa a serie in corso: può aver perso delle gare
  var chiaveFoglio = null;
  function quando(ms) {
    var d = new Date(ms);
    return { d: d.toLocaleDateString(I18N.bcp47(), { day: "2-digit", month: "2-digit" }),
             h: d.toLocaleTimeString(I18N.bcp47(), { hour: "2-digit", minute: "2-digit" }) };
  }
  /* Tutto il riquadro si disegna dentro la guardia (un foglio storto, uno
     stato storto): se il modulo risponde male, la serie si spegne e il
     riquadro dice solo che si è fermata, senza chiedergli più niente. */
  function renderSerieDs(suo) {
    if (suo !== undefined) suoSerie = !!suo;
    var visibile = !!serieDs && suoSerie;
    sb.box.hidden = !visibile;
    if (serieRotta) return renderSerieFerma(visibile);
    sicura(function () { disegnaSerieDs(visibile); return true; }, false);
  }
  /* la serie si è fermata per un errore: la casella com'era, il resto spento */
  function renderSerieFerma(visibile) {
    sb.rosa.hidden = true;
    if (!visibile) return;
    sb.on.checked = !!(cfg.serieDs && cfg.serieDs.on);
    sb.on.disabled = sb.corsie.disabled = sb.manche.disabled = true;
    sb.stato.textContent = ""; sb.stato.hidden = true;
    if (sb.avvisi.textContent !== t("serie.rotta")) sb.avvisi.textContent = t("serie.rotta");
    sb.avvisi.hidden = false;
    if (chiaveFoglio !== null) { sb.foglio.innerHTML = ""; chiaveFoglio = null; }
    sb.nuova.disabled = sb.scarta.disabled = sb.aggiungi.disabled = sb.csv.disabled = true;
  }
  function disegnaSerieDs(visibile) {
    var info = sds("info", null, null);
    var rosa = visibile && !!info && info.fase !== "fuori" && sds("attiva", null, false);
    sb.rosa.hidden = !rosa;
    if (rosa && sb.rosa.textContent !== t("serie.rosa")) sb.rosa.textContent = t("serie.rosa");
    if (!visibile) return;
    var a = sicura(function () { return serieDs.anteprima(); }, null);
    var n = info ? info.n : a ? a.n : 2;
    sb.on.checked = !!(cfg.serieDs && cfg.serieDs.on);
    sb.on.disabled = serieRotta;
    var attivo = document.activeElement;
    sb.corsie.disabled = sb.manche.disabled = !!info || serieRotta;
    if (attivo !== sb.corsie) sb.corsie.value = info ? info.n : cfg.serieDs.corsie != null ? cfg.serieDs.corsie : "";
    if (attivo !== sb.manche) sb.manche.value = info ? info.m : cfg.serieDs.manche != null ? cfg.serieDs.manche : "";
    sb.corsie.placeholder = a ? a.n : "";
    sb.manche.placeholder = a ? a.m : "";
    sb.sum.textContent = t("serie.sum", { rot: SERIEDS.rotazione(n).join(" → ") });
    /* lo stato */
    var st = "";
    if (!serieRotta) {
      if (!info) st = cfg.serieDs.on ? t("serie.statoNessuna", { n: a ? a.n : n, m: a ? a.m : n }) : t("serie.statoSpenta");
      else {
        st = info.fase === "pronta" ? t("serie.statoPronta", { i: info.k, n: info.m })
           : info.fase === "corre" ? t("serie.statoCorre", { i: info.k, n: info.m })
           : info.fase === "attesa" ? (info.chiuse ? t("serie.statoTra", { i: info.chiuse, n: info.m }) : t("serie.statoPrima", { n: info.m }))
           : info.fase === "finita" ? t("serie.statoFinita", { n: info.m })
           : t("serie.statoFuori");
        if (!cfg.serieDs.on) st = t("serie.statoSospesa") + " " + st;
        st += " · " + t("serie.since", quando(info.creata));
      }
    }
    sb.stato.textContent = st;
    sb.stato.hidden = !st;
    /* il foglio, e gli avvisi che ne vengono */
    var f = sicura(function () { return serieDs.foglio(); }, null);
    var av = [];
    if (serieRotta) av.push(t("serie.rotta"));
    if (f && f.abbassata) av.push(t("serie.abbassata", { a: f.abbassata, n: f.n }));
    if (f && f.fuoriRosa && f.fuoriRosa.length) av.push(t("serie.fuoriRosa", { v: f.fuoriRosa.join(", "), n: f.n }));
    if (info && caps.slots > 0 && info.n > caps.slots) av.push(t("serie.pocheCorsie", { max: caps.slots, n: info.n }));
    if (f && f.progGiri) av.push(t("serie.progGiri"));
    if (serieRiaccesa && info && (info.fase === "pronta" || info.fase === "corre" || info.fase === "attesa")) av.push(t("serie.sorda"));
    var avTesto = av.join("\n");
    if (sb.avvisi.textContent !== avTesto) sb.avvisi.textContent = avTesto;
    sb.avvisi.hidden = !av.length;
    renderFoglio(f);
    var chiuse = info ? info.chiuse : 0;
    sb.nuova.disabled = !info || serieRotta;
    sb.scarta.disabled = !chiuse || serieRotta;
    sb.aggiungi.disabled = !info || serieRotta || chiuse + (info.k ? 1 : 0) >= info.m;
    sb.csv.disabled = !info || serieRotta;
  }

  /* Il foglio: una riga per persona (in ordine di corsia di partenza), una
     colonna per manche con la corsia e, per le manche chiuse, i giri, da
     correggere a mano (✎); il settore a serie finita; il totale. Prima della
     prima manche è il PIANO (le corsie di ognuno in ogni manche). Si riscrive
     solo se cambia (i giri della manche in corso non ci sono: arrivano e il
     foglio non si muove), e quando si riscrive si ricorda il campo col cursore
     e quello che c'era scritto (la trappola dell'elenco ridisegnato sotto le
     dita). */
  function renderFoglio(f) {
    var chiave = JSON.stringify(f) + "|" + I18N.current;
    if (chiave === chiaveFoglio) return;
    chiaveFoglio = chiave;
    var att = document.activeElement, fuoco = null;
    if (att && att.tagName === "INPUT" && sb.foglio.contains(att)) {
      fuoco = { k: att.getAttribute("data-k") || "", id: att.getAttribute("data-id"), val: att.value, sel: att.selectionStart };
    }
    var tab = sb.foglio;
    tab.innerHTML = "";
    if (!f) return;
    var finita = f.fase === "finita" || f.fase === "fuori";
    var thead = document.createElement("thead"), hr = document.createElement("tr");
    var th = function (testo, cls) {
      var c = document.createElement("th");
      c.textContent = testo;
      if (cls) c.className = cls;
      hr.appendChild(c);
    };
    th(t("hdr.pos"), "pos"); th(t("hdr.driver"), "chi"); th(t("serie.start"));
    f.manche.forEach(function (m) { th(t("hdr.mancheN", { i: m.indice }), m.stato === "corrente" ? "ora" : ""); });
    th(t("hdr.sector")); th(t("hdr.total"));
    thead.appendChild(hr);
    tab.appendChild(thead);
    var tbody = document.createElement("tbody");
    var campo = function (cls, k, p, valore, etichetta) {
      return '<input type="text" inputmode="numeric" autocomplete="off" class="' + cls + '" data-id="' + p.id + '"' +
        (k ? ' data-k="' + k + '"' : "") + ' data-v="' + esc(valore) + '" value="' + esc(valore) + '" aria-label="' + esc(etichetta) + '">';
    };
    f.persone.forEach(function (p) {
      var tr = document.createElement("tr");
      var celle = ["<td class=\"pos\">" + (p.pos == null ? "—" : p.pos) + "</td>",
                   "<td class=\"chi\"><i class=\"pallino\" data-c=\"" + colorePosto(p.id) + "\" aria-hidden=\"true\"></i>" + esc(p.nome) + "</td>",
                   "<td>" + esc(t("tbl.lane", { n: p.id })) + "</td>"];
      p.celle.forEach(function (c) {
        var corsia = '<span class="c">' + esc(t("tbl.lane", { n: c.corsia })) + "</span>";
        if (c.stato === "chiusa") {
          celle.push("<td>" + campo("sgiri", c.k, p, String(c.giri), p.nome + " · " + t("hdr.mancheN", { i: c.k })) + corsia +
            (c.amano ? '<span class="amano" title="' + esc(t("serie.amano")) + '">✎</span>' : "") +
            (c.incerta ? '<span class="circa" title="' + esc(t("serie.controlla")) + '">~</span>' : "") + "</td>");
        } else if (c.stato === "corrente") {
          celle.push('<td class="ora">' + corsia + ' <span class="mut">' + esc(t("serie.inCorso")) + "</span></td>");
        } else celle.push('<td class="futura">' + corsia + "</td>");
      });
      celle.push("<td>" + (finita ? campo("ssett", null, p, p.settore == null ? "" : String(p.settore), p.nome + " · " + t("hdr.sector")) : "—") + "</td>");
      celle.push('<td class="tot">' + (p.incerta ? '<span class="circa">~</span>' : "") +
        esc(p.centesimi != null ? numero(p.centesimi / 100, 2) : String(p.totale)) + "</td>");
      tr.innerHTML = celle.join("");
      tbody.appendChild(tr);
    });
    tab.appendChild(tbody);
    if (fuoco) {
      var sel = 'input[data-id="' + fuoco.id + '"]' + (fuoco.k ? '[data-k="' + fuoco.k + '"]' : ":not([data-k])");
      var torna = tab.querySelector(sel);
      if (torna) {
        torna.value = fuoco.val;
        torna.focus();
        try { torna.setSelectionRange(fuoco.sel, fuoco.sel); } catch (e) {}
      }
    }
  }
  /* Una correzione nel foglio: i giri di una manche chiusa, o il settore. Un
     valore che non va si rifiuta, e nel campo torna quello di prima. */
  sb.foglio.addEventListener("change", function (e) {
    var el = e.target;
    if (!el || el.tagName !== "INPUT") return;
    var id = Number(el.getAttribute("data-id")), ok;
    if (el.classList.contains("sgiri")) {
      var k = Number(el.getAttribute("data-k"));
      ok = sicura(function () { return serieDs.correggi(k, id, el.value); }, false);
    } else ok = sicura(function () { return serieDs.settore(id, el.value); }, false);
    if (!ok) el.value = el.getAttribute("data-v");
  });
  sb.on.addEventListener("change", function () {
    var era = !!cfg.serieDs.on;
    cfg.serieDs = SERIEDS.norma(Object.assign({}, cfg.serieDs, { on: sb.on.checked }));
    if (serieDs) serieDs.cfg = cfg.serieDs;
    save(LS.cfg, cfg);
    var i = sds("info", null, null);
    if (!era && cfg.serieDs.on && i && (i.fase === "pronta" || i.fase === "corre" || i.fase === "attesa")) serieRiaccesa = true;
    renderSerieDs(); renderBoard(); renderState();
  });
  [["corsie", sb.corsie], ["manche", sb.manche]].forEach(function (x) {
    x[1].addEventListener("change", function () {
      var o = Object.assign({}, cfg.serieDs);
      o[x[0]] = x[1].value.trim() === "" ? null : x[1].value.trim();
      cfg.serieDs = SERIEDS.norma(o);
      if (serieDs) serieDs.cfg = cfg.serieDs;
      save(LS.cfg, cfg);
      x[1].value = cfg.serieDs[x[0]] == null ? "" : cfg.serieDs[x[0]];
      renderSerieDs();
    });
  });
  sb.nuova.addEventListener("click", function () {
    var i = sds("info", null, null);
    if (i && i.chiuse && !window.confirm(t("serie.confirmNuova", { n: i.chiuse }))) return;
    serieRiaccesa = false;
    sicura(function () { return serieDs.nuova(); }, false);
  });
  sb.scarta.addEventListener("click", function () {
    var i = sds("info", null, null);
    if (!i || !i.chiuse || !window.confirm(t("serie.confirmScarta", { i: i.chiuse }))) return;
    serieRiaccesa = false;
    sicura(function () { return serieDs.scarta(); }, false);
  });
  sb.aggiungi.addEventListener("click", function () {
    var i = sds("info", null, null);
    if (!i || !window.confirm(t("serie.confirmAggiungi", { i: i.chiuse + 1, j: i.chiuse + 2 }))) return;
    serieRiaccesa = false;
    sicura(function () { return serieDs.aggiungi(); }, false);
  });
  sb.csv.addEventListener("click", function () { scaricaCsv(csvSerieDs(), "serie"); });

  /* Quello che dice la serie: nel registro, in alto (`nota`) e, a fine manche, a
     voce (dopo la frase del motore, «Vince Marta» o «Gara finita»: l'ascoltatore
     della serie viene dopo quello del motore). Il ridisegno a raffica come quello
     del motore. */
  var attesaSerie = null;
  if (serieDs) {
    serieDs.on("change", function () {
      salvaSerie();
      renderState();
      if (attesaSerie) return;
      attesaSerie = setTimeout(function () { attesaSerie = null; renderBoard(); renderSerieDs(); }, 80);
    });
    serieDs.on("nata", function (e) {
      logga(t("log.serieNata", { n: e.n, m: e.m }));
      if (e.abbassata) { logga(t("serie.abbassata", { a: e.abbassata, n: e.n })); nota("serie.abbassata", { a: e.abbassata, n: e.n }); }
    });
    serieDs.on("aperta", function (e) {
      serieRiaccesa = false;
      logga(t(e.inizioVisto ? "log.serieAperta" : "log.serieApertaNonVista", { i: e.k, n: e.di }));
    });
    serieDs.on("chiusa", function (e) {
      serieRiaccesa = false;
      var testo = t(e.incompleta ? "log.serieIncompleta" : "log.serieChiusa", { i: e.k, n: e.di });
      logga(testo);
      if (e.incompleta) { nota("log.serieIncompleta", { i: e.k, n: e.di }); return; }
      if (!cfg.voce.gara) return;
      var f = sicura(function () { return serieDs.foglio(); }, null);
      var primi = f ? f.persone.filter(function (p) { return p.pos === 1; }).map(function (p) { return p.nome; }) : [];
      if (!primi.length) return;
      var chi = primi.join(", ");
      annuncia(null, !e.ultima ? t("tts.serieManche", { i: e.k, n: e.di, who: chi })
                    : t(primi.length === 1 ? "tts.serieFine" : "tts.serieFinePari", { who: chi }), true);
    });
    serieDs.on("annullata", function (e) {
      serieRiaccesa = false;
      logga(t("log.serieAnnullata", { i: e.k }));
      nota("note.serieAnnullata", { i: e.k });
    });
    serieDs.on("fuori", function () { logga(t("log.serieFuori")); nota("log.serieFuori"); });
    serieDs.on("avviso", function (e) { logga(t(e.k, e.p)); nota(e.k, e.p); });
  }

  /* Il CSV della serie: una riga per persona, nell'ordine della classifica, una
     coppia giri/corsia per manche (vuota per quelle non corse), il totale coi
     decimali della lingua (il separatore è «;»), il settore, i giri senza
     settore, e in fondo le note («M2 da controllare»): niente segni accanto ai
     numeri, che in un foglio di calcolo non sarebbero più numeri. */
  function csvSerieDs() { return sicura(csvDelFoglio, null) || csvGiri(); }
  function csvDelFoglio() {
    var f = serieDs.foglio();
    if (!f) return null;
    var cols = [];
    for (var i = 1; i <= f.m; i++) cols.push(t("csv.serieM", { i: i }));
    var righe = [t("csv.headSerie", { manche: cols.join(";") })];
    f.persone.slice().sort(function (a, b) {
      return (a.pos == null ? 99 : a.pos) - (b.pos == null ? 99 : b.pos) || a.id - b.id;
    }).forEach(function (p) {
      var celle = [], note = [];
      p.celle.forEach(function (c) {
        var chiusa = c.stato === "chiusa";
        celle.push(chiusa ? c.giri : "", chiusa ? c.corsia : "");
        if (c.incerta) note.push(t("csv.serieIncompleta", { i: c.k }));
        else if (c.amano) note.push(t("csv.serieAmano", { i: c.k }));
      });
      righe.push([p.pos == null ? "" : p.pos, String(p.nome).replace(/;/g, ","), p.id,
                  p.centesimi != null ? numero(p.centesimi / 100, 2) : p.totale]
        .concat(celle, [p.settore == null ? "" : p.settore, p.totale, note.join(", ")]).join(";"));
    });
    return righe;
  }
  function scaricaCsv(righe, prefisso) {
    var blob = new Blob([righe.join("\n")], { type: "text/csv" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = prefisso + "-" + new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-") + ".csv";
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }

  /* ---- la striscia: le etichette, intere o niente ---------------------------
     ⭐ Un'etichetta della striscia («GIRO VELOCE», «STATO», «MANCANO») si vede
     intera o non si vede: tagliata a poche lettere («G..») non dice niente e
     ruba posto. Tolta, resta per il lettore di schermo (classe `muta`
     sull'etichetta, come `.sr`). Chi cede quando lo spazio manca, nell'ordine:
     nella guida la nota («su 30»); nel giro veloce il nome, coi puntini, fino a
     circa 8 lettere; poi l'etichetta va a capo su due righe accanto al valore
     («GIRO / VELOCE», classe `due`, 0.9.0), se le due righe stanno nell'altezza
     del valore (la striscia non deve crescere); poi l'etichetta, tutta; poi il
     resto della nota (il nome, il tempo trascorso); il valore mai. L'ordine lo fa il CSS: l'etichetta prende il
     suo spazio prima della nota, che non scende sotto la sua misura minima
     (`--nota-w`, la sua larghezza intera, scritta qui). Qui si guarda soltanto
     se l'etichetta, così, è rimasta tagliata, e allora si toglie. Si misura la
     pagina vera, non il canvas: le misure della striscia cambiano coi media
     query (in verticale stato e giro veloce hanno l'etichetta sopra il valore,
     e va a capo; sul telefono in orizzontale va a capo su due righe accanto al
     valore). Si rifà quando cambiano testi o classi delle celle (le cifre
     valgono tutte uguali: sono a larghezza fissa) e quando cambia la finestra
     (`chiediMisura`). Due letture della pagina in tutto, prima tutte le
     letture e poi tutte le scritture.
     ⚠️ Al centesimo di pixel, non al pixel: il browser mette i puntini appena
     il testo deborda di una frazione, mentre `scrollWidth` e `clientWidth` sono
     arrotondati. Con quelli «Status» (52,39 px in 52,20) usciva «STAT…», e un
     tempo di 49,05 px in una nota di 49 «0:06.…». */
  var chiaveEtichette = null;
  function etichetteIntere(forza) {
    /* A tabellone nascosto (si è nelle impostazioni) le celle non hanno
       dimensioni: si rifà tornando (`mostraVista`). */
    if (els.vistaTab.hidden) { chiaveEtichette = null; return; }
    var celle = [els.guida, els.stateBox, els.bestBox];
    var chiave = celle.map(function (c) {
      return c.className + "|" + c.textContent.replace(/\d/g, "0");
    }).join("¦");
    if (!forza && chiave === chiaveEtichette) return;
    chiaveEtichette = chiave;
    var etichette = celle.map(function (c) { return c.firstElementChild; });
    var note = celle.map(function (c) { return c.querySelector("small"); });
    /* la larghezza intera della nota: per un momento la si lascia larga
       quanto il suo testo (`max-content`), e se ne legge la misura vera */
    etichette.forEach(function (e) { e.classList.remove("muta", "due"); });
    note.forEach(function (n) { n.style.minWidth = "max-content"; });
    var intere = note.map(function (n) { return n.getBoundingClientRect().width; });
    note.forEach(function (n, i) {
      n.style.minWidth = "";
      n.style.setProperty("--nota-w", Math.ceil(intere[i]) + "px");
    });
    /* La serie della centralina («Manche 3 di 6» accanto alla cella del DS,
       `valcede`): il valore si fa piccolo quanto serve per lasciare intera la
       nota, e per questo gli servono le misure di nota ed etichetta (lui è un
       fratello, le proprietà della nota non le vede). */
    var valcede = els.guida.classList.contains("valcede");
    if (valcede) {
      var r0 = document.createRange();
      r0.selectNodeContents(etichette[0]);
      els.targetVal.style.setProperty("--vc-n", Math.ceil(intere[0]) + "px");
      els.targetVal.style.setProperty("--vc-l", Math.ceil(r0.getBoundingClientRect().width) + "px");
    } else {
      els.targetVal.style.removeProperty("--vc-n");
      els.targetVal.style.removeProperty("--vc-l");
    }
    /* Con la serie della centralina (`valcede`) l'etichetta della guida cede
       anche quando è il VALORE a non starci: l'etichetta è corta, la griglia le
       dà tutto il suo posto e taglia il valore, che invece viene prima. */
    var tagliataQui = function (e, i) { return tagliata(e) || (i === 0 && valcede && tagliata(els.targetVal)); };
    var tagliate = etichette.map(tagliataQui);
    /* Le tagliate si provano su due righe (`due`: vale solo nella striscia su
       una riga, in orizzontale oltre i 760 px; sul telefono in orizzontale
       l'etichetta è già alta due righe, in verticale sta sopra il valore). Se
       nemmeno così ci stanno, o le due righe sono più alte del valore (la
       striscia crescerebbe proprio durante la gara), si tolgono. */
    if (!tagliate.some(Boolean)) return;
    etichette.forEach(function (e, i) { if (tagliate[i]) e.classList.add("due"); });
    var restano = etichette.map(function (e, i) {
      return tagliate[i] && (tagliataQui(e, i) || e.getBoundingClientRect().height > celle[i].querySelector("b").getBoundingClientRect().height + 0.5);
    });
    etichette.forEach(function (e, i) {
      if (!restano[i]) return;
      e.classList.remove("due");
      e.classList.add("muta");
    });
  }
  /* Il testo di `el` è più largo del suo riquadro? `scrollWidth` resta come
     seconda prova: se un browser misurasse il testo solo fino ai puntini,
     prenderebbe almeno i tagli da un pixel in su, come prima. */
  function tagliata(el) {
    var r = document.createRange();
    r.selectNodeContents(el);
    return r.getBoundingClientRect().width > el.getBoundingClientRect().width + 0.01 ||
           el.scrollWidth > el.clientWidth || el.scrollHeight > el.clientHeight + 1;
  }

  /* ---- il tabellone: le misure ------------------------------------------------
     ⭐ Quanto possono essere grandi i numeri lo dice lo SPAZIO CHE C'È, misurato
     sulla pagina, non una costante: il riquadro della classifica (`.tbwrap`),
     che nella vista del tabellone prende tutto quello che resta della finestra
     (alta 100svh, così le barre di Safari non spingono i comandi fuori) tolti
     l'intestazione, la striscia, gli avvisi e la barra dei comandi. Si rifanno
     quando quel riquadro cambia (ResizeObserver: un avviso che compare, la
     fascia «Aggiorna», la finestra girata), quando cambiano il numero di righe,
     le colonne o i decimali, e tornando dalle impostazioni (a tabellone
     nascosto non c'è niente da misurare). La striscia ha misure sue, solo CSS.

     La classifica, nelle due disposizioni: per ognuna la misura più grande che
     fa stare tutte le righe in altezza e la riga in larghezza (le larghezze delle
     colonne vengono da COLONNE, il resto da `RIGA` e `DOPPIA`, proporzioni del
     foglio di stile in `--fs`), e vince quella coi numeri più grandi. Sotto
     MIN_FS (l'ultimo giro) non si scende: la classifica scorre, e la barra dei
     comandi, appiccicata in fondo, resta raggiungibile. Il nome non scende mai
     sotto i 16 px (CSS). Dopo aver scritto le misure si controlla la pagina vera
     (la riga sta in larghezza? la classifica in altezza?) e si corregge: le
     proporzioni sono una stima, il controllo no. */
  var MIN_FS = 24, MAX_RIGA = 120, MAX_DOPPIA = 160;
  var MIN_NOME = 16, MIN_PICCOLO = 11, MIN_TAG = 12, MIN_BST = 14;
  var CIFRA = 0.65;                 // una cifra (tabulare, in grassetto), in em
  var RIGA = {
    /* in em della propria cella: un tempo a due decimali con gli zeri davanti
       smorzati («0:07.23»), e quanto costa ogni decimale in più; in --fs: la
       posizione (senza la striscia), la benzina, il padding di una cella a
       destra e a sinistra */
    tempo: 3.45, dec: 0.65, pos: 1.31, benzina: 1.25, pad: 0.4,
    nomeCar: 4.2,                   // il nome: almeno ~7 lettere (in misura del nome)
    nomeMin: 3                      // …o cinque, accanto al distacco più largo
  };
  /* Le righe doppie, in --fs: posizione (riquadro e spazio accanto), padding e
     spazi fra le colonne, senza la striscia. */
  var DOPPIA = { pos: 1.1, spazi: 0.9 + 0.34, gap: 0.3 };
  function misuraMigliore(fs) { return Math.max(MIN_BST, fs * 0.5); }

  var chiaveMisure = null, misuraChiesta = false, altezzaTesta = 22;
  var daMisurare = { colonne: ["giri", "ultimo", "migliore"], vista: "giri", cifre: 2, varia: 0, circa: false, posCifre: 1, gapDec: false, box: false };
  var misure = { fs: null, righe: null, acapo: null, cede: null };

  function chiediMisura() {
    if (misuraChiesta) return;
    misuraChiesta = true;
    requestAnimationFrame(function () { misuraChiesta = false; misura(); etichetteIntere(true); });
  }

  function scrivi(nome, val) {
    if (misure[nome] === val) return false;
    misure[nome] = val;
    if (nome === "righe" || nome === "acapo" || nome === "cede") els.race.setAttribute("data-" + nome, val);
    else els.race.style.setProperty("--" + nome, val + "px");
    return true;
  }

  /* Le scritte (etichette, targhette, intestazioni) si MISURANO col carattere
     vero della pagina, non si stimano a lettere: «persönliche Bestzeit» e
     «giro veloce» non sono lunghe uguali, e sull'iPad il carattere non è quello
     di Chromium. */
  var tela = document.createElement("canvas").getContext("2d");
  var famiglia = getComputedStyle(document.body).fontFamily || "sans-serif";
  function largoTesto(testo, px, peso, maiuscolo, spaziatura) {
    var s = maiuscolo ? String(testo).toUpperCase() : String(testo);
    tela.font = (peso || 700) + " " + px + "px " + famiglia;
    return tela.measureText(s).width + (spaziatura || 0) * px * s.length;
  }
  /* la parola più lunga di un'intestazione di colonna, che va a capo fra le parole */
  function parolaLunga(testo, px) {
    return String(testo).split(/\s+/).reduce(function (m, p) {
      return Math.max(m, largoTesto(p, px, 700, true, 0.06));
    }, 0);
  }
  /* una targhetta («riserva», «box»): testo, padding e margine a sinistra */
  function largoTag(testo, px) { return largoTesto(testo, px, 800, false, 0.02) + px * 1.6 + 2; }
  /* il bordo del colore del posto, a sinistra di ogni riga (CSS: clamp(10px,
     --fs × 0,24, 24px)) */
  function bordoPosto(fs) { return Math.min(24, Math.max(10, fs * 0.24)); }
  /* il distacco più largo che si può scrivere («+1:02.3», «+12 giri»), in
     grassetto, alla misura `px`, col suo spazio prima */
  function largoDistacco(px) {
    return Math.max(largoTesto("+0:00.0", px, 800), largoTesto(t("gap.laps", { n: 12 }), px, 800),
                    daMisurare.gapDec ? largoTesto(t("gap.laps", { n: numero(12.8, 1) }), px, 800) : 0) + px * 0.5;
  }
  /* la misura del distacco per una misura del nome `nf` (CSS: max(16px, .8em)) */
  function misuraDistacco(nf) { return Math.max(MIN_NOME, nf * 0.8); }
  /* «▲12» accanto al nome, per una misura del nome `nf` (CSS `.var`: max(14px,
     .7em), e .35em di spazio prima); niente, se nessuna riga ne ha */
  function largoVariazione(nf) {
    if (!daMisurare.varia) return 0;
    var px = Math.max(MIN_BST, nf * 0.7);
    return largoTesto("▲" + "8".repeat(daMisurare.varia), px, 800) + px * 0.35 + 1;
  }
  /* la targhetta «box» accanto al nome, solo quando le misure la tengono
     (`daMisurare.box`, vedi renderBoard) */
  function largoBox(nf) { return daMisurare.box ? largoTag(t("tbl.pit"), Math.max(MIN_TAG, nf * 0.5)) : 0; }
  /* quello che le larghezze delle colonne sanno della vista di adesso */
  function metro(d) {
    return { dd: Math.max(0, d - 2), cifre: daMisurare.cifre, circa: daMisurare.circa, posCifre: daMisurare.posCifre,
             centesimi: daMisurare.centesimi };
  }

  /* Altezza di una riga e larghezza minima, in px, per una misura `fs`. Le
     scritte piccole hanno i loro minimi (nome 16 px, sottotitolo 11 px,
     etichette 10 px, targhette 12 px): sotto una certa misura non scalano più. */
  function rigaAlta(fs) {
    var nf = Math.max(MIN_NOME, fs * 0.5), sf = Math.max(MIN_PICCOLO, nf * 0.52);
    var nome = nf * 1.1 + sf * 1.3 + 4;
    return Math.max(fs * 1.1, nome) + fs * 0.28 + 2 + fs * 0.08;
  }
  function rigaLarga(fs, d) {
    var nf = Math.max(MIN_NOME, fs * 0.5), sf = Math.max(MIN_PICCOLO, nf * 0.52);
    var m = metro(d), pad = fs * RIGA.pad;
    var thPx = Math.min(12, Math.max(10, fs * 0.3));
    /* ogni colonna: il suo numero, o la parola più lunga dell'intestazione */
    var cols = colonneDaMisurare().reduce(function (s, c) {
      return s + Math.max(c.larga(fs, m), parolaLunga(titolo(c), thPx) + pad);
    }, 0);
    /* il nome sta stretto, ma accanto il distacco (a 0,8 del nome) e
       sotto la targhetta («record personale») devono starci interi: il distacco
       è un numero, la targhetta il significato del verde scritto a parole. Col
       distacco più largo il nome tiene almeno cinque lettere (o la targhetta
       «box» e un paio), senza almeno le sue sette: con meno, coi nomi lunghi i
       numeri crescevano e i nomi perdevano metà delle lettere. */
    var targa = Math.max(largoTesto(t("tbl.pb"), sf, 800), largoTesto(t("tbl.fast"), sf, 800)) + sf * 1.35 + 4;
    var lv = largoVariazione(nf) + largoBox(nf);
    var chi = Math.max(nf * RIGA.nomeCar + lv, nf * RIGA.nomeMin + largoDistacco(misuraDistacco(nf)) + lv, targa);
    return bordoPosto(fs) + fs * RIGA.pos + cols + chi + pad + 2;
  }
  /* Le colonne di adesso, come sono nella vista di adesso (vedi `colonna`). */
  var senzaCedevoli = false;   // le colonne `cede` sono tolte (vedi misura)
  function colonneDaMisurare() {
    return daMisurare.colonne.filter(function (k) { return !(senzaCedevoli && COLONNE[k].cede); })
      .map(function (k) { return colonna(k, daMisurare.vista); });
  }
  /* Le righe doppie, dalle misure delle colonne (`dp` in COLONNE). Sopra il
     nome, e sulla stessa riga distacco e posto (e il totale dal vivo, nella
     gara a manche: `testa`); sotto, in fila, i numeri con le loro etichette
     sopra, e a destra quelli in `pila` (il migliore, e sopra la benzina se c'è),
     che si sommano in altezza. */
  function doppiaAlta(fs, aCapo) {
    var nf = Math.max(MIN_NOME, fs * 0.44);
    var lf = Math.min(17, Math.max(10, fs * 0.2));
    var sopra = nf * 1.1, fila = 0, pila = 0;
    colonneDaMisurare().forEach(function (c) {
      var h = c.dp.alta(fs, lf, aCapo);
      if (c.dp.testa) sopra = Math.max(sopra, h);
      else if (c.dp.pila) pila += h;
      else fila = Math.max(fila, h);
    });
    return sopra + Math.max(fila, pila) + fs * 0.22 + 2 + fs * 0.1;
  }
  /* In larghezza: i numeri in fila (il numero, o la sua etichetta se è più
     larga: «RECORD PERSONALE» sopra l'ultimo giro deve starci intera), più la
     più larga di quelle in pila; sopra, su tutta la riga, il nome con qualche
     lettera e il distacco intero, a 0,8 del nome (e accanto quelle in `testa`).
     `DOPPIA.spazi` conta gli spazi fra tre colonne (giri, ultimo giro, migliore):
     ogni colonna in più ne aggiunge uno (`DOPPIA.gap`). `aCapo`: l'etichetta su
     due righe, per gli schermi stretti in cui su una sola non ci starebbe al
     minimo (il tedesco a 320 px); allora conta solo la parola più lunga, e
     l'altezza ne mette due a tutte le righe (CSS `data-acapo`), perché la riga
     non cresca quando arriva un record. */
  function doppiaLarga(fs, d, aCapo) {
    var lf = Math.min(17, Math.max(10, fs * 0.2));
    var m = metro(d);
    var et = aCapo ? function (x) { return parolaLunga(x, lf); }
                   : function (x) { return largoTesto(x, lf, 700, true, 0.06); };
    var fila = 0, pila = 0, colonneFila = 0, testa = 0;
    colonneDaMisurare().forEach(function (c) {
      var w = c.dp.larga(fs, m, et(titolo(c)), et, lf);
      if (c.dp.testa) testa += w + fs * 0.3;
      else if (c.dp.pila) pila = Math.max(pila, w);
      else { fila += w; colonneFila++; }
    });
    var nf = Math.max(MIN_NOME, fs * 0.44);
    var nome = nf * 2.5 + largoDistacco(misuraDistacco(nf)) + largoVariazione(nf) + largoBox(nf) + testa;
    var spazi = DOPPIA.spazi + Math.max(0, colonneFila + (pila > 0 ? 1 : 0) - 3) * DOPPIA.gap;
    return bordoPosto(fs) + fs * (DOPPIA.pos + spazi) + 2 + Math.max(fila + pila, nome);
  }
  /* La misura più grande fra `lo` e `hi` per cui `entra(fs)` è vero. */
  function cerca(entra, lo, hi) {
    if (!entra(lo)) return lo - 1;
    for (var k = 0; k < 24; k++) { var m = (lo + hi) / 2; if (entra(m)) lo = m; else hi = m; }
    return lo;
  }

  /* ⭐ Andata e ritorno dalle impostazioni senza cambiare niente: le misure
     restano quelle che erano. La misura si prende quando cambia qualcosa (la
     finestra, le righe, le colonne, la lingua), non a ogni giro, e il controllo
     sulla pagina vera dipende da com'è la classifica in quel momento: rifatta
     più tardi, a gara avviata, può dare un pixel o due in più (succede anche
     allargando la finestra di un pixel). Tornando dal tabellone nascosto tutto
     chiede di rimisurare (la vista che ricompare, il riquadro che torna ad
     avere un'altezza), e i numeri facevano un salto sotto gli occhi, per
     niente. `firmaMisure` dice con che cosa è misurata la classifica; quella
     presa lasciando il tabellone (`firmaUscita`) vale finché, tornati, è
     ancora la stessa: alla prima cosa cambiata davvero si misura, e da lì
     come sempre. Vale solo se, lasciando il tabellone, la classifica era
     davvero misurata così (`firmaFatta`, scritta in fondo a ogni misura) e
     nessuna misura era in attesa: una pagina aperta direttamente sulle
     impostazioni, o un cambio arrivato un attimo prima di ⚙, tornando si
     misurano. */
  var firmaUscita = null, firmaFatta = null;
  function firmaMisure() {
    if (els.vistaTab.hidden || els.tbwrap.hidden || !els.board.children.length) return null;
    var r = els.tbwrap.getBoundingClientRect();
    return [Math.round(r.width * 10), Math.round(r.height * 10), els.tbwrap.clientWidth,
            els.board.children.length, chiaveMisure, I18N.current].join("|");
  }

  function misura() {
    /* ⭐ Le due viste: a tabellone nascosto (si è nelle impostazioni), o con
       l'invito al posto della classifica, non c'è niente da misurare: un
       elemento nascosto non ha dimensioni. Si rifà tornando al tabellone
       (`mostraVista`) e quando la classifica ricompare (`renderInvito`). */
    if (els.vistaTab.hidden || els.tbwrap.hidden) return;
    var n = els.board.children.length;
    var d = dec();

    if (!n) return;
    if (firmaUscita) {
      if (firmaMisure() === firmaUscita) return;
      firmaUscita = null;
    }

    /* ⭐ Lo spazio della classifica è quello del suo riquadro: nella vista a
       tutto schermo `.tbwrap` prende tutto quello che resta fra la striscia e la
       barra dei comandi (flex: 1 1 0), qualunque cosa contenga. È lo stesso
       numero che fino alla 0.10.3 si calcolava a pezzi (altezza della finestra,
       meno la barra dei comandi coi suoi 6 + 12 px, meno gli avvisi, meno la
       cima della classifica): a parità di spazio le misure sono le stesse. */
    var altoWrap = els.tbwrap.getBoundingClientRect().height;
    /* l'intestazione delle colonne, che si vede solo con una riga per guidatore */
    if (misure.righe !== "doppia" && els.boardHead.offsetHeight > 4) altezzaTesta = els.boardHead.offsetHeight;
    var testa = altezzaTesta;
    var largo = els.tbwrap.clientWidth;
    var altoRiga = altoWrap - testa;
    var altoDoppia = altoWrap;

    function stima(alta, larga, alto, max) {
      var w = cerca(function (fs) { return larga(fs, d) <= largo; }, 8, max);
      var h = cerca(function (fs) { return n * alta(fs) <= alto; }, 8, max);
      return { w: w, h: h, fs: Math.min(w, h, max) };
    }
    function disposizioni() {
      var r = stima(rigaAlta, rigaLarga, altoRiga, MAX_RIGA);
      var dd = stima(doppiaAlta, doppiaLarga, altoDoppia, MAX_DOPPIA);
      /* l'etichetta dell'ultimo giro non ci sta su una riga nemmeno al minimo:
         la si manda a capo, se così si guadagna */
      var aCapo = false;
      if (dd.w < MIN_FS) {
        var dd2 = stima(function (fs) { return doppiaAlta(fs, true); },
                        function (fs, d) { return doppiaLarga(fs, d, true); }, altoDoppia, MAX_DOPPIA);
        if (dd2.w > dd.w) { dd = dd2; aCapo = true; }
      }
      return { r: r, dd: dd, aCapo: aCapo };
    }
    /* ⭐ Nessuna delle due disposizioni entra in larghezza nemmeno al minimo:
       prima di scendere sotto il minimo cedono le colonne che si possono
       togliere (`cede` in COLONNE: le proiezioni, «→26» e «→97»), e solo dopo,
       se ancora non basta, la misura scende (vedi «Minimi» in CLAUDE.md). A
       320 px in tedesco la classifica della manche scendeva a 12 px per far
       stare la stima, cioè il numero meno importante della riga. Si nascondono
       col CSS (`data-cede`), senza ridisegnare: il lettore di schermo le perde
       con la vista. */
    senzaCedevoli = false;
    var k = disposizioni();
    if (k.r.w < MIN_FS && k.dd.w < MIN_FS && daMisurare.colonne.some(function (c) { return COLONNE[c].cede; })) {
      senzaCedevoli = true;
      k = disposizioni();
    }
    var r = k.r, dd = k.dd;
    scrivi("cede", senzaCedevoli ? "1" : "0");
    scrivi("acapo", k.aCapo ? "1" : "0");
    var scelta;
    if (r.w < MIN_FS && dd.w < MIN_FS) scelta = { righe: "doppia", fs: Math.max(8, dd.w) };
    else if (r.w < MIN_FS) scelta = { righe: "doppia", fs: Math.max(MIN_FS, dd.fs) };
    else if (dd.w < MIN_FS) scelta = { righe: "riga", fs: Math.max(MIN_FS, r.fs) };
    /* Tutte e due sotto il minimo in altezza: la riga, che ne fa stare di più
       in uno schermo. Altrimenti la più grande, con un po' di preferenza per la
       riga, che si legge come un tabellone. */
    else if (r.fs < MIN_FS && dd.fs < MIN_FS) scelta = { righe: "riga", fs: MIN_FS };
    else if (dd.fs > r.fs * 1.08) scelta = { righe: "doppia", fs: dd.fs };
    else scelta = { righe: "riga", fs: Math.max(MIN_FS, r.fs) };

    scrivi("righe", scelta.righe);
    var fs = Math.floor(scelta.fs);
    scrivi("fs", fs);

    /* il controllo sulla pagina vera, al massimo quattro volte: la riga sta in
       larghezza? la classifica sta nello spazio? E, una volta sola, il
       contrario: se sta in larghezza e avanza altezza, la stima era prudente
       (l'altezza della riga cresce meno della misura, perché nome e sottotitolo
       hanno i loro minimi), e si cresce fino a riempirla, senza passare la stima
       della larghezza. Dopo la crescita si può solo scendere: niente altalena.
       ⚠️ «Sta in larghezza» lo dice `scrollWidth` solo perché, con le righe
       doppie, i numeri non si stringono sotto la loro larghezza (CSS: td.num):
       con le celle libere di stringersi la griglia sovrapponeva i numeri, e qui
       nessuno se ne accorgeva. */
    var cresciuto = false;
    for (var giro = 0; giro < 4; giro++) {
      var nuovo = fs;
      var sw = els.tbwrap.scrollWidth, cw = els.tbwrap.clientWidth;
      var stretta = sw > cw + 1;
      if (stretta) nuovo = Math.floor(fs * cw / sw * 0.98);
      if (misure.righe === "riga" && nuovo < MIN_FS && dd.w >= MIN_FS) {
        scrivi("righe", "doppia");
        nuovo = Math.floor(Math.max(MIN_FS, dd.fs));
      }
      var doppia = misure.righe === "doppia";
      var spazio = doppia ? altoDoppia : altoRiga + testa;
      var tetto = Math.floor(doppia ? Math.min(dd.w, MAX_DOPPIA) : Math.min(r.w, MAX_RIGA));
      var alta = els.boardTable.getBoundingClientRect().height;
      if (nuovo === fs && alta > spazio + 1 && fs > MIN_FS) {
        nuovo = Math.max(MIN_FS, Math.floor(fs * spazio / alta));
      } else if (nuovo === fs && !stretta && !cresciuto && alta < spazio - 4 && fs < tetto) {
        nuovo = Math.min(tetto, Math.floor(fs * spazio / alta));
        cresciuto = true;
      }
      if (nuovo === fs) break;
      fs = nuovo;
      scrivi("fs", fs);
    }
    firmaFatta = firmaMisure();
  }

  window.addEventListener("resize", chiediMisura);
  if (window.visualViewport) window.visualViewport.addEventListener("resize", chiediMisura);
  if ("ResizeObserver" in window) {
    /* Quello che sta intorno alla classifica cambia misura da solo (un avviso
       che compare, i pulsanti che vanno a capo, la striscia che cambia lingua):
       solo quello, non la classifica, che cambia proprio perché la misuriamo. */
    var osservatore = new ResizeObserver(chiediMisura);
    [els.testata, els.testa, els.dock, els.sysNote, els.mancheNote, els.boardEmpty]
      .forEach(function (el) { if (el) osservatore.observe(el); });
    /* …e il riquadro della classifica, che è lo spazio che si misura: cambia
       anche per quello che sta FUORI dal tabellone (la fascia «Aggiorna» che
       compare, la vista che torna a video dopo le impostazioni). Il bordo, non
       il contenuto: una barra di scorrimento che compare non è un cambio. */
    try { osservatore.observe(els.tbwrap, { box: "border-box" }); } catch (e) { osservatore.observe(els.tbwrap); }
  }

  /* Una gara a manche è aperta dal via della prima manche alla fine della
     gara: lì sistema, modalità e campi delle manche non si cambiano (la serie va
     avanti con le regole con cui è partita, e un altro sistema entrerebbe a
     metà). Nel GP e in pratica non c'è (infoManche() è null). */
  function serieAperta() { return race.inCorso() && !!race.infoManche(); }

  function renderState() {
    els.stateVal.textContent = t("state." + race.state);
    /* Il numero della manche lo dice la cella guida, alla misura delle note (a
       12 px, qui nell'etichetta, da 2 m non si leggeva). */
    var tg = race.traguardo(preferenza());
    /* Lo stato cambia colore: da lontano il colore si legge prima della parola,
       e spesso è l'unica cosa che serve sapere. */
    els.stateBox.className = "cella stato" +
      (race.state === "running" ? " on"
       : race.state === "paused" || race.state === "countdown" || race.state === "break" ? " warn"
       : race.state === "finished" ? " done" : "");
    renderTesta();

    var inGara = race.state === "running";
    var inPausa = race.state === "paused";
    var inSemaforo = race.state === "countdown";
    /* Fra una manche e l'altra: «Via!» fa partire la manche dopo, «Stop» chiude
       la gara con le manche corse. Nel secondo di tolleranza dopo lo scadere
       «Via!» resta spento: il motore lo prenderebbe (chiude la tolleranza e fa
       partire la manche dopo), ma così il giro in arrivo nella tolleranza
       andrebbe perso. */
    var fraManche = race.state === "break";
    var tolleranza = tg.tipo === "scaduta";

    /* Quando comanda la centralina (DS200/DS300) i pulsanti di gara sono una
       bugia: l'app non puo' far partire niente, e premerli servirebbe solo a
       raccontare una storia diversa da quella che si vede in pista. Restano
       spenti, con scritto perche'. "Azzera" resta acceso: e' locale, e serve
       anche a tirarsi fuori se la centralina non annuncia mai la fine. */
    var comandaSistema = race.authority === "sistema";
    /* Un sistema che questo browser non sa usare resta scelto solo quando
       l'indirizzo limita il menu (?sistemi=…): «Connetti» e «Via!» allora si
       spengono, invece di non fare niente in silenzio. */
    var inutilizzabile = !sistema && !sceltoUsabile();
    els.connect.disabled = inutilizzabile;
    /* Durante il semaforo «Via!» è già stato premuto: un secondo click non
       rifà il semaforo. «Stop» invece resta acceso, se il semaforo è del sistema
       (oXigen, la simulazione): annulla la partenza. */
    els.start.disabled = comandaSistema || inGara || inPausa || inSemaforo || inutilizzabile || tolleranza;
    els.pause.disabled = comandaSistema || (!inGara && !inPausa);
    scriviChiave(els.pause, inPausa ? "btn.resume" : "btn.pause");
    var semDelSistema = inSemaforo && !!sistema && !!caps.control && !!caps.startSequence;
    els.stop.disabled = comandaSistema || (!inGara && !inPausa && !semDelSistema && !fraManche);
    els.csv.disabled = race.guidatori.length === 0;
    /* Il sistema si cambia da scollegati, e non a gara a manche aperta; e a
       gara a manche aperta nemmeno la modalità e i campi delle manche (la
       serie va avanti con le regole con cui è partita). */
    var aperta = serieAperta();
    els.sys.disabled = !!sistema || aperta;
    els.mode.disabled = aperta;
    aggiornaModalita();
    [els.mancheN, els.mancheMin, els.intervalloMin].forEach(function (c) { c.disabled = aperta; });
    renderNotaManche();
    /* Cosa fanno i pulsanti: quando comanda la centralina, perché sono spenti;
       quando il sistema li esegue a modo suo (oXigen: semaforo, auto ferme), che
       cosa succede in pista. Lo dichiara il sistema (`def.ctrlKey`). */
    var defSel = (sistema && sistema.def) || SISTEMI.get(els.sys.value);
    var chiave = comandaSistema ? "ctrl.systemRuns" : (defSel && defSel.ctrlKey) || null;
    els.ctrlNote.hidden = !chiave;
    if (chiave) els.ctrlNote.textContent = t(chiave);
    /* La nota sta nelle impostazioni («Pista»): sul tabellone, perché i comandi
       sono spenti lo dice il loro suggerimento. */
    [els.start, els.pause, els.stop].forEach(function (b) { b.title = comandaSistema ? t("ctrl.systemRuns") : ""; });

    /* ---- le due viste ---- */
    /* «Connetti» c'è anche nelle impostazioni («Pista») e nell'invito. */
    els.connect2.disabled = els.invConnetti.disabled = els.connect.disabled;
    /* Le impostazioni spente a gara aperta, col loro perché. */
    els.sysLock.hidden = !els.sys.disabled;
    if (els.sys.disabled) testo(els.sysLock, t(aperta ? "pista.lockSerie" : "pista.lock"));
    els.garaLock.hidden = !aperta;
    if (aperta) testo(els.garaLock, t("gara.lock"));
    renderGaraBar();
    renderInvito();
    renderRiassunti();
  }

  /* Quanti posti gestisce la pista collegata: 2 corsie sul DS200, 8 sul DS300 e
     sulla Ninco, 20 auto su oXigen. Il limite non cancella niente — i nomi che
     hai scritto sono roba tua — ma spegne "aggiungi" e segnala chi resta fuori. */
  function limitePosti() { return caps && caps.slots > 0 ? caps.slots : 99; }

  /* ⭐ Le caratteristiche del sistema si applicano APPENA LO SCEGLI, non solo
   * quando ti colleghi. Il DS200 gestisce 2 corsie e il DS300 otto: adesso che
   * sono due sistemi distinti l'app lo sa gia' dal menu, e lasciarti aggiungere
   * otto guidatori per poi toglierteli al collegamento e' un giro a vuoto.
   * (Prima non poteva saperlo: la voce era una sola e il numero di corsie
   * dipendeva dal baud, cioe' da un'opzione.)
   *
   * Stessa cosa per l'etichetta dei posti — "Corsia" o "Auto" — e per la colonna
   * della benzina: sono tutte cose che il sistema DICHIARA, non che scopre.
   * A collegamento avviato invece comandano le caps vive, che i frame possono
   * aver corretto: qui non si tocca niente. */
  function applicaCaps(c) {
    caps = c;
    document.body.classList.toggle("has-fuel", !!caps.fuel);
    race.authority = SISTEMI.authority(caps);
    /* ⭐ La modalità è sempre una che il sistema regge (RACE.modalitaAmmessa):
       la gara a manche vuole un sistema che fermi le auto allo scadere, e col
       DS200 non c'è nemmeno prima che la centralina mandi il programma. Prima
       del collegamento vale la preferenza salvata; a collegamento fatto quella
       di adesso (col DS200 la sceglie il programma della centralina). La
       preferenza non si tocca: si torna a lei scegliendo un altro sistema. */
    race.mode = RACE.modalitaAmmessa(sistema ? race.mode : cfg.mode, caps);
    fillModes();
  }

  function anteprimaSistema() {
    if (sistema) return;                       // collegati: comandano le caps vive
    var def = SISTEMI.get(els.sys.value);
    applicaCaps(def ? def.caps : SISTEMI.CAPS_DEFAULT);
    if (traguardoDelSistema()) { race.targetLaps = null; programma = null; }
    renderTraguardo(); renderRoster(); renderBoard(); renderState();
  }

  /* ⭐ Chi decide su quanti giri si corre.
   *
   * Se la gara la comanda la centralina, il traguardo e' SUO: lo programmi sulla
   * scatola e lei lo annuncia nel frame di partenza. L'app non deve chiederlo —
   * e soprattutto non deve ANNUNCIARE un numero che ha chiesto a te, perche'
   * quello non e' un dato: e' un desiderio. Finche' la centralina non parla il
   * traguardo e' semplicemente sconosciuto, e "—" e' l'unica cosa vera da
   * scrivere. E' lo stesso motivo per cui al contagiri abbiamo tolto il
   * cronometro che scorreva da solo. */
  function traguardoDelSistema() { return race.authority === "sistema"; }

  /* Il programma dichiarato dalla centralina: {kind, value} oppure null se non
     l'ha ancora detto. Vive qui e non nel motore perche' il motore sa fare due
     modalita' — pratica e GP a giri — mentre la centralina ne sa fare quattro,
     e le altre due le sappiamo solo RIPORTARE, non arbitrare. */
  var programma = null;

  /* `p`: un programma preciso (la riga di avviso lo ricorda per riscriverlo al
     cambio di lingua); senza, quello di adesso. */
  function testoProgramma(p) {
    if (p === undefined) p = programma;
    if (!p) return "—";
    var k = "prog.kind." + p.kind;
    return p.value > 0 ? t(k, { n: p.value }) : t(k, { n: "?" });
  }
  /* Come conta i giri la centralina, da solo («individuali», «totali»): il
     numero sta già nel valore della cella guida. */
  function qualificaProgramma() {
    return programma && (programma.kind === "laps" || programma.kind === "lapsTotal")
      ? t("prog.qual." + programma.kind) : "";
  }

  /* Il traguardo lo sappiamo? Con la centralina, solo dopo che l'ha detto. */
  function giriNoti() { return race.targetLaps != null && race.targetLaps > 0; }

  function renderTraguardo() {
    var suo = traguardoDelSistema();

    /* ⭐ La MODALITA' non si sceglie quando la gara la programma la centralina:
       lei sa correre a giri individuali, a giri totali, a tempo o in F1, e
       quella che sta correndo la dice nel frame di partenza. Un menu che ti fa
       scegliere fra "pratica" e "GP a giri" mentre la scatola sta correndo una
       F1 non e' una scelta: e' un modo di raccontarti una gara diversa da
       quella che hai davanti. Al suo posto compare quello che ha detto lei. */
    els.mode.hidden = suo;
    els.progVal.hidden = !suo;
    els.modeHint.hidden = !suo;
    els.modeHint.textContent = suo ? " — " + t("setup.modeFromBox") : "";
    if (suo) els.progVal.textContent = testoProgramma();

    /* ⭐ Col DS la casella dei giri sparisce del tutto, non si spegne soltanto:
       il numero lo dice gia' il programma qui accanto ("25 giri individuali"),
       e ripeterlo in una casella grigia vuol dire scrivere due volte lo stesso
       fatto e invitare comunque a modificarlo. Un dato, un posto. */
    els.laps.disabled = suo;
    if (suo) els.laps.value = giriNoti() ? race.targetLaps : "";
    /* ⭐ I campi della modalità: quelli che la sua definizione elenca in
       `opzioni` (il GP i giri, la gara a manche quante manche, la durata e
       l'intervallo), col `data-opzione` uguale nel markup. Lo dice la
       definizione, non il nome della modalità. Col DS nessuno: la gara la
       programma la centralina. La descrizione della modalità sta sotto. */
    var def = RACE.MODES[race.mode];
    var opzioni = (!suo && def && def.opzioni) || [];
    Array.prototype.forEach.call(document.querySelectorAll("[data-opzione]"), function (el) {
      el.hidden = opzioni.indexOf(el.getAttribute("data-opzione")) < 0;
    });
    els.modeDesc.hidden = suo;
    els.modeDesc.textContent = suo ? "" : t("mode." + race.mode + ".desc");
    renderCampiManche();
    renderSerieDs(suo);
    renderRiassunti();
  }

  /* I campi della gara a manche, dalla configurazione del motore (race.manche,
     passata per RACE.MANCHE.norma), e sotto quanto dura tutto. Con una manche
     sola l'intervallo non c'è: è la gara a tempo. */
  function renderCampiManche() {
    var mc = race.manche;
    if (!mc) return;
    var attivo = document.activeElement;
    if (attivo !== els.mancheN) els.mancheN.value = mc.n;
    if (attivo !== els.mancheMin) els.mancheMin.value = mc.durataMs / 60000;
    if (attivo !== els.intervalloMin) els.intervalloMin.value = mc.intervalloMs / 60000;
    if (mc.n === 1) els.intervalloFld.hidden = true;
    var min = function (ms) { return numero(ms / 60000, ms % 60000 ? 1 : 0); };
    els.mancheSum.textContent = mc.n === 1 ? t("setup.mancheSum1", { d: min(mc.durataMs) })
      : t("setup.mancheSum", { n: mc.n, d: min(mc.durataMs), p: min(mc.intervalloMs),
                               tot: Math.round((mc.n * mc.durataMs + (mc.n - 1) * mc.intervalloMs) / 60000) });
  }

  function renderLimite() {
    var max = limitePosti();
    var n = race.guidatori.length;
    els.addDriver.disabled = n >= max;
    var eccesso = race.guidatori.slice(max).map(function (g) { return g.slot; });
    els.slotNote.hidden = n < max;
    if (n > max) els.slotNote.textContent = t("setup.tooMany", { n: max, extra: eccesso.join(", ") });
    else if (n === max) els.slotNote.textContent = t("setup.atMax", { n: max });
  }

  /* Il tempo trascorso, piccolo accanto allo stato: gli zeri davanti in un
     <span> a parte, smorzati dal CSS. I due pezzi si creano una volta e qui si
     cambia solo il testo: il testo intero resta «0:00.00» (anche dopo Azzera),
     come lo leggono i test e il lettore di schermo. La funzione che lo scrive è
     una sola, RACE.formatClock. */
  var clockZz = document.createElement("span"), clockNn = document.createTextNode("");
  clockZz.className = "zz";
  els.clock.textContent = "";
  els.clock.appendChild(clockZz); els.clock.appendChild(clockNn);
  var cifreOrologio = 0;
  function renderClock() {
    /* Gara a manche: l'ora, anche se il timer arriva tardi; il tempo che resta
       nella cella guida, se è cambiato; «Un minuto». Nel GP non fa niente. */
    guarda();
    if (guidaViva) unMinuto(renderTesta());
    var s = RACE.formatClock(race.elapsedMs());
    var m = /^(0:0?)(\d.*)$/.exec(s);
    var zz = m ? m[1] : "", nn = m ? m[2] : s;
    if (clockZz.textContent !== zz) clockZz.textContent = zz;
    if (clockNn.nodeValue !== nn) clockNn.nodeValue = nn;
    /* dopo dieci minuti, o un'ora, il tempo trascorso si allunga: l'etichetta
       dello stato può non starci più */
    if (s.length !== cifreOrologio) { cifreOrologio = s.length; etichetteIntere(); }
    /* la riga «gara in corso» delle impostazioni: il tempo senza i centesimi
       (lì serve sapere a che punto è la gara, non leggerla) */
    if (!els.vistaImp.hidden && !els.garaBar.hidden) testo(els.gbTempo, s.replace(/\.\d+$/, ""));
    requestAnimationFrame(renderClock);
  }

  /* «Un minuto» (gara a manche, casella «Un minuto alla fine»): quando il tempo
     che resta passa sotto il minuto, in gara. È un annuncio, non una regola,
     quindi si decide qui. Con manche da mezzo minuto non si dice (il tempo non
     «scende» sotto il minuto: parte già sotto), e dopo una pausa nemmeno, se la
     pausa era già sotto il minuto. */
  var minuto = { indice: null, resta: null };
  function unMinuto(trg) {
    if (!trg || trg.tipo !== "tempo" || race.state !== "running") { minuto.resta = null; return; }
    if (minuto.indice !== trg.indice) { minuto.indice = trg.indice; minuto.resta = trg.restaMs; return; }
    if (minuto.resta != null && minuto.resta > 60000 && trg.restaMs <= 60000 && cfg.voce.minuto) {
      annuncia(null, t("tts.oneMinute"), true);
    }
    minuto.resta = trg.restaMs;
  }

  /* ---- opzioni del sistema -------------------------------------------------- */
  /* Nessun controllo e' cablato nella pagina: ogni sistema dichiara le sue
     opzioni in `def.options` e qui le disegniamo. Aggiungere un sistema non
     richiede di toccare l'HTML. */
  function valoriOpzioni(def) {
    var v = Object.assign({}, cfg.opts[def.id]);
    (def.options || []).forEach(function (o) {
      /* Un'opzione con `leggi`/`salva` non è del cronometro: vive altrove e la
         condividono altre pagine (il fattore del tempo sul giro di oXigen, che
         è lo stesso di chron02). Si legge e si scrive lì, non in `cfg`. */
      if (o.leggi) v[o.id] = o.leggi();
      else if (v[o.id] != null && !valoreBuono(o, v[o.id])) v[o.id] = null;
      if (v[o.id] == null) v[o.id] = o.dflt;
    });
    return v;
  }
  /* Un valore salvato vale se ha la forma che il suo campo ci scrive: un numero
     o un testo per un menu, un sì o no, un testo, un numero. Altrimenti quello di
     serie: un oggetto storto nel campo (`"seed":{"toString":1}`) lanciava
     disegnandolo, e la pagina restava senza opzioni (vedi `normaCfg`). Per un
     menu non si guarda se il valore è fra le sue voci: un valore fuori menu (una
     velocità della simulazione scritta a mano, 12×) il sistema lo prende com'è,
     ed era già così; si guarda solo che non possa lanciare. */
  function valoreBuono(o, x) {
    if (o.type === "select") return typeof x === "number" || typeof x === "string";
    if (o.type === "checkbox") return typeof x === "boolean";
    if (o.type === "text") return typeof x === "string";
    return typeof x === "number" && isFinite(x);
  }

  /* Le opzioni per il sistema, alla nascita (create) e quando cambiano
     (aggiorna): i valori, quanti guidatori e quali posti. */
  function opzioniSistema(def) {
    return {
      values: valoriOpzioni(def),
      cars: race.guidatori.length || 4,
      posti: race.guidatori.map(function (g) { return g.slot; })
    };
  }
  /* ⭐ Un'opzione cambiata (o un guidatore aggiunto o tolto) a sistema
     collegato arriva SUBITO al sistema, che la prende da quando vale (`vale`
     nella definizione dell'opzione: vedi registry.js). Fino alla 0.9.0 la
     pagina la salvava e basta, e il sistema, che le opzioni le legge nascendo,
     la vedeva solo dal collegamento dopo: con ogni probabilità è il semaforo
     scelto a sistema collegato che l'utente ha visto arrivare «alla seconda
     gara» (30/12/2026). */
  function aggiornaSistema() {
    if (sistema && sistema.aggiorna && sistema.def) sistema.aggiorna(opzioniSistema(sistema.def));
  }

  /* ⭐ Dove si disegna un'opzione del sistema: tutte nella sezione «Pista» delle
     impostazioni, col sistema che le dichiara (le avanzate nel loro riquadro
     chiuso: il baud, «A fine gara» e «Fra le manche» di oXigen, il fattore),
     tranne quelle elencate qui, che sono scelte di gara e stanno nella sezione
     «Gara». Oggi una sola: il semaforo. L'elenco sta qui e non nelle
     definizioni dei sistemi, che dicono che cosa sa fare una pista, non come è
     fatta questa pagina. */
  var OPZIONI_DI_GARA = { semaforo: true };
  function opzioneSemaforo(def) {
    return (def && (def.options || []).filter(function (o) { return o.id === "semaforo"; })[0]) || null;
  }

  function renderOpzioni() {
    var def = SISTEMI.get(els.sys.value);
    els.sysOpts.innerHTML = "";
    /* ⭐ Il semaforo è un'opzione del sistema, ma è una scelta di GARA: si
       disegna nella sezione «Gara» (`OPZIONI_DI_GARA`). Se il sistema non ce
       l'ha e la gara la comanda la centralina, lì c'è scritto che il semaforo
       è il suo; altrimenti il riquadro non c'è. */
    els.garaOpts.innerHTML = "";
    var haSem = !!opzioneSemaforo(def);
    var semSuo = !haSem && !!def && SISTEMI.authority(def.caps) === "sistema";
    els.garaOpts.hidden = !haSem;
    els.semBox.hidden = !semSuo;
    els.garaSem.hidden = !haSem && !semSuo;
    els.sysDesc.textContent = def ? t(def.descKey) : "";
    /* La targhetta di stato del sistema (le classi di ui.css): quanto ci si può
       fidare. Gialla «mai provato» finché nessuno l'ha provato su hardware;
       «beta» è la gialla di «funziona in parte» col suo testo, come nell'indice. */
    els.sysBadge.hidden = !(def && def.fiducia);
    if (def && def.fiducia) {
      els.sysBadge.className = "badge " + (def.fiducia === "beta" ? "partial" : def.fiducia);
      els.sysBadge.textContent = t("badge." + def.fiducia);
    }
    renderAiuto(def);
    /* Una riga accanto ai guidatori, se il sistema ne ha una (la simulazione:
       a gara iniziata chi togli esce subito, chi aggiungi corre dalla gara dopo). */
    els.postiNota.hidden = !(def && def.postiNotaKey);
    els.postiNota.textContent = def && def.postiNotaKey ? t(def.postiNotaKey) : "";
    if (!def || !def.options || !def.options.length) { els.sysOpts.hidden = els.sysOptsBox.hidden = true; renderRiassunti(); return; }
    els.sysOpts.hidden = false;

    var valori = valoriOpzioni(def);
    var dettagli = null;
    def.options.forEach(function (o) {
      var lab = document.createElement("label");
      lab.className = "fld";
      var sp = document.createElement("span");
      sp.textContent = t(o.labelKey);
      /* nella sezione «Gara» il titolo del riquadro dice già «Semaforo»:
         l'etichetta resta per il lettore di schermo */
      var diGara = OPZIONI_DI_GARA[o.id] === true;
      if (diGara && !(o.vale || o.valeKey)) sp.className = "sr";
      /* Da quando vale, se non vale subito: nell'etichetta, non sotto il campo
         (una riga in più sotto un campo sfalsa la fila: i campi si allineano in
         fondo), come «la decide la centralina» accanto alla modalità. */
      if (o.vale || o.valeKey) {
        var vale = document.createElement("i");
        vale.className = "vale";
        vale.textContent = " — " + t(o.valeKey || "opt.vale." + o.vale);
        sp.appendChild(vale);
      }
      lab.appendChild(sp);

      var ctl;
      if (o.type === "select") {
        ctl = document.createElement("select");
        o.values.forEach(function (x) {
          var op = document.createElement("option");
          op.value = String(x.v);
          op.textContent = x.labelKey ? t(x.labelKey) : x.label;
          ctl.appendChild(op);
        });
        ctl.value = String(valori[o.id]);
      } else if (o.type === "checkbox") {
        ctl = document.createElement("input");
        ctl.type = "checkbox";
        ctl.checked = !!valori[o.id];
      } else if (o.type === "text") {
        ctl = document.createElement("input");
        ctl.type = "text";
        ctl.value = valori[o.id] == null ? "" : valori[o.id];
        ctl.placeholder = o.placeholderKey ? t(o.placeholderKey) : "";
        ctl.autocomplete = "off";
      } else {
        ctl = document.createElement("input");
        ctl.type = "number";
        if (o.min != null) ctl.min = o.min;
        if (o.max != null) ctl.max = o.max;
        if (o.step != null) ctl.step = o.step;
        ctl.value = valori[o.id];
        ctl.autocomplete = "off";
      }
      ctl.id = "opt-" + def.id + "-" + o.id;   // stabile: ci si aggancia dai test
      ctl.addEventListener("change", function () {
        var val = o.type === "checkbox" ? ctl.checked
                : o.type === "text" ? ctl.value
                : o.type === "select" ? (isNaN(+ctl.value) ? ctl.value : +ctl.value)
                : o.decimali ? (parseFloat(ctl.value) || o.dflt)
                : (parseInt(ctl.value, 10) || o.dflt);
        if (o.salva) {
          /* `salva` torna il valore che resta in vigore: se quello scritto non
             andava bene, nella casella torna quello di prima. */
          var tenuto = o.salva(val);
          if (tenuto != null && String(tenuto) !== ctl.value) ctl.value = tenuto;
        } else {
          if (!cfg.opts[def.id]) cfg.opts[def.id] = {};
          cfg.opts[def.id][o.id] = val;
          save(LS.cfg, cfg);
        }
        if (sistema && sistema.id === def.id) aggiornaSistema();
        renderRiassunti();
      });
      lab.appendChild(ctl);
      (diGara ? els.garaOpts : o.advanced ? avanzate() : els.sysOpts).appendChild(lab);
    });

    /* La spiegazione delle opzioni: fra le avanzate se ce ne sono (il baud),
       altrimenti sotto le opzioni, su una riga sua. Fino alla 0.9.0 andava solo
       fra le avanzate, e quella della simulazione («Con lo stesso seme…»), che
       avanzate non ne ha, non si vedeva più. */
    if (def.optionsHintKey) {
      var h = document.createElement("span");
      h.className = "hint";
      /* innerHTML: il testo è del nostro dizionario, e qualcuno ha un <b>. */
      h.innerHTML = t(def.optionsHintKey);
      (dettagli || els.sysOpts).appendChild(h);
    }
    els.sysOpts.hidden = els.sysOptsBox.hidden = !els.sysOpts.children.length;
    renderRiassunti();

    /* Le opzioni "avanzate" esistono ma non stanno addosso: il baud non si
       sceglie piu' — lo porta il sistema — e serve solo se stai provando
       qualcosa di strano. Creato pigramente: se non ce ne sono, niente riquadro. */
    function avanzate() {
      if (dettagli) return dettagli;
      dettagli = document.createElement("details");
      dettagli.className = "adv";
      var sum = document.createElement("summary");
      sum.textContent = t("setup.advanced");
      dettagli.appendChild(sum);
      els.sysOpts.hidden = els.sysOptsBox.hidden = false;
      els.sysOpts.appendChild(dettagli);
      return dettagli;
    }
  }

  /* ---- cosa serve perche' il sistema funzioni ------------------------------- */
  /* Lo dichiara il sistema (`def.help`): con oXigen sono le stesse condizioni che
     chron02 scrive accanto a «Connetti» (controller attivato e acceso normale,
     niente cartuccia analogica, ID diversi, calamite), perché quando i giri non
     arrivano la causa è quasi sempre lì e non nella pagina. Aperto all'inizio;
     se lo chiudi resta chiuso, anche alla prossima apertura della pagina. */
  function renderAiuto(def) {
    var h = def && def.help;
    els.sysHelp.innerHTML = "";
    els.sysHelp.hidden = !h;
    if (!h) return;
    if (!cfg.aiuto) cfg.aiuto = {};
    var det = document.createElement("details");
    det.className = "adv syshelp";
    det.open = cfg.aiuto[def.id] !== false;
    det.addEventListener("toggle", function () { cfg.aiuto[def.id] = det.open; save(LS.cfg, cfg); });
    var sum = document.createElement("summary");
    sum.textContent = t(h.titleKey);
    det.appendChild(sum);
    var ol = document.createElement("ol");
    ol.className = "how";
    (h.items || []).forEach(function (k) {
      var li = document.createElement("li");
      li.innerHTML = t(k);                    // il dizionario è nostro: grassetti e link
      ol.appendChild(li);
    });
    det.appendChild(ol);
    if (h.noteKey) {
      var n = document.createElement("p");
      n.className = "note";
      n.innerHTML = t(h.noteKey);
      det.appendChild(n);
    }
    els.sysHelp.appendChild(det);
  }

  /* Lo stato del collegamento, accanto a «Connetti»: se il sistema ha qualcosa
     da dire (il dongle oXigen: «dongle v4.15 · agganciato», «nessuna risposta»)
     lo dice lui, altrimenti basta lo stato. La nota sotto è l'avviso lungo (cosa
     fare se il dongle non è attivato): resta anche dopo «Disconnetti», perché
     dice cosa fare dopo, e se ne va al prossimo collegamento. */
  var ultimoStato = null, ultimaNota = null;
  function renderStatoSistema(s) {
    if (s !== undefined) {
      ultimoStato = s;
      if (s && s.state !== SISTEMI.STATUS.OFF) ultimaNota = s.noteKey ? { k: s.noteKey, p: s.noteParams } : null;
    }
    s = ultimoStato;
    var on = !!(s && s.state && s.state !== SISTEMI.STATUS.OFF);
    els.sysState.hidden = !on;
    if (on) {
      /* Un errore dice cosa è successo (il dettaglio); negli altri casi basta lo
         stato, se il sistema non ha una frase sua. */
      els.sysState.textContent = s.detailKey ? t(s.detailKey, s.detailParams)
        : (s.state === SISTEMI.STATUS.ERROR && s.detail) ? s.detail
        : t("sys.st." + s.state);
      els.sysState.className = "syspill " + s.state;
      /* sul telefono la barra lo accorcia coi puntini: intero nel suggerimento */
      els.sysState.title = els.sysState.textContent;
    }
    els.sysNote.hidden = !ultimaNota;
    els.sysNote.innerHTML = ultimaNota ? t(ultimaNota.k, ultimaNota.p) : "";
    /* Lo stesso stato (e lo stesso avviso) accanto al «Connetti» della sezione
       «Pista» delle impostazioni. */
    els.sysState2.hidden = els.sysState.hidden;
    els.sysState2.textContent = els.sysState.textContent;
    els.sysState2.className = els.sysState.className;
    els.sysNote2.hidden = els.sysNote.hidden;
    els.sysNote2.innerHTML = els.sysNote.innerHTML;
    renderRiassunti();
  }

  /* ---- semaforo --------------------------------------------------------------- */
  /* ⭐ Le luci le accende chi possiede i tempi — il sistema (sistemi/semaforo.js
     per oXigen e la simulazione, le fasi della centralina per il DS200) — e qui
     si disegnano e si suonano. L'ESITO non arriva con un evento a parte: lo dice
     lo stato del motore che esce da «Pronti…» (vedi `race.on('state')` qui
     sotto): verso «In gara» è il via, verso «In attesa» un Azzera (le luci
     spariscono in silenzio), verso qualunque altro stato un annullo. Così non
     c'è nessuna strada che lasci le luci accese: una strada nuova per uscire dal
     semaforo è comunque un cambio di stato.
     I soli tempi di qui sono di presentazione: il verde del via resta 1 s,
     l'ambra dell'annullo 1,2 s (1,5 col movimento ridotto). */
  var sem = { di: 0, accese: 0, fase: "spento" };     // fase: spento | rosso | via | ann
  var semTimer = null;
  var mqRidotto = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
  function movimentoRidotto() { return !!(mqRidotto && mqRidotto.matches); }
  function fermaTimerSem() { if (semTimer) { clearTimeout(semTimer); semTimer = null; } }

  /* Etichetta, descrizione per il lettore di schermo e cifre nascoste: da `sem`,
     così un cambio di lingua le riscrive senza toccare le luci accese. */
  function scriviSem() {
    var acceso = sem.fase !== "spento";
    els.clockLbl.hidden = acceso;
    els.semLbl.hidden = !acceso;
    if (acceso) els.clock.setAttribute("aria-hidden", "true");
    else els.clock.removeAttribute("aria-hidden");
    var testo = !acceso ? ""
      : sem.fase === "via" ? t("sem.go")
      : sem.fase === "ann" ? t("sem.cancelled")
      : sem.accese === 0 ? t("sem.aria0", { n: sem.di })
      : sem.accese === 1 ? t("sem.aria1", { n: sem.di })
      : t("sem.aria", { k: sem.accese, n: sem.di });
    if (acceso) els.luci.setAttribute("aria-label", testo);
    else els.luci.removeAttribute("aria-label");
    if (els.semSr.textContent !== testo) els.semSr.textContent = testo;
    scriviGuidaBar();                    // la riga «gara in corso» delle impostazioni
  }

  function semPulisci() {
    fermaTimerSem();
    sem.fase = "spento"; sem.accese = 0;
    els.clockFace.classList.remove("sem", "go", "ann");
    els.luci.hidden = true;
    scriviSem();
  }

  /* Il semaforo fuori vista quando si accende la prima luce (telefono in
     orizzontale, il DS che annuncia a pagina scorsa): ci si porta lì. Sulla
     BANDA, non sulla striscia: la banda è più alta (fino a 200 px contro 70), e
     portando in vista la sola striscia la banda poteva restare tagliata. Mai se
     stai scrivendo in un campo: la pagina non ti scappa da sotto le dita. */
  function scorriAlSemaforo() {
    var a = document.activeElement;
    if (a && (a.isContentEditable || a.tagName === "TEXTAREA" ||
        (a.tagName === "INPUT" && /^(text|number|search|email|tel|url|password)$/i.test(a.type || "text")))) return;
    try { els.clockFace.scrollIntoView({ block: "nearest", behavior: movimentoRidotto() ? "auto" : "smooth" }); } catch (e) {}
  }

  /* {type:'semaforo', luci, accese} dal sistema. Vale solo in «Pronti…»: fuori
     non c'è un semaforo da mostrare. Il bip suona solo se le luci accese
     AUMENTANO: un evento ripetuto non risuona (il DS manda ogni frame tre volte,
     e lì l'idempotenza la fa già il sistema; questa è la seconda cintura). */
  function luci(ev) {
    if (race.state !== "countdown") return;
    fermaTimerSem();
    var n = Math.max(1, Math.min(12, ev.luci | 0));
    var k = Math.max(0, Math.min(n, ev.accese | 0));
    var nuovo = sem.fase !== "rosso";
    var prima = nuovo ? 0 : sem.accese;
    if (nuovo || sem.di !== n) {
      Array.prototype.slice.call(els.luci.querySelectorAll(".lamp")).forEach(function (l) { l.remove(); });
      for (var i = 0; i < n; i++) {
        var l = document.createElement("i");
        l.className = "lamp";
        els.luci.appendChild(l);
      }
    }
    els.clockFace.classList.remove("go", "ann");
    els.clockFace.classList.add("sem");
    els.luci.hidden = false;
    Array.prototype.forEach.call(els.luci.querySelectorAll(".lamp"), function (l, j) {
      l.classList.toggle("on", j < k);
    });
    sem.fase = "rosso"; sem.di = n; sem.accese = k;
    scriviSem();
    if (k > prima) suono("luce");
    if (nuovo) { togliNotaAnnullo(); scorriAlSemaforo(); }
  }

  /* Il via: luci spente tutte insieme, barra verde con «VIA!», suono acuto. */
  function semVia() {
    fermaTimerSem();
    togliNotaAnnullo();
    sem.fase = "via";
    els.clockFace.classList.remove("ann");
    els.clockFace.classList.add("sem", "go");
    scriviSem();
    suono("via");
    semTimer = setTimeout(semPulisci, 1000);
  }

  /* La partenza annullata (Stop, pagina in secondo piano, collegamento perso,
     il sistema che al via non parte, la centralina che annulla o chiude):
     ambra, due toni che scendono, la voce e una riga. */
  function semAnnullato() {
    fermaTimerSem();
    sem.fase = "ann";
    els.clockFace.classList.remove("go");
    els.clockFace.classList.add("sem", "ann");
    scriviSem();
    suono("annullato");
    if (cfg.voce.gara) speak(t("tts.startAborted"), true);
    nota("sem.cancelled", null, "ann");
    semTimer = setTimeout(semPulisci, movimentoRidotto() ? 1500 : 1200);
  }

  /* ---- programma di gara letto dalla pista --------------------------------- */
  /* Il DS200 annuncia com'e' programmata la gara (a giri, a tempo…) e con che
     numero. Se la centralina lo sa, e' inutile fartelo riscrivere: l'app si
     adegua e te lo dice. La regola di fine gara resta comunque sua. */
  function programmaGara(ev) {
    programma = { kind: ev.kind, value: ev.value };

    if ((ev.kind === "laps" || ev.kind === "lapsTotal") && ev.value > 0) {
      /* Questa la sappiamo arbitrare: e' il nostro GP a giri. */
      race.mode = "gp";
      race.targetLaps = ev.value;
      els.mode.value = "gp";
      nota("prog.laps", { n: ev.value });
    } else {
      /* A tempo o F1: il motore non sa fare quelle regole, e fingere sarebbe
         peggio che ammetterlo. Ma RIPORTARE si puo' — giri, tempi, classifica —
         e la bandiera la sventola comunque la centralina, che e' l'unica ad
         avere titolo per farlo. Quindi niente traguardo nostro e nessuna
         modalita' inventata: si registra e basta. */
      race.mode = "pratica";
      race.targetLaps = null;
      nota("prog.other", { prog: testoProgramma.bind(null, programma) });
    }
    /* ⚠️ Non si salva in `cfg`: e' la programmazione DELLA CENTRALINA di oggi,
       non una preferenza tua. Salvandola, alla riapertura successiva l'app
       ripartirebbe con un traguardo che nessuno ha piu' confermato — di nuovo
       un numero inventato con l'aria di un dato. */
    renderTraguardo();
    renderBoard(); renderState();
  }

  /* Riga di avviso sopra la barra dei numeri: sparisce da sola. `di` dice di
     chi è, per toglierla solo quando è la sua (per ora solo "ann", l'annullo).
     Si passa la CHIAVE del dizionario coi suoi segnaposto, non il testo: al
     cambio di lingua la riga si riscrive (`scriviNota`), invece di restare nella
     lingua di prima per i suoi 12 s. Un segnaposto che è una funzione si
     calcola a ogni scrittura (il programma della centralina, che ha parole sue). */
  var notaTimer = null, notaDi = null, notaChiave = null;
  function scriviNota() {
    if (!notaChiave) return;
    var p = null;
    if (notaChiave.p) {
      p = {};
      Object.keys(notaChiave.p).forEach(function (k) {
        var v = notaChiave.p[k];
        p[k] = typeof v === "function" ? v() : v;
      });
    }
    els.raceNote.textContent = t(notaChiave.k, p);
  }
  function nota(k, p, di) {
    notaChiave = k ? { k: k, p: p || null } : null;
    if (notaChiave) scriviNota(); else els.raceNote.textContent = "";
    els.raceNote.hidden = !k;
    notaDi = k ? (di || null) : null;
    if (notaTimer) clearTimeout(notaTimer);
    if (k) notaTimer = setTimeout(function () { els.raceNote.hidden = true; notaDi = null; notaChiave = null; }, 12000);
  }
  /* «Partenza annullata.» vale fino alla partenza dopo: alla prima luce di un
     semaforo nuovo (o al via) se ne va. Prima restava i suoi 12 s, e durante le
     luci nuove e dopo il via diceva l'opposto dello stato. Le note degli altri
     (il programma del DS200, scritto poco prima di A1) restano. */
  function togliNotaAnnullo() { if (notaDi === "ann") nota(null); }

  /* ⭐ Un testo del dizionario che cambia con lo stato si scrive CON la sua
     chiave: `data-i18n` dice a `I18N.applyDom()` cosa scriverci al cambio di
     lingua. Fino alla 0.10.0 si cambiava solo il testo, e il cambio di lingua
     rimetteva quello del markup: collegati, «Disconnetti» tornava «Connetti», e
     premerlo scollegava. Un testo con dei segnaposto ({n}) non sta in un
     `data-i18n`: lo riscrive il gestore della lingua (vedi `els.lang`). */
  function scriviChiave(el, k) {
    el.setAttribute("data-i18n", k);
    el.textContent = t(k);
  }
  /* «Connetti» o «Disconnetti»: sulla barra del tabellone e nella sezione
     «Pista» delle impostazioni (quello dell'invito c'è solo da scollegati). */
  function scriviConnetti(k) { scriviChiave(els.connect, k); scriviChiave(els.connect2, k); }
  function testo(el, s) { if (el.textContent !== s) el.textContent = s; }

  /* ---- le due viste: tabellone e impostazioni --------------------------------
     ⭐ La pagina ha due viste, accese e spente con `hidden`: il TABELLONE, a tutto
     schermo (riga in alto, striscia, classifica, barra dei comandi: il documento
     non scorre, scorre solo la classifica), e le IMPOSTAZIONI (cinque sezioni:
     pista, gara, guidatori, voce e suoni, registro e informazioni). Niente
     ricarica: la gara continua mentre si guardano le impostazioni, e la vista
     non cambia MAI da sola (qualcuno può star scrivendo un nome): quello che
     succede in gara mentre si è nelle impostazioni lo dice la riga in cima
     (`renderGaraBar`), e le righe di avviso e la fascia «Aggiorna» stanno
     fuori dalle viste, sopra tutte e due.
     Quale vista lo dice l'INDIRIZZO (`#impostazioni`, `#impostazioni/guidatori`):
     così il tasto indietro del browser e il gesto dell'iPad riportano al
     tabellone, e una ricarica resta dov'era. La query (`?sistemi=`) non si
     tocca. Un'ancora che non è nessuna delle due viste (`#pippo`) è il
     tabellone; una sezione che non c'è (`#impostazioni/pippo`) sono le
     impostazioni, e l'indirizzo si corregge.
     Su uno schermo largo (da 700 px: iPad, computer) l'elenco delle sezioni sta a
     sinistra e la sezione a destra; passare da una sezione all'altra NON
     aggiunge passi alla cronologia (indietro = tabellone). Su uno schermo
     stretto prima l'elenco, poi la sezione: lì la sezione è un passo in più, e
     indietro torna all'elenco. */
  var SEZIONI = ["pista", "gara", "guidatori", "voce", "registro"];
  var mqLargo = window.matchMedia ? window.matchMedia("(min-width:700px)") : null;
  function schermoLargo() { return !mqLargo || mqLargo.matches; }
  var ultimaSezione = "pista";
  var sezioni = Array.prototype.slice.call(els.impPannelli.querySelectorAll("section[data-sez]"));
  var vociNav = Array.prototype.slice.call(els.impNav.querySelectorAll("a[data-sez]"));

  /* `storta`: l'ancora dice «impostazioni» ma non è scritta come la scrive la
     pagina (una sezione che non c'è; «#setup», l'ancora delle impostazioni fino
     alla 0.10.3, che qualcuno può avere fra i segnalibri). */
  function leggiIndirizzo() {
    var h = "";
    try { h = decodeURIComponent((location.hash || "").replace(/^#/, "")); } catch (e) {}
    if (h === "setup") return { vista: "imp", sez: "", storta: true };
    var m = /^impostazioni(?:\/(.*))?$/.exec(h);
    if (!m) return { vista: "tab", sez: "" };
    var nota = m[1] === undefined || SEZIONI.indexOf(m[1]) >= 0;
    return { vista: "imp", sez: nota ? m[1] || "" : "", storta: !nota };
  }
  var vistaDi = null, sezDi = null, primaVista = false;
  /* Il fuoco l'ha chiesto chi ha cambiato vista con un gesto (`vai`): allora va
     al titolo anche se il collegamento premuto è ancora a video. */
  var fuocoChiesto = false;
  var giriVista = 0;               // quante volte la vista è stata ridisegnata (vedi `seNonTorna`)
  function mostraVista() {
    giriVista++;
    inViaggio = null;                // il passo indietro chiesto da `vai` è arrivato (o non arriva più)
    var dove = leggiIndirizzo();
    var imp = dove.vista === "imp";
    /* si lascia il tabellone: con che cosa era misurato (vedi `misura`) */
    if (imp && !els.vistaTab.hidden) {
      var firma = firmaMisure();
      firmaUscita = firma && !misuraChiesta && firma === firmaFatta ? firma : null;
    }
    if (dove.storta) {
      try { history.replaceState(history.state, "", location.pathname + location.search + "#impostazioni"); } catch (e) {}
    }
    /* su uno schermo largo una sezione c'è sempre: l'ultima guardata */
    var sez = !imp ? "" : dove.sez || (schermoLargo() ? ultimaSezione : "");
    if (sez) ultimaSezione = sez;
    var cambiaVista = vistaDi !== dove.vista;
    var cambia = cambiaVista || sezDi !== sez;
    vistaDi = dove.vista; sezDi = sez;
    els.vistaTab.hidden = imp;
    els.vistaImp.hidden = !imp;
    document.body.classList.toggle("vt", !imp);
    els.vistaImp.setAttribute("data-sez", sez);
    var aperta = null;
    sezioni.forEach(function (x) {
      x.hidden = x.getAttribute("data-sez") !== sez;
      if (!x.hidden) aperta = x;
    });
    vociNav.forEach(function (a) {
      if (a.getAttribute("data-sez") === sez) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });
    var chiesto = fuocoChiesto;
    fuocoChiesto = false;
    /* `instant`: la pagina ha lo scorrimento animato, e una vista nuova deve
       cominciare dalla cima, non arrivarci */
    if (cambia) {
      try { window.scrollTo({ top: 0, left: 0, behavior: "instant" }); } catch (e) { window.scrollTo(0, 0); }
      /* ⭐ Il fuoco segue la vista: va al TITOLO di quello che è appena comparso
         (il tabellone, le impostazioni, la sezione), così chi usa la tastiera
         riparte da lì e il lettore di schermo dice dov'è. Quando la vista
         cambia senza un gesto (la finestra girata passa i 700 px mentre si
         scrive un nome) il fuoco resta dov'è, se quello che lo tiene è ancora a
         video. Mai all'apertura della pagina. */
      var att = document.activeElement;
      var sparito = !att || att === document.body || !att.getClientRects().length;
      if (primaVista && (chiesto || sparito)) {
        /* sul telefono, dentro una sezione, il titolo «Impostazioni» non si
           vede (resta per il lettore di schermo): il titolo è quello della
           sezione, anche arrivandoci dal tabellone */
        var titolo = !imp ? els.titoloTab
          : aperta && (!cambiaVista || !schermoLargo()) ? aperta.querySelector("h2")
          : els.impTitolo;
        try { (titolo || (imp ? els.vistaImp : els.vistaTab)).focus({ preventScroll: true }); } catch (e) {}
      }
    }
    primaVista = true;
    if (imp) { renderGaraBar(); renderRiassunti(); }
    else {
      segnaRiga();
      /* ⭐ Tornati al tabellone le misure si rifanno: mentre era nascosto non
         aveva dimensioni (e intanto possono essere cambiati guidatori, lingua,
         sistema, finestra). Subito, e di nuovo al prossimo fotogramma. Se non è
         cambiato niente restano quelle di prima (`firmaUscita`, in `misura`). */
      misura(); etichetteIntere(true); chiediMisura();
    }
  }
  /* Quanti passi della cronologia ci sono fra qui e il tabellone (lo ricorda
     lo stato della cronologia, che resiste alla ricarica): 0 se la pagina è
     stata aperta direttamente sulle impostazioni. */
  function passi() { var x = history.state; return x && typeof x.imp === "number" ? x.imp : 0; }
  /* Un passo indietro nella cronologia arriva dopo, con `popstate`. Se non
     arriva (i passi che lo stato ricorda non ci sono più: una scheda
     ripristinata dal browser, per esempio) non si resta chiusi nelle
     impostazioni: dopo un momento la vista si cambia sul posto. */
  function seNonTorna(rimedio) {
    var giro = giriVista;
    setTimeout(function () {
      if (giro !== giriVista) return;          // `popstate` è arrivato, o si è già andati altrove
      rimedio(); fuocoChiesto = true; mostraVista();
    }, 400);
  }
  /* ⭐ Un passo indietro chiesto da `vai` arriva dopo, con `popstate`: finché
     non è arrivato, un secondo gesto non ne chiede un altro. Due click di fila
     su «← Tabellone» (o Invio tenuto premuto) facevano due volte lo stesso
     passo indietro, e il secondo portava fuori dal sito, a gara in corso.
     `inViaggio` dice verso dove ("tab" o "imp"); lo azzera `mostraVista`. */
  var inViaggio = null;
  /* `dove`: "tab", "imp" (l'elenco) o "imp/<sezione>". */
  function vai(dove) {
    if (inViaggio) return;
    var base = location.pathname + location.search;
    var d = passi();
    fuocoChiesto = true;
    if (dove === "tab") {
      if (leggiIndirizzo().vista !== "imp") { fuocoChiesto = false; return; }
      if (d > 0) {
        inViaggio = "tab";
        history.go(-d);                                 // come il tasto indietro: ridisegna `popstate`
        seNonTorna(function () { history.replaceState(null, "", base); });
        return;
      }
      history.replaceState(null, "", base);
      mostraVista();
      return;
    }
    var hash = "#impostazioni" + dove.slice(3);
    var ora = leggiIndirizzo();
    if (ora.vista !== "imp") history.pushState({ imp: 1 }, "", base + hash);
    else if (dove === "imp") {
      /* «← Impostazioni», sul telefono: dalla sezione all'elenco */
      if (d >= 2) {
        inViaggio = "imp";
        history.back();
        seNonTorna(function () { history.replaceState({ imp: 1 }, "", base + hash); });
        return;
      }
      history.replaceState({ imp: d }, "", base + hash);
    }
    else if (schermoLargo() || ora.sez) history.replaceState({ imp: d }, "", base + hash);
    else history.pushState({ imp: d + 1 }, "", base + hash);
    mostraVista();
  }
  /* ⭐ Un secondo tocco nello stesso punto, subito dopo un cambio di vista, non
     vale. Le viste si danno il cambio nello stesso posto: «← Tabellone» sta
     dove, sul tabellone, c'è il ritorno al sito, e ⚙ dove, nelle impostazioni,
     ci sono lingua e tema. Un doppio tocco (un dito impaziente, un tocco che
     rimbalza) col secondo usciva dal cronometro, a gara in corso e senza
     nessuna domanda, o cambiava il tema. Per `DOPPIO_MS` dopo un cambio di
     vista chiesto con un tocco, un altro tocco entro `DOPPIO_PX` da quel punto
     si butta: sia il click (i collegamenti, i pulsanti) sia il mousedown (un
     menu a tendina si apre lì). Altrove, e dopo, tutto risponde: «Stop» non è
     mai sotto un cambio di vista. Lo decide `pointerdown`, che ha la posizione
     vera del dito; l'istante è quello degli eventi (`timeStamp`), non quello
     dell'orologio della pagina. Da tastiera non c'è niente da buttare: il
     fuoco, dopo il cambio, è sul titolo della vista. */
  var DOPPIO_MS = 700, DOPPIO_PX = 40;
  var gesto = null;                  // {t, x, y}: il tocco che ha cambiato vista
  var toccoDoppio = false;           // il tocco in corso è il secondo, nello stesso punto
  document.addEventListener("pointerdown", function (e) {
    toccoDoppio = !!gesto && e.timeStamp - gesto.t < DOPPIO_MS &&
      Math.abs(e.clientX - gesto.x) <= DOPPIO_PX && Math.abs(e.clientY - gesto.y) <= DOPPIO_PX;
  }, true);
  function buttaDoppio(e) {
    if (!toccoDoppio) return;
    e.preventDefault();
    e.stopPropagation();
  }
  document.addEventListener("mousedown", buttaDoppio, true);
  document.addEventListener("click", function (e) {
    buttaDoppio(e);
    toccoDoppio = false;             // il click chiude il tocco
  }, true);
  document.addEventListener("click", function (e) {
    var a = e.target && e.target.closest ? e.target.closest("[data-vai]") : null;
    if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    /* un tocco vero (da tastiera `detail` è 0, e non c'è un punto da ricordare) */
    gesto = e.detail > 0 ? { t: e.timeStamp, x: e.clientX, y: e.clientY } : null;
    vai(a.getAttribute("data-vai"));
  });
  window.addEventListener("popstate", function () {
    /* «← Tabellone» da una pagina aperta direttamente sulle impostazioni (un
       segnalibro, «#setup»): sul telefono la sezione è un passo in più, e il
       passo indietro porta all'elenco, perché nella cronologia il tabellone non
       c'è: serviva un secondo tocco. Il tabellone prende il posto dell'elenco. */
    if (inViaggio === "tab" && leggiIndirizzo().vista === "imp") {
      try { history.replaceState(null, "", location.pathname + location.search); } catch (e) {}
    }
    mostraVista();
  });
  window.addEventListener("hashchange", mostraVista);
  if (mqLargo) {
    if (mqLargo.addEventListener) mqLargo.addEventListener("change", mostraVista);
    else if (mqLargo.addListener) mqLargo.addListener(mostraVista);
  }
  /* Esc dalle impostazioni riporta al tabellone (non mentre si scrive in un campo). */
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape" || els.vistaImp.hidden) return;
    var a = document.activeElement;
    if (a && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName)) return;
    vai("tab");
  });

  /* ⭐ GARA IN CORSO (al semaforo, in gara, in pausa, fra le manche): in cima alle
     impostazioni una riga sempre visibile con lo stato coi suoi colori, il
     tempo, quanto manca (la cella guida del tabellone, a parole), «Stop» e
     «Pausa»/«Riprendi» dove la barra del tabellone li ha accesi, e il ritorno.
     È quello che resta a video della gara quando il tabellone non si vede,
     perché la vista non cambia da sola:
       - il semaforo che parte (il via della centralina, o «Via!» premuto un
         attimo prima di aprire le impostazioni): «Pronti…», quante luci sono
         accese al posto di quanto manca, e «Stop», che annulla il via;
       - lo scadere di una manche: «Intervallo», col conto verso la manche dopo;
       - la pausa messa dalla pagina andata in secondo piano: «In pausa» con
         «Riprendi», e sotto, finché vale, il perché (la stessa frase che sul
         tabellone sta sotto la classifica);
       - il collegamento che cade: la gara è interrotta e la riga se ne va; lo
         dice una riga di avviso in alto (vedi `connetti`).
     «Stop» qui è lo stesso del tabellone, con la stessa conferma fra una manche
     e l'altra. «Via!» e «Azzera» non ci sono: si danno guardando la pista. */
  function renderGaraBar() {
    /* (non `race.inCorso()`: al semaforo di partenza la gara non è ancora
       «aperta», ma la riga serve proprio lì, con «Stop» che annulla il via) */
    var st = race.state;
    var viva = st === "countdown" || st === "running" || st === "paused" || st === "break";
    /* chi ha il fuoco su un comando della riga non lo deve perdere quando il
       comando se ne va (vedi sotto) */
    var att = document.activeElement;
    var nellaRiga = !!att && !els.garaBar.hidden && els.garaBar.contains(att);
    els.garaBar.hidden = !viva;
    els.vistaImp.classList.toggle("ingara", viva);
    segnaRiga();
    if (viva) {
      testo(els.gbStato, t("state." + race.state));
      var cls = "garabar " + (race.state === "running" ? "on" : "warn");
      if (els.garaBar.className !== cls) els.garaBar.className = cls;
      /* i comandi: gli stessi della barra del tabellone, e solo dove lì sono accesi */
      els.gbPause.hidden = els.pause.disabled;
      scriviChiave(els.gbPause, race.state === "paused" ? "btn.resume" : "btn.pause");
      els.gbStop.hidden = els.stop.disabled;
      testo(els.gbTempo, RACE.formatClock(race.elapsedMs()).replace(/\.\d+$/, ""));
      /* perché è in pausa, se l'ha messa la pagina (vedi `renderNotaManche`) */
      var perche = race.state === "paused" && pausaDaNascosta && !!race.infoManche();
      els.gbNota.hidden = !perche;
      if (perche) scriviChiave(els.gbNota, "note.autoPause");
      scriviGuidaBar();
    }
    /* ⭐ Il comando premuto non c'è più («Stop» con la tastiera chiude la gara e
       la riga se ne va; allo scadere «Pausa» sparisce): il fuoco finiva sul
       corpo della pagina, e chi usa la tastiera ripartiva dalla cima. Va al
       ritorno al tabellone, se la riga c'è ancora, o al titolo di quello che si
       sta guardando. */
    if (nellaRiga && !att.getClientRects().length && !els.vistaImp.hidden) {
      try { (viva ? els.gbTorna : titoloAperto()).focus({ preventScroll: true }); } catch (e) {}
    }
  }
  /* Il titolo di quello che si vede nelle impostazioni: la sezione aperta, o
     «Impostazioni» (sul telefono, nell'elenco). */
  function titoloAperto() {
    var h = els.impPannelli.querySelector("section[data-sez]:not([hidden]) > h2");
    return h && h.getClientRects().length ? h : els.impTitolo;
  }
  /* ⭐ La riga della gara è appiccicata in alto, e il browser non lo sa: quando
     porta «a video» il campo che prende il fuoco (risalendo con Maiusc+Tab) lo
     lascia sotto di lei. Finché la riga si vede, il documento tiene libero in
     alto lo spazio che occupa (`scroll-padding-top`, nel foglio di stile: la
     classe sta su <html>, che è quello che scorre). */
  function segnaRiga() {
    document.documentElement.classList.toggle("gbsu", !els.garaBar.hidden && !els.vistaImp.hidden);
  }
  function scriviGuidaBar() {
    if (els.garaBar.hidden) return;
    /* durante le luci, il semaforo a parole (le stesse del lettore di schermo:
       quelle del tabellone stanno in una regione viva che adesso è nascosta con
       lui, e qui hanno la loro) */
    var luci = sem.fase !== "spento" && els.semSr.textContent ? els.semSr.textContent : "";
    testo(els.gbSr, luci);
    if (luci) {
      testo(els.gbG1, luci); testo(els.gbG2, "");
      els.gbGuida.classList.toggle("allarme", sem.fase === "ann");
      return;
    }
    if (!ultimaGuida) return;
    var g = ultimaGuida;
    /* due pezzi che non si spezzano («Restano: 0:26» e «· Manche 1 di 2»): dove
       non stanno su una riga si va a capo fra i due, invece di tagliare il
       numero della manche coi puntini */
    testo(els.gbG1, g.lbl + ": " + g.val);
    testo(els.gbG2, g.sub ? "· " + g.sub : "");
    els.gbGuida.classList.toggle("allarme", g.cls === "dieci" || g.cls === "minuto" || g.cls === "ultimo");
  }
  /* L'elenco delle sezioni, appiccicato in alto sugli schermi larghi, sta sotto
     la riga della gara, che è alta una o due righe: la sua altezza la dice lei
     (a <html>: serve anche allo spazio tenuto libero in alto, `segnaRiga`). */
  if ("ResizeObserver" in window) {
    new ResizeObserver(function () {
      document.documentElement.style.setProperty("--gb", els.garaBar.offsetHeight + "px");
    }).observe(els.garaBar);
  }

  /* ⭐ I RIASSUNTI: una riga per sezione nell'elenco delle impostazioni («oXigen ·
     agganciato», «GP a giri · 25 giri», «4 guidatori»…), e gli stessi dati
     nell'invito del tabellone. Nessun nome di modalità: la gara si descrive con
     le opzioni che la sua definizione elenca (i giri, le manche). */
  function riassunti() {
    var def = (sistema && sistema.def) || SISTEMI.get(els.sys.value);
    var r = { pistaNome: def ? t(def.labelKey) : "—" };
    var collegata = !!(ultimoStato && ultimoStato.state && ultimoStato.state !== SISTEMI.STATUS.OFF);
    r.pista = r.pistaNome + " · " + (collegata ? els.sysState.textContent : t("sum.off"));
    /* la gara: col DS il programma della centralina, se l'ha detto */
    if (traguardoDelSistema()) r.gara = programma ? testoProgramma() : t("setup.modeFromBox");
    else {
      var md = RACE.MODES[race.mode], op = (md && md.opzioni) || [], pezzi = [t("mode." + race.mode)];
      if (op.indexOf("laps") >= 0 && giriNoti()) pezzi.push(t("info.targetLaps", { n: race.targetLaps }));
      if (op.indexOf("mancheN") >= 0 && race.manche) {
        var ms = race.manche.durataMs;
        pezzi.push(t("sum.manche", { n: race.manche.n, d: numero(ms / 60000, ms % 60000 ? 1 : 0) }));
      }
      r.gara = pezzi.join(" · ");
    }
    /* il semaforo: l'opzione del sistema, o quello della centralina */
    var os = opzioneSemaforo(def);
    if (os) {
      var val = valoriOpzioni(def).semaforo;
      var voce = (os.values || []).filter(function (x) { return String(x.v) === String(val); })[0];
      r.semaforo = voce ? (voce.labelKey ? t(voce.labelKey) : voce.label) : String(val);
    } else { r.semaforo = traguardoDelSistema() ? t("sem.ofBox") : null; r.semSuo = true; }
    var n = race.guidatori.length;
    r.guidatori = t(n === 1 ? "sum.drivers1" : "sum.drivers", { n: n });
    r.guidatoriLungo = n ? r.guidatori + " · " + race.guidatori.map(nomeDi).join(", ") : r.guidatori;
    var vs = [];
    if (ttsOk) vs.push(t(els.tts.checked ? "sum.voiceOn" : "sum.voiceOff"));
    if (suoniOk) vs.push(t(els.snd.checked ? "sum.soundOn" : "sum.soundOff"));
    r.voce = vs.join(" · ");
    return r;
  }
  function renderRiassunti() {
    var r = riassunti();
    testo(els.sumPista, r.pista);
    testo(els.sumGara, r.gara + (r.semaforo && !r.semSuo ? " · " + r.semaforo : ""));
    testo(els.sumGuidatori, r.guidatoriLungo);
    testo(els.sumVoce, r.voce);
    if (!els.invito.hidden) scriviInvito(r);
  }

  /* ⭐ L'INVITO: a pista scollegata e senza una gara a video, al posto della
     classifica vuota, tre passi (scegli la pista → «Connetti» → «Via!») col
     riassunto di com'è impostata la gara e i rimandi alla sezione giusta. Non
     copre MAI una classifica vera: dopo una gara finita o interrotta (lo stato
     non è «In attesa»), dopo «Disconnetti» con dei giri a video, o con la
     classifica della serie della centralina, resta la classifica. */
  var vistaDisegnata = null, chiaveInvito = null;
  function invitoVisibile() {
    if (sistema) return false;
    if (race.state !== "idle") return false;
    if (vistaDisegnata && /^serie/.test(vistaDisegnata)) return false;
    return !race.guidatori.some(function (g) { return g.laps > 0 || g.finished; });
  }
  function renderInvito(v) {
    if (v) vistaDisegnata = v.nome;
    var si = invitoVisibile();
    if (els.invito.hidden === si) {
      els.invito.hidden = !si;
      els.tbwrap.hidden = si;
      els.boardEmpty.hidden = si || els.board.children.length > 0;
      /* la classifica ricompare: mentre era nascosta non aveva dimensioni */
      if (!si) chiediMisura();
    }
    if (si) scriviInvito();
  }
  function scriviInvito(r) {
    r = r || riassunti();
    var usabile = sceltoUsabile();
    var suo = traguardoDelSistema();
    var chiave = [r.pistaNome, r.gara, r.semaforo, r.guidatoriLungo, usabile, suo, I18N.current].join("|");
    if (chiave === chiaveInvito) return;
    chiaveInvito = chiave;
    testo(els.invPista, r.pistaNome);
    testo(els.invConn, usabile ? t("inv.s2d", { c: t("btn.connect") }) : t("sys.noBus"));
    testo(els.invVia, suo ? t("inv.s3ds") : t("inv.s3d", { via: t("btn.start") }));
    testo(els.invRPista, r.pistaNome);
    testo(els.invRGara, r.gara);
    els.invRSemRiga.hidden = !r.semaforo;
    testo(els.invRSem, r.semaforo || "");
    testo(els.invRDrv, r.guidatoriLungo);
  }

  /* ---- collegamento del sistema -------------------------------------------- */

  async function connetti() {
    if (sistema) return disconnetti();
    var id = els.sys.value;
    var d = SISTEMI.get(id);
    if (!d || !SISTEMI.available(d)) return;

    sistema = SISTEMI.create(id, opzioniSistema(d));
    renderInvito();            // la classifica al posto dell'invito, da subito
    /* Chi comanda: col DS200 la gara la fa partire la centralina, e il motore
       non deve nemmeno chiudere la gara per conto suo. Vedi registry.authority. */
    applicaCaps(sistema.caps);
    /* Il numero che avevi scritto tu non vale piu': lo dira' la centralina.
       Lasciarlo li' vorrebbe dire annunciare "gara a 20 giri" mentre sulla
       scatola ne sono programmati 12. */
    if (traguardoDelSistema()) { race.targetLaps = null; programma = null; }
    renderTraguardo();

    sistema.on("event", function (ev) {
      if (ev.type === "programme") return programmaGara(ev);
      if (ev.type === "semaforo") return luci(ev);
      race.feed(ev);
    });
    /* La serie della centralina: lo stesso evento, dopo il motore, dentro la
       guardia (un'eccezione qui risalirebbe fino al ciclo di lettura del
       sistema, che la prenderebbe per un guasto della porta e chiuderebbe il
       collegamento). */
    if (serieDs) sistema.on("event", function (ev) { sds("evento", ev, null); });
    sistema.on("raw", function (s) { logga(s); });
    sistema.on("caps", function (c) {
      applicaCaps(c);
      renderTraguardo(); renderRoster(); renderBoard(); renderState();
    });
    sistema.on("status", function (s) {
      var testo = s.detailKey ? t(s.detailKey, s.detailParams) : s.detail;
      logga("[" + s.state + "]" + (testo ? " " + testo : ""));
      renderStatoSistema(s);
      /* Rete di sicurezza: il sistema si è chiuso con le luci accese e non ha
         detto niente sulla gara (il DS200: lo stato resta quello che ha detto la
         centralina, e si esce con Azzera). Le luci se ne vanno, in silenzio. */
      if ((s.state === SISTEMI.STATUS.OFF || s.state === SISTEMI.STATUS.ERROR) && sem.fase === "rosso") semPulisci();
      if (s.state === SISTEMI.STATUS.ERROR) {
        /* Il collegamento è caduto da solo: il sistema si è già chiuso. Si torna
           a poter scegliere, come dopo «Disconnetti». */
        sistema = null;
        scriviConnetti("btn.connect");
        /* Una gara a manche aperta: senza dongle le auto possono essersi mosse
           (a metà manche la manche l'ha già chiusa il motore, `perso`; fra le
           manche no, e lo si dice qui): da lì i totali sono una stima. */
        race.segnaIncerta("perso");
        renderState();
        /* Nelle impostazioni lo stato del collegamento si vede solo nella
           sezione «Pista»: da lì il collegamento caduto lo dice una riga in
           alto (sul tabellone c'è già la targhetta rossa accanto a «Connetti»).
           Non al posto di un'altra riga: «Partenza annullata.» resta. */
        if (!els.vistaImp.hidden && !notaChiave) nota("note.lost");
      }
      tentaHalt();
    });

    try {
      await sistema.connect();
      scriviConnetti("btn.disconnect");
      /* Ricollegati fra una manche e l'altra: la simulazione è un'istanza nuova
         (le auto finte ripartono dalla griglia) e oXigen riparte in gara libera
         (le auto si possono guidare). Le auto si fermano appena il sistema è
         pronto (`tentaHalt`), ma intanto possono essersi mosse: da qui i totali
         sono una stima. */
      if (race.state === "break") { race.segnaIncerta("ricollegato"); haltDopoAggancio = true; }
      tentaHalt();
      applicaNomiSalvati();
      renderRoster();
      renderBoard();
      renderState();
    } catch (e) {
      logga("errore: " + (e && e.message ? e.message : e));
      sistema = null;
      renderStatoSistema({ state: SISTEMI.STATUS.OFF });
      renderState();
    }
  }

  async function disconnetti() {
    if (!sistema) return;
    try { await sistema.disconnect(); } catch (e) {}
    sistema = null;
    scriviConnetti("btn.connect");
    renderState();
  }

  /* ---- comandi di gara ------------------------------------------------------ */
  /* Un comando va SEMPRE al motore; va anche al sistema solo se quel sistema
     accetta comandi (oXigen e il simulatore si', DS200 e Ninco no: la' il via
     lo da' la centralina o il dito dell'utente). */
  function comando(cmd) {
    /* ⭐ Il via, con un sistema che fa il semaforo (oXigen, la simulazione con
       le luci), lo dà il SISTEMA: il motore lo sa dai suoi eventi ('newrace' e
       poi 'running' allo spegnimento). Se partisse qui, al click, il cronometro
       girerebbe e la voce direbbe «Via!» mentre le auto sono ancora ferme al
       rosso. */
    var viaDelSistema = cmd === "start" && sistema && caps.control && caps.startSequence;
    /* ⭐ La pagina già in secondo piano quando le luci partirebbero: «Via!»
       premuto da scollegati aspetta la versione del dongle (fino a 1 s), e se in
       quel secondo cambi app il semaforo partiva a pagina nascosta, dove nessuno
       lo annulla (`visibilitychange` scatta solo al passaggio). Stessa regola
       dell'annullo qui sotto: a pagina nascosta il via non parte. */
    if (viaDelSistema && document.hidden) {
      logga(t("log.startHidden"));
      nota("sem.cancelled", null, "ann");
      renderState();
      return;
    }
    /* ⭐ Pausa e Riprendi, con un sistema che comanda la gara, valgono solo se
       arrivano alle auto. Se il sistema non è pronto (il dongle non è agganciato)
       il comando non parte: il motore NON cambia stato, altrimenti la pagina
       direbbe «In pausa» con le auto che continuano a girare — il dongle non ha
       timeout e ripete l'ultimo stato che ha ricevuto. Stop e Azzera invece
       restano anche locali (la gara qui si deve poter chiudere), ma lo si dice. */
    var nonPronto = sistema && caps.control && sistema.pronto && !sistema.pronto();
    if (nonPronto && (cmd === "pause" || cmd === "resume")) {
      nota("ctrl.notSent"); renderState(); return;
    }
    var accettato = viaDelSistema || race.command(cmd);
    /* Pausa e Riprendi arrivano al sistema solo se il motore li ha presi: fra
       una manche e l'altra il motore li rifiuta, e il sistema rimetterebbe le
       auto in GARA. Gli altri comandi vanno al sistema comunque (Stop durante
       le luci il motore non lo prende, ma è il sistema ad annullare il via). */
    if (sistema && caps.control && (accettato || (cmd !== "pause" && cmd !== "resume"))) {
      /* `serie`: è aperta una gara a manche (lo sa il motore, non il sistema).
         Lì un passaggio perso è un giro intero: vedi `command` in registry.js. */
      var fatto = sistema.command(cmd, { serie: serieAperta() });
      if (viaDelSistema && !fatto) nota("ctrl.notReady");
      else if (!fatto && nonPronto) nota("ctrl.notSent");
    }
    renderState();
    renderBoard();
  }

  els.start.addEventListener("click", function () {
    if (!sistema) { connetti().then(function () { if (sistema) comando("start"); }); return; }
    comando("start");
  });
  function premiPausa() { comando(race.state === "paused" ? "resume" : "pause"); }
  els.pause.addEventListener("click", premiPausa);
  els.gbPause.addEventListener("click", premiPausa);
  /* Stop fra una manche e l'altra chiude la gara con le manche corse, e le
     altre non si corrono più: si chiede prima, come per Azzera. Durante una
     manche no: lì Stop deve fermare le auto subito (e nel secondo di
     tolleranza una finestra bloccherebbe la pagina proprio mentre arriva
     l'ultimo giro). */
  function premiStop() {
    var im = race.infoManche();
    if (im && race.traguardo().tipo === "intervallo" && im.chiuse.length < im.di &&
        !window.confirm(t("confirm.stopManche", { n: im.di - im.chiuse.length }))) return;
    comando("stop");
  }
  els.stop.addEventListener("click", premiStop);
  els.gbStop.addEventListener("click", premiStop);
  /* Azzera a gara a manche aperta, con almeno una manche corsa: si chiede
     prima, perché le manche già corse si perdono. */
  els.reset.addEventListener("click", function () {
    var im = race.infoManche();
    if (serieAperta() && im.chiuse.length && !window.confirm(t("confirm.resetManche"))) return;
    comando("reset");
  });
  els.connect.addEventListener("click", function () { connetti(); });
  els.connect2.addEventListener("click", function () { connetti(); });
  els.invConnetti.addEventListener("click", function () { connetti(); });
  els.clearLog.addEventListener("click", function () { logLines = []; els.log.textContent = ""; riassuntoRegistro(); });
  /* ⭐ Il registro si copia o si scarica con un tocco (prima bisognava
     selezionarlo col dito). Gli appunti del browser vogliono una pagina sicura
     (https): sull'iPad servito in http si ripiega sulla selezione. */
  var esitoTimer = null;
  function esitoRegistro(k) {
    scriviChiave(els.logEsito, k);       // con la chiave: un cambio di lingua lo riscrive
    if (esitoTimer) clearTimeout(esitoTimer);
    esitoTimer = setTimeout(function () {
      els.logEsito.removeAttribute("data-i18n");
      els.logEsito.textContent = "";
    }, 4000);
  }
  function copiaConSelezione() {
    try {
      var r = document.createRange();
      r.selectNodeContents(els.log);
      var sel = window.getSelection();
      sel.removeAllRanges(); sel.addRange(r);
      var ok = document.execCommand("copy");
      sel.removeAllRanges();
      return ok;
    } catch (e) { return false; }
  }
  els.copyLog.addEventListener("click", function () {
    var tutto = logLines.join("\n");
    var fatto = function (ok) { esitoRegistro(ok ? "log.copied" : "log.copyFail"); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(tutto).then(function () { fatto(true); }, function () { fatto(copiaConSelezione()); });
    } else fatto(copiaConSelezione());
  });
  els.saveLog.addEventListener("click", function () {
    var blob = new Blob([logLines.join("\n") + "\n"], { type: "text/plain" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "registro-" + new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-") + ".txt";
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  });

  els.mode.addEventListener("change", function () {
    race.mode = els.mode.value;
    cfg.mode = race.mode; save(LS.cfg, cfg);
    renderTraguardo();
    renderBoard(); renderState();
  });
  /* I campi della gara a manche: passano per le regole del motore
     (RACE.MANCHE.norma: valori fuori dai limiti → quelli di serie) e, per la
     durata e l'intervallo, per il passo di mezzo minuto. Nei campi torna il
     valore che vale. */
  function salvaManche() {
    var M = RACE.MANCHE, passo = M.passoMs;
    var ms = function (el) {
      var x = parseFloat(String(el.value).replace(",", "."));
      return isFinite(x) ? Math.round(x * 60000 / passo) * passo : NaN;
    };
    cfg.manche = M.norma({ n: Number(els.mancheN.value), durataMs: ms(els.mancheMin), intervalloMs: ms(els.intervalloMin) });
    race.manche = cfg.manche;
    save(LS.cfg, cfg);
    /* nei campi il valore che vale, anche in quello appena cambiato (che ha
       ancora il fuoco: renderCampiManche non lo tocca, per non scrivere sotto
       le dita mentre si scrive) */
    els.mancheN.value = cfg.manche.n;
    els.mancheMin.value = cfg.manche.durataMs / 60000;
    els.intervalloMin.value = cfg.manche.intervalloMs / 60000;
    renderTraguardo(); renderBoard(); renderState();
  }
  if (RACE.MANCHE) [els.mancheN, els.mancheMin, els.intervalloMin].forEach(function (c) { c.addEventListener("change", salvaManche); });
  els.laps.addEventListener("change", function () {
    race.targetLaps = Math.max(1, parseInt(els.laps.value, 10) || 1);
    els.laps.value = race.targetLaps;
    cfg.laps = race.targetLaps; save(LS.cfg, cfg);
    renderBoard();
  });
  els.sys.addEventListener("change", function () {
    cfg.sys = els.sys.value; save(LS.cfg, cfg);
    ultimaNota = null; renderStatoSistema();  // l'avviso era del sistema di prima
    renderOpzioni();
    anteprimaSistema();
  });

  /* 🔊 e 🔔 stanno nella riga in alto del tabellone e, uguali, nella sezione
     «Voce e suoni» delle impostazioni: i secondi (`tts2`, `snd2`) scrivono sui
     primi e chiamano la stessa funzione, DENTRO il loro tocco (la voce e
     l'audio si accendono solo dentro un tocco vero). */
  function cambiaVoce() {
    cfg.tts = els.tts.checked; save(LS.cfg, cfg);
    if (els.tts.checked) speak(t("tts.on"), true);
    else { svuotaVoce(); if (ttsOk) speechSynthesis.cancel(); }
    renderAnnunci();
  }
  function cambiaSuoni(e) {
    cfg.suoni = els.snd.checked; save(LS.cfg, cfg);
    if (els.snd.checked) sbloccaSuoni(e);
    renderAnnunci();
  }
  els.tts.addEventListener("change", cambiaVoce);
  els.snd.addEventListener("change", cambiaSuoni);
  els.tts2.addEventListener("change", function () { els.tts.checked = els.tts2.checked; cambiaVoce(); });
  els.snd2.addEventListener("change", function (e) { els.snd.checked = els.snd2.checked; cambiaSuoni(e); });

  /* ---- il riquadro «Voce e suoni» ------------------------------------------- */
  /* Le caselle sono nel markup (index.html), con `data-voce` o `data-suono` = la
     chiave della preferenza: qui si leggono e si salvano. «Prova» e i ▶ sono
     tocchi: accendono voce e audio anche su iPhone e iPad, e fanno sentire la
     scelta prima della gara. */
  function caselle(attr) { return Array.prototype.slice.call(els.annunci.querySelectorAll("input[" + attr + "]")); }
  function renderAnnunci() {
    caselle("data-voce").forEach(function (c) { c.checked = !!cfg.voce[c.getAttribute("data-voce")]; });
    caselle("data-suono").forEach(function (c) { c.checked = !!cfg.suoniGara[c.getAttribute("data-suono")]; });
    els.voceQuali.value = cfg.voce.quali;
    els.tts2.checked = els.tts.checked;
    els.snd2.checked = els.snd.checked;
    renderRiassunti();
    els.voceBox.hidden = !ttsOk;
    els.suoniBox.hidden = !suoniOk;
    els.voceProva.disabled = !els.tts.checked;
    Array.prototype.forEach.call(els.annunci.querySelectorAll("button[data-prova]"), function (b) {
      b.disabled = !els.snd.checked;
      /* Il nome per il lettore di schermo: «Ascolta: giro più veloce della gara». */
      var lab = b.parentElement.querySelector("[data-i18n]");
      b.setAttribute("aria-label", t("ann.listen") + ": " + (lab ? lab.textContent : b.getAttribute("data-prova")));
    });
  }
  caselle("data-voce").forEach(function (c) {
    c.addEventListener("change", function () { cfg.voce[c.getAttribute("data-voce")] = c.checked; save(LS.cfg, cfg); });
  });
  caselle("data-suono").forEach(function (c) {
    c.addEventListener("change", function () { cfg.suoniGara[c.getAttribute("data-suono")] = c.checked; save(LS.cfg, cfg); });
  });
  els.voceQuali.addEventListener("change", function () {
    cfg.voce.quali = els.voceQuali.value === "veloci" ? "veloci" : "tutti";
    save(LS.cfg, cfg);
  });
  /* «Prova»: la frase di un giro veloce inventato (il primo guidatore, giro 3,
     7,25 s), con le parti accese adesso, più l'ultimo giro se è acceso. Se ai
     giri non si dice niente, lo si dice. */
  els.voceProva.addEventListener("click", function () {
    var g = race.guidatori[0] || { slot: 1, name: null };
    var frase = fraseGiro({ guidatore: g, laps: 3, lapMs: 7254, best: true, record: true });
    if (cfg.voce.ultimo) frase = frase ? frase + ". " + t("tts.lastLap") : t("tts.lastLap");
    speak(frase || t("tts.sampleNone"), true);
  });
  Array.prototype.forEach.call(els.annunci.querySelectorAll("button[data-prova]"), function (b) {
    b.addEventListener("click", function () { suono(b.getAttribute("data-prova")); });
  });

  /* ⭐ La pagina in secondo piano durante le luci (un'altra app, lo schermo che
     si blocca, un'altra scheda): il browser ferma o rallenta i timer, e il via —
     GARA alle auto — partirebbe in un istante che nessuno controlla. È peggio di
     una partenza da rifare: si annulla, come con Stop, e il registro dice perché.
     Vale solo per i semafori del sistema: quello del DS200 è della centralina. */
  /* Vale anche per le luci della manche dopo, nella gara a manche: lì «Stop»
     annulla solo quella partenza (il sistema manda 'aborted' e il motore torna
     all'intervallo), la gara resta aperta.
     ⭐ La pagina in secondo piano durante una manche che corre (solo nella gara
     a manche: decisione dell'utente del 27/12/2026): la manche va in PAUSA da
     sola, il motore e le auto. A pagina nascosta i timer rallentano, e lo
     scadere arriverebbe in ritardo, con le auto che intanto girano: alla manche
     dopo ripartirebbero da un punto che il conto non conosce. Lo dice il motore
     (race.pausaSeNascosta: solo con una manche che corre), qui la si manda,
     SUBITO, dentro questo gestore. Si riprende solo con «Riprendi»: tornare
     alla pagina non basta (le auto ripartirebbero mentre qualcuno guarda il
     telefono). Se la pausa non parte (il dongle non è agganciato) le auto non
     si fermano: da qui i totali sono una stima. Nel GP e in pratica non cambia
     niente. Tornando alla pagina si guarda subito l'ora (`guarda`): un timer
     rallentato può aver mancato lo scadere. E se la manche è ancora nella
     pausa della pagina nascosta, lo si dice anche in alto (`nota`): la riga
     sotto la classifica, sugli schermi bassi, sta sotto la barra dei comandi.
     Solo sul tabellone: nelle impostazioni la stessa frase sta già nella riga
     della gara, sotto «Riprendi», e la riga di avviso in alto la coprirebbe
     per dodici secondi (sul telefono è alta sei righe: copriva intestazione,
     stato e «Riprendi»). */
  document.addEventListener("visibilitychange", function () {
    if (!document.hidden) {
      guarda();
      if (pausaDaNascosta && race.state === "paused" && els.vistaImp.hidden) nota("note.autoPause");
      return;
    }
    if (race.state === "countdown") {
      if (!sistema || !caps.control || !caps.startSequence) return;
      logga(t("log.startHidden"));
      comando("stop");
      return;
    }
    if (race.pausaSeNascosta()) pausaAutomatica();
  });
  /* La pausa al sistema deve partire QUI, non al prossimo giro di un suo timer
     (che a pagina nascosta il browser rallenta): `subito()` la manda adesso. */
  function pausaAutomatica() {
    logga(t("log.autoPause"));
    comando("pause");
    if (race.state === "paused") {
      pausaDaNascosta = true;
      if (sistema && caps.control && sistema.subito) sistema.subito();
    } else race.segnaIncerta("nonFermate");
    renderNotaManche();
    renderGaraBar();             // il perché della pausa, anche nella riga delle impostazioni
  }

  /* ---- la gara a manche: lo scadere ------------------------------------------
     Il motore non ha timer: lo scadere lo vede chi lo chiama. Qui un solo
     setTimeout, puntato al prossimo istante che il motore dice (race.scadenza():
     lo scadere della manche, la fine del secondo di tolleranza), riarmato a ogni
     cambio di stato e dopo ogni controllo. Un timer solo e non un intervallo: a
     pagina nascosta i browser tengono i timer singoli intorno al secondo, ma
     possono portare a un minuto quelli che si richiamano a catena. In più l'ora
     la guardano il disegno (a ogni fotogramma) e il ritorno della pagina in
     primo piano, e ogni dato della pista (race.feed la guarda per prima cosa).
     Nel GP e in pratica race.scadenza() è sempre null, e race.tick() non fa
     niente. */
  var timerScadenza = null;
  function armaScadenza() {
    if (timerScadenza) { clearTimeout(timerScadenza); timerScadenza = null; }
    var s = race.scadenza();
    if (s != null) timerScadenza = setTimeout(function () { timerScadenza = null; guarda(); armaScadenza(); }, Math.max(0, s - Date.now()) + 5);
  }
  function guarda() { if (race.tick()) armaScadenza(); }

  /* Allo scadere: la bandiera subito (è il momento in cui le auto si fermano;
     la voce parla un secondo dopo, quando la manche è definitiva), e l'alt alle
     auto (`halt`: ferme dove sono, anche con «A fine gara: Gara libera»: devono
     restare lì durante l'intervallo). Se l'alt non parte (il dongle non è
     agganciato) le auto non si fermano: lo si dice, e da qui i totali sono una
     stima. All'ultima manche dopo l'alt arriva anche la fine gara, con lo stato
     scelto in «A fine gara». */
  function fermaAlloScadere() {
    annuncia("bandiera");
    if (!sistema || !caps.control) return;
    if (!sistema.command("halt")) {
      if (sistema.pronto && !sistema.pronto()) nota("ctrl.notSent");
      race.segnaIncerta("nonFermate");
    }
  }
  /* Ricollegati fra una manche e l'altra: l'alt appena il sistema è pronto (il
     dongle agganciato), e solo se si è ancora fra le manche (dopo il «Via!» un
     alt fermerebbe la manche che parte). */
  var haltDopoAggancio = false;
  function tentaHalt() {
    if (!haltDopoAggancio) return;
    if (race.state !== "break" || !sistema || !caps.control) { haltDopoAggancio = false; return; }
    if (sistema.pronto && !sistema.pronto()) return;
    haltDopoAggancio = false;
    sistema.command("halt");
  }

  els.lang.addEventListener("change", function () {
    /* Le frasi in coda (aspettano la fine di un suono) sono già scritte nella
       lingua di prima, e la voce si sceglie quando parla: uscirebbero col testo
       vecchio e la voce nuova. Si buttano, come quando si spegne 🔊. */
    svuotaVoce();
    I18N.setLang(els.lang.value);
    I18N.applyDom();
    renderAnnunci();
    fillSystems(); fillModes();
    renderOpzioni(); renderTraguardo(); renderStatoSistema();
    renderRoster(); renderBoard(); renderState();
    scriviSem();                           // etichetta e lettore di schermo; le luci restano
    scriviNota();                          // la riga di avviso, se c'è, nella lingua nuova
    chiaveInvito = null;                   // l'invito e i riassunti, nella lingua nuova
    renderGaraBar(); renderInvito(); renderRiassunti(); riassuntoRegistro();
    els.impNav.setAttribute("aria-label", t("nav.setup"));
    chiediMisura();                        // intestazioni e targhette cambiano larghezza
  });

  /* ---- annunci ------------------------------------------------------------- */
  var detti = Object.create(null);   // "posto:giro" gia' annunciati
  var leaderPrec = null;

  /* ⭐ Un suono alla volta, e la voce dopo il suono.
     Giro, cambio in testa, ultimo giro e fine gara arrivano dal motore TUTTI
     NELLO STESSO ISTANTE quando il passaggio è quello che chiude la gara (lap →
     lead → lastLap → end), e un record può cadere sul giro che comincia l'ultimo.
     Quattro suoni uno sopra l'altro non si capiscono: si raccoglie quello che
     arriva nello stesso giro di eventi (`annuncia`) e alla fine (un microtask:
     subito dopo, ancora prima che il browser ridisegni) suona il PIÙ IMPORTANTE,
     poi parlano le frasi, nell'ordine in cui sono arrivate. Se un suono è
     partito, la voce aspetta che finisca (al massimo ~0,8 s, la bandiera):
     altrimenti la frase ci cadeva sopra. La coda della voce (`codaVoce`) tiene
     l'ordine anche fra un giro di eventi e il successivo. */
  var PRIO = { passaggio: 1, personale: 2, record: 3, ultimo: 4, bandiera: 5 };
  var inArrivo = null;                 // { suono, frasi: [{testo, urgente}] }
  function annuncia(nomeSuono, frase, urgente) {
    if (!inArrivo) {
      inArrivo = { suono: null, frasi: [] };
      Promise.resolve().then(sfoga);
    }
    if (nomeSuono && cfg.suoniGara[nomeSuono] &&
        (!inArrivo.suono || PRIO[nomeSuono] > PRIO[inArrivo.suono])) inArrivo.suono = nomeSuono;
    if (frase) inArrivo.frasi.push({ testo: frase, urgente: !!urgente });
  }
  function sfoga() {
    var x = inArrivo;
    inArrivo = null;
    if (!x) return;
    var ms = x.suono && suono(x.suono) ? SUONI.durata(x.suono) : 0;
    if (!x.frasi.length) return;
    voceLibera = Math.max(voceLibera, Date.now() + ms);
    Array.prototype.push.apply(codaVoce, x.frasi);
    parlaDopo();
  }
  var codaVoce = [], voceTimer = null, voceLibera = 0;
  function parlaDopo() {
    if (voceTimer) return;
    var attesa = voceLibera - Date.now();
    if (attesa > 0) {
      voceTimer = setTimeout(function () { voceTimer = null; parlaDopo(); }, attesa);
      return;
    }
    while (codaVoce.length) { var f = codaVoce.shift(); speak(f.testo, f.urgente); }
  }
  function svuotaVoce() {
    codaVoce = [];
    if (voceTimer) { clearTimeout(voceTimer); voceTimer = null; }
  }

  /* La frase di un giro, con le sole parti accese. Nessuna parte accesa, o un
     giro che non è veloce con «solo i giri veloci»: niente. Senza tempo (il
     primo passaggio del DS200) non si dice niente, come prima: un giro senza
     tempo non è una notizia. Con tutte le parti accese è la frase di prima,
     «Auto 1, giro 3, 7 secondi e 25, giro veloce». */
  function fraseGiro(e) {
    var v = cfg.voce;
    if (e.lapMs == null) return "";
    if (v.quali === "veloci" && !e.best) return "";
    var p = [];
    if (v.chi) p.push(nomeDi(e.guidatore));
    if (v.giro) p.push(t("tts.lapN", { n: e.laps }));
    if (v.tempo) p.push(spokenTime(e.lapMs));
    if (v.veloce && e.best) p.push(t("tts.best"));
    return p.join(", ");
  }
  /* La gara chiusa durante le luci (il DS200 che manda A4 mentre il semaforo è
     acceso): l'annullo ha già parlato, e 'end' — che arriva subito dopo — non
     aggiunge «Vince …» a una gara che nessuno ha corso. Una frase sola. */
  var fineDaAnnullo = false;

  race.on("state", function (e) {
    /* La pausa messa dalla pagina in secondo piano vale finché si resta in
       pausa (la riga sotto la classifica lo dice). */
    if (e.state !== "paused") pausaDaNascosta = false;
    /* Gara a manche: allo scadere bandiera e alt alle auto. */
    if (e.scaduta) fermaAlloScadere();
    /* Il semaforo esce da «Pronti…»: l'esito lo dice lo stato (vedi `luci`).
       Prima della voce, così il suono del via arriva per primo. */
    fineDaAnnullo = false;
    if (sem.fase === "rosso" && e.prev === "countdown") {
      if (e.state === "running") semVia();
      else if (e.state === "idle") semPulisci();
      else { semAnnullato(); fineDaAnnullo = e.state === "finished"; }
    }
    /* ⭐ L'annuncio del via solo alla PARTENZA (`e.partenza`, lo dice il
       motore), non a ogni «In gara» che non viene dalla pausa: col DS200 la
       ripresa passa da «Pronti…» (la centralina rifà il semaforo), e la voce
       ridiceva «Via!, gara a 25 giri» a metà gara, azzerando anche gli annunci
       dei giri. Ora lì dice solo «Si riparte» (alla fine della pausa). */
    /* Nella gara a manche ogni manche ha il suo via (`e.manche`); i giri si
       contano su tutta la gara, quindi gli annunci già fatti e chi era in testa
       si azzerano solo alla partenza della prima. */
    if (e.state === "running" && (e.partenza || e.manche)) {
      if (e.partenza) { detti = Object.create(null); leaderPrec = null; }
      /* Alla partenza si dice anche SU QUANTI GIRI si corre. Col DS200 il
         numero non l'hai scelto tu: l'ha deciso la centralina e l'app l'ha
         appena letto dal frame di partenza — sentirselo dire è l'unica
         conferma che quello che sta per correre è davvero quello programmato. */
      var via = t("tts.start");
      /* Solo se il numero e' un fatto. Col DS200 arriva col frame di fase 1,
         cioe' PRIMA del via: se non e' arrivato, non lo sappiamo e si tace. La
         frase la sceglie il tipo del traguardo (race.traguardo()), non la
         modalità: una gara a giri con un numero noto. */
      var tg = race.traguardo();
      if (tg.tipo === "giri" && tg.n != null) {
        via += ", " + t("tts.startLaps", { n: tg.n });
      }
      /* La gara a manche: «Via!, manche 2 di 4»; con una manche sola «Via!,
         gara a tempo». */
      else if (tg.tipo === "tempo") {
        via += ", " + (tg.di > 1 ? t("tts.startManche", { i: tg.indice, n: tg.di }) : t("tts.startTime"));
      }
      /* Il via parla SUBITO, non dalla coda: è un tocco (con «Subito») o il
         verde del semaforo, che ha già il suo suono. */
      if (cfg.voce.gara) speak(via, true);
    }
    else if (e.state === "running" && e.prev === "paused") { if (cfg.voce.gara) speak(t("tts.resumed")); }
    /* «Pronti…» → «In gara» senza partenza: la ripresa del DS200, già detta. */
    else if (e.state === "paused") { if (cfg.voce.gara) speak(t("tts.paused")); }
    armaScadenza();
    renderState();
  });

  /* Gara a manche: la manche è definitiva (un secondo dopo lo scadere, o subito
     a uno Stop o a un'interruzione). Nel registro com'è finita; a voce, se non
     è l'ultima, chi è in testa (l'ultima la dice 'end', «Vince …»). Una manche
     scaduta a pagina nascosta, o chiusa da un collegamento perso, si dice anche
     in alto. */
  race.on("mancheEnd", function (m) {
    logga(t("log.mancheEnd", { i: m.indice, n: m.di, t: RACE.formatMs(m.durataMs, 0) }));
    if (m.ritardoMs > RACE.MANCHE.GRAZIA_MS) {
      var s = Math.round(m.ritardoMs / 1000);
      logga(t("note.lateEnd", { s: s })); nota("note.lateEnd", { s: s });
    }
    if (m.interrotta) {
      var cut = t("note.mancheCut", { i: m.indice, t: RACE.formatMs(m.durataMs, 0) });
      logga(cut); nota("note.mancheCut", { i: m.indice, t: RACE.formatMs(m.durataMs, 0) });
    }
    if (!m.ultima && cfg.voce.gara) {
      var primo = m.righe[0];
      annuncia(null, primo && primo.g.laps > 0 ? t("tts.mancheEnd", { i: m.indice, who: nomeDi(primo.g) })
                                               : t("tts.mancheEndNone", { i: m.indice }), true);
    }
    renderState(); renderBoard();
  });
  /* Il sistema ha ricominciato a contare a metà manche: il motore riallinea
     quel posto (il passaggio conta come il giro dopo), e lo si scrive. */
  race.on("riallineo", function (e) { logga(t("log.realign", { slot: e.slot, laps: e.laps })); });

  /* Il suono di un giro: il più importante fra quelli accesi. Un record è anche
     il migliore del guidatore: se il suono del record è spento, suona quello del
     migliore; se è spento anche quello, il passaggio. */
  function suonoDelGiro(e) {
    var s = cfg.suoniGara;
    return e.record && s.record ? "record"
         : e.best && s.personale ? "personale"
         : s.passaggio ? "passaggio" : null;
  }

  /* Per il tabellone: il giro che ha fatto il record personale (vedi `recordDi`). */
  race.on("lap", function (e) {
    recordDi[e.slot] = e.best ? { laps: e.laps, ms: e.lapMs } : recordDi[e.slot] || null;
  });
  /* Per il tabellone: l'ultimo passaggio di questo posto è senza tempo (vedi
     `senzaTempoDi`). E nel registro, per il primo passaggio di una manche (la
     riga della vista porta i giri della manche solo nella gara a manche): è la
     riga da copiare per sapere se quel passaggio è stato contato, e come. */
  race.on("lap", function (e) {
    if (e.lapMs != null) { delete senzaTempoDi[e.slot]; return; }
    senzaTempoDi[e.slot] = e.laps;
    var im = race.infoManche();
    var riga = im ? race.vista(preferenza()).righe.filter(function (r) { return r.g.slot === e.slot; })[0] : null;
    if (riga && riga.giriManche === 1) {
      logga(t("log.firstPass", { who: nomeDi(e.guidatore), i: im.indice, n: 1, tot: e.laps }));
    }
  });

  race.on("lap", function (e) {
    /* Un passaggio ripetuto (lo stesso giro due volte: il motore li scarta già,
       questa è la seconda cintura) non riparla e non risuona. */
    var key = e.slot + ":" + e.laps;
    if (detti[key]) return;
    detti[key] = 1;
    annuncia(suonoDelGiro(e), fraseGiro(e));
  });

  race.on("lead", function (e) {
    // al primo giro "in testa" non e' una notizia: lo si dice solo ai sorpassi
    if (leaderPrec != null && leaderPrec !== e.slot && cfg.voce.testa) {
      annuncia(null, t("tts.lead", { who: nomeDi(e.guidatore) }));
    }
    leaderPrec = e.slot;
  });

  /* Il primo guidatore comincia l'ultimo giro (GP a giri; lo dice il motore). */
  race.on("lastLap", function () {
    annuncia("ultimo", cfg.voce.ultimo ? t("tts.lastLap") : "", true);
  });

  race.on("end", function (e) {
    if (sistema && caps.control && !sistema.command("stop") && sistema.pronto && !sistema.pronto()) nota("ctrl.notSent");
    /* Una partenza annullata ha già il suo suono e la sua frase: niente bandiera.
       Chi ha vinto lo dice il TIPO del traguardo del motore, come nella cella
       guida, così schermo e voce dicono la stessa cosa: «vince» nel GP, mai in
       pratica (`MODES.*.vincitore`: lì chi ha più giri è solo entrato prima, e
       la voce, fino alla 0.8.1, diceva «Vince …» anche lì). Nel GP il vincitore
       è quello dell'evento 'end': la voce non cambia. Per il motore sono
       pratica anche le gare a tempo e in F1 del DS200/DS300, che il motore non
       sa arbitrare: lì la voce dice «Gara finita» come la cella, che mostra il
       programma. Sono gare vere, ma il vincitore lo decide la centralina, che
       il cronometro riporta e non arbitra: dire un nome sarebbe arbitrarle
       (deciso nella 0.9.0). */
    if (fineDaAnnullo) fineDaAnnullo = false;
    else {
      var fine = race.traguardo();
      /* Una gara a manche finita perché è scaduta l'ultima manche ha già
         sventolato la bandiera allo scadere (`e.scaduta`): qui solo la voce. */
      annuncia(e.scaduta ? null : "bandiera",
               cfg.voce.gara ? (fine.tipo === "vince" ? t("tts.winner", { who: nomeDi(fine.guidatore) }) : t("tts.finished")) : "", true);
    }
    renderState(); renderBoard();
  });

  race.on("roster", function () { applicaNomiSalvati(); renderRoster(); renderSerieDs(); });

  /* Ridisegno a raffica: con la simulazione accelerata arrivano decine di
     eventi al secondo, ridisegnare ogni volta e' sprecato. */
  var attesa = null;
  race.on("change", function () {
    if (attesa) return;
    attesa = setTimeout(function () { attesa = null; renderBoard(); }, 80);
  });

  /* ---- export -------------------------------------------------------------- */
  /* La classifica dei giri (GP e pratica). */
  function csvGiri() {
    var righe = [t("csv.head")];
    race.standings().forEach(function (g, i) {
      righe.push([
        i + 1, (g.name || "").replace(/;/g, ","), g.slot, g.laps,
        g.lastLapMs == null ? "" : g.lastLapMs,
        g.bestLapMs == null ? "" : g.bestLapMs,
        g.reserve ? t("tbl.reserve") : (g.fuel == null ? "" : g.fuel)
      ].join(";"));
    });
    return righe;
  }
  /* La gara a manche: l'ordine e i numeri della classifica del motore
     (race.vista(): la generale all'esito, quella dal vivo a metà manche), non
     standings(), che ordina a giri interi. Una colonna per manche (vuota per
     quelle non ancora corse), il totale e la frazione finale con la virgola
     della lingua, come a video: il separatore delle colonne è «;», quello dei
     fogli di calcolo europei, che dalla virgola si aspettano i decimali. A metà
     manche il totale è quello dei giri, intero, e la frazione non c'è ancora. */
  function csvManche(im) {
    var v = race.vista(preferenza()), nomi = [];
    for (var i = 1; i <= im.di; i++) nomi.push(t("csv.mancheN", { i: i }));
    var righe = [t("csv.headManche", { manche: nomi.join(";") })];
    v.righe.forEach(function (r) {
      var g = r.g, conDecimale = r.frazione != null;
      var perManche = (r.giriPerManche || []).slice();
      while (perManche.length < im.di) perManche.push("");
      righe.push([
        r.pos, (g.name || "").replace(/;/g, ","), g.slot,
        conDecimale ? numero(decimo(r.totale), 1) : r.totale
      ].concat(perManche, [
        conDecimale ? numero(Math.round((decimo(r.totale) - g.laps) * 10) / 10, 1) : "",
        g.laps,
        /* in millesimi interi: col dongle il tempo arriva coi decimali del
           fattore («4493.702770780857»), e un foglio di calcolo italiano il
           punto non lo legge come virgola (il CSV del GP resta com'era) */
        g.bestLapMs == null ? "" : Math.round(g.bestLapMs)
      ]).join(";"));
    });
    return righe;
  }
  els.csv.addEventListener("click", function () {
    /* L'intestazione e «riserva» nella lingua scelta, come il resto della
       pagina: il file lo apre una persona, in un foglio di calcolo. */
    var im = race.infoManche();
    var righe = sds("vistaAttiva", null, false) ? csvSerieDs() : im ? csvManche(im) : csvGiri();
    var blob = new Blob([righe.join("\n")], { type: "text/csv" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "gara-" + new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-") + ".csv";
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  });

  /* ---- PWA ----------------------------------------------------------------- */
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("sw.js").catch(function () {});
    });
  }
  /* ---- «Aggiorna» ----------------------------------------------------------
   * La stessa fascia di tutte le pagine: compare se version.json pubblica per
   * il cronometro una versione diversa da APP_VERSION (il service worker non lo
   * mette in cache, apposta: una copia vecchia direbbe sempre «niente di nuovo»).
   * Testo, pulsante e riga di stato li mette ../aggiorna.js, uguale per tutto il
   * sito. Qui gli si dice soltanto che questa pagina viene dalla cache del
   * service worker: ricaricare e basta ridarebbe la copia vecchia, quindi il
   * pulsante fa scaricare la versione nuova e ricarica solo quando è quella a
   * servire la pagina (senza service worker, per esempio sul ponte ESP32,
   * ricarica subito).
   * `window.AGGIORNA`, non il nome nudo: se chi serve le pagine non ha quel
   * file, il cronometro deve partire lo stesso, e la fascia resta spenta. */
  var fasciaAgg = window.AGGIORNA || null;
  if (fasciaAgg) fasciaAgg.pwa({ versione: APP_VERSION });
  function controllaVersione() {
    if (!fasciaAgg) return;
    fetch("../version.json?_=" + Date.now(), { cache: "no-store" })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        var pub = j.apps && j.apps.cronometro;
        if (pub && pub !== APP_VERSION) els.upd.hidden = false;
      })
      .catch(function () {});
  }

  var promptInstall = null;
  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault();
    promptInstall = e;
    els.install.hidden = false;
  });
  els.install.addEventListener("click", function () {
    if (!promptInstall) return;
    promptInstall.prompt();
    promptInstall = null;
    els.install.hidden = true;
  });

  /* ---- avvio ---------------------------------------------------------------- */
  function avvio() {
    I18N.init();
    fillLang(); fillSystems(); fillModes();
    registraFiltro();

    els.laps.value = cfg.laps;
    els.tts.checked = !!cfg.tts && ttsOk;
    if (!ttsOk) els.tts.parentElement.hidden = els.tts2.parentElement.hidden = true;
    els.snd.checked = cfg.suoni !== false && suoniOk;
    if (!suoniOk) els.snd.parentElement.hidden = els.snd2.parentElement.hidden = true;
    renderAnnunci();
    if (!ttsOk && !suoniOk) els.annunci.hidden = true;   // niente voce e niente audio: niente riquadro
    els.appver.textContent = APP_VERSION;
    controllaVersione();
    renderTraguardo();

    race.setGuidatori(cfg.slots.map(function (s) { return { slot: s, name: nomi[s] || null }; }));

    renderOpzioni();
    anteprimaSistema();
    renderRoster();
    renderBoard();
    renderState();
    renderClock();
    els.impNav.setAttribute("aria-label", t("nav.setup"));
    riassuntoRegistro();
    /* ⭐ Quale vista: la dice l'indirizzo (#impostazioni, #impostazioni/gara). Sul
       tabellone misura subito: i valori del CSS sono solo un ripiego. */
    mostraVista();
    /* la serie salvata che il modulo ha buttato (JSON rotto, un'altra versione) */
    if (serieDs && serieDs.scartata) logga(t("log.serieScartata", { p: serieDs.scartata }));
    if (serieGuastaAllAvvio) logga(t("log.serieGuasta", { e: serieGuastaAllAvvio }));
    /* le preferenze salvate storte (normaCfg): si dice quali campi, e si salvano
       quelle buone, così la riga compare una volta sola */
    if (cfgGuasta) logga(t("log.cfgGuasta", { e: cfgGuasta }));
    if (cfgStorti.length) {
      logga(t("log.cfgStorta", { p: cfgStorti.join(", ") }));
      save(LS.cfg, cfg); save(LS.nomi, nomi);
    }
  }

  /* i18n.js costruisce il dizionario subito, ma il DOM potrebbe non esserci
     ancora: se disegniamo prima, a video restano le chiavi al posto del testo. */
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", avvio);
  else avvio();
})();

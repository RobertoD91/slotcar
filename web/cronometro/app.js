/* app.js — l'interfaccia del Cronometro web.
 *
 * Qui dentro c'e' SOLO interfaccia: leggere i controlli, disegnare, parlare.
 * Le regole di gara stanno in race.js, il dialogo con la pista nei sistemi
 * (sistemi/*.js). Se ti trovi a scrivere una regola qui, e' nel posto sbagliato.
 */
(function () {
  "use strict";

  var APP_VERSION = "0.8.2";
  var LS = { nomi: "cronometro.nomi", cfg: "cronometro.cfg" };

  var $ = function (id) { return document.getElementById(id); };
  var t = function (k, p) { return I18N.t(k, p); };

  var els = {
    lang: $("lang"), tts: $("tts"), snd: $("snd"),
    annunci: $("annunci"), voceBox: $("voceBox"), suoniBox: $("suoniBox"),
    voceQuali: $("voceQuali"), voceProva: $("voceProva"),
    sys: $("sys"), sysDesc: $("sysDesc"), mode: $("mode"), laps: $("laps"),
    lapsFld: $("lapsFld"), connect: $("connect"), sysOpts: $("sysOpts"),
    sysState: $("sysState"), sysNote: $("sysNote"), sysHelp: $("sysHelp"), sysBadge: $("sysBadge"),
    modeFld: $("modeFld"), progVal: $("progVal"), modeHint: $("modeHint"),
    roster: $("roster"), addDriver: $("addDriver"), slotNote: $("slotNote"),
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
    upd: $("upd"), updBtn: $("updBtn")
  };

  /* ---- memoria locale ------------------------------------------------------ */
  function load(key, dflt) {
    try { return JSON.parse(localStorage.getItem(key)) || dflt; } catch (e) { return dflt; }
  }
  function save(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {}
  }
  var nomi = load(LS.nomi, {});          // { "1": "Roberto", ... }
  var cfg = load(LS.cfg, {});
  cfg = Object.assign({
    sys: "sim", mode: "pratica", laps: 20, tts: false, suoni: true, slots: [1, 2, 3, 4],
    opts: {}                              // opzioni per sistema: { sim:{seed,speed}, ... }
  }, cfg);
  if (!cfg.opts) cfg.opts = {};

  /* ⭐ Cosa dice la voce e cosa suona, parte per parte (il riquadro «Voce e
     suoni» in «Prima della gara»). I predefiniti della voce sono gli annunci di
     prima, nome, giro, tempo, «giro veloce», chi passa in testa, via e fine, più
     «Ultimo giro» (dalla 0.8.1 acceso di serie: succede una volta per gara, e i
     due rintocchi della campana da soli non dicono di chi è). Dei suoni di gara
     il passaggio parte spento: con tante auto, un tic a ogni giro è rumore. Si
     salvano con le altre preferenze; una chiave che manca (una preferenza
     salvata da una versione di prima) prende il predefinito. */
  var VOCE_DFLT = { chi: true, giro: true, tempo: true, veloce: true, testa: true,
                    ultimo: true, gara: true, quali: "tutti" };
  var SUONI_DFLT = { passaggio: false, personale: true, record: true, ultimo: true, bandiera: true };
  cfg.voce = Object.assign({}, VOCE_DFLT, cfg.voce);
  cfg.suoniGara = Object.assign({}, SUONI_DFLT, cfg.suoniGara);
  if (cfg.voce.quali !== "veloci") cfg.voce.quali = "tutti";

  /* ---- gara e sistema ------------------------------------------------------ */
  var race = new RACE.Race({ mode: cfg.mode, targetLaps: cfg.laps });
  var sistema = null;
  var caps = SISTEMI.CAPS_DEFAULT;

  /* ---- voce ---------------------------------------------------------------- */
  var ttsOk = "speechSynthesis" in window;
  var voce = null;
  function pickVoice() {
    if (!ttsOk) return;
    var lang = I18N.current;
    var vs = speechSynthesis.getVoices();
    voce = vs.find(function (v) { return new RegExp("^" + lang + "[-_]", "i").test(v.lang); }) ||
           vs.find(function (v) { return (v.lang || "").toLowerCase().indexOf(lang) === 0; }) || null;
  }
  if (ttsOk) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }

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
    if (voce) u.voice = voce;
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
    if (g.name) return g.name;
    return t("slot." + (caps.slotLabel || "car")) + " " + g.slot;
  }

  /* ---- registro ------------------------------------------------------------ */
  var logLines = [];
  function logga(s) {
    logLines.push(s);
    if (logLines.length > 400) logLines = logLines.slice(-300);
    els.log.textContent = logLines.join("\n");
    els.log.scrollTop = els.log.scrollHeight;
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

  function fillModes() {
    els.mode.innerHTML = "";
    Object.keys(RACE.MODES).forEach(function (m) {
      var o = document.createElement("option");
      o.value = m; o.textContent = t("mode." + m);
      els.mode.appendChild(o);
    });
    els.mode.value = cfg.mode;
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
      });

      var del = document.createElement("button");
      del.className = "del";
      del.type = "button";
      del.textContent = t("setup.remove");
      del.addEventListener("click", function () {
        race.removeGuidatore(g.slot);
        salvaSlots();
      });

      row.appendChild(num); row.appendChild(inp); row.appendChild(del);
      els.roster.appendChild(row);
    });
    renderLimite();

    if (slotAttivo != null) {
      var tornato = els.roster.querySelector('input[data-slot="' + slotAttivo + '"]');
      if (tornato) { tornato.focus(); try { tornato.setSelectionRange(sel, sel); } catch (e) {} }
    }
  }

  function salvaSlots() {
    cfg.slots = race.guidatori.map(function (g) { return g.slot; });
    save(LS.cfg, cfg);
  }

  els.addDriver.addEventListener("click", function () {
    if (race.guidatori.length >= limitePosti()) return;
    var n = 1;
    while (race.bySlot[n]) n++;
    race.guidatore(n);
    applicaNomiSalvati();
    salvaSlots();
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
  function testoDistacco(d) {
    if (!d) return "";
    if (d.giri != null) return d.giri === 1 ? t("gap.lap") : t("gap.laps", { n: d.giri });
    return RACE.formatGap(d.ms);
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

  /* ⭐ Le colonne della classifica, scritte una volta: l'intestazione, la classe
     della cella (che il CSS usa per misura e posto), quanto è larga per le
     misure (in px, per una misura `fs`) e cosa ci va dentro. QUALI colonne ci
     sono lo dice la modalità (race.vista().colonne, dalla sua definizione in
     race.js); la benzina la aggiunge l'interfaccia, se il sistema ce l'ha.
     L'intestazione della tabella e le misure delle righe singole (rigaLarga)
     girano sullo stesso elenco. ⚠️ Le righe doppie no: hanno una griglia loro,
     con aree fisse (styles.css, «doppia») e misure loro (doppiaLarga e
     doppiaAlta), perché lì le colonne non stanno in fila (il migliore e la
     benzina stanno una sopra l'altra). Una colonna nuova si scrive qui, e per
     le righe doppie anche in quei tre posti. `colori` porta i colori della
     riga: `ob` il giro più veloce della gara, `pb` il record personale,
     `suoMigliore` se il migliore della gara è suo. */
  var COLONNE = {
    giri: { h: "hdr.laps", cls: "laps",
      larga: function (fs, m) { return fs * (m.cifre * CIFRA + RIGA.pad); },
      cella: function (g) { return { html: String(g.laps) }; } },
    ultimo: { h: "hdr.last", cls: "last",
      larga: function (fs, m) { return fs * (RIGA.tempo + m.dd * RIGA.dec + RIGA.pad); },
      /* Con le righe doppie la parola sta nell'etichetta sopra il tempo, al
         posto di «ULTIMO GIRO»: «GIRO VELOCE» o «RECORD PERSONALE» sopra il
         numero grande dice già che cos'è (la targhetta sotto il nome, con le
         righe doppie, non si vede). */
      cella: function (g, colori) {
        return { html: cifre(tempo(g.lastLapMs)), cls: colori.ob ? "ob" : colori.pb ? "pb" : "",
                 etichetta: colori.ob ? t("tbl.fast") : colori.pb ? t("tbl.pb") : null };
      } },
    /* Il migliore è «in sott'ordine»: metà misura, mai sotto i 14 px. */
    migliore: { h: "hdr.best", cls: "bst",
      larga: function (fs, m) { return misuraMigliore(fs) * (RIGA.tempo + m.dd * RIGA.dec) + fs * RIGA.pad; },
      cella: function (g, colori) { return { html: cifre(tempo(g.bestLapMs)), cls: colori.suoMigliore ? "ob" : "" }; } },
    benzina: { h: "hdr.fuel", cls: "fuelCol",
      larga: function (fs) {
        return Math.max(fs * RIGA.benzina, largoTag(t("tbl.reserve"), Math.max(MIN_TAG, fs * 0.21)) + fs * RIGA.pad);
      },
      /* Un'auto in riserva ha `fuel === null`: la targhetta va guardata prima. */
      cella: function (g) {
        if (g.reserve) return { html: '<span class="tag res">' + esc(t("tbl.reserve")) + "</span>", cls: "riserva" };
        return { html: g.fuel != null ? String(g.fuel) : "—" };
      } }
  };
  function colonneDi(v) { return v.colonne.concat(caps.fuel ? ["benzina"] : []); }
  function preferenza() { return { prefer: caps.position ? "reported" : null }; }

  /* L'intestazione: dalle stesse colonne delle righe. Si riscrive solo se
     cambiano le colonne o la lingua (la classifica invece si ridisegna a ogni
     giro). */
  var chiaveIntestazione = null;
  function renderIntestazione(colonne) {
    var chiave = colonne.join() + "|" + I18N.current;
    if (chiave === chiaveIntestazione) return;
    chiaveIntestazione = chiave;
    els.boardHeadRow.innerHTML = "";
    [["pos", "hdr.pos"], ["who", "hdr.driver"]]
      .concat(colonne.map(function (k) { return [COLONNE[k].cls, COLONNE[k].h]; }))
      .forEach(function (c) {
        var th = document.createElement("th");
        th.setAttribute("role", "columnheader");
        th.className = c[0];
        th.textContent = t(c[1]);
        els.boardHeadRow.appendChild(th);
      });
  }

  /* Quante cifre hanno i giri: a 100 la colonna si allarga. */
  function cifreGiri(v) {
    var max = 0;
    v.righe.forEach(function (r) { if (r.g.laps > max) max = r.g.laps; });
    return Math.max(2, String(max).length);
  }

  function renderBoard() {
    var opts = preferenza();
    var v = race.vista(opts);
    var colonne = colonneDi(v);
    var migliore = race.bestLap();
    var ora = Date.now();
    var prossimoLampo = null;
    renderIntestazione(colonne);
    /* Quale vista. Oggi ce n'è una sola («giri», in GP e in pratica) e il CSS
       non la legge ancora: servirà alla 0.9.0, quando la gara a manche avrà la
       sua griglia delle righe doppie. */
    els.race.setAttribute("data-vista", v.nome);
    els.board.innerHTML = "";
    els.boardEmpty.hidden = v.righe.length > 0;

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
      var prima = giriVisti[g.slot];
      if (prima != null && g.laps > prima && g.lastLapMs != null) lampoFino[g.slot] = ora + LAMPO_MS;
      giriVisti[g.slot] = g.laps;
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
      var ob = suoMigliore && g.lastLapMs != null && g.lastLapMs === g.bestLapMs;
      var r = recordDi[g.slot];
      var pb = !ob && g.lastLapMs != null && !!r && r.laps === g.laps && r.ms === g.lastLapMs;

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
              : pb ? '<b class="etq pb">' + esc(t("tbl.pb")) + "</b>" : "";
      var gap = testoDistacco(riga.distacco);
      var posto = g.name ? t("slot." + (caps.slotLabel || "car")) + " " + g.slot : "";
      /* Il box sta accanto al nome, con tutti i sistemi. I puntini li prende il
         nome, non la riga: targhetta e distacco restano interi anche con un
         nome lungo. */
      var box = g.pit ? '<span class="tag pit">' + esc(t("tbl.pit")) + "</span>" : "";
      tr.appendChild(td(
        '<div class="nm"><span class="nome">' + esc(nomeDi(g)) + "</span>" + box +
        (gap ? '<span class="gap">' + esc(gap) + "</span>" : "") + "</div>" +
        /* la riga piccola c'è sempre, anche vuota (il primo senza nome non ha
           né targhetta né posto): così tutte le righe sono alte uguali, e non
           cambiano quando cambia chi è in testa */
        "<small>" + etq + '<span class="resto">' + esc(posto) + "</span></small>", "who"));

      var colori = { ob: ob, pb: pb, suoMigliore: suoMigliore };
      colonne.forEach(function (k) {
        var col = COLONNE[k], c = col.cella(g, colori);
        tr.appendChild(td(c.html, col.cls + " num" + (c.cls ? " " + c.cls : ""), c.etichetta || t(col.h)));
      });

      els.board.appendChild(tr);
    });
    if (prossimoLampo != null) lampoDopo(prossimoLampo + 20);

    els.bestVal.innerHTML = migliore ? cifre(tempo(migliore.bestLapMs)) : "—";
    els.bestVal.classList.toggle("vuoto", !migliore);
    els.bestWho.textContent = migliore ? nomeDi(migliore) : "";
    renderTesta(opts);

    /* Le misure del tabellone dipendono da quante righe ci sono, dai decimali,
       dalle colonne e da quante cifre hanno i giri: si rifanno solo se cambia
       una di queste. */
    daMisurare = { colonne: colonne, cifre: cifreGiri(v) };
    var chiave = v.righe.length + "|" + dec() + "|" + colonne.join() + "|" + daMisurare.cifre;
    if (chiave !== chiaveMisure) { chiaveMisure = chiave; chiediMisura(); }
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
    vince: function (trg) { return { lbl: "info.winner", val: "🏁 " + nomeDi(trg.guidatore), cls: "vince" }; },
    finita: function () { return { lbl: "info.target", val: "🏁" }; }
  };
  function guidaIgnota() { return { lbl: "info.target", val: "—" }; }
  function renderTesta(opts) {
    var trg = race.traguardo(opts || preferenza());
    /* Col DS la cella riporta il programma DELLA CENTRALINA, non il nostro
       numero: prima che lei parli non sappiamo se sta correndo a giri, a tempo
       o in F1, e scriverci «Pratica» sarebbe un dato inventato. È l'unico ramo,
       e guarda chi comanda (race.authority), non la modalità. Il programma va
       anche sulla banda del semaforo: arriva nello stesso frame della fase 1,
       quando la banda (luci spente) copre già la striscia. */
    var ds = traguardoDelSistema() ? { testo: testoProgramma(), qual: qualificaProgramma() } : null;
    var c = (GUIDA[trg.tipo] || guidaIgnota)(trg, ds);
    els.semProg.textContent = ds && programma ? ds.testo : "";
    /* Il nome del vincitore ha la lunghezza che ha («Giovanni Battista»): la
       misura la fa il CSS sulla larghezza della cella (`cqi`), e qui gli si dice
       solo quanto è largo il testo per ogni pixel di misura e quanto prende
       l'etichetta accanto. Niente letture della pagina: si rifà da solo quando
       la finestra cambia. */
    if (c.cls === "vince") {
      els.targetVal.style.setProperty("--vince-k", (largoTesto(c.val, 100, 800) / 100 * 1.04).toFixed(3));
      els.targetVal.style.setProperty("--vince-l", Math.ceil(largoTesto(t(c.lbl), 12, 700, true, 0.07) + 20) + "px");
    } else {
      els.targetVal.style.removeProperty("--vince-k");
      els.targetVal.style.removeProperty("--vince-l");
    }
    els.targetLbl.textContent = t(c.lbl);
    els.targetVal.textContent = c.val;
    els.targetVal.classList.toggle("vuoto", c.val === "—");
    els.toGo.textContent = c.sub || "";
    els.guida.className = "cella guida" + (c.cls ? " " + c.cls : "");
    etichetteIntere();
  }

  /* ---- la striscia: le etichette, intere o niente ---------------------------
     ⭐ Un'etichetta della striscia («GIRO VELOCE», «STATO», «MANCANO») si vede
     intera o non si vede: tagliata a poche lettere («G..») non dice niente e
     ruba posto. Tolta, resta per il lettore di schermo (classe `muta`
     sull'etichetta, come `.sr`). Chi cede quando lo spazio manca, nell'ordine:
     nella guida la nota («su 30»); nel giro veloce il nome, coi puntini, fino a
     circa 8 lettere; poi l'etichetta, tutta; poi il resto della nota (il nome, il
     tempo trascorso); il valore mai. L'ordine lo fa il CSS: l'etichetta prende il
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
    etichette.forEach(function (e) { e.classList.remove("muta"); });
    note.forEach(function (n) { n.style.minWidth = "max-content"; });
    var intere = note.map(function (n) { return n.getBoundingClientRect().width; });
    note.forEach(function (n, i) {
      n.style.minWidth = "";
      n.style.setProperty("--nota-w", Math.ceil(intere[i]) + "px");
    });
    var tagliate = etichette.map(tagliata);
    etichette.forEach(function (e, i) { e.classList.toggle("muta", tagliate[i]); });
  }
  /* Il testo di `el` è più largo del suo riquadro? `scrollWidth` resta come
     seconda prova: se un browser misurasse il testo solo fino ai puntini,
     prenderebbe almeno i tagli da un pixel in su, come prima. */
  function tagliata(el) {
    var r = document.createRange();
    r.selectNodeContents(el);
    return r.getBoundingClientRect().width > el.getBoundingClientRect().width + 0.01 ||
           el.scrollWidth > el.clientWidth;
  }

  /* ---- il tabellone: le misure ------------------------------------------------
     ⭐ Quanto possono essere grandi i numeri lo dice lo SPAZIO CHE C'È, misurato
     sulla pagina, non una costante: l'altezza della finestra (la più piccola fra
     quella di adesso e 100svh, così le barre di Safari non spingono i comandi
     fuori), meno quello che sta sopra la classifica (intestazione e striscia: si
     parte dalla cima vera della tabella) e sotto (avvisi, barra dei comandi). Si
     rifanno quando cambia uno di quei pezzi (ResizeObserver), la finestra, il
     numero di righe, le colonne o i decimali. La striscia ha misure sue, solo
     CSS.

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
  var DOPPIA = { pos: 1.1, spazi: 0.9 + 0.34 };
  function misuraMigliore(fs) { return Math.max(MIN_BST, fs * 0.5); }

  var chiaveMisure = null, misuraChiesta = false, altezzaTesta = 22;
  var daMisurare = { colonne: ["giri", "ultimo", "migliore"], cifre: 2 };
  var sondaSvh = document.createElement("div");
  sondaSvh.className = "sonda-svh";
  sondaSvh.setAttribute("aria-hidden", "true");
  document.body.appendChild(sondaSvh);
  var misure = { fs: null, righe: null, sopra: null, acapo: null };

  function chiediMisura() {
    if (misuraChiesta) return;
    misuraChiesta = true;
    requestAnimationFrame(function () { misuraChiesta = false; misura(); etichetteIntere(true); });
  }

  function scrivi(nome, val) {
    if (misure[nome] === val) return false;
    misure[nome] = val;
    if (nome === "righe" || nome === "acapo") els.race.setAttribute("data-" + nome, val);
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
    return Math.max(largoTesto("+0:00.0", px, 800), largoTesto(t("gap.laps", { n: 12 }), px, 800)) + px * 0.5;
  }
  /* la misura del distacco per una misura del nome `nf` (CSS: max(16px, .8em)) */
  function misuraDistacco(nf) { return Math.max(MIN_NOME, nf * 0.8); }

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
    var m = { dd: Math.max(0, d - 2), cifre: daMisurare.cifre }, pad = fs * RIGA.pad;
    var thPx = Math.min(12, Math.max(10, fs * 0.3));
    /* ogni colonna: il suo numero, o la parola più lunga dell'intestazione */
    var cols = daMisurare.colonne.reduce(function (s, k) {
      return s + Math.max(COLONNE[k].larga(fs, m), parolaLunga(t(COLONNE[k].h), thPx) + pad);
    }, 0);
    /* il nome sta stretto, ma accanto il distacco (a 0,8 del nome) e
       sotto la targhetta («record personale») devono starci interi: il distacco
       è un numero, la targhetta il significato del verde scritto a parole. Col
       distacco più largo il nome tiene almeno cinque lettere (o la targhetta
       «box» e un paio), senza almeno le sue sette: con meno, coi nomi lunghi i
       numeri crescevano e i nomi perdevano metà delle lettere. */
    var targa = Math.max(largoTesto(t("tbl.pb"), sf, 800), largoTesto(t("tbl.fast"), sf, 800)) + sf * 1.35 + 4;
    var chi = Math.max(nf * RIGA.nomeCar, nf * RIGA.nomeMin + largoDistacco(misuraDistacco(nf)), targa);
    return bordoPosto(fs) + fs * RIGA.pos + cols + chi + pad + 2;
  }
  function doppiaAlta(fs, aCapo) {
    var nf = Math.max(MIN_NOME, fs * 0.44);
    var lf = Math.min(17, Math.max(10, fs * 0.2)) * (aCapo ? 2 : 1);
    var bf = misuraMigliore(fs);
    /* sopra: il nome, e sulla stessa riga distacco e posto */
    var sopra = nf * 1.1;
    /* sotto: le etichette, e giri e ultimo giro alla misura piena; a destra il
       migliore con la sua etichetta (e sopra la benzina, se c'è) */
    var sotto = Math.max(lf * 1.25 + fs * 1.08,
      (caps.fuel ? fs * 0.4 * 1.1 : 0) + lf / (aCapo ? 2 : 1) * 1.25 + bf * 1.42);
    return sopra + sotto + fs * 0.22 + 2 + fs * 0.1;
  }
  /* Le righe doppie in larghezza, per colonne: giri (il numero, o la sua
     etichetta), l'ultimo giro (il numero, o l'etichetta se è più larga:
     «RECORD PERSONALE» deve starci intera) e l'ultima colonna, col migliore
     piccolo (e la benzina sopra). Sopra, su tutta la riga, il nome con qualche
     lettera e il distacco intero, a 0,8 del nome. `aCapo`: l'etichetta su
     due righe, per gli schermi stretti in cui su una sola non ci starebbe al
     minimo (il tedesco a 320 px); allora conta solo la parola più lunga, e
     l'altezza ne mette due a tutte le righe (CSS `data-acapo`), perché la riga
     non cresca quando arriva un record. */
  function doppiaLarga(fs, d, aCapo) {
    var lf = Math.min(17, Math.max(10, fs * 0.2)), dd = Math.max(0, d - 2);
    var misuraEt = aCapo ? function (x) { return parolaLunga(x, lf); }
                         : function (x) { return largoTesto(x, lf, 700, true, 0.06); };
    var etichetta = Math.max(misuraEt(t("hdr.last")), misuraEt(t("tbl.fast")), misuraEt(t("tbl.pb")));
    var ultimo = Math.max(fs * (RIGA.tempo + dd * RIGA.dec), etichetta) + fs * 0.16;
    var giri = Math.max(fs * daMisurare.cifre * CIFRA, misuraEt(t("hdr.laps")));
    var bf = misuraMigliore(fs);
    var migliore = Math.max(bf * (RIGA.tempo + dd * RIGA.dec + 0.6), largoTesto(t("hdr.best"), lf, 700, true, 0.06)) - fs * 0.12;
    var nf = Math.max(MIN_NOME, fs * 0.44);
    var nome = nf * 2.5 + largoDistacco(misuraDistacco(nf));
    /* la benzina: «BENZINA 63», oppure la sola targhetta «riserva» */
    var benzina = caps.fuel ? Math.max(largoTesto(t("hdr.fuel"), lf, 700, true, 0.06) + lf * 0.5 + fs * 0.4 * CIFRA * 2,
      largoTag(t("tbl.reserve"), Math.max(MIN_TAG, fs * 0.2))) : 0;
    return bordoPosto(fs) + fs * (DOPPIA.pos + DOPPIA.spazi) + 2 + Math.max(giri + ultimo + Math.max(migliore, benzina), nome);
  }
  /* La misura più grande fra `lo` e `hi` per cui `entra(fs)` è vero. */
  function cerca(entra, lo, hi) {
    if (!entra(lo)) return lo - 1;
    for (var k = 0; k < 24; k++) { var m = (lo + hi) / 2; if (entra(m)) lo = m; else hi = m; }
    return lo;
  }

  function misura() {
    var n = els.board.children.length;
    var vh = Math.min(window.innerHeight, sondaSvh.offsetHeight || window.innerHeight);
    var d = dec();

    /* Quanto sta sopra il tabellone: l'altezza minima del tabellone è il resto
       dello schermo, così i comandi stanno in fondo come una barra. */
    scrivi("sopra", Math.round(els.race.getBoundingClientRect().top + window.scrollY));

    if (!n) return;

    /* lo spazio della classifica: dalla sua cima alla barra dei comandi,
       appiccicata in fondo allo schermo (6 px dal bordo). */
    var cimaWrap = els.tbwrap.getBoundingClientRect().top + window.scrollY;
    var sotto = els.dock.offsetHeight + 6 + 12;
    [els.boardEmpty, els.sysNote].forEach(function (el) { if (!el.hidden) sotto += el.offsetHeight + 12; });
    /* l'intestazione delle colonne, che si vede solo con una riga per guidatore */
    if (misure.righe !== "doppia" && els.boardHead.offsetHeight > 4) altezzaTesta = els.boardHead.offsetHeight;
    var testa = altezzaTesta;
    var largo = els.tbwrap.clientWidth;
    var altoRiga = vh - sotto - cimaWrap - testa;
    var altoDoppia = vh - sotto - cimaWrap;

    function stima(alta, larga, alto, max) {
      var w = cerca(function (fs) { return larga(fs, d) <= largo; }, 8, max);
      var h = cerca(function (fs) { return n * alta(fs) <= alto; }, 8, max);
      return { w: w, h: h, fs: Math.min(w, h, max) };
    }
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
    scrivi("acapo", aCapo ? "1" : "0");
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
  }

  window.addEventListener("resize", chiediMisura);
  if (window.visualViewport) window.visualViewport.addEventListener("resize", chiediMisura);
  if ("ResizeObserver" in window) {
    /* Quello che sta intorno alla classifica cambia misura da solo (un avviso
       che compare, i pulsanti che vanno a capo, la striscia che cambia lingua):
       solo quello, non la classifica, che cambia proprio perché la misuriamo. */
    var osservatore = new ResizeObserver(chiediMisura);
    [els.testata, els.testa, els.dock, els.sysNote, els.boardEmpty]
      .forEach(function (el) { if (el) osservatore.observe(el); });
  }

  function renderState() {
    els.stateVal.textContent = t("state." + race.state);
    /* Lo stato cambia colore: da lontano il colore si legge prima della parola,
       e spesso è l'unica cosa che serve sapere. */
    els.stateBox.className = "cella stato" +
      (race.state === "running" ? " on"
       : race.state === "paused" || race.state === "countdown" ? " warn"
       : race.state === "finished" ? " done" : "");
    renderTesta();

    var inGara = race.state === "running";
    var inPausa = race.state === "paused";
    var inSemaforo = race.state === "countdown";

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
    els.start.disabled = comandaSistema || inGara || inPausa || inSemaforo || inutilizzabile;
    els.pause.disabled = comandaSistema || (!inGara && !inPausa);
    els.pause.textContent = inPausa ? t("btn.resume") : t("btn.pause");
    var semDelSistema = inSemaforo && !!sistema && !!caps.control && !!caps.startSequence;
    els.stop.disabled = comandaSistema || (!inGara && !inPausa && !semDelSistema);
    els.csv.disabled = race.guidatori.length === 0;
    /* Cosa fanno i pulsanti: quando comanda la centralina, perché sono spenti;
       quando il sistema li esegue a modo suo (oXigen: semaforo, auto ferme), che
       cosa succede in pista. Lo dichiara il sistema (`def.ctrlKey`). */
    var defSel = (sistema && sistema.def) || SISTEMI.get(els.sys.value);
    var chiave = comandaSistema ? "ctrl.systemRuns" : (defSel && defSel.ctrlKey) || null;
    els.ctrlNote.hidden = !chiave;
    if (chiave) els.ctrlNote.textContent = t(chiave);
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

  function testoProgramma() {
    if (!programma) return "—";
    var k = "prog.kind." + programma.kind;
    return programma.value > 0 ? t(k, { n: programma.value }) : t(k, { n: "?" });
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
    /* La casella dei giri c'è se la modalità si chiude a giri: lo dice la sua
       definizione, non il suo nome. */
    var def = RACE.MODES[race.mode];
    els.lapsFld.hidden = suo || !def || def.target !== "laps";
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
    var s = RACE.formatClock(race.elapsedMs());
    var m = /^(0:0?)(\d.*)$/.exec(s);
    var zz = m ? m[1] : "", nn = m ? m[2] : s;
    if (clockZz.textContent !== zz) clockZz.textContent = zz;
    if (clockNn.nodeValue !== nn) clockNn.nodeValue = nn;
    /* dopo dieci minuti, o un'ora, il tempo trascorso si allunga: l'etichetta
       dello stato può non starci più */
    if (s.length !== cifreOrologio) { cifreOrologio = s.length; etichetteIntere(); }
    requestAnimationFrame(renderClock);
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
      if (v[o.id] == null) v[o.id] = o.dflt;
    });
    return v;
  }

  function renderOpzioni() {
    var def = SISTEMI.get(els.sys.value);
    els.sysOpts.innerHTML = "";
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
    if (!def || !def.options || !def.options.length) { els.sysOpts.hidden = true; return; }
    els.sysOpts.hidden = false;

    var valori = valoriOpzioni(def);
    var dettagli = null;
    def.options.forEach(function (o) {
      var lab = document.createElement("label");
      lab.className = "fld";
      var sp = document.createElement("span");
      sp.textContent = t(o.labelKey);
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
          return;
        }
        if (!cfg.opts[def.id]) cfg.opts[def.id] = {};
        cfg.opts[def.id][o.id] = val;
        save(LS.cfg, cfg);
      });
      lab.appendChild(ctl);
      (o.advanced ? avanzate() : els.sysOpts).appendChild(lab);
    });

    if (def.optionsHintKey && dettagli) {
      var h = document.createElement("span");
      h.className = "hint";
      /* innerHTML: il testo è del nostro dizionario, e qualcuno ha un <b>. */
      h.innerHTML = t(def.optionsHintKey);
      dettagli.appendChild(h);
    }
    els.sysOpts.hidden = !els.sysOpts.children.length;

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
      els.sysOpts.hidden = false;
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
    nota(t("sem.cancelled"), "ann");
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
      nota(t("prog.laps", { n: ev.value }));
    } else {
      /* A tempo o F1: il motore non sa fare quelle regole, e fingere sarebbe
         peggio che ammetterlo. Ma RIPORTARE si puo' — giri, tempi, classifica —
         e la bandiera la sventola comunque la centralina, che e' l'unica ad
         avere titolo per farlo. Quindi niente traguardo nostro e nessuna
         modalita' inventata: si registra e basta. */
      race.mode = "pratica";
      race.targetLaps = null;
      nota(t("prog.other", { prog: testoProgramma() }));
    }
    /* ⚠️ Non si salva in `cfg`: e' la programmazione DELLA CENTRALINA di oggi,
       non una preferenza tua. Salvandola, alla riapertura successiva l'app
       ripartirebbe con un traguardo che nessuno ha piu' confermato — di nuovo
       un numero inventato con l'aria di un dato. */
    renderTraguardo();
    renderBoard(); renderState();
  }

  /* Riga di avviso sopra la barra dei numeri: sparisce da sola. `di` dice di
     chi è, per toglierla solo quando è la sua (per ora solo "ann", l'annullo). */
  var notaTimer = null, notaDi = null;
  function nota(testo, di) {
    els.raceNote.textContent = testo;
    els.raceNote.hidden = !testo;
    notaDi = testo ? (di || null) : null;
    if (notaTimer) clearTimeout(notaTimer);
    if (testo) notaTimer = setTimeout(function () { els.raceNote.hidden = true; notaDi = null; }, 12000);
  }
  /* «Partenza annullata.» vale fino alla partenza dopo: alla prima luce di un
     semaforo nuovo (o al via) se ne va. Prima restava i suoi 12 s, e durante le
     luci nuove e dopo il via diceva l'opposto dello stato. Le note degli altri
     (il programma del DS200, scritto poco prima di A1) restano. */
  function togliNotaAnnullo() { if (notaDi === "ann") nota(""); }

  /* ---- collegamento del sistema -------------------------------------------- */

  async function connetti() {
    if (sistema) return disconnetti();
    var id = els.sys.value;
    var d = SISTEMI.get(id);
    if (!d || !SISTEMI.available(d)) return;

    sistema = SISTEMI.create(id, {
      values: valoriOpzioni(d),
      cars: race.guidatori.length || 4
    });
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
        els.connect.textContent = t("btn.connect");
        els.sys.disabled = false;
        renderState();
      }
    });

    try {
      await sistema.connect();
      els.connect.textContent = t("btn.disconnect");
      els.sys.disabled = true;
      applicaNomiSalvati();
      renderRoster();
      renderBoard();
      renderState();
    } catch (e) {
      logga("errore: " + (e && e.message ? e.message : e));
      sistema = null;
      renderStatoSistema({ state: SISTEMI.STATUS.OFF });
    }
  }

  async function disconnetti() {
    if (!sistema) return;
    try { await sistema.disconnect(); } catch (e) {}
    sistema = null;
    els.connect.textContent = t("btn.connect");
    els.sys.disabled = false;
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
      nota(t("sem.cancelled"), "ann");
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
      nota(t("ctrl.notSent")); renderState(); return;
    }
    if (!viaDelSistema) race.command(cmd);
    if (sistema && caps.control) {
      var fatto = sistema.command(cmd);
      if (viaDelSistema && !fatto) nota(t("ctrl.notReady"));
      else if (!fatto && nonPronto) nota(t("ctrl.notSent"));
    }
    renderState();
    renderBoard();
  }

  els.start.addEventListener("click", function () {
    if (!sistema) { connetti().then(function () { if (sistema) comando("start"); }); return; }
    comando("start");
  });
  els.pause.addEventListener("click", function () {
    comando(race.state === "paused" ? "resume" : "pause");
  });
  els.stop.addEventListener("click", function () { comando("stop"); });
  els.reset.addEventListener("click", function () { comando("reset"); });
  els.connect.addEventListener("click", function () { connetti(); });
  els.clearLog.addEventListener("click", function () { logLines = []; els.log.textContent = ""; });

  els.mode.addEventListener("change", function () {
    race.mode = els.mode.value;
    cfg.mode = race.mode; save(LS.cfg, cfg);
    renderTraguardo();
    renderBoard(); renderState();
  });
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

  els.tts.addEventListener("change", function () {
    cfg.tts = els.tts.checked; save(LS.cfg, cfg);
    if (els.tts.checked) { pickVoice(); speak(t("tts.on"), true); }
    else { svuotaVoce(); if (ttsOk) speechSynthesis.cancel(); }
    renderAnnunci();
  });
  els.snd.addEventListener("change", function (e) {
    cfg.suoni = els.snd.checked; save(LS.cfg, cfg);
    if (els.snd.checked) sbloccaSuoni(e);
    renderAnnunci();
  });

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
  document.addEventListener("visibilitychange", function () {
    if (!document.hidden || race.state !== "countdown") return;
    if (!sistema || !caps.control || !caps.startSequence) return;
    logga(t("log.startHidden"));
    comando("stop");
  });

  els.lang.addEventListener("change", function () {
    I18N.setLang(els.lang.value);
    I18N.applyDom();
    renderAnnunci();
    pickVoice();
    fillSystems(); fillModes();
    renderOpzioni(); renderTraguardo(); renderStatoSistema();
    renderRoster(); renderBoard(); renderState();
    scriviSem();                           // etichetta e lettore di schermo; le luci restano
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
    if (e.state === "running" && e.partenza) {
      detti = Object.create(null); leaderPrec = null;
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
      /* Il via parla SUBITO, non dalla coda: è un tocco (con «Subito») o il
         verde del semaforo, che ha già il suo suono. */
      if (cfg.voce.gara) speak(via, true);
    }
    else if (e.state === "running" && e.prev === "paused") { if (cfg.voce.gara) speak(t("tts.resumed")); }
    /* «Pronti…» → «In gara» senza partenza: la ripresa del DS200, già detta. */
    else if (e.state === "paused") { if (cfg.voce.gara) speak(t("tts.paused")); }
    renderState();
  });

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

  race.on("end", function () {
    if (sistema && caps.control && !sistema.command("stop") && sistema.pronto && !sistema.pronto()) nota(t("ctrl.notSent"));
    /* Una partenza annullata ha già il suo suono e la sua frase: niente bandiera.
       Chi ha vinto lo dice il TIPO del traguardo del motore, come nella cella
       guida, così schermo e voce dicono la stessa cosa: «vince» nel GP, mai in
       pratica (`MODES.*.vincitore`: lì chi ha più giri è solo entrato prima, e
       la voce, fino alla 0.8.1, diceva «Vince …» anche lì). Nel GP il vincitore
       è quello dell'evento 'end': la voce non cambia. Per il motore sono
       pratica anche le gare a tempo e in F1 del DS200/DS300, che il motore non
       sa arbitrare: lì la voce dice «Gara finita» come la cella, che mostra il
       programma (da far confermare all'utente: sono gare vere). */
    if (fineDaAnnullo) fineDaAnnullo = false;
    else {
      var fine = race.traguardo();
      annuncia("bandiera", cfg.voce.gara ? (fine.tipo === "vince" ? t("tts.winner", { who: nomeDi(fine.guidatore) }) : t("tts.finished")) : "", true);
    }
    renderState(); renderBoard();
  });

  race.on("roster", function () { applicaNomiSalvati(); renderRoster(); });

  /* Ridisegno a raffica: con la simulazione accelerata arrivano decine di
     eventi al secondo, ridisegnare ogni volta e' sprecato. */
  var attesa = null;
  race.on("change", function () {
    if (attesa) return;
    attesa = setTimeout(function () { attesa = null; renderBoard(); }, 80);
  });

  /* ---- export -------------------------------------------------------------- */
  els.csv.addEventListener("click", function () {
    /* L'intestazione e «riserva» nella lingua scelta, come il resto della
       pagina: il file lo apre una persona, in un foglio di calcolo. */
    var righe = [t("csv.head")];
    race.standings().forEach(function (g, i) {
      righe.push([
        i + 1, (g.name || "").replace(/;/g, ","), g.slot, g.laps,
        g.lastLapMs == null ? "" : g.lastLapMs,
        g.bestLapMs == null ? "" : g.bestLapMs,
        g.reserve ? t("tbl.reserve") : (g.fuel == null ? "" : g.fuel)
      ].join(";"));
    });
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
   * Ma qui ricaricare non basta: con la cache-first la pagina e i suoi file
   * arriverebbero di nuovo dalla cache. Si chiede al service worker di cercare la
   * versione nuova: quella scarica la sua cache, si attiva, prende la pagina
   * (controllerchange) e allora si ricarica. Senza service worker (per esempio
   * sul ponte ESP32, dove version.json non c'è proprio) si ricarica e basta. */
  function reloadFresh() {
    var fatto = false;
    function vai() { if (!fatto) { fatto = true; location.reload(); } }
    if (!("serviceWorker" in navigator) || !navigator.serviceWorker.controller) { vai(); return; }
    navigator.serviceWorker.addEventListener("controllerchange", vai);
    navigator.serviceWorker.getRegistration()
      .then(function (r) { return r && r.update(); })
      .catch(vai);
    setTimeout(vai, 5000);
  }
  els.updBtn.addEventListener("click", reloadFresh);
  function controllaVersione() {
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
    if (!ttsOk) els.tts.parentElement.hidden = true;
    els.snd.checked = cfg.suoni !== false && suoniOk;
    if (!suoniOk) els.snd.parentElement.hidden = true;
    renderAnnunci();
    if (!ttsOk && !suoniOk) els.annunci.hidden = true;   // niente voce e niente audio: niente riquadro
    els.appver.textContent = APP_VERSION;
    controllaVersione();
    renderTraguardo();

    race.setGuidatori((cfg.slots || [1, 2]).map(function (s) { return { slot: s, name: nomi[s] || null }; }));

    renderOpzioni();
    anteprimaSistema();
    renderRoster();
    renderBoard();
    renderState();
    renderClock();
    misura();                    // la prima volta subito: i valori del CSS sono solo un ripiego
  }

  /* i18n.js costruisce il dizionario subito, ma il DOM potrebbe non esserci
     ancora: se disegniamo prima, a video restano le chiavi al posto del testo. */
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", avvio);
  else avvio();
})();

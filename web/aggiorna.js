/* aggiorna.js — la fascia «Nuova versione disponibile» e il suo pulsante,
 * uguali su tutte le pagine del sito.
 *
 * USO. La pagina ha nel markup la fascia vuota e spenta, e la accende lei
 * (togliendo `hidden`) quando version.json pubblica un'altra versione:
 *   <div id="upd" class="banner upd" hidden></div>
 *   <script src="../aggiorna.js"></script>
 * Questo file la riempie (testo, pulsante, riga di stato) e decide cosa fa il
 * pulsante. Due casi:
 *   - le pagine i cui file arrivano sempre dalla rete: si ricarica e basta;
 *   - le due app che funzionano senza rete (cronometro, contagiri DS200/DS300),
 *     dove pagina e file li dà il service worker dalla sua cache: ricaricare
 *     ridarebbe la copia vecchia. Lo dicono con
 *       AGGIORNA.pwa({ versione: APP_VERSION })
 *     e allora il pulsante fa scaricare la versione nuova al service worker, e
 *     ricarica solo quando è quella a servire la pagina.
 *
 * ⭐ PERCHÉ È FATTO COSÌ. Il pulsante di prima, nelle due app, chiedeva la
 * versione nuova e per cinque secondi non mostrava niente; poi ricaricava
 * comunque. Tre difetti in uno:
 *   - nessun riscontro al tocco: sembrava un pulsante rotto;
 *   - se la versione nuova non era ancora arrivata (rete lenta, un file che non
 *     arriva), la ricarica ridava la pagina vecchia, con la fascia di nuovo
 *     accesa: chi aveva premuto non vedeva cambiare niente;
 *   - se la versione nuova era GIÀ arrivata (il browser la cerca da sé quando
 *     riapre la pagina, ed è il caso di tutti i giorni) si aspettavano lo stesso
 *     cinque secondi, per niente.
 * Le regole di adesso:
 *   1. al tocco il pulsante si spegne (`aria-busy`, un segno che gira) e una
 *      riga di stato dice cosa sta succedendo;
 *   2. le fasi a video sono gli eventi VERI del service worker (lo cerca, lo
 *      scarica, lo attiva, prende la pagina), e il conto dei file è quello che
 *      il service worker dice di aver scaricato: niente percentuali inventate;
 *   3. non si ricarica MAI sapendo che la ricarica ridarebbe la pagina di
 *      adesso. Per saperlo si chiede la pagina come la chiederebbe la ricarica
 *      (`servita`) e si guarda che versione porta. Si ricarica in due casi:
 *      quando `servita` dice una versione diversa da questa (qualunque sia: la
 *      pagina che il sito dà è quella, e non è questa), e quando la versione
 *      nuova del service worker si è attivata, a meno che `servita` dica che,
 *      presa la pagina, darebbe ancora la versione di adesso. Se a quel punto
 *      `servita` non risponde in tempo, o la versione attivata non ha ancora
 *      preso la pagina, si ricarica lo stesso: la ricarica la serve lei, e
 *      nella sua cache la pagina è della sua versione (sw.js lo pretende
 *      prima di installarsi). Questo è un ragionamento, non una prova;
 *   4. se non ci si riesce (senza rete, un file che non arriva, troppo tempo
 *      senza un segno di vita) la riga lo dice e il pulsante torna premibile
 *      come «Riprova», col fuoco di nuovo lì se c'era al tocco: mai un pulsante
 *      spento per sempre, mai una ricarica a vuoto.
 *
 * I TESTI stanno qui, nelle cinque lingue del sito, e non nei dizionari delle
 * pagine: i motori di traduzione sono tre, e la fascia è una. La lingua è quella
 * di <html lang>, che tutti e tre i motori scrivono a ogni cambio: quando
 * cambia, la fascia si ridisegna da sé, nello stato in cui è (per questo i suoi
 * elementi non hanno `data-i18n`: un testo che cambia con lo stato, riscritto
 * dal motore con la chiave del markup, tornerebbe quello di partenza).
 * Lo controlla tools/check-i18n.js, come gli altri dizionari.
 */
window.AGGIORNA_TESTI = {
  testo: {
    it: "🔄 Nuova versione disponibile.",
    en: "🔄 A new version is available.",
    es: "🔄 Hay una nueva versión disponible.",
    fr: "🔄 Une nouvelle version est disponible.",
    de: "🔄 Eine neue Version ist verfügbar."
  },
  aggiorna: { it: "Aggiorna", en: "Update", es: "Actualizar", fr: "Mettre à jour", de: "Aktualisieren" },
  riprova: { it: "Riprova", en: "Try again", es: "Reintentar", fr: "Réessayer", de: "Erneut versuchen" },
  cerco: {
    it: "Cerco la versione nuova…",
    en: "Looking for the new version…",
    es: "Buscando la nueva versión…",
    fr: "Recherche de la nouvelle version…",
    de: "Suche die neue Version…"
  },
  scarico: {
    it: "Scarico la versione nuova…",
    en: "Downloading the new version…",
    es: "Descargando la nueva versión…",
    fr: "Téléchargement de la nouvelle version…",
    de: "Lade die neue Version herunter…"
  },
  conta: {
    it: "{n} file su {tot}",
    en: "{n} of {tot} files",
    es: "{n} de {tot} archivos",
    fr: "{n} fichiers sur {tot}",
    de: "{n} von {tot} Dateien"
  },
  ancora: {
    it: "Sto ancora scaricando: con una rete lenta ci vuole un po'.",
    en: "Still downloading: on a slow connection this takes a while.",
    es: "Sigo descargando: con una red lenta tarda un poco.",
    fr: "Ça télécharge encore : avec un réseau lent, il faut un moment.",
    de: "Es lädt noch: Bei einer langsamen Verbindung dauert das etwas."
  },
  attivo: {
    it: "Versione nuova scaricata: la attivo…",
    en: "New version downloaded: activating it…",
    es: "Nueva versión descargada: activándola…",
    fr: "Nouvelle version téléchargée : activation…",
    de: "Neue Version heruntergeladen: Sie wird aktiviert…"
  },
  ricarico: {
    it: "Ricarico la pagina…",
    en: "Reloading the page…",
    es: "Recargando la página…",
    fr: "Rechargement de la page…",
    de: "Die Seite wird neu geladen…"
  },
  errRete: {
    it: "⚠️ Non riesco a raggiungere il sito: controlla la rete e riprova.",
    en: "⚠️ Cannot reach the site: check your connection and try again.",
    es: "⚠️ No se puede acceder al sitio: comprueba la red y vuelve a intentarlo.",
    fr: "⚠️ Impossible de joindre le site : vérifie le réseau et réessaie.",
    de: "⚠️ Die Website ist nicht erreichbar: Prüfe die Verbindung und versuche es erneut."
  },
  errScarico: {
    it: "⚠️ Lo scaricamento della versione nuova non è riuscito. La pagina resta quella di adesso: riprova.",
    en: "⚠️ The new version could not be downloaded. The page stays as it is: try again.",
    es: "⚠️ No se ha podido descargar la nueva versión. La página se queda como está: vuelve a intentarlo.",
    fr: "⚠️ Le téléchargement de la nouvelle version a échoué. La page reste telle quelle : réessaie.",
    de: "⚠️ Die neue Version konnte nicht heruntergeladen werden. Die Seite bleibt, wie sie ist: Versuche es erneut."
  },
  errNonPronta: {
    it: "⚠️ La versione nuova è annunciata, ma il sito non la dà ancora: riprova fra qualche minuto.",
    en: "⚠️ The new version is announced, but the site is not serving it yet: try again in a few minutes.",
    es: "⚠️ La nueva versión está anunciada, pero el sitio aún no la ofrece: vuelve a intentarlo en unos minutos.",
    fr: "⚠️ La nouvelle version est annoncée, mais le site ne la fournit pas encore : réessaie dans quelques minutes.",
    de: "⚠️ Die neue Version ist angekündigt, aber die Website liefert sie noch nicht aus: Versuche es in ein paar Minuten erneut."
  },
  errLimite: {
    it: "⚠️ Lo scaricamento è fermo da troppo tempo. La pagina resta quella di adesso: riprova, se puoi con una rete migliore.",
    en: "⚠️ The download has been stuck for too long. The page stays as it is: try again, on a better connection if you can.",
    es: "⚠️ La descarga lleva demasiado tiempo parada. La página se queda como está: vuelve a intentarlo, si puedes con una red mejor.",
    fr: "⚠️ Le téléchargement est bloqué depuis trop longtemps. La page reste telle quelle : réessaie, si possible avec un meilleur réseau.",
    de: "⚠️ Der Download steht schon zu lange still. Die Seite bleibt, wie sie ist: Versuche es erneut, wenn möglich mit einer besseren Verbindung."
  },
  errRicarica: {
    it: "⚠️ La pagina non si è ancora ricaricata: controlla la rete e riprova.",
    en: "⚠️ The page has not reloaded yet: check your connection and try again.",
    es: "⚠️ La página aún no se ha recargado: comprueba la red y vuelve a intentarlo.",
    fr: "⚠️ La page ne s'est pas encore rechargée : vérifie le réseau et réessaie.",
    de: "⚠️ Die Seite wurde noch nicht neu geladen: Prüfe die Verbindung und versuche es erneut."
  }
};

(function (global) {
  "use strict";
  var doc = global.document;
  var TESTI = global.AGGIORNA_TESTI;
  var LINGUE = ["it", "en", "es", "fr", "de"];

  /* I tempi, in millisecondi. Sono un oggetto esposto (AGGIORNA.tempi) perché i
     test li accorciano; in uso normale restano questi.
       ancora   dopo quanto la riga aggiunge «sto ancora scaricando»
       limite   quanto SILENZIO si sopporta (nessun file arrivato, nessun cambio
                di stato) prima di arrendersi: ogni segno di vita lo fa ripartire,
                quindi uno scaricamento lento ma vivo non scade mai
       presa    quanto si aspetta che la versione attivata prenda la pagina
       servita  quanto si aspetta la risposta alla domanda «che pagina daresti?»
       nuovo    quanto si aspetta ancora, dopo la ricerca, che il browser annunci
                lo scaricamento della versione nuova (vedi `nuovo`)
       ricarica quanto si aspetta una ricarica prima di dire che non è partita */
  var tempi = { ancora: 8000, limite: 90000, presa: 4000, servita: 4000, ricarica: 15000, nuovo: 1000 };

  var el = null;              // gli elementi della fascia, costruiti da prepara()
  var modo = null;            // null = ricarica semplice; { versione } = app con la cache del service worker
  var corsa = 0;              // un numero per tocco: quello che resta di un tocco di prima non conta più
  var st = { occupato: false, fase: null, errore: null, riprova: false, n: null, tot: null, lento: false };
  var tAncora = 0, tLimite = 0, tGuardia = 0;
  var chiusure = [];          // come smettere di seguire il service worker in arrivo
  var fuoco = false;          // al tocco il fuoco era sul pulsante (premuto dalla tastiera, o cliccato)

  function lingua() {
    var l = String(doc.documentElement.lang || "").slice(0, 2).toLowerCase();
    return LINGUE.indexOf(l) >= 0 ? l : "en";
  }
  function t(chiave, p) {
    var voce = TESTI[chiave];
    var s = voce ? (voce[lingua()] || voce.en) : chiave;
    if (p) s = s.replace(/\{(\w+)\}/g, function (m, k) { return p[k] != null ? p[k] : m; });
    return s;
  }

  /* Tutta la fascia si disegna da `st`, ogni volta: al cambio di lingua basta
     richiamarla, e ogni testo esce nella lingua nuova e nello stato in cui è. */
  function disegna() {
    if (!el) return;
    var scarica = !st.errore && st.fase === "scarico";
    var riga = st.errore ? t(st.errore) : st.fase ? t(st.fase) : "";
    if (scarica && st.lento) riga += " " + t("ancora");
    var conta = scarica && st.tot ? t("conta", { n: st.n, tot: st.tot }) : "";
    el.testo.textContent = t("testo");
    el.btn.textContent = t(st.riprova ? "riprova" : "aggiorna");
    el.btn.disabled = st.occupato;
    if (st.occupato) el.btn.setAttribute("aria-busy", "true"); else el.btn.removeAttribute("aria-busy");
    /* La riga di stato è una zona viva: si riscrive solo se cambia, o il lettore
       di schermo la rileggerebbe a ogni file. Il conto dei file sta accanto, in
       un elemento che non annuncia niente. */
    if (el.st.textContent !== riga) el.st.textContent = riga;
    if (el.conta.textContent !== conta) el.conta.textContent = conta;
    el.barra.hidden = !conta;
    if (conta) { el.barra.max = st.tot; el.barra.value = st.n; }
    if (st.errore) el.fascia.setAttribute("data-stato", "errore");
    else if (st.occupato) el.fascia.setAttribute("data-stato", "occupato");
    else el.fascia.removeAttribute("data-stato");
  }

  function ferma() {
    clearTimeout(tAncora); clearTimeout(tLimite); clearTimeout(tGuardia);
    chiusure.splice(0).forEach(function (chiudi) { chiudi(); });
  }
  function riposo() {
    ferma(); corsa++;
    st = { occupato: false, fase: null, errore: null, riprova: false, n: null, tot: null, lento: false };
    disegna();
  }
  function fase(k) { st.fase = k; disegna(); }
  function errore(k) {
    ferma(); corsa++;
    st.occupato = false; st.errore = k; st.riprova = true; st.fase = null;
    disegna();
    /* Spento, il pulsante ha perso il fuoco. Ora che è di nuovo premibile lo si
       ridà a chi l'aveva lì, se nel frattempo non l'ha portato altrove: chi usa
       la tastiera ritrova «Riprova» sotto le dita. Senza far scorrere la pagina. */
    if (fuoco && el && (!doc.activeElement || doc.activeElement === doc.body)) {
      try { el.btn.focus({ preventScroll: true }); } catch (e) { /* un browser senza focus(opzioni) */ }
    }
    fuoco = false;
  }
  /* Un segno di vita: il limite riparte da capo. */
  function vita() {
    clearTimeout(tLimite);
    tLimite = setTimeout(function () { errore("errLimite"); }, tempi.limite);
  }

  /* La ricarica. Se fra un po' la pagina è ancora questa, non è partita (senza
     rete, un server che non risponde): lo si dice, e il pulsante torna
     premibile. Se poi la pagina arriva lo stesso, sostituisce questa e basta. */
  function ricarica() {
    ferma();
    fase("ricarico");
    tGuardia = setTimeout(function () { errore("errRicarica"); }, tempi.ricarica);
    try {
      /* Con la cache del service worker la pagina nuova è già lì: si ricarica
         lo stesso indirizzo, query compresa. Altrove i file arrivano dalla
         rete, e la query nuova scavalca la cache del browser. */
      if (modo) global.location.reload();
      else global.location.href = global.location.pathname + "?v=" + Date.now();
    } catch (e) { errore("errRicarica"); }
  }

  /* ⭐ «Che pagina daresti adesso a una ricarica?» Si chiede la pagina come la
     chiederebbe la ricarica, cioè a chi la serve in questo momento, e si legge
     che versione porta (tutti i file della pagina la portano nella query, e
     check-versions.js lo pretende). È la prova diretta di quello che conta, e
     non dipende da come ci si è arrivati: vale anche se la versione nuova ha
     preso la pagina prima che qualcuno stesse a guardare.
     Risponde la versione, o null se non si riesce a saperlo. */
  function servita() {
    var chiesta = fetch(global.location.pathname, { cache: "no-store" })
      .then(function (r) { return r.ok ? r.text() : ""; })
      .then(function (html) {
        var m = /app\.js\?v=([^"'&\s]+)/.exec(html);
        return m ? m[1] : null;
      })
      .catch(function () { return null; });
    var scaduta = new Promise(function (ok) { setTimeout(function () { ok(null); }, tempi.servita); });
    return Promise.race([chiesta, scaduta]);
  }

  /* Un service worker più nuovo di quello che controlla la pagina, a qualunque
     punto sia: in scaricamento, scaricato, attivato ma non ancora al comando. */
  function inArrivo(reg) {
    var sw = navigator.serviceWorker;
    return reg.installing || reg.waiting || (reg.active && reg.active !== sw.controller ? reg.active : null);
  }

  /* Dopo `update()`: il service worker nuovo, se c'è. Per la specifica, quando
     `update()` si risolve lo scaricamento della versione nuova è già cominciato
     (`reg.installing`), e in Chromium è così. Gli altri browser non sono stati
     provati: per prudenza, prima di concludere che non c'è niente di nuovo si
     aspetta ancora un momento l'evento `updatefound`. Senza, un browser che lo
     annunciasse un attimo dopo darebbe «il sito non la dà ancora» al primo
     tocco, con lo scaricamento in corso. Costa un secondo in più solo quando
     davvero non c'è niente. */
  function nuovo(reg) {
    var w = inArrivo(reg);
    if (w) return Promise.resolve(w);
    return new Promise(function (ok) {
      var t = 0, fatto = false;
      function fine() {
        if (fatto) return;
        fatto = true; clearTimeout(t);
        reg.removeEventListener("updatefound", fine);
        ok(inArrivo(reg));
      }
      reg.addEventListener("updatefound", fine);
      t = setTimeout(fine, tempi.nuovo);
    });
  }

  function conServiceWorker() {
    var sw = navigator.serviceWorker;
    var giro = corsa;
    function vivo() { return giro === corsa && st.occupato; }
    fase("cerco");
    vita();
    sw.getRegistration().then(function (reg) {
      if (!vivo()) return null;
      if (!reg) { ricarica(); return null; }
      return servita().then(function (v) {
        if (!vivo()) return null;
        /* La versione nuova serve già la pagina: il browser l'ha scaricata da
           sé mentre la pagina era aperta. Non c'è niente da aspettare. */
        if (v && v !== modo.versione) { ricarica(); return null; }
        var w = inArrivo(reg);
        if (w) { segui(w, giro); return null; }
        /* `update()` si risolve quando il browser ha confrontato il file del
           service worker con quello che ha: se è cambiato, lo scaricamento
           della versione nuova è appena cominciato; se la rete non c'è,
           fallisce. */
        return reg.update().then(function () {
          if (!vivo()) return null;
          return nuovo(reg);
        }).then(function (w2) {
          if (!vivo()) return null;
          if (w2) { segui(w2, giro); return null; }
          return servita().then(function (v2) {
            if (!vivo()) return;
            if (v2 && v2 !== modo.versione) ricarica();
            else errore("errNonPronta");        // annunciata, ma il sito dà ancora quella di prima
          });
        });
      });
    }).catch(function () { if (vivo()) errore("errRete"); });
  }

  /* Segue il service worker nuovo fino a quando prende la pagina. */
  function segui(w, giro) {
    var sw = navigator.serviceWorker;
    var chiuso = false, tPresa = 0;
    function vivo() { return !chiuso && giro === corsa && st.occupato; }
    function chiudi() {
      chiuso = true;
      clearTimeout(tPresa);
      w.removeEventListener("statechange", stato);
      sw.removeEventListener("message", messaggio);
      sw.removeEventListener("controllerchange", controllo);
    }
    function fine() {
      if (!vivo()) return;
      chiudi();
      var mia = sw.controller === w;
      servita().then(function (v) {
        if (giro !== corsa || !st.occupato) return;
        /* Ha preso la pagina, ma darebbe ancora la versione di adesso: la
           ricarica non cambierebbe niente. */
        if (mia && v && v === modo.versione) errore("errNonPronta");
        else ricarica();
      });
    }
    function stato() {
      if (!vivo()) return;
      vita();
      if (w.state === "installing") { if (st.fase !== "scarico") fase("scarico"); }
      else if (w.state === "installed" || w.state === "activating") fase("attivo");
      else if (w.state === "activated") {
        fase("attivo");
        if (sw.controller === w) fine();
        else { clearTimeout(tPresa); tPresa = setTimeout(fine, tempi.presa); }
      }
      else if (w.state === "redundant") { chiudi(); errore("errScarico"); }
    }
    /* Il conto dei file: lo manda il service worker che si sta installando,
       un messaggio per ogni file messo in cache. I messaggi possono arrivare
       fuori ordine: il conto non torna indietro.
       Si scartano quelli di un'altra app dello stesso sito, e quelli di
       un'installazione già fallita (`redundant`): basta un file che non arriva
       e l'installazione è persa, ma i suoi altri file continuano ad arrivare, e
       a contarsi, anche dopo. Premuto «Riprova» in quel momento, quei messaggi
       in ritardo gonfiavano il conto dello scaricamento nuovo («19 file su 26»
       quando ne erano arrivati tre). */
    function messaggio(e) {
      var d = e.data;
      if (!vivo() || !d || d.aggiorna !== "scarico" || !(d.totale > 0)) return;
      if (e.source && e.source !== w && (e.source.scriptURL !== w.scriptURL || e.source.state === "redundant")) return;
      vita();
      if (st.tot === d.totale && st.n >= d.fatti) return;
      st.tot = d.totale; st.n = d.fatti;
      disegna();
    }
    function controllo() { if (vivo() && sw.controller === w) fine(); }
    chiusure.push(chiudi);
    w.addEventListener("statechange", stato);
    sw.addEventListener("message", messaggio);
    sw.addEventListener("controllerchange", controllo);
    stato();
  }

  function tocco() {
    if (st.occupato) return;                 // due tocchi di fila: conta il primo
    ferma(); corsa++;
    fuoco = !!(el && doc.activeElement === el.btn);
    st.occupato = true; st.errore = null; st.fase = null; st.n = null; st.tot = null; st.lento = false;
    tAncora = setTimeout(function () { st.lento = true; disegna(); }, tempi.ancora);
    var sw = "serviceWorker" in navigator ? navigator.serviceWorker : null;
    /* Senza service worker, o senza che controlli la pagina (un dispositivo
       locale che la serve in http, la prima visita), non c'è una cache da
       rinnovare: si ricarica subito. */
    if (modo && sw && sw.controller) conServiceWorker();
    else ricarica();
  }

  function prepara() {
    var f = doc.getElementById("upd");
    if (!f || el) return;
    function crea(tag, classe) { var e = doc.createElement(tag); if (classe) e.className = classe; return e; }
    var testo = crea("span", "updtesto");
    var btn = crea("button");
    btn.type = "button"; btn.id = "updBtn";
    var riga = crea("div", "updriga");
    var stato = crea("span", "updstato");
    /* La zona viva c'è da subito, vuota: una che entra nella pagina insieme al
       suo primo testo spesso i lettori di schermo non la annunciano. */
    stato.setAttribute("role", "status");
    var conta = crea("span", "updconta");
    var barra = crea("progress");
    barra.hidden = true;
    barra.setAttribute("aria-hidden", "true");   // lo stesso conto è scritto accanto, a parole
    riga.appendChild(stato); riga.appendChild(conta); riga.appendChild(barra);
    f.textContent = "";
    f.appendChild(testo); f.appendChild(doc.createTextNode(" ")); f.appendChild(btn); f.appendChild(riga);
    el = { fascia: f, testo: testo, btn: btn, st: stato, conta: conta, barra: barra };
    btn.addEventListener("click", tocco);
    /* La lingua la scrive il motore di traduzione della pagina in <html lang>. */
    if (global.MutationObserver) {
      new MutationObserver(disegna).observe(doc.documentElement, { attributes: true, attributeFilter: ["lang"] });
    }
    /* Tornando indietro a una pagina tenuta in memoria dal browser, il pulsante
       sarebbe ancora spento com'era al momento della ricarica. */
    global.addEventListener("pageshow", function (e) { if (e.persisted) riposo(); });
    disegna();
  }

  global.AGGIORNA = {
    tempi: tempi,
    /* Le app con la cache del service worker: `versione` è quella della pagina
       che sta girando. */
    pwa: function (opz) { modo = { versione: String((opz && opz.versione) || "") }; }
  };

  if (doc.getElementById("upd")) prepara();
  else doc.addEventListener("DOMContentLoaded", prepara);
})(window);

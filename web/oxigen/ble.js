/* oxigen/ble.js — quello che i configuratori Bluetooth di auto e controller
 * (car-config/ e remote-config/) fanno allo stesso modo, scritto una volta.
 * Ne usano un pezzo anche lane-config/ (lo scambio: la lettura di tutti i
 * registri) e o2-bootloader/ (che non è Bluetooth: solo `riscontro`, il disegno
 * dei riscontri accanto ai pulsanti, e i testi).
 *
 * Il protocollo vero e proprio (byte del dispositivo, registri, lunghezze, cosa
 * è vietato) resta nella pagina, perché cambia da un dispositivo all'altro: qui
 * si passano le sue `readReg`, `writeReg` e `vietaScrittura`. In comune ci sono
 * queste cose, che prima mancavano o stavano scritte due volte:
 *
 *   - UNA DOMANDA, UNA RISPOSTA (`canale`). Le risposte del dispositivo non dicono
 *     a quale richiesta appartengono. Chi aspetta si registra prima che il frame
 *     parta; una risposta della forma sbagliata si scarta; e dopo un silenzio si
 *     lascia passare un momento prima della domanda dopo, così una risposta in
 *     ritardo non viene presa per quella della domanda successiva.
 *   - UNA SEQUENZA ALLA VOLTA (`coda`). Due letture o scritture sovrapposte si
 *     ruberebbero la risposta. Mentre una sequenza gira (la lettura automatica
 *     dopo la connessione, una scrittura con la sua rilettura) i pulsanti sono
 *     spenti, e una chiamata arrivata lo stesso non parte. Ogni sequenza sa a
 *     quale connessione appartiene (`connesso`): se il dispositivo si scollega e
 *     ci si ricollega, quella vecchia si ferma invece di continuare sul nuovo.
 *   - IL RISCONTRO DI OGNI SCRITTURA (`scrivi`). «DO», «AB» o silenzio, poi la
 *     rilettura del registro e il confronto col valore scritto. Si vede accanto
 *     al pulsante, in una zona `role="status"` che i lettori di schermo
 *     annunciano, e si scrive nel registro. «DO» da solo dice che il frame è
 *     stato accettato, non che il valore sia quello: la rilettura sì, perché
 *     auto, controller e modulo rileggono subito il valore salvato (lo
 *     applicano dal riavvio, e la pagina lo dice con la `nota`).
 *   - LA LETTURA DI TUTTI I REGISTRI (`leggiTutto`), a mano o da sola dopo la
 *     connessione, con l'avanzamento a video. Un registro che non risponde non
 *     la ferma: si va avanti e alla fine si dice quali.
 *
 * I testi sono qui sotto, nelle cinque lingue del sito. Questo file li aggiunge
 * da sé a `window.I18N_STRINGS`: va caricato DOPO il dizionario della pagina e
 * PRIMA di ../i18n.js, che li legge al suo avvio (come chron02 con
 * oxigen/testi.js). Li controlla tools/check-i18n.js, come gli altri dizionari.
 */
window.OXIGEN_BLE_TESTI = {
  bleActOn:{it:"attivato il {d}",en:"activated on {d}",es:"activado el {d}",fr:"activé le {d}",de:"aktiviert am {d}"},
  bleActNo:{
    it:"non attivato: si attiva con l'app ufficiale Slot.it",
    en:"not activated: it is activated with the official Slot.it app",
    es:"no activado: se activa con la app oficial de Slot.it",
    fr:"non activé : il s'active avec l'app officielle Slot.it",
    de:"nicht aktiviert: Aktiviert wird mit der offiziellen Slot.it-App"
  },
  bleRdBusy:{it:"lettura in corso…",en:"reading…",es:"leyendo…",fr:"lecture en cours…",de:"wird gelesen…"},
  bleRdDone:{it:"✓ letti {n} registri",en:"✓ {n} registers read",es:"✓ leídos {n} registros",fr:"✓ {n} registres lus",de:"✓ {n} Register gelesen"},
  bleRdPart:{
    it:"letti {n} registri su {m}; senza risposta: {regs}",
    en:"{n} of {m} registers read; no answer from: {regs}",
    es:"leídos {n} de {m} registros; sin respuesta: {regs}",
    fr:"{n} registres lus sur {m} ; sans réponse : {regs}",
    de:"{n} von {m} Registern gelesen; keine Antwort: {regs}"
  },
  bleRdNone:{
    it:"✗ nessun registro ha risposto: il dispositivo è ancora in Bluetooth, ed è quello giusto?",
    en:"✗ no register answered: is the device still in Bluetooth mode, and is it the right one?",
    es:"✗ ningún registro ha respondido: ¿el dispositivo sigue en Bluetooth, y es el correcto?",
    fr:"✗ aucun registre n'a répondu : l'appareil est-il toujours en Bluetooth, et est-ce le bon ?",
    de:"✗ Kein Register hat geantwortet: Ist das Gerät noch im Bluetooth-Modus, und ist es das richtige?"
  },
  bleRdStop:{
    it:"lettura interrotta: il dispositivo si è scollegato dopo {n} registri",
    en:"reading stopped: the device disconnected after {n} registers",
    es:"lectura interrumpida: el dispositivo se ha desconectado tras {n} registros",
    fr:"lecture interrompue : l'appareil s'est déconnecté après {n} registres",
    de:"Lesen abgebrochen: Das Gerät hat sich nach {n} Registern getrennt"
  },
  bleSending:{it:"invio…",en:"sending…",es:"enviando…",fr:"envoi…",de:"wird gesendet…"},
  bleOk:{it:"✓ scritto",en:"✓ written",es:"✓ escrito",fr:"✓ écrit",de:"✓ geschrieben"},
  bleOkRead:{
    it:"✓ scritto e riletto uguale",
    en:"✓ written and read back the same",
    es:"✓ escrito y releído igual",
    fr:"✓ écrit et relu à l'identique",
    de:"✓ geschrieben und gleich zurückgelesen"
  },
  bleOkShow:{
    it:"✓ scritto; ora {reg} vale {got}",
    en:"✓ written; {reg} now reads {got}",
    es:"✓ escrito; ahora {reg} vale {got}",
    fr:"✓ écrit ; {reg} vaut maintenant {got}",
    de:"✓ geschrieben; {reg} liest jetzt {got}"
  },
  bleRbSilent:{
    it:"✓ scritto (DO), ma la rilettura non ha risposto",
    en:"✓ written (DO), but the read-back did not answer",
    es:"✓ escrito (DO), pero la relectura no ha respondido",
    fr:"✓ écrit (DO), mais la relecture n'a pas répondu",
    de:"✓ geschrieben (DO), aber das Zurücklesen kam ohne Antwort"
  },
  bleDiff:{
    it:"⚠️ scritto (DO), ma riletto {got} invece di {exp}",
    en:"⚠️ written (DO), but read back {got} instead of {exp}",
    es:"⚠️ escrito (DO), pero releído {got} en lugar de {exp}",
    fr:"⚠️ écrit (DO), mais relu {got} au lieu de {exp}",
    de:"⚠️ geschrieben (DO), aber {got} statt {exp} zurückgelesen"
  },
  bleRbGone:{
    it:"✓ scritto (DO); il dispositivo si è scollegato prima della rilettura",
    en:"✓ written (DO); the device disconnected before the read-back",
    es:"✓ escrito (DO); el dispositivo se ha desconectado antes de la relectura",
    fr:"✓ écrit (DO) ; l'appareil s'est déconnecté avant la relecture",
    de:"✓ geschrieben (DO); das Gerät hat sich vor dem Zurücklesen getrennt"
  },
  /* «AB» non vuol dire per forza «non salvato»: un dispositivo può rispondere AB
     dopo aver già preso il valore (se il salvataggio non si conferma), e allora la
     scrittura riuscita di un altro registro lo salva insieme al resto. Per questo,
     dopo un AB, si rilegge e si dice cosa tiene adesso. */
  bleAb:{it:"✗ rifiutato (AB): non confermato",en:"✗ rejected (AB): not confirmed",es:"✗ rechazado (AB): no confirmado",fr:"✗ refusé (AB) : non confirmé",de:"✗ abgelehnt (AB): nicht bestätigt"},
  bleAbOld:{
    it:"✗ rifiutato (AB): {reg} vale ancora {got}",
    en:"✗ rejected (AB): {reg} still reads {got}",
    es:"✗ rechazado (AB): {reg} sigue valiendo {got}",
    fr:"✗ refusé (AB) : {reg} vaut toujours {got}",
    de:"✗ abgelehnt (AB): {reg} liest weiterhin {got}"
  },
  bleAbKept:{
    it:"✗ rifiutato (AB), ma ora {reg} vale {got}, cioè il valore scritto: forse non è salvato, riprova prima di spegnere",
    en:"✗ rejected (AB), but {reg} now reads {got}, the value you wrote: it may not be saved, try again before switching off",
    es:"✗ rechazado (AB), pero ahora {reg} vale {got}, el valor escrito: puede que no esté guardado, reinténtalo antes de apagar",
    fr:"✗ refusé (AB), mais {reg} vaut maintenant {got}, la valeur écrite : elle n'est peut-être pas enregistrée, réessaie avant d'éteindre",
    de:"✗ abgelehnt (AB), aber {reg} liest jetzt {got}, den geschriebenen Wert: Er ist vielleicht nicht gespeichert; vor dem Ausschalten erneut versuchen"
  },
  bleAbShow:{
    it:"✗ rifiutato (AB); ora {reg} vale {got}",
    en:"✗ rejected (AB); {reg} now reads {got}",
    es:"✗ rechazado (AB); ahora {reg} vale {got}",
    fr:"✗ refusé (AB) ; {reg} vaut maintenant {got}",
    de:"✗ abgelehnt (AB); {reg} liest jetzt {got}"
  },
  bleNoSend:{
    it:"✗ non inviato: il dispositivo non è collegato",
    en:"✗ not sent: the device is not connected",
    es:"✗ no enviado: el dispositivo no está conectado",
    fr:"✗ non envoyé : l'appareil n'est pas connecté",
    de:"✗ nicht gesendet: Das Gerät ist nicht verbunden"
  },
  bleUnexp:{
    it:"[risposta inattesa per {reg} ({hex}): scartata; aspetto {ms} ms prima della domanda dopo]",
    en:"[unexpected answer for {reg} ({hex}): discarded; waiting {ms} ms before the next request]",
    es:"[respuesta inesperada para {reg} ({hex}): descartada; espero {ms} ms antes de la siguiente petición]",
    fr:"[réponse inattendue pour {reg} ({hex}) : écartée ; j'attends {ms} ms avant la requête suivante]",
    de:"[unerwartete Antwort für {reg} ({hex}): verworfen; warte {ms} ms vor der nächsten Anfrage]"
  },
  bleStray:{
    it:"(non la aspettava nessuno: scartata)",
    en:"(nobody was waiting for it: discarded)",
    es:"(nadie la esperaba: descartada)",
    fr:"(personne ne l'attendait : écartée)",
    de:"(niemand hat darauf gewartet: verworfen)"
  },
  bleRdNoVer:{
    it:"✗ la versione non ha risposto: lettura fermata. Il dispositivo è ancora in Bluetooth, ed è quello giusto? Poi premi di nuovo il pulsante",
    en:"✗ the version did not answer: reading stopped. Is the device still in Bluetooth mode, and is it the right one? Then press the button again",
    es:"✗ la versión no ha respondido: lectura detenida. ¿El dispositivo sigue en Bluetooth, y es el correcto? Luego vuelve a pulsar el botón",
    fr:"✗ la version n'a pas répondu : lecture arrêtée. L'appareil est-il toujours en Bluetooth, et est-ce le bon ? Puis appuie de nouveau sur le bouton",
    de:"✗ Die Version hat nicht geantwortet: Lesen angehalten. Ist das Gerät noch im Bluetooth-Modus, und ist es das richtige? Dann die Taste erneut drücken"
  },
  bleSilent:{
    it:"✗ nessuna risposta in {s} s: non si sa se è stato salvato, rileggi prima di riprovare",
    en:"✗ no answer within {s} s: it is unknown whether it was saved, read it back before retrying",
    es:"✗ sin respuesta en {s} s: no se sabe si se ha guardado, reléelo antes de reintentar",
    fr:"✗ pas de réponse en {s} s : on ne sait pas si c'est enregistré, relis avant de réessayer",
    de:"✗ keine Antwort innerhalb von {s} s: unklar, ob es gespeichert wurde; vor einem neuen Versuch zurücklesen"
  },
  bleOther:{it:"? risposta inattesa: {hex}",en:"? unexpected answer: {hex}",es:"? respuesta inesperada: {hex}",fr:"? réponse inattendue : {hex}",de:"? unerwartete Antwort: {hex}"},
  bleDone:{it:"✓ eseguito",en:"✓ done",es:"✓ ejecutado",fr:"✓ exécuté",de:"✓ ausgeführt"},
  bleBlk:{it:"non inviato: {why}",en:"not sent: {why}",es:"no enviado: {why}",fr:"non envoyé : {why}",de:"nicht gesendet: {why}"},
  /* Un campo che non va, detto accanto al suo pulsante: non parte niente. */
  errId:{it:"✗ ID non valido: da 1 a 20",en:"✗ invalid ID: 1 to 20",es:"✗ ID no válido: de 1 a 20",fr:"✗ ID non valide : de 1 à 20",de:"✗ ungültige ID: 1 bis 20"},
  errMac:{
    it:"✗ servono 2 byte, cioè 4 cifre esadecimali (es. 1A2B)",
    en:"✗ 2 bytes are needed, i.e. 4 hex digits (e.g. 1A2B)",
    es:"✗ hacen falta 2 bytes, es decir 4 cifras hexadecimales (p. ej. 1A2B)",
    fr:"✗ il faut 2 octets, soit 4 chiffres hexadécimaux (ex. 1A2B)",
    de:"✗ Es braucht 2 Bytes, also 4 Hexadezimalziffern (z. B. 1A2B)"
  },
  bleSkip:{
    it:"non inviato: fermo dopo l'errore precedente",
    en:"not sent: stopped after the previous error",
    es:"no enviado: detenido tras el error anterior",
    fr:"non envoyé : arrêté après l'erreur précédente",
    de:"nicht gesendet: nach dem vorherigen Fehler angehalten"
  }
};
(function () {
  const S = window.I18N_STRINGS = window.I18N_STRINGS || {};
  for (const k in window.OXIGEN_BLE_TESTI) if (!(k in S)) S[k] = window.OXIGEN_BLE_TESTI[k];
})();

window.OxBle = (function () {
  'use strict';
  const t = (k, p) => (window.I18N ? window.I18N.t(k, p) : k);
  /* «DO» e «AB» sono due byte e basta: con qualcosa in più non sono loro. */
  const isDO = (v) => !!v && v.length === 2 && v[0] === 0x44 && v[1] === 0x4f;
  const isAB = (v) => !!v && v.length === 2 && v[0] === 0x41 && v[1] === 0x42;
  const uguali = (a, b) => !!a && !!b && a.length === b.length && [...a].every((x, i) => x === b[i]);
  const hex = (b) => [...b].map((x) => x.toString(16).padStart(2, '0')).join(' ');
  const h2 = (n) => '0x' + n.toString(16).padStart(2, '0');
  const p2 = (n) => String(n).padStart(2, '0');
  const pausa = (ms) => new Promise((r) => setTimeout(r, ms));

  /* ---- attivazione e MAC del chip ----
     La data è giorno, mese, anno-2000, ora, minuti; ff in giorno, mese o anno
     vuol dire «non attivato». Da qui la si LEGGE soltanto: la scrive l'app
     ufficiale. */
  const attivato = (v) => !!v && v.length >= 5 && v[0] !== 0xff && v[1] !== 0xff && v[2] !== 0xff;
  function attivazione(v) {
    if (!v || v.length < 5) return '—';
    if (!attivato(v)) return t('bleActNo');
    return t('bleActOn', { d: p2(v[0]) + '/' + p2(v[1]) + '/' + (2000 + v[2]) + ' ' + p2(v[3]) + ':' + p2(v[4]) });
  }
  /* Il MAC del chip arriva dal byte meno significativo; a schermo si mostra dal
     più significativo, come lo mostrano le app ufficiali. */
  const macSchermo = (v) => (v && v.length >= 6
    ? [...v.slice(0, 6)].reverse().map((x) => x.toString(16).padStart(2, '0')).join(':').toUpperCase() : '—');

  /* ---- una domanda, una risposta ----
   * `invia(byte)` è la scrittura della pagina sulla caratteristica: torna falso se
   * il frame non è partito. `chiedi(frame, ms, valida, reg)` torna la risposta,
   * null se tace (o se la risposta non passa `valida`) e false se il frame non è
   * partito. Tre difese, perché le risposte non dicono a quale domanda
   * appartengono:
   *   - chi aspetta si registra PRIMA che il frame parta;
   *   - una risposta che non passa `valida` (di solito la lunghezza) si scarta;
   *   - dopo un silenzio o una risposta scartata la domanda dopo aspetta QUIETE
   *     ms: quello che arriva nel frattempo non lo aspetta nessuno, e si scarta
   *     (`notifica` torna falso, la pagina lo annota nel registro). Senza, una
   *     risposta arrivata dopo il tempo limite finiva alla domanda successiva, e
   *     il suo valore nel campo sbagliato.
   * Una notifica vuota non è una risposta. */
  const QUIETE = 500;
  function canale(o) {
    let waiter = null, quieteFino = 0;
    const quiete = () => { quieteFino = Date.now() + QUIETE; };
    const quieto = async () => { const d = quieteFino - Date.now(); if (d > 0) await pausa(d); };
    return {
      notifica(v) { if (!v || !v.length || !waiter) return false; waiter(v); return true; },
      /* Aspetta che finisca la quiete: chi manda una sequenza lo chiama prima di
         controllare se la connessione è ancora la sua (vedi leggiTutto). */
      quieto,
      async chiedi(frame, ms, valida, reg) {
        await quieto();
        let chiudi;
        const risposta = new Promise((r) => {
          let tm = null;
          const w = (v) => { clearTimeout(tm); if (waiter === w) waiter = null; r(v); };
          waiter = w; chiudi = w;
          tm = setTimeout(() => w(null), ms);
        });
        if (!(await o.invia(frame))) { chiudi(false); return false; }
        const v = await risposta;
        if (v == null) { quiete(); return null; }
        if (valida && !valida(v)) {
          quiete();
          if (o.log) o.log(t('bleUnexp', { reg: reg == null ? '?' : h2(reg), hex: hex(v), ms: QUIETE }));
          return null;
        }
        return v;
      },
    };
  }

  /* ---- una sequenza alla volta ----
     `aggiorna` è la funzione della pagina che accende e spegne i pulsanti: la si
     chiama all'inizio e alla fine, e lei guarda `occupata`. `fine()` aspetta che
     finisca la sequenza in corso (alla riconnessione: quella della connessione di
     prima si ferma da sola al passo dopo, e la nuova parte quando ha finito). */
  function coda(aggiorna) {
    let occupata = false, attuale = Promise.resolve();
    return {
      get occupata() { return occupata; },
      fine() { return attuale.then(() => {}, () => {}); },
      esegui(fn) {
        if (occupata) return Promise.resolve(undefined);
        occupata = true; aggiorna();
        attuale = (async () => { try { return await fn(); } finally { occupata = false; aggiorna(); } })();
        return attuale;
      },
    };
  }

  /* ---- i riscontri a video ----
     Un riscontro è una lista di parti {k, p, cls, et, nota, np}: chiave e
     parametri del testo, la classe di colore (ok, warn, bad, muted, da ui.css),
     un'etichetta facoltativa («Nome: …») e una nota facoltativa (« — vale dal
     prossimo riavvio»). Si tiene la chiave e non il testo, così al cambio lingua
     si ridisegna da sé. Un parametro [chiave, parametri] si traduce anch'esso. */
  const PESO = { muted: 0, ok: 1, warn: 2, bad: 3 };
  const visti = new Set();
  function traduciParam(p) {
    if (!p) return p;
    const o = {};
    for (const k in p) o[k] = Array.isArray(p[k]) ? t(p[k][0], p[k][1]) : p[k];
    return o;
  }
  const testoParte = (x) => (x.et ? t(x.et) + ': ' : '') + t(x.k, traduciParam(x.p)) + (x.nota ? ' — ' + t(x.nota, x.np) : '');
  const testo = (parti) => parti.map(testoParte).join(' · ');
  function disegna(el) {
    const parti = el.__parti || [];
    el.textContent = testo(parti);
    const peggio = parti.reduce((a, x) => (PESO[x.cls] > PESO[a] ? x.cls : a), 'muted');
    el.className = 'esito' + (parti.length ? ' ' + peggio : '');
  }
  function riscontro(el, parti) {
    if (!el) return;
    el.__parti = parti ? [].concat(parti) : [];
    visti.add(el);
    disegna(el);
  }
  document.addEventListener('i18n:changed', () => visti.forEach(disegna));

  /* ---- una scrittura, con il suo riscontro ----
   *   reg, val           registro e byte da scrivere
   *   scrivi(reg, val)   la writeReg della pagina: la risposta, null se tace,
   *                      false se il frame non è partito
   *   vieta(reg, val)    la vietaScrittura della pagina: [chiave, parametri] o null
   *   leggi(reg)         la readReg della pagina (per la rilettura), con gli
   *                      stessi tre esiti
   *   rileggi            registro da rileggere dopo la risposta (di solito `reg`);
   *                      null = niente rilettura. Mai un comando: per quelli c'è
   *                      `comando`, che non rilegge mai (leggere il test motore
   *                      dell'auto la blocca).
   *   atteso             byte attesi in rilettura (di solito `val`); null = si
   *                      mostra quello che si rilegge, senza confronto
   *   comando            la risposta buona è il numero del registro, non «DO»
   *                      (test motore e test luci dell'auto)
   *   el, et, prima      dove scrivere il riscontro, con che etichetta, e le
   *                      parti già scritte lì da una scrittura precedente
   *   nota, np           la nota da aggiungere quando è andata
   *   dopo(v)            la pagina aggiorna i campi col valore riletto
   *   connesso()         facoltativa: falso = il dispositivo di questa sequenza
   *                      non c'è più (non si manda niente, non si rilegge)
   *   quieto()           facoltativa: la quiete del canale (vedi leggiTutto)
   *   come(v)            facoltativa: come mostrare un valore nel riscontro (il
   *                      nome come testo, non 14 byte in esadecimale)
   *   log(s), limite     il registro della pagina, e i secondi di attesa (per dirli)
   * Dopo un «AB» si rilegge lo stesso (leggere è innocuo): un dispositivo può
   * rispondere AB dopo aver già preso il valore, e allora la pagina lo dice.
   * Torna {ok, parte, letto}. */
  async function scrivi(o) {
    const reg = o.reg, val = o.val;
    const parte = (k, p, cls, extra) => Object.assign({ k, p, cls, et: o.et }, extra || {});
    const fine = (x, ok, letto) => {
      riscontro(o.el, (o.prima || []).concat(x));
      if (o.log) o.log('  = ' + h2(reg) + ': ' + testoParte(x));
      return { ok, parte: x, letto };
    };
    const vivo = () => !o.connesso || o.connesso();
    const come = o.come || hex;
    const no = o.vieta && o.vieta(reg, val);
    if (no) return fine(parte('bleBlk', { why: no }, 'bad'), false);
    if (!vivo()) return fine(parte('bleNoSend', null, 'bad'), false);
    riscontro(o.el, (o.prima || []).concat(parte('bleSending', null, 'muted')));
    const v = await o.scrivi(reg, val);
    if (v === false) return fine(parte('bleNoSend', null, 'bad'), false);
    if (v == null) return fine(parte('bleSilent', { s: o.limite || 2 }, 'bad'), false);
    /* MAI rileggere dopo un comando: leggere il test motore dell'auto la blocca. */
    const rilegge = o.rileggi != null && !!o.leggi && !o.comando;
    const rileggi = async () => {
      await pausa(o.pausa == null ? 150 : o.pausa);
      if (o.quieto) await o.quieto();
      return vivo() ? o.leggi(o.rileggi) : false;
    };
    if (isAB(v)) {
      const r = rilegge ? await rileggi() : null;
      if (!r) return fine(parte('bleAb', null, 'bad'), false);
      if (o.dopo) o.dopo(r);
      const p = { reg: h2(o.rileggi), got: come(r) };
      if (o.atteso == null) return fine(parte('bleAbShow', p, 'bad'), false, r);
      return fine(parte(uguali(r, o.atteso) ? 'bleAbKept' : 'bleAbOld', p, 'bad'), false, r);
    }
    if (o.comando) {
      if (v.length === 1 && v[0] === reg) return fine(parte('bleDone', null, 'ok'), true);
      return fine(parte('bleOther', { hex: hex(v) }, 'warn'), false);
    }
    if (!isDO(v)) return fine(parte('bleOther', { hex: hex(v) }, 'warn'), false);
    const nota = o.nota ? { nota: o.nota, np: o.np } : null;
    if (!rilegge) return fine(parte('bleOk', null, 'ok', nota), true);
    const r = await rileggi();
    if (r === false) return fine(parte('bleRbGone', null, 'warn', nota), true);
    if (r == null) return fine(parte('bleRbSilent', null, 'warn', nota), true);
    if (o.dopo) o.dopo(r);
    if (o.atteso == null) return fine(parte('bleOkShow', { reg: h2(o.rileggi), got: come(r) }, 'ok', nota), true, r);
    if (uguali(r, o.atteso)) return fine(parte('bleOkRead', null, 'ok', nota), true, r);
    return fine(parte('bleDiff', { got: come(r), exp: come(o.atteso) }, 'bad'), false, r);
  }

  /* ---- la lettura di tutti i registri ----
   *   regs           l'elenco da leggere (solo registri che si possono leggere:
   *                  lo controlla anche la readReg della pagina), oppure una
   *                  funzione che lo dà quando serve (dopo `versione`)
   *   versione()     facoltativa: legge per prima la versione (e la pagina ne
   *                  approfitta per capire quale dispositivo è); torna i byte.
   *                  Se la versione tace ci si ferma lì: un dispositivo che non
   *                  risponde nemmeno a quella (quello sbagliato, o uscito dal
   *                  Bluetooth) terrebbe i pulsanti spenti per tutto l'elenco,
   *                  più di un secondo a registro
   *   leggi(reg)     la readReg della pagina
   *   mostra(reg, v) la pagina mette il valore nei suoi campi (v null = silenzio)
   *   connesso()     se torna falso ci si ferma: il dispositivo è andato
   *   quieto()       facoltativa: la quiete del canale, da aspettare PRIMA di
   *                  guardare `connesso` (altrimenti il frame partirebbe dopo,
   *                  magari verso il dispositivo di una connessione nuova)
   *   el, prog       il riscontro (role="status") e il contatore n/m, che i
   *                  lettori di schermo non leggono a ogni passo
   *   log(s)
   * Un registro muto dopo la versione non ferma niente: si va avanti e alla fine
   * si dice quali. Torna {letti, muti, tot}. */
  async function leggiTutto(o) {
    const muti = [];
    let n = 0, tot = 0, fermo = false, muta = false;
    if (o.el) { riscontro(o.el, { k: 'bleRdBusy', cls: 'muted' }); o.el.dataset.fase = 'lettura'; }
    const passo = (reg, v) => {
      n++;
      if (o.prog) o.prog.textContent = n + '/' + (tot || '…');
      o.mostra(reg, v || null);
      if (!v) muti.push(h2(reg));
    };
    if (o.versione) {
      const v = await o.versione();
      passo(0x00, v);
      if (o.connesso && !o.connesso()) fermo = true;
      else if (!v) muta = true;
    }
    const regs = fermo || muta ? [] : (typeof o.regs === 'function' ? o.regs() : o.regs);
    tot = n + regs.length;
    for (const reg of regs) {
      if (o.connesso && !o.connesso()) { fermo = true; break; }
      await pausa(o.pausa == null ? 110 : o.pausa);
      if (o.quieto) await o.quieto();
      if (o.connesso && !o.connesso()) { fermo = true; break; }
      if (o.prog) o.prog.textContent = (n + 1) + '/' + tot;
      passo(reg, await o.leggi(reg));
    }
    if (o.prog) o.prog.textContent = '';
    const letti = n - muti.length;
    const fineP = fermo ? { k: 'bleRdStop', p: { n: letti }, cls: 'warn' }
      : muta ? { k: 'bleRdNoVer', cls: 'bad' }
      : letti === 0 ? { k: 'bleRdNone', cls: 'bad' }
      : muti.length ? { k: 'bleRdPart', p: { n: letti, m: n, regs: muti.join(', ') }, cls: 'warn' }
      : { k: 'bleRdDone', p: { n: letti }, cls: 'ok' };
    if (o.el) { riscontro(o.el, fineP); o.el.dataset.fase = 'fatta'; }
    if (o.log) o.log('[' + testo([fineP]) + ']');
    return { letti, muti, tot: n };
  }

  return { isDO, isAB, uguali, hex, h2, pausa, attivato, attivazione, macSchermo, canale, coda, riscontro, scrivi, leggiTutto, QUIETE };
})();

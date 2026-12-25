/* suoni.js — i bip del semaforo, fatti con Web Audio.
 *
 * Niente file audio: tre toni generati qui, così funziona offline e non pesa
 * niente in cache. Niente DOM: l'interfaccia (app.js) decide QUANDO suonare,
 * qui c'è solo COME.
 *
 *   luce       un bip per ogni luce rossa che si accende
 *   via        il via: un'ottava sopra, e più lungo
 *   annullato  due toni che scendono: la partenza è annullata
 *
 * ⭐ Il browser accende l'audio solo dentro un tocco (Safari su iPhone e iPad
 * sempre, Chrome finché la pagina non ha avuto un'interazione): un suono chiesto
 * prima, o fuori da un tocco a contesto sospeso, non si sente. Per questo
 * `sblocca()` va chiamata DENTRO un tocco qualunque (app.js lo fa in cattura,
 * su click, tasto e fine del tocco): crea il contesto, lo riprende, e fa partire
 * un buffer muto di un campione, che su Safari è quello che apre davvero l'uscita.
 * Su iOS il contesto si ferma da solo dopo una chiamata, lo schermo spento o un
 * cambio di app ('interrupted' o 'suspended'): il tocco dopo lo riprende.
 * ⚠️ `resume()` è asincrono: dentro il tocco su «Via!» il contesto è ancora
 * «sospeso» quando parte la prima luce, nello stesso istante. Quel bip non va
 * perso: finché una ripresa chiesta DENTRO un tocco è in corso, i toni si
 * programmano lo stesso, e partono appena il contesto si avvia. Fuori da un
 * tocco no: si accumulerebbero, e suonerebbero tutti insieme al tocco dopo.
 * Un suono chiesto a contesto non pronto (e senza una ripresa in corso) torna
 * false, e si tenta lo stesso di riprenderlo: app.js lo scrive nel registro una
 * volta per pagina.
 *
 * Web Audio non chiede un contesto sicuro: va anche con la pagina servita in http.
 */
(function (global) {
  "use strict";

  var AC = global.AudioContext || global.webkitAudioContext || null;

  /* Tutte le costanti in un posto. Onda quadra: si sente bene anche dagli
     altoparlanti di un tablet col rumore dei motori. Picchi bassi: la quadra
     ha molte armoniche, e a volume pieno è sgradevole. */
  var TONI = {
    luce:      { tipo: "square",   f: [660],      durMs: 150, pausaMs: 0,  picco: 0.18 },
    via:       { tipo: "square",   f: [1320],     durMs: 600, pausaMs: 0,  picco: 0.22 },
    annullato: { tipo: "triangle", f: [440, 330], durMs: 160, pausaMs: 40, picco: 0.25 }
  };
  var ATTACCO_S = 0.005, ZERO = 0.0001;

  var ctx = null, uscita = null;
  var sbloccando = false, sbloccoTimer = null;   // una ripresa chiesta dentro un tocco, in corso

  function crea() {
    if (ctx || !AC) return !!ctx;
    try {
      ctx = new AC();
      uscita = ctx.createGain();
      uscita.gain.value = 1;
      uscita.connect(ctx.destination);
    } catch (e) { ctx = null; uscita = null; }
    return !!ctx;
  }

  function riprendi() {
    try {
      var p = ctx.resume && ctx.resume();
      if (p && p.catch) p.catch(function () {});
    } catch (e) {}
  }

  /* SOLO dentro un tocco vero (app.js controlla `isTrusted`). */
  function sblocca() {
    if (!crea()) return false;
    if (ctx.state !== "running") {
      sbloccando = true;
      if (sbloccoTimer) clearTimeout(sbloccoTimer);
      /* Se la ripresa non dice niente (né sì né no), dopo 2 s non ci si conta più. */
      sbloccoTimer = setTimeout(finito, 2000);
      try {
        var p = ctx.resume && ctx.resume();
        if (p && p.then) p.then(finito, finito); else finito();
      } catch (e) { finito(); }
    }
    try {
      var b = ctx.createBuffer(1, 1, ctx.sampleRate || 44100);
      var s = ctx.createBufferSource();
      s.buffer = b;
      s.connect(ctx.destination);
      if (s.start) s.start(0); else if (s.noteOn) s.noteOn(0);
    } catch (e) {}
    return pronto();
  }

  function finito() { sbloccando = false; if (sbloccoTimer) { clearTimeout(sbloccoTimer); sbloccoTimer = null; } }

  function pronto() { return !!ctx && ctx.state === "running"; }

  /* Un tono, con attacco breve e discesa esponenziale (senza scatti). ⚠️ connect()
     si chiama su ogni nodo separatamente: il WebKit vecchio non restituisce il
     nodo, e `a.connect(b).connect(c)` lì si rompe. */
  function tono(f, tipo, t, durS, picco) {
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = tipo;
    o.frequency.setValueAtTime(f, t);
    g.gain.setValueAtTime(ZERO, t);
    g.gain.linearRampToValueAtTime(picco, t + ATTACCO_S);
    g.gain.exponentialRampToValueAtTime(ZERO, t + durS);
    o.connect(g);
    g.connect(uscita);
    o.onended = function () { try { o.disconnect(); g.disconnect(); } catch (e) {} };
    o.start(t);
    o.stop(t + durS + 0.02);
  }

  function suona(nome) {
    var d = TONI[nome];
    if (!d || !ctx) return false;
    if (ctx.state !== "running" && !sbloccando) { riprendi(); return false; }
    try {
      var t = ctx.currentTime + 0.01, dur = d.durMs / 1000, pausa = d.pausaMs / 1000;
      for (var i = 0; i < d.f.length; i++) tono(d.f[i], d.tipo, t + i * (dur + pausa), dur, d.picco);
      return true;
    } catch (e) { return false; }
  }

  global.SUONI = {
    disponibile: !!AC,
    TONI: TONI,
    sblocca: sblocca,
    pronto: pronto,
    luce: function () { return suona("luce"); },
    via: function () { return suona("via"); },
    annullato: function () { return suona("annullato"); }
  };
})(typeof window !== "undefined" ? window : globalThis);

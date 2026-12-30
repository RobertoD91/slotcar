/* sistemi/semaforo.js — i tempi del semaforo di partenza, uguali per tutti i
 * sistemi che il via lo danno da sé (oXigen, la simulazione).
 *
 * ⭐ Chi possiede i tempi accende le luci: il SISTEMA. L'interfaccia le disegna e
 * suona (app.js), il motore non le vede nemmeno (race.js ignora l'evento). Per
 * questo qui non c'è DOM, e i timer si possono passare da fuori: race.test.js fa
 * correre un semaforo intero con un orologio finto.
 *
 * L'evento che parte a ogni luce è
 *     {type:'semaforo', luci:N, accese:k}        k = 1..N
 * e alla fine uno solo fra
 *     {type:'state', state:'running'}            il via (le luci si spengono)
 *     {type:'state', state:'aborted'}            il sistema non ha potuto partire
 * L'ESITO non è un evento a parte: lo dice lo stato del motore. Uscire da
 * «Pronti…» verso «In gara» è il via, verso qualunque altro stato è un annullo
 * (o, verso «In attesa», un «Azzera»). Così le luci non possono restare accese
 * per nessuna strada: una strada nuova per uscire dal semaforo è comunque un
 * cambio di stato.
 *
 * I tipi:
 *   f1      5 luci rosse, una al secondo; dopo la quinta un'attesa a sorpresa
 *           (fra 0,5 e 2,5 s), poi si spengono tutte insieme: è il via. È quello
 *           di serie: si legge contando, e lo spegnimento è un salto di
 *           luminosità, che si vede anche senza distinguere i colori.
 *   2, 3, 5 tante luci quanti i secondi, una al secondo con la prima subito, e il
 *           via a N secondi esatti dal tocco (è lo stesso istante di prima, quando
 *           il semaforo era una riga che contava alla rovescia).
 *   0       niente semaforo: il via subito. Solo per la simulazione.
 *
 * Il primo passo è SINCRONO, cioè ancora dentro il tocco su «Via!»: la prima luce
 * e il suo bip partono insieme al dito. Gli altri sono una catena di setTimeout
 * ancorata all'istante del tocco (ogni passo a t0 + ritardo − adesso): un timer
 * che arriva in ritardo non sposta quelli dopo, mentre un setInterval
 * accumulerebbe la deriva.
 */
(function (global) {
  "use strict";

  var SISTEMI = global.SISTEMI || (typeof require === "function" ? require("./registry.js") : null);
  if (!SISTEMI) throw new Error("semaforo.js: serve registry.js caricato prima");

  var TIPI = {
    f1: { luci: 5, passoMs: 1000, attesa: [500, 2500] },
    2: { luci: 2, passoMs: 1000, attesa: [1000, 1000] },
    3: { luci: 3, passoMs: 1000, attesa: [1000, 1000] },
    5: { luci: 5, passoMs: 1000, attesa: [1000, 1000] }
  };
  var DFLT = "f1";

  /* Il valore di un'opzione salvata (o scelta nella tendina) nella sua forma:
     'f1', 2, 3, 5, oppure 0 se `conSubito`. null se non vale. I numeri possono
     arrivare come testo («3»): la tendina li dà così. */
  function norma(v, conSubito) {
    if (v === "f1") return "f1";
    if (v === null || v === undefined || v === "" || typeof v === "boolean") return null;
    var n = Number(v);
    if (n === 0) return conSubito ? 0 : null;
    return TIPI[n] && n !== 0 ? n : null;
  }
  function valido(v, conSubito) { return norma(v, conSubito) !== null; }
  /* La scelta da usare: quella salvata se vale, altrimenti la partenza di serie
     (F1). La usano simulazione e oXigen, alla nascita e in `aggiorna`. */
  function scelta(v, conSubito) { var n = norma(v, conSubito); return n === null ? DFLT : n; }

  /* I valori della tendina «Semaforo». «Subito» c'è solo per la simulazione: con
     oXigen le auto vanno fermate prima del via, e un via senza semaforo
     vorrebbe dire STOP e GARA nello stesso istante. */
  function valori(conSubito) {
    var v = [{ v: "f1", labelKey: "sem.f1" },
             { v: 2, label: "2 s" }, { v: 3, label: "3 s" }, { v: 5, label: "5 s" }];
    if (conSubito) v.push({ v: 0, labelKey: "sem.none" });
    return v;
  }

  /* Il piano di un semaforo: quando si accende ogni luce e quando arriva il via,
     in ms dal tocco. PURO: l'attesa a sorpresa la estrae `rnd` (un numero fra 0 e
     1, come Math.random), quindi con un generatore a seme fisso esce sempre lo
     stesso semaforo. */
  function piano(tipo, rnd) {
    var d = TIPI[tipo];
    if (!d) return null;
    var passi = [];
    for (var k = 1; k <= d.luci; k++) passi.push({ at: (k - 1) * d.passoMs, accese: k });
    var a = d.attesa[0], b = d.attesa[1];
    var attesa = a === b ? a : Math.round(a + (b - a) * (rnd || Math.random)());
    return { luci: d.luci, passi: passi, viaMs: (d.luci - 1) * d.passoMs + attesa };
  }

  /* Fa partire il semaforo di `sistema` (manda gli eventi con sistema.send).
       o.rnd      il generatore per l'attesa a sorpresa (predefinito Math.random)
       o.alVerde  chiamata allo spegnimento: fa partire la gara davvero (oXigen
                  manda GARA al dongle). Se torna false il via non c'è stato, e
                  invece di 'running' parte 'aborted'.
       o.timers   {setTimeout, clearTimeout, now} per i test; di norma quelli
                  globali, letti a ogni chiamata (così li sostituisce anche un
                  orologio finto installato dopo).
     Torna {attivo(), annulla(), piano}. `annulla()` ferma il timer e torna true
     se il semaforo era acceso; NON manda eventi: li manda chi annulla, che sa
     perché (Stop, Azzera, il dongle perso…). */
  function parti(sistema, tipo, o) {
    o = o || {};
    var T = o.timers || {
      setTimeout: function (f, ms) { return setTimeout(f, ms); },
      clearTimeout: function (h) { clearTimeout(h); },
      now: function () { return Date.now(); }
    };
    var p = piano(tipo, o.rnd);
    if (!p) throw new Error("semaforo: tipo sconosciuto: " + tipo);
    var t0 = T.now(), i = 0, acceso = true, timer = null;

    function avanti() {
      timer = null;
      if (!acceso) return;
      if (i < p.passi.length) {
        sistema.send({ type: "semaforo", luci: p.luci, accese: p.passi[i].accese });
        i++;
        var prossimo = i < p.passi.length ? p.passi[i].at : p.viaMs;
        timer = T.setTimeout(avanti, Math.max(0, t0 + prossimo - T.now()));
        return;
      }
      /* Lo spegnimento: l'esito parte una volta sola, e da qui il semaforo è
         spento anche se alVerde dovesse far rientrare qualcuno. */
      acceso = false;
      var verde = o.alVerde ? o.alVerde() !== false : true;
      sistema.send({ type: "state", state: verde ? "running" : "aborted" });
    }
    avanti();                                    // la prima luce, dentro il tocco

    return {
      piano: p,
      attivo: function () { return acceso; },
      annulla: function () {
        if (!acceso) return false;
        acceso = false;
        if (timer != null) { T.clearTimeout(timer); timer = null; }
        return true;
      }
    };
  }

  var SEM = { TIPI: TIPI, DFLT: DFLT, norma: norma, valido: valido, scelta: scelta, valori: valori, piano: piano, parti: parti };
  SISTEMI.semaforo = SEM;
  if (typeof module !== "undefined" && module.exports) module.exports = SEM;
})(typeof window !== "undefined" ? window : globalThis);

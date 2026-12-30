/* manche.js — la gara a manche del Cronometro web (0.9.0).
 *
 * Si carica DOPO race.js, e registra la modalità `manche` in RACE.MODES: senza
 * questo file la modalità non c'è, e il GP e la pratica restano quelli di
 * sempre (tools/test-motore-gp.js lo prova con e senza questo file). Come
 * race.js: niente DOM, niente timer, niente Date.now; l'orologio è quello del
 * motore.
 *
 * ⭐ Il modello: una gara a manche è UNA corsa del motore, con soste fra le
 * manche (lo stato BREAK).
 *   - I giri di ogni guidatore sono cumulativi su tutta la gara: g.laps sono i
 *     giri totali. Il tempo del motore è il tempo di gara della serie, cioè il
 *     tempo corso, senza pause e intervalli; una manche è una finestra di quel
 *     tempo, [inizio, inizio + durata].
 *   - Fra una manche e l'altra le auto RESTANO dove si sono fermate (oXigen le
 *     ferma e non le riporta al via), e alla manche dopo il primo passaggio
 *     chiude il giro cominciato prima. Quindi:
 *       giri della manche = passaggi sul traguardo durante la manche (interi);
 *       totale            = giri totali + la frazione del giro in corso,
 *                           stimata dal tempo.
 *     La frazione entra solo nel totale, e a fine gara conta solo quella
 *     dell'ultima manche: fra le manche è un totale provvisorio, e alla manche
 *     dopo quella frazione si «chiude» col primo passaggio, quindi non si somma
 *     mai due volte. (Con una corsa per manche e una frazione per manche, il
 *     pezzo di giro rimasto si conterebbe due volte: in simulazione +1,4 giri
 *     in media su 4 manche.)
 *   - Giro veloce, record, migliore personale, distacco e «in testa» sono della
 *     gara intera: vengono da soli, dalla corsa sola.
 *
 * Due orologi, e i nomi lo dicono: `inizio` e `fine` sono in TEMPO DI GARA
 * (race._tempoGara: pause e intervalli esclusi), i campi che finiscono in `At`
 * sono sull'OROLOGIO DEL MOTORE (race.now: `fineAt`, `_scadeAt`, come
 * `startedAt` e `lastCrossAt` in race.js).
 *
 * Le fasi della serie, e lo stato del motore che va con ognuna:
 *     corre   la manche corre (RUNNING, o PAUSED: in pausa non scade)
 *     scade   è scaduta, e per un secondo (GRAZIA_MS) ogni guidatore può ancora
 *             chiudere UN giro, arrivato in ritardo (BREAK)
 *     chiusa  fra una manche e l'altra (BREAK, o COUNTDOWN durante le luci
 *             della manche dopo)
 *     finita  la gara è finita (FINISHED; ABORTED se dopo arriva un'interruzione)
 * Le fasi le sa SOLO questo file: race.js chiama i metodi della serie dai suoi
 * punti d'aggancio, e la serie usa le primitive del motore (_setState,
 * _finish, _tempoGara, i passaggi), senza rifarle. La serie non si toglie da
 * sola: la toglie il motore, a una gara nuova o ad Azzera.
 *
 * Esiste solo quando la gara la comanda l'app (oXigen, la simulazione): allo
 * scadere qualcuno deve fermare le auto (il comando `halt` dei sistemi, vedi
 * sistemi/registry.js), e col DS200 la gara è della centralina.
 */
(function (global) {
  "use strict";

  var RACE = global.RACE || (typeof require === "function" ? require("./race.js") : null);
  if (!RACE) throw new Error("manche.js: serve race.js caricato prima");
  var S = RACE.STATE;

  /* I valori di serie (quelli dei club: 4 manche da 4 minuti, un minuto per
     cambiare corsia) e i limiti dei campi. Con una manche sola è la «gara a
     tempo». L'intervallo è solo indicativo: la manche dopo parte con «Via!».
       GRAZIA_MS   la tolleranza dopo lo scadere (vedi `rinumera`)
       RITMO_GIRI  su quanti giri si fa la mediana del ritmo
       RITMO_MIN   quanti tempi servono per avere un ritmo
       TETTO       la frazione resta sotto il giro intero: chi ha un giro in più
                   resta davanti
     Qui ci sono anche le funzioni pure (norma, ritmo, intervalli, frazione,
     stima): RACE.MANCHE è tutto quello che questo file offre fuori dalla
     modalità (la Serie sta nella definizione, RACE.MODES.manche.Serie). */
  var MANCHE = {
    n: 4, durataMs: 4 * 60000, intervalloMs: 60000,
    maxN: 12, minMs: 30000, maxMs: 60 * 60000, maxIntervalloMs: 10 * 60000, passoMs: 30000,
    GRAZIA_MS: 1000, RITMO_GIRI: 3, RITMO_MIN: 2, TETTO: 0.99
  };

  /* La configurazione di una gara a manche, da una preferenza salvata o dai
     campi: valori fuori dai limiti → quelli di serie; i numeri possono arrivare
     come testo (i campi li danno così). Il passo di mezzo minuto è dei campi
     (`passoMs`): qui un valore nei limiti resta com'è. Un intervallo di 0 vale:
     nessun conto.
     ⭐ Solo numeri e testi (`numero`): la preferenza salvata la legge la pagina
     prima di tutto il resto, e `Number()` su un oggetto col suo `toString` o
     `valueOf` che non è una funzione (un `cronometro.cfg` scritto a mano o
     rovinato: `"manche":{"n":{"toString":1}}`) lancia, e fermava la pagina con
     ogni sistema (fino alla 0.10.0). Qualunque altra cosa vale come mancante. */
  function numero(x) { return typeof x === "number" || typeof x === "string" ? Number(x) : NaN; }
  function norma(o) {
    o = o && typeof o === "object" ? o : {};
    var n = numero(o.n), d = numero(o.durataMs), p = numero(o.intervalloMs);
    var vuoto = o.intervalloMs == null || o.intervalloMs === "";
    return {
      n: Number.isInteger(n) && n >= 1 && n <= MANCHE.maxN ? n : MANCHE.n,
      durataMs: isFinite(d) && d >= MANCHE.minMs && d <= MANCHE.maxMs ? d : MANCHE.durataMs,
      intervalloMs: !vuoto && isFinite(p) && p >= 0 && p <= MANCHE.maxIntervalloMs ? p : MANCHE.intervalloMs
    };
  }

  /* ---- funzioni pure (si provano da sole in manche.test.js) ------------------ */

  /* Il ritmo: la mediana degli ultimi tre tempi sul giro `ms` (anche delle manche
     prima). I tempi nulli o zero si saltano. Con meno di due tempi niente ritmo;
     con due, la media. La mediana lascia fuori le uscite di pista: sul lungo
     periodo il ritmo è un po' ottimista, e va bene così (le proiezioni si
     mostrano intere). */
  function ritmo(ms) {
    var v = [];
    for (var i = (ms || []).length - 1; i >= 0 && v.length < MANCHE.RITMO_GIRI; i--) {
      if (ms[i] != null && ms[i] > 0) v.push(ms[i]);
    }
    if (v.length < MANCHE.RITMO_MIN) return null;
    v.sort(function (a, b) { return a - b; });
    return v.length === 2 ? (v[0] + v[1]) / 2 : v[Math.floor(v.length / 2)];
  }

  /* I tempi sul giro su cui si fa il ritmo: gli INTERVALLI fra due passaggi, in
     tempo di gara, e non i tempi che manda il sistema. ⭐ Così ritmo e frazione
     usano lo stesso orologio: la simulazione a 5× (la velocità di serie) manda
     i tempi del suo piano, cinque volte più lunghi del tempo che passa davvero
     fra due passaggi, e col tempo del sistema frazione, stima e proiezioni
     uscivano divise per cinque. Si saltano i passaggi senza tempo (il primo di
     ogni manche è un pezzo di giro; i giri saltati, da 5 a 7, hanno il 6 senza
     tempo e il 7 allo stesso istante). Con oXigen l'istante è quello in cui
     arriva il dato (fino a 0,3 s dopo il passaggio) e il giro chiuso nella
     tolleranza sta allo scadere (lì il tempo di gara è fermo): sono errori di
     qualche decimo, e la mediana li assorbe come assorbe un'uscita di pista. */
  function intervalli(p) {
    var out = [];
    for (var i = 1; i < p.t.length; i++) {
      if (p.ms[i] != null) out.push(p.t[i] - p.t[i - 1]);
    }
    return out;
  }

  /* La frazione del giro in corso all'istante `adesso`, con l'ultimo passaggio a
     `ultimo` (tempo di gara: anche di una manche prima, 0 per chi non è mai
     passato) e il ritmo `r`. Torna {f, incerta}:
       - senza ritmo: 0, incerta;
       - nel suo giro (dall'ultimo passaggio è passato al più un ritmo): il tempo
         passato diviso il ritmo, sotto il TETTO;
       - in ritardo (un'uscita, un'auto ferma): TETTO × ritmo / tempo passato,
         incerta. Al confine vale TETTO, quindi non salta, e cala quanto più
         l'auto è in ritardo: con il tetto fisso un'auto ferma da un minuto
         prendeva quasi un giro intero, e decideva un podio;
       - con l'ultimo passaggio DOPO `adesso` (il giro chiuso nella tolleranza,
         dopo lo scadere): negativa, il pezzo di giro che allo scadere mancava
         ancora (−tempo in più / ritmo, mai sotto −TETTO). Il giro conta, ma chi
         l'ha chiuso a +0,2 s era più avanti di chi l'ha chiuso a +0,8 s. */
  function frazione(adesso, ultimo, r) {
    if (r == null || !(r > 0)) return { f: 0, incerta: true };
    var e = adesso - ultimo;
    if (e < 0) return { f: Math.max(e / r, -MANCHE.TETTO), incerta: false };
    if (e <= r) return { f: Math.min(e / r, MANCHE.TETTO), incerta: false };
    return { f: MANCHE.TETTO * r / e, incerta: true };
  }

  /* I giri della manche che un guidatore avrà fatto allo scadere, frazione
     compresa (null senza ritmo):
       giri + frazione adesso + tempo che resta / ritmo
     con `giri` i passaggi in questa manche e `adesso` = min(ora, fine), tutti
     in tempo di gara. Finché l'auto è nel suo giro vale giri + (fine −
     ultimo) / ritmo, cioè è costante fra due passaggi (a video non sfarfalla);
     cala solo se l'auto è in ritardo. Allo scadere vale esattamente giri +
     frazione, e non scende mai sotto i giri fatti. */
  function stima(o) {
    if (o.ritmo == null || !(o.ritmo > 0)) return null;
    var adesso = Math.min(o.ora, o.fine);
    return o.giri + frazione(adesso, o.ultimo, o.ritmo).f + Math.max(0, o.fine - adesso) / o.ritmo;
  }

  /* Per gli ordinamenti: -1, 0, 1 anche con Infinity da tutte e due le parti. */
  function cmp(a, b) { return a < b ? -1 : a > b ? 1 : 0; }
  /* L'ultimo passaggio sull'orologio del motore, per gli spareggi: a parità vince
     chi ci è arrivato prima. Sull'orologio del motore e non in tempo di gara:
     nella tolleranza il tempo di gara è fermo allo scadere, e due giri chiusi a
     +0,2 e a +0,8 s risultavano allo stesso istante. Mai passato: in fondo. */
  function arrivo(g) { return g.lastCrossAt != null ? g.lastCrossAt : Infinity; }

  /* I passaggi di un guidatore (li tiene il motore: race._passaggi). */
  function passaggi(race, g) { return race._passaggi.get(g) || { t: [], ms: [] }; }
  function ultimoPassaggio(p) { return p.t.length ? p.t[p.t.length - 1] : 0; }

  /* ---- la serie ---------------------------------------------------------------- */

  /* Nasce alla partenza vera (race._nuovaSerie, dentro _setState, prima di dire
     'state'): la configurazione si congela qui, e la classifica parte da zero. */
  function Serie(race, def) {
    var cfg = norma(race.manche);
    this.def = def;
    this.di = cfg.n;
    this.durataMs = cfg.durataMs;
    this.intervalloMs = cfg.intervalloMs;
    this.indice = 1;
    this.fase = "corre";
    this.inizio = 0;              // tempo di gara all'inizio della manche
    this.fine = null;             // tempo di gara della fine della manche (scadere, Stop, interruzione)
    this.chiuse = [];             // le manche chiuse (vedi `_chiudi`)
    this.incerta = null;          // {motivo, indice}: da quella manche in poi i totali sono una stima
    this._giri0 = new WeakMap();  // guidatore → giri a inizio manche
    this._base = new WeakMap();   // guidatore → quanto aggiungere ai giri del sistema
    this._alloScadere = null;     // guidatore → giri allo scadere (per la tolleranza)
    this._grazia = false;         // la tolleranza c'è (lo scadere si è visto in tempo)
    this._fineGrazia = null;
    this._scadeAt = null;         // l'istante dello scadere
    this._ritardo = 0;            // di quanto il motore si è accorto in ritardo dello scadere
    this._annuncia = true;        // la prossima 'running' porta {manche}
    this._perScadere = false;     // la gara finisce perché è scaduta l'ultima manche
    this._daDire = null;          // il mancheEnd dell'ultima manche, da dire dopo lo stato
    /* Una serie è una gara nuova: si parte da zero anche se si arriva «In
       gara» senza un «Via!» (un sistema che manda 'running' a gara finita). */
    race._resetScores();
  }

  /* Le basi della manche che comincia: i giri di adesso di ogni guidatore (chi
     compare dopo ha 0). Per guidatore e non per posto: un guidatore tolto e
     rimesso è un oggetto nuovo, con 0 giri, e prende i giri del sistema così
     come arrivano (come nel GP), non quelli + i giri di quello di prima. */
  Serie.prototype._nuovaManche = function (race, t) {
    var giri0 = this._giri0 = new WeakMap(), base = this._base = new WeakMap();
    race.guidatori.forEach(function (g) { giri0.set(g, g.laps); base.set(g, g.laps); });
    this.indice++;
    this.fase = "corre";
    this.inizio = race._tempoGara(t);
    this.fine = null;
    this._alloScadere = null;
    this._annuncia = true;
  };

  /* Da _setState, a ogni cambio di stato, prima di dirlo: «In gara» fra una
     manche e l'altra è l'inizio della manche dopo (per l'orologio una ripresa:
     `partenza` resta falso). L'evento porta {manche} alla partenza di ogni
     manche, e {scaduta:true} allo scadere: solo qui, mai come chiave vuota. */
  Serie.prototype.cambiaStato = function (race, ev) {
    if (ev.state === S.RUNNING && this.fase === "chiusa") this._nuovaManche(race, ev.t);
    if (ev.state === S.RUNNING && this._annuncia) {
      this._annuncia = false;
      ev.manche = { indice: this.indice, di: this.di, durataMs: this.durataMs };
    }
    /* in BREAK nella fase «scade» ci porta solo lo scadere (`_scade`) */
    if (ev.state === S.BREAK && this.fase === "scade") ev.scaduta = true;
  };

  /* Il prossimo istante da guardare, sull'orologio del motore: lo scadere della
     manche che corre (in pausa null: la ripresa lo sposta di quanto è durata la
     pausa), la fine della tolleranza, altrimenti null. Solo quando la gara la
     comanda l'app. */
  Serie.prototype.scadenza = function (race) {
    if (race.authority !== "app") return null;
    if (this.fase === "corre" && race.state === S.RUNNING) return race._quandoTempoGara(this.inizio + this.durataMs);
    return this.fase === "scade" ? this._fineGrazia : null;
  };

  Serie.prototype.tick = function (race, t) {
    var s = this.scadenza(race);
    if (s == null || t < s) return false;
    if (this.fase === "corre") this._scade(race, s, t);
    else this._definitiva(race, t);
    return true;
  };

  /* Lo scadere, all'istante `fineAt`, visto a `t`. Lo stato va in BREAK
     all'istante dello scadere, non a quello in cui il motore se ne accorge:
     l'orologio si ferma esattamente alla fine della manche.
     La tolleranza: con le auto che ripartono da dove sono, un passaggio perso è
     un giro perso per sempre, e i passaggi arrivano in ritardo (il dongle
     aggiorna ogni auto ogni ~300 ms, e consegna ancora per 0,6 s il giro chiuso
     in frenata dopo lo STOP). Quindi per GRAZIA_MS dopo che il motore se n'è
     accorto (è lì che parte l'alt alle auto) ogni guidatore può chiudere ancora
     UN giro, che conta nella manche appena scaduta (con la frazione negativa:
     vedi `frazione`). Solo se il motore se n'è accorto in tempo: se è arrivato
     tardi (timer in ritardo, pagina ferma) le auto hanno continuato a girare,
     la manche si chiude subito, i giri dopo non contano, e da qui i totali sono
     una stima. */
  Serie.prototype._scade = function (race, fineAt, t) {
    var allo = this._alloScadere = new WeakMap();
    race.guidatori.forEach(function (g) { allo.set(g, g.laps); });
    this._scadeAt = fineAt;
    this._ritardo = t - fineAt;
    this._grazia = this._ritardo <= MANCHE.GRAZIA_MS;
    this._fineGrazia = this._grazia ? t + MANCHE.GRAZIA_MS : t;
    this.fine = this.inizio + this.durataMs;
    if (!this._grazia) this._segna("ritardo");
    this.fase = "scade";
    race._setState(S.BREAK, fineAt);
    /* Chi ascolta 'state' può aver già chiuso tutto (uno Stop): si riguarda. */
    if (this.fase === "scade" && !this._grazia) this._definitiva(race, t);
  };

  /* La manche scaduta diventa definitiva (fine della tolleranza, o un comando):
     frazioni e classifiche, poi 'mancheEnd'; l'ultima chiude la gara. */
  Serie.prototype._definitiva = function (race, t) {
    if (this.fase !== "scade") return;
    var m = this._chiudi(race, this._scadeAt, { scaduta: true, ritardoMs: this._ritardo });
    this._grazia = false;
    if (m.ultima) { this._daDire = m; this._perScadere = true; race._finish(t, null); return; }
    race.emit("mancheEnd", m);
    race.emit("change", race);
  };

  /* L'interruzione a metà manche (il dongle perso, Disconnetti): la manche si
     chiude a quell'istante e conta fin lì; rifarla non si può, le auto si sono
     mosse. Si resta fra le manche e «Via!» fa la manche dopo; se era l'ultima
     la gara finisce. Col collegamento PERSO lo STOP non è partito, e senza
     dongle le auto possono essersi mosse: da qui i totali sono una stima (con
     Disconnetti invece il modulo del dongle manda STOP prima di chiudere). */
  Serie.prototype._interrompi = function (race, t, perso) {
    if (perso) this._segna("perso");
    var m = this._chiudi(race, t, { interrotta: true });
    if (m.ultima) { this._daDire = m; race._finish(t, null); return; }
    race._setState(S.BREAK, t);
    race.emit("mancheEnd", m);
  };

  /* Da qui i totali sono una stima: dalla manche in corso (o nella sua
     tolleranza), oppure, fra una manche e l'altra, dalla manche dopo (quella
     chiusa è a posto: le auto si sono mosse dopo). Resta il primo motivo: è da
     lì che il conto non regge più. */
  Serie.prototype._segna = function (motivo) {
    if (!this.incerta) this.incerta = { motivo: motivo, indice: this.fase === "chiusa" ? this.indice + 1 : this.indice };
  };
  Serie.prototype._incertaDa = function (k) { return !!this.incerta && this.incerta.indice <= k; };

  /* Chiude la manche in corso all'istante `fineAt` (orologio del motore). Il
     tempo di gara della fine è quello dello scadere (o.scaduta), oppure quello
     di `fineAt` (Stop, interruzione; in pausa, quello della pausa): chi chiama
     ha già guardato l'ora (feed e command fanno tick prima di tutto), quindi
     non è mai oltre lo scadere. Calcola la classifica della manche (giri della
     manche; a parità, chi ha chiuso prima l'ultimo, poi il posto) e quella
     generale, archivia, e torna il contenuto di 'mancheEnd' SENZA emetterlo: lo
     emette chi chiama, dopo il cambio di stato, così chi ascolta trova il
     motore a posto. */
  Serie.prototype._chiudi = function (race, fineAt, o) {
    var k = this.indice, self = this;
    this.fine = o.scaduta ? this.inizio + this.durataMs : race._tempoGara(fineAt);
    var giri = new WeakMap(), pos = new WeakMap();
    var lista = race.guidatori.map(function (g) { return { g: g, n: g.laps - (self._giri0.get(g) || 0) }; });
    lista.sort(function (a, b) {
      return b.n - a.n || cmp(a.n ? arrivo(a.g) : Infinity, b.n ? arrivo(b.g) : Infinity) || a.g.slot - b.g.slot;
    });
    lista.forEach(function (x, i) { giri.set(x.g, x.n); pos.set(x.g, i + 1); });
    var chiusa = {
      indice: k, inizio: this.inizio, fine: this.fine, durataMs: this.fine - this.inizio,
      scaduta: !!o.scaduta, anticipata: !!o.anticipata, interrotta: !!o.interrotta, fineAt: fineAt,
      ritardoMs: o.ritardoMs || 0, ultima: k >= this.di || !!o.ultima,
      giri: giri, pos: pos, generale: new WeakMap()
    };
    this.chiuse.push(chiusa);
    this.fase = "chiusa";
    var righe = this._esito(race, chiusa);
    righe.forEach(function (r) { chiusa.generale.set(r.g, r.pos); });
    return {
      indice: k, di: this.di, ultima: chiusa.ultima, t: fineAt, ritardoMs: chiusa.ritardoMs,
      durataMs: chiusa.durataMs, anticipata: chiusa.anticipata, interrotta: chiusa.interrotta,
      incerta: this._incertaDa(k) ? this.incerta.motivo : null,
      righe: righe
    };
  };

  /* La classifica generale all'esito della manche `chiusa` (l'ultima chiusa:
     fra le manche e a fine gara i giri non cambiano). Per guidatore:
       totale       giri totali + frazione allo scadere di `chiusa`
       manche       {giri, pos} di `chiusa` (chi è comparso dopo: 0 giri, pos null)
       giriPerManche i giri di ogni manche chiusa fin qui
       variazione   posizioni guadagnate (+) o perse (−) dall'esito di prima,
                    null alla prima
       finale       la proiezione dei giri a fine gara, se restano manche:
                    totale × (tempo corso + manche che restano × durata) /
                    tempo corso, cioè il ritmo medio della gara, uscite
                    comprese, per il tempo che resta. INTERA, arrotondata: sbaglia
                    dei giri che restano da fare (dopo la prima di quattro manche,
                    90% entro 5 giri), e un decimale prometterebbe un decimo che
                    non c'è
       distacco     {giri, stimato:true}: dal primo, in giri con la frazione
       incerta      la frazione è incerta (niente ritmo, auto in ritardo), o da
                    una manche di prima il conto non regge più
     Ordine: totale; a parità chi ha raggiunto quei giri per primo, poi il giro
     migliore, poi il posto. I guidatori sono quelli di adesso: chi è stato tolto
     sparisce, chi è entrato dopo ha 0.
     Il giro chiuso nella tolleranza: nel tempo di gara sta allo scadere (lì è
     fermo), ma l'auto l'ha chiuso `oltre` ms dopo lo scadere (orologio del
     motore): per la frazione il passaggio è a scadere + oltre, cioè la frazione
     è negativa. Lo si riconosce perché l'ultimo passaggio viene dopo lo scadere
     di questa manche: fra le manche i giri non contano, e dopo uno Stop o
     un'interruzione nemmeno. */
  Serie.prototype._esito = function (race, chiusa) {
    var self = this, i = this.chiuse.indexOf(chiusa), prima = i > 0 ? this.chiuse[i - 1] : null;
    var archivio = this.chiuse.slice(0, i + 1);
    var resta = chiusa.ultima || this.fase === "finita" ? 0 : this.di - chiusa.indice;
    var righe = race.guidatori.map(function (g) {
      var p = passaggi(race, g), u = ultimoPassaggio(p), r = ritmo(intervalli(p));
      var oltre = chiusa.scaduta && g.lastCrossAt != null ? g.lastCrossAt - chiusa.fineAt : 0;
      var fr = frazione(chiusa.fine, oltre > 0 ? u + oltre : u, r);
      return {
        g: g, slot: g.slot, giri: g.laps, frazione: fr.f, totale: g.laps + fr.f, ultimo: u, ritmoMs: r,
        incerta: fr.incerta || self._incertaDa(chiusa.indice),
        manche: { giri: chiusa.giri.get(g) || 0, pos: chiusa.pos.has(g) ? chiusa.pos.get(g) : null },
        giriPerManche: archivio.map(function (x) { return x.giri.get(g) || 0; })
      };
    });
    righe.sort(function (a, b) {
      return b.totale - a.totale || cmp(arrivo(a.g), arrivo(b.g)) ||
             cmp(a.g.bestLapMs == null ? Infinity : a.g.bestLapMs, b.g.bestLapMs == null ? Infinity : b.g.bestLapMs) ||
             a.slot - b.slot;
    });
    var primo = righe[0];
    righe.forEach(function (r, j) {
      r.pos = j + 1;
      r.arrivato = false;
      r.distacco = j ? { giri: primo.totale - r.totale, stimato: true } : null;
      var pp = prima ? prima.generale.get(r.g) : undefined;
      r.variazione = pp != null ? pp - r.pos : null;
      r.finale = resta && chiusa.fine > 0 ? Math.round(r.totale * (chiusa.fine + resta * self.durataMs) / chiusa.fine) : null;
    });
    return righe;
  };

  /* Da _finish: la gara finisce (Stop, l'ultima manche scaduta o interrotta).
     La manche in corso si chiude qui (Stop a metà: adesso, «anticipata»), poi
     la classifica generale dà l'ordine e il vincitore (il primo, se ha almeno
     un giro). `end` porta in più le righe della generale, e `scaduta` quando la
     gara finisce perché è scaduta l'ultima manche (la bandiera è già suonata
     allo scadere). Nella tolleranza qui non si arriva: comando e statoSistema
     la chiudono prima (_definitiva), e l'ultima manche chiude da sé la gara. */
  Serie.prototype.chiudiGara = function (race, t) {
    var m = this._daDire;
    this._daDire = null;
    if (this.fase === "corre") m = this._chiudi(race, t, { anticipata: true, ultima: true });
    this.fase = "finita";
    var righe = this.chiuse.length ? this._esito(race, this.chiuse[this.chiuse.length - 1]) : [];
    var end = { totale: righe };
    if (this._perScadere) end.scaduta = true;
    return {
      standings: righe.map(function (r) { return r.g; }),
      winner: righe[0] && righe[0].g.laps > 0 ? righe[0].g : null,
      mancheEnd: m, end: end
    };
  };

  /* I comandi, da command(). Torna la risposta, oppure undefined: il comando va
     avanti come nel GP (Azzera e una gara nuova lì tolgono anche la serie). */
  Serie.prototype.comando = function (race, cmd, t) {
    /* Azzera butta tutto subito, anche nella tolleranza: niente manche
       definitiva, niente «Vince» per un Azzera. Pausa e Riprendi valgono solo in
       una manche che corre, e lì sono quelli di sempre; fuori (nella
       tolleranza, fra le manche, durante le luci) le regole del GP li rifiutano
       già, e qui non devono chiudere la tolleranza: una Pausa premuta 0,4 s dopo
       lo scadere faceva perdere il giro arrivato a 0,7 s. */
    if (cmd === "reset" || cmd === "pause" || cmd === "resume") return undefined;
    if (this.fase === "scade") {
      /* Gli altri chiudono prima la tolleranza: Stop, e «Via!» o le luci della
         manche dopo (che fa partire). Se era l'ultima, la gara è finita qui:
         «Via!» buttava la classifica finale e apriva una gara nuova. */
      this._definitiva(race, t);
      if (this.fase === "finita") return cmd === "stop";
    }
    if (this.fase === "corre") {
      /* Stop come sempre: chiude la manche e la gara (in _finish,
         «anticipata»), come la bandiera anticipata del GP. */
      if (cmd === "abort") { this._interrompi(race, t, false); return true; }
      return undefined;
    }
    if (this.fase === "chiusa") {
      switch (cmd) {
        /* ⭐ Fra le manche «newrace» e «Via!» NON azzerano: una serie è una gara
           sola, e qui vogliono dire «il sistema sta per dare il via alla manche
           dopo» (le luci) e «via alla manche dopo». */
        case "newrace": race._setState(S.COUNTDOWN, t); race.emit("change", race); return true;
        case "start": race._setState(S.RUNNING, t); return true;
        /* Stop fra le manche chiude la gara con le manche corse. Durante le luci
           della manche dopo no: lì Stop (o la pagina nascosta) annulla solo la
           partenza, e lo fa il sistema (manda 'aborted', vedi statoSistema). */
        case "stop": if (race.state === S.BREAK) { race._finish(t, null); return true; } return false;
        case "abort": if (race.state === S.COUNTDOWN) { race._setState(S.BREAK, t); return true; } return false;
      }
    }
    /* finita: come nel GP (una gara nuova, o Azzera, la tolgono). */
    return undefined;
  };

  /* Gli stati annunciati dal sistema, da _stateEvent. Torna lo stato, oppure
     undefined: l'evento va avanti come nel GP. */
  Serie.prototype.statoSistema = function (race, ev, t) {
    var st = ev.state;
    var pausa = st === "paused" || st === "pause" || st === "resumed";
    /* Pausa e ripresa: fuori da una manche che corre (nella tolleranza, fra le
       manche) non c'è niente da mettere in pausa, e non chiudono la
       tolleranza (vedi `comando`). */
    if (pausa && (this.fase === "scade" || this.fase === "chiusa")) return race.state;
    var eraScade = this.fase === "scade";
    this._definitiva(race, t);
    /* L'ultima manche è appena diventata definitiva: la gara è finita qui, e il
       sistema che riparte (le luci, «In gara») non apre una gara nuova sopra la
       classifica finale. */
    if (eraScade && this.fase === "finita") return race.state;
    /* A gara finita una gara nuova la apre il motore («Via!», o le luci del
       sistema, che mandano prima 'newrace'): un «In gara» del sistema da solo, a
       gara finita, vuol dire che il motore il via l'ha rifiutato, e non apre
       niente. */
    if (this.fase === "finita" && race.state === S.FINISHED && (st === "running" || st === "go")) return race.state;
    if (st === "aborted" || st === "abort") {
      /* A metà manche: la manche si chiude lì (col collegamento perso, `perso`,
         da qui i totali sono una stima). Durante le luci della manche dopo: la
         partenza è annullata, e si torna all'intervallo (la serie è intatta,
         «Via!» rifà le luci; un secondo Stop chiude la gara). Fra le manche
         niente: Disconnetti lì non interrompe niente. Col collegamento perso,
         nelle luci o fra le manche, le auto possono essersi mosse: la stima
         comincia dalla manche dopo. */
      if (this.fase === "corre") { this._interrompi(race, t, !!ev.perso); return race.state; }
      if (this.fase === "chiusa") {
        if (ev.perso) { this._segna("perso"); race.emit("change", race); }
        if (race.state === S.COUNTDOWN) race._setState(S.BREAK, t);
        return race.state;
      }
    }
    return undefined;
  };

  /* I giri del sistema, da feed, prima che li veda il motore. Torna l'evento da
     dare al motore: lo stesso, coi giri rinumerati, o un «il posto c'è».
       - Fra le manche nessun passaggio conta: il posto c'è.
       - In una manche: a ogni partenza il sistema riconta da 1, e il giro del
         sistema diventa giri + base (i giri di quel guidatore a inizio manche).
       - Se il numero torna indietro a metà manche (il sistema ha ricominciato a
         contare da solo: il dongle riaperto), si riallinea quel guidatore: il
         passaggio conta come il giro dopo, lo scadere non si sposta, e lo si
         dice ('riallineo'). La rete di sicurezza del GP qui sposterebbe
         l'orologio e butterebbe la gara di tutti.
       - Nella tolleranza conta solo il giro dopo quelli allo scadere, uno per
         guidatore: «al più un giro» limita il danno di un'ondata di dati
         arrivati tutti insieme dopo una pagina ferma. */
  Serie.prototype.rinumera = function (race, ev) {
    if (ev.type !== "lap" || this.fase === "finita") return ev;
    var posto = { type: "presence", slot: ev.slot, present: true };
    if (this.fase === "chiusa") return posto;
    var g = race.bySlot[ev.slot], laps = ev.laps;
    if (laps != null) {
      var b = (g && this._base.get(g)) || 0;
      laps += b;
      if (g && laps < g.laps) {
        if (this.fase !== "corre") return posto;
        b = g.laps + 1 - ev.laps;
        this._base.set(g, b);
        laps = g.laps + 1;
        race.emit("riallineo", { slot: ev.slot, laps: ev.laps, base: b });
      }
    }
    if (this.fase === "scade") {
      var allo = (g && this._alloScadere.get(g)) || 0;
      var dopo = laps != null ? laps : (g ? g.laps : 0) + 1;
      if (!this._grazia || dopo !== allo + 1) return posto;
    }
    return laps === ev.laps ? ev : Object.assign({}, ev, { laps: laps });
  };

  /* Da _lap: nella tolleranza un giro (già scelto da `rinumera`) conta anche
     fuori da «In gara». */
  Serie.prototype.inTolleranza = function () { return this.fase === "scade" && this._grazia; };

  /* Da _lap: il primo passaggio di ogni guidatore in ogni manche, prima manche
     compresa, conta come giro ma non ha tempo: è un pezzo di giro (dalla
     griglia alla linea, o il resto del giro della manche prima). Così non entra
     in ultimo giro, migliore, record né ritmo, e la voce lo salta. */
  Serie.prototype.tempoGiro = function (g, lapMs) {
    return g.laps === (this._giri0.get(g) || 0) ? null : lapMs;
  };

  Serie.prototype.pausaSeNascosta = function (race) { return this.fase === "corre" && race.state === S.RUNNING; };

  Serie.prototype.segnaIncerta = function (race, motivo) {
    if (this.fase === "finita") return false;
    this._segna(motivo || "nonFermate");
    race.emit("change", race);
    return true;
  };

  /* ---- le risposte allo schermo (race.vista, race.traguardo, race.infoManche) --
     Da RACE.MODES.manche.schermo: valgono con la serie, e anche prima del via,
     quando la serie non c'è ancora (si legge la configurazione scelta). */

  var COLONNE_1 = ["giriManche", "ultimo", "stima", "migliore"];
  var COLONNE = ["giriManche", "totale", "ultimo", "stima", "migliore"];

  /* Durante la manche la classifica generale dal vivo (standings: giri
     cumulativi, interi), con per ognuno i giri della manche e la stima a fine
     manche; alla manche 1 il totale non c'è (è uguale ai giri: un dato, un
     posto). La stima è INTERA, troncata: i giri interi che avrà fatto allo
     scadere (allo scadere coincide coi giri della manche, che è il numero che
     resta); null finché non c'è un ritmo. Fra le manche e a fine gara l'esito:
     la generale con la frazione, la manche appena chiusa e, se restano manche,
     la proiezione a fine gara. */
  function vista(race, opts) {
    var s = race.serie;
    if (s && (s.fase === "chiusa" || s.fase === "finita") && s.chiuse.length) {
      var col = ["totale", "manche"];
      if (s.fase === "chiusa") col.push("finale");
      col.push("migliore");
      return { nome: "esito", colonne: col, righe: s._esito(race, s.chiuse[s.chiuse.length - 1]) };
    }
    var classifica = race.standings(opts), primo = classifica[0] || null;
    var ora = race.elapsedMs();
    var fine = s ? (s.fase === "corre" ? s.inizio + s.durataMs : s.fine) : 0;
    return {
      nome: "manche",
      colonne: (s ? s.indice : 1) === 1 ? COLONNE_1.slice() : COLONNE.slice(),
      righe: classifica.map(function (g, i) {
        var giri = s ? g.laps - (s._giri0.get(g) || 0) : g.laps;
        var p = passaggi(race, g);
        var st = s ? stima({ giri: giri, ultimo: ultimoPassaggio(p), ritmo: ritmo(intervalli(p)), fine: fine, ora: ora }) : null;
        return {
          g: g, pos: i + 1, arrivato: false, distacco: race.distacco(g, primo),
          giriManche: giri, totale: g.laps,
          /* i giri di ogni manche, quelle chiuse e questa (il CSV, anche a
             metà manche: come nell'esito) */
          giriPerManche: (s ? s.chiuse.map(function (x) { return x.giri.get(g) || 0; }) : []).concat([giri]),
          /* il millesimo di giro in più copre gli arrotondamenti della somma:
             (fine − ultimo) / ritmo = 1 non deve diventare 0,999… */
          stima: st == null ? null : Math.floor(st + 1e-9),
          incerta: !!s && s._incertaDa(s.indice)
        };
      })
    };
  }

  /* La cella guida (vedi race.traguardo; «Vince» lo dice già race.js):
       {tipo:'tempo', restaMs, durataMs, indice, di}   prima del via, in gara, in
                                    pausa, e durante le luci della manche dopo
       {tipo:'scaduta', indice, di}  nella tolleranza
       {tipo:'intervallo', restaMs, prossima, di}  fra le manche: il conto
                                    dell'intervallo, solo indicativo (mai sotto 0)
       {tipo:'finita'}               chiusa in altro modo */
  function traguardo(race) {
    var s = race.serie;
    if (!s) { var cfg = norma(race.manche); return { tipo: "tempo", restaMs: cfg.durataMs, durataMs: cfg.durataMs, indice: 1, di: cfg.n }; }
    if (s.fase === "finita") return { tipo: "finita" };
    if (s.fase === "scade") return { tipo: "scaduta", indice: s.indice, di: s.di };
    if (s.fase === "chiusa") {
      if (race.state === S.COUNTDOWN) return { tipo: "tempo", restaMs: s.durataMs, durataMs: s.durataMs, indice: s.indice + 1, di: s.di };
      var ultima = s.chiuse[s.chiuse.length - 1];
      return { tipo: "intervallo", restaMs: Math.max(0, ultima.fineAt + s.intervalloMs - race.now()), prossima: s.indice + 1, di: s.di };
    }
    return { tipo: "tempo", restaMs: Math.max(0, s.inizio + s.durataMs - race.elapsedMs()), durataMs: s.durataMs, indice: s.indice, di: s.di };
  }

  /* A che punto sono le manche: {indice, di, fase, prossima, durataMs,
     intervalloMs, chiuse, incerta}. Prima del via fase «pronta» (null se la
     gara la comanda il sistema: lì le manche non ci sono). */
  function info(race) {
    var s = race.serie;
    if (!s) {
      if (race.authority !== "app") return null;
      var cfg = norma(race.manche);
      return { indice: 1, di: cfg.n, fase: "pronta", prossima: null, durataMs: cfg.durataMs, intervalloMs: cfg.intervalloMs, chiuse: [], incerta: null };
    }
    return {
      indice: s.indice, di: s.di, fase: s.fase, prossima: s.fase === "chiusa" ? s.indice + 1 : null,
      durataMs: s.durataMs, intervalloMs: s.intervalloMs,
      chiuse: s.chiuse.map(function (x) {
        return { indice: x.indice, durataMs: x.durataMs, anticipata: x.anticipata, interrotta: x.interrotta, fineAt: x.fineAt, ritardoMs: x.ritardoMs };
      }),
      incerta: s.incerta ? { motivo: s.incerta.motivo, indice: s.incerta.indice } : null
    };
  }

  /* ---- la modalità ---------------------------------------------------------- */

  RACE.MODES.manche = {
    autoStart: false, target: "time", distacco: true, vincitore: true,
    /* Solo coi sistemi che comandano la gara: allo scadere le auto vanno fermate. */
    serve: "control",
    /* nome della vista e colonne li dà `schermo.vista`: cambiano con la fase */
    opzioni: ["mancheN", "mancheMin", "intervalloMin"],
    Serie: Serie,
    schermo: { vista: vista, traguardo: traguardo, info: info }
  };
  MANCHE.norma = norma;
  MANCHE.ritmo = ritmo;
  MANCHE.intervalli = intervalli;
  MANCHE.frazione = frazione;
  MANCHE.stima = stima;
  RACE.MANCHE = MANCHE;

  if (typeof module !== "undefined" && module.exports) module.exports = RACE;
})(typeof window !== "undefined" ? window : globalThis);

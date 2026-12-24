/* i18n.js — multilingua del Cronometro web.
 *
 * Stesso motore del contagiri DS200 (dizionario in un file solo, niente fetch
 * a runtime: cosi' funziona offline come PWA con una sola voce in cache), ma
 * dizionario e chiave di memorizzazione suoi.
 *
 * Nel DOM:  data-i18n="chiave"        -> textContent
 *           data-i18n-html="chiave"   -> innerHTML (per <b>, <code>)
 *           data-i18n-title="chiave"  -> attributo title
 * Da JS:    I18N.t('chiave', {n: 3})
 */
(function (global) {
  "use strict";

  var LANGS = ["it", "en", "es", "fr", "de"];
  var BCP47 = { it: "it-IT", en: "en-US", es: "es-ES", fr: "fr-FR", de: "de-DE" };

  var DICT = {
    it: {
      "app.title": "Cronometro web",
      "app.sub": "Una gara, un'interfaccia, qualunque sia la pista.",
      "back": "← Slot Car Web Tools",

      "setup.title": "Prima della gara",
      "setup.system": "Sistema",
      "setup.mode": "Modalità",
      "setup.laps": "Giri",
      "setup.drivers": "Guidatori",
      "setup.driversHint": "I nomi si possono cambiare: clicca e scrivi. Restano su questo dispositivo.",
      "setup.addDriver": "+ Aggiungi guidatore",
      "setup.remove": "togli",

      "sys.sim": "Simulazione",
      "sys.sim.desc": "Una pista finta, per provare l'applicazione senza hardware.",
      "sys.sim.speed": "Velocità",
      "sys.sim.seed": "Seme",
      "sys.sim.seedHint": "Con lo stesso seme esce sempre la stessa gara.",
      "sys.ds200": "DS200",
      "sys.ds200.desc": "Centralina DS Electronic DS200 — 2 corsie, RS-232 a 4800 baud.",
      "sys.ds300": "DS300",
      "sys.ds300.desc": "Centralina DS Electronic DS300 — fino a 8 corsie, RS-232 a 57600 baud.",
      "sys.esp32": "DS200/DS300 senza fili (ponte ESP32)",
      "sys.esp32.desc": "La stessa centralina, ma i frame arrivano da un ESP32 collegato alla seriale: niente cavo al computer. Si usa aprendo la pagina servita dal ponte.",
      "sys.esp32.url": "Indirizzo del ponte",
      "sys.esp32.urlHint": "Vuoto = la stessa origine della pagina, che è il caso normale quando è il ponte a servirla. Dal sito pubblicato (https) serve un indirizzo wss:// con un certificato valido — altrimenti il browser blocca il collegamento: in quel caso è più semplice il Bluetooth.",
      "sys.ble": "DS200/DS300 via Bluetooth (ponte ESP32)",
      "sys.ble.desc": "Lo stesso ponte, ma senza rete: la pagina parla al dispositivo direttamente. È l'unico modo che funziona dal sito pubblicato, perché non serve né wifi né certificato. ⚠️ Non su iPhone/iPad: Safari non ha il Bluetooth web.",
      "sys.ds.baud": "Baud",
      "sys.ds.baudHint": "Il baud lo porta la centralina che hai scelto: si cambia solo per provare.",
      "setup.advanced": "Avanzate",
      "setup.modeFromBox": "la decide la centralina",
      "prog.kind.laps": "{n} giri (individuali)",
      "prog.kind.lapsTotal": "{n} giri (totali)",
      "prog.kind.time": "a tempo",
      "prog.kind.f1": "modalità F1",
      "prog.other": "La centralina sta correndo: {prog}. Quella regola non la sappiamo arbitrare, quindi l'app registra e basta — giri, tempi e classifica —, e la bandiera la sventola lei.",
      "sys.noBus": "non disponibile in questo browser",

      "sys.oxigen": "oXigen (dongle USB)",
      "sys.oxigen.desc": "Il dongle USB Slot.it e i controller SCP-3: la gara la comanda l'app (semaforo, pausa, stop), giri e tempi li calcolano i controller. Web Serial su computer, WebUSB su Android con un cavo OTG; non su iPhone/iPad. Se il dongle è aperto in un'altra pagina (chron02), chiudila prima: la porta la usa una pagina alla volta.",
      "sys.oxigen.lights": "Semaforo",
      "sys.oxigen.end": "A fine gara",
      "sys.oxigen.endStop": "Stop: tutte le auto ferme",
      "sys.oxigen.endFree": "Gara libera: si torna a guidare",
      "sys.oxigen.factorHint": "Conteggi al secondo: il tempo sul giro arriva in conteggi del controller. Il documento ufficiale dice 99,25, ma il contatore ne fa circa 97,7: va misurato in pista, cronometrando a mano qualche giro. È lo stesso valore del contagiri oXigen (chron02): cambiato qui, cambia anche lì.",
      "sys.oxigen.ctrl": "La gara la comanda l'app. «Via!» accende il semaforo con tutte le auto ferme, e al verde parte la gara (il dongle azzera giri e tempi). «Pausa» ferma tutte le auto, «Riprendi» le rimette com'erano. Al traguardo, o con «Stop», le auto si fermano (oppure tornano in gara libera: si sceglie nelle avanzate). «Azzera» le rimette in gara libera. «Disconnetti» durante una gara manda prima uno Stop: il dongle non ha timeout.",
      "sys.oxigen.old": "⚠️ Dongle v{v}: è precedente alla 4.13a. Con i dongle fino alla 4.10a la regola sui <b>giri in pit-lane</b> non arriva ai controller: un giro fatto in pit-lane può essere contato.",
      "sys.oxigen.lost": "porta chiusa da sola: dongle staccato?",
      "sys.oxigen.outside": "dati del controller {id}: il cronometro segue i controller da 1 a {n}, li ignoro",
      "sys.oxigen.lap": "auto {id}: giro {n}, {cnt} conteggi = {s} s",
      "sys.oxigen.lapDrop": "auto {id}: giro {why}",
      "sys.oxigen.lapLights": "scartato: arrivato durante il semaforo",
      "race.lights": "🔴 Semaforo: via fra {n} s. Le auto restano ferme fino al verde.",
      "ctrl.notReady": "Il sistema non è pronto per il via: guarda lo stato accanto a «Connetti».",
      "sys.st.connecting": "collegamento…",
      "sys.st.on": "collegato",
      "sys.st.warn": "attenzione",
      "sys.st.error": "errore",
      "badge.ok": "provato su hardware",
      "badge.untested": "mai provato su hardware",

      "mode.pratica": "Pratica",
      "mode.pratica.desc": "Si gira e basta: nessun traguardo, il cronometro parte al primo passaggio.",
      "mode.gp": "GP a giri",
      "mode.gp.desc": "Vince chi arriva per primo al numero di giri stabilito.",

      "btn.connect": "Connetti",
      "btn.disconnect": "Disconnetti",
      "btn.start": "Via!",
      "btn.pause": "Pausa",
      "btn.resume": "Riprendi",
      "btn.stop": "Stop",
      "btn.reset": "Azzera",
      "btn.csv": "Export CSV",
      "btn.clear": "Pulisci",

      "ctrl.systemRuns": "La gara la comanda la centralina: partenza, pausa e fine si danno dai suoi tasti. L'app segue e registra. «Azzera» resta disponibile ed è solo locale.",
      "setup.atMax": "Sei al massimo: questa pista gestisce {n} posti.",
      "setup.tooMany": "Questa pista gestisce {n} posti, ma ne hai di più: {extra} non riceveranno passaggi. Non li tolgo io — decidi tu.",
      "prog.laps": "Programma letto dalla centralina: gara a {n} giri.",
      "state.idle": "In attesa",
      "state.countdown": "Pronti…",
      "state.running": "In gara",
      "state.paused": "In pausa",
      "state.finished": "Finita",
      "state.aborted": "Interrotta",

      "hdr.pos": "Pos",
      "hdr.driver": "Guidatore",
      "hdr.laps": "Giri",
      "hdr.last": "Ultimo giro",
      "hdr.best": "Giro veloce",
      "hdr.gap": "Distacco",
      "hdr.fuel": "Benzina",

      "slot.lane": "Corsia",
      "slot.car": "Auto",
      "tbl.empty": "Nessun passaggio ancora. Collega un sistema e dai il via.",
      "tbl.reserve": "riserva",
      "tbl.pit": "box",
      "csv.head": "pos;guidatore;posto;giri;ultimo_ms;veloce_ms;benzina",
      "gap.laps": "+{n} giri",
      "gap.lap": "+1 giro",

      "info.state": "Stato",
      "info.clock": "Cronometro",
      "info.best": "Giro veloce",
      "info.target": "Traguardo",
      "info.targetLaps": "{n} giri",

      "log.title": "Registro",
      "log.hint": "Quello che arriva dal sistema, così com'è.",
      "voice": "🔊 Voce",
      "voice_title": "Annuncio vocale di giri e risultati",
      "lang_title": "Lingua",

      "tts.on": "Annuncio vocale attivo",
      "tts.start": "Via!",
      "tts.startLaps": "gara a {n} giri",
      "tts.paused": "Gara in pausa",
      "tts.resumed": "Si riparte",
      "tts.lap": "{who}, giro {n}, {time}",
      "tts.best": "giro veloce",
      "tts.lead": "{who} in testa",
      "tts.winner": "Vince {who}!",
      "tts.finished": "Gara finita",
      "time.min": "{n} minuti",
      "time.secAnd": "{s} secondi e {cc}",

      "foot.text": "Applicazione statica · funziona offline · nessun dato lascia il dispositivo.",
      "foot.disc": "Progetto indipendente, non ufficiale, senza legami con Slot.it / Galileo Engineering, DS Electronic o Ninco. Marchi dei rispettivi proprietari. Fornito così com'è, senza garanzia. Da usare solo su hardware di tua proprietà.",
      "install": "Installa questa pagina offline",
      "upd.text": "🔄 Nuova versione disponibile.",
      "upd.btn": "Aggiorna",
      "wip": "In costruzione. Funzionano la <b>simulazione</b> e il <b>DS200/DS300 via cavo</b>, provato su una centralina vera. Il <b>ponte ESP32</b> (rete e Bluetooth) e <b>oXigen col dongle USB</b> non sono ancora stati provati su hardware. <b>Ninco</b> arriva dopo."
    },

    en: {
      "app.title": "Web lap timer",
      "app.sub": "One race, one interface, whatever the track is.",
      "back": "← Slot Car Web Tools",

      "setup.title": "Before the race",
      "setup.system": "System",
      "setup.mode": "Mode",
      "setup.laps": "Laps",
      "setup.drivers": "Drivers",
      "setup.driversHint": "Names are editable: click and type. They stay on this device.",
      "setup.addDriver": "+ Add driver",
      "setup.remove": "remove",

      "sys.sim": "Simulation",
      "sys.sim.desc": "A fake track, to try the app with no hardware.",
      "sys.sim.speed": "Speed",
      "sys.sim.seed": "Seed",
      "sys.sim.seedHint": "The same seed always produces the same race.",
      "sys.ds200": "DS200",
      "sys.ds200.desc": "DS Electronic DS200 timer box — 2 lanes, RS-232 at 4800 baud.",
      "sys.ds300": "DS300",
      "sys.ds300.desc": "DS Electronic DS300 timer box — up to 8 lanes, RS-232 at 57600 baud.",
      "sys.esp32": "DS200/DS300 wireless (ESP32 bridge)",
      "sys.esp32.desc": "The same timer box, but the frames arrive from an ESP32 wired to its serial port: no cable to the computer. Use it from the page the bridge serves.",
      "sys.esp32.url": "Bridge address",
      "sys.esp32.urlHint": "Empty = same origin as the page, which is the normal case when the bridge serves it. From the published site (https) you need a wss:// address with a valid certificate — otherwise the browser blocks it: Bluetooth is simpler in that case.",
      "sys.ble": "DS200/DS300 over Bluetooth (ESP32 bridge)",
      "sys.ble.desc": "The same bridge, without the network: the page talks straight to the device. It is the only way that works from the published site, because it needs neither wifi nor a certificate. ⚠️ Not on iPhone/iPad: Safari has no Web Bluetooth.",
      "sys.ds.baud": "Baud",
      "sys.ds.baudHint": "The baud comes with the timer box you picked: change it only for testing.",
      "setup.advanced": "Advanced",
      "setup.modeFromBox": "the timer box decides",
      "prog.kind.laps": "{n} laps (individual)",
      "prog.kind.lapsTotal": "{n} laps (total)",
      "prog.kind.time": "by time",
      "prog.kind.f1": "F1 mode",
      "prog.other": "The timer box is running: {prog}. We cannot arbitrate that rule, so the app just records — laps, times and standings — and the timer box waves the flag.",
      "sys.noBus": "not available in this browser",

      "sys.oxigen": "oXigen (USB dongle)",
      "sys.oxigen.desc": "The Slot.it USB dongle and the SCP-3 controllers: the app runs the race (start lights, pause, stop), laps and times are worked out by the controllers. Web Serial on a computer, WebUSB on Android with an OTG cable; not on iPhone/iPad. If the dongle is open in another page (chron02), close it first: only one page at a time can use the port.",
      "sys.oxigen.lights": "Start lights",
      "sys.oxigen.end": "At the end of the race",
      "sys.oxigen.endStop": "Stop: all cars halted",
      "sys.oxigen.endFree": "Free run: back to driving",
      "sys.oxigen.factorHint": "Counts per second: the lap time arrives in controller counts. The official document says 99.25, but the counter does about 97.7: measure it on the track, timing a few laps by hand. It is the same value as in the oXigen lap counter (chron02): change it here and it changes there too.",
      "sys.oxigen.ctrl": "The app runs the race. “Go!” turns on the start lights with every car halted, and on green the race starts (the dongle clears laps and times). “Pause” halts every car, “Resume” puts them back as they were. At the finish, or with “Stop”, the cars halt (or go back to free run: you choose in the advanced options). “Reset” puts them back in free run. “Disconnect” during a race sends a Stop first: the dongle has no timeout.",
      "sys.oxigen.old": "⚠️ Dongle v{v}: it is older than 4.13a. With dongles up to 4.10a the <b>pit-lane laps</b> rule does not reach the controllers: a lap through the pit lane may be counted.",
      "sys.oxigen.lost": "the port closed by itself: dongle unplugged?",
      "sys.oxigen.outside": "data from controller {id}: the timer follows controllers 1 to {n}, ignoring it",
      "sys.oxigen.lap": "car {id}: lap {n}, {cnt} counts = {s} s",
      "sys.oxigen.lapDrop": "car {id}: lap {why}",
      "sys.oxigen.lapLights": "dropped: arrived during the start lights",
      "race.lights": "🔴 Start lights: go in {n} s. The cars stay halted until green.",
      "ctrl.notReady": "The system is not ready for the start: look at the state next to “Connect”.",
      "sys.st.connecting": "connecting…",
      "sys.st.on": "connected",
      "sys.st.warn": "warning",
      "sys.st.error": "error",
      "badge.ok": "tried on hardware",
      "badge.untested": "never tried on hardware",

      "mode.pratica": "Practice",
      "mode.pratica.desc": "Just driving: no finish line, the clock starts on the first crossing.",
      "mode.gp": "GP by laps",
      "mode.gp.desc": "First to the set number of laps wins.",

      "btn.connect": "Connect",
      "btn.disconnect": "Disconnect",
      "btn.start": "Go!",
      "btn.pause": "Pause",
      "btn.resume": "Resume",
      "btn.stop": "Stop",
      "btn.reset": "Reset",
      "btn.csv": "Export CSV",
      "btn.clear": "Clear",

      "ctrl.systemRuns": "The timer box runs the race: start, pause and finish come from its own buttons. The app follows and records. “Reset” stays available and is local only.",
      "setup.atMax": "At the limit: this track handles {n} places.",
      "setup.tooMany": "This track handles {n} places and you have more: {extra} will get no crossings. I am not removing them — that's your call.",
      "prog.laps": "Race programme read from the timer box: {n} laps.",
      "state.idle": "Waiting",
      "state.countdown": "Ready…",
      "state.running": "Racing",
      "state.paused": "Paused",
      "state.finished": "Finished",
      "state.aborted": "Aborted",

      "hdr.pos": "Pos",
      "hdr.driver": "Driver",
      "hdr.laps": "Laps",
      "hdr.last": "Last lap",
      "hdr.best": "Fast lap",
      "hdr.gap": "Gap",
      "hdr.fuel": "Fuel",

      "slot.lane": "Lane",
      "slot.car": "Car",
      "tbl.empty": "No crossing yet. Connect a system and start.",
      "tbl.reserve": "reserve",
      "tbl.pit": "pit",
      "csv.head": "pos;driver;place;laps;last_ms;best_ms;fuel",
      "gap.laps": "+{n} laps",
      "gap.lap": "+1 lap",

      "info.state": "State",
      "info.clock": "Clock",
      "info.best": "Fast lap",
      "info.target": "Target",
      "info.targetLaps": "{n} laps",

      "log.title": "Log",
      "log.hint": "What the system sends, as it comes.",
      "voice": "🔊 Voice",
      "voice_title": "Spoken laps and results",
      "lang_title": "Language",

      "tts.on": "Voice announcements on",
      "tts.start": "Go!",
      "tts.startLaps": "{n}-lap race",
      "tts.paused": "Race paused",
      "tts.resumed": "Racing again",
      "tts.lap": "{who}, lap {n}, {time}",
      "tts.best": "fast lap",
      "tts.lead": "{who} leads",
      "tts.winner": "{who} wins!",
      "tts.finished": "Race over",
      "time.min": "{n} minutes",
      "time.secAnd": "{s} seconds and {cc}",

      "foot.text": "Static app · works offline · no data leaves your device.",
      "foot.disc": "Independent, unofficial project, not affiliated with Slot.it / Galileo Engineering, DS Electronic or Ninco. Trademarks belong to their owners. Provided as is, without warranty. Use only on hardware you own.",
      "install": "Install this page offline",
      "upd.text": "🔄 A new version is available.",
      "upd.btn": "Update",
      "wip": "Work in progress. The <b>simulation</b> and the <b>DS200/DS300 over the cable</b> work, the latter tried on a real timer box. The <b>ESP32 bridge</b> (network and Bluetooth) and <b>oXigen with the USB dongle</b> have not been tried on hardware yet. <b>Ninco</b> comes next."
    },

    es: {
      "app.title": "Cronómetro web",
      "app.sub": "Una carrera, una interfaz, sea cual sea la pista.",
      "back": "← Slot Car Web Tools",

      "setup.title": "Antes de la carrera",
      "setup.system": "Sistema",
      "setup.mode": "Modo",
      "setup.laps": "Vueltas",
      "setup.drivers": "Pilotos",
      "setup.driversHint": "Los nombres se pueden cambiar: haz clic y escribe. Se quedan en este dispositivo.",
      "setup.addDriver": "+ Añadir piloto",
      "setup.remove": "quitar",

      "sys.sim": "Simulación",
      "sys.sim.desc": "Una pista ficticia, para probar la aplicación sin hardware.",
      "sys.sim.speed": "Velocidad",
      "sys.sim.seed": "Semilla",
      "sys.sim.seedHint": "Con la misma semilla sale siempre la misma carrera.",
      "sys.ds200": "DS200",
      "sys.ds200.desc": "Central DS Electronic DS200 — 2 carriles, RS-232 a 4800 baudios.",
      "sys.ds300": "DS300",
      "sys.ds300.desc": "Central DS Electronic DS300 — hasta 8 carriles, RS-232 a 57600 baudios.",
      "sys.esp32": "DS200/DS300 sin cables (puente ESP32)",
      "sys.esp32.desc": "La misma central, pero las tramas llegan de un ESP32 conectado a su serie: sin cable al ordenador. Se usa desde la página que sirve el puente.",
      "sys.esp32.url": "Dirección del puente",
      "sys.esp32.urlHint": "Vacío = el mismo origen de la página, que es lo normal cuando la sirve el puente. Desde el sitio publicado (https) hace falta una dirección wss:// con certificado válido — si no, el navegador lo bloquea: en ese caso es más fácil el Bluetooth.",
      "sys.ble": "DS200/DS300 por Bluetooth (puente ESP32)",
      "sys.ble.desc": "El mismo puente, sin red: la página habla directamente con el dispositivo. Es la única forma que funciona desde el sitio publicado, porque no necesita ni wifi ni certificado. ⚠️ No en iPhone/iPad: Safari no tiene Web Bluetooth.",
      "sys.ds.baud": "Baudios",
      "sys.ds.baudHint": "Los baudios los trae la central elegida: cámbialos solo para probar.",
      "setup.advanced": "Avanzado",
      "setup.modeFromBox": "lo decide la central",
      "prog.kind.laps": "{n} vueltas (individuales)",
      "prog.kind.lapsTotal": "{n} vueltas (totales)",
      "prog.kind.time": "por tiempo",
      "prog.kind.f1": "modo F1",
      "prog.other": "La central está corriendo: {prog}. Esa regla no sabemos arbitrarla, así que la app solo registra — vueltas, tiempos y clasificación — y la bandera la saca ella.",
      "sys.noBus": "no disponible en este navegador",

      "sys.oxigen": "oXigen (dongle USB)",
      "sys.oxigen.desc": "El dongle USB Slot.it y los mandos SCP-3: la carrera la manda la app (semáforo, pausa, stop), vueltas y tiempos los calculan los mandos. Web Serial en ordenador, WebUSB en Android con un cable OTG; no en iPhone/iPad. Si el dongle está abierto en otra página (chron02), ciérrala antes: el puerto solo lo puede usar una página a la vez.",
      "sys.oxigen.lights": "Semáforo",
      "sys.oxigen.end": "Al final de la carrera",
      "sys.oxigen.endStop": "Stop: todos los coches parados",
      "sys.oxigen.endFree": "Carrera libre: se vuelve a conducir",
      "sys.oxigen.factorHint": "Cuentas por segundo: el tiempo por vuelta llega en cuentas del mando. El documento oficial dice 99,25, pero el contador hace unas 97,7: se mide en pista, cronometrando a mano algunas vueltas. Es el mismo valor del cuentavueltas oXigen (chron02): si lo cambias aquí, cambia también allí.",
      "sys.oxigen.ctrl": "La carrera la manda la app. «¡Ya!» enciende el semáforo con todos los coches parados, y en verde sale la carrera (el dongle pone a cero vueltas y tiempos). «Pausa» para todos los coches, «Reanudar» los deja como estaban. En la meta, o con «Stop», los coches se paran (o vuelven a carrera libre: se elige en avanzado). «Reiniciar» los devuelve a carrera libre. «Desconectar» durante una carrera envía antes un Stop: el dongle no tiene timeout.",
      "sys.oxigen.old": "⚠️ Dongle v{v}: es anterior a la 4.13a. Con los dongles hasta la 4.10a la regla de las <b>vueltas en pit-lane</b> no llega a los mandos: una vuelta por el pit-lane puede contarse.",
      "sys.oxigen.lost": "el puerto se cerró solo: ¿dongle desenchufado?",
      "sys.oxigen.outside": "datos del mando {id}: el cronómetro sigue los mandos del 1 al {n}, los ignoro",
      "sys.oxigen.lap": "coche {id}: vuelta {n}, {cnt} cuentas = {s} s",
      "sys.oxigen.lapDrop": "coche {id}: vuelta {why}",
      "sys.oxigen.lapLights": "descartada: llegó durante el semáforo",
      "race.lights": "🔴 Semáforo: salida en {n} s. Los coches siguen parados hasta el verde.",
      "ctrl.notReady": "El sistema no está listo para la salida: mira el estado junto a «Conectar».",
      "sys.st.connecting": "conectando…",
      "sys.st.on": "conectado",
      "sys.st.warn": "atención",
      "sys.st.error": "error",
      "badge.ok": "probado en hardware",
      "badge.untested": "nunca probado en hardware",

      "mode.pratica": "Práctica",
      "mode.pratica.desc": "Solo rodar: sin meta, el cronómetro arranca en el primer paso.",
      "mode.gp": "GP a vueltas",
      "mode.gp.desc": "Gana quien llegue primero al número de vueltas fijado.",

      "btn.connect": "Conectar",
      "btn.disconnect": "Desconectar",
      "btn.start": "¡Ya!",
      "btn.pause": "Pausa",
      "btn.resume": "Reanudar",
      "btn.stop": "Stop",
      "btn.reset": "Reiniciar",
      "btn.csv": "Exportar CSV",
      "btn.clear": "Limpiar",

      "ctrl.systemRuns": "La carrera la manda la central: salida, pausa y final se dan con sus teclas. La app sigue y registra. «Reiniciar» sigue disponible y es solo local.",
      "setup.atMax": "Estás en el máximo: esta pista gestiona {n} puestos.",
      "setup.tooMany": "Esta pista gestiona {n} puestos y tienes más: {extra} no recibirán pasos. No los quito yo — decides tú.",
      "prog.laps": "Programa leído de la central: carrera a {n} vueltas.",
      "state.idle": "Esperando",
      "state.countdown": "Preparados…",
      "state.running": "En carrera",
      "state.paused": "En pausa",
      "state.finished": "Terminada",
      "state.aborted": "Anulada",

      "hdr.pos": "Pos",
      "hdr.driver": "Piloto",
      "hdr.laps": "Vueltas",
      "hdr.last": "Última vuelta",
      "hdr.best": "Vuelta rápida",
      "hdr.gap": "Diferencia",
      "hdr.fuel": "Combustible",

      "slot.lane": "Carril",
      "slot.car": "Coche",
      "tbl.empty": "Todavía no ha pasado nadie. Conecta un sistema y da la salida.",
      "tbl.reserve": "reserva",
      "tbl.pit": "boxes",
      "csv.head": "pos;piloto;puesto;vueltas;ultima_ms;rapida_ms;combustible",
      "gap.laps": "+{n} vueltas",
      "gap.lap": "+1 vuelta",

      "info.state": "Estado",
      "info.clock": "Cronómetro",
      "info.best": "Vuelta rápida",
      "info.target": "Meta",
      "info.targetLaps": "{n} vueltas",

      "log.title": "Registro",
      "log.hint": "Lo que manda el sistema, tal cual.",
      "voice": "🔊 Voz",
      "voice_title": "Anuncio por voz de vueltas y resultados",
      "lang_title": "Idioma",

      "tts.on": "Anuncios de voz activados",
      "tts.start": "¡Ya!",
      "tts.startLaps": "carrera a {n} vueltas",
      "tts.paused": "Carrera en pausa",
      "tts.resumed": "Se reanuda",
      "tts.lap": "{who}, vuelta {n}, {time}",
      "tts.best": "vuelta rápida",
      "tts.lead": "{who} en cabeza",
      "tts.winner": "¡Gana {who}!",
      "tts.finished": "Carrera terminada",
      "time.min": "{n} minutos",
      "time.secAnd": "{s} segundos y {cc}",

      "foot.text": "Aplicación estática · funciona sin conexión · ningún dato sale del dispositivo.",
      "foot.disc": "Proyecto independiente, no oficial, sin vínculo con Slot.it / Galileo Engineering, DS Electronic o Ninco. Las marcas son de sus propietarios. Se ofrece tal cual, sin garantía. Úsalo solo en hardware de tu propiedad.",
      "install": "Instalar esta página sin conexión",
      "upd.text": "🔄 Hay una nueva versión disponible.",
      "upd.btn": "Actualizar",
      "wip": "En construcción. Funcionan la <b>simulación</b> y el <b>DS200/DS300 por cable</b>, probado con una central real. El <b>puente ESP32</b> (red y Bluetooth) y <b>oXigen con el dongle USB</b> todavía no se han probado en hardware. <b>Ninco</b> viene después."
    },

    fr: {
      "app.title": "Chronomètre web",
      "app.sub": "Une course, une interface, quelle que soit la piste.",
      "back": "← Slot Car Web Tools",

      "setup.title": "Avant la course",
      "setup.system": "Système",
      "setup.mode": "Mode",
      "setup.laps": "Tours",
      "setup.drivers": "Pilotes",
      "setup.driversHint": "Les noms sont modifiables : clique et écris. Ils restent sur cet appareil.",
      "setup.addDriver": "+ Ajouter un pilote",
      "setup.remove": "retirer",

      "sys.sim": "Simulation",
      "sys.sim.desc": "Une piste factice, pour essayer l'application sans matériel.",
      "sys.sim.speed": "Vitesse",
      "sys.sim.seed": "Graine",
      "sys.sim.seedHint": "Avec la même graine, la course est toujours identique.",
      "sys.ds200": "DS200",
      "sys.ds200.desc": "Centrale DS Electronic DS200 — 2 couloirs, RS-232 à 4800 bauds.",
      "sys.ds300": "DS300",
      "sys.ds300.desc": "Centrale DS Electronic DS300 — jusqu'à 8 couloirs, RS-232 à 57600 bauds.",
      "sys.esp32": "DS200/DS300 sans fil (pont ESP32)",
      "sys.esp32.desc": "La même centrale, mais les trames viennent d\'un ESP32 relié à sa liaison série : aucun câble vers l\'ordinateur. À utiliser depuis la page servie par le pont.",
      "sys.esp32.url": "Adresse du pont",
      "sys.esp32.urlHint": "Vide = la même origine que la page, ce qui est le cas normal quand c'est le pont qui la sert. Depuis le site publié (https) il faut une adresse wss:// avec un certificat valide — sinon le navigateur bloque : dans ce cas le Bluetooth est plus simple.",
      "sys.ble": "DS200/DS300 par Bluetooth (pont ESP32)",
      "sys.ble.desc": "Le même pont, sans réseau : la page parle directement à l’appareil. C’est la seule voie qui marche depuis le site publié, car elle ne demande ni wifi ni certificat. ⚠️ Pas sur iPhone/iPad : Safari n’a pas le Bluetooth web.",
      "sys.ds.baud": "Bauds",
      "sys.ds.baudHint": "Les bauds viennent avec la centrale choisie : à changer seulement pour tester.",
      "setup.advanced": "Avancé",
      "setup.modeFromBox": "c'est la centrale qui décide",
      "prog.kind.laps": "{n} tours (individuels)",
      "prog.kind.lapsTotal": "{n} tours (au total)",
      "prog.kind.time": "au temps",
      "prog.kind.f1": "mode F1",
      "prog.other": "La centrale fait courir : {prog}. Nous ne savons pas arbitrer cette règle, donc l'app se contente d'enregistrer — tours, temps et classement — et c'est elle qui agite le drapeau.",
      "sys.noBus": "indisponible dans ce navigateur",

      "sys.oxigen": "oXigen (dongle USB)",
      "sys.oxigen.desc": "Le dongle USB Slot.it et les manettes SCP-3 : c'est l'app qui dirige la course (feux, pause, stop), tours et temps sont calculés par les manettes. Web Serial sur ordinateur, WebUSB sur Android avec un câble OTG ; pas sur iPhone/iPad. Si le dongle est ouvert dans une autre page (chron02), ferme-la d'abord : le port ne peut servir qu'à une page à la fois.",
      "sys.oxigen.lights": "Feux de départ",
      "sys.oxigen.end": "En fin de course",
      "sys.oxigen.endStop": "Stop : toutes les voitures arrêtées",
      "sys.oxigen.endFree": "Roulage libre : on reroule",
      "sys.oxigen.factorHint": "Ticks par seconde : le temps au tour arrive en ticks de la manette. Le document officiel dit 99,25, mais le compteur en fait environ 97,7 : à mesurer sur la piste, en chronométrant quelques tours à la main. C'est la même valeur que dans le compte-tours oXigen (chron02) : changée ici, elle change aussi là-bas.",
      "sys.oxigen.ctrl": "C'est l'app qui dirige la course. « Départ ! » allume les feux avec toutes les voitures arrêtées, et au vert la course part (le dongle remet à zéro tours et temps). « Pause » arrête toutes les voitures, « Reprendre » les remet comme avant. À l'arrivée, ou avec « Stop », les voitures s'arrêtent (ou repassent en roulage libre : au choix dans les options avancées). « Réinitialiser » les remet en roulage libre. « Déconnecter » pendant une course envoie d'abord un Stop : le dongle n'a pas de délai d'expiration.",
      "sys.oxigen.old": "⚠️ Dongle v{v} : il est antérieur à la 4.13a. Avec les dongles jusqu'à la 4.10a, la règle des <b>tours dans la voie des stands</b> n'arrive pas aux manettes : un tour passé par les stands peut être compté.",
      "sys.oxigen.lost": "le port s'est fermé tout seul : dongle débranché ?",
      "sys.oxigen.outside": "données de la manette {id} : le chronomètre suit les manettes de 1 à {n}, je les ignore",
      "sys.oxigen.lap": "voiture {id} : tour {n}, {cnt} ticks = {s} s",
      "sys.oxigen.lapDrop": "voiture {id} : tour {why}",
      "sys.oxigen.lapLights": "écarté : arrivé pendant les feux de départ",
      "race.lights": "🔴 Feux de départ : départ dans {n} s. Les voitures restent arrêtées jusqu'au vert.",
      "ctrl.notReady": "Le système n'est pas prêt pour le départ : regarde l'état à côté de « Connecter ».",
      "sys.st.connecting": "connexion…",
      "sys.st.on": "connecté",
      "sys.st.warn": "attention",
      "sys.st.error": "erreur",
      "badge.ok": "essayé sur du matériel",
      "badge.untested": "jamais essayé sur du matériel",

      "mode.pratica": "Essais",
      "mode.pratica.desc": "On roule, c'est tout : pas d'arrivée, le chrono part au premier passage.",
      "mode.gp": "GP en tours",
      "mode.gp.desc": "Le premier au nombre de tours fixé gagne.",

      "btn.connect": "Connecter",
      "btn.disconnect": "Déconnecter",
      "btn.start": "Départ !",
      "btn.pause": "Pause",
      "btn.resume": "Reprendre",
      "btn.stop": "Stop",
      "btn.reset": "Réinitialiser",
      "btn.csv": "Exporter CSV",
      "btn.clear": "Effacer",

      "ctrl.systemRuns": "C'est la centrale qui mène la course : départ, pause et arrivée se donnent avec ses touches. L'application suit et enregistre. « Réinitialiser » reste disponible et n'agit qu'en local.",
      "setup.atMax": "Au maximum : cette piste gère {n} places.",
      "setup.tooMany": "Cette piste gère {n} places et tu en as davantage : {extra} ne recevront aucun passage. Je ne les enlève pas — c'est à toi de décider.",
      "prog.laps": "Programme lu sur la centrale : course en {n} tours.",
      "state.idle": "En attente",
      "state.countdown": "Prêts…",
      "state.running": "En course",
      "state.paused": "En pause",
      "state.finished": "Terminée",
      "state.aborted": "Annulée",

      "hdr.pos": "Pos",
      "hdr.driver": "Pilote",
      "hdr.laps": "Tours",
      "hdr.last": "Dernier tour",
      "hdr.best": "Meilleur tour",
      "hdr.gap": "Écart",
      "hdr.fuel": "Carburant",

      "slot.lane": "Couloir",
      "slot.car": "Voiture",
      "tbl.empty": "Aucun passage pour l'instant. Connecte un système et lance la course.",
      "tbl.reserve": "réserve",
      "tbl.pit": "stand",
      "csv.head": "pos;pilote;place;tours;dernier_ms;meilleur_ms;carburant",
      "gap.laps": "+{n} tours",
      "gap.lap": "+1 tour",

      "info.state": "État",
      "info.clock": "Chronomètre",
      "info.best": "Meilleur tour",
      "info.target": "Objectif",
      "info.targetLaps": "{n} tours",

      "log.title": "Journal",
      "log.hint": "Ce que le système envoie, tel quel.",
      "voice": "🔊 Voix",
      "voice_title": "Annonce vocale des tours et des résultats",
      "lang_title": "Langue",

      "tts.on": "Annonces vocales activées",
      "tts.start": "Départ !",
      "tts.startLaps": "course en {n} tours",
      "tts.paused": "Course en pause",
      "tts.resumed": "On repart",
      "tts.lap": "{who}, tour {n}, {time}",
      "tts.best": "meilleur tour",
      "tts.lead": "{who} en tête",
      "tts.winner": "{who} gagne !",
      "tts.finished": "Course terminée",
      "time.min": "{n} minutes",
      "time.secAnd": "{s} secondes et {cc}",

      "foot.text": "Application statique · fonctionne hors ligne · aucune donnée ne quitte l'appareil.",
      "foot.disc": "Projet indépendant, non officiel, sans lien avec Slot.it / Galileo Engineering, DS Electronic ou Ninco. Marques déposées par leurs propriétaires. Fourni tel quel, sans garantie. À utiliser uniquement sur du matériel qui t'appartient.",
      "install": "Installer cette page hors ligne",
      "upd.text": "🔄 Une nouvelle version est disponible.",
      "upd.btn": "Mettre à jour",
      "wip": "En construction. La <b>simulation</b> et le <b>DS200/DS300 par câble</b> fonctionnent, ce dernier essayé sur une vraie centrale. Le <b>pont ESP32</b> (réseau et Bluetooth) et <b>oXigen avec le dongle USB</b> n'ont pas encore été essayés sur du matériel. <b>Ninco</b> arrive ensuite."
    },

    de: {
      "app.title": "Web-Zeitmessung",
      "app.sub": "Ein Rennen, eine Oberfläche, egal welche Bahn.",
      "back": "← Slot Car Web Tools",

      "setup.title": "Vor dem Rennen",
      "setup.system": "System",
      "setup.mode": "Modus",
      "setup.laps": "Runden",
      "setup.drivers": "Fahrer",
      "setup.driversHint": "Namen sind änderbar: anklicken und tippen. Sie bleiben auf diesem Gerät.",
      "setup.addDriver": "+ Fahrer hinzufügen",
      "setup.remove": "entfernen",

      "sys.sim": "Simulation",
      "sys.sim.desc": "Eine Bahn zum Ausprobieren, ganz ohne Hardware.",
      "sys.sim.speed": "Tempo",
      "sys.sim.seed": "Startwert",
      "sys.sim.seedHint": "Gleicher Startwert, gleiches Rennen.",
      "sys.ds200": "DS200",
      "sys.ds200.desc": "Zentrale DS Electronic DS200 — 2 Spuren, RS-232 mit 4800 Baud.",
      "sys.ds300": "DS300",
      "sys.ds300.desc": "Zentrale DS Electronic DS300 — bis zu 8 Spuren, RS-232 mit 57600 Baud.",
      "sys.esp32": "DS200/DS300 kabellos (ESP32-Brücke)",
      "sys.esp32.desc": "Dieselbe Zentrale, aber die Frames kommen von einem ESP32 an ihrer seriellen Schnittstelle: kein Kabel zum Rechner. Über die von der Brücke ausgelieferte Seite verwenden.",
      "sys.esp32.url": "Adresse der Brücke",
      "sys.esp32.urlHint": "Leer = dieselbe Herkunft wie die Seite, der Normalfall wenn die Brücke sie ausliefert. Von der veröffentlichten Seite (https) braucht es eine wss://-Adresse mit gültigem Zertifikat — sonst blockiert der Browser: dann ist Bluetooth einfacher.",
      "sys.ble": "DS200/DS300 über Bluetooth (ESP32-Brücke)",
      "sys.ble.desc": "Dieselbe Brücke, ohne Netzwerk: die Seite spricht direkt mit dem Gerät. Der einzige Weg, der von der veröffentlichten Seite aus funktioniert, denn er braucht weder WLAN noch Zertifikat. ⚠️ Nicht auf iPhone/iPad: Safari hat kein Web Bluetooth.",
      "sys.ds.baud": "Baud",
      "sys.ds.baudHint": "Die Baudrate kommt mit der gewählten Zentrale: nur zum Testen ändern.",
      "setup.advanced": "Erweitert",
      "setup.modeFromBox": "entscheidet die Zentrale",
      "prog.kind.laps": "{n} Runden (einzeln)",
      "prog.kind.lapsTotal": "{n} Runden (gesamt)",
      "prog.kind.time": "nach Zeit",
      "prog.kind.f1": "F1-Modus",
      "prog.other": "Die Zentrale fährt: {prog}. Diese Regel können wir nicht anwenden, also zeichnet die App nur auf — Runden, Zeiten und Wertung — und die Zentrale schwenkt die Flagge.",
      "sys.noBus": "in diesem Browser nicht verfügbar",

      "sys.oxigen": "oXigen (USB-Dongle)",
      "sys.oxigen.desc": "Der USB-Dongle von Slot.it und die Handregler SCP-3: Das Rennen steuert die App (Startampel, Pause, Stop), Runden und Zeiten berechnen die Handregler. Web Serial am Computer, WebUSB auf Android mit OTG-Kabel; nicht auf iPhone/iPad. Ist der Dongle in einer anderen Seite (chron02) geöffnet, schließe sie zuerst: Den Port kann immer nur eine Seite nutzen.",
      "sys.oxigen.lights": "Startampel",
      "sys.oxigen.end": "Am Rennende",
      "sys.oxigen.endStop": "Stop: alle Autos angehalten",
      "sys.oxigen.endFree": "Freies Fahren: weiterfahren",
      "sys.oxigen.factorHint": "Ticks pro Sekunde: Die Rundenzeit kommt in Ticks des Handreglers an. Laut offiziellem Dokument 99,25, der Zähler macht aber etwa 97,7: auf der Bahn messen, indem du ein paar Runden von Hand stoppst. Es ist derselbe Wert wie im oXigen-Rundenzähler (chron02): Hier geändert, ändert er sich auch dort.",
      "sys.oxigen.ctrl": "Das Rennen steuert die App. „Los!“ schaltet die Startampel ein, alle Autos stehen, und bei Grün startet das Rennen (der Dongle setzt Runden und Zeiten zurück). „Pause“ hält alle Autos an, „Weiter“ setzt sie wieder wie vorher. Im Ziel oder mit „Stop“ halten die Autos an (oder gehen ins freie Fahren zurück: wählbar unter Erweitert). „Zurücksetzen“ schaltet auf freies Fahren. „Trennen“ während eines Rennens schickt vorher ein Stop: Der Dongle hat kein Timeout.",
      "sys.oxigen.old": "⚠️ Dongle v{v}: Er ist älter als 4.13a. Bei Dongles bis 4.10a erreicht die Regel für <b>Runden in der Boxengasse</b> die Handregler nicht: Eine Runde durch die Boxengasse kann gezählt werden.",
      "sys.oxigen.lost": "der Port hat sich von selbst geschlossen: Dongle abgezogen?",
      "sys.oxigen.outside": "Daten von Handregler {id}: Die Zeitmessung folgt den Handreglern 1 bis {n}, ich ignoriere sie",
      "sys.oxigen.lap": "Auto {id}: Runde {n}, {cnt} Ticks = {s} s",
      "sys.oxigen.lapDrop": "Auto {id}: Runde {why}",
      "sys.oxigen.lapLights": "verworfen: während der Startampel angekommen",
      "race.lights": "🔴 Startampel: Start in {n} s. Die Autos bleiben bis Grün stehen.",
      "ctrl.notReady": "Das System ist nicht startbereit: Sieh dir den Status neben „Verbinden“ an.",
      "sys.st.connecting": "verbinde…",
      "sys.st.on": "verbunden",
      "sys.st.warn": "Achtung",
      "sys.st.error": "Fehler",
      "badge.ok": "auf Hardware erprobt",
      "badge.untested": "nie auf Hardware erprobt",

      "mode.pratica": "Training",
      "mode.pratica.desc": "Einfach fahren: kein Ziel, die Uhr startet beim ersten Durchfahren.",
      "mode.gp": "GP nach Runden",
      "mode.gp.desc": "Wer die festgelegte Rundenzahl zuerst erreicht, gewinnt.",

      "btn.connect": "Verbinden",
      "btn.disconnect": "Trennen",
      "btn.start": "Los!",
      "btn.pause": "Pause",
      "btn.resume": "Weiter",
      "btn.stop": "Stop",
      "btn.reset": "Zurücksetzen",
      "btn.csv": "CSV-Export",
      "btn.clear": "Leeren",

      "ctrl.systemRuns": "Das Rennen führt die Zentrale: Start, Pause und Ziel kommen von ihren Tasten. Die App folgt und protokolliert. „Zurücksetzen“ bleibt verfügbar und wirkt nur lokal.",
      "setup.atMax": "Am Limit: diese Bahn verwaltet {n} Plätze.",
      "setup.tooMany": "Diese Bahn verwaltet {n} Plätze, du hast mehr: {extra} bekommen keine Durchfahrten. Ich entferne sie nicht — das entscheidest du.",
      "prog.laps": "Rennprogramm von der Zentrale gelesen: {n} Runden.",
      "state.idle": "Wartet",
      "state.countdown": "Achtung…",
      "state.running": "Im Rennen",
      "state.paused": "Pausiert",
      "state.finished": "Beendet",
      "state.aborted": "Abgebrochen",

      "hdr.pos": "Pos",
      "hdr.driver": "Fahrer",
      "hdr.laps": "Runden",
      "hdr.last": "Letzte Runde",
      "hdr.best": "Schnellste Runde",
      "hdr.gap": "Rückstand",
      "hdr.fuel": "Sprit",

      "slot.lane": "Spur",
      "slot.car": "Auto",
      "tbl.empty": "Noch keine Durchfahrt. System verbinden und starten.",
      "tbl.reserve": "Reserve",
      "tbl.pit": "Box",
      "csv.head": "pos;fahrer;platz;runden;letzte_ms;schnellste_ms;sprit",
      "gap.laps": "+{n} Runden",
      "gap.lap": "+1 Runde",

      "info.state": "Status",
      "info.clock": "Uhr",
      "info.best": "Schnellste Runde",
      "info.target": "Ziel",
      "info.targetLaps": "{n} Runden",

      "log.title": "Protokoll",
      "log.hint": "Was das System sendet, unverändert.",
      "voice": "🔊 Sprache",
      "voice_title": "Sprachansage von Runden und Ergebnissen",
      "lang_title": "Sprache",

      "tts.on": "Sprachansagen aktiv",
      "tts.start": "Los!",
      "tts.startLaps": "Rennen über {n} Runden",
      "tts.paused": "Rennen pausiert",
      "tts.resumed": "Weiter geht's",
      "tts.lap": "{who}, Runde {n}, {time}",
      "tts.best": "schnellste Runde",
      "tts.lead": "{who} führt",
      "tts.winner": "{who} gewinnt!",
      "tts.finished": "Rennen beendet",
      "time.min": "{n} Minuten",
      "time.secAnd": "{s} Sekunden und {cc}",

      "foot.text": "Statische App · funktioniert offline · keine Daten verlassen das Gerät.",
      "foot.disc": "Unabhängiges, inoffizielles Projekt, ohne Verbindung zu Slot.it / Galileo Engineering, DS Electronic oder Ninco. Marken gehören ihren Inhabern. Ohne Gewähr, so wie es ist. Nur auf eigener Hardware verwenden.",
      "install": "Diese Seite offline installieren",
      "upd.text": "🔄 Eine neue Version ist verfügbar.",
      "upd.btn": "Aktualisieren",
      "wip": "Im Aufbau. <b>Simulation</b> und <b>DS200/DS300 per Kabel</b> laufen, letzteres an einer echten Zentrale erprobt. Die <b>ESP32-Brücke</b> (Netzwerk und Bluetooth) und <b>oXigen mit dem USB-Dongle</b> wurden noch nicht an Hardware erprobt. <b>Ninco</b> folgt."
    }
  };

  /* Una sola chiave per tutto il sito: la lingua scelta in una pagina vale in
     tutte le altre (prima ogni motore di traduzione aveva la sua, e scegliere
     l'inglese nell'indice non cambiava il cronometro). La vecchia chiave resta
     come ripiego per chi aveva già scelto prima della modifica. Le pagine a 3
     lingue, se trovano fr o de, ripiegano sulla lingua del browser. */
  var STORAGE_KEY = "lang";
  var OLD_KEY = "cronometro.lang";

  function detect() {
    var saved = null;
    try { saved = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(OLD_KEY); } catch (e) { saved = null; }
    if (saved && LANGS.indexOf(saved) >= 0) return saved;
    var nav = (navigator.languages && navigator.languages[0]) || navigator.language || "en";
    var two = nav.slice(0, 2).toLowerCase();
    return LANGS.indexOf(two) >= 0 ? two : "en";
  }

  /* I testi oXigen in comune con chron02 (../oxigen/testi.js: le condizioni
     perché il dongle veda il controller, lo stato dell'aggancio, le righe del
     registro) non si copiano qui: stanno in un posto solo, nel formato
     chiave → {it,en,…}, e si cercano lì quando il dizionario non le ha. Le
     chiavi di questo dizionario hanno il punto, quelle oXigen no: non si
     pestano i piedi. */
  function altrove(key, lang) {
    var x = global.OXIGEN_TESTI && global.OXIGEN_TESTI[key];
    return x ? (x[lang] || x.en || key) : key;
  }

  var I18N = {
    current: "en",
    langs: LANGS,
    init: function () { this.current = detect(); this.applyDom(); return this.current; },
    setLang: function (l) {
      if (LANGS.indexOf(l) < 0) return;
      this.current = l;
      try { localStorage.setItem(STORAGE_KEY, l); } catch (e) {}
    },
    bcp47: function () { return BCP47[this.current] || "en-US"; },
    t: function (key, params) {
      var table = DICT[this.current] || DICT.en;
      var s = (key in table) ? table[key] : (DICT.en[key] != null ? DICT.en[key] : altrove(key, this.current));
      if (params) s = s.replace(/\{(\w+)\}/g, function (m, k) {
        return params[k] != null ? params[k] : m;
      });
      return s;
    },
    applyDom: function (root) {
      var self = this;
      var scope = root || document;
      scope.querySelectorAll("[data-i18n]").forEach(function (el) {
        el.textContent = self.t(el.getAttribute("data-i18n"));
      });
      scope.querySelectorAll("[data-i18n-html]").forEach(function (el) {
        el.innerHTML = self.t(el.getAttribute("data-i18n-html"));
      });
      scope.querySelectorAll("[data-i18n-title]").forEach(function (el) {
        el.title = self.t(el.getAttribute("data-i18n-title"));
      });
      document.documentElement.lang = this.current;
      /* Il titolo della scheda è l'h1 più il nome del sito, come su tutte le
         pagine, e cambia lingua con lui. */
      document.title = this.t("app.title") + " — Slot Car Web Tools";
    }
  };

  global.I18N = I18N;
})(typeof window !== "undefined" ? window : this);

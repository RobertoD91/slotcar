/* oxigen/testi.js — i testi oXigen in comune fra chron02 e il Cronometro web.
 *
 * Il contagiri `chron02/` e il sistema oXigen del cronometro dicono le stesse
 * cose: le condizioni perché il dongle veda il controller, il verso delle
 * calamite, lo stato dell'aggancio, le fasce «non attivato» e «nessuna
 * versione», le righe del registro scritte da `oxigen/dongle.js`. Prima stavano
 * nella pagina di chron02; copiarle nel cronometro voleva dire avere due testi
 * da correggere ogni volta (le calamite sono già cambiate due volte). Qui ci
 * sono una volta sola, nelle cinque lingue del sito.
 *
 * Il formato è quello di `window.I18N_STRINGS` (chiave → {it,en,es,fr,de}), così:
 *   - chron02 le aggiunge alle sue prima di caricare `../i18n.js`;
 *   - il cronometro le trova da sé: il suo `I18N.t` guarda qui quando una
 *     chiave non è nel suo dizionario.
 * Lo controlla `tools/check-i18n.js`, come gli altri dizionari: ogni voce in
 * tutte le lingue, e ogni chiave usata nel markup di una pagina che carica
 * questo file deve esistere qui o nella pagina.
 *
 * I link sono relativi a una pagina di primo livello (`../guida-oxigen/`,
 * `../o2-bootloader/`): valgono da `chron02/` come da `cronometro/`.
 */
window.OXIGEN_TESTI = {
  portNoId:{it:"porta senza identificativo USB",en:"port with no USB id",es:"puerto sin identificador USB",fr:"port sans identifiant USB",de:"Port ohne USB-Kennung"},
  portOk:{
    it:"Porta {id}: è il dongle oXigen atteso.",
    en:"Port {id}: this is the expected oXigen dongle.",
    es:"Puerto {id}: es el dongle oXigen esperado.",
    fr:"Port {id} : c'est bien le dongle oXigen attendu.",
    de:"Port {id}: Das ist der erwartete oXigen-Dongle."
  },
  portOther:{
    it:"⚠️ Porta {id}: non è il VID/PID del dongle oXigen (1fee/0002). Provo lo stesso — potrebbe essere un adattatore seriale in mezzo, o un dongle diverso. Se non risponde alla richiesta di versione, hai scelto la porta sbagliata.",
    en:"⚠️ Port {id}: this is not the oXigen dongle VID/PID (1fee/0002). Trying anyway — it may be a serial adapter in between, or a different dongle. If it does not answer the version request, you picked the wrong port.",
    es:"⚠️ Puerto {id}: no es el VID/PID del dongle oXigen (1fee/0002). Lo intento igualmente — puede ser un adaptador serie por medio, o un dongle distinto. Si no responde a la petición de versión, has elegido el puerto equivocado.",
    fr:"⚠️ Port {id} : ce n'est pas le VID/PID du dongle oXigen (1fee/0002). J'essaie quand même — il y a peut-être un adaptateur série entre les deux, ou un autre dongle. S'il ne répond pas à la demande de version, tu as choisi le mauvais port.",
    de:"⚠️ Port {id}: Das ist nicht die VID/PID des oXigen-Dongles (1fee/0002). Ich versuche es trotzdem — vielleicht steckt ein serieller Adapter dazwischen, oder es ist ein anderer Dongle. Antwortet er nicht auf die Versionsabfrage, hast du den falschen Port gewählt."
  },
  howTitle:{
    it:"Perché il dongle veda il controller",
    en:"So that the dongle sees the controller",
    es:"Para que el dongle vea el mando",
    fr:"Pour que le dongle voie la manette",
    de:"Damit der Dongle den Handregler sieht"
  },
  how1:{
    it:"Controller <b>attivato</b> e acceso in modo normale, <b>senza premere nessun tasto</b> (selettore dietro su LIN o CRV). Non nel menu Bluetooth (le due frecce all'accensione), né in DFU o in bootloader (display <code>U</code>): in quei modi non è in gara. Se scorre <code>LAUnCH tHE APP…</code> non è attivato: si attiva con l'app ufficiale Slot.it.",
    en:"Controller <b>activated</b> and switched on normally, <b>without pressing any button</b> (rear selector on LIN or CRV). Not in the Bluetooth menu (both arrows at power-on), nor in DFU or bootloader mode (display <code>U</code>): in those modes it is not racing. If <code>LAUnCH tHE APP…</code> scrolls by, it is not activated: it is activated with the official Slot.it app.",
    es:"Mando <b>activado</b> y encendido de forma normal, <b>sin pulsar ningún botón</b> (selector trasero en LIN o CRV). No en el menú Bluetooth (las dos flechas al encender), ni en DFU o en modo bootloader (pantalla <code>U</code>): en esos modos no está en carrera. Si pasa el mensaje <code>LAUnCH tHE APP…</code>, no está activado: se activa con la app oficial de Slot.it.",
    fr:"Manette <b>activée</b> et allumée normalement, <b>sans appuyer sur aucune touche</b> (sélecteur arrière sur LIN ou CRV). Pas dans le menu Bluetooth (les deux flèches à l'allumage), ni en DFU ou en mode bootloader (écran <code>U</code>) : dans ces modes, elle n'est pas en course. Si le message <code>LAUnCH tHE APP…</code> défile, elle n'est pas activée : elle s'active avec l'app officielle Slot.it.",
    de:"Handregler <b>aktiviert</b> und normal eingeschaltet, <b>ohne eine Taste zu drücken</b> (hinterer Wahlschalter auf LIN oder CRV). Nicht im Bluetooth-Menü (beide Pfeile beim Einschalten), nicht im DFU- oder Bootloader-Modus (Display <code>U</code>): In diesen Modi fährt er kein Rennen. Läuft <code>LAUnCH tHE APP…</code> durch, ist er nicht aktiviert: Aktiviert wird er mit der offiziellen Slot.it-App."
  },
  how2:{
    it:"Firmware <b>oXigen</b> (non quello per Scalextric ARC) e <b>niente cartuccia analogica</b>: con quella l'SCP-3 lavora da controller analogico, non in oXigen. Alimentalo con la batteria (o con la cartuccia di alimentazione SCP301c); la vecchia cartuccia oXigen dell'SCP-2 non va usata.",
    en:"<b>oXigen</b> firmware (not the Scalextric ARC one) and <b>no analog cartridge</b>: with one, the SCP-3 works as an analog controller, not in oXigen. Power it with the battery (or the SCP301c power supply cartridge); the old SCP-2 oXigen cartridge must not be used.",
    es:"Firmware <b>oXigen</b> (no el de Scalextric ARC) y <b>sin cartucho analógico</b>: con él, el SCP-3 funciona como mando analógico, no en oXigen. Aliméntalo con la batería (o con el cartucho de alimentación SCP301c); el antiguo cartucho oXigen del SCP-2 no se debe usar.",
    fr:"Firmware <b>oXigen</b> (pas celui pour Scalextric ARC) et <b>pas de cartouche analogique</b> : avec elle, la SCP-3 fonctionne comme manette analogique, pas en oXigen. Alimente-la avec la batterie (ou la cartouche d'alimentation SCP301c) ; l'ancienne cartouche oXigen de la SCP-2 ne doit pas être utilisée.",
    de:"<b>oXigen</b>-Firmware (nicht die für Scalextric ARC) und <b>keine Analog-Kartusche</b>: Mit ihr arbeitet der SCP-3 als analoger Handregler, nicht in oXigen. Versorge ihn mit dem Akku (oder der Stromversorgungs-Kartusche SCP301c); die alte oXigen-Kartusche des SCP-2 darf nicht benutzt werden."
  },
  how3:{
    it:"<b>ID</b>: ogni controller ha il suo, da 1 a 20, diverso dagli altri, e l'auto va abbinata al suo controller. Per vederlo premi il tondo <b>●</b>: il display mostra <code>t</code> e la pista, <code>c</code> e il canale (l'ID), poi il tipo (<code>o</code> = oXigen; una cifra col punto vale +10). Come si abbina l'auto e si cambia l'ID: <a href='../guida-oxigen/#abbinamento'>Guida rapida oXigen</a>.",
    en:"<b>ID</b>: each controller has its own, from 1 to 20, different from the others, and the car must be paired with its controller. To see it, press the round button <b>●</b>: the display shows <code>t</code> and the track, <code>c</code> and the channel (the ID), then the type (<code>o</code> = oXigen; a digit with a dot counts +10). How to pair the car and change the ID: <a href='../guida-oxigen/#abbinamento'>oXigen quick guide</a>.",
    es:"<b>ID</b>: cada mando tiene el suyo, del 1 al 20, distinto de los demás, y el coche debe estar vinculado a su mando. Para verlo pulsa el botón redondo <b>●</b>: la pantalla muestra <code>t</code> y la pista, <code>c</code> y el canal (el ID), luego el tipo (<code>o</code> = oXigen; una cifra con punto vale +10). Cómo vincular el coche y cambiar el ID: <a href='../guida-oxigen/#abbinamento'>Guía rápida oXigen</a>.",
    fr:"<b>ID</b> : chaque manette a le sien, de 1 à 20, différent des autres, et la voiture doit être appairée à sa manette. Pour le voir, appuie sur la touche ronde <b>●</b> : l'écran affiche <code>t</code> et la piste, <code>c</code> et le canal (l'ID), puis le type (<code>o</code> = oXigen ; un chiffre avec un point vaut +10). Comment appairer la voiture et changer l'ID : <a href='../guida-oxigen/#abbinamento'>Guide rapide oXigen</a>.",
    de:"<b>ID</b>: Jeder Handregler hat seine eigene, von 1 bis 20, verschieden von den anderen, und das Auto muss mit seinem Handregler gekoppelt sein. Zum Anzeigen die runde Taste <b>●</b> drücken: Das Display zeigt <code>t</code> und die Bahn, <code>c</code> und den Kanal (die ID), dann den Typ (<code>o</code> = oXigen; eine Ziffer mit Punkt zählt +10). Wie man das Auto koppelt und die ID ändert: <a href='../guida-oxigen/#abbinamento'>oXigen-Kurzanleitung</a>."
  },
  how4:{
    it:"Per i <b>giri</b> servono anche l'auto abbinata, sulla pista alimentata, e la calamita del traguardo nel verso giusto (qui sotto).",
    en:"For <b>laps</b> you also need the paired car on the powered track, and the finish-line magnet the right way up (below).",
    es:"Para las <b>vueltas</b> también hacen falta el coche vinculado, en la pista alimentada, y el imán de meta en la orientación correcta (abajo).",
    fr:"Pour les <b>tours</b>, il faut aussi la voiture appairée, sur la piste alimentée, et l'aimant de la ligne d'arrivée dans le bon sens (ci-dessous).",
    de:"Für die <b>Runden</b> braucht es außerdem das gekoppelte Auto auf der Bahn unter Strom und den Zielmagneten richtig herum (unten)."
  },
  magNote:{
    it:"🧲 ⚠️ <b>Calamite: il verso è da verificare.</b> Il giro lo rileva il sensore Hall dell'auto quando passa sulla calamita del traguardo. Una configurazione che sembra funzionare: sensore con la <b>parte nera verso il basso</b> e calamita col <b>pallino bianco verso l'alto</b>, verso l'auto; ma su alcune calamite i due pallini stanno sulla stessa faccia. Il manuale dice polo <b>Sud</b> verso l'alto, sotto la pista sul lato sinistro della corsia. Se i giri non arrivano, per prima cosa gira la calamita. Dettagli: <a href='../guida-oxigen/#calamite'>Guida rapida oXigen, «Calamite in pista»</a>.",
    en:"🧲 ⚠️ <b>Magnets: which way up is still to be verified.</b> The lap is detected by the car's Hall sensor when it passes over the finish-line magnet. A setup that seems to work: sensor with its <b>black part facing down</b> and magnet with the <b>white dot facing up</b>, towards the car; but on some magnets both dots are on the same face. The manual says <b>South</b> pole up, under the track on the left side of the lane. If laps do not arrive, first flip the magnet. Details: <a href='../guida-oxigen/#calamite'>oXigen quick guide, “Track magnets”</a>.",
    es:"🧲 ⚠️ <b>Imanes: la orientación está por verificar.</b> La vuelta la detecta el sensor Hall del coche al pasar sobre el imán de meta. Una configuración que parece funcionar: sensor con la <b>parte negra hacia abajo</b> e imán con el <b>punto blanco hacia arriba</b>, hacia el coche; pero en algunos imanes los dos puntos están en la misma cara. El manual dice polo <b>Sur</b> hacia arriba, bajo la pista en el lado izquierdo del carril. Si no llegan vueltas, lo primero es dar la vuelta al imán. Detalles: <a href='../guida-oxigen/#calamite'>Guía rápida oXigen, «Imanes en la pista»</a>.",
    fr:"🧲 ⚠️ <b>Aimants : le sens reste à vérifier.</b> Le tour est détecté par le capteur Hall de la voiture quand elle passe sur l'aimant de la ligne d'arrivée. Une configuration qui semble marcher : capteur avec la <b>partie noire vers le bas</b> et aimant avec la <b>pastille blanche vers le haut</b>, vers la voiture ; mais sur certains aimants les deux pastilles sont sur la même face. Le manuel dit pôle <b>Sud</b> vers le haut, sous la piste, côté gauche de la voie. Si les tours n'arrivent pas, commence par retourner l'aimant. Détails : <a href='../guida-oxigen/#calamite'>Guide rapide oXigen, « Aimants sur la piste »</a>.",
    de:"🧲 ⚠️ <b>Magnete: Wie herum, ist noch zu prüfen.</b> Die Runde erkennt der Hall-Sensor des Autos, wenn es über den Zielmagneten fährt. Eine Anordnung, die zu funktionieren scheint: Sensor mit dem <b>schwarzen Teil nach unten</b> und Magnet mit dem <b>weißen Punkt nach oben</b>, zum Auto; bei manchen Magneten sitzen beide Punkte aber auf derselben Seite. Das Handbuch sagt: <b>Südpol</b> nach oben, unter der Bahn auf der linken Seite der Spur. Kommen keine Runden an, dreh zuerst den Magneten um. Details: <a href='../guida-oxigen/#calamite'>oXigen-Kurzanleitung, „Magnete in der Bahn“</a>."
  },
  notActBanner:{
    it:"⚠️ Questo dongle <b>non è attivato</b>: risponde <code>ACTIVENOT</code> e la radio di gara resta spenta, quindi qui non si può fare niente. L'attivazione si fa dal <a href=\"../o2-bootloader/\">configuratore dongle</a> (premi prima Disconnetti: la porta la può usare una pagina alla volta).",
    en:"⚠️ This dongle is <b>not activated</b>: it answers <code>ACTIVENOT</code> and the race radio stays off, so nothing can be done here. Activation is done from the <a href=\"../o2-bootloader/\">dongle configurator</a> (press Disconnect first: only one page at a time can use the port).",
    es:"⚠️ Este dongle <b>no está activado</b>: responde <code>ACTIVENOT</code> y la radio de carrera queda apagada, así que aquí no se puede hacer nada. La activación se hace desde el <a href=\"../o2-bootloader/\">configurador del dongle</a> (pulsa antes Desconectar: el puerto solo lo puede usar una página a la vez).",
    fr:"⚠️ Ce dongle <b>n'est pas activé</b> : il répond <code>ACTIVENOT</code> et la radio de course reste éteinte, donc on ne peut rien faire ici. L'activation se fait depuis le <a href=\"../o2-bootloader/\">configurateur du dongle</a> (appuie d'abord sur Déconnecter : le port ne peut servir qu'à une page à la fois).",
    de:"⚠️ Dieser Dongle ist <b>nicht aktiviert</b>: Er antwortet <code>ACTIVENOT</code> und der Rennfunk bleibt aus, hier lässt sich also nichts machen. Die Aktivierung erfolgt im <a href=\"../o2-bootloader/\">Dongle-Konfigurator</a> (drücke vorher Trennen: Den Port kann immer nur eine Seite gleichzeitig nutzen)."
  },
  noVerBanner:{
    it:"⚠️ Il dongle <b>non ha risposto alla richiesta di versione</b> entro un secondo, e senza quella risposta non si avvia la radio. Succede quando la porta viene riaperta senza staccare il dongle: resta agganciato alla sessione precedente e ignora un nuovo avvio. Premi Disconnetti, <b>stacca e riattacca il dongle</b>, poi Connetti (in alternativa, il reset del <a href=\"../o2-bootloader/\">configuratore dongle</a>).",
    en:"⚠️ The dongle <b>did not answer the version request</b> within one second, and without that answer the radio does not start. It happens when the port is reopened without unplugging the dongle: it stays locked to the previous session and ignores a new start. Press Disconnect, <b>unplug and replug the dongle</b>, then Connect (or use the reset in the <a href=\"../o2-bootloader/\">dongle configurator</a>).",
    es:"⚠️ El dongle <b>no ha respondido a la petición de versión</b> en un segundo, y sin esa respuesta la radio no arranca. Pasa cuando el puerto se reabre sin desenchufar el dongle: sigue enganchado a la sesión anterior e ignora un nuevo arranque. Pulsa Desconectar, <b>desenchufa y vuelve a enchufar el dongle</b> y luego Conectar (o usa el reset del <a href=\"../o2-bootloader/\">configurador del dongle</a>).",
    fr:"⚠️ Le dongle <b>n'a pas répondu à la demande de version</b> en moins d'une seconde, et sans cette réponse la radio ne démarre pas. Cela arrive quand le port est rouvert sans débrancher le dongle : il reste accroché à la session précédente et ignore un nouveau démarrage. Appuie sur Déconnecter, <b>débranche et rebranche le dongle</b>, puis sur Connecter (ou bien utilise la réinitialisation du <a href=\"../o2-bootloader/\">configurateur du dongle</a>).",
    de:"⚠️ Der Dongle <b>hat nicht innerhalb einer Sekunde auf die Versionsabfrage geantwortet</b>, und ohne diese Antwort startet der Funk nicht. Das passiert, wenn der Port wieder geöffnet wird, ohne den Dongle abzuziehen: Er hängt noch an der vorherigen Sitzung und ignoriert einen neuen Start. Drücke Trennen, <b>zieh den Dongle ab und steck ihn wieder ein</b>, dann Verbinden (oder nutze den Reset im <a href=\"../o2-bootloader/\">Dongle-Konfigurator</a>)."
  },
  hsWait:{it:"attendo la versione…",en:"waiting for the version…",es:"esperando la versión…",fr:"en attente de la version…",de:"warte auf die Version…"},
  hsSynced:{it:"dongle v{v} · agganciato",en:"dongle v{v} · locked",es:"dongle v{v} · enganchado",fr:"dongle v{v} · synchronisé",de:"Dongle v{v} · synchronisiert"},
  hsNoVer:{it:"nessuna risposta",en:"no answer",es:"sin respuesta",fr:"aucune réponse",de:"keine Antwort"},
  hsNotAct:{it:"dongle non attivato",en:"dongle not activated",es:"dongle no activado",fr:"dongle non activé",de:"Dongle nicht aktiviert"},
  lapDiscStop:{it:"scartato: arrivato in Stop",en:"dropped: arrived during Stop",es:"descartada: llegó en Stop",fr:"écarté : arrivé en Stop",de:"verworfen: bei Stop angekommen"},
  lapDiscPause:{it:"scartato: arrivato in Pausa",en:"dropped: arrived during Pause",es:"descartada: llegó en Pausa",fr:"écarté : arrivé en Pause",de:"verworfen: bei Pause angekommen"},
  lapDiscResume:{it:"scartato: fatto in pausa, arrivato alla ripresa",en:"dropped: made during the pause, arrived on resume",es:"descartada: hecha en pausa, llegó al reanudar",fr:"écarté : fait pendant la pause, arrivé à la reprise",de:"verworfen: in der Pause gefahren, beim Weiterfahren angekommen"},
  lblFactor:{it:"Conteggi al secondo",en:"Counts per second",es:"Cuentas por segundo",fr:"Ticks par seconde",de:"Ticks pro Sekunde"},
  logLost:{it:"[la porta si è chiusa da sola: dongle staccato?]",en:"[the port closed by itself: dongle unplugged?]",es:"[el puerto se cerró solo: ¿dongle desenchufado?]",fr:"[le port s'est fermé tout seul : dongle débranché ?]",de:"[der Port hat sich von selbst geschlossen: Dongle abgezogen?]"},
  logViaUsb:{
    it:"[via WebUSB: la pagina fa da driver del dongle, come serve su Android]",
    en:"[via WebUSB: the page acts as the dongle's driver, as needed on Android]",
    es:"[vía WebUSB: la página hace de driver del dongle, como hace falta en Android]",
    fr:"[via WebUSB : la page fait office de pilote du dongle, comme il le faut sur Android]",
    de:"[über WebUSB: Die Seite ist selbst der Treiber des Dongles, wie auf Android nötig]"
  },
  logDtr:{it:"[DTR non impostato: {e}]",en:"[DTR not set: {e}]",es:"[DTR no activado: {e}]",fr:"[DTR non activé : {e}]",de:"[DTR nicht gesetzt: {e}]"},
  logVer:{it:"versione dongle {v} (la lettera, per esempio la «b» di 4.15b, non viene trasmessa)",en:"dongle version {v} (the letter, e.g. the “b” in 4.15b, is not transmitted)",es:"versión del dongle {v} (la letra, por ejemplo la «b» de 4.15b, no se transmite)",fr:"version du dongle {v} (la lettre, par exemple le « b » de 4.15b, n'est pas transmise)",de:"Dongle-Version {v} (der Buchstabe, etwa das „b“ in 4.15b, wird nicht übertragen)"},
  logSync:{it:"frame di aggancio inviato",en:"lock-on frame sent",es:"trama de enganche enviada",fr:"trame de synchronisation envoyée",de:"Synchronisations-Frame gesendet"},
  logNotAct:{it:"il dongle risponde ACTIVENOT: non è attivato",en:"the dongle answers ACTIVENOT: it is not activated",es:"el dongle responde ACTIVENOT: no está activado",fr:"le dongle répond ACTIVENOT : il n'est pas activé",de:"der Dongle antwortet ACTIVENOT: Er ist nicht aktiviert"},
  logShortVer:{it:"versione {v} da dongle non attivato",en:"version {v} from a dongle that is not activated",es:"versión {v} de un dongle no activado",fr:"version {v} d'un dongle non activé",de:"Version {v} von einem nicht aktivierten Dongle"},
  logNoVer:{it:"nessuna versione entro 1 s",en:"no version within 1 s",es:"ninguna versión en 1 s",fr:"aucune version en 1 s",de:"keine Version innerhalb von 1 s"},
  logStopOnDisc:{it:"Stop inviato prima di chiudere: il dongle non ha timeout",en:"Stop sent before closing: the dongle has no timeout",es:"Stop enviado antes de cerrar: el dongle no tiene timeout",fr:"Stop envoyé avant de fermer : le dongle n'a pas de délai d'expiration",de:"Stop vor dem Schließen gesendet: Der Dongle hat kein Timeout"},
  /* Il controller in Stop e in Pausa frena e nei dati manda potenza 0: se dopo
     un secondo e mezzo ne manda ancora, lo stato non gli è arrivato. Il modulo
     Power Amplifier invece riporta il grilletto anche da fermo, e il PC non può
     sapere se un controller ce l'ha: per questo l'avviso lo dice. */
  logNotHalted:{
    it:"controller {id}: a 1,5 s da Stop o Pausa manda ancora potenza ({p}), quindi non sta fermando l'auto (in Stop e in Pausa frena e manda 0). Lo stato non gli è arrivato? (Con il modulo Power Amplifier nell'SCP-3 questo dato segue il grilletto anche da fermo, e allora non vuol dire niente.)",
    en:"controller {id}: 1.5 s after Stop or Pause it still reports power ({p}), so it is not stopping the car (in Stop and Pause it brakes and reports 0). Did the state not reach it? (With the Power Amplifier module in the SCP-3 this value follows the trigger even when halted, and then it means nothing.)",
    es:"mando {id}: 1,5 s después de Stop o Pausa todavía envía potencia ({p}), así que no está parando el coche (en Stop y en Pausa frena y envía 0). ¿No le ha llegado el estado? (Con el módulo Power Amplifier en el SCP-3 este dato sigue al gatillo también parado, y entonces no significa nada.)",
    fr:"manette {id} : 1,5 s après Stop ou Pause, elle envoie encore de la puissance ({p}), donc elle n'arrête pas la voiture (en Stop et en Pause elle freine et envoie 0). L'état ne lui est-il pas parvenu ? (Avec le module Power Amplifier dans la SCP-3, cette valeur suit la gâchette même à l'arrêt, et alors elle ne veut rien dire.)",
    de:"Handregler {id}: 1,5 s nach Stop oder Pause meldet er noch Leistung ({p}), hält das Auto also nicht an (bei Stop und Pause bremst er und meldet 0). Ist der Zustand nicht bei ihm angekommen? (Mit dem Power-Amplifier-Modul im SCP-3 folgt dieser Wert auch im Stand dem Gasdrücker und bedeutet dann nichts.)"
  },
  logUnknown:{it:"messaggio non riconosciuto ({n} byte): {hex}",en:"unrecognised message ({n} bytes): {hex}",es:"mensaje no reconocido ({n} bytes): {hex}",fr:"message non reconnu ({n} octets) : {hex}",de:"unbekannte Nachricht ({n} Byte): {hex}"},
  logToken:{it:"risposta testuale: {s}",en:"text answer: {s}",es:"respuesta de texto: {s}",fr:"réponse texte : {s}",de:"Textantwort: {s}"},
  logTooLong:{it:"scrittura di {n} byte rifiutata: il dongle ne accetta al massimo 32",en:"write of {n} bytes refused: the dongle accepts at most 32",es:"escritura de {n} bytes rechazada: el dongle acepta como máximo 32",fr:"écriture de {n} octets refusée : le dongle en accepte 32 au maximum",de:"Schreiben von {n} Byte abgelehnt: Der Dongle akzeptiert höchstens 32"},
  /* Errore di scrittura o di apertura, nel registro. */
  logErr:{it:"[errore: {e}]",en:"[error: {e}]",es:"[error: {e}]",fr:"[erreur: {e}]",de:"[Fehler: {e}]"}
};

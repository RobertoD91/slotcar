# CLAUDE.md — memoria di progetto (slotcar)

Repo **pubblica** con le web app per slot car digitali, pubblicate su GitHub Pages.
**Questa repo è la sorgente di tutto**: niente è più una copia, non c'è nessuna
sincronizzazione da fare e nessuna patch da riapplicare. Si modifica direttamente qui.
L'utente è italiano: **rispondere in italiano**.

---

## ⭐ TODO

### In carico all'utente

> ⭐ **Questa è LA lista, e va stampata in fondo a OGNI risposta.** Richiesta esplicita
> dell'utente. Sta qui e non in un file a parte perché `CLAUDE.md` si carica da solo ad ogni
> sessione: una lista che vive solo nella conversazione si perde alla prima compressione del
> contesto — ed è già successo, con due voci sulle app oXigen sparite per strada.
> Regole: quando l'utente conferma una prova, la voce si **sposta** in «Fatto» (non si
> cancella); quando ne nasce una nuova, si **aggiunge qui subito**, nello stesso commit del
> codice che l'ha resa necessaria.

**Cronometro 0.11.0 e sito 2.52.0: le due viste** (02/01/2027, cronometro **0.11.0**. È il
riordino che hai approvato il 02/01/2027 sulle tavole: «Mi trovo con tutto quello che hai
detto, approvo le tavole». ⚠️ Provato solo coi test, in Chromium: su Safari (iPhone, iPad) e
in pista non l'ha ancora visto nessuno. Le regole di gara, il motore e i sistemi non sono
cambiati di una riga)
- [ ] ⭐ **Le due viste, passo per passo** (prima con la simulazione, che va su ogni
      dispositivo; poi con oXigen da computer). La pagina ora ha due viste: il **tabellone**
      (striscia, classifica, comandi) e le **impostazioni** (⚙ in alto a destra), in cinque
      sezioni: Pista, Gara, Guidatori, Voce e suoni, Registro e informazioni.
      1. **A pista scollegata** (telefono, iPad nei due versi, computer): apri il cronometro.
         Al posto della classifica vuota c'è «Per cominciare», in tre passi, e sotto com'è
         impostata la gara. Tocca «Cambia», o una riga del riassunto: deve aprire la sezione
         giusta delle impostazioni. Torna e premi il «Connetti» dell'invito: deve collegare
         (con la simulazione compare subito la classifica; con oXigen la finestra delle
         porte, come sempre). Sul telefono in orizzontale il riassunto scorre dentro
         l'invito: dimmi se si legge.
      2. **Il giro delle impostazioni**: ⚙. Sul telefono compare prima l'elenco delle cinque
         sezioni, ognuna con una riga che dice cosa c'è scelto, poi la sezione, con «←
         Impostazioni»; sull'iPad (anche in verticale) e sul computer elenco a sinistra e
         sezione a destra. Lingua e tema sono in alto in questa vista, non più sul
         tabellone: cambiali. «← Tabellone» riporta al tabellone. Prova anche il **tasto
         indietro** del browser e il gesto dell'iPad (devono fare lo stesso), e una
         **ricarica** stando in una sezione: deve restare lì.
      3. **Dove sono finite le cose**: i guidatori si aggiungono, si tolgono e si rinominano
         solo in «Guidatori» (sul tabellone un nome non si tocca più); il registro, con
         «Copia» e «Scarica», e il CSV stanno in «Registro e informazioni» (il CSV non è più
         nella barra dei comandi), con la versione e la nota legale; il semaforo si sceglie
         in «Gara», le altre opzioni della pista in «Pista» (per oXigen «A fine gara» e «Fra
         le manche» sono lì, fra le avanzate). Ti manca qualcosa a portata di mano sul
         tabellone?
      4. **In gara** (simulazione, GP a giri): «Via!», poi ⚙. In cima alle impostazioni c'è
         una riga che resta attaccata in alto anche scorrendo: lo stato («In gara», verde),
         il tempo, quanto manca, «Pausa», «Stop» e «Torna al tabellone». Premi «Pausa» e
         «Riprendi» da lì; rinomina un guidatore mentre le auto girano (lettera per lettera,
         senza dover ritoccare il campo); cambia lingua. Torna al tabellone: i numeri
         devono essere **grandi come prima**, senza un salto. Poi di nuovo ⚙ e «Stop» dalla
         riga: la gara si chiude, la riga sparisce, e tornando c'è la classifica finale.
      5. **Il semaforo visto dalle impostazioni**: «Via!» e subito ⚙, mentre le luci si
         accendono: la riga dice «Pronti…» e quante luci sono accese, i bip si sentono, al
         verde diventa «In gara». La vista non deve mai cambiare da sola. Rifallo, e premi
         «Stop» dalla riga durante le luci: la partenza si annulla, e in alto compare
         «Partenza annullata.».
      6. **Fra le manche** (gara a manche, 2 manche da 1 minuto, con la simulazione): stando
         nelle impostazioni aspetta lo scadere. La riga passa a «Intervallo», col conto verso
         la manche dopo; «Stop» c'è e «Pausa» no; «Stop» chiede conferma come sul tabellone.
         Poi, a metà di una manche e sempre dalle impostazioni, blocca lo schermo (o cambia
         app) e torna: la riga dice «In pausa», con «Riprendi» e sotto il perché; in alto
         non deve comparire nessun avviso sopra la riga.
      7. **Con oXigen, da computer**: scegli oXigen in «Pista» (sotto il sistema la targhetta
         verde e «Perché il dongle veda il controller»), poi «Connetti»: dall'invito, dalla
         barra del tabellone o da «Pista», è lo stesso pulsante. In gara, stando nelle
         impostazioni, stacca il dongle: la gara è «Interrotta», la riga se ne va, in alto
         compare per qualche secondo «Il collegamento con la pista è caduto.», e nell'elenco,
         accanto a «Pista», lo stato dice che il dongle è staccato. Tornando al tabellone
         resta la classifica, con «Connetti» di nuovo premibile.
      8. **Due tocchi di fila**: nelle impostazioni, a gara in corso, tocca due volte di
         seguito «← Tabellone» (sta dove, sul tabellone, c'è «← Slot Car Web Tools»): devi
         restare sul tabellone, non uscire dal cronometro. Lo stesso su ⚙: il secondo tocco
         non deve cambiare il tema né aprire il menu della lingua. Col dito, su telefono e
         iPad, è la prova che conta: qui è provato solo col puntatore finto dei test.
      9. **Telefono in orizzontale** (un iPhone SE o 8, o un Android stretto), fra le manche,
         meglio se con la fascia «Aggiorna» a video: «Stop» deve restare raggiungibile in
         basso; se la pagina non sta nello schermo si scorre, e la barra dei comandi resta
         attaccata in fondo. Con 10 guidatori sul telefono la classifica scorre nel suo
         riquadro, sopra i comandi (a 320×568 si vedono tre o quattro righe): dimmi se ti
         va bene così.
      10. **Tastiera** (computer): Tab, Invio ed Esc. Esc fuori da un campo riporta al
         tabellone; dopo ⚙ o «← Tabellone» il fuoco è sul titolo di quello che è comparso;
         risalendo coi campi (Maiusc+Tab) a gara in corso nessun campo deve finire sotto la
         riga della gara.
      11. **Safari su iPhone e iPad**: guarda che il tabellone stia nello schermo con le
         barre di Safari aperte, che la riga della gara resti attaccata in alto scorrendo le
         impostazioni, e che entrando in un campo (un nome) la pagina non si ingrandisca.
      12. **Il tasto «Aggiorna»**: chi ha aperta la 0.10.3 vede la fascia «Nuova versione
         disponibile»; «Aggiorna» deve portare alla 0.11.0 (la versione si legge in ⚙ →
         «Registro e informazioni»). ⚠️ Sull'iPad servito dal dispositivo collegato via USB
         le due viste arrivano quando gli carichi le pagine nuove.
- [ ] **Da decidere: le due viste** (quello che ho lasciato com'era, o che ho scelto io):
      a. **Uscire dal cronometro a gara in corso**: un tocco su «← Slot Car Web Tools» esce
         senza chiedere niente, com'è sempre stato, e la gara a video si perde. Da questa
         versione un secondo tocco nello stesso punto entro 0,7 s da «← Tabellone» non vale;
         un tocco dato dopo sì. Vuoi una conferma («C'è una gara in corso: esco?») quando la
         gara è aperta?
      b. **Due cose che dalle impostazioni non si leggono**: fra le manche «Lascia le auto
         dove si sono fermate…» (sta sotto la classifica, sul tabellone); e sul telefono,
         dentro una sezione, passati i dodici secondi dell'avviso niente dice più che il
         collegamento è caduto (lo dicono l'elenco, la sezione «Pista» e il tabellone). Le
         vuoi nella riga in cima alle impostazioni? La riga diventerebbe più alta.
      c. **La versione nel piè** è scritta «Versione 0.11.0» (prima «v0.10.3»).
      d. **Le misure del tabellone**: la riga in alto sul telefono è scesa da 70 a 44 px, e
         lì la classifica ha più spazio: su 112 casi confrontati con la 0.10.3 i numeri sono
         identici in 107 e più grandi in 5 (da 2 a 7 px; in due cambia la disposizione, da
         una riga a due: 667×375 con 2 auto nella gara a manche). Venivano così dalla bozza
         che hai approvato.
      e. **Sul telefono in verticale la riga della gara ha una riga in più** (quanto manca
         e quale manche stanno sotto stato e tempo): accanto non ci stavano, e il numero
         della manche finiva coi puntini. L'ho deciso io.

**Cronometro 0.10.3 e sito 2.51.0: con oXigen, i giri attorno a Pausa, Stop e scadere**
(02/01/2027, cronometro **0.10.3**, `chron02` 1.9.3. Viene dalla tua prova del 01/01/2027 con
la gara a manche: l'auto ferma poco prima del traguardo, «non mi sembra abbia preso il giro».
⚠️ Tutto quello che c'è qui è provato solo coi test, contro una pista finta che tiene i tempi
di auto, controller e dongle come li abbiamo letti dal loro comportamento: **in pista non è
ancora misurato niente**)
- [ ] ⭐ **Cosa è cambiato, in breve** (le prove coi passi: per la gara a manche i punti 1-4
      della voce «La gara a manche», più sotto; per il GP la voce qui sotto):
      - il registro che hai mandato dice che quel giro il sistema **l'aveva preso** («auto 2:
        giro 1, 174 conteggi = 1.75 s» subito dopo il GARA della seconda manche, senza la riga
        sul primo dato dopo il via), e rigiocato nella pagina dà i giri della manche da 0 a 1.
        Ma a video «ultimo giro» restava col tempo dell'ultimo giro della manche prima, e il
        lampo si accendeva su quella cella, uguale a prima. Che tu abbia guardato quello è
        un'ipotesi: non hai detto cosa hai letto. Ora un passaggio contato senza tempo accende
        la cella dei **giri**, «ultimo giro» dice «—» con «senza tempo», e il registro scrive
        «primo passaggio della manche N: conta come giro 1 della manche…»;
      - **fra le manche le auto restano in Pausa, non più in Stop** (opzione avanzata di
        oXigen «Fra le manche»: «Pausa fino al verde», di serie; «Stop (come prima)» è il
        ripiego). Con lo Stop ci sono due finestre che dal computer non si vedono: dopo il
        verde il controller non conta un passaggio fatto entro circa mezzo secondo, e allo
        Stop si perde il passaggio degli ultimi decimi. In Pausa il controller frena e
        continua a contare. Contro la pista finta, con lo Stop si perdevano 178 passaggi su
        903 fra quelli fatti nei primi tre secondi dopo il verde; con la Pausa nessuno;
      - **il primo giro dopo «Riprendi» conta ma non ha tempo** (anche nel GP e in pratica):
        il controller in pausa non ferma il suo cronometro del giro, e quel tempo conteneva la
        sosta (26 s per un giro da 4, nel tuo registro);
      - **il giro chiuso poco prima di una Pausa** ora arriva al cronometro a «Riprendi», col
        suo tempo (prima ricompariva col giro dopo, senza tempo; nella gara a manche poteva
        perdersi), e la tolleranza dopo la Pausa è di 1 s (era 0,6 s);
      - **nella gara a manche, il passaggio in frenata** (un'auto che taglia il traguardo
        mentre si ferma) conta anche se il dato arriva dopo il secondo di tolleranza, fino a
        2 s: dopo lo scadere col primo passaggio della manche dopo, dopo una Pausa a metà
        manche a «Riprendi». Nel GP e in pratica no: lì è una scelta tua («Da decidere»).
- [ ] ⭐ **GP e pratica con oXigen: i giri attorno alla Pausa, e il via dalla griglia** (da
      computer, col dongle; le righe fra «» sono quelle del registro, in ⚙ → «Registro e
      informazioni»):
      1. **Il giro dopo «Riprendi» conta ma non ha tempo**: GP, tre o quattro giri, «Pausa»,
         aspetta una ventina di secondi, «Riprendi», fai un giro. Sul tabellone i giri salgono
         di uno e la cella dei giri si accende, «ultimo giro» dice «—» con «senza tempo», e il
         migliore resta quello di prima (niente giro da 26 secondi). Nel registro: «auto N:
         giro K, C conteggi: conta, ma senza tempo (è il primo giro dopo una pausa: il
         controller non ferma il suo cronometro, e i conteggi contengono la sosta)». Il giro
         dopo ha di nuovo il suo tempo. La voce quel giro non lo annuncia. Con due auto: vale
         per ognuna, al suo primo giro dopo la ripresa.
      2. **Il giro chiuso poco prima della Pausa**: premi «Pausa» entro mezzo secondo da un
         passaggio sul traguardo. In pausa il tabellone resta com'era, e nel registro compare
         «auto N: il giro K è arrivato con la gara in pausa: il cronometro lo conta alla
         ripresa». A «Riprendi» il giro c'è subito, col suo tempo, senza aspettare il
         passaggio dopo. (Se dopo la Pausa premi «Stop» invece di «Riprendi», quel giro non
         entra in classifica: la gara è chiusa. Era così anche prima.)
      3. **Pausa e subito Riprendi** (un doppio tocco, meno di un secondo) poco dopo un
         passaggio: il giro deve contare, col suo tempo. Prima poteva uscire «giro scartato:
         fatto in pausa, arrivato alla ripresa».
      4. **Un'auto spostata a mano in pausa**: dopo almeno tre secondi di pausa falle passare
         il traguardo a mano. Nel registro «giro scartato: arrivato in Pausa», e a «Riprendi»
         quel giro non compare.
      5. ⭐ **Il via dalla griglia** (GP, pratica e la prima manche: lì il via resta Stop, luci,
         Gara). Dopo uno Stop il controller riparte da zero, e **un passaggio fatto entro
         circa mezzo secondo dal verde non lo conta** (fino a ~0,8 s se il verde gli arriva
         tardi): al computer quel passaggio non arriva, e la pagina non lo può vedere né
         rimediare. Riguarda chi è schierato a ridosso della linea. Prova: un'auto a 20 cm dal
         traguardo e una un metro dietro, «Via!»; dimmi se il primo passaggio della prima conta
         (giri «1» e «auto N: giro 1…» nel registro) oppure no. Se non conta, in gara le auto
         vanno schierate tutte oltre la linea, o tutte ben prima.
      6. Col dongle che si presenta come v4.15, coi giri molto regolari: se dopo «Riprendi»
         compare «auto N: giro K… (il dongle lo consegna alla ripresa con lo stesso tempo del
         giro prima: lo tratteneva dalla pausa e non si poteva vedere; è un giro vero, e
         conta)», annotalo: è un giro chiuso a cavallo della Pausa, che prima andava perso. Se
         invece compare per un'auto che hai spostato a mano in pausa, dimmelo subito.
- [ ] **Da decidere: i giri attorno alla Pausa con oXigen** (le scelte prese da me in questa
      versione, e quello che ho lasciato com'era perché tocca a te):
      a. **Il passaggio in frenata dopo una Pausa, nel GP e in pratica** (lasciato com'era).
         Se un'auto taglia il traguardo mentre frena dopo «Pausa» e il dato arriva più di un
         secondo dopo la Pausa, il giro è scartato («arrivato in Pausa»): l'auto resta oltre la
         linea con un giro in meno. Contro la pista finta succede a un passaggio su tre o
         quattro fatto 0,2 s dopo la Pausa, e a quasi tutti da 0,4 s in poi. Nella gara a
         manche, da questa versione, quel giro conta (fino a 2 s dalla Pausa). Vuoi la stessa
         regola anche nel GP e in pratica? Il rischio è contare un'auto spostata a mano entro
         due secondi dalla Pausa.
      b. **Fra le manche la Pausa, di serie**, con lo Stop come ripiego: l'ho scelto io, sui
         fatti letti; si conferma in pista (punti 1-3 della voce «La gara a manche»). Se in
         pista la Pausa non regge, il ripiego diventa la scelta di serie.
      c. **Il passaggio in frenata dopo lo scadere**, arrivato oltre il secondo di tolleranza
         (entro 2 s): conta col primo passaggio della manche dopo, che vale due giri. Il
         totale è quello vero, ma il giro finisce nella manche dopo invece che in quella
         scaduta. Ti va bene, o lo vuoi nella manche scaduta (vorrebbe dire tenerla aperta due
         secondi invece di uno)?
      d. **Quello che resta scoperto**, e che non so chiudere dal computer:
         - all'**ultima manche** non c'è una manche dopo: il passaggio in frenata arrivato
           oltre il secondo non si conta (resta la frazione stimata), e col dongle v4.15 un
           giro chiuso nell'ultimo secondo con lo stesso tempo al centesimo del giro prima
           non si vede (nelle manche prima esce al verde e conta; qui dopo c'è lo Stop). È
           una stima, dalla pista finta: con sei auto dai giri molto regolari, nell'ordine di
           una gara su venti, per un giro;
         - un'auto **spostata a mano** sul traguardo negli ultimi due o tre decimi prima del
           verde conta come giro 1 della manche: dal computer non si distingue da un
           passaggio vero;
         - **Pausa e poi Stop**: il giro arrivato in pausa non entra in classifica (punto 2
           qui sopra).

**Cronometro 0.10.2 e sito 2.50.0: il tasto «Aggiorna» e il dongle staccato** (01/01/2027,
cronometro **0.10.2**, contagiri DS200/DS300 1.7.7, `o2-bootloader` 2.1.1, `chron02` 1.9.2, e un
passo di versione per tutte le altre pagine, perché tutte caricano la fascia nuova; provati solo
coi test. Sono i due difetti che hai trovato il 01/01/2027; le tue prove di quel giorno sono in
«Fatto»)
- [ ] ⭐ **Il tasto «Aggiorna» col suo riscontro** (`web/aggiorna.js`, uno per tutto il sito).
      Il 01/01/2027 nel cronometro il tasto della fascia «Nuova versione disponibile» non dava
      nessun riscontro («l'utente pensa che sia bloccato»): per cinque secondi a video non
      cambiava niente. ⚠️ Il tasto nuovo lo vedi **alla prima pubblicazione dopo questa**: chi
      ha aperta la versione di prima fa ancora un aggiornamento col tasto vecchio, ed è
      quell'aggiornamento a portare il tasto nuovo. *02/01/2027*: quella pubblicazione è la
      0.10.3 (sito 2.51.0): se avevi già aperto la 0.10.2, la fascia che compare adesso ha il
      tasto nuovo, ed è il momento di provarlo. Quando compare la fascia:
      1. **Cronometro e contagiri DS200/DS300, da computer**: premi «Aggiorna». Subito il
         pulsante si spegne, con un segno che gira, e sotto compare una riga: «Cerco la
         versione nuova…», poi «Scarico la versione nuova…» col conto dei file («12 file su
         26») e la barra, poi «Versione nuova scaricata: la attivo…» e «Ricarico la pagina…».
         La pagina si ricarica una volta sola, nel piè c'è la versione nuova (nel cronometro
         il piè sta in ⚙ → «Registro e informazioni») e la fascia non c'è più. Spesso la versione nuova è già arrivata da sola (il browser la cerca quando
         riapre la pagina): allora la ricarica è immediata, ed è giusto. Dimmi se il riscontro
         basta o se lo vuoi diverso.
      2. **Le altre pagine** (indice, configuratori, debug del dongle, Ninco, guida):
         «Aggiorna» spegne il pulsante, la riga dice «Ricarico la pagina…», e arriva la pagina
         nuova.
      3. **Senza rete, o con la rete lenta**: a fascia già comparsa metti la modalità aereo e
         premi «Aggiorna» nel cronometro. Deve comparire un messaggio («Non riesco a
         raggiungere il sito…») e il pulsante deve tornare premibile come «Riprova»; la pagina
         resta quella di prima e funziona. (Se invece la versione nuova era già arrivata da
         sola prima della modalità aereo, la pagina nuova compare subito: è giusto anche così.) Mai un pulsante spento per sempre, mai una ricarica
         sulla pagina vecchia con la fascia di nuovo accesa. Rimessa la rete, «Riprova» deve
         portare la versione nuova. Se subito dopo una pubblicazione leggi «La versione nuova è
         annunciata, ma il sito non la dà ancora», aspetta qualche minuto e riprova; se resta,
         dimmelo.
      4. **iPad e iPhone (Safari)**: il tasto è provato solo in Chromium. Guarda se le fasi
         compaiono, se la pagina arriva alla versione nuova al primo tocco, e se capita un «il
         sito non la dà ancora» che al secondo tocco sparisce (annotalo: la pagina aspetta un
         secondo che il browser annunci lo scaricamento, per un caso che in Chromium non
         succede e che altrove non abbiamo potuto provare). Sull'iPad servito dal dispositivo
         collegato via USB non c'è una copia da rinnovare: lì «Aggiorna» ricarica subito.
      5. Cambia lingua mentre scarica: la riga passa alla lingua nuova restando com'è
         (pulsante spento, stessa fase).
- [ ] ⭐ **Il dongle staccato nel configuratore** (`o2-bootloader` 2.1.1, `chron02` 1.9.2). Il
      01/01/2027, staccando il dongle, la pagina non se ne accorgeva e andava premuto prima
      «Disconnetti». La causa è vista coi test, con un dongle simulato che si stacca come fa
      Chrome (su Chrome vero la correzione non è ancora provata): ogni caduta della porta
      passava per un riavvio del dongle, e la pagina lo aspettava dieci secondi con «Connetti»
      spento. Ora una caduta che la pagina non ha chiesto è uno stacco. Prove, su Chrome da
      computer col dongle vero:
      1. **Da fermo**: «Connetti dongle», poi stacca il dongle. Entro un secondo la targhetta
         deve dire «dongle staccato» (rossa), sotto i pulsanti una riga dice cosa è successo,
         «Connetti dongle» è acceso e «Disconnetti» spento, senza premere niente.
      2. **Riattaccalo**: la pagina **non** deve riaprirlo da sola. «Connetti dongle» lo
         riapre, l'avviso sparisce, e il boot funziona.
      3. **In boot** (sul dongle, poi su un SCP-3): stacca. Come sopra, e i valori letti dal
         dispositivo spariscono coi comandi spenti.
      4. **A metà lettura**: in boot su un SCP-3 premi «Rileggi tutto» e stacca subito: la
         lettura dice di essersi interrotta e la pagina torna libera.
      5. **Il riavvio chiesto dalla pagina resta un riavvio**: entra in boot ed esci dal boot
         qualche volta: la pagina deve ritrovare il dongle da sola, come prima («riapro la
         porta…», poi BOOTOK). Durante «riapro la porta…» «Disconnetti» è acceso e annulla
         l'attesa. ⚠️ Se il dongle ci mette più di 3 s a cadere dopo STOPBOOT (o più di 2,5 s
         dopo un BOOT senza risposta), la pagina ora lo prende per uno stacco: se vedi «dongle
         staccato» dopo un boot senza aver toccato il dongle, dimmelo, coi secondi.
      6. **Dopo «Aggiornamento firmware»** col dongle ufficiale («non è passato in modalità
         aggiornamento»): stacca il dongle. Deve restare solo «dongle staccato»: l'esito di
         prima sparisce da accanto al pulsante (resta nel registro). Nei 3 secondi subito dopo
         il tasto, invece, uno stacco a mano viene ancora preso per «passato in modalità
         aggiornamento»: da lì la pagina non li distingue.
      7. **Debug del dongle (`chron02`) e cronometro**: staccando il dongle tornavano già a
         «Connetti» da soli; ora la targhetta di `chron02` dice «dongle staccato», e nel
         registro la riga dello stacco deve comparire una volta sola.
      8. **Sul dispositivo che serve le pagine via USB**, quando gli carichi le pagine nuove:
         rifai un boot e un'uscita dal boot dal configuratore. La pagina deve ritrovare il
         dongle da sola dopo ogni riavvio che ha chiesto lei; se lì la porta cade senza che la
         pagina l'abbia chiesto, ora vale come stacco e va premuto «Connetti dongle».
      9. Su **Android** col cavo OTG (WebUSB), se ti capita: stacca e riattacca.

**Cronometro 0.10.1 e sito 2.48.0: le preferenze storte e il cambio di lingua** (30/12/2026,
cronometro **0.10.1**, contagiri DS200/DS300 1.7.6, configuratori auto 1.8.1, controller 1.9.1,
scambio 1.1.1, `o2-bootloader` 2.0.2, `chron02` 1.9.1; provati coi test, e il 01/01/2027 da te
il cambio di lingua col dongle oXigen su Chrome. Sono i due difetti trovati nella revisione
della 0.10.0, e quelli della stessa famiglia nelle altre pagine)
- [ ] ⭐ **Cambia lingua a sistema collegato, quello che resta**: *01/01/2027*: nel cronometro,
      col dongle oXigen agganciato, su Chrome da computer va («ok», vedi «Fatto»). Restano
      **l'iPad** («lo testo dopo») e il **DS200/DS300** collegato (non provato): cambia lingua
      dal selettore. Il pulsante in fondo deve dire «Disconnect», «Trennen»… (prima tornava
      «Connetti», e premerlo scollegava); premilo: deve scollegare e tornare «Connect». Con una
      gara in pausa «Riprendi» resta nella lingua nuova, e la riga di avviso in alto («Partenza
      annullata.», «Il sistema non è pronto…») si riscrive anche lei: di queste due non hai
      detto se le hai guardate.
- [ ] **Le altre pagine, cambiando lingua a metà**: nel contagiri DS200, coi frame che
      arrivano, il collegamento deve dire subito «arrivano i frame» nella lingua nuova (prima,
      per mezzo secondo, «nessun frame ricevuto»), il programma («gara a giri individuali») e la
      tabella dei campi si traducono, e a gara finita lo stato resta «🏆 Corsia N» (prima
      tornava «Fine gara»); anche la lista «Eventi» (le fasi del via, il giro veloce, il
      vincitore) si riscrive nella lingua nuova. Nei configuratori Bluetooth la tabella dei
      registri (la data di attivazione a parole, «nessuna risposta») si traduce; in
      `o2-bootloader` l'esito della console e, con un adattatore seriale in mezzo, l'avviso
      sulla porta («non è il VID/PID del dongle»); nel debug del dongle (`chron02`) l'esito di
      «Invia» e di «togli» sotto i comandi ai controller. Su ogni pagina col selettore di
      `i18n.js` il suo suggerimento è nella lingua nuova.
- [ ] **Configuratore scambio, ricollegandosi a un altro scambio** (1.1.1): «Disconnetti», poi
      «Connetti» su un secondo scambio (o sullo stesso dopo averlo spento). Tabella, nome,
      opzioni e informazioni devono ripartire vuoti e riempirsi con quelli dello scambio nuovo;
      prima restavano quelli del primo, e con uno scambio che non risponde a qualche registro
      «Scrivi nome e opzioni» li avrebbe scritti sul secondo. Prova anche Disconnetti e
      Connetti subito, mentre la lettura (o «Scrivi nome e opzioni») è ancora in corso: la
      sequenza di prima si ferma, e la lettura dello scambio nuovo riparte dalla versione.
- [ ] Se una tua preferenza del cronometro non c'è più, guarda il registro: una preferenza
      salvata storta (un campo che non ha la forma che la pagina ci scrive) ora vale come quella
      di serie, e il registro dice quale («preferenze salvate non valide (…)»), una volta sola.
      Prima la pagina poteva non partire affatto. Le preferenze buone restano tutte com'erano.
      Lo stesso nel database dei controller di `o2-bootloader`: una voce storta (in un file
      importato) si scarta lei sola, invece di far fallire l'importazione in silenzio.

**Cronometro 0.10.0: la serie a manche con la centralina DS200/DS300** (30/12/2026, cronometro
**0.10.0**, mai provata su hardware: solo coi test, con frame costruiti sul formato della
cattura vera, ogni frame tre volte. È quella del club del tuo amico; «se ci riusciamo bene, ma
non rompere il cronometro»: spenta, il cronometro è identico a prima, e lo provano i test)
- [ ] ⭐ **La serie al club, col DS300 a 6 corsie**, passo per passo:
      1. **Accenderla**: in «⚙ Impostazioni» scegli DS300 (o il ponte ESP32, se lo usi) nella
         sezione «Pista», metti i sei guidatori nei posti 1..6 nella sezione «Guidatori» (il
         posto è la corsia di PARTENZA: «Corsia 3» è chi parte in 3), poi nella sezione «Gara»
         il riquadro «Serie a manche»: spunta la casella. Corsie e manche di serie
         sono 6 e 6 (le dice il segnaposto dei due campi); il foglio sotto è il piano, la corsia
         di ognuno in ogni manche (chi parte in 1: C1, C3, C5, C6, C4, C2; chi parte in 4: C4,
         C2, C1, C3, C5, C6). È la rotazione del club?
      2. **Una manche a tempo** (il programma dei club): fai partire la gara dalla centralina.
         Alle luci, sotto la classifica, la riga «Manche 1: C1 … · C2 … · …», e sulla banda del
         semaforo «Manche 1 di 6». Durante la manche il tabellone è quello di sempre, con
         «Manche 1 di 6» nella striscia, accanto a quanto manca (al posto di «su 25»: il programma
         intero sta sulla banda delle luci). Se lo spazio manca sparisce prima «MANCANO», poi il
         valore si rimpicciolisce: il numero della manche resta sempre intero. Si legge a 2 m? A fine gara la voce dice «Gara
         finita» e poi «Fine manche 1 di 6: in testa alla serie …», e il tabellone passa alla
         classifica della serie: totale, i giri della manche con la sua corsia («31 C3»), «A fine
         serie» (la proiezione) e la **prossima corsia**, grande, con la striscia della riga del
         colore di quella corsia. Si legge a 2 m dove deve andare ognuno?
      3. **Manche 2, i nomi per corsia**: sul tabellone la corsia 3 deve avere il nome di chi
         partiva in 1, la 1 di chi partiva in 2; lo stesso a voce sui giri e nel giro veloce
         della striscia. Confronta i totali con la centralina e con le righe «finale corsia N»
         del registro, e guarda se la seconda gara **riconta da 1**: se la centralina non
         riconta a ogni gara, il conto non regge, dimmelo.
      4. **A7, gara annullata**: annulla una manche dalla centralina; in alto «Manche N
         annullata: si rifà con le stesse corsie», e alla partenza dopo la riga delle corsie dev'essere
         la stessa. ⭐ **Dopo l'annullo la centralina manda ancora passaggi?** Fai passare un'auto
         sul traguardo dopo A7: se nel registro compare «Giri dopo l'annullo della manche N: non
         contano», li manda (e la serie li ignora, come deve: prima uno di quei passaggi apriva una
         manche fantasma e faceva saltare la rotazione); dimmelo in tutti e due i casi. Poi rifai
         una partenza **senza** annullare: cosa manda la centralina (un A7,
         o solo un'altra fase 1)? Se nessuno aveva girato la manche resta quella; se qualcuno
         aveva già girato si chiude «da controllare», e si rimedia con «Scarta l'ultima manche».
      5. **Start & stop** dentro una manche: deve restare la stessa manche (nel riquadro «Manche
         N di 6 in corso»), coi giri che continuano.
      6. **Fine serie e settori**: dopo l'ultima manche la voce dice «Serie finita: in testa …»
         (a pari giri «… decidono i settori») e la classifica finale ha la colonna «Settore».
         Scrivi i settori nel foglio (colonna «Settore», 0–99): il totale diventa «152,47», a
         pari giri vince il settore più alto, e nella striscia «VINCE · 🏁 …» (a pari totale solo
         «🏁»). Se il club spareggia in un altro modo, dimmelo.
      7. **CSV**: «↓ CSV della serie» (in ⚙ → «Gara», in fondo al riquadro della serie; o il
         pulsante CSV di ⚙ → «Registro e informazioni») in un foglio di calcolo:
         una coppia giri/corsia per manche, il totale coi decimali della lingua, il settore, e in
         fondo le note («M2 da controllare», «M1 corretta a mano»).
      8. **Le correzioni**: un giro sbagliato si corregge nel foglio (✎); «Scarta l'ultima manche»
         e «Aggiungi una manche a mano» per una gara finita per sbaglio nella serie o una che la
         serie non ha visto. Stacca il cavo a metà manche e riattaccalo dopo la sua fine: la
         manche si chiude «da controllare» («~», con la ragione sotto la classifica). Dopo A4 la
         centralina manda ancora giri? Se compare a ogni manche «Giri dopo la fine della manche…»,
         dimmelo. Se ti ricolleghi quando la manche dopo è già avanti (ogni corsia con più giri di
         quella chiusa) la serie non la vede partire, e quando la centralina la chiude lo dice sotto la
         classifica, coi giri visti per corsia («La centralina ha chiuso una gara di cui la serie non
         ha visto la partenza…»): lì si usa «Aggiungi una manche a mano» e si scrivono i giri nel
         foglio. Non la conta da sola apposta: la stessa cosa la vedrebbe un'auto passata dopo la
         fine seguita da un A4 ripetuto. Se ti capita, dimmi se la riga è comparsa quando doveva.
      9. **La ricarica** a metà manche: la serie continua (i giri della centralina sono assoluti);
         il tabellone dal vivo resta a zero fino alla gara dopo, com'è sempre stato col DS a gara
         iniziata.
      10. **Telefono (320-360 px) e iPad col ponte**: la classifica della serie si legge (a 320 px
         la proiezione può sparire), il foglio scorre da solo di lato. ⚠️ Il sito e la pagina
         servita dal ponte hanno due memorie diverse: una serie cominciata su uno non si vede
         sull'altro. Spegnere la casella sospende la serie (non la cancella; riaccesa a serie in
         corso il riquadro chiede di controllare il numero della manche), «Nuova serie» la
         cancella.
      11. **Un guidatore tolto dalla rosa**: se ne togli uno prima della serie (e il piano nel foglio
         si aggiorna subito), la sua corsia di partenza resta di nessuno: sul tabellone, quando tocca
         a lei, si chiama «Corsia N», e se ci gira un'auto «Guidatore N», mai col nome di chi hai
         tolto.
      12. Le **scelte da confermare** sono in «Scelte già prese» («La serie della centralina»):
         i nomi letti dalla rosa, niente totale durante la manche, una manche senza giri che non
         esiste, l'ex aequo, le correzioni a mano, la voce.

**Cronometro 0.9.1: la voce in italiano e le opzioni che valgono subito** (30/12/2026,
cronometro **0.9.1**, contagiri DS200/DS300 1.7.5. Sono i due difetti che hai trovato sulla
0.9.0: il 01/01/2027 li hai riprovati su Chrome da computer, col dongle, e vanno, vedi «Fatto»;
qui sotto quello che resta)
- [ ] ⭐ **La voce resta italiana tornando sulla pagina, quello che resta**: *01/01/2027*: su
      Chrome da computer, ricaricata la pagina con la voce già accesa, la voce è italiana («ok
      funziona», vedi «Fatto»). Il difetto nasceva **quando la pagina si carica** con le voci
      già pronte (la voce si sceglieva una volta, a lingua non ancora decisa; ora a ogni frase).
      Restano:
      1. **l'iPad**: con 🔊 acceso dalla volta prima, apri il cronometro, vai su un'altra pagina
         del sito e torna (o ricarica la pagina), e senza toccare 🔊 fai una gara (o «Prova» nel
         riquadro «Voce e suoni»): la voce dev'essere italiana. ⚠️ Sull'iPad servito dal
         dispositivo collegato via USB la correzione arriva solo quando gli carichi le pagine
         nuove: fino ad allora si prova dal sito;
      2. **cambiando lingua dal selettore**: deve parlare nella lingua scelta, e una frase che
         aspettava la fine di un suono quando hai cambiato lingua non si deve sentire (si
         butta: sarebbe uscita col testo vecchio e la voce nuova);
      3. **il contagiri DS200**, tornando sulla pagina col «indietro» con 🔊 già spuntato;
      4. se la voce è ancora inglese, guarda il registro: se dice «voce: su questo dispositivo
         non c'è una voce per la lingua della pagina (it-IT)…» non è il difetto di prima, è il
         dispositivo che non ha voci italiane (si aggiungono nelle impostazioni del sistema
         operativo); dimmelo lo stesso.
- [ ] **La scelta del semaforo vale dalla gara subito dopo, quello che resta**: *01/01/2027*:
      con oXigen, scelto a dongle collegato, il semaforo vale dal «Via!» subito dopo («ok,
      perfetto», vedi «Fatto»). Restano: la **simulazione**, senza ricollegarti (Connetti, una
      gara con F1, poi «2 s», «3 s», «5 s» o «Subito», e «Via!»: la gara subito dopo deve usare
      la scelta nuova), e la scelta cambiata **mentre le luci sono accese**: quella partenza
      resta com'è e la scelta vale dalla prossima.
- [ ] **Le altre opzioni** (deciso da me, dimmi se ne vuoi qualcuna diversa): con oXigen «A
      fine gara» vale dallo Stop dopo, anche della gara in corso (il fattore valeva già
      subito); con la simulazione **seme, velocità e guidatori aggiunti valgono dalla
      prossima gara**, e accanto a «Seme», a «Velocità» e sotto i guidatori c'è scritto (la
      gara in corso, e una serie di manche, resta com'è: cambiarli a metà vorrebbe dire
      un'altra gara o tempi misurati su due orologi). A simulazione collegata ora si può
      aggiungere un guidatore (prima «Sei al massimo: questa pista gestisce 2 posti»): corre
      dalla gara dopo; chi togli a gara iniziata (anche fra le manche) esce subito: prova a
      toglierne uno a metà gara, non deve ricomparire né in quella gara né dopo. Col
      DS200/DS300 il baud, e col ponte ESP32 l'indirizzo, valgono dal prossimo collegamento,
      e accanto c'è scritto. Sotto le opzioni della simulazione è tornata la riga «Con lo
      stesso seme esce sempre la stessa gara» (da agosto non si vedeva). Guarda che le
      scritte si leggano e non sfalsino i campi, sull'iPad e sul telefono.

**Cronometro 0.9.0: la gara a manche** (27/12/2026, cronometro **0.9.0**; con oXigen i punti
1-4 sono riscritti per la **0.10.3** del 02/01/2027, dove fra le manche le auto restano in
Pausa; provata in parte il 01/01/2027 con oXigen da computer, vedi la riga in cima alla voce;
il resto solo con la simulazione, col dongle finto dei test e con la pista finta a tempo. Le
tue sei risposte del 26-27/12 sono in «Fatto»)
- [ ] ⭐ **La gara a manche**: in «⚙ Impostazioni», sezione «Gara», c'è la modalità «Gara a manche», solo coi
      sistemi che fermano le auto (la simulazione e oXigen; col DS200/DS300 è spenta, col suo
      perché). Si sceglie quante manche, quanto dura ognuna e l'intervallo (di serie 4 da
      4 min, 1 min di intervallo; con una manche sola l'intervallo sparisce ed è la gara a
      tempo). Allo scadere le auto si fermano **dove sono** (con oXigen, dalla 0.10.3, in
      Pausa fino al verde della manche dopo; anche con «A fine gara: Gara libera») e alla
      manche dopo ripartono da lì: il giro iniziato continua. La
      manche dopo parte solo con «Via!» (il conto dell'intervallo è indicativo, poi «Pronti ·
      premi Via!»). Vince chi fa più giri in tutto: alla fine conta anche il pezzo di giro
      dell'ultima manche, stimato dal ritmo («48,6»). «Stop» chiude tutta la gara (fra le
      manche chiede prima conferma: le manche che restano non si corrono più). Durante la
      manche: il tempo che resta nella striscia (in ambra nell'ultimo minuto, rovesciato in
      rosso negli ultimi dieci secondi, «Tempo!» allo scadere) con accanto «Manche 2 di 4», e in
      classifica giri della manche, totale e «→26» (i giri che farà a fine manche). Fra le manche
      l'esito: totale col decimale, giri della manche col posto («25 P1»), ▲▼ e «→97» (i giri a
      fine gara, col ritmo medio fin qui). «~» davanti a un totale vuol dire solo «stima
      incerta», con la ragione sotto la classifica.
      *01/01/2027* (Chrome da computer, dongle ufficiale, cronometro 0.10.1): allo scadere le
      auto **si sono fermate da sole**, e la **pausa automatica** a pagina nascosta è scattata
      (nel registro due volte: PAUSA al dongle, poi «Riprendi»). Da computer queste due vanno;
      la pausa automatica resta da provare sull'iPad (punto 4). L'auto ferma poco prima del
      traguardo, al via della manche dopo: «non mi sembra abbia preso il giro»; il registro
      che hai mandato dice che il sistema il passaggio l'aveva preso (giro 1 subito dopo il
      GARA della seconda manche). Cosa è cambiato da lì: la voce «Cronometro 0.10.3», più su.
      ⚠️ Nei punti 1-3 le righe fra «» sono quelle del registro (⚙ → «Registro e
      informazioni»), e i
      frame sono le righe che cominciano con `->`: il primo numero dice lo stato mandato al
      dongle (`61` Stop, `63` Gara, `64` Pausa, `6f` gara libera).
      1. ⭐ **oXigen in pista, l'auto ferma poco prima della linea** (è la prova da cui dipende
         il conto; dalla 0.10.3 fra le manche le auto restano in **Pausa**). In «⚙
         Impostazioni», sezione «Pista», sotto oXigen, apri le avanzate: «Fra le manche» dev'essere su «Pausa
         fino al verde» (è di serie). Poi 2 manche da 1 minuto:
         a. **Lo scadere**: fai fermare un'auto a un soffio dal traguardo. Nel registro, allo
            scadere, deve comparire un frame che comincia con `64` (`-> 64 ff …`: la Pausa),
            e da lì alla fine della gara **nessun** `-> 61 00 …` (lo Stop: c'è solo al primo
            «Via!» e a gara chiusa).
         b. **«Via!» della manche 2**: le luci, con le auto ferme (nessun frame nuovo: il
            dongle resta in Pausa). Al verde `-> 63 …` e la riga «verde: fra le manche il
            dongle resta in pausa e non azzera i giri; i giri della manche si contano da qui
            (auto = giri al verde: 2 = 9)», coi numeri delle tue auto.
         c. **Il passaggio**: taglia il traguardo pochi decimi dopo il verde. Sul tabellone i
            giri della manche diventano «1» e la cella dei **giri** si accende, il totale sale
            di uno, «ultimo giro» dice «—» con «senza tempo». Nel registro: «Auto 2: primo
            passaggio della manche 2: conta come giro 1 della manche (10 in tutto), senza
            tempo (è un pezzo di giro)». **Non** deve comparire «il primo dato dopo il via
            porta … giri». Il giro dopo ha il suo tempo.
         d. **Rifallo** tre o quattro volte, con l'auto sempre più vicina alla linea; se puoi,
            col dongle che accanto a «Connetti» dice v4.14 e con quello che dice v4.15, e con un
            SCP-3 col modulo Power Amplifier. Se un passaggio non conta, copia il registro da
            prima dello scadere a dopo il passaggio e mandamelo.
         e. **Un intervallo lungo** (dieci minuti, e una volta più di undici): le auto devono
            restare ferme per tutto il tempo, anche col grilletto premuto, e il primo passaggio
            dopo il verde deve contare.
         f. **Quando usare il ripiego**: se con la Pausa qualcosa non torna (auto che non
            restano ferme, un passaggio che non conta, giri in più, la riga «controller N: …
            non sta fermando l'auto»), metti «Fra le manche: Stop (come prima)». Vale dal
            prossimo scadere (c'è scritto accanto), anche a gara aperta. Con lo Stop il conto è
            quello della 0.10.2: un passaggio entro circa mezzo secondo dal verde, o negli
            ultimi decimi prima dello scadere, può non essere contato. E mandami il registro.
      2. ⭐ **oXigen, il passaggio in frenata allo scadere**: fai in modo che un'auto tagli il
         traguardo proprio mentre frena allo scadere. Gli esiti giusti sono due:
         - il dato arriva entro un secondo: il giro conta nella manche appena scaduta (nel
           registro «auto N: giro K, C conteggi = T s», oppure, col dongle v4.15, la stessa
           riga con «(contato dal tempo nuovo: in pausa il dongle trattiene il numero dei
           giri)»);
         - arriva più tardi, entro due secondi: «auto N: un passaggio in frenata (C conteggi)
           arrivato 1.x s dopo lo scadere, oltre la tolleranza: l'auto è oltre la linea, e quel
           giro conta col primo passaggio della manche dopo». Alla manche dopo, al verde, la
           riga «verde…» dice «2 = 9 (+1)», e il primo passaggio vale **due** giri (giri della
           manche «2»).
         Mai «giro scartato: arrivato in Pausa» per un'auto che stava frenando.
         **Col dongle v4.15, il passaggio di poco PRIMA dello scadere** (due o tre decimi):
         allo scadere la riga del giro con «(contato dal tempo nuovo: in pausa il dongle
         trattiene il numero dei giri)», e al verde della manche dopo «auto N: il dongle
         consegna adesso il numero dei giri che tratteneva in pausa (già contati: 1, già
         scartati: 0)». Se invece al verde compare «giro scartato: fatto in pausa, arrivato
         alla ripresa» senza che nessuno abbia toccato le auto, o se la riga «(il dongle lo
         consegna alla ripresa con lo stesso tempo del giro prima…)» compare a ogni manche,
         copia il registro: vorrebbe dire che in pausa il tempo del giro non cambia subito,
         e la regola va rivista. Poi la prova
         contraria: nell'intervallo, dopo tre secondi, sposta un'auto a mano oltre la linea:
         «giro scartato: arrivato in Pausa», e non conta, né subito né al verde. Filma al
         rallentatore schermo e auto: quanto passa fra lo scadere e l'auto ferma, e fra un
         passaggio e la sua riga nel registro (ci aspettiamo da 0,55 a 0,9 s: da lì dipendono
         il secondo di tolleranza e i due secondi della frenata).
      3. **oXigen, l'ultima manche e il resto**: allo scadere dell'ultima manche il registro ha
         prima la Pausa (`64`) e, un secondo dopo, a gara chiusa, lo Stop (`-> 61 00 …`; con «A
         fine gara: Gara libera», al posto dello Stop, un `65 ff` e poi la gara libera, `6f
         ff`); il passaggio degli ultimi decimi prima dello scadere conta. ⚠️ All'ultima manche
         non c'è una manche dopo: un passaggio in frenata arrivato oltre il secondo non si
         conta (resta la frazione stimata; vedi «Da decidere», nella voce «Cronometro 0.10.3»). A fine gara confronta a mano la frazione
         («48,6») con dove sono davvero le auto. Il resto: «Via!» rifà le luci e le auto
         ripartono da dove sono; la voce «Un minuto», la bandiera allo scadere (una sola anche
         all'ultima manche), «Fine manche 1, in testa …» un secondo dopo, «Vince …» alla fine.
         «Stop» a metà manche chiude tutta la gara. «Stop» durante le luci della manche dopo
         annulla solo quella partenza: le auto restano ferme, nel registro **nessun** `61 00`
         (restano in Pausa), si torna all'intervallo, e «Via!» rifà le luci. Stacca il dongle a
         metà manche: cosa fanno le auto senza dongle (si fermano? continuano?). Se si fermano
         da sole, il «~» dopo un dongle perso si può togliere.
      4. ⭐ **La pausa automatica sull'iPad**: durante una manche blocca lo schermo (o passa a
         un'altra app). La manche deve andare in pausa da sola e le auto fermarsi (PAUSA al
         dongle); tornando alla pagina deve restare in pausa, con la riga «La manche è in
         pausa: la pagina è andata in secondo piano…», e ripartire solo con «Riprendi».
         La PAUSA parte dentro il gestore della pagina nascosta, senza aspettare il timer che
         manda i frame al dongle (che a pagina nascosta il browser rallenta). Tornando alla
         pagina la stessa frase compare anche in alto. Annota quanto passa fra
         il blocco e le auto ferme: se Safari ferma la pagina prima che la pausa parta, le auto
         continuano, e da lì i totali devono avere «~» con la ragione sotto la classifica. Prova anche durante le luci della manche dopo: la
         partenza si annulla e si torna all'intervallo. Nel GP e in pratica non deve
         cambiare niente (la pagina nascosta non mette in pausa).
         **Dalla 0.10.3, i giri attorno a questa pausa** (vale anche per «Pausa» premuta a
         mano dentro una manche): blocca lo schermo un attimo **dopo** che un'auto ha tagliato
         il traguardo: nel registro «auto N: il giro K è arrivato con la gara in pausa: il
         cronometro lo conta alla ripresa», e a «Riprendi» il giro c'è, col suo tempo. Blocca
         lo schermo un attimo **prima** che un'auto tagli il traguardo (lo taglia frenando):
         il giro conta lo stesso, o come sopra, oppure, se il dato arriva dopo più di un
         secondo, con la riga «auto N: un passaggio in frenata (C conteggi) arrivato 1.x s dopo
         la Pausa, oltre la tolleranza: l'auto è oltre la linea, e quel giro conta (giro K)»;
         a «Riprendi» c'è. Il primo giro che ogni auto chiude dopo «Riprendi» conta ma non ha
         tempo («—», «senza tempo»). Prova anche a bloccare lo schermo a cinque secondi dalla
         fine di una manche, subito dopo un passaggio, e a riprendere: a fine manche i giri
         devono essere quelli veri (contali a mano).
      5. **Leggibilità a 2 m**, iPad in orizzontale e in verticale, chiaro e scuro, con 4 e 10
         auto: il tempo che resta, «Manche 2 di 4» accanto (anche sulla banda del semaforo,
         alle luci della manche dopo), giri della manche e ultimo giro, il totale, «→26»; si
         notano l'ultimo minuto in ambra e gli ultimi dieci secondi in rosso? Fra le manche: il
         totale col decimale (la cifra dopo la virgola è più piccola apposta: è una stima), «25
         P1», ▲▼, «→97», il conto dell'intervallo, e con 10 auto i nomi interi. La riga «Lascia le
         auto dove si sono fermate…» sotto la classifica si legge? ⭐ **Una domanda**: dal vivo
         il numero grande sono i giri della manche, ma la classifica è in ordine di totale (più
         piccolo, accanto), quindi da lontano la colonna dei numeri grandi non sembra in ordine
         (5, 6, 6, 5…), e la voce dice il giro totale («Anna, giro 26»). È la scelta del
         progetto: preferisci il totale grande e i giri della manche piccoli?
      6. **La simulazione, anche da iPhone o iPad dal sito**: 3 manche da 1 minuto. Alla manche
         2 le auto finte ripartono da dove erano (il primo passaggio arriva prima di un giro
         intero) e «→N» non cala durante il primo giro. Il CSV, aperto in un foglio di calcolo:
         una colonna per manche, e i decimali con la virgola in italiano, col punto in inglese.
      7. **Il telefono**: sul telefono in verticale le righe vanno su due linee (sopra nome,
         distacco e totale; sotto giri della manche, ultimo giro, «→N», migliore). A 320 px
         (iPhone SE della prima serie), dove i numeri non ci starebbero a 24 px, sparisce la
         colonna della proiezione («→N», e all'esito «A fine gara»): meglio senza proiezione che
         coi giri a 12 px (in tedesco, con le etichette di due parole, ci si arrivava; vedi «Il
         tabellone», «Minimi»). In spagnolo anche così i numeri scendono a 23 px. Ti manca la proiezione,
         lì? Con un'auto ai box, la targhetta «box», il distacco e il totale sulla riga del
         nome lasciano al nome due o tre lettere («Lu…», in spagnolo «An…» anche senza box):
         dimmi se ti serve, e si toglie qualcosa da quella riga solo a quella larghezza.
- [ ] **Dalla 0.9.0 cambiano tre cose anche nel GP e in pratica** (prima era la voce «0.9.0,
      in preparazione»):
      1. **La simulazione non si ferma più**: il suo piano durava 200 giri (una ventina di
         minuti per l'auto più veloce a 1×, quattro o cinque a 5×), poi la pista finta smetteva di
         mandare giri; ora quando la prima auto arriva in fondo ne comincia un altro, con le
         stesse auto, i giri e la benzina che continuano. Prova: una pratica con la
         simulazione a 30× per un paio di minuti deve continuare a contare, e la benzina
         deve calare fino al pit, senza tornare piena da sola; un GP a 250 giri ora arriva
         alla bandiera.
      2. **oXigen, le righe del registro al «Via!»** (riscritto nella 0.10.3: prima qui c'era
         «il primo dato dopo il via ha già K giri… quel giro non conta», che non era vero).
         Dopo un «Via!» dato dallo Stop (GP, pratica, la prima manche) il dongle azzera, e il
         primo dato di ogni auto di solito porta 0 giri: allora il registro non dice niente.
         Possono comparire due righe:
         - «auto N: il primo dato dopo il via porta K giri: è il numero di prima del via (un
           dato già in viaggio, o il controller che non ha ancora ricevuto il via) e fa da
           punto di partenza…»: non è un giro perso, è il numero di prima, che ai dati dopo
           cala a 0;
         - «auto N: il primo dato dopo il via è arrivato in ritardo e porta già 1 giro da C
           conteggi: è un giro fatto dopo il verde, e conta».
         Fai qualche «Via!» in GP con le auto ferme in griglia e dimmi se compaiono (a ogni via
         e per ogni auto, oppure mai), e con che numeri. Il passaggio fatto subito dopo il
         verde, dopo uno Stop, il controller non lo conta e non lo manda (punto 5 della voce
         «GP e pratica con oXigen», più su): nel registro per quel passaggio non c'è nessuna
         riga. Fra le manche, con «Pausa fino al verde», queste righe non compaiono: c'è la
         riga «verde: fra le manche il dongle resta in pausa…».
      3. **Le etichette della striscia su due righe** sull'iPad in orizzontale e sul computer
         («GIRO / VELOCE» accanto al nome, prima di sparire): era la domanda del punto 12 della
         voce «Il tabellone da box», e l'ho decisa io, come sul telefono. Se le preferisci su
         una riga più piccola, dimmelo.

**Cronometro web — il semaforo** (nuovo, 25/12/2026, cronometro **0.7.0**, mai provato
su hardware)
- [ ] ⭐ **Il semaforo nuovo del cronometro**: al posto della riga «via fra N s» ora c'è una
      barra di luci (dalla 0.8.1 una banda sopra la striscia e le prime righe del
      tabellone), con un bip per luce, un suono al via e
      l'interruttore «🔔 Suoni» accanto alla voce (accesi di serie). Di serie la partenza è
      «F1»: 5 luci rosse una al secondo, un'attesa a sorpresa fra 0,5 e 2,5 s, poi si
      spengono tutte: la barra diventa verde con «VIA!». Chi aveva scelto 2/3/5 s li tiene.
      1. **Sul computer (Chrome), con la simulazione**, senza hardware: premi «Via!» e guarda
         le 5 luci che si accendono coi loro bip, l'attesa, il verde con «VIA!» e il suono
         acuto, e l'orologio che ricompare già in corsa. Prova «Stop» durante le luci (luci
         ambra che lampeggiano, due toni che scendono, «Partenza annullata», stato
         «Interrotta») e «Azzera» (le luci spariscono in silenzio). Dopo lo Stop premi subito
         di nuovo «Via!»: la riga «Partenza annullata.» deve sparire alla prima luce. Poi le
         scelte «2 s», «3 s», «5 s» e «Subito» (la tendina «Semaforo» della simulazione).
         Dimmi se suoni e animazioni piacciono, o se vanno cambiati altezza, volume, durata.
      2. **iPad, Safari, pagina servita in http dal dispositivo collegato** (arriva solo
         quando gli carichi le pagine nuove): a 2 m, col tema chiaro e scuro e con la luce
         della finestra, si contano le luci? Lo spegnimento e il verde si notano anche
         guardando la pista, con la coda dell'occhio? Suoni: dopo il primo tocco (Connetti o
         Via!) i bip si sentono? Com'è il volume dagli altoparlanti, col rumore dei motori?
         Con la modalità silenziosa accesa e spenta, annota cosa succede. Dopo che lo schermo
         si è spento, o dopo un cambio di app, basta un tocco per riaverli? Il registro deve
         dire «suoni: il browser li tiene spenti…» una volta sola. Al via voce e suono acuto
         si sovrappongono male? Con Impostazioni → Accessibilità → Movimento → «Riduci
         movimento»: niente lampeggi né ingrandimenti, solo cambi di colpo.
      3. **oXigen in pista, col dongle**: dal tocco su «Via!» allo spegnimento delle luci le
         auto devono restare ferme, anche col grilletto premuto, e partire allo spegnimento.
         Col grilletto già premuto al via, cosa fa l'auto (scatta, o va dosato)? «Stop»
         durante le luci: le auto restano ferme anche con «A fine gara: Gara libera». Stacca
         il dongle durante le luci: «Interrotta», targhetta rossa accanto a «Connetti», e
         «Via!» di nuovo usabile dopo la riconnessione. Filma al rallentatore col telefono lo
         schermo e due auto con ID diversi: quanto passa fra lo spegnimento e la partenza di
         ciascuna, e se è uguale per tutte e due (è la radio, e va misurata). L'attesa a
         sorpresa da 0,5 a 2,5 s va bene, o la vuoi più corta o più lunga?
      4. **DS200/DS300**, se ti capita: le luci della pagina (A1 barra spenta, A2 tutte
         rosse, A3 via) coincidono con le luci o col cicalino della centralina? Fra A1 e A2
         passa molto tempo? Alla ripresa dopo una pausa ci devono essere di nuovo rosso e
         via, ma la voce **non** deve ripetere «Via!, gara a 25 giri» (era un bug, corretto).
         Se premi «Azzera» mentre la centralina fa il semaforo, le luci devono tornare alla
         fase dopo, col via verde e il suo suono. Se la centralina chiude la gara mentre le
         luci sono accese, la voce deve dire solo «Partenza annullata», senza «Vince …».
      5. Facoltativo, per il daltonismo: in Chrome, DevTools → Rendering → «Emulate vision
         deficiencies» (deuteranopia, protanopia); meglio ancora se guarda una persona
         daltonica. Su Windows, con un tema a contrasto elevato (Impostazioni → Accessibilità
         → Temi a contrasto), le luci devono restare rosse su barra scura.

**Cronometro 0.8.1 e 0.8.2: tabellone, voce e suoni** (cronometro **0.8.2**, 26/12/2026, mai
provato su hardware; la 0.8.0 non è uscita da sola: grafica, voce e suoni escono insieme con le
modifiche chieste da chi fa le gare). Nella 0.8.1 il GP e la pratica restano identici nelle
regole (chi vince, quando finisce, cosa conta come giro): cambia il disegno, e «ultimo giro» a
voce è acceso di serie. Nella 0.8.2 cambiano tre cose: una regola, perché l'hai deciso tu (a
gara finita o interrotta un passaggio col numero di giri più basso non cancella più la
classifica finale, punto 11), e due cose di schermo e di voce, che ho deciso io e che puoi
cambiare (le etichette della striscia intere o tolte, punto 12; in pratica la voce che non
dice più chi «vince», punto 7).
- [ ] ⭐ **Il tabellone da box** (la proposta «C» che hai scelto il 26/12, con gli innesti e,
      dalla 0.8.1, le richieste di chi fa le gare). In alto non c'è più il grande orologio: c'è
      una **striscia** bassa su una riga, con quanto manca («MANCANO · su 30 · 6 giri», poi
      «Ultimo giro» in ambra, a gara finita «VINCE · 🏁 Marta»), lo stato col tempo trascorso
      piccolo accanto, e il giro veloce. Sotto, la classifica: **giri e ultimo giro alla stessa
      misura piena**, il **migliore** piccolo, «in sott'ordine» (mai sotto i 14 px), e sulla
      riga del nome il **distacco** dal primo, «+2.3» quando siete nello stesso giro, «+1 giro»
      quando sei doppiato: con una riga per auto sta a destra, accanto ai giri, in colonna. In fondo la barra dei comandi, «Connetti» compreso; sistema, guidatori,
      voce e suoni stanno in «⚙ Impostazioni», un'altra vista (si torna con «← Tabellone»). Le misure le prende
      la pagina dallo spazio che c'è: con 2-3 auto sul telefono o sull'iPad in verticale le
      righe vanno su due linee (nome e distacco; sotto giri e ultimo giro affiancati, il
      migliore a destra), con tante una riga per auto; sotto i 24 px per l'ultimo giro (16 per
      il nome) la classifica scorre invece di rimpicciolire. Prove, con la simulazione e poi in
      pista:
      1. **iPad a 2 m**, in orizzontale e in verticale, col tema chiaro e scuro (🌗), con **2, 4
         e 10 auto** (i guidatori si aggiungono in «⚙ Impostazioni», sezione «Guidatori»): si leggono **posizione,
         giri e ultimo giro**? «Mancano N giri» nella striscia? Il nome? Il migliore, piccolo, si
         legge lo stesso da vicino, e da lontano non disturba? Il distacco, accanto al nome, si
         legge a 2 m anche con 8-10 auto? Il tempo trascorso, piccolo accanto allo stato, ti
         manca grande? Gli zeri davanti («0:0» di 0:07.23) sono più tenui apposta: si leggono
         subito i secondi, o disturbano?
      2. ⭐ **Il distacco con due auto vicine** (la regola nuova): quando il primo passa sul
         traguardo e il secondo è un paio di secondi dietro, il secondo deve avere **un tempo**
         («+2.1»), **non «+1 giro»** (la 0.8.0 diceva «+1 giro» finché anche l'altro non
         passava). «+1 giro» deve comparire solo quando sei doppiato davvero. Subito dopo un
         **sorpasso** (il primo ha tagliato il giro prima di chi gli era davanti al giro
         precedente) il distacco di quell'auto resta vuoto finché non ripassa: prima diceva
         «+0.0». Con oXigen il decimale è approssimato (l'istante è quello in cui arriva il dato,
         fino a 0,3 s dopo il passaggio vero). ⚠️ Con la **simulazione** prova a velocità **1×**
         (tendina «Velocità» della simulazione): più veloce, i distacchi escono divisi per la
         velocità (i tempi sul giro no), e sembrano tutti «+0.2». In **pratica** il distacco non
         c'è più, apposta (lì «+3 giri» voleva dire solo «è entrato dopo»): dimmi se ti manca.
      3. **«Stop» sempre raggiungibile**: con 10 auto (o 20) sul telefono e sull'iPad scorri la
         classifica: la barra dei comandi deve restare in fondo allo schermo, anche con le
         barre di Safari aperte, e «Stop» deve fermare la gara da lì.
      4. **Il colore del posto**: la striscia a sinistra di ogni riga, e lo stesso colore nel
         pallino accanto ad «Auto N» fra i guidatori (⚙ → «Guidatori»). Ognuno trova la sua auto senza leggere il
         nome? I colori si distinguono in pieno sole e col tema chiaro? La striscia è larga
         abbastanza? L'ordine (rosso, blu, azzurro, rosa, verde, poi arancio, grigio, ocra) è
         scelto perché le prime cinque auto restino distinguibili anche per chi non vede il
         rosso o il verde: se puoi, fallo guardare a una persona daltonica. (Dal nono posto i
         colori ricominciano: lì restano numero e nome.)
      5. **Giro veloce e record personale anche a parole**: il viola (giro più veloce della
         gara) e il verde (record personale) hanno anche la targhetta «giro veloce» /
         «record personale» sotto il nome, o, con le righe doppie, al posto di «ULTIMO GIRO»
         sopra il tempo; il migliore della gara ha un riquadro. Si capisce anche senza
         distinguere i colori? E il lampo al passaggio (la cella dell'ultimo giro che si accende
         per un attimo) si nota da lontano?
      6. **Il semaforo come banda**: le luci ora stanno in una banda scura che copre la striscia
         e le prime righe, senza spostare niente. A 2 m si contano le luci? Il verde con «VIA!»
         e l'annullo con Stop durante le luci si vedono? La banda non deve mai coprire la barra
         dei comandi. Col **DS200/DS300** la banda si accende già alla fase 1 (luci spente) e
         copre la cella col programma: il programma («25 giri (individuali)») ora è scritto
         anche sulla banda, accanto a «Semaforo»; prima del via la cella dice «25 giri» con
         «individuali» accanto, in gara «Mancano 23 giri su 25».
      7. **Fine gara**: nella striscia «VINCE · 🏁 Nome», col nome intero anche se è lungo (la
         misura si adatta alla cella). Prova anche **Stop a metà gara**: deve comparire il nome
         di chi è in testa, lo stesso che dice la voce («Vince …»; prima lo schermo non lo
         mostrava). In **pratica**, dopo Stop, la cella dice «Pratica» come prima, senza
         vincitore (in pratica chi ha più giri è solo entrato prima), e dalla 0.8.2 anche la
         voce: dice «Gara finita», non più «Vince …» (l'ho deciso io: in pratica non c'è una
         gara da vincere; se lo vuoi diverso, dimmelo). Nel GP la voce non cambia. Col
         DS200/DS300 programmato **a tempo o in F1** la voce dice anche lì «Gara finita», come
         la cella, che mostra il programma (nella 0.8.1 diceva «Vince» e il primo in
         classifica): sono gare vere, ma il vincitore lo decide la centralina, che il cronometro
         riporta e non arbitra. Deciso nella 0.9.0 (l'ho deciso io; se lo vuoi diverso,
         dimmelo).
      8. **Telefono in orizzontale** (iPhone SE/8, Android sotto i 760 px): nella striscia stato
         e giro veloce hanno il valore sopra e il dato piccolo sotto (il tempo, chi ha fatto il
         giro), e «su 30» sta sotto «MANCANO». Si legge? Con una gara di più di un'ora il tempo
         deve restare intero («1:01:05.80»), anche in tedesco e spagnolo.
      9. **Dove stanno le cose**: «Connetti» e lo stato del collegamento sono nella barra in
         fondo (e, a pista scollegata, nell'invito «Per cominciare»); la targhetta di oXigen
         (verde «provato su hardware» dal 01/01/2027) e «Perché il dongle veda il controller»
         sono in «⚙ Impostazioni», sezione «Pista», sotto il sistema. Ti manca
         qualcosa a portata di mano? L'esportazione CSV non è più nella barra dei comandi: sta
         in ⚙ → «Registro e informazioni»; sul telefono voce e suoni sono
         solo 🔊 e 🔔, e la barra dei comandi sta in due righe in tutte le lingue: lo stato del
         collegamento si accorcia coi puntini (intero nel suggerimento), e un nome lungo
         («Zurücksetzen») va a capo dentro il suo pulsante. Con oXigen, «box» sta accanto al nome
         anche coi nomi lunghi.
      10. **GP con oXigen, il primo giro dalla griglia**: che tempo mostra (se è di un secondo,
         «migliore» e giro veloce sono quel giro: è il GP di sempre e non lo cambiamo, ma va
         saputo), e se quel passaggio conta come giro 1. Servirà anche alla gara a manche.
      11. ⭐ **La classifica finale resta** (0.8.2): GP con oXigen fino al traguardo, poi
         «Disconnetti» e «Connetti» (il dongle riparte in gara libera e conta i giri da 1) e
         fai passare un'auto sul traguardo: la classifica finale, il vincitore nella striscia,
         il tempo fermo e il CSV devono restare quelli della gara (prima sparivano al primo
         passaggio, e l'orologio ripartiva sotto «Finita»). Poi «Via!»: la classifica riparte da
         zero e i giri della gara nuova contano dal primo. Lo stesso con una gara interrotta
         (Disconnetti durante la gara). Col DS200/DS300 non cambia niente: lì le gare le fa
         partire la centralina. In **pratica** invece la classifica resta solo dopo «Stop»:
         una pratica interrotta (o partita dal primo passaggio, senza «Via!») dopo Disconnetti
         e Connetti si cancella ancora a un passaggio, com'era (voce «Da decidere: la
         pratica con oXigen dopo Disconnetti», qui sotto).
      12. **Le etichette della striscia** (0.8.2): «GIRO VELOCE», «STATO», «MANCANO» si vedono
         intere o non si vedono, mai tagliate a poche lettere («G..»). Con un nome lungo nel
         giro veloce («Francesco Saverio») prima si accorcia il nome, coi puntini, fino a circa
         8 lettere, poi sparisce l'etichetta; il tempo non cede mai. Sul telefono in
         orizzontale «STATO» e «GIRO VELOCE» vanno a capo su due righe accanto al valore
         («SCHNELLSTE / RUNDE») prima di sparire. Guarda sull'iPad in orizzontale, sul telefono
         in orizzontale e dopo un'ora di gara: senza l'etichetta si capisce lo stesso cos'è (il
         giro veloce dal viola, lo stato dal colore)? Ti dà fastidio lo spazio vuoto dove stava?
         Dalla 0.9.0, sull'iPad in orizzontale (e sul computer) un'etichetta che su una riga
         non ci sta va a capo su due righe accanto al valore («GIRO / VELOCE»), come sul
         telefono, prima di sparire; sparisce solo se nemmeno su due righe ci sta, o se le due
         righe sarebbero più alte del valore (la striscia non cresce). Le due righe stanno
         centrate in altezza, non sulla riga delle altre etichette: allineate lì avrebbero fatto
         crescere la striscia. In italiano «GIRO / VELOCE» resta quasi sempre (il nome lungo si
         accorcia coi puntini); in tedesco e francese le parole sono più lunghe («SCHNELLSTE»,
         «TOUR LE PLUS / RAPIDE») e accanto a un nome lungo sparisce ancora. Guarda se il
         disallineamento delle due righe si nota da 2 m. (A capo l'ho deciso io; se le vuoi su
         una riga, più piccole, dimmelo.)
- [ ] ⭐ **Cosa dice la voce e cosa suona**: in «⚙ Impostazioni» c'è la sezione «Voce e
      suoni», con 🔊 e 🔔 da grandi e, sotto, cosa annunciare. **Voce** (vale con 🔊
      accesa): giri da annunciare (tutti / solo i giri veloci), nome del guidatore, numero del
      giro, tempo sul giro, «giro veloce», chi passa in testa, **ultimo giro** («Ultimo giro»
      quando il primo lo comincia, solo nel GP a giri; **acceso di serie** dalla 0.8.1),
      via/pausa/ripresa/partenza annullata/vincitore. **Suoni di gara** (valgono con 🔔 acceso,
      come il semaforo): passaggio sul traguardo (un tic a ogni giro, spento di serie), giro
      migliore del guidatore (due note, acceso di serie), giro più veloce della gara (tre
      note), ultimo giro (due rintocchi), bandiera a scacchi (quattro note). Accanto a ognuno un
      ▶ per sentirlo, e «Prova» per sentire la frase di un giro. Se due suoni arrivano insieme
      (il record sul giro che chiude la gara) si sente solo il più importante, e la voce parla
      quando il suono è finito (fino a ~0,8 s con la bandiera). Le tre scelte di serie le hai
      decise il 26/12 (vedi «Fatto»).
      1. **Sul computer, con la simulazione** (GP a giri, 5 giri, 4 guidatori): apri il
         riquadro, ascolta i ▶ uno per uno e «Prova». Dimmi se i suoni piacciono (altezza,
         volume, durata) e se si distinguono bene da quelli del semaforo. Poi una gara coi
         predefiniti: tre note sui record, due sui migliori personali, la campana quando il
         primo comincia l'ultimo giro e subito dopo «**Ultimo giro**» a voce, la bandiera alla
         fine e «Vince …» dopo la bandiera.
      2. **Le caselle**: togli il tempo («Auto 1, giro 3, giro veloce»), prova «solo i giri
         veloci», togli nome, numero, tempo e «giro veloce» (ai giri la voce tace), spegni
         «ultimo giro» (niente «Ultimo giro», la campana resta), spegni «via … vincitore» (niente
         «Via!» né «Vince …»). Ricarica la pagina: le scelte devono restare.
      3. **Il passaggio** acceso, con 4 auto: è troppo? Va bene spento di serie?
      4. **iPad (Safari, pagina servita in http dal dispositivo collegato)**: i ▶ e «Prova» si
         sentono? A 2 m col rumore dei motori i suoni di gara si sentono, e si capisce quale è
         quale? La voce parte dopo il suono, non sopra, e l'attesa non è troppa? Il riquadro si
         usa bene col dito, in verticale e in orizzontale? Col silenzioso acceso, cosa si sente?
      5. **oXigen in pista**: un record in pista suona, la campana e «Ultimo giro» all'ultimo
         giro, bandiera e vincitore alla fine; un passaggio che il dongle ripete non deve
         risuonare.
- [ ] **Da decidere: la pratica con oXigen dopo Disconnetti** (trovato nella revisione della
      0.8.2; com'era già nella 0.8.1 e prima, **non corretto**, perché cambierebbe la pratica).
      La classifica finale ora resta nel GP e nella pratica fermata con «Stop», ma non in due
      casi:
      a. **pratica interrotta**: «Via!» in pratica, poi Disconnetti (o il dongle si stacca):
         «Interrotta». Dopo Connetti il primo passaggio la fa ripartire, ed è voluto (una pratica
         interrotta riparte al primo passaggio, come una nuova). Ma se passa per primo chi
         aveva meno giri di quelli che il dongle conta da capo (0 o 1), la pratica nuova
         continua la vecchia coi suoi giri; poi passa chi ne aveva di più, col giro 1, e la
         classifica si azzera tutta, compreso il giro appena fatto dall'altro;
      b. **pratica partita dal primo passaggio** (senza «Via!»): Disconnetti non la interrompe,
         il cronometro resta «In gara» col tempo che corre a dongle scollegato, e dopo Connetti
         il primo passaggio col numero più basso (chi aveva più giri di quelli che il dongle
         conta da capo) la azzera e la fa ripartire.
      Le strade possibili: che Disconnetti interrompa anche la pratica partita dal passaggio
      (b), e che una pratica interrotta riparta sempre da zero, chiunque passi per primo (a);
      oppure lasciarla così, visto che in pratica la classifica conta poco. Dimmi tu: è un
      cambio delle regole della pratica, e il registratore (`tools/test-motore-gp.js`) la
      tiene ferma com'è.
**oXigen — hardware Slot.it** (le targhette dell'indice dicono di quali ci si può fidare)
- [ ] ⭐ **oXigen nel Cronometro web, da computer: quello che resta** (cronometro **0.10.3**;
      targhetta verde «provato su hardware» dal 01/01/2027, per tua decisione). *01/01/2027*,
      dal sito, Chrome su computer, dongle ufficiale e controller SCP-3, cronometro 0.10.1:
      **Pausa** ferma le auto e **Riprendi** riparte coi giri di prima, «anche se parto vicino
      al traguardo», e dopo **Stop** lo stato resta «agganciato». Erano i due difetti della
      0.6.0 da computer («dopo Stop dice non attivato», «la Pausa non ferma le auto»: con ogni
      probabilità un bug solo, i messaggi del dongle spezzati in due letture dal browser,
      corretto nella 0.6.1). *24/12/2026*: su **iPad**, con la pagina servita in http da un
      dispositivo collegato via USB, «funziona bene». Tutte e due in «Fatto». Degli altri passi
      non hai detto niente, quindi restano: se qualcuno l'hai già visto, dimmelo e lo spostiamo
      in «Fatto». **Annota** se il dongle è quello di fabbrica (4.14) o la pennetta (4.15), il
      sistema operativo, e se eri in «GP a giri» o in «Pratica». Chiudi `chron02` se è aperto:
      la porta del dongle la usa una pagina alla volta. Nel cronometro, in «⚙ Impostazioni»,
      sezione «Pista», scegli «oXigen (dongle USB)»: sotto il sistema devono comparire la
      targhetta verde «provato su hardware» e il riquadro «Perché il dongle veda il
      controller», con le stesse condizioni di `chron02` («Connetti» è nella barra in fondo al
      tabellone, nell'invito a pista scollegata e, dalla 0.11.0, anche lì in «Pista»).
      Poi, passo per passo:
      1. **Connetti**: lo stato accanto al pulsante passa da «attendo la versione…» a
         «dongle v4.15 · agganciato» (o la versione del tuo dongle).
      2. **Guidatori**: accendi due o più controller con ID diversi; ognuno deve comparire
         come «Auto N» entro mezzo secondo. Dai un nome a uno.
      3. **Prima del via** (modalità «GP a giri», per esempio 5 giri): il dongle è in gara
         libera, le auto guidano, e i passaggi sul traguardo **non** contano.
      4. **Via!**: le auto si devono **fermare subito** e restare ferme per tutte le luci del
         semaforo (di serie «F1»: 5 luci rosse una al secondo coi loro bip, poi un'attesa a
         sorpresa; se avevi scelto 2, 3 o 5 s resta quello), con le cifre del cronometro
         nascoste sotto la barra. Allo spegnimento le auto ripartono, la barra diventa verde
         con «VIA!», il cronometro parte e la voce (se accesa) dice «Via!».
      5. **Giri e tempi**: fai qualche giro e confronta numero di giri e tempi con quelli che
         vedresti in `chron02`: i tempi sono i conteggi del controller divisi per lo stesso
         fattore (nelle avanzate di tutti e due, ed è uno solo: cambiato in uno, cambia
         nell'altro). Se un'auto entra in pit-lane, accanto al nome compare «box».
      6. **Pausa**: ✅ *01/01/2027*: le auto si fermano, e «Riprendi» le fa ripartire coi giri
         di prima. Dalla 0.10.3 il primo giro dopo «Riprendi» conta ma non ha tempo, e il giro
         chiuso poco prima della Pausa arriva a «Riprendi»: i passi sono nella voce «GP e
         pratica con oXigen: i giri attorno alla Pausa», più su. Resta da guardare: un
         passaggio fatto **da fermi, in pausa** (un'auto spostata a mano), non conta e alla ripresa
         non compare; e nel registro non deve comparire «controller N: … non sta fermando
         l'auto»: se compare, copiala, vuol dire che lo stato non è arrivato a quel controller
         (con il modulo PA può comparire se tieni premuto il grilletto da fermo: lì non conta).
      7. **Fine gara**: ✅ *01/01/2027*: dopo «Stop» lo stato accanto a «Connetti» resta
         «agganciato», e si può fare un'altra gara con «Via!». Resta da guardare: quando il
         primo arriva ai giri stabiliti tutte le auto si fermano e compare 🏁; e nelle
         avanzate «A fine gara: Gara libera» deve invece lasciarle guidare.
      8. **Azzera**: le auto tornano in gara libera e la classifica a zero.
      9. **Pratica**: senza premere «Via!», il primo passaggio fa partire il cronometro;
         **Pausa deve fermare le auto anche qui**, e Riprendi le rimette in gara libera senza
         azzerare i giri.
      10. **Disconnetti** durante una gara: le auto si fermano e la gara risulta
          «Interrotta». **Riconnessione**: Connetti di nuovo senza staccare il dongle → deve
          dire «nessuna risposta», con l'avviso di staccarlo e riattaccarlo; fallo, Connetti,
          e deve tornare agganciato.
      11. Se capita: su **Android** col cavo OTG (WebUSB, come `chron02`), col **modulo PA**
          negli SCP-3, o con un dongle precedente alla 4.13a (avviso sotto lo stato).
      La targhetta è verde dal 01/01/2027 (`fiducia: "ok"` in `sistemi/oxigen.js`, con la nota
      in cima al cronometro e la card dell'indice): l'hai deciso tu dopo queste prove. La gara a
      manche con oXigen resta da provare in pista (voce «La gara a manche»).
- [ ] ⭐ **La voce del cronometro su iPad** (nuovo, 24/12/2026, cronometro 0.6.3): ogni tanto
      non partiva, e riavviando Safari andava. **Ipotesi** (da confermare): Safari su iPhone e
      iPad accende la voce solo con una frase detta dentro un tocco, e per quella visita
      della pagina; il «Via!» parte invece dal semaforo e i giri dai dati della pista, e la
      voce accesa la volta prima torna accesa da sola, senza che nessuno la tocchi. Dalla
      0.6.3 il primo tocco qualunque (Connetti, Via!…) la accende con una frase vuota e muta;
      e se il sintetizzatore resta piantato più di 12 s, la pagina svuota la coda e lo scrive
      nel registro. ⚠️ Sull'iPad la 0.6.3 arriva quando carichi le pagine nuove sul
      dispositivo che le serve. Prove:
      1. **Prima, con le pagine di adesso (0.6.2)**, per confermare la causa: con 🔊 già
         acceso dalla volta prima ricarica la pagina, **non toccare 🔊**, Connetti, Via!. Se
         al verde resta muta e i giri non parlano, ma dopo Pausa parla tutto, è il tocco.
      2. **Con la 0.6.3**: stessa prova, deve dire «Via!» al verde e poi i giri. Anche in
         «Pratica», dove il cronometro parte al primo passaggio.
      3. **Quando non parte**: annota quando succede — dopo la prima gara? dopo che lo schermo
         si è spento? dopo un cambio di app (musica, Siri, una chiamata)? — e guarda il
         registro: «la frase non è partita» (il tocco), «il sintetizzatore non rispondeva»
         (piantato) o «voce: errore …» (lo scrive una volta per tipo di errore: se si ripete
         non compare di nuovo). Poi annota quale rimedio basta, nell'ordine: un tocco su un
         pulsante (Connetti, Via!, Pausa…), spegnere e riaccendere 🔊 (un tocco solo su 🔊 la
         **spegne**: è una casella), ricaricare la pagina, una scheda nuova, il riavvio di
         Safari. Già che ci sei: modalità silenziosa accesa o spenta, volume, versione di
         iPadOS.
- [ ] **Il menu limitato `?sistemi=`** (nuovo, 24/12/2026, cronometro 0.6.3): apri
      `cronometro/?sistemi=oxigen` (dal sito, o dal dispositivo che serve le pagine quando
      gli carichi questa versione e il suo collegamento porta il parametro): nel menu dei
      sistemi deve esserci **solo** «oXigen (dongle USB)», già scelto, con la targhetta
      verde «provato su hardware». Deve restare così dopo una ricarica, dopo un cambio di
      lingua e dopo la fascia
      «Aggiorna»; aperto senza parametro, il menu deve tornare con tutti i sistemi e con
      l'ultimo che avevi scelto. Su un iPhone o iPad **dal sito pubblicato** oXigen resta
      grigio («non disponibile in questo browser») e «Connetti» spento: è giusto, lì non c'è
      la porta. ⚠️ Il collegamento va scritto **con la barra**, `/cronometro/?sistemi=oxigen`:
      un server che rimanda `/cronometro` a `/cronometro/` può perdere il parametro per
      strada. **Schermata Home**: il manifest del cronometro fa partire un'icona installata
      sempre da `index.html`, senza parametro, e il filtro non si salva: con ogni probabilità
      l'icona riapre il menu **intero** (e le sue preferenze possono non essere quelle di
      Safari, quindi anche con la simulazione scelta). Se lo metti sulla schermata Home,
      guarda se è così; se ti serve un'icona col solo oXigen dimmelo, è una scelta da fare
      (vedi «Cronometro web — com'è fatto»).
- [ ] ⭐ **Verso delle calamite** (nuovo, 20/12/2026; guida oXigen 1.9.0, configuratore auto
      1.7.3, `chron02` 1.7.0): le pagine non dicono più «pallino bianco verso il pavimento» ma
      «da verificare», perché su alcune calamite i due pallini stanno sulla stessa faccia. Con
      un'app che riconosce il polo (per esempio «Pole Detector») guarda quale polo sta verso
      l'alto nella configurazione che sembra funzionare (sensore Hall con la parte nera verso
      la pista, calamita col pallino bianco verso l'alto) e se è il **Sud**, come dice il
      manuale. Poi controlla che con quel verso l'auto **conti i passaggi** (impulsi nel test
      Hall del configuratore auto, giri in `chron02`) e che con la calamita girata smetta.
      Se torna, si toglie «da verificare» e si scrive il verso col polo.
- [ ] **Procedura Bluetooth in `remote-config`** (1.8.0, nuovo del 20/12/2026): accanto a
      «Connetti» ora c'è come si mette l'SCP-3 in Bluetooth (due frecce all'accensione, ▼ =
      `hAndLE -`, conferma col tondo, display `hn`; se non è attivato, messaggio
      `LAUnCH tHE APP…` e un tasto qualsiasi per 2 s; modulo PA con ▲ = `PA CHIP -`, nome
      `SCP3A-…`). Controlla che ogni passo corrisponda a quello che fa il controller e misura
      **per quanto tempo resta raggiungibile** (il manuale non lo dice: la pagina lo scrive «da
      verificare»). Resta da provare anche che la pagina **si colleghi a un SCP-3 non ancora
      attivato** dopo `hn` (serve l'SCP-3 nuovo non attivato; «poi verifichiamo», 21/12/2026).
      L'elenco «Perché il dongle veda il controller» di `chron02` è confermato (vedi «Fatto»).
- [ ] ⭐ **La scheda del modulo Power Amplifier in `remote-config`** (1.9.0, nuovo del
      25/12/2026, **mai provata**): al posto dell'avviso «questa app non lo gestisce», col
      modulo collegato la pagina mostra la sua scheda e nasconde quelle del controller.
      1. SCP-3 col modulo: accendilo con le due frecce, ▲ = `PA CHIP -`, conferma col tondo
         (display `PA`), poi «Connetti» e scegli `SCP3A-…`. Senza premere altro la pagina deve
         leggere da sola versione (4.16B sui moduli che hai), MAC del chip (lo stesso dell'app
         ufficiale, nello stesso ordine) e attivazione: «attivato il gg/mm/aaaa hh:mm» col
         giorno giusto. Su un modulo attivato e senza nome (`SCP3A-inactive`) deve comparire
         la nota «conta la data, non il nome»; su uno non attivato, se ne hai uno, «non
         attivato» con la spiegazione (il modulo non fa la radio, il controller usa la sua).
      2. Scrivi un nome con due spazi di fila (per esempio «PA  rosso»): accanto al pulsante
         deve comparire «✓ scritto e riletto uguale», e la nota su `SCP3A-inactive` deve
         sparire (la pagina guarda il nome letto, 0x83, non quello che ricorda il browser).
         Spegni e riaccendi (a quella accensione il modulo si riavvia da solo una volta):
         nell'elenco Bluetooth deve chiamarsi `SCP3A-PA  rosso`, con gli spazi e senza punti.
      3. Nella console avanzata la tabella deve avere solo 0x00, 0x01, 0x81 e 0x83, e ogni
         altra scrittura (0x80, 0x81, 0x8f, 0x90…) deve restare ferma col suo perché.
      4. La scheda dice come tornare al controller (▼ = `hAndLE -`): fallo e controlla che la
         pagina torni alle schede del controller.
      Se va, si toglie «mai provata» dalla scheda (`paNew` in `remote-config/`), dalla card
      dell'indice (`ctrlDesc`) e dalla riga di `remote-config` nel `README.md` della radice.
- [ ] ⭐ **Lettura automatica e riscontro delle scritture** (configuratore auto 1.8.0,
      configuratore controller 1.9.0, nuovo del 25/12/2026, mai provato su hardware): la
      configurazione si legge da sola dopo «Connetti» (il pulsante resta, e rilegge), e ogni
      scrittura dice accanto al suo pulsante com'è andata: «✓ scritto e riletto uguale»,
      «rifiutato (AB)», «nessuna risposta in 2 s», «riletto … invece di …». Dopo un «AB» la
      pagina rilegge e dice cosa tiene il dispositivo («vale ancora …», oppure «ma ora vale
      …, il valore scritto»: un AB può arrivare a valore già preso). Se il dispositivo non
      risponde nemmeno alla versione, la lettura si ferma subito (non ~20 s coi pulsanti
      spenti); un ID fuori da 1..20 o un MAC O2 senza 4 cifre non parte e lo dice accanto al
      pulsante, senza finestre. Le note «lettura automatica e riscontri sono nuovi» stanno in
      `readAllHint` delle due pagine: si tolgono quando questa voce va in «Fatto».
      1. **Auto**: «Connetti» e basta. Accanto a «Leggi configurazione» deve comparire
         «lettura in corso… n/17», poi «✓ letti 17 registri», coi campi pieni; mentre legge
         gli altri pulsanti sono spenti. L'auto **non** deve bloccarsi: la lettura non tocca
         mai il test motore. Poi cambia ID, velocità massima e nome, uno alla volta: accanto al
         pulsante «✓ scritto e riletto uguale — l'auto lo applica dal prossimo riavvio»;
         riavvia, riconnetti e guarda che siano rimasti. Il test motore deve dire «✓ eseguito».
      2. **Controller**: lo stesso (15 registri). «Scrivi (Nome + Freno)» dà due riscontri
         nella stessa riga; con «Roberto Scp3 A» deve aggiungere «si rileggerà «Roberto
         Scp3.A»», e dopo il riavvio dev'essere così (il controller trasforma in punti gli
         spazi in posizione pari, contando da 0). Modo freno 0 e 1 devono restare dopo il
         riavvio. Dopo ogni scrittura aspetta un paio di secondi prima di spegnere. (Qui dentro
         c'è la vecchia voce «`remote-config` v1.5.0 sull'SCP-3».)
      3. Se compare «riletto … invece di …», «rifiutato» o «nessuna risposta», copia il
         registro in fondo alla pagina e mandamelo; anche se nel registro trovi righe
         «risposta inattesa … scartata» o «non la aspettava nessuno» (una risposta arrivata
         tardi o della forma sbagliata). Annota anche quanto ci mette la lettura automatica
         sull'hardware vero (fra un registro e l'altro la pagina aspetta 110 ms, fino a 1,2 s
         per una risposta, e mezzo secondo in più dopo un registro muto).
      4. **Riconnessione**: «Disconnetti» mentre legge, poi subito «Connetti» su un'altra auto
         (o sul modulo): deve ripartire la lettura dell'altra, coi suoi valori, e un registro
         che lì non risponde deve restare vuoto, non col valore della prima.
- [ ] ⭐ **Configuratore scambio: quello che resta** (`lane-config/` 1.1.2, BLE sullo scambio
      XXLC P090; targhetta verde «funziona» dal 01/01/2027, per tua decisione: «sì, mi trovo,
      puoi cambiare»): il 25/12 l'hai usato su uno scambio vero e va (vedi «Fatto»), ma non hai
      provato tutto. Il pulsante si preme **da fuori**, vicino al LED di stato, con un oggetto
      sottile: il LED diventa rosso e la pagina si collega. Restano da provare:
      1. **La lettura a video** (nuova nella 1.1.0): dopo «Connetti», accanto a «Leggi tutto»
         deve comparire «lettura in corso… n/10», poi «✓ letti 10 registri», coi campi pieni
         (firmware 4.03b, MAC del chip uguale all'app ufficiale, data di attivazione).
      2. **Un'opzione cambiata resta**: cambia per esempio il flipper sinistro, «Scrivi nome e
         opzioni», togli e ridai corrente, rientra in configurazione e rileggi.
      3. **Il nome**: scrivine uno nuovo; dopo il riavvio, nell'elenco Bluetooth lo scambio
         deve chiamarsi `LnChg-<nome>`.
      4. Un tempo di riabilitazione di 40 non deve partire (sotto 50 la pagina non scende).
      5. **Il pulsante**: quanto va tenuto perché il LED diventi rosso, se il rosso è fisso o
         lampeggia, e gli altri colori del LED, se li vedi: lo scrivo nella pagina.
      La targhetta è già verde: se una di queste prove non va, dimmelo, e torna gialla.
- [ ] ⭐ **Cosa è successo alla cartuccia SCP-2** (26/12/2026): il 25/12 hai usato il
      configuratore del dongle (`o2-bootloader`) con una cartuccia oXigen per SCP-1/SCP-2, e la
      cartuccia è rimasta in uno stato sbagliato. Per capire cosa è successo, dimmi: quale
      dispositivo avevi scelto nel selettore (dongle, chip auto, controller SCP-3) e cosa hai
      premuto (boot, letture, scritture, console); cosa diceva il registro in fondo alla pagina
      (se ce l'hai ancora, «Scarica registro»); cosa fa la cartuccia adesso (LED, display del
      controller, se l'auto risponde); che versione aveva, se la conosci. La pagina è stata
      segnata **difettosa** (targhetta rossa) dal 26/12/2026 al 01/01/2027; ora è «beta»
      (gialla) per tua decisione, ma che cosa sia successo alla cartuccia resta da capire: la
      nota in cima alla pagina lo dice, e la pagina rifiuta ancora ogni dispositivo che non sia
      il dongle, un SCP-3 o un chip auto.
- [ ] ⭐ **Configuratore dongle — le prove che restano** (`o2-bootloader` 2.1.1; **beta**,
      gialla, dal 01/01/2027, per tua decisione dopo le tue prove: «sì, mi trovo, puoi
      cambiare»; era rossa «difettoso» dal 26/12/2026). Di questo elenco non hai detto quali
      passi hai guardato (a parte il tasto «Aggiornamento firmware», che è in «Fatto»), quindi
      resta intero: se qualcuno l'hai già visto, dimmelo e lo spostiamo. Dalla 2.0.0: lettura
      automatica dopo BOOTOK e dopo ogni scrittura, riscontro accanto a ogni pulsante, letture
      di al massimo 5 byte, solo i tre dispositivi (`0c`, `09`, `0a`), modo dell'auto, modo del
      tondo, De Clone, schema delle frequenze (sperimentale) e database dei controller nel
      browser. **Non usarla coi dispositivi vecchi** (cartuccia di SCP-1/SCP-2, interfaccia
      delle cartucce, auto A/B e B1).
      **Le prove di base** (erano quelle «per beta»):
      1. boot sul **dongle**: versione e MAC compaiono da soli, uguali al programma ufficiale;
      2. **reset prima del boot**: apri il debug del dongle (`chron02`), chiudilo **senza
         staccare il dongle**, poi entra in boot da qui: nel registro STOPBOOT → «aspetto che il
         dongle ricompaia» → porta riaperta → BOOT → BOOTOK, e **nessuna auto deve partire**;
      3. **SCP-3 in boot**: ID, pit lane e MAC O2 si leggono da soli; scrivi l'ID (accanto al
         pulsante «✓ scritto e riletto uguale»), riavvia il controller, rientra in boot e
         rileggi: dev'essere rimasto;
      4. **chip auto in boot**: ID e abbinamento si leggono da soli; scrivi l'ID e rileggi.
      **Per «funziona»** (verde), in più:
      5. **abbinamento via dongle provato in pista**: dopo il riavvio l'auto risponde al
         controller scritto nell'abbinamento (anche con «Collega l'auto a questo controller»);
      6. **MAC O2 cambiato e rimesso**: sul tuo SCP-3 vecchio, che ha MAC O2 `00:00`, «De Clone»
         deve leggere da `0x70` il MAC di fabbrica, chiederti conferma, scriverlo e rileggerlo
         uguale; dopo il riavvio le auto vanno riabbinate a quel MAC. (La pagina non scrive mai
         `0x70`: se l'ha scritto un altro programma da quando il controller è acceso, fino al
         riavvio vale quel valore, quindi riavvia il controller prima del De Clone);
      7. **velocità pit lane**: scritta, rimasta dopo il riavvio, e vista in pista;
      8. **dispositivo che smette di rispondere**: in boot su un SCP-3, spegnilo e premi
         «Rileggi tutto» → «lettura fermata… non ha risposto», comandi spenti, e la riga dice di
         uscire, riaccendere il dispositivo in programmazione e rientrare; poi tutto torna a
         posto. Se ti capita un `AB` all'intestazione, annotalo: non sappiamo provocarlo apposta;
      9. **attivazione** su una pennetta non attivata: «non attivato» all'apertura, «Leggi il
         MAC» uguale al programma ufficiale, una chiave sbagliata (`ACTIVFAKE`), quella giusta
         (`ACTIVDONE`), poi il boot; su un dongle già attivato «Leggi il MAC» dice «già attivato»;
      10. **SCP-3 col modulo PA**: il boot deve funzionare come senza modulo (in boot si parla
          con la radio dell'SCP-3, il modulo non c'entra), con la versione dell'SCP-3.
      **Le funzioni nuove**, una per una:
      11. **lettura automatica**: dopo BOOTOK «lettura in corso… n/5» (n/4 sull'auto, n/2 sul
          dongle), poi «✓ letto tutto»; annota quanto dura sull'hardware vero;
      12. **modo dell'auto**: sul chip in boot i quattro pulsanti oXigen, oXigen-SSD, SSD, D132;
          dopo il riavvio l'auto deve comportarsi così, e il configuratore Bluetooth dell'auto
          deve mostrare lo stesso numero nel «modo LED IR» (il 4 là si chiama «Carrera»). SSD e
          D132 chiedono conferma, perché con quei due gli scambi oXigen non vedono più l'auto:
          prova che con «Annulla» non parta niente, e in pista che con SSD lo scambio non le
          faccia più cambiare corsia; poi rimetti 3;
      13. **modo del tondo**: su un SCP-3 prova RCS e TrackCall, ognuno col suo riavvio. A
          grilletto rilasciato, in TrackCall una pressione breve accende e spegne le luci e
          tenuto un po' di più il display mostra il canale (e il debug del dongle vede la track
          call); in RCS ogni pressione va subito al dongle e le luci non si accendono più. Misura
          quanto va tenuto: dal firmware è circa un terzo di secondo, non il mezzo secondo di un
          valore precedente (la pagina dice «circa un terzo di secondo, da misurare»);
      14. **schema delle frequenze** (sperimentale): prova 2 e 4, riavvio e una gara col dongle;
          annota se cambia qualcosa (risposta dell'auto, giri persi), poi rimetti 3;
      15. **database**: salva due SCP-3 coi loro nomi, esporta il JSON, cancella tutto,
          reimporta; «Collega» su un'auto; «Clona» su un altro SCP-3, poi «De Clone» per
          tornare indietro. Il clone comanda le auto dell'altro solo **a parità di ID** (l'auto
          ascolta sul canale del suo ID): con ID diversi la conferma lo dice, e in pista l'auto
          non deve rispondere al clone finché non gli dai lo stesso ID.
      16. **scrittura dopo una lettura di 1 byte** (corretta nella 2.0.1, mai provata): nella
          2.0.0 ID e modo dell'auto si leggevano con 1 byte, e dopo una lettura di 1 byte il
          dongle prende l'intestazione di scrittura per una lettura: con ogni probabilità ogni
          scrittura sull'auto dopo la lettura automatica (che finiva col modo) riceveva `AB`,
          «Collega» compreso, e sul controller ogni scrittura dopo «Leggi» l'ID. Ora si leggono
          con 2 byte. Prova: chip auto in boot, e **senza premere altro** scrivi l'ID: accanto al
          pulsante «✓ scritto e riletto uguale», non «intestazione rifiutata (AB)»; poi un modo
          dell'auto e «Collega». Sul controller «Leggi» l'ID, poi «Scrivi». Infine la console: in
          boot su un SCP-3 leggi `0x02` con **1 byte**, poi scrivi la velocità pit lane dalla
          console: nel registro deve comparire «l'ultima lettura era di 1 byte: prima della
          scrittura rileggo la versione (2 byte)», poi `DO`, `DO` e la rilettura. Se invece vedi
          `AB` all'intestazione, copia il registro e mandamelo. Rimetti poi la velocità di prima.
          ⚠️ Prima di tutto guarda nel piè che la pagina sia almeno la **2.0.1** (sul sito
          oggi c'è la 2.1.1): il dispositivo che
          serve le pagine via USB ha ancora una versione precedente, che legge l'ID con 1 byte e
          non ha nemmeno i blocchi della 2.0.0. Lì «Leggi» l'ID e poi «Scrivi» riceve `AB`:
          quella pagina usala solo per leggere, finché non gli carichi le pagine nuove, e per
          queste prove usa il sito, dal computer.
          Facoltativo, per vedere il difetto con un terminale seriale: `09 12 00 10 02` e annota
          il primo byte, `vv` (la velocità pit lane), poi `09 12 00 02 01` e, 10 ms dopo la
          risposta, `09 02 00 10 01 vv` (riscrive lo stesso valore): oggi `AB` invece di `DO`,
          ma il comando dopo (`09 12 00 00 02`) deve avere la sua risposta, non un altro `AB`
          (quell'AB lo manda il controller, non il dongle). Se `vv` vale `ff` la prova non vale:
          annotalo e dimmelo.
      La targhetta è gialla «beta» dal 01/01/2027 (nell'indice `badge partial` + `badgeBeta`,
      e la nota gialla in cima alla pagina). Per il verde servono le prove da 5 a 10: quando
      le hai fatte, la decisione è tua.
- [ ] **Il tasto «Aggiornamento firmware del dongle», quello che resta** (`o2-bootloader`
      2.1.1): i due esiti li hai visti il 01/01/2027 (vedi «Fatto»). Restano due cose piccole:
      1. **fuori dal boot sul dongle** il tasto è spento e dice perché: non in boot «entra in
         boot», in boot su un chip auto o un controller «serve il boot sul dongle»;
      2. quando il dongle passa in aggiornamento, **dopo quanti secondi cade il collegamento**:
         la pagina aspetta 3 s. Se cadesse più tardi, l'esito direbbe «non è passato in
         modalità aggiornamento» e poi la pagina «dongle staccato» (l'esito di prima sparisce,
         resta nel registro): se ti capita, dimmelo, coi secondi.
- [ ] ⭐ **Riprovare `chron02` dopo il rifacimento (v1.4.0, 14/10/2026)**: prima non mandava lo
      `0x06` all'avvio, quindi il dongle teneva la radio spenta. Ora all'avvio deve mostrare
      «dongle v4.xx · agganciato» e le auto devono guidare subito (lo stato iniziale è la gara
      libera, non più STOP). Prova poi Avvia, Pausa, Stop e Gara libera: da Stop o Pausa, «Gara
      libera» deve rimettere le auto a velocità piena (passa 0,6 s in pace car, perché il
      controller da solo le lascerebbe ferme).
      *08/12/2026*: l'utente l'ha provato poco e **sembra funzionare** → targhetta **beta**
      (gialla, classe `partial`) e nota «beta» in cima alla pagina (v1.6.1). Le prove di Stop,
      Pausa e Gara libera qui sopra restano da fare per esteso.
- [ ] ⭐ **`chron02` 1.8.0 — niente cronometro, e Stop/Pausa dopo una gara** (nuovo,
      24/12/2026): il cronometro che scorreva da solo non c'è più (decisione tua: è un
      debugger). Al suo posto «Dati dai controller»: «nessun dato ricevuto» appena connesso,
      «in arrivo» con un controller acceso, «nessun dato da N s» (giallo) se spegni tutti i
      controller. Poi fai una gara corta (Avvia, qualche giro, Stop): lo stato accanto a
      «Connetti» deve restare «agganciato» e i pulsanti accesi (prima poteva dire «non
      attivato» e spegnerli), e Pausa deve fermare le auto. Se nel registro compare
      «controller N: … non sta fermando l'auto», copiala.
- [ ] **Registro di `chron02`** (08/12/2026, aggiornato il 24/12/2026): le righe «messaggio
      non riconosciuto» che vedevi erano con ogni probabilità **pezzi di dati spezzati** fra
      due letture del browser (il dongle in gara manda solo versione e dati delle auto). Dalla
      1.8.0 i pezzi si ricompongono, quindi **non dovrebbero più comparire**. Se ne vedi
      ancora, copia il registro con auto e controller accesi e mandalo.
- [ ] **Comandi per auto in `chron02`**: «una sola auto, ID 1», comando «Velocità in pit-lane»,
      un valore basso, «Invia» → l'auto deve rallentare in corsia box. Poi Stop e Avvia: il
      limite deve restare (l'app lo rimanda da sola).
- [ ] **Velocità minima in `chron02`**: per tutte, valore 32 → il limite effettivo deve essere
      128 (il controller moltiplica per 4, non per 2 come dice il PDF).
- [ ] **Fattore del tempo sul giro**: cronometra a mano 5-10 giri e confronta con i «conteggi»
      del log giri di `chron02`, per decidere fra 99,25 e 97,7 (si cambia nelle avanzate).
- [ ] **Giri scartati in `chron02`**: dopo Stop passa sul traguardo → il giro non deve contare;
      un giro fatto in pausa non deve comparire alla ripresa; il giro di chi taglia il
      traguardo un attimo prima dello Stop deve contare. Dalla 1.9.3 (le regole sono quelle
      del cronometro 0.10.3, nello stesso modulo): dopo la Pausa la tolleranza è di 1 s
      (dopo lo Stop resta 0,6 s), e il primo giro dopo una ripresa ha nei conteggi anche la
      sosta (il controller non ferma il suo cronometro in pausa): lì lo vedi coi conteggi
      come arrivano.
- [ ] **Riapertura senza staccare il dongle**: chiudi e riapri `chron02` senza staccare il
      dongle → deve comparire la fascia «non ha risposto alla richiesta di versione».
- [ ] ⭐ **Dongle su Android** (nuovo, 15/10/2026, mai provato su un telefono): Chrome su
      Android, dongle attaccato con un cavo **USB OTG**. «Connetti» in `chron02` deve aprire
      la finestra dei dispositivi USB (non delle porte seriali), poi Android chiede il
      permesso; dopo deve agganciarsi come su computer. In `o2-bootloader` prova un boot sul
      dongle (`0c`): il dongle si riavvia, e la pagina deve ritrovarlo da sola. Se Android
      chiede di nuovo il permesso dopo il riavvio, annotalo. Il registro dice «via WebUSB».
- [ ] **Soglia della rampa `0x94` su un SCP-3** (`remote-config` 1.7.0, 15/10/2026): su un
      controller che ha avuto un firmware **fino alla 4.18g**, Avanzato → «Leggi reg» `94`
      (frame `0a 12 94`): annota se vale **`5A`** senza che nessuno l'abbia impostata. Nella
      4.20a la soglia è salvata ma non ha effetto (ce l'ha dalla 4.20b, che si presenta
      ancora come 4.20a). Già che ci sei, la console deve rifiutare una curva `0x93` con il
      5° byte fuori da 1..9 e una soglia fuori da `0x0F`..`0xFA`, dicendo perché.
- [ ] **Code dei comandi del dongle** (`chron02` 1.6.0): con «tutte le auto» manda pit-lane,
      velocità massima, velocità minima, potenza radio e freno → il contatore sotto il
      comando deve dire «5 su 5», e il tempo minimo sul giro (sesto codice) deve essere
      rifiutato con il messaggio. Poi «togli» il freno, Stop e Avvia: il tempo minimo ora
      deve partire e funzionare in pista, e gli altri quattro limiti devono restare attivi
      sui controller (li rimanda l'app). Che il dongle butti davvero un sesto codice non si
      prova da qui: l'app lo ferma prima.
- [ ] **Modulo Power Amplifier** (ora ne hai due, montati sugli SCP-3 nuovi): in `chron02` la
      versione del controller deve essere quella del modulo; il tondo (il freno) deve
      comparire come track call 🏳️, mentre freno e batteria scarica non devono comparire
      mai; spegnendo e riaccendendo l'auto il contatore ⟲ deve salire di **1**, non di 2-4.
      In Bluetooth il modulo deve chiamarsi `SCP3A-…` (menu APP all'accensione, freccia su =
      PA CHIP), e collegandolo a `remote-config` deve comparire la scheda del modulo (vedi la
      voce «La scheda del modulo Power Amplifier»).
- [ ] **Dongle vecchio** (solo se ne hai uno precedente alla 4.13a): `chron02` deve mostrare
      l'avviso giallo sotto i pulsanti di gara (pit-lane e colonna grilletto non arrivano ai
      controller; sulla 4.00 niente comandi per una sola auto); in `o2-bootloader`, in boot
      sul dongle, «Leggi MAC» deve dire che fino alla 4.10a `READMACVL` non risponde.

**DS200 / DS300**
- [ ] **Prova la voce nuova del DS200** — ora DS200 e DS300 sono due sistemi distinti: il
      baud parte da solo e la modalità la mostra la centralina. Verificare che si colleghi
      senza toccare le avanzate.
- [ ] **Confermare il numero di giri programmato** — metti **12 giri** sulla centralina e
      guarda se scrive 12. Lo leggiamo come BCD e torna con la cattura a 25, ma va
      confermato. Si legge in due posti: la card «Programma» del contagiri e il campo
      «Modalità» del cronometro (che ora dice «12 giri (individuali)»).
- [ ] **Gara a tempo o F1**, se la centralina lo permette — ora l'app le **riporta** invece
      di ignorarle. Quel percorso è provato solo con frame costruiti a tavolino.
- [ ] **Secondo giro di prove in pista**: gara annullata (A7), fine gara vera (A4) e record
      finale. La fine gara ora si annuncia **una volta sola** (la centralina manda il frame
      tre volte): da confermare dal vivo.
- [ ] **Nomi dei guidatori** — riprovare a scriverli di seguito, senza ricliccare dopo ogni
      lettera.

**Ponte ESP32 (nuovo, mai provato — e ora c'è anche il TLS e il Bluetooth)**
- [ ] ⭐ **Le pagine sul ponte ora sono alleggerite** (02/01/2027, con la 0.11.0): col
      cronometro a due viste le pagine non entravano più nel filesystem del ponte (839 KB
      su 896, e ogni file occupa blocchi interi). Ora la copia che va sul dispositivo è
      senza commenti (490 KB): è lo stesso codice, controllato token per token, e una gara
      simulata ci corre nei test. Sul ponte vero non l'ha provata nessuno (come tutto il
      ponte). Quando lo carichi (`pio run -t upload` e `pio run -t uploadfs`, o
      l'installer): la pagina deve aprirsi su `http://ds200.local/`, con le due viste, e
      funzionare come dal sito. Se la build del filesystem fallisce, copia il messaggio.
- [ ] **Carica firmware E pagine**: dalla cartella `esp32/`, `pio run -t upload` **e poi**
      `pio run -t uploadfs`. Sono due comandi: il primo mette il firmware, il secondo le
      pagine in LittleFS. Se salti il secondo il ponte funziona lo stesso (i frame escono su
      `/ws`, via Bluetooth e su MQTT) ma la radice te lo dice invece di dare un 404 muto.
      ⚠️ Chi installa dal browser non ha questo problema: da ora l'immagine unita
      dell'installer **contiene anche LittleFS**.
- [ ] **Apri `http://ds200.local/`** — deve rimandare al Cronometro web vero. ⚠️ Rileggendo
      il codice (24/12/2026): oggi la radice rimanda a `/cronometro/` senza parametro, quindi
      nel menu trovi la simulazione (o l'ultimo sistema scelto), non il ponte, e «Connetti»
      va premuto: scegli «DS200/DS300 senza fili (ponte ESP32)» e collegati, l'indirizzo è
      già quello giusto. Per averlo già scelto vedi «Da fare nel codice».
- [ ] **Verifica che le API rispondano ancora**: `/state`, `/info`, `/config`. ⚠️ Il server è
      **cambiato del tutto** (`esp_https_server` al posto di ESPAsyncWebServer): sono le
      rotte più a rischio, perché la regola «la rotta jolly va registrata per ultima» è stata
      riscritta da zero. Se `/state` restituisse una pagina HTML invece del JSON, è quello.
- [ ] **Prova il sistema Bluetooth** (`sistemi/ble.js` ↔ `esp32/src/nus.cpp`): nel Cronometro
      scegli «DS200/DS300 via Bluetooth», il dispositivo deve comparire col suo nome `ds200`.
      È l'unica strada che funziona **dal sito pubblicato** senza configurare niente.
- [ ] **Prova l'https con un certificato tuo**: hai un sottodominio che punta all'indirizzo
      privato → prendi un certificato Let's Encrypt in **DNS-01** e incolla i due PEM su
      `http://ds200.local/cert`. Dopo il riavvio deve rispondere anche su `https://…/`, e dal
      sito pubblicato deve funzionare `wss://<il tuo nome>/ws` nelle opzioni avanzate del
      sistema «senza fili». Se l'https non parte, il motivo è sulla seriale.
- [ ] **Decidi sulle partizioni** — `/update` ora dice la verità guardando il dispositivo:
      con `huge_app.csv` c'è una sola area applicativa, quindi **nessun** aggiornamento via
      rete può funzionare (né web né ArduinoOTA). O si passa a due slot (togliendo spazio a
      BLE+WiFi+TLS), o resta l'aggiornamento via USB. È una scelta tua.

**Repo e segreti**
- [ ] ⭐ **Aggiungi i MAC dei tuoi dispositivi al secret `SECRET_SCAN_EXTRA`** (uno per riga:
      i dongle, l'SCP-3, i chip auto; dal 03/12/2026 anche i pezzi nuovi: il dongle, i due SCP-3
      coi moduli PA e i chip auto. Il MAC di un dongle è il suo numero di serie USB). *Verificato il 15/10/2026*: con lo scanner corretto
      (riconosce un MAC anche in minuscolo, a byte rovesciati o senza separatori) la scansione
      della storia passa verde, eppure i MAC del dongle e dell'SCP-3 nella storia ci sono —
      quindi il secret non li contiene. Dopo averli aggiunti la scansione diventa **rossa**
      finché la storia non viene riscritta: è il comportamento giusto.
- [ ] **Ripulisci la storia dai MAC veri** (force push) — *rinviato dall'utente il 15/10/2026:
      «poi ne parliamo»*. I MAC del dongle e dell'SCP-3 sono in `tools/test-scan-secrets.py`
      dal commit `1699c79` a `fac5a05` (non nei messaggi di commit). Finché non è fatto,
      «Scansione segreti» fallisce sulla storia se il secret `SECRET_SCAN_EXTRA` li elenca — ed
      è giusto così: quel rosso è il promemoria. Dopo il force push ogni clone va rifatto.
      Da ripulire insieme (26/12/2026): i **due byte bassi del MAC dell'SCP-3 vecchio**, usati
      per sbaglio come MAC O2 del controller finto in `tools/test-o2bootloader.js` nel commit
      `c1a32c3` (tolti nel commit dopo) e, da prima, come esempio di incolla in questo file.
      Sono 2 byte, quindi lo scanner non li vede: vanno cercati a mano.

**Ninco**
- [ ] **Prova sul campo del contagiri** (il cavo ce l'ha già). Targhetta **mai provata**.
- [ ] **Auto 8, cifre della benzina invertite** — l'ottava auto viene letta con le due cifre
      scambiate (`42` → `24`). È documentato, ma la fonte non sa dire se valga per tutte le
      power base. Se i valori sono giusti *senza* lo scambio, va cambiato il default della
      casella «auto 8: cifre benzina invertite» in `web/ninco/index.html` (ora è **attiva**).
- [ ] **Cattura reale** — esportarla dalla power base e usarla per verificare la decodifica
      sui casi che la documentazione non copre (modalità GP, gara in pausa, fine gara,
      rifornimenti).

**Sito — tutte le pagine**
- [ ] ⭐ **Cronometro offline dopo il DS200** (service worker corretti, sito 2.28.0): apri il
      Cronometro web, poi il contagiri DS200, poi stacca la rete (modalità aereo) e **riapri
      il Cronometro: deve aprirsi**. Prima le due PWA si cancellavano la cache a vicenda, e
      il cronometro offline non partiva più. Già che ci sei, riapri anche il DS200 offline.
- [ ] **Tema chiaro, a occhio** (sito 2.28.0): con il tema chiaro (pulsante 🌗 → ☀️, oppure il
      sistema in chiaro) scorri l'indice, il Cronometro, il DS200 e un'app oXigen: link,
      targhette, avvisi gialli, pulsanti blu e fasce rosse devono leggersi bene (prima accento
      e colori di stato restavano quelli del tema scuro). Apri il selettore della lingua: le
      voci devono leggersi in chiaro e in scuro. Prova anche il tema forzato a 🌙 con il
      sistema in chiaro: deve essere scuro dappertutto, tendine comprese.
- [ ] ⭐ **Togliere il disclaimer «progetto non ufficiale»** — decisione dell'utente: va tolto,
      ma **solo dopo aver provato le app** (le voci oXigen qui sopra). Sta in `web/i18n.js`
      (`SHARED.disclaimer`) e nei dizionari di cronometro e DS200 (`disclaimer`); da
      riscrivere come dirà Slot.it, non da cancellare e basta (le note su marchi e garanzia).
- [ ] **Francese e tedesco** (15/10/2026): tutte le app ora hanno 5 lingue, ma le traduzioni
      nuove le ha scritte Claude. Se qualcuno di madrelingua può dare un'occhiata, è il
      momento: i termini scelti sono «manette» e «Handregler» per il controller.

### Cronometro web — le prossime tappe
Motore, simulatore, modalità *pratica* e *GP a giri*, guidatori modificabili, voce, 5 lingue
e PWA ci sono già (`web/cronometro/`, v0.3.0). I sistemi veri arrivano uno alla volta:
- ✅ **sistemi DS200 e DS300** (`sistemi/ds200.js`, due voci distinte) — riusano il decoder di
      `web/ds200-ds300/ds200.js` (caricato dalla pagina, non duplicato). **Provato su
      centralina vera** e sistemato con la cattura dell'utente (vedi sotto). Il record
      finale porta il tempo TOTALE, non un giro: resta a registro e non entra in classifica.
- [ ] **sistema Ninco** — parser in `web/ninco/ninco.js`. `caps`: `position` (la manda la
      base), `fuel`, `slotLabel:'car'`. Il tempo sul giro è per differenza fra due totali.
- ✅ **sistema ponte ESP32** (`sistemi/esp32.js`) — la stessa centralina senza cavo al
      computer. ⭐ **NON è un protocollo nuovo**: il firmware mette il frame GREZZO dentro
      il JSON che manda su `/ws`, e il sistema lo dà allo **stesso decoder** del cavo,
      ereditando da `Ds200Sistema`. Perciò il file è corto e non c'è un secondo formato da
      tenere allineato. Il test E2E rigioca la **stessa cattura** per questa strada e
      pretende la stessa identica classifica. **Mai provato su hardware.**
- ✅ **sistema BLE** (`sistemi/ble.js`) — lo **stesso ponte**, per Bluetooth invece che per
      rete. Eredita anch'esso da `Ds200Sistema`: cambia solo il trasporto. ⭐ Esiste per una
      ragione sola ma pesante — **il contenuto misto**: una pagina `https://` non può aprire
      un `ws://` verso un indirizzo di LAN, e nessuna autorità firma un certificato per un IP
      privato. Web Bluetooth invece parla al dispositivo direttamente, senza rete e senza
      certificati: è **l'unico trasporto che funziona dal sito pubblicato** senza configurare
      niente. In cambio niente iOS, un client per volta, una decina di metri — cioè
      esattamente i tre casi che copre il WebSocket. Non sono alternative: il ponte le espone
      **tutte e due insieme**. Il test E2E rigioca la stessa cattura anche per questa strada,
      spezzando i frame **20+1 byte** come fa il NUS. **Mai provato su hardware.**
- ✅ **sistema oXigen** (`sistemi/oxigen.js`, cronometro 0.6.0) — l'unico con
      `control:true`: la gara la comanda l'app. ⭐ **Il protocollo non sta lì**: è
      `web/oxigen/dongle.js`, tirato fuori da `chron02` e usato da tutti e due (come il
      decoder del DS200), con i testi in comune in `web/oxigen/testi.js`. Il sistema traduce
      soltanto: «Via!» = STOP, semaforo (F1 di serie, o 2/3/5 s; dalla 0.7.0 luci e suoni,
      vedi «Il semaforo»), GARA allo spegnimento (`caps.startSequence`: il motore parte lì,
      non al click); Pausa = PAUSA; Riprendi = lo stato di prima
      (GARA, o gara libera in pratica: andare in GARA azzererebbe il dongle); traguardo e Stop
      = STOP (o gara libera, nelle avanzate); Azzera = gara libera. Posti: **20**, gli ID di un
      SCP-3 (il dongle ne gestisce 24, e chron02 li mostra tutti; qui un ID oltre il 20 va
      solo nel registro). Al motore arrivano i giri del controller, contati da quando il
      motore guarda, quindi comanda quello. Pausa e Riprendi cambiano il motore **solo se
      il dongle è agganciato** (`pronto()`): altrimenti il comando non partirebbe, e la
      pagina direbbe «In pausa» con le auto che girano. Provato il 24/12/2026: da computer la
      0.6.0, «pare funzionare», coi due bug corretti in 0.6.1 (vedi la trappola sulle letture
      spezzate), da riprovare con la versione corretta; su iPad, con la pagina servita da un
      dispositivo collegato, la 0.6.0 e la 0.6.2 «funzionano bene». Targhetta **beta** dalla 0.6.3,
      verde («provato su hardware», `fiducia: "ok"`) dal 01/01/2027, per decisione dell'utente
      dopo le sue prove; la gara a manche in pista resta da provare.
      ⭐ Dalle prove del 01/01/2027 (tutto letto sul comportamento dei dispositivi e provato
      contro una pista finta che tiene i tempi, `tools/oxigen-finto.js`; **niente ancora
      misurato in pista**): **fra le manche PAUSA, non STOP** (opzione avanzata «Fra le
      manche»: «Pausa» di serie, «Stop (come prima)» di ripiego), il **primo giro dopo
      «Riprendi» senza tempo**, e nel modulo del dongle i giri che la 4.15 trattiene in
      pausa. Le regole stanno in «La gara a manche» (qui sotto, «Fra le manche, con oXigen»),
      in «Scelte già prese» e nei commenti di `web/oxigen/dongle.js` («I giri») e di
      `sistemi/oxigen.js` (`halt`). Dalla revisione (0.10.3, stessa avvertenza): i giri
      arrivati a motore in pausa vanno al motore a «Riprendi» (`_attesa`); nella gara a
      manche il passaggio in frenata dopo una Pausa conta (`command('pause', {serie})`); nel
      modulo, il giro trattenuto che in pausa non si vede (`tardi`) e la pausa più corta
      della tolleranza.
- ✅ **menu limitato `?sistemi=`** (cronometro 0.6.3) — `cronometro/?sistemi=oxigen` lascia
      nel menu solo oXigen, già scelto; più nomi con la virgola. Serve a un dispositivo che
      serve il sito: apre il cronometro coi soli sistemi che offre. Le regole stanno in
      `SISTEMI.ammessi` (`sistemi/registry.js`, funzione pura provata in `race.test.js`), il
      menu in `fillSystems` (`app.js`). Vedi «Cronometro web — com'è fatto».
- ✅ **il semaforo** (cronometro 0.7.0) — luci nel pannello del tempo, suoni Web Audio, F1
      di serie; vedi «Il semaforo» in «Cronometro web — com'è fatto».
- ✅ **voce configurabile e suoni di gara** (cronometro 0.8.0) — le parti degli annunci una per
      una, l'ultimo giro, cinque suoni di gara; vedi «Voce e suoni» in «Cronometro web — com'è
      fatto».
- ✅ **il tabellone come lo vuole chi fa le gare** (cronometro 0.8.1) — la striscia al posto del
      grande orologio, giri e ultimo giro alla stessa misura, il migliore piccolo, il distacco
      calcolato nel motore (un tempo finché si è nello stesso giro), il semaforo come banda,
      «ultimo giro» a voce di serie; e il registratore che tiene fermi GP e pratica. Vedi «Il
      tabellone».
- [ ] **Semaforo, il seguito** (rimandato dalla 0.7.0, da decidere dopo le prove):
      - semaforo anche su «Riprendi» con oXigen (oggi riprende subito: si dovrebbe restare
        in PAUSA durante le luci e poi andare in GARA, e Pausa/Riprendi sono appena state
        sistemate);
      - falsa partenza: con oXigen non si rileva (in STOP il controller manda potenza zero
        qualunque sia il grilletto); col DS200 è affare della centralina;
      - Ninco: non è ancora un sistema del cronometro, e senza comandi un semaforo sarebbe
        solo uno spettacolo;
      - compensare il ritardo della radio mandando GARA un po' prima: solo dopo averlo
        misurato in pista;
      - annullare anche quando i timer del browser arrivano molto in ritardo (oltre
        `visibilitychange`), con una soglia sul passo del via;
      - conto alla rovescia detto a voce: la sintesi su iOS parte con un ritardo variabile e
        andrebbe fuori tempo coi bip;
      - `navigator.audioSession.type = 'playback'`, per suonare anche col silenzioso:
        interrompe la musica di chi ascolta, quindi è una scelta dell'utente dopo la prova;
      - volume regolabile (gli altri suoni, passaggio, giro migliore, record, ultimo giro e
        bandiera, ci sono dalla 0.8.0, ognuno con la sua casella: vedi «Voce e suoni»);
      - vibrazione: su iOS non esiste, e un tablet a 2 m non la sente;
      - schermo intero e Wake Lock: il Wake Lock chiede https, quindi
        non funziona sull'iPad servito in http;
      - tarare le luci del DS sui tempi veri della centralina: serve un video o una cattura
        con gli orari;
      - etichetta «Annulla il via» sul pulsante Stop durante le luci: costa testo in 5 lingue
        e larghezza a 320 px; per ora lo spiega la nota dei comandi.
- ✅ **la gara a manche** (cronometro 0.9.0) — più manche a tempo, le auto che restano dove
      si fermano, il totale col pezzo di giro stimato, l'esito fra le manche con la
      proiezione a fine gara, la pausa quando la pagina va in secondo piano. Solo coi sistemi
      che comanda l'app. Vedi «La gara a manche» in «Cronometro web — com'è fatto».
- ✅ **la serie a manche con la centralina DS200/DS300** (cronometro 0.10.0, **mai provata su
      hardware**) — ogni gara della centralina è una manche, le corsie che ruotano (dispari su,
      pari giù), il totale coi giri della centralina, il settore scritto a mano come
      spareggio, il foglio e il CSV. Un modulo accanto al motore (`serie-ds.js`), che col
      motore e coi sistemi non ha toccato niente. Vedi «Le manche col DS200/DS300» in
      «Cronometro web — com'è fatto». Dopo la prova al club: la proiezione dentro la manche
      coi programmi a tempo, se la durata del programma si conferma leggibile; due schede
      aperte sulla stessa serie (oggi vince l'ultima che salva).
- ✅ **le due viste** (cronometro 0.11.0, approvate dall'utente sulle tavole il 02/01/2027;
      provate solo coi test, in Chromium) — il tabellone a tutto schermo e le impostazioni in
      cinque sezioni, con l'indirizzo che dice la vista, l'invito a pista scollegata e la
      riga della gara in corso in cima alle impostazioni. Motore e sistemi a zero righe.
      Vedi «Le due viste» in «Cronometro web — com'è fatto».
- [ ] **qualifiche** — dopo la gara a manche. Il **GP a tempo** non serve più come modalità
      a sé: è la gara a manche con una manche sola (il menu la chiama ancora «Gara a manche»;
      la voce al via dice «Via!, gara a tempo»).
- [ ] **guidatori con database, punti e classifica di campionato** — richiesta dell'utente,
      rinviata a un'evolutiva. Oggi i nomi stanno in `localStorage`.

### Da fare nel codice
- [ ] **Il ponte ESP32 apra il cronometro col suo sistema già scelto**: `rottaRadice` in
      `esp32/src/web.cpp` rimandi a `/cronometro/?sistemi=esp32,ble` (o solo `esp32`)
      invece che a `/cronometro/`. Il cronometro sa farlo dalla 0.6.3 (`?sistemi=`); serve
      un firmware nuovo, quindi è una modifica a parte. Non lo collega da solo: «Connetti»
      resta un gesto.
- [ ] **OTA e partizioni** — *verificato*: `huge_app.csv` ha una sola area applicativa, e
      `/update` ora lo **dice guardando il dispositivo** (`esp_ota_get_next_update_partition()`
      torna NULL) invece di offrire un modulo che fallisce. Resta la scelta: partizioni a
      doppio slot (meno spazio per BLE+WiFi+TLS, e con il TLS il firmware è a 1,4 MB su 1,75
      che ne avanzerebbero) oppure tenersi l'aggiornamento via USB. **Decisione dell'utente.**
- [ ] **L'installer ESP32 è solo in italiano** — non è passato per `i18n.js` come il resto.
      **È una bozza e resta così** (decisione dell'utente, 15/10/2026): si traduce quando
      smette di esserlo. (Oggi è `web/esp32-installer/index.html`.)
- [ ] **Dipendenza esterna da unpkg** in `web/esp32-installer/index.html` (esp-web-tools).
      Per un sito 100% autonomo va incorporata: serve un bundler, è un modulo ES con
      dipendenze sue. Finché resta, quella pagina **non funziona offline** — ed è l'unica.
### Fatto (per non riaprirlo)
- ✅ **Le prove del 01/01/2027** (dal sito pubblicato, Chrome su computer, dongle ufficiale,
  controller SCP-3; cronometro 0.10.1, configuratore del dongle 2.1.0). Con le parole
  dell'utente dove le ha scritte:
  - **gara a manche con oXigen**: allo scadere l'auto «si è fermata da sola»; nel registro la
    pausa automatica a pagina nascosta è scattata due volte (PAUSA al dongle, poi
    «Riprendi»). Su computer queste due vanno; restano l'iPad («lo provo dopo») e gli altri
    punti della voce «La gara a manche». L'auto ferma poco prima del traguardo, al via della
    manche dopo: «non mi sembra abbia preso il giro»; ma il registro mandato dopo dice «auto
    2: giro 1, 174 conteggi = 1.75 s» subito dopo il GARA della seconda manche, senza la
    riga sul primo dato dopo il via: il sistema quel passaggio l'aveva preso. Da lì la
    0.10.3 (lo schermo che mostra un giro contato senza tempo, e la Pausa fra le manche): le
    prove da rifare sono nella voce «Cronometro 0.10.3», in «In carico all'utente»;
  - **GP con oXigen**: Pausa ferma le auto e Riprendi riparte coi giri di prima, «anche se
    parto vicino al traguardo»; dopo Stop lo stato resta «agganciato». Erano i due difetti
    visti da computer con la 0.6.0, corretti nella 0.6.1 (le letture spezzate): confermati.
    Gli altri passi restano nella voce «oXigen nel Cronometro web, da computer»;
  - **la voce italiana** dopo aver ricaricato la pagina con la voce accesa: «ok funziona»
    (era il primo difetto della 0.9.0, corretto nella 0.9.1). Restano l'iPad, il cambio di
    lingua della voce e il contagiri DS200;
  - **il semaforo scelto a dongle collegato** vale dal «Via!» subito dopo: «ok, perfetto»
    (il secondo difetto della 0.9.0). Restano la simulazione e la scelta a luci accese;
  - **cambio di lingua a dongle collegato**: «ok su Chrome» (0.10.1); l'iPad «lo testo dopo»,
    col DS200/DS300 non provato;
  - **il tasto «Aggiornamento firmware (DONGLEDFU)»** del configuratore, in boot sul dongle:
    ha visto tutti e due gli esiti, «non è passato in modalità aggiornamento» col dongle
    ufficiale, come previsto, e «passato in modalità aggiornamento» con un dongle che lo
    supporta. Era la voce «Configuratore dongle 2.1.0 — il tasto «Aggiornamento firmware del
    dongle»»; quello che resta (il tasto spento fuori dal boot, i secondi) ha una voce sua;
  - **due difetti trovati**, corretti nella pubblicazione dopo (cronometro 0.10.2,
    `o2-bootloader` 2.1.1): «quando il dongle si scollega la pagina non lo capisce e devo
    premere prima Disconnetti», e il tasto «Aggiorna» della fascia della versione nuova, nel
    cronometro, che «non dà feedback». Le loro prove sono in cima alla lista.
- ✅ **La fascia «Aggiorna» nelle PWA compare** (01/01/2027: l'utente l'ha vista nel
  cronometro e ha premuto il tasto; era la voce «Fascia «Aggiorna» nelle PWA, alla prossima
  pubblicazione»). Il tasto non dava riscontro: rifatto in `web/aggiorna.js`, per tutto il
  sito.
- ✅ **Il cronometro 0.9.0 servito dal dispositivo che serve il sito (nelle sue due
  versioni USB), e la versione web** (30/12/2026, l'utente: «bel lavoro»). Non ha detto
  quali passi ha guardato, quindi le voci di prova della 0.9.0 restano tutte. Ha trovato due
  difetti, la voce in inglese tornando sulla pagina e la scelta del semaforo che valeva
  «alla seconda gara»: corretti nella 0.9.1 (voce «Cronometro 0.9.1» qui sopra). Ha anche
  riportato come si corre a manche nei club (rotazione delle corsie, settori della pista,
  proiezioni): da discutere.
- ✅ **Le sei domande sulla gara a manche** (26-27/12/2026, risposte dell'utente; il progetto
  le aveva al §7). Per le prime tre «vai con le tue scelte»:
  1. fra una manche e l'altra le auto **restano dove si sono fermate**: una corsa sola del
     motore, con soste (il «conto A»);
  2. «finali di gara a fine manche» = la **proiezione dei giri a fine gara**, mostrata a fine
     di ogni manche (colonna «A fine gara», intera, «→97»);
  3. la manche dopo parte con **«Via!»**, non da sola (il conto dell'intervallo è
     indicativo);
  4. **Stop a metà manche chiude tutta la gara**, come la bandiera anticipata del GP;
  5. ⚠️ **cambia il progetto**: quando la pagina passa in secondo piano durante una manche
     che corre, **la manche va in pausa da sola** (motore e auto), e si riprende solo con
     «Riprendi»; solo nella gara a manche (il GP e la pratica restano come sono);
  6. il difetto della classifica che si cancellava è già corretto nella 0.8.2.
  Tutto nella 0.9.0, scritto in «Scelte già prese».
- ✅ **La classifica finale che si cancella** (26/12/2026, decisione dell'utente: «correggi»;
  corretta nella 0.8.2): a gara finita o interrotta, quando la gara la comanda l'app
  (simulazione, oXigen), un passaggio col numero di giri più basso vale solo «il posto c'è», e
  la classifica finale resta. Col DS200/DS300 (comanda la centralina) la rete di sicurezza
  resta com'era; resta com'era anche la pratica interrotta, che il passaggio fa ripartire (i
  due casi della pratica con oXigen che restano aperti sono nella voce «Da decidere: la
  pratica con oXigen dopo Disconnetti»). Il perché sta in «Scelte già prese» («Rete di
  sicurezza»). La prova sull'hardware è il punto 11 della voce «Il tabellone da box».
- ✅ **Le tre scelte di serie di voce e suoni del cronometro** (26/12/2026, decisione
  dell'utente; erano nella voce «Cosa dice la voce e cosa suona»): scritte in «Scelte già
  prese» («Voce e suoni di serie»), in «Cronometro web — com'è fatto».
- ✅ **Le tre targhette del 01/01/2027** (decisione dell'utente dopo le sue prove: «sì, mi
  trovo, puoi cambiare»): configuratore del dongle da «difettoso» a «beta», configuratore
  dello scambio e oXigen nel cronometro da «beta» a «funziona». Dove e come: «Targhette di
  stato — la convenzione».
- ✅ **Configuratore dongle degradato a «difettoso»** (`o2-bootloader/` 2.0.0, 26/12/2026,
  decisione dell'utente: «aggiungi tutto, ma degradiamolo a buggato»). Il 25/12 l'utente
  l'ha usato con una cartuccia oXigen per SCP-1/SCP-2, e la cartuccia è rimasta in uno stato
  sbagliato (dettagli ancora da chiedere: voce «Cosa è successo alla cartuccia SCP-2»).
  Targhetta rossa (`broken`, «difettoso») e nota rossa in cima; la pagina parla solo coi suoi
  tre dispositivi e legge al massimo 5 byte. Le prove per riportarla su stanno nella voce
  «Configuratore dongle 2.0.1».
- ✅ **Configuratore scambio usato su uno scambio vero** (`lane-config/`, 25/12/2026):
  l'utente ha scoperto che il pulsante si preme **da fuori**, vicino al LED di stato, con un
  oggetto sottile (spillo, attrezzo della SIM, pin di un cavetto Dupont): il LED diventa
  rosso e la pagina si collega. Ha cambiato le impostazioni e sembra andare, senza provare
  tutto → targhetta **beta** e testo del pulsante corretto in 1.1.0 (26/12), e lo stesso
  nella guida rapida (1.9.1, riga «Scambio già attivato»). Era la voce «Configuratore
  scambio … mai provato»; quello che resta sta nella voce «ora beta».
- ✅ **`chron02` rinominata «Debug del dongle oXigen»** (26/12/2026, richiesta dell'utente:
  si confondeva col Cronometro). «chron02» resta in piccolo sotto il titolo, e l'indirizzo
  resta `chron02/` (link, segnalibri, il dongle di rete che serve le pagine). Nel codice e
  nei documenti tecnici il nome `chron02` resta.
- ✅ **Configuratore controller promosso a «funziona»** (`remote-config/` 1.9.0, 25/12/2026,
  decisione dell'utente): ha cambiato MAC O2 e nome di un SCP-3 dalla pagina, una lettura
  della memoria del controller conferma i valori salvati, e il controller comanda l'auto
  (la voce qui sotto). Targhetta dell'indice da `partial` a `ok`, tolta dalla pagina la nota
  «funziona solo in parte» (la chiave condivisa `oxigenPartial` di `i18n.js`, che usava
  solo lei, non c'è più). La parte nuova, la scheda del modulo Power Amplifier, dice da sé
  «mai provata», e la card dell'indice lo scrive accanto: la targhetta è della pagina.
- ✅ **Cambio MAC dal configuratore controller** (`remote-config/`) — 25/12/2026, su un SCP-3
  nuovo: dopo il cambio del MAC O2 (e del nome) dalla pagina, una lettura della memoria del
  controller ha il MAC nuovo, salvato, e l'utente dice che il controller comanda l'auto. Era la
  voce «il cambio MAC adesso dovrebbe tenere», dopo la correzione del 14/10 (`0x9f`, il ripristino
  del MAC di fabbrica, non va mandato dopo `0x90`). Con il modulo Power Amplifier montato vale lo
  stesso: le impostazioni stanno nel controller, che le passa al modulo.
- ✅ **oXigen nel Cronometro web su iPad** — 24/12/2026, confermato dall'utente: col
  cronometro servito in http da un dispositivo collegato via USB, su iPad «funziona bene»
  (con la 0.6.0 e con la 0.6.2). Detto in generale, senza un elenco dei passi visti: per
  questo i passi della voce «da computer» restano tutti. Da lì la targhetta del sistema è passata da «mai provato»
  a **beta** (0.6.3), e la nota in cima al cronometro e la card dell'indice dicono «beta».
  Restano la prova da computer (voce «oXigen nel Cronometro web, da computer») e la voce
  che ogni tanto non parte (voce a parte).
- ✅ **Il timer di `chron02` tolto** (decisione dell'utente, 24/12/2026, `chron02` 1.8.0):
  col sistema oXigen nel cronometro, `chron02` è un debugger puro. Scorreva da solo mentre
  lo stato era GARA, cioè raccontava una gara che nessuno gli aveva detto; il tempo vero lo
  misurano i controller e arriva nei giri. Al suo posto «Dati dai controller», da quanto
  non arriva un dato: un fatto sul collegamento, come nel contagiri DS200.
- ✅ Pages attivo, con dominio personalizzato → `https://robertodisanto.it/slotcar/`
- ✅ **Enforce HTTPS** attivato dall'utente (senza, Web Serial/Bluetooth non esistono)
- ✅ GitHub Secret `SECRET_SCAN_EXTRA` caricato dall'utente
- ✅ Workflow «Scansione segreti» riattivata dall'utente il 15/10/2026 (GitHub l'aveva spenta
  per inattività il 5/10). Se la spegne di nuovo, la scansione dei file c'è comunque anche
  nella CI di ogni push; quella della storia solo lì.
- ✅ Firmware della power base Ninco dell'utente = **l'ultima** ⇒ ≥ 1.08 ⇒ **i tempi sul
  giro arrivano** (pacchetto `D` ad ogni passaggio)
- ✅ `chron02` e `o2-bootloader` pubblicate; **`dongle-debug` rimossa** perché ridondante
  (gara e telemetria stanno in `chron02`, le info in `o2-bootloader`, e la sua «zona
  pericolosa» con i comandi distruttivi non serviva)
- ✅ **Configuratore auto** (`car-config/`, BLE sul chip) — 08/12/2026: provato dall'utente
  su un chip vero, funziona. Targhetta dell'indice promossa da `untested` a `ok` e tolta
  dalla pagina la nota «mai provata su hardware vero» (v1.7.1, sito 2.31.0). Era la voce
  «targhetta mai provata» di «In carico all'utente».
- ✅ **`chron02`, «Perché il dongle veda il controller»** (1.7.0) — 21/12/2026, confermato
  dall'utente: con la cartuccia analogica l'SCP-3 lavora in analogico (basta inserirla, non
  serve cambiare firmware), quindi per oXigen va tolta; e due controller in pista non devono
  avere lo stesso ID. La frase del manuale «analog and digital cartridges require different
  firmware» riguarda con ogni probabilità le cartucce **digitali** (Carrera, SSD).

---

## Regole d'oro

- ⭐ **I difetti trovati si correggono, senza chiedere** (regola dell'utente, 30/12/2026: «è
  ovvio che devono essere corretti»). Un difetto trovato in revisione o di passaggio, in questa
  repo, si corregge nello stesso lavoro, col suo test che fallisce prima e passa dopo, e si dice
  nel rapporto cosa era e cosa si è fatto. Si chiede **solo** quando la correzione cambia una
  regola o una scelta dell'utente (chi vince, cosa conta come giro, cosa dice la voce, una
  scelta scritta in «Scelte già prese»): allora si propone e si aspetta. E vale sempre la
  regola fissa di non rompere niente: GP, pratica, gara a manche e serie della centralina
  restano identici, e il registratore e i test che ci sono non si toccano per farli passare.
- ⭐ **A OGNI risposta, in fondo, stampa l'elenco «cosa tocca a te»** — richiesta esplicita
  dell'utente. La fonte è la sezione **«In carico all'utente»** qui sopra, non la memoria
  della conversazione: da lì si legge e lì si aggiorna. Quando l'utente conferma una prova
  la voce si sposta in «Fatto»; quando una modifica ne crea una nuova, si aggiunge **nello
  stesso commit**. Motivo: le voci tenute solo a mente sono già sparite due volte (le prove
  sulle app oXigen), e un elenco che perde pezzi è peggio di nessun elenco — l'utente crede
  di aver finito.
- **Branch: `master`.** Richiesta esplicita dell'utente, niente branch inutili.
- **`web/` è il sito.** Il workflow `pages.yml` la pubblica tal quale ad ogni push su
  `master`. Percorsi **sempre relativi**: il sito sta in un sottopercorso.
- **Tutto è sorgente: si modifica qui, e basta.** Non c'è più niente di copiato da altre
  repo, quindi niente sync e niente patch: si aprono i file e si cambiano.
- ⭐ **Niente materiale proprietario: questa repo è PUBBLICA** (regola fissa dell'utente,
  rivista e confermata il 14/10/2026). Le web app diventeranno programmi **ufficiali**
  Slot.it, quindi devono saper fare tutto quello che serve: qui va **tutto quello che serve
  a un client** per parlare con i dispositivi (formati dei frame, registri e loro
  significato, tempi, come evitare i bug noti), scritto come comportamento ("il dongle
  accetta ID da 1 a 24"). Non ci vanno mai: **codice dei firmware** o citazioni dei
  sorgenti (nomi interni di variabili e costanti, "dai sorgenti", numeri di issue della repo
  privata); l'**algoritmo della licenza** o come aggirarla (l'app inoltra la chiave che
  l'utente ha ricevuto da Slot.it, non la calcola mai); analisi delle **debolezze di
  sicurezza** o come sfruttarle; i **MAC e i dati personali** dei dispositivi dell'utente.
- ⭐ **Il firmware NON contiene una copia del sito.** Le pagine stanno in LittleFS e ce le
  mette `esp32/scripts/copy_webapp.py` ad ogni `pio run`. C'era un `src/web_index.h`
  incollato a mano ed è invecchiato per mesi in silenzio: quando l'abbiamo tolto aveva
  ancora la tavolozza rossa, un suo dizionario a 5 lingue e il cronometro che scorreva da
  solo — cioè proprio l'antipattern appena eliminato dall'app vera. Conseguenza pratica:
  **il filesystem fa parte del prodotto**. `pio run -t upload` da solo installa un ponte
  senza interfaccia; serve anche `uploadfs`, e l'immagine unita dell'installer include
  `littlefs.bin`.
  ⭐ **La copia è ALLEGGERITA** (dalla 0.11.0): i `.js` e i `.css` vanno sul ponte senza
  commenti, senza rientri e senza righe vuote, e nient'altro cambia (nessun nome, nessuna
  riga di codice spostata). Il motivo: la partizione LittleFS è di 896 KB, 224 blocchi da
  4 KB, ogni file occupa blocchi interi, e con le due viste le pagine erano arrivate a 839
  KB (la 0.10.3, 775 KB, occupava 219 blocchi): non entravano più, e `pio run -t buildfs`
  sarebbe fallito (provato costruendo l'immagine sul PC con la stessa libreria del
  filesystem; `pio` qui non c'è). Più di metà di quei byte sono i commenti, che in questa
  repo sono il posto dove sta scritto il perché di ogni regola: restano in `web/`, e non si
  accorciano per fare posto al ponte. Ora la copia è di 490 KB (147 blocchi). Le regole per
  togliere i commenti sono prudenti e stanno nello script (stringhe ed espressioni regolari
  si copiano come sono; al primo dubbio il file va intero, e lo script lo dice; se la copia
  non entra si ferma con un errore). Due controlli nella CI guardano la copia, non i
  sorgenti: `tools/check-ponte.js` la rifà e la confronta con `web/` token per token, con un
  analizzatore vero (acorn: 87 mila token uguali, e gli stessi a capo fra i token), e
  `tools/test-ponte-pagine.js` apre la pagina servita da `esp32/data/` e ci fa correre una
  gara. La pagina resta una sola; sul dispositivo cambiano solo i numeri di riga.
- ⭐ **Il server dell'ESP32 è `esp_https_server`, non ESPAsyncWebServer.** Quello non sa
  fare TLS e il ponte deve terminare lui l'https (niente proxy davanti: richiesta esplicita
  dell'utente). L'alternativa era tenere l'async su :80 e affiancargli un secondo server
  per :443 — cioè **due elenchi di rotte**, la stessa copia-che-invecchia di `web_index.h`
  spostata di un metro. `esp_https_server` sta già nell'SDK (nessuna libreria in più,
  WebSocket compreso) e ha il trasporto come **campo di configurazione**: `registraRotte()`
  gira su entrambi gli ascoltatori e l'elenco esiste una volta sola. Il perché disteso è in
  cima a `esp32/src/web.cpp`.
- ⭐ **Il protocollo del dongle oXigen è uno solo: `web/oxigen/dongle.js`** (avvio con lo
  `0x06`, aggancio, frame di gara, stati, giri da scartare, code dei comandi, fattore del
  tempo sul giro). Lo usano `chron02` e il sistema oXigen del cronometro, e i testi che
  dicono tutti e due stanno in `web/oxigen/testi.js`. Una regola nuova del dongle si scrive
  lì, una volta; le pagine fanno solo interfaccia. Il fattore si salva sotto la chiave
  storica `chron02.lapK`, così vale per entrambe. I byte del dongle si leggono come un
  **flusso** (`taglia`), mai lettura per lettura: vedi la trappola delle letture spezzate.
  Quali giri contano (tolleranze dopo Stop e dopo Pausa, i giri che la 4.15 trattiene in
  pausa, anche quello che non si vede perché ha lo stesso tempo del giro prima, la ripresa,
  la pausa più corta della tolleranza, il primo dato dopo l'Avvia, la sosta nel primo giro
  dopo una pausa) sta scritto in un posto solo, il commento «I giri» sopra `Sessione._auto`,
  coi fatti su cui ogni regola si regge; i test li prova contro `tools/oxigen-finto.js`.
  ⚠️ Il modulo dice quali giri contano; **a chi li dà** è affare di chi lo usa: il motore del
  cronometro in pausa non conta, e il sistema oXigen tiene da parte i giri arrivati in pausa
  fino a «Riprendi» (`sistemi/oxigen.js`, `_attesa`).
- ⭐ **Quello che i configuratori Bluetooth fanno uguale sta in `web/oxigen/ble.js`**: una
  domanda e una risposta (`canale`: chi aspetta si registra prima del frame, una risposta
  della lunghezza sbagliata si scarta, e dopo un silenzio c'è mezzo secondo di quiete in
  cui quello che arriva non lo aspetta nessuno), una
  sequenza alla volta (`coda`: mentre gira, i pulsanti che mandano frame sono spenti; ogni
  sequenza sa di quale connessione è, e alla riconnessione quella vecchia si ferma), la
  lettura di tutti i registri (`leggiTutto`, anche da sola dopo «Connetti»; se la versione
  tace si ferma lì), il riscontro
  di ogni scrittura (`scrivi`: DO/AB/silenzio, poi rilettura e confronto, in una zona
  `role="status"` accanto al pulsante) e la data di attivazione a parole. Lo usano
  `car-config` e `remote-config`; `lane-config` ne usa la lettura di tutti i registri, e
  `o2-bootloader` (che non è Bluetooth) solo il disegno dei riscontri (`riscontro`) e i
  testi: il suo riscontro ha le fasi del dongle (intestazione, dati, rilettura). Registri, byte del dispositivo e divieti restano nella
  pagina, perché cambiano da un dispositivo all'altro. I suoi testi stanno nello stesso
  file (`OXIGEN_BLE_TESTI`, si aggiungono da soli a quelli della pagina: va caricato prima
  di `../i18n.js`), e li controlla `check-i18n.js`. ⚠️ La rilettura non si fa MAI dopo un
  comando (test motore e luci dell'auto: `comando:true`): leggere 0x9a blocca l'auto.
  Dopo un «AB» invece sì: leggere è innocuo, e un dispositivo può rispondere AB dopo
  aver già preso il valore (il riscontro dice «non confermato», mai «non salvato»).
- ⚠️ **I TRE PARSER DEL DS200 devono restare equivalenti**: `web/ds200-ds300/ds200.js` (JS),
  `cli/ds_slot_serial.py` (Python) ed `esp32/src/ds200.h` (C++). Se cambia il protocollo si
  aggiornano tutti e tre insieme ai test. Ora stanno nella stessa repo e li verifica un
  solo workflow — prima erano divisi fra due repo e nessuno controllava che non
  divergessero.
- **Segreti**: hook `pre-commit`/`pre-push` + Action. Attivali con
  `./tools/install-hooks.sh` (una volta per clone). I valori personali **non** vanno nel
  codice: `tools/secrets-denylist.local.txt` (git-ignored) e il secret `SECRET_SCAN_EXTRA`.
- **Versioni**: se pubblichi un aggiornamento alza `web/version.json` **e** `SITE_VERSION`
  in `web/index.html`, altrimenti compare il banner «Aggiorna» a vuoto. Le PWA
  (`ds200-ds300/`, `cronometro/`) hanno una cache propria **cache-first**: lì vanno alzati
  anche `CACHE` in `sw.js`, le query `?v=` e `APP_VERSION` — se te ne dimentichi, chi ha
  già aperto la pagina resta sulla copia vecchia per sempre. Tutte le query portano **la
  versione dell'app**, anche `../ui.css` (era `?v=2`, fermo mentre il foglio cambiava):
  lo controlla `check-versions.js`.
- ⭐ **I colori stanno in `web/ui.css`, uno solo — e lo verifica `check-style.js`**, anche
  quelli scritti nel JavaScript (`style.color = …`, `cssText`, stringhe HTML con
  `style="…"`): gli ultimi due colori a mano del sito stavano proprio lì, in `i18n.js`. Il
  tema chiaro ridefinisce **tutti** i token, accento e stati compresi, e
  `:root[data-theme="dark"]` ripete tutti quelli scuri: un token lasciato fuori da uno dei
  blocchi resta quello dell'altro tema. I `--sem-*` del semaforo del cronometro stanno in
  tutti e quattro i blocchi con gli **stessi** valori, ed è voluto (la barra è scura in
  entrambi i temi: vedi «Il semaforo»). Se
  aggiungi una pagina, linka quello e non ricopiare `:root{--bg:…}`: prima era copiato in
  sette file e aveva già prodotto due rossi e quattro gialli diversi. `ui.css` va caricato
  **prima** dello stile della pagina, così il layout locale vince. Due deroghe, entrambe da
  motivare per iscritto: `colore-esterno: <perché>` su una riga (il nastro di GitHub deve
  restare del colore di GitHub) e `stile-autonomo: <perché>` in cima a un file (lo stub
  `ds200/` disinstalla un service worker: non può dipendere da un foglio che arriva proprio
  da quel service worker).
- ⭐ **La cornice dei debugger sta in `ui.css` sotto `body.app`**: intestazione, riquadri,
  pulsanti, campi, `.pill`, tabelle, `#log`. Una pagina la indossa scrivendo
  `<body class="app">` e sceglie la sua larghezza con `:root{--wrap:NNNpx}`. È **opt-in**
  apposta: dentro ci sono selettori di elemento (`button`, `input`, `table`), e liberi
  arrivavano anche all'indice e al cronometro — che non l'hanno chiesta. Tutto è avvolto in
  `:where()`, che pesa zero: la cornice è ambientata ma resta scavalcabile dal foglio
  dell'app, come promette questo elenco.
- **Le fasce (`.banner`) partono nascoste con l'attributo `hidden` e si accendono SOLO
  togliendolo** (`el.hidden = false`), mai con `style.display`. Stanno in `ui.css` **fuori**
  da `body.app` (è una classe, non arriva da sola dove nessuno l'ha chiesta), così le usano
  anche indice, guida e PWA; e `ui.css` ha `[hidden]{display:none!important}`, quindi
  `hidden` vince su qualunque classe — ma anche su uno `style.display` scritto a mano, che
  da allora non accende più niente. Lo smoke test controlla che nel **markup** ogni
  `.banner` abbia `hidden`.
- **Commit trailer**: mantieni `Co-Authored-By` / `Claude-Session`. **Mai** l'id del modello
  in file committati.
- **Linguaggio (richiesta utente)**: non usare la parola «reverse» (né «reverse engineering»
  o «ingegneria inversa») né nei testi delle app né nelle risposte. Si parla di *analisi del
  protocollo*, *studio*, *ipotesi da confermare*. Vale anche per il metodo JS `.reverse()`,
  che ovviamente resta: è codice, non prosa.
- ⭐ **Cinque lingue ovunque: it, en, es, fr, de** (decisione dell'utente, 15/10/2026). Vale
  per tutti e tre i motori, e `check-i18n.js` lo impone voce per voce. Unica eccezione,
  voluta: l'installer ESP32, che è una bozza e resta in italiano.
- ⭐ **«Controller», non «telecomando»** (decisione dell'utente, 15/10/2026): l'SCP-3 si
  chiama controller in italiano e in inglese, «mando» in spagnolo, «manette» in francese,
  «Handregler» in tedesco. Una parola per lingua, sempre quella: prima si alternavano
  anche dentro la stessa pagina.
- ⭐ **Compatibilità: cosa funziona davvero** (verificato a ottobre 2026), da scrivere uguale
  in tutte le pagine:
  - **Web Bluetooth**: Chrome/Edge su computer, Chrome su Android. Mai iOS né Firefox.
  - **Dongle oXigen** (seriale USB standard, CDC): Web Serial su computer; su Android
    **WebUSB**, con `web/seriale.js`, che fa da sé il lavoro del driver. Su Android si usa
    il WebUSB anche se il Web Serial esiste, perché lì elenca il dongle solo sui pochi
    telefoni che espongono le porte.
  - **Cavi seriali** (DS200, Ninco: adattatori FTDI/Prolific/CH340…): solo Web Serial. Su
    Android c'è da Chrome 148 con Android 17, e il cavo compare solo sui telefoni che
    espongono le porte seriali. Per il DS200 da telefono c'è il ponte ESP32 via Bluetooth.

## Dove investire sulla grafica (decisione presa)

**Il Cronometro web è l'unica app che merita disegno su misura.** Tutto il resto sono
**debugger**: strumenti da leggere, non da guardare. Devono essere *uniformi e leggibili*,
e usare `ui.css` senza personalità propria — una diagnostica bella ma diversa dalle altre
costa manutenzione e non serve a nessuno.

⚠️ Uniformare **non vuol dire buttare via**: se un debugger ha una soluzione migliore
(tipografia, un numero grande leggibile a distanza, una testata più chiara), quella sale
in `ui.css` o nel cronometro, e *poi* si appiattisce il resto.

**Fatto.** Il DS200/DS300 era il caso tipico — nasceva come progetto a sé, con una
tavolozza propria (`--panel`, `--line`, `--accent` rosso) e nessun tema chiaro. Il suo
numero grande è **salito nel cronometro**, dove un orologio ha senso perché il modello di
gara ne possiede uno; poi il DS200 è diventato un debugger come gli altri. (Dalla 0.8.1 anche
nel cronometro il tempo trascorso è piccolo, accanto allo stato: a due metri chi fa le gare
guarda classifica, giri e ultimo giro, e il tempo trascorso per ultimo.)

**Fatto (26/12/2026): il cronometro ha il suo disegno**, il **tabellone da box** — la
proposta «C» fra tre, scelta dall'utente il 26/12/2026, con gli innesti presi dalla «B»
(zeri smorzati, colore del posto) e le correzioni della revisione. Come funziona: «Il
tabellone» in «Cronometro web — com'è fatto».

⭐ **E il suo cronometro è stato tolto, non ridotto.** Scorreva da solo, agganciandosi ogni
tanto ai dati: a centralina spenta continuava a contare una gara che non stava correndo.
**Un debugger non inventa dati.** Ora il numero è *l'ultimo tempo che la centralina ha
trasmesso* — sta fermo finché non ne arriva un altro, e a riposo mostra «—», non
«00:00:00.00» (che sarebbe una bugia con l'aria di un dato). L'unica cosa che scorre da
sola è «da quanto non arriva niente», che è un fatto sul **collegamento** e si legge anche
a centralina spenta. Lo tiene fermo `tools/test-ds200-ui.js`: aspetta tre secondi in
silenzio e pretende che il numero non si sia mosso.

## Cornice della pagina: dove stanno le cose

- **Selettore lingua: in alto a SINISTRA, su tutte le pagine.** A destra c'è il nastro
  «Fork me on GitHub» dell'indice: stando a destra il selettore doveva schivarlo con
  un'eccezione, e il risultato era che cambiava lato fra l'indice e le app. A sinistra il
  margine è libero ovunque, perché il link di ritorno sta nella colonna centrata.
  ⭐ **Un'eccezione, voluta dall'utente (02/01/2027): nel cronometro lingua e tema stanno
  nelle IMPOSTAZIONI**, nell'intestazione di quella vista (a destra, visibili da ogni
  sezione), non sul tabellone: lì ogni pixel in altezza lo perdono i numeri, e senza lingua
  e tema la riga in alto sul telefono è scesa da 70 a 44 px. Il selettore è sempre `#lang`
  con l'aspetto comune (`.langsel`), e il pulsante del tema lo mette `tema.js` accanto a
  lui, come ovunque. Vedi «Le due viste».
- **Link di ritorno: in alto a sinistra**, `<a class="back" href="../">`. (Nel cronometro,
  sul telefono, ne resta la freccia; il nome c'è per il lettore di schermo.)
- ⭐ **Interruttore chiaro/scuro accanto al selettore lingua, su tutte le pagine**
  (`web/tema.js`, caricato da ogni `index.html`). **Tre** stati, non due: *auto* (segue il
  sistema, ed è il predefinito), *chiaro*, *scuro* — un interruttore a due posizioni
  costringerebbe a scegliere, buttando via `prefers-color-scheme`, che per la maggior parte
  della gente è già la risposta giusta. In «auto» l'attributo `data-theme` si **toglie**, non
  si mette a "auto": così tornano a valere la media query e i valori di `:root`.
  ⚠️ È un file a sé perché i motori di traduzione sono **due** (`web/i18n.js`, che si
  disegna il selettore, e quelli di cronometro e DS200, col selettore nel markup): un pezzo
  che deve stare ovunque non può vivere dentro uno dei due.
- **Bandierine nel selettore lingua.** ⚠️ Sono coppie di indicatori regionali: su Windows non
  esistono nel font di sistema e si vedono le due lettere (IT, EN…). Non è un difetto da
  correggere — per questo accanto resta scritto il **nome** della lingua.
- **Il selettore è NEL FLUSSO, non un riquadro flottante.** `i18n.js` lo inserisce subito
  dopo `a.back` se c'è, altrimenti in cima al corpo (l'indice, che non ha ritorno). Era
  `position:fixed` in un angolo, e un riquadro flottante deve schivare qualunque cosa gli
  capiti vicino — sull'indice il nastro, altrove niente: da lì l'eccezione, e dall'eccezione
  il cambio di lato. Nel flusso non schiva niente e scorre col contenuto.
- ⭐ **La cornice è la stessa su tutte le pagine** (gli stub esclusi):
  - **titolo = h1 + « — Slot Car Web Tools»**, e l'h1 è il titolo della card nell'indice,
    nella stessa lingua. Le pagine di `i18n.js` scrivono `<title data-i18n="<chiave dell'h1>">`
    e il suffisso lo aggiunge lui; cronometro e DS200 lo fanno nel loro `applyDom`. Niente
    versione nel titolo, niente emoji negli h1.
  - **fascia «Aggiorna»** in cima: `<div id="upd" class="banner upd" hidden></div>`, VUOTA nel
    markup, accesa dalla pagina con `hidden = false` se `version.json` pubblica per `APP` una
    versione diversa da `APP_VERSION`. ⭐ La riempie **`web/aggiorna.js`**, uno per tutto il
    sito (lo carica ogni pagina che ha la fascia, e `check-i18n.js` lo pretende): testo,
    pulsante (`#updBtn`), riga di stato `role="status"`, conto dei file e barra. Le regole:
    - **i testi sono suoi** (`AGGIORNA_TESTI`, 5 lingue, controllati da `check-i18n.js`), non
      dei tre motori di traduzione, e gli elementi della fascia non hanno `data-i18n`: la
      lingua è quella di `<html lang>`, che tutti e tre i motori scrivono a ogni cambio, e
      quando cambia la fascia si ridisegna da sé **nello stato in cui è** (a metà
      aggiornamento, o con l'errore e «Riprova» a video);
    - **al tocco** il pulsante si spegne (`aria-busy`, e in `ui.css` un segno che gira; col
      movimento ridotto il segno non c'è e resta la riga) e la riga dice cosa succede. Due
      tocchi di fila: conta il primo. Spento, il pulsante perde il fuoco: quando torna
      premibile come «Riprova» glielo si ridà, se al tocco era lì e nessuno l'ha portato
      altrove (chi usa la tastiera lo ritrova sotto le dita);
    - **le pagine servite dalla rete** (tutte tranne le due PWA) ricaricano
      (`pathname?v=<ora>`); se dopo 15 s la pagina è ancora quella, la riga lo dice e il
      pulsante diventa «Riprova»;
    - **le due PWA** lo dichiarano con `AGGIORNA.pwa({ versione: APP_VERSION })`: lì
      ricaricare e basta ridarebbe la copia vecchia dalla cache. Il pulsante prima chiede
      «che pagina daresti adesso a una ricarica?» (`servita`: chiede la pagina a chi la serve
      e legge la versione nella query di `app.js?v=…`): se è già un'altra, la versione nuova
      è arrivata da sola (il browser la cerca quando riapre la pagina) e si ricarica subito.
      Altrimenti segue il service worker in arrivo (quello già in scaricamento, o lo fa
      cercare con `update()`) coi suoi eventi veri: *cerco, scarico, attivo, ricarico*. Il
      conto dei file («12 file su 26» e la barra) sono i messaggi
      `{aggiorna:'scarico', fatti, totale}` che `sw.js` manda mentre si installa: niente
      percentuali inventate (quelli di un'installazione già fallita, che continuano ad
      arrivare, si scartano: vedi le trappole). **Non si ricarica mai sapendo che la
      ricarica ridarebbe la pagina di adesso.** Si ricarica quando `servita` dice una
      versione diversa da questa, e quando la versione nuova del service worker si è
      attivata, a meno che `servita` dica che, presa la pagina, darebbe ancora questa
      versione (allora «il sito non la dà ancora»). Se `servita` non risponde in tempo, o la
      versione attivata non ha ancora preso la pagina, si ricarica lo stesso: la ricarica la
      serve lei, e nella sua cache la pagina è della sua versione (`sw.js` lo pretende). È un
      ragionamento, non una prova. Dopo `update()`, prima di dire che non c'è niente di
      nuovo, si aspetta un secondo l'evento `updatefound` (`nuovo`): per la specifica e in
      Chromium lo scaricamento è già visibile quando `update()` risponde; gli altri browser
      non sono stati provati, ed è solo prudenza;
    - **se non ci si riesce** la riga lo dice e il pulsante torna premibile come «Riprova»:
      il sito non si raggiunge (`update()` fallisce), un file non arriva o il sito dà ancora
      la pagina vecchia accanto al service worker nuovo (l'installazione fallisce, e resta
      al comando la versione di prima con la sua cache), la versione è annunciata ma il sito
      non la dà ancora (niente di nuovo dal service worker), 90 s senza un segno di vita (ogni file arrivato fa ripartire il
      conto: uno scaricamento lento ma vivo non scade). «Riprova» riprende lo scaricamento
      che c'è, se c'è;
    - **senza service worker o senza controller** (la pagina servita in http da un
      dispositivo locale) si ricarica subito, col suo riscontro;
    - in `app.js` delle PWA si usa `window.AGGIORNA`, con la guardia: se chi serve le pagine
      non ha quel file, l'app parte lo stesso e la fascia resta spenta. I tempi stanno in
      `AGGIORNA.tempi` (i test li accorciano).
    Dall'altra parte, in `sw.js` delle due PWA l'installazione scarica i file uno per uno
    con `cache: 'reload'`, non con `cache.addAll`, e mette in cache la pagina solo se è
    della sua versione (se chiama lo stesso `app.js?v=…` dell'elenco: `SEGNO`, con la
    versione che finisce lì: una «1.2.3» sta scritta anche dentro «1.2.30»), altrimenti
    fallisce (vedi la trappola «cache nuova, pagina vecchia»). Lo tiene fermo
    `tools/test-aggiorna.js`, con un sito finto che cambia versione a comando.
  - **piè** `<footer>` (stile in `ui.css`): in fondo `.ver` con `APP_VERSION`, sopra il
    disclaimer — `i18n.js` lo infila dentro il piè, cronometro e DS200 lo scrivono da sé.
    Ogni pagina con una versione la dichiara in `const APP=…,APP_VERSION=…` e
    `check-versions.js` la confronta con `version.json`.
- **L'aspetto del selettore sta in `.langsel` di `ui.css`**, e lo usano tutti e tre i motori
  (quello di `i18n.js` e i due nel markup di cronometro e DS200). Il fondo è **pieno**: la
  tendina delle opzioni la disegna il browser, e con un fondo trasparente in tema scuro le
  voci uscivano chiare su bianco — da cui il `color:#111` a mano che c'era su ogni opzione.

## Targhette di stato — la convenzione

Il colore risponde a **una domanda sola: quanto ci si può fidare?** Le classi
stanno in `web/ui.css`, non ricopiarle.

| classe | colore | significa |
|---|---|---|
| `ok` | verde | provata su hardware vero, **funziona** |
| `partial` | giallo | provata: qualcosa va, qualcosa no. Col testo **«beta»** (`badgeBeta`): provata poco, va, ma non sappiamo ancora tutto (`chron02`; `o2-bootloader` dal 01/01/2027, con la nota gialla `#betaNote` in cima alla pagina, che dice ancora con quali dispositivi non usarla. Nel cronometro un sistema la dichiara con `fiducia: "beta"`: oggi nessuno) |
| `untested` | giallo | **mai** provata su hardware: non lo sappiamo |
| `broken` | rosso | provata, e **non** funziona. Col testo **«difettoso»** (`badgeBroken`): provata, e qualcosa è andato storto, con la nota rossa `.note.bad` in cima alla pagina (`o2-bootloader` dal 26/12/2026 al 01/01/2027; oggi nessuna pagina) |
| `wip` | blu | in costruzione, ci stiamo lavorando adesso |
| `rough` | grigio | esiste ma è appena abbozzata |
| *(nessuna)* | — | pagina statica: non ha uno stato da dichiarare |

⚠️ **Il rosso è riservato a «provato e non va».** «Non lo sappiamo» è giallo:
sono due informazioni diverse, e dipingerle uguali toglie a chi legge l'unica
cosa che gli serve — se vale la pena provarci.

**Le targhette del 01/01/2027** (decisione dell'utente, dopo le sue prove: «sì, mi trovo,
puoi cambiare»): `o2-bootloader` da rossa «difettoso» a gialla «beta»; `lane-config` da
«beta» a verde «funziona» (via la nota della beta); oXigen nel cronometro da «beta» a verde
(`fiducia: "ok"`, che a video è «provato su hardware»; la nota in cima al cronometro e la
card dell'indice dicono lo stesso). La targhetta è della pagina, non di ogni sua funzione:
la gara a manche con oXigen e la serie a manche con la centralina restano «da provare» dove
sono descritte, e i blocchi di `o2-bootloader` (solo `0c`, `09`, `0a`; letture di al massimo
5 byte) restano tutti.

## Controlli (nessun hardware)

```bash
node tools/check-links.js                     # link interni + nessun percorso assoluto
node tools/check-versions.js                  # versioni nel codice == version.json (+ FW_VERSION == manifest)
node tools/check-style.js                     # i colori vengono TUTTI da ui.css (anche nel JS)
node tools/check-i18n.js                      # ogni chiave in tutte le lingue del suo motore, niente testo non tradotto
python3 tools/scan-secrets.py                 # segreti nei file
python3 tools/scan-secrets.py --history       # segreti in tutta la storia
python3 tools/test-scan-secrets.py            # le regole dello scanner
node web/ds200-ds300/ds200.test.js            # parser DS200 — JS
cd cli && python3 -m pytest tests/ -q         # parser DS200 — Python
g++ -std=c++17 -I esp32/test_host -I esp32/src esp32/test_host/test_ds200.cpp -o /tmp/t && /tmp/t
node web/ninco/ninco.test.js                  # parser Ninco
node web/oxigen/dongle.test.js                # protocollo del dongle oXigen (porta e orologio finti; anche `subito()`, e il dongle staccato: due strade, una chiusura sola); e contro la pista finta a tempo (tools/oxigen-finto.js): Pausa → Gara e Stop → Gara col passaggio da 0 a 3 s a passi di 10 ms (4.14 e 4.15, con e senza PA), il giro a cavallo della pausa, il giro trattenuto dalla 4.15 (anche quello con lo stesso tempo del giro prima, che esce alla ripresa), il doppio tocco su Pausa, la sosta (anche dopo una pausa lunga e una corta), il primo dato dopo il via e i dati vecchi
node web/cronometro/race.test.js              # motore di gara, semaforo e simulatore, senza browser
node web/cronometro/manche.test.js            # la gara a manche: conti, scadere e tolleranza, sistemi veri coi timer finti, 2000 gare a caso; oXigen contro la pista finta a tempo (36c): «Fra le manche» Pausa e Stop, il primo passaggio dopo il verde da 0 a 3 s, lo scadere, i passaggi da fermi, gli stati mandati al dongle, Disconnetti e Connetti, i giri tutti uguali a cavallo dello scadere, la Pausa a metà gara (il giro della tolleranza che arriva al motore a «Riprendi», il passaggio in frenata che conta nella gara a manche e nel GP resta com'era), il primo giro dopo «Riprendi» senza tempo (~25 s)
node web/cronometro/serie-ds.test.js          # la serie della centralina DS: rotazione, conto, partenze perse, passaggi dopo A7, settori, ricarica, frame veri, 2000 sessioni a caso, 20000 serie salvate storte, il motore che non se ne accorge
node tools/test-motore-gp.js                  # il GP e la pratica restano identici: 414 gare contro le impronte (della 0.8.0, cambiate apposta nella 0.8.2), senza e con manche.js, e con serie-ds.js e una serie accesa su ogni motore
# niente rami sulla modalità in web/cronometro/app.js: la riga di grep sta in ci.yml («Il cronometro non ha rami sulla modalità»)
cd esp32 && pio run && pio run -t buildfs      # firmware + immagine LittleFS
NODE_PATH=<dove sta acorn> node tools/check-ponte.js   # le pagine del ponte (la copia alleggerita di esp32/data/) sono lo stesso codice di web/: rifà la copia, stessi token uno per uno (acorn) e stessi a capo fra i token, i CSS con le stesse parole, il resto identico, ogni file che la pagina chiede c'è; nella CI acorn lo installa il workflow (`npm i -D acorn`)

# col sito servito in locale (servono Playwright e NODE_PATH=/opt/node22/lib/node_modules)
cd web && python3 -m http.server 8099 &
node tools/smoke-test.js                      # tutte le app: link, i18n, errori JS
node tools/test-cronometro.js                 # una gara simulata dentro il cronometro
node tools/test-cronometro-oxigen.js          # il cronometro con un dongle finto: semaforo, stati, giri, la classifica finale che resta dopo Disconnetti e Connetti, ?sistemi=, voce come su iPhone
node tools/test-cronometro-semaforo.js        # il semaforo con la simulazione e page.clock: luci, suoni, annulli, movimento ridotto, colori forzati, temi
node tools/test-cronometro-annunci.js         # voce e suoni di gara col dongle finto e page.clock: parti della voce, quale suono, la voce dopo il suono, niente «Vince» in pratica, il registro della voce
node tools/test-cronometro-tabellone.js       # il tabellone su 5 schermi × 2/4/10/20 guidatori: Stop raggiungibile, minimi, striscia (anche dopo un'ora e col vincitore lungo, in 5 lingue; etichette intere o tolte, larghezza per larghezza), distacco, numeri che non si toccano, colore del posto; e la gara a manche (classifica della manche ed esito dopo la prima e la seconda, all'esito nomi di almeno quattro lettere, e a 320 px in cinque lingue, con le proiezioni che cedono)
node tools/test-cronometro-manche.js          # la gara a manche nella pagina, con page.clock: impostazioni, scadere e tolleranza, esito, intervallo, pausa a pagina nascosta, luci della manche dopo, simulazione e dongle finto (con «Stop (come prima)»: STOP allo scadere, giri rinumerati), CSV, 5 lingue; e con la pista finta a tempo nella pagina: «Fra le manche: Pausa», il primo passaggio dopo il verde che si vede (cella dei giri accesa, «senza tempo»), il registro, l'opzione in 5 lingue, il giro dopo «Riprendi» nel GP, il giro arrivato a gara in pausa che si vede a «Riprendi», il passaggio in frenata dopo la pausa a pagina nascosta
node tools/test-cronometro-voce.js            # la lingua della voce: voci pronte subito senza evento, dopo, cambiate a pagina aperta, nessuna voce della lingua (e la riga nel registro), la regione della pagina, la frase in coda al cambio di lingua; anche il contagiri DS200
node tools/test-cronometro-serie.js           # la serie della centralina nella pagina: frame tripli, rotazione, nomi per corsia, A7 (e i passaggi dopo), ricarica, settori, CSV, spenta = identica (cattura vera), la guardia (anche con risposte storte e un modulo rotto alla nascita), la cella guida in 5 lingue su 5 schermi, le corsie di nessuno, il piano che segue la rosa, misure con 2, 6 e 8 persone
node tools/test-cronometro-viste.js           # le due viste, con la navigazione vera (tocchi, indietro e avanti, ricarica, tastiera): indirizzi e ancore (sconosciute, «#setup», con ?sistemi=), le cinque sezioni e cosa sta dove, l'invito col suo «Connetti», la riga della gara in corso coi suoi comandi (e la conferma di Stop fra le manche), quello che succede stando nelle impostazioni (semaforo, via, scadere, pausa a pagina nascosta, dongle finto che si stacca, riga di avviso, fascia «Aggiorna»), il fuoco, le misure tornando (finestra girata, lingua cambiata, guidatori aggiunti lì), «Stop» raggiungibile sugli schermi bassi con fascia e avvisi, 5 lingue × 4 schermi × chiaro e scuro, bersagli di 44 px sul telefono; due tocchi di fila e due click senza pausa, il telefono aperto direttamente sulle impostazioni, il fuoco (mai sotto la riga della gara, mai perso), le misure dopo un'andata e ritorno a gara in corso, i gemelli dall'effetto, la centralina vista dalle impostazioni e la serie salvata, la classifica che tiene il minimo, titolo e riga della gara senza pezzi tagliati
node tools/test-cronometro-opzioni.js         # le opzioni a sistema collegato: note «da quando vale» in 5 lingue, la riga del seme, seme, velocità e guidatori aggiunti della simulazione dalla gara dopo (non fra le manche), chi si toglie esce subito (anche fra le manche)
node tools/test-cronometro-preferenze.js     # le preferenze salvate storte, campo per campo: la pagina parte, una gara corre, il registro dice quale campo (una volta); quelle buone restano
node tools/test-cambio-lingua.js             # il cambio di lingua a pagina aperta: ogni data-i18n dice la sua chiave, niente di visibile nella lingua di prima; «Disconnetti» con simulazione, DS300 e oXigen, la riga di avviso, il contagiri DS200 (anche gli eventi), chron02 agganciato (l'esito dei comandi, la porta), o2-bootloader (l'avviso sulla porta, in boot sul dongle), le pagine di i18n.js
node tools/test-ninco-ui.js                   # contagiri Ninco con seriale simulata
node tools/test-o2bootloader.js               # configuratore dongle: frame e blocchi di sicurezza; il dongle staccato a mano (read rifiutata ed evento, uno solo dei due, a metà lettura, a porta chiusa, fra l'apertura e il DTR, dopo «non è passato in aggiornamento») contro il riavvio chiesto dalla pagina (attesa, annullo, scadenza)
node tools/test-chron02.js                    # contagiri oXigen: avvio con 0x06, aggancio, giri scartati, dongle staccato a mano
node tools/test-ble-config.js                 # configuratori BLE auto, controller e modulo PA: frame, blocchi, lettura automatica, riscontri
node tools/test-lane-config.js                # configuratore scambio: frame, ms ↔ registro, limiti, blocchi, riconnessione (anche a lettura o scrittura in corso)
node tools/test-ds200-ui.js                   # contagiri DS200: il numero NON avanza da solo
node tools/test-seriale-usb.js                # dongle via WebUSB (Android): driver CDC, DTR, riavvio
node tools/test-ponte-pagine.js               # il cronometro come lo serve il ponte ESP32 (NON usa la 8099: `cd esp32/data && python3 -m http.server 8097`, dopo la copia): i file sono quelli alleggeriti, nessun file mancante, una gara simulata fino alla bandiera, le cinque sezioni, la lingua, i frame della centralina dal WebSocket finto
node tools/test-aggiorna.js                   # la fascia «Aggiorna» (NON usa la 8099: ha un suo server sulla 8123 che cambia versione a comando): riscontro al tocco, fasi e conto vero dei file, versione lenta oltre i 5 s senza ricarica a vuoto, già in scaricamento, già arrivata, errori e «Riprova» (annunciata e non servita, sito irraggiungibile, file che non arrivano, limite, service worker nuovo con la pagina ancora vecchia o di un'altra versione che comincia uguale), i file in ritardo di un'installazione fallita che non gonfiano il conto, lo scaricamento annunciato un attimo dopo la ricerca (browser simulato), il fuoco che torna sul pulsante premuto dalla tastiera, due tocchi, cambio di lingua a metà, movimento ridotto, senza service worker, contagiri DS200, pagine di i18n.js e installer
```

## Da dove viene questa roba (storia, per capire il presente)

Le app nascevano in due repo private e qui arrivavano **copiate**, con 16 patch locali che
rimettevano a posto link, disclaimer e percorsi ad ogni allineamento. Ora è tutto finito:

- le app **oXigen** sono state tolte dalla repo privata (che tiene solo lo studio dei
  protocolli, i firmware e i tool) → **−9 patch**;
- il **DS200** è stato migrato per intero da `ds200rs232`, che è stata **congelata**: il suo
  README dice che è superata e il suo GitHub Pages **rimanda qui** → **−7 patch**.

⇒ **zero patch, zero sync, zero copie.** Se trovi in giro riferimenti a
`sync-from-upstream.sh` o `apply-local-patches.py`, sono resti da cancellare: quegli
strumenti non esistono più.

## Protocolli — dove sono documentati

- **Ninco N-Digital** → `docs/ninco/PROTOCOLLO.md`. 1200 baud **7 bit** N1, ASCII, pacchetti
  chiusi da CR. Tipi: `M` modalità, `P` tasto Menu, `L` passaggio (giri capofila +
  posizione/velocità per 8 auto), `F` benzina (`I5` = riserva), `D` risultato.
  ⚠️ Fonte `slotbaer.de`: risponde **solo su `www.` e solo in HTTP** (senza `www.` il DNS
  non risolve, e WebFetch forza HTTPS → usa `curl`). Copia locale nella stessa cartella.
  I **tempi sul giro** si ricavano per differenza fra due totali `D` consecutivi.
  La base **non accetta comandi**: si può solo leggere.
- **DS200/DS300** → `docs/ds200-ds300/`. 21 byte, start `0xE0`, end `0xEB`, BCD.
  **DS200 = 4800 baud, DS300 = 57600.** App in `web/ds200-ds300/`, installer del firmware
  in `web/esp32-installer/` (separati apposta: il secondo è molto più acerbo).
  I **tre** parser (JS, Python, C++) devono restare
  equivalenti — vedi le regole d'oro.
- **Ponte ESP32** → `esp32/README.md`. Non è un protocollo: il firmware decodifica con lo
  stesso parser e riespone **gli stessi byte** su tre trasporti (WebSocket con il frame
  grezzo dentro il JSON, Bluetooth NUS con i 21 byte nudi, MQTT). Per questo i sistemi
  `esp32.js` e `ble.js` ereditano da `Ds200Sistema` e sono corti: cambia solo come
  arrivano i byte, non cosa sono.
- **Slot.it / oXigen** → `docs/slot.it/`. Lo studio del protocollo sta nella repo privata.
  Quello che serve per parlare al dongle dal browser è **codice** in `web/oxigen/dongle.js`
  (con i commenti su ogni regola), condiviso da `chron02` e dal cronometro.
  La **guida rapida** (tasti, LED, pairing, DFU) è la web app `web/guida-oxigen/`, che si
  chiamava `modes/`: il vecchio percorso resta come stub che rimanda.

## Cronometro web — com'è fatto (`web/cronometro/`)

Tre pezzi, e la separazione è il punto:

- **`race.js` = il motore.** Modalità, giri, tempi, classifica. Niente DOM, niente porte,
  niente timer: l'orologio si passa da fuori (`opts.now`). Per questo `race.test.js` fa
  correre gare intere da riga di comando, al millisecondo, senza browser.
- **`sistemi/` = gli adattatori**, uno per pista. Traducono l'hardware in eventi
  normalizzati: `lap`, `state`, `presence`, `telemetry`. Contratto e classe base in
  `sistemi/registry.js`; `sistemi/sim.js` è la pista finta.
- **`app.js` = solo interfaccia.** Una regola di gara scritta lì è nel posto sbagliato.
  Dalla 0.11.0 l'interfaccia ha **due viste**, il tabellone e le impostazioni: vedi «Le due
  viste».
- (0.10.0) **`serie-ds.js` = la serie della centralina**, un modulo ACCANTO al motore: ascolta gli
  eventi del sistema DS e risponde a poche domande dell'interfaccia; il motore non sa che esiste.
  Vedi «Le manche col DS200/DS300».

**Vocabolario** (vale in tutto il codice, richiesta dell'utente):
- **guidatore** = la persona. Nome modificabile, salvato in `localStorage`.
- **posto** (`slot` nel codice) = la corsia o il numero dell'auto. A video diventa
  "Corsia N" o "Auto N" a seconda di `caps.slotLabel`.
- **sistema** = l'adattatore verso una pista. Non "driver": si confonderebbe con chi guida.

⭐ **Le due viste** (cronometro 0.11.0; proposta, bozza e tavole approvate dall'utente il
02/01/2027: sotto il tabellone restava, «come ricordo di quando era un'app di debug», tutto
l'elenco delle impostazioni). La pagina ha due viste, accese e spente con `hidden`
(`mostraVista` in `app.js`): il **tabellone** (riga in alto, striscia, classifica, barra dei
comandi, righe sotto la classifica) e le **impostazioni**. Niente ricarica: motore, sistema e
timer sono gli stessi, la gara continua. Le scelte dell'utente, che non si ridiscutono:
- **Sul tabellone non resta niente delle impostazioni.** Nella riga in alto: ritorno al sito,
  titolo, 🔊, 🔔 e «⚙ Impostazioni». Il documento non scorre: scorre solo la classifica.
- **Cinque sezioni** (`SEZIONI`): **Pista** (sistema, targhetta, collegamento con un
  secondo «Connetti», opzioni del sistema con le avanzate, «Perché il dongle veda il
  controller», cosa fanno i comandi, la nota «in costruzione»), **Gara** (modalità, giri,
  manche, semaforo, serie della centralina), **Guidatori**, **Voce e suoni** (🔊 e 🔔 da
  grandi, gli stessi della riga in alto, e le caselle), **Registro e informazioni** (registro
  con «Copia», «Scarica» e «Svuota», CSV, piè con versione e nota legale). Da 700 px elenco e
  sezione stanno affiancati (iPad in verticale compreso); sotto, prima l'elenco e poi la
  sezione, con «← Impostazioni». Ogni voce dell'elenco ha una riga di riassunto
  (`riassunti`: «oXigen · agganciato», «GP a giri · 20 giri · F1…», i nomi).
- **Le opzioni di un sistema stanno in Pista**, tranne quelle che sono scelte di gara
  (`OPZIONI_DI_GARA` in `app.js`: oggi solo il semaforo), che si disegnano in Gara. L'elenco
  sta in `app.js` e non nelle definizioni dei sistemi, che non sanno com'è fatta la pagina.
  «A fine gara» e «Fra le manche» di oXigen restano fra le avanzate del sistema, in Pista.
- **Lingua e tema stanno nelle impostazioni** (nell'intestazione della vista), i guidatori si
  rinominano **solo** lì, il registro e il **CSV** stanno solo lì (via dalla barra dei comandi).
- **L'indirizzo dice la vista**: `#impostazioni`, `#impostazioni/<sezione>` (`leggiIndirizzo`,
  `vai`). Indietro e avanti del browser funzionano, una ricarica resta dov'era, la query
  (`?sistemi=`) non si tocca. Sugli schermi larghi passare da una sezione all'altra non
  aggiunge passi alla cronologia (indietro = tabellone); sul telefono la sezione è un passo
  in più (indietro = elenco). Quanti passi ci sono fra qui e il tabellone lo ricorda lo stato
  della cronologia (`history.state.imp`), che resiste alla ricarica. Un'ancora che non è
  nessuna vista è il tabellone; una sezione che non c'è, o «#setup» (l'ancora di prima), sono
  le impostazioni, e l'indirizzo si corregge. Esc fuori da un campo riporta al tabellone.
  «← Tabellone» è il tasto indietro (`history.go`): «avanti» riporta alle impostazioni. Se la
  pagina è stata aperta direttamente sulle impostazioni (un segnalibro, «#setup») il
  tabellone nella cronologia non c'è, e sul telefono il passo indietro da una sezione porta
  all'elenco: lì il tabellone prende il posto dell'elenco, al primo tocco (`popstate`).
- ⭐ **Un gesto, un cambio di vista** (dalla revisione della 0.11.0):
  - **un passo indietro alla volta** (`inViaggio`): il passo chiesto da `vai` arriva dopo,
    con `popstate`, e finché non è arrivato un secondo gesto non ne chiede un altro. Due
    click di fila su «← Tabellone», o Invio tenuto premuto, facevano due passi indietro, e il
    secondo portava fuori dal sito;
  - **un secondo tocco nello stesso punto non vale** (`gesto`, `toccoDoppio`): le viste si
    danno il cambio nello stesso posto («← Tabellone» sta dove, sul tabellone, c'è il ritorno
    al sito; ⚙ dove, nelle impostazioni, ci sono lingua e tema; sul telefono una voce
    dell'elenco dove poi c'è la sezione). Per 700 ms dopo un cambio di vista chiesto con un
    tocco, un altro tocco entro 40 px da quel punto si butta (il click, e il mousedown, che
    apre i menu a tendina). Lo decide `pointerdown`, con l'istante degli eventi (`timeStamp`),
    non quello dell'orologio della pagina. Altrove e dopo tutto risponde («Stop» non è mai
    sotto un cambio di vista), e da tastiera non serve: il fuoco dopo il cambio è sul titolo.
    ⚠️ Passati i 700 ms un tocco su «← Slot Car Web Tools» esce dal cronometro, anche a gara
    in corso, senza domande, com'è sempre stato: se serva una conferma lo decide l'utente.
- **L'invito** (`renderInvito`): a pista scollegata e senza una gara a video, al posto della
  classifica vuota, «Per cominciare» in tre passi (scegli la pista, un «Connetti» **vero**,
  «Via!») e il riassunto di com'è impostata la gara, ogni riga un rimando alla sua sezione.
  Non copre mai una classifica: dopo una gara finita o interrotta, dopo «Disconnetti» con dei
  giri a video, o con la classifica della serie della centralina, resta la classifica.
- **La riga della gara in corso** (`renderGaraBar`, `#garaBar`): al semaforo, in gara, in
  pausa e fra le manche, in cima alle impostazioni e appiccicata in alto, con lo stato coi
  suoi colori (anche nel bordo), il tempo, quanto manca (la cella guida, a parole), «Pausa» o
  «Riprendi» e «Stop» dove la barra del tabellone li ha accesi, e il ritorno. «Stop» è lo
  stesso del tabellone, con la stessa conferma fra una manche e l'altra. «Via!» e «Azzera»
  non ci sono: si danno guardando la pista. Con la centralina (DS200/DS300) i comandi non ci
  sono nemmeno qui: la gara è sua, e la riga ha solo stato, tempo, quanto manca e il ritorno.
  Dalla revisione:
  - **quanto manca sta in due pezzi** che non si spezzano (`#gbG1`, `#gbG2`: «Restano: 0:26»,
    «· Manche 1 di 2»): dove non stanno su una riga si va a capo fra i due (da 700 px, nello
    spazio dei pulsanti accanto: la riga non cambia altezza), e sul telefono in verticale
    (sotto i 480 px) hanno una riga loro, sotto stato e tempo. Prima era una riga coi
    puntini, e cedeva il numero della manche («Noch: 0:26 · L…»);
  - **chi non vede**: lo stato è una regione viva (`#gbStato`, `role="status"`), e le luci del
    semaforo a parole hanno la loro (`#gbSr`: quella del tabellone, `#semSr`, è nascosta con
    lui). Il tempo e quanto manca no: cambiano ogni secondo. (Mai provato con un lettore di
    schermo: che basti è un'ipotesi.)
  - **il fuoco non si perde**: se il comando che lo tiene se ne va («Stop» da tastiera chiude
    la gara e la riga sparisce; allo scadere «Pausa» sparisce) il fuoco va al ritorno al
    tabellone, o al titolo di quello che si guarda (`titoloAperto`), non al corpo della pagina;
  - **il fuoco non finisce sotto la riga**: è appiccicata in alto, e il browser, portando «a
    video» il campo che prende il fuoco risalendo con Maiusc+Tab, lo lasciava sotto di lei
    (su un telefono in orizzontale, dieci campi su sedici). Finché la riga si vede `<html>`
    ha la classe `gbsu`, che tiene libero in alto lo spazio che occupa
    (`scroll-padding-top`, con `--gb`, la sua altezza misurata).
- ⭐ **La vista non cambia mai da sola** (qualcuno può star scrivendo un nome). Quello che
  succede mentre si è nelle impostazioni non si perde, e ognuna di queste cose ha il suo
  posto: il **semaforo** che parte («Via!» premuto un attimo prima, o il via della
  centralina) fa comparire la riga con «Pronti…» e quante luci sono accese; con la
  simulazione e oXigen c'è «Stop», che annulla il via (con la centralina no: il semaforo è
  suo); i bip si sentono; al verde «In gara»; lo **scadere di una manche** «Intervallo», col conto verso la manche dopo (l'alt
  alle auto parte comunque: non dipende dalla vista); la **pausa a pagina nascosta** «In
  pausa» con «Riprendi» e, sotto, il perché finché vale (`#gbNota`, la stessa frase che sul
  tabellone sta sotto la classifica; tornando alla pagina la riga di avviso in alto con
  quella frase compare solo sul tabellone: nelle impostazioni coprirebbe per dodici secondi
  proprio la riga della gara, «Riprendi» compreso); il **collegamento che cade** interrompe la gara, la
  riga se ne va, e lo dice una riga di avviso in alto (`note.lost`: sul tabellone c'è già
  la targhetta rossa accanto a «Connetti»; nelle impostazioni lo stato della pista si vede
  solo nella sezione Pista e nel riassunto dell'elenco); le **righe di avviso** (`#raceNote`:
  «Partenza annullata.», il programma della centralina, gli avvisi della serie) e la **fascia
  «Aggiorna»** stanno fuori dalle viste, sopra tutte e due; gli eventi della **serie della
  centralina** aggiornano il suo riquadro in Gara. Le righe che restano sotto la classifica
  (`#mancheNote`, `#sysNote`) sono del tabellone; l'avviso del sistema è ripetuto in Pista.
- **Il fuoco segue la vista**: al cambio va al titolo di quello che è comparso (`#titoloTab`,
  `#impTitolo`, l'`h2` della sezione: hanno `tabindex="-1"`), la sezione aperta è segnata
  nell'elenco con `aria-current="page"`, e tutto si usa da tastiera. Se la vista cambia
  senza un gesto (la finestra girata passa i 700 px) il fuoco resta dov'è, se quello che lo
  tiene è ancora a video; all'apertura della pagina non si sposta.
- **Le misure del tabellone non cambiano** (stessa `--fs`, stesse disposizioni): a tabellone
  nascosto non c'è niente da misurare (`misura` ed `etichetteIntere` escono subito), e
  tornando si rifanno, subito e al fotogramma dopo; in più il riquadro della classifica è
  osservato (vedi «Il tabellone», le misure), quindi una finestra girata, una lingua cambiata
  o dei guidatori aggiunti nelle impostazioni danno, tornando, le misure di una pagina aperta
  così. ⭐ **Se non è cambiato niente non si rimisura** (`firmaUscita`, `firmaMisure`): la
  misura si prende quando cambia qualcosa, non a ogni giro, e rifatta più tardi, a gara
  avviata, può dare un pixel o due in più (è così da prima: succede anche allargando la
  finestra di un pixel). Tornando dalle impostazioni tutto chiede di rimisurare (la vista
  che ricompare, il riquadro che torna ad avere un'altezza), e i numeri facevano un salto
  sotto gli occhi (54 → 55, 84 → 86 px) senza che fosse cambiato niente. Lasciando il
  tabellone si ricorda con che cosa era misurato (riquadro, righe, colonne, lingua): finché,
  tornati, è ancora lo stesso, `misura` esce subito. Vale solo per quello che era stato
  misurato davvero (`firmaFatta`, scritta in fondo a ogni misura, e nessuna misura in
  attesa): una pagina aperta direttamente sulle impostazioni con una classifica già a
  video (la serie salvata della centralina), tornando, si misura.
- Un controllo che ha un gemello nell'altra vista scrive sullo stesso stato: `#connect2` e il
  «Connetti» dell'invito chiamano `connetti()` (`scriviConnetti` scrive la chiave su tutti e
  due), `#tts2` e `#snd2` scrivono su `#tts` e `#snd` dentro il loro tocco (voce e audio si
  accendono solo dentro un tocco vero), `#sysState2` e `#sysNote2` copiano stato e avviso.
- Nelle impostazioni tutto quello che si tocca è alto almeno 44 px e i campi hanno il testo a
  16 px (sotto, Safari su iPhone ingrandisce la pagina entrando in un campo).
Lo tiene fermo `tools/test-cronometro-viste.js`, con la navigazione vera (e, per la
revisione, coi doppi tocchi, il fuoco, le misure a gara in corso con l'orologio finto, la
centralina coi suoi frame, un dongle che si dichiara vecchio). Gli altri test del
browser passano dall'aiutante `tools/cronometro-viste.js` (`V.segui(browser)`: un'azione o
uno sguardo a un elemento apre prima la vista che lo contiene; chi legge la pagina con una
funzione sua dice da quale vista, `V.tabellone(page)`, `V.impostazioni(page, sezione)`).

⭐ **Solo alcuni sistemi: `?sistemi=`.** `cronometro/?sistemi=oxigen` (più nomi con la
virgola, gli id del registro: `sim`, `ds200`, `ds300`, `esp32`, `ble`, `oxigen`) lascia nel
menu solo quelli, nell'ordine del registro; con uno solo è già scelto. Serve a un
dispositivo che serve il sito, per aprire il cronometro coi soli sistemi che offre (in
questa repo si scrive così, senza nomi). Regole, in `SISTEMI.ammessi`:
- nomi sconosciuti si ignorano, e il registro lo dice; se non ne resta nessuno valido
  (`?sistemi=`, `?sistemi=pippo`) il filtro **non vale** e il menu li mostra tutti: un menu
  vuoto lascerebbe la pagina senza niente da collegare;
- il filtro **non si salva** in `cfg`: è l'indirizzo da cui hai aperto la pagina, non una
  preferenza. Resta nella ricarica e nella fascia «Aggiorna» perché ricaricano lo stesso
  indirizzo; aperto senza parametro, torna il menu intero con l'ultimo sistema scelto;
- col filtro la simulazione può mancare, quindi non c'è più il ripiego fisso su `sim`: si
  sceglie il primo sistema che il browser sa usare, altrimenti il primo e basta, grigio. In
  quel caso «Connetti» e «Via!» sono **spenti**, invece di non fare niente in silenzio;
- niente collegamento automatico: «Connetti» resta un gesto (la Web Serial lo pretende);
- il collegamento si scrive **con la barra** (`/cronometro/?sistemi=…`): un server che
  rimanda `/cronometro` a `/cronometro/` può buttare la query nel rinvio;
- ⚠️ **un'icona installata perde il filtro**: `manifest.webmanifest` ha `start_url`
  fisso (`./index.html`), e un'app installata parte da lì, senza query (Chrome e Android di
  sicuro, con ogni probabilità anche la schermata Home di iOS); il filtro non si salva,
  quindi l'icona riapre il menu intero. Lasciato così **di proposito**, finché non serve:
  ricordarlo in `localStorage` lo farebbe diventare una preferenza (e un'app della
  schermata Home di iOS può non vedere le preferenze di Safari); togliere `start_url`
  (per lo standard il predefinito è l'indirizzo da cui la installi, query compresa)
  cambierebbe l'identità delle copie già installate con Chrome. Se l'utente vuole l'icona
  limitata, la scelta è fra queste due;
- il service worker cerca la **pagina** ignorando la query (`ignoreSearch` solo per le
  navigazioni: nei file `?v=` è la versione), altrimenti offline si apriva solo l'indirizzo
  già visitato così com'è.

**I tre sistemi non sono simmetrici** — è il motivo per cui esistono le `caps`:

| | DS200/300 | Ninco | oXigen | sim |
|---|---|---|---|---|
| tempo giro | lo manda | per differenza | lo manda il controller (conteggi ÷ fattore) | lo manda |
| posizione | calcolata | **la manda la base** | calcolata | calcolata |
| benzina | — | **sì** | — | sì (finta) |
| stato gara | **lo annuncia la centralina** | dedotto | **lo decide l'app** | l'app |
| modalità e traguardo | **suoi** | dell'app | dell'app | dell'app |
| comandi | no | no | **sì** | sì |
| il via | la centralina (le sue fasi accendono le luci) | il dito | **semaforo del sistema** (F1 o 2/3/5 s) | semaforo del sistema, o subito |
| gara a manche | la **serie della centralina** (`serie-ds.js`): ogni sua gara è una manche, con la rotazione delle corsie | no (non ferma le auto) | **sì** (`halt` = PAUSA fino al verde della manche dopo; STOP con «Fra le manche: Stop (come prima)») | sì (`halt` sospende il piano) |

⇒ "Avvia gara" non può essere un bottone uguale per tutti: `comando()` in `app.js` manda
sempre al motore, e al sistema **solo** se `caps.control`.

⭐ **Chi possiede una cosa decide chi la scrive.** È la regola che tiene insieme il
cronometro, e vale campo per campo:
- il **traguardo** e la **modalità**, col DS200/DS300, sono della centralina: li programmi
  sulla scatola e lei li annuncia nel frame di partenza. L'app **non li chiede** — niente
  menu, niente casella — e prima che lei parli scrive «—», non un valore avanzato da prima.
- La centralina sa correre in **quattro** modi (giri individuali, giri totali, a tempo, F1);
  il motore ne sa arbitrare **due**. Gli altri due si **riportano**: giri, tempi e classifica
  si registrano lo stesso, il traguardo non lo mettiamo noi e la bandiera la sventola lei.
  Fingere una modalità che non sappiamo applicare sarebbe peggio che ammetterlo.
- **Un dato, un posto**: il numero di giri sta scritto nel programma («25 giri
  individuali») e la casella «Giri» sparisce. Ripeterlo in un campo grigio vuol dire dire
  due volte la stessa cosa e invitare comunque a cambiarla.

⚠️ **Passivo non vuol dire debugger.** La differenza fra il cronometro e il contagiri non è
chi decide le regole — è *cosa mostrano e a chi*. Il contagiri mostra **frame**: byte,
checksum, campi; serve a studiare il protocollo. Il cronometro mostra **la gara**: nomi dei
guidatori, distacco, giro veloce, voce, CSV, il numero grande da leggere a due metri. Un
tabellone a bordo pista è completamente passivo — non fa partire niente — e nessuno lo
chiama debugger.

**Chi comanda la gara** (`SISTEMI.authority`, da `caps`): se il sistema accetta comandi
comanda l'app (simulazione, oXigen); se annuncia soltanto comanda lui (DS200/DS300); se non
fa né l'uno né l'altro comanda l'app perché non c'è nessun altro (Ninco). Da quel valore
discendono **tre** cose che prima erano incoerenti fra loro: i pulsanti di gara spenti col
DS, il motore che non chiude la gara al traguardo, e il fatto che i comandi vadano al
sistema solo se li accetta.

⭐ **Il via, con oXigen e con la simulazione, lo dà il sistema** (`caps.startSequence`).
«Via!» va al sistema e non al motore: il sistema ferma le auto (STOP), annuncia `newrace`
(classifica a zero, «Pronti…»), accende le luci del semaforo e allo spegnimento manda GARA
e annuncia `running`. Il motore e la voce partono lì. Se partissero al click, cronometro e
«Via!» anticiperebbero di qualche secondo una gara in cui le auto sono ancora ferme al
rosso — lo stesso errore del cronometro che scorre da solo, visto da un'altra parte. La
simulazione lo dichiara solo **nell'istanza** e solo se la sua tendina «Semaforo» non è su
«Subito»: con «Subito» il percorso è quello di prima, il via lo dà il motore. Dalla 0.9.1 la
scelta cambiata a simulazione collegata cambia anche `startSequence` (`aggiorna` → `setCaps`,
evento `caps`), subito, perché l'interfaccia deve sapere chi dà il via prima del tocco su
«Via!»; con le luci accese, da quando si spengono.

⭐ **Il semaforo** (cronometro 0.7.0). Una barra di luci (nella 0.7.0 e nella 0.8.0 al posto
delle cifre dell'orologio, dalla 0.8.1 una banda sopra la striscia: vedi «Il tabellone»),
con un bip per luce e un suono al via. Quattro regole, e il perché:
- **I tempi stanno nel sistema** (`sistemi/semaforo.js`, comune a oXigen e simulazione):
  `piano(tipo, rnd)` è puro (quando si accende ogni luce, quando arriva il via) e
  `parti(sistema, tipo, {rnd, alVerde, timers})` lo esegue con una catena di `setTimeout`
  **ancorata all'istante del tocco** (niente `setInterval`, niente deriva), col primo passo
  **sincrono**, cioè dentro il tocco: la prima luce e il suo bip partono col dito. I timer
  si possono passare da fuori, e `race.test.js` fa correre semafori interi con un orologio
  finto. I tipi: **`f1`** (di serie: 5 luci una al secondo, poi un'attesa a sorpresa fra
  0,5 e 2,5 s, poi si spengono tutte), **2/3/5** (tante luci quanti i secondi, via a N s
  esatti dal tocco, come la riga che contava prima) e **0** = «Subito», solo per la
  simulazione. L'opzione si chiama ancora `semaforo`: un 2/3/5 salvato resta valido.
  L'attesa della simulazione la estrae un generatore suo (`mulberry32(seme ^ 0x5E3AF0)`),
  così `SIM.plan()` non cambia e lo stesso seme dà la stessa gara e gli stessi semafori.
- **Il disegno sta nell'interfaccia** (`app.js`, `luci()`): arriva
  `{type:'semaforo', luci, accese}` e si accendono le lampade; il motore quell'evento lo
  ignora. I suoni li fa `suoni.js` (Web Audio, niente file: luce 660 Hz, via 1320 Hz, annullo
  440→330 Hz), sbloccati in cattura dentro ogni tocco **vero** (`isTrusted`); un suono che
  il browser tiene spento si dice nel registro una volta per pagina.
- **L'esito lo dicono gli stati del motore**, non un evento a parte: uscire da «Pronti…»
  verso «In gara» è il via (barra verde con «VIA!», 1 s), verso «In attesa» è un Azzera (le
  luci spariscono in silenzio), verso qualunque altro stato è un annullo (ambra che
  lampeggia 3 volte a 2,5 Hz, due toni, «Partenza annullata»). Così **nessuna strada**
  lascia le luci accese: Stop, Azzera, Disconnetti, dongle staccato, GARA rifiutato dal
  dongle, pagina in secondo piano (`visibilitychange` → `comando('stop')`, perché a pagina
  nascosta i timer rallentano e un via in un istante qualunque è peggio di una partenza da
  rifare; e se la pagina è **già** nascosta quando le luci partirebbero — «Via!» da
  scollegati aspetta fino a 1 s la versione del dongle — `comando('start')` non le fa
  partire: `visibilitychange` scatta solo al passaggio), la centralina che annulla o chiude.
  Rete di sicurezza: un sistema che si chiude con le luci accese senza dire niente sulla
  gara (il DS) le spegne in silenzio. Stop durante le luci lascia il dongle in **STOP** anche
  con «A fine gara: Gara libera»: una partenza annullata non è una fine gara. Se la gara si
  chiude da «Pronti…» (A4 durante le luci) parla solo l'annullo: 'end' non aggiunge «Vince
  …», e comunque il motore dà un vincitore solo a chi ha fatto almeno un giro. La riga
  «Partenza annullata.» se ne va alla prima luce del semaforo dopo (o al via), non dopo i
  suoi 12 s: `nota(testo, 'ann')` ricorda di chi è, e le note degli altri restano.
- **Le luci del DS a ogni frame, il bip uno solo**: il DS200 manda ogni frame tre volte, e
  `ds200.js` traduce **ogni** A1 in «0 luci su 5» e **ogni** A2 in «5 su 5», come fa con lo
  stato: l'evento dice com'è il semaforo, non che cosa è cambiato. I doppioni li scarta chi
  suona: l'interfaccia suona solo se le luci accese aumentano e ridisegna solo se cambia il
  numero. ⚠️ C'era una cache nel sistema («questa fase l'ho già detta»): sopravviveva ad
  «Azzera», che col DS è solo locale, e le copie dopo di A2 rimettevano «Pronti…» senza
  luci, con un via senza verde né suono. Col DS i tempi non si inventano: A1 = barra
  spenta, A2 = tutte rosse insieme, A3 = il via (che A2 sia il rosso della scatola è
  un'ipotesi: la pagina scrive «Semaforo», non secondi).
Dettagli: le cifre del tempo restano al loro posto, trasparenti con `opacity` (con
`visibility` il loro `innerText` diventa vuoto); le classi del semaforo stanno su
`#clockFace`, la banda; la barra è **scura in entrambi i temi**
(token `--sem-*` uguali nei quattro blocchi di `ui.css`: in pieno sole le luci si leggono
solo su fondo scuro); col movimento ridotto niente ingrandimenti, dissolvenze né lampeggi;
coi **colori forzati** (i temi a contrasto elevato di Windows) la barra ha
`forced-color-adjust:none` e tiene i suoi colori: senza, il browser dava a barra e lampade il
fondo del tema e, con le cifre trasparenti, il pannello restava vuoto per tutta la partenza.
La voce al via è quella di prima («Via!, gara a N giri» in GP, «Via!» in pratica), ma solo
quando lo stato porta **`partenza: true`** (lo mette il motore): col DS200 la ripresa dalla
pausa passa da «Pronti…», e prima la voce ridiceva «Via!» a metà gara.

⭐ **Il tabellone** (cronometro 0.8.0, la proposta «C» scelta dall'utente il 26/12/2026; dalla
0.8.1 con le richieste di chi fa le gare). La pagina si legge a due o tre metri: in alto una
riga sottile (ritorno, titolo, 🔊, 🔔, «⚙ Impostazioni»), poi la **striscia**, la
classifica e la barra dei comandi, «Connetti» compreso; dalla 0.11.0 tutto il resto (pista,
gara, guidatori, voce e suoni, registro, piè, lingua e tema) sta in un'altra vista, le
impostazioni: vedi «Le due viste». L'ordine di importanza, a 2 m: posizione e colore del posto;
**giri e ultimo giro**; quanto manca; nome; distacco e migliore; stato e tempo trascorso. Il
grande orologio della 0.8.0 aveva la misura del primo dato, ed era l'ultimo: chi fa le gare
l'ha notato subito. Le regole:
- **La striscia** (`#clockPanel`, tre `.cella` su una riga, misure solo CSS: `--str`
  = `clamp(20px, min(4.2svh, 3vw), 40px)`, in verticale `min(3.2svh, 4.6vw)`; la guida 1,5×):
  - **la cella guida** la disegna il **tipo** del descrittore `race.traguardo()`, mai la
    modalità (`GUIDA` in `app.js`, una funzione per tipo): `giri` («TRAGUARDO · 30 giri»
    prima del via, «MANCANO · su 30 · 6 giri» in gara, «TRAGUARDO · Ultimo giro» in ambra),
    `pratica` (anche a gara chiusa: in pratica non vince nessuno, `MODES.*.vincitore`),
    `vince` («VINCE · 🏁 Marta»), `finita` (chiusa senza giri); un tipo che `GUIDA` non
    conosce si scrive «—», non «🏁». Col DS200/DS300 il programma della centralina prende il
    posto del nostro traguardo (l'unico ramo, e guarda `race.authority`, non la modalità):
    prima del via il numero nel valore («25 giri») e accanto come conta la centralina
    («individuali», `prog.qual.*`), in gara «su 25» come gli altri; a tempo o F1 il
    programma intero. Il programma intero va anche sulla banda del semaforo (`#semProg`,
    accanto a «Semaforo»): arriva nello stesso frame della fase 1, quando la banda (luci
    spente) copre già la cella guida;
  - **lo stato** coi suoi colori, e accanto, piccolo, il **tempo trascorso** (`#clock`,
    sempre `RACE.formatClock`, «0:00.00» dopo Azzera);
  - **il giro veloce** con chi l'ha fatto.
  **Chi cede quando lo spazio manca** (0.8.2): ⭐ **un'etichetta della striscia («GIRO
  VELOCE», «STATO», «MANCANO») si vede intera o non si vede**, mai tagliata a poche lettere
  («G..» accanto a «Francesco Saverio», nella 0.8.1). Tolta, resta per il lettore di schermo
  (classe `muta` sull'etichetta, come `.sr`). L'ordine: nella guida la nota («su 30»; ma il numero
  della manche, «Manche 2 di 4», resta intero e cede prima l'etichetta: classe `intera`); nel giro veloce il
  nome, coi puntini, fino a circa 8 lettere (`8ch`); poi (0.9.0, in orizzontale oltre i 760
  px) l'etichetta va a capo su due righe accanto al valore (classe `due`), se le due righe
  stanno nell'altezza del valore, centrate in altezza (sulla riga delle altre etichette la
  striscia crescerebbe); poi l'etichetta, tutta; poi il resto
  della nota (il nome, il tempo trascorso); il valore mai (si rimpicciolisce con `cqi` se la
  parola è più larga della cella). Il tempo trascorso cede solo dopo l'etichetta: un tempo coi
  puntini è un numero rotto. Come: le colonne della cella sono `auto 1fr auto` (etichetta,
  nota, valore; `auto 1fr` nel telefono in orizzontale, dove l'etichetta di stato e giro
  veloce è alta due righe e va a capo fra le parole prima di sparire), così l'etichetta
  prende il suo spazio prima della nota; la nota non scende sotto `--nota-w` (la sua
  larghezza intera arrotondata in su, o 8 lettere nel giro veloce, o niente nella guida), che
  scrive app.js; e `etichetteIntere()` guarda soltanto se, così, l'etichetta è rimasta
  tagliata, e allora la toglie. ⚠️ Al centesimo di pixel (un `Range` sul testo contro il
  riquadro, e la nota misurata un momento a `min-width:max-content`), non al pixel: con
  `scrollWidth`/`clientWidth`, arrotondati, nella prima 0.8.2 uscivano «FAST L…», «STAT…» e
  il tempo «0:06.…» (vedi le trappole). Misura la pagina vera, due letture in tutto, quando
  cambiano testi o classi delle celle (le cifre contano uguali: sono a larghezza fissa) e
  quando cambia la finestra (dentro il rAF di `chiediMisura`). In verticale stato e giro
  veloce hanno l'etichetta sopra il valore, che va a capo e non si toglie (sotto i 560 px
  quella della guida sta accanto al valore, su una riga, e si toglie come in orizzontale).
  Il CSS da solo non basta: «visibile se ci sta» e «quanto spazio prende»
  dipendono l'uno dall'altro, e il CSS non ha cicli (un'etichetta nascosta col CSS lasciava
  il suo posto vuoto, senza ridarlo al nome). Il **nome del
  vincitore** (e «premi Via!» fra le manche: classe `adatta`) si adatta alla cella: app.js scrive quanto è largo per pixel di misura
  (`--adatta-k`, col canvas, +4%) e quanto prende l'etichetta (`--adatta-l`), il CSS sceglie la
  misura con `cqi` fra tre quarti e una volta e mezza `--str`, poi i puntini. Sul telefono
  la guida sta sulla prima riga, stato e giro veloce affiancati sotto; **in orizzontale fino
  a 760 px** (iPhone SE e 8) stato e giro veloce hanno il valore sopra e il dato piccolo
  sotto, la nota della guida sta sotto l'etichetta, e il vincitore perde «VINCE» (resta per
  il lettore di schermo: la 🏁 lo dice già). In verticale i tre riquadri hanno l'etichetta
  sopra, e il valore resta su una riga con la misura legata anche alla larghezza del
  riquadro (`cqi`: le parole più lunghe delle cinque lingue, «Abgebrochen», «última
  vuelta», ci stanno): andando a capo, la striscia diventava più alta proprio in gara («30
  Runden» → «22 Runden»), e la classifica saltava. Per questo in verticale la striscia esce
  più piccola dei numeri del progetto (su iPad 820×1180 lo stato a ~28 px e la guida a ~48,
  non 38 e 57): è il prezzo delle parole lunghe su una riga.
- **Il semaforo è una banda** (`#clockFace`, `.banda`), in posizione assoluta in cima alla
  testa: copre striscia e prime righe senza spostare niente, e non arriva mai alla barra dei
  comandi. Alta `--sem` = `clamp(88px, 18svh, 200px)` (13svh in verticale): dentro una cella
  della striscia le lampade sarebbero state di 8 mm. Sta **prima** della striscia nel DOM,
  così `.banda.sem ~ .striscia #clock` rende trasparenti le cifre durante le luci (con
  `opacity`, non `visibility`). Classi `sem`, `go`, `ann` su `#clockFace`; `#luci`, `#semLbl`,
  `#semSr`, `.semvia` come prima; l'etichetta «SEMAFORO» usa `--sem-txt`, uguale nei quattro
  blocchi di `ui.css` come gli altri `--sem-*`. La banda ha `forced-color-adjust:none` (si
  eredita: vale anche coi colori forzati, per lampade e «VIA!»). Alla prima luce la pagina
  scorre alla **banda** (`scorriAlSemaforo`), non alla striscia, che è più bassa.
- **Il motore risponde, l'interfaccia disegna** (nessun evento nuovo, nessun campo nuovo
  negli eventi, e nessuna domanda che cambi qualcosa: `tools/test-motore-gp.js` le fa come
  la pagina, dentro ogni evento e dopo ogni passo, e butta la risposta):
  - `race.vista(opts)` = `{nome, colonne, righe}`: le colonne vengono dalla definizione della
    modalità (`MODES.*.colonne`), ogni riga è `{g, pos, arrivato, distacco}`, nell'ordine di
    `standings(opts)`;
  - `race.traguardo(opts)` = il descrittore della cella guida (sopra); «mancano» guarda lo
    stesso primo della classifica (`opts.prefer`); il vincitore è quello dell'evento `end`,
    ricordato dal motore e azzerato in `_resetScores()` (newrace, via, Azzera e la rete di
    sicurezza), e deciso **prima** di cambiare lo stato (chi ascolta `state` alla fine gara
    sente già `vince`): schermo e voce dicono lo stesso nome, anche dopo uno Stop a metà
    gara;
  - **il distacco** (`race.distacco`, la regola pura `RACE.distaccoTempi`): coi passaggi in
    tempo di gara (pause escluse), in una `WeakMap` guidatore → `{t, ms}` fuori dall'oggetto
    guidatore (che viaggia negli eventi). Chi insegue ha `kI` giri, il primo `kP`; `n` = i giri
    del primo all'istante dell'ultimo passaggio di chi insegue; `giri = max(n − kI, kP − kI −
    1)`: con `giri ≥ 1` è doppiato, altrimenti è un tempo, al suo passaggio; se quel tempo è
    negativo (subito dopo un sorpasso: a quel giro chi insegue era davanti) non si sa, e il
    distacco è `null` (prima «+0.0»). La regola di prima («ha meno giri») diceva «+1 giro»
    appena il primo passava, a chi era due secondi dietro. Giri saltati: stesso istante. A
    «In gara» senza un via (un sistema che manda «paused» da fermo e poi «running») i
    passaggi contano dallo zero dell'orologio, e il distacco resta giusto; con uno stato
    «finita → pausa → in gara» invece l'istante resta quello della fine (come l'orologio): un
    percorso teorico, che il DS200 vero non fa. In pratica niente distacco (`MODES.pratica.distacco =
    false`): lì «+3 giri» vuol dire «è entrato dopo». Formato da tabellone: `RACE.formatGap`
    con un decimale («+2.3», «+1:02.3»: l'istante è quello d'arrivo del dato), «+1 giro» e
    «+3 giri» con le parole di `app.js`.
- **`COLONNE` in `app.js`**: per ogni colonna intestazione, classe, larghezza per le misure e
  contenuto. `renderBoard` gira su `vista().colonne` (più `benzina` se il sistema ce l'ha),
  e sullo stesso elenco si costruiscono l'intestazione della tabella (`#boardHead`) e le
  misure delle righe singole (`rigaLarga`). Dalla 0.9.0 anche quelle delle righe doppie
  (`doppiaLarga`, `doppiaAlta`) girano sullo stesso elenco: ogni colonna ha in `dp` quanto è
  larga e alta lì, e se sta in fila (giri, ultimo giro, stima), in `pila` a destra (migliore
  e benzina, una sopra l'altra) o in `testa`, sulla riga del nome (il totale dal vivo). Le
  aree della griglia restano in styles.css, una per vista (`data-vista` su `#race`, da
  `vista().nome`: «giri», «manche», «esito»): una colonna nuova si scrive in `COLONNE` e nella
  sua area. Una colonna che cambia da una vista all'altra (il totale, piccolo e intero dal
  vivo, a misura piena col decimale all'esito) ha in `viste` quello che cambia, e
  un'intestazione che dipende dalla gara («Manche 2») un `titolo()`. Nessun ramo su `race.mode` in `app.js`: lo vieta
  una riga della CI (prende anche `"gp" === …`, `cfg.mode == …`, `case "gp":`, una tabella
  indicizzata con la modalità e `indexOf/includes/test(….mode)`; è un allarme, non una
  prova).
- **Le misure della classifica le prende la pagina, non una costante** (`misura` in
  `app.js`, «il tabellone: le misure»): lo spazio è il riquadro della classifica (`.tbwrap`),
  che dalla 0.11.0 prende tutto quello che resta della vista (alta `100svh`, così le barre
  di Safari non spingono i comandi fuori) tolti intestazione, striscia, avvisi e barra dei
  comandi: lo stesso numero che prima si calcolava a pezzi dall'altezza della finestra. Si
  rifà con un `ResizeObserver` su quei pezzi e sul riquadro stesso (sul bordo: così la
  fascia «Aggiorna» che compare, che sta fuori dal tabellone, fa rimisurare), al `resize`,
  tornando dalle impostazioni e quando cambiano
  righe, decimali, colonne o le cifre dei giri (a 100 la colonna si allarga). Scrive `--fs`,
  `data-righe` e `data-acapo` su `#race`. `RIGA` e `DOPPIA` sono proporzioni del foglio di
  stile in `--fs`; le scritte (etichette, targhette, intestazioni, distacco) si **misurano**
  col carattere vero della pagina (`largoTesto`, un canvas). Dopo la stima si controlla la
  pagina vera e si corregge, e una volta sola si cresce se avanza altezza.
- **Due disposizioni, vince quella coi numeri più grandi**: «riga» (una riga per guidatore:
  posizione; nome e, a destra accanto ai giri, il distacco; sotto targhetta e «Auto N»; giri
  e ultimo giro a 1em, migliore a `max(14px, .5em)`, benzina a `max(12px, .42em)`) o
  «doppia» (sopra, su tutta la riga, nome, distacco e «Auto N»; sotto giri e ultimo giro
  affiancati alla misura piena, e a destra il migliore piccolo
  con sopra la benzina, «BENZINA 63», in riserva solo la targhetta). Nella doppia il nome non
  allarga le colonne (`width:0; min-width:100%`), così giri e ultimo giro stanno in colonna
  fra una riga e l'altra. La doppia vince sul telefono e sull'iPad in
  verticale con poche auto, la riga in orizzontale e con 10 auto anche in verticale.
- ⚠️ **Nella griglia delle righe doppie i numeri non si stringono** (`td.num{min-width:
  min-content}`): con `min-width:0` le colonne `auto` sovrapponevano i numeri invece di
  allargare la riga, e né `scrollWidth` né il controllo di `misura()` se ne accorgevano. Così,
  se non ci stanno, la riga esce dalla tabella e `misura()` rimpicciolisce. `min-content` e
  non `max-content`: l'etichetta dell'ultimo giro può andare a capo fra le parole dove
  `misura()` l'ha previsto (`data-acapo`). Il test del tabellone confronta i rettangoli.
- **Il distacco sta sulla riga del nome** (`.gap` dentro `.nm`), a `max(16px, .8em)` del
  nome, intero (i puntini li prende il nome): nella riga piccola sotto il nome, con le righe
  singole, era il numero più piccolo del tabellone (un quarto della misura, 11 px con otto
  auto), e con le doppie a 320 px si tagliava coi nomi lunghi. Alla misura piena del nome
  toglieva troppe lettere ai nomi lunghi. `rigaLarga` tiene al nome almeno sette lettere,
  oppure cinque accanto al distacco più largo: coi nomi lunghi («Francesco Saverio») e
  un distacco accanto il nome finisce coi puntini qualche lettera prima. All'esito della
  gara a manche accanto al nome c'è anche la freccia delle posizioni («▲2»), e le misure le
  tengono il posto (`largoVariazione`, righe singole e doppie) solo quando qualche riga ce
  l'ha: senza, il nome cedeva le lettere proprio sulle righe con la freccia («Ch… ▲2»).
  La targhetta «box» invece non ha un posto suo durante la gara (entra ed esce, e la misura
  non deve cambiare per questo): a 320 px con le righe doppie della manche il nome può
  restare di due lettere. All'esito sì (`daMisurare.box`): lì la classifica sta ferma per
  tutto l'intervallo, e su iPad in verticale con 10 auto il nome di chi era ai box restava
  senza lettere. All'esito le misure seguono anche gli altri dati: «~» nel totale se qualche
  riga è incerta, il posto più lungo nella manche («P10»), il distacco col decimale («+12,8
  giri»), tutti **misurati** col canvas (`codaTotale`, `postoManche`): le stime a frazioni di
  misura sbagliavano di una lettera e mezza, e la pagava il nome.
- **Minimi**: ultimo giro 24 px, nome 16 px (`max(16px,…)` nel CSS), migliore 14 px,
  distacco 16 px, benzina 12 px; cifre della striscia 20 px, guida 30 (il vincitore,
  adattato alla cella, fino a tre quarti di `--str`). Sotto i minimi la classifica
  **scorre**, non rimpicciolisce. Unica eccezione: quando nessuna delle due disposizioni
  entra in larghezza nemmeno al minimo (il DS200 coi suoi quattro decimali, in tedesco, a
  320 px) la misura scende quanto serve (lì 23 px): un pixel in meno è meglio di una
  classifica che scorre di lato. ⭐ Prima di scendere, **cedono le colonne che si possono
  togliere** (`cede` in `COLONNE`: le proiezioni, «→26» dal vivo e «→97» all'esito; `misura()`
  rifà le due disposizioni senza, e le nasconde col CSS, `data-cede` su `#race`): nella gara a
  manche a 320 px le etichette di due parole sopra i numeri («RUNDEN LAUF», «AM LAUFENDE»)
  restano a 10 px qualunque sia la misura, e in tedesco i giri scendevano a 12 px per far
  stare la stima, il numero meno importante della riga. Senza proiezione tedesco, francese e
  italiano stanno a 24 px, lo spagnolo a 23. Il test del tabellone ammette l'eccezione solo se
  la riga riempie già la larghezza della classifica, e mai sotto i 20 px, in cinque lingue.
- **«Stop» sempre raggiungibile**: la classifica scorre dentro il suo riquadro (`.tbwrap`,
  `flex:1 1 0`), e la barra dei comandi resta in fondo alla finestra. Il riquadro ha un
  minimo (`--tbmin`, 104 px): su uno schermo così basso che striscia, avvisi, fascia
  «Aggiorna» e comandi da soli non ci stanno (un telefono in orizzontale fra le manche), la
  vista esce dal corpo (`flex:1 0 auto`, e il corpo NON ha `overflow:hidden`), il documento
  scorre e la barra, `position:sticky; bottom:6px`, resta appiccicata in basso. Nella bozza
  delle due viste il corpo era chiuso, e lì «Stop» finiva fuori dalla finestra senza modo di
  arrivarci (568×320 con fascia e intervallo). Sotto i 420 px voce e suoni sono solo 🔊 e 🔔,
  e lo stato del collegamento si accorcia coi puntini: sul telefono l'intestazione sta in
  una riga e la barra in due, in tutte le lingue. (L'esportazione CSV non è più nella barra:
  sta nelle impostazioni.)
- **Colore del posto più parole**: `--posto1..8` (ui.css, nei quattro blocchi del tema) è
  la striscia a sinistra della riga (fra 10 e 24 px) e il pallino fra i guidatori; `--best`
  è il viola del giro più veloce. L'ordine dei colori è scelto per i daltonici: le prime
  cinque auto restano distinguibili anche senza rosso o verde (vedi il commento in
  `ui.css`). Il colore non è mai il solo segno: «giro veloce» / «record personale» è una
  targhetta sotto il nome con le righe singole (la larghezza minima del nome la tiene
  intera), e con le doppie è l'etichetta sopra il tempo al posto di
  «ULTIMO GIRO» (la targhetta lì è `display:none`, così il lettore di schermo la legge una
  volta sola); il migliore della gara ha anche un riquadro. La colonna dei migliori personali
  si chiama «Migliore» (`hdr.best`), mai come la targhetta del giro veloce. Il record
  personale è quello del motore (`best` nell'evento `lap`, ricordato con giri e tempo).
- **La riga non cambia altezza durante la gara**: targhette («giro veloce», «box»,
  «riserva») col contorno in `outline`, che non occupa posto, e alla stessa interlinea del
  testo accanto; «box» accanto al nome con tutti i sistemi, fuori dai puntini del nome.
- **Gli zeri smorzati** (`.zz`): «0:0» di 0:07.23 più piccolo e tenue nella classifica e nella
  striscia. Il testo resta «0:07.23» per test, CSV e lettore di schermo.
Lo tiene fermo `tools/test-cronometro-tabellone.js`: cinque schermi per 2, 4, 10 e 20
guidatori, «Stop» nella finestra, i minimi (striscia compresa), giri e ultimo giro della
stessa misura, il migliore piccolo, il distacco nel formato, intero, almeno 16 px e prima di
«Auto N», nessuna cella che ne tocca un'altra, niente scorrimento orizzontale, i colori e le
parole, la finestra che gira senza ricaricare; poi le righe doppie in tedesco e spagnolo col
tema scuro, oXigen col dongle finto, in italiano e in tedesco scuro (niente benzina, «box»
intero, il distacco intero coi nomi lunghi e che resta un tempo quando il primo passa sul
traguardo, barra dei comandi in due righe), le targhette che non spostano la riga, e la
striscia nelle cinque lingue su iPad e telefono (dopo un'ora tempo e stato interi, il nome
lungo del vincitore intero, niente fuori dalla sua cella) e larghezza per larghezza (telefono e
computer in orizzontale, prima del via e in gara: niente coi puntini, al centesimo di pixel).

⭐ **Voce e suoni di gara** (cronometro 0.8.0). Il riquadro «Voce e suoni» (dalla 0.11.0 una
sezione delle impostazioni, sempre aperta, con sopra 🔊 e 🔔 da grandi): le caselle nel markup (`data-voce`, `data-suono` = la chiave della preferenza),
salvate in `cfg.voce` e `cfg.suoniGara`; una chiave che manca prende il predefinito
(`VOCE_DFLT`, `SUONI_DFLT` in `app.js`). Di serie la voce dice le frasi di prima più
«Ultimo giro» (dalla 0.8.1), e suonano tutti i suoni di gara tranne il passaggio: scelte
dell'utente del 26/12/2026, vedi «Scelte già prese». Le regole:
- **I fatti li dice il motore**: nell'evento `lap`, `best` (migliore personale, mai il primo
  giro) e `record` (giro più veloce della gara: è un `best` che batte il migliore di tutti
  fino a lì, quindi `record` implica `best`; senza questa regola, al primo giro chi passava
  più veloce di chi l'aveva preceduto «batteva il record» a ogni gara); l'evento `lastLap`,
  una volta per gara, quando qualcuno arriva a un giro dal traguardo (solo GP a giri,
  traguardo di almeno 2 giri, anche col traguardo della centralina). Provati in
  `race.test.js`.
- **La frase di un giro si compone dalle parti accese** (`fraseGiro`), separate da virgole:
  con tutte accese è la frase di prima. Nessuna parte accesa, o un giro non veloce con «solo
  i giri veloci», o un giro senza tempo (come prima): niente frase.
- **Un suono alla volta** (`annuncia` → `sfoga` in `app.js`): giro, cambio in testa, ultimo
  giro e fine gara arrivano nello stesso giro di eventi quando il passaggio chiude la gara;
  si raccolgono e in un microtask suona il più importante (bandiera > ultimo giro > record >
  migliore > passaggio). Il suono di un giro ripiega: record spento → migliore, spento anche
  quello → passaggio.
- **La voce dopo il suono**: se un suono è partito davvero (`SUONI.suona` torna vero), le
  frasi aspettano `SUONI.durata` (fino a 825 ms, la bandiera) in una coda che tiene l'ordine
  (`codaVoce`); senza suono parlano subito. Via, pausa e ripresa invece parlano subito come
  prima: il via ha già il suo suono, nel semaforo. Spegnere 🔊 svuota la coda, e così
  cambiare lingua (0.9.1): le frasi in coda sono scritte nella lingua di prima, e la voce si
  sceglie quando parla.
- I suoni di gara sono **triangolari** (la sinusoide per il passaggio), quelli del semaforo
  **quadri**, e nessuno usa le note dell'altro: passaggio 1175 Hz 70 ms; migliore 880→1175,
  90 ms + 25 + 90; record 1047→1319→1568, 90/90/180 ms con 20 ms fra le note; ultimo giro
  988 Hz due volte, 230 ms con 90 ms in mezzo; bandiera 784→1047→1319→1568, 110/110/110/420
  ms con 25 ms fra le note.

⭐ **La gara a manche** (cronometro 0.9.0, `manche.js`). Più manche a tempo, e vince chi fa
più giri in tutto. Esiste solo coi sistemi che comanda l'app (la simulazione e oXigen): allo
scadere qualcuno deve fermare le auto, e col DS200 la gara è della centralina
(`RACE.modalitaAmmessa`: `serve: "control"` nella definizione, e `race.mode` è sempre una
modalità che il sistema regge, controllata a ogni cambio di caps; la preferenza salvata non
si tocca). Senza `manche.js` la modalità non c'è, e il GP e la pratica restano quelli di
sempre: `tools/test-motore-gp.js` gira con e senza. Le regole:
- **Il modello: una corsa sola del motore, con soste** (lo stato BREAK fra le manche). I giri
  di ogni guidatore sono cumulativi, il tempo del motore è il tempo corso, una manche è una
  finestra di quel tempo. Fra le manche le auto **restano dove si sono fermate**, e alla
  manche dopo il primo passaggio chiude il giro cominciato prima: giri della manche = i
  passaggi della manche (interi); totale = giri totali + la **frazione** del giro in corso,
  stimata dal tempo dall'ultimo passaggio e dal ritmo (mediana degli ultimi 3 intervalli fra
  i passaggi, anche di manche prima). A fine gara conta solo la frazione dell'ultima manche:
  fra le manche è un totale provvisorio, che il primo passaggio della manche dopo «chiude».
  Con una corsa per manche e una frazione per manche il pezzo di giro si conterebbe due
  volte (+1,4 giri in media su 4 manche, in simulazione). Giro veloce, record, distacco e «in
  testa» sono della gara intera, e il primo passaggio di ogni manche non ha tempo (è un
  pezzo di giro: un «migliore» di un secondo sarebbe falso).
- **La serie** (`RACE.MODES.manche.Serie`): nasce al via della prima manche, e le sue fasi
  (`corre`, `scade`, `chiusa`, `finita`) le sa **solo** `manche.js`. In `race.js` ogni punto
  d'aggancio è una chiamata a un metodo della serie, e senza serie non fa niente.
- **Lo scadere, senza timer nel motore**: `race.tick()` guarda l'ora, `race.scadenza()` dice
  quando guardare. L'interfaccia ha **un** `setTimeout` puntato lì (`armaScadenza`, riarmato a
  ogni `state` e dopo ogni controllo), più `race.tick()` nel disegno e al ritorno della
  pagina; e ogni dato della pista passa da `feed()`, che guarda l'ora per prima cosa. Lo
  stato passa a BREAK all'istante dello scadere, non a quello in cui il motore se ne accorge.
- **La tolleranza**: se il motore se n'è accorto entro un secondo, per un secondo ogni
  guidatore può ancora chiudere **un** giro, che conta nella manche scaduta (con oXigen il
  limite vero è il dongle, che passa ancora per 0,6 s dopo lo STOP il giro appena chiuso). Un
  passaggio perso costa un giro intero, perché la manche dopo riparte da lì. Nel secondo di
  tolleranza «Via!» è spento («Tempo!» nella striscia).
- **Allo scadere** l'interfaccia manda `halt` al sistema (oXigen: le auto si fermano sempre,
  anche con «A fine gara: Gara libera», in PAUSA o, col ripiego, in STOP: vedi «Fra le
  manche, con oXigen»; la simulazione sospende il piano, e il «Via!» dopo lo riprende; i
  giri che le auto finte avevano già fatto e il timer non aveva ancora mandato, una pagina in
  ritardo, li manda subito dopo l'alt, come la pista vera coi dati rimasti indietro, e il
  motore ne prende uno per auto nella tolleranza) e suona la bandiera, subito: è il momento in cui le auto si fermano. La voce parla un secondo
  dopo, a manche definitiva («Fine manche 2, in testa …»), e all'ultima «Vince …» senza una
  seconda bandiera (`end.scaduta`). Se l'`halt` non parte (dongle non agganciato), la riga
  `ctrl.notSent` e da lì i totali segnati «~».
- **Fra le manche** «Via!» fa le luci della manche dopo (per il motore quello di sempre:
  `newrace`, poi `running` al verde), e `newrace` lì non azzera:
  la serie è una gara sola. «Stop» chiude tutta la gara, dopo una conferma (come «Azzera»:
  le manche che restano non si corrono più; durante una manche invece niente conferma, Stop
  deve fermare le auto subito). Stop, o la pagina nascosta, durante
  le luci della manche dopo annullano solo quella partenza: il sistema manda `aborted` e si
  torna all'intervallo. Pausa e Riprendi sono spenti, e al sistema vanno solo se il motore li
  ha presi. Disconnetti e Connetti fra le manche non interrompono niente, ma le auto nel
  frattempo possono essersi mosse: «~» con la ragione, e un `halt` appena il sistema è
  pronto.
- ⭐ **Fra le manche, con oXigen: PAUSA, non STOP** (dopo la prova in pista del 01/01/2027;
  `sistemi/oxigen.js`, opzione avanzata «Fra le manche»). I fatti, letti sul comportamento
  di controller e dongle e **non ancora misurati in pista**:
  - in **STOP** il controller azzera giri e cronometro del giro, e dopo il GARA che segue
    toglie da sé il primo giro se dura meno di ~1 s: un passaggio entro circa mezzo secondo
    dal verde (fino a ~0,8 s se il verde gli arriva tardi) **al PC non arriva mai**, e allo
    STOP si perde il passaggio degli ultimi 0,5-0,8 s. Con le auto che ripartono da dove sono,
    ogni giro perso così è un giro intero. Nessuna regola nella pagina lo può vedere;
  - in **PAUSA** il controller frena e basta: continua a contare i passaggi, e al GARA dopo
    né lui né il dongle azzerano. È il percorso che in pista aveva funzionato (Pausa e
    Riprendi nel GP, «anche se parto vicino al traguardo»).
  Quindi, con «Pausa» (di serie): **PAUSA allo scadere** (`halt`, mandata subito, con
  `subito()`), per tutto l'intervallo e **durante le luci** della manche dopo (niente STOP al
  «Via!»), **GARA al verde**; **STOP solo per chiudere la gara** (lo manda `end`, un secondo
  dopo lo scadere dell'ultima manche: i giri della tolleranza arrivano prima). Le regole che
  ne vengono:
  - **i giri del dongle fra le manche sono cumulativi**, e il motore si aspetta un sistema
    che riconta da 1 a ogni partenza: il sistema gli manda i giri contati **dal verde**
    (`_base` al verde = i giri validi di quel momento; non «il primo dato che arriva», che
    con lo STOP era la finestra del giro perso). Il motore e `rinumera` non sono cambiati;
  - **la tolleranza dopo la Pausa è di 1 s** nel modulo (`GRACE_PAUSE_MS`; dopo lo Stop
    resta 0,6 s), come quella del motore dopo lo scadere: un passaggio di poco prima arriva
    al PC fino a ~0,9 s dopo. Dopo, un giro che arriva è stato fatto da fermi, e non conta;
  - **la 4.15 in pausa trattiene il NUMERO dei giri** e lo consegna alla ripresa; il **tempo**
    del giro cambia subito. Un tempo nuovo con lo stesso numero, in pausa, è un giro
    trattenuto: nella tolleranza conta subito (e conta nella manche scaduta), dopo è scartato
    subito; quando il numero arriva non conta una seconda volta (`ant`, `att`, `rientrati`).
    All'ultima manche il numero non arriva mai (dopo c'è lo STOP): il giro è già contato dal
    suo tempo;
  - **la ripresa** (`RESUME_MS`, 450 ms, a tempo): un aumento del numero entro 450 ms dal
    GARA è un giro fatto da fermi (o trattenuto) e non conta; un passaggio vero dopo il verde
    non può arrivare prima di ~0,55 s. Prima si scartava l'aumento del primo dato entro un
    secondo. Due casi contano lo stesso (dalla revisione, 0.10.3):
    - **`tardi`**: un giro solo, col tempo **identico** a quello visto per tutta la pausa. È
      il giro che la 4.15 tratteneva e che non si poteva vedere: quello chiuso a cavallo
      della pausa (o dello scadere) con lo stesso tempo al conteggio del giro prima. Coi
      giri regolari non è raro (stima della revisione, contro un secondo modello della
      pista: con sei auto e quattro manche, una gara su cinque ne perdeva almeno uno). Un
      giro fatto da fermi ha un altro tempo
      (contiene l'attesa). Fra le manche esce al verde, e conta come primo giro della manche
      dopo (il totale è quello vero);
    - **una pausa più corta della tolleranza** (un doppio tocco su Pausa): lì dentro nessun
      giro può essere stato fatto da fermi, e quello che arriva subito dopo la ripresa è il
      passaggio di prima. Conta, col suo tempo: la sosta resta al giro dopo (a meno che
      l'auto aspettasse ancora la sosta di una pausa di prima);
  - **Stop durante le luci** della manche dopo (o la pagina nascosta): si annulla la partenza,
    e il dongle **resta in PAUSA** (uno STOP lì rimetterebbe le due finestre); il sistema
    torna «fra le manche» (`_alt`), e Pausa e Riprendi restano spenti;
  - **Disconnetti e Connetti fra le manche**: la sessione nuova è in gara libera (il dongle
    riattaccato riparte da capo). L'alt la mette in PAUSA (dalla gara libera la PAUSA non
    azzera niente), «Via!» fa le luci da lì, e al verde il dongle azzera (è il suo primo
    GARA): il primo dato fa da punto di partenza e il primo passaggio conta. Il «~» resta;
  - **«A fine gara: Gara libera»**: PAUSA allo scadere dell'ultima, poi (a gara chiusa) il
    passaggio in pace car e la gara libera, come dallo Stop;
  - **l'opzione si legge quando serve** (allo scadere e al «Via!» dopo; accanto c'è scritto
    «dal prossimo scadere», `valeKey`): cambiarla a serie aperta non rompe il conto, perché
    il «Via!» della manche dopo parte dalla PAUSA solo se il dongle è davvero in PAUSA,
    altrimenti è il via di sempre (STOP, luci, GARA, e si riconta da zero);
  - **il primo «Via!» della serie, e il via di GP e pratica, restano STOP, luci, GARA**:
    lì, dopo lo Stop, un passaggio entro circa mezzo secondo dal verde il controller non lo
    conta. ⚠️ In un GP riguarda chi parte a ridosso della linea: un'auto che la taglia in
    meno di mezzo secondo non ha quel giro, una che parte un metro dietro sì (da provare in
    pista, e da dire a chi schiera le auto: o tutte oltre la linea, o tutte ben prima).
  - **il passaggio in frenata** dopo lo scadere: se il dato arriva entro il secondo di
    tolleranza conta nella manche scaduta; se arriva dopo (un'auto che taglia la linea più
    di ~0,2-0,45 s dopo lo scadere: il dato arriva fino a 0,9 s dopo il passaggio) il motore
    ha già chiuso la manche, ma l'auto è OLTRE la linea e quel giro sarebbe perso per intero.
    Fino a 2 s dall'alt (`FRENATA_MS`) il sistema lo tiene da parte (`_riporto`) e lo conta
    col **primo passaggio della manche dopo**, che vale due giri (la base al verde è un giro
    indietro); il registro lo dice («un passaggio in frenata… conta col primo passaggio della
    manche dopo»). Dopo i 2 s un passaggio è di un'auto spostata a mano, e non conta. Deciso
    da Claude: il totale dei giri è quello vero, anche se il giro finisce nella manche dopo;
    all'ultima manche non c'è una manche dopo, e lì resta la stima della frazione.
  - **la Pausa a metà manche** (a mano, o quella automatica a pagina nascosta; dalla
    revisione, 0.10.3). Il motore in pausa non conta, quindi:
    - il giro che il modulo conta **nella tolleranza** (il passaggio di poco prima della
      Pausa) il sistema lo tiene da parte e lo dà al motore a «Riprendi», col suo tempo
      (`_attesa`; il registro: «il giro N è arrivato con la gara in pausa…»). Prima il
      motore lo buttava: nel GP ricompariva col giro dopo, senza evento né tempo; nella
      gara a manche, se il giro dopo cadeva nella tolleranza dello scadere (che accetta solo
      «i giri allo scadere più uno») o non arrivava, al verde la base ripartiva dai giri
      del modulo ed erano persi (contro la pista finta: fino a due giri). Vale in tutte le
      modalità. Regge perché `app.js` comanda **prima il motore e poi il sistema**: a
      «Riprendi» il motore è già ripartito. Dopo Pausa e poi Stop quei giri non si possono
      più consegnare (la gara è chiusa): si buttano, com'era;
    - il **passaggio in frenata** arrivato dopo la tolleranza ma entro `FRENATA_MS` dalla
      Pausa conta, come allo scadere: la base del sistema scende di uno e il giro va al
      motore a «Riprendi», col suo tempo (la sosta sta nel giro dopo). **Solo nella gara a
      manche**: che una serie sia aperta lo dice l'interfaccia col comando
      (`sistema.command('pause', {serie: true})`, il contratto in `registry.js`; il sistema
      non sa in che modalità si corre). Nel GP e in pratica resta la regola di sempre (un
      giro arrivato più di un secondo dopo la Pausa è scartato), tenuta ferma da
      `tools/test-cronometro-oxigen.js`: cambiarla lì è una scelta dell'utente («Da
      decidere», nella voce «Cronometro 0.10.3» della lista).
  **Le finestre che restano** (⚠️ tempi letti, non misurati):
  - all'**ultima manche** non c'è un verde dopo: il passaggio in frenata arrivato oltre il
    secondo resta la frazione stimata, e con la 4.15 il giro chiuso nell'ultimo secondo con
    lo stesso tempo al conteggio del giro prima non si vede (dopo la Pausa c'è lo STOP, e il
    numero trattenuto non esce più). Stima dalla pista finta: con sei auto dai giri
    regolari, una gara su venti, per un giro;
  - un'auto **spostata a mano** sul traguardo negli ultimi due o tre decimi prima del verde
    arriva dopo i 450 ms della ripresa e conta come giro 1: dal PC non si distingue da un
    passaggio vero;
  - col ripiego «Stop (come prima)» restano le due finestre dello STOP, intere (contro la
    pista finta: ogni passaggio da 0,5 s prima dello scadere in poi, e quelli entro circa
    mezzo secondo dal verde: 178 su 903, 185 col modulo PA; con la Pausa nessuno).
  Il registro dice, al verde, da dove si conta («verde: fra le manche il dongle resta in
  pausa… auto 2 = 9»), e per il primo passaggio di ogni manche che conta come giro 1, senza
  tempo. Lo provano `web/cronometro/manche.test.js` (36c) e `web/oxigen/dongle.test.js` con
  la pista finta: il passaggio da 0 a 3 s dopo il verde a passi di 10 ms, dongle 4.14 e 4.15,
  con e senza modulo PA, 0, 1 e 7 giri di prima; i giri tutti uguali con l'ultimo passaggio
  a cavallo dello scadere o della Pausa; la Pausa a cinque secondi dalla fine di una manche;
  il passaggio da 0,2 s prima a 0,7 s dopo una Pausa (nella gara a manche conta sempre, nel
  GP resta com'era); il doppio tocco. E, nella pagina vera, `tools/test-cronometro-manche.js`.
- ⭐ **Il primo passaggio senza tempo si deve VEDERE** (schermo, dalle prove del 01/01/2027).
  Il registro di quella prova, rigiocato nella pagina, ha mostrato che il giro c'era (giri
  della manche da 0 a 1, totale da 9 a 10), ma il motore non tocca «ultimo giro» per un giro
  senza tempo: la cella restava col tempo dell'ultimo giro della manche PRIMA, e il lampo si
  accendeva su quel tempo, identico a prima («non mi sembra abbia preso il giro»: ipotesi,
  l'utente non ha detto cosa ha letto). Ora (`senzaTempoDi` in `app.js`, dal `lapMs` nullo
  dell'evento del giro): il lampo si accende sulla **cella dei giri** (`tr.nuovo.st`),
  «ultimo giro» dice «—» con «senza tempo» (targhetta sotto il nome con le righe singole,
  etichetta sopra il trattino con le doppie; il trattino tiene la larghezza del tempo che
  c'era, così la stima accanto non salta), e il registro scrive «primo passaggio della
  manche N: conta come giro 1…». Vale per ogni giro contato senza tempo (anche il primo dopo
  «Riprendi» con oXigen, nel GP).
- ⭐ **La pagina in secondo piano** (decisione dell'utente del 27/12/2026): con una manche che
  corre (`race.pausaSeNascosta()`) la manche va **in pausa da sola**, motore e sistema (con
  oXigen PAUSA, le auto si fermano), subito, dentro il gestore di `visibilitychange`: a
  pagina nascosta i timer rallentano, lo scadere arriverebbe tardi e le auto intanto
  girerebbero. «Subito» vuol dire anche al dongle: la pompa dei frame li tiene a 50 ms l'uno
  dall'altro, e una PAUSA a meno di 40 ms dall'ultimo frame aspettava il suo timer (una
  volta su venticinque: il frame che si ripete ogni secondo); ora la pagina chiama
  `sistema.subito()` (facoltativo nel contratto, `Sessione.subito` nel modulo del dongle),
  che manda lo stato adesso, senza comandi, e la pompa lo ripete al suo giro. Si riprende
  solo con «Riprendi»: tornare alla pagina non basta. Sotto la classifica la riga
  `note.autoPause` dice perché, finché si resta in pausa, e tornando alla pagina la stessa
  frase compare anche in alto (sugli schermi bassi la riga sta sotto la barra dei comandi). Se la pausa non
  parte (dongle non agganciato) i totali da lì sono «~». Nel GP e in pratica la pagina
  nascosta non mette in pausa niente. Restano la nota «Blocco automatico: Mai» nelle
  impostazioni e i «~» per i casi che la pausa non copre (Safari chiuso di colpo, dongle
  staccato).
- **Lo schermo**: le viste le dà il motore. In gara `vista().nome = "manche"` (giri della
  manche e ultimo giro a misura piena, il totale dalla manche 2, la stima a fine manche
  «→26», intera e troncata, il migliore); fra le manche e a fine gara `"esito"` (il totale
  col decimale, la cifra dopo la virgola più piccola e smorzata e «~» se incerta; i giri
  della manche col posto, «25 P1»; ▲▼ accanto al nome, a parole per il lettore di schermo;
  «→97» finché restano manche, con la freccia come la stima: «~» vuol dire solo «totale
  incerto», e sulla stessa riga «~50,6» e «~97» facevano leggere la sua spiegazione anche per
  la proiezione; il distacco in giri decimali, «+0,9 giri», la differenza dei totali come si
  vedono, troncati al decimo). La cella guida la disegna il tipo di `race.traguardo()`:
  `tempo` («RESTANO · Manche 2 di 4 · 3:42», con una manche sola «di 4:00»; classe `minuto`
  nell'ultimo minuto, `dieci` negli ultimi dieci secondi, cella rovesciata e fissa),
  `scaduta` («MANCHE 2 DI 4 · Tempo!», rovesciata), `intervallo` («INTERVALLO · poi manche 3 ·
  0:45», poi «MANCHE 3 DI 4 · premi Via!» in ambra). ⭐ Il numero della manche sta nella
  **nota** della guida, alla misura delle note, e la nota resta intera (classe `intera`:
  cede prima «RESTANO»): nella prima versione stava nell'etichetta dello stato, a 12 px, e
  da 2 m non si leggeva. Alle luci della manche dopo lo scrive anche la banda del semaforo
  (`#semProg`, come il programma del DS). A serie aperta sono spenti il menu dei sistemi, quello delle modalità e i
  campi delle manche; «Azzera» con almeno una manche corsa chiede conferma. Sotto la
  classifica `#mancheNote`: la pausa a pagina nascosta, «Lascia le auto dove si sono
  fermate…» durante l'intervallo, e da quale manche i totali sono una stima, e perché.
- **Il CSV** viene dalla vista del motore (l'ordine della generale, non `standings()`, che
  ordina a giri interi): una colonna per manche, il totale e la frazione finale coi decimali
  della lingua («48,6» in italiano, «48.6» in inglese), perché il separatore delle colonne è
  «;», quello dei fogli di calcolo europei.
- **La voce**: «Via!, manche 2 di 4» a ogni manche («Via!, gara a tempo» con una manche
  sola), «Un minuto» quando il tempo che resta passa sotto il minuto (casella «Un minuto
  alla fine», accesa di serie; con manche da mezzo minuto non si dice), «Fine manche N, in
  testa …», e «Vince …» alla fine. I giri si annunciano come nel GP.
Lo tengono fermo `web/cronometro/manche.test.js` (le regole, la simulazione e il modulo del
dongle coi timer finti, duemila gare a caso), `tools/test-cronometro-manche.js` (la pagina,
con la simulazione e col dongle finto) e la parte «gara a manche» di
`tools/test-cronometro-tabellone.js`.

⭐ **Le manche col DS200/DS300** (cronometro 0.10.0, `serie-ds.js`). La serie a manche come la
fanno nei club con l'analogico e il DS300 (richiesta dell'utente del 30/12/2026, dal racconto di
un amico): una gara della centralina per corsia, e a ogni gara ognuno cambia corsia; il totale
è la somma dei giri che la centralina gli dà, e a fine serie il settore (0–99) dove si è
fermata l'auto, scritto a mano, fa da spareggio. «Best effort»: se ci riusciamo bene, ma non
deve rompere il cronometro. Le regole, e il perché:
- **Comanda la centralina**: ogni sua gara è una manche, qualunque programma (giri, tempo, F1).
  A1 (la partenza vera) apre la manche, A4 la chiude, A7 la fa rifare con le stesse corsie (la
  rotazione non avanza); pausa e ripresa (A5, A6, A2, A3) restano dentro la stessa manche. Così
  non importa se la centralina conta il primo passaggio, né se il programma è a giri o a tempo:
  è il conto dei club.
- **Un modulo accanto al motore, non dentro.** `serie-ds.js` (niente DOM, niente timer, come
  `manche.js`) ascolta gli **eventi del sistema** (`newrace`, `countdown`, `running`, `paused`,
  `finished`, `aborted`, `lap` coi giri della centralina per corsia, `programme`), cioè le
  funzioni della centralina una per una, senza toccarli. Non quelli del **motore**: col DS il
  motore è in «pratica» coi programmi a tempo (un primo passaggio dopo Azzera farebbe una
  partenza finta), la sua rete di sicurezza azzera la classifica prima che la serie l'abbia letta,
  e A4 durante le luci dà un `end` senza manche: sarebbero servite euristiche sul motore. Dentro
  il motore, come `manche.js`, avrebbe voluto dire aprire una seconda strada per «comanda il
  sistema» proprio nelle parti che il registratore tiene ferme. Risultato: `race.js`,
  `manche.js` e i sistemi a **zero righe**; dal motore la serie legge solo `race.authority` e
  `race.state`, e non scrive mai né lì né sui guidatori (viaggiano negli eventi: le righe della
  sua classifica sono oggetti suoi). Lo prova la terza passata del registratore (sotto).
- **Gli agganci in `app.js`**, tutti neutri a funzione spenta o senza il file (`window.SERIEDS`,
  non il nome nudo: senza il file la pagina non partirebbe): la chiave `LS.serieDs`,
  `cfg.serieDs`, l'istanza `serieDs`, il nome (`nomeProprio(g)` in `nomeDi` e sotto il nome),
  la vista (`sds("vista") || race.vista()`), le cifre (`v.cifre`), le righe sotto la classifica
  (`renderNotaManche`), la cella guida (`renderTesta`, e `progSerie` sulla banda del semaforo),
  il riquadro (`renderSerieDs` in fondo a `renderTraguardo`), l'ascoltatore degli eventi in
  `connetti()` (DOPO quello del motore) e il CSV. Il resto è codice nuovo in una sezione sua
  («la serie della centralina»), con colonne e tipi di `GUIDA` aggiunti agli oggetti che già si
  estendono così.
- ⭐ **La guardia** (`sds`/`sicura`): ogni chiamata alla serie passa di lì, e un'eccezione del
  modulo spegne la serie per il resto della visita (una riga nel registro, una nel riquadro,
  poi tabellone e striscia ridisegnati senza) e dà il valore neutro. Senza, un'eccezione
  nell'ascoltatore degli eventi risaliva fino al `try` di `_loop` in `sistemi/ds200.js`, che la
  prendeva per un guasto della porta e **chiudeva il collegamento con la centralina**. ⚠️ La
  guardia copre anche l'**uso** delle risposte, non solo le chiamate (vedi le trappole): la
  classifica della serie si disegna dentro la guardia (`renderBoard` → `disegnaBoard`, con la vista
  del motore come ripiego), la cella guida della serie si calcola dentro la guardia (ripiego: quella
  del motore), le righe sotto la classifica, il nome (solo testi), tutto il riquadro
  (`disegnaSerieDs`; spento, `renderSerieFerma` non chiede più niente al modulo) e il CSV. E in cima
  ad `app.js` `norma` e la nascita della serie stanno in un `try`: girano prima di tutto, e
  un'eccezione lì fermava la pagina con ogni sistema (un `localStorage` con `"creata":{"toString":1}`).
  Nel registratore la guardia non c'è, apposta.
- **Le persone**: una per corsia da 1 a n, `id` = la corsia di partenza (il posto della rosa),
  così un giro su una corsia della serie ha sempre qualcuno. In classifica, nel foglio e nel CSV
  compaiono gli iscritti (la rosa ≤ n, letta UNA volta, al primo A1) e chi ha fatto almeno un
  giro (l'auto messa su una corsia «libera» conta lo stesso). Il **nome è quello della rosa** per
  quel posto, letto a ogni domanda (`nomeDi`), o «Guidatore N»: la serie la rosa la legge e non
  la scrive mai (niente `race.rename`, niente `salvaSlots`). `nomeDi` dà il nome solo a chi nella
  rosa c'è (`cfg.slots`): «Rimuovi» lascia il nome nella memoria dei nomi, e un guidatore tolto
  tornava sulla sua corsia della serie. E la corsia di una persona che non c'è (né iscritta, né
  con un giro in una manche chiusa, né con un giro su quella corsia nella manche che corre) non ha
  nome (`nome` → null): a video «Corsia 4», non un nome. Prima della prima manche il foglio è il
  piano, rifatto quando cambia la rosa (`salvaSlots`, il nome scritto, `roster`). A serie
  cominciata, sopra i guidatori, `#serieRosa` dice che lì ci sono i posti di PARTENZA.
- **La rotazione**: `rotazione(n)` = dispari crescenti poi pari decrescenti (6 → 1,3,5,6,4,2);
  `corsiaDi(id, k, n) = C[(C.indexOf(id) + k − 1) mod n]`, `chiDi` il contrario. Ogni manche è
  una biiezione, in n manche ognuno fa ogni corsia una volta, con più manche delle corsie il
  giro ricomincia. Manche di serie = corsie, fino a 16.
- **La nascita**: solo da un A1 con la casella accesa, e lì si fissano corsie (quelle scritte, o
  la corsia più alta della rosa, mai più di `caps.slots`: col ponte senza fili `caps.slots`
  vale 8 finché il primo frame non dice DS200, e il frame di A1 ha già corretto le caps quando
  arrivano i suoi eventi), manche e iscritti. Un valore scritto più alto delle corsie della
  centralina si abbassa, e lo si dice.
- **Le partenze e le fini perse** (ogni frame arriva tre volte: ogni regola è idempotente): A2,
  A3 o il primo giro aprono una manche se non ce n'è una («inizio non visto»); A1 con una manche
  che corre la chiude «incompleta» se qualcuno ha girato, altrimenti è una partenza rifatta e
  vale come A7; A4 durante le luci, o senza nessun giro, non fa una manche (una manche di zero
  giri non esiste). Un giro **più basso** di quelli che la corsia aveva vuol dire che la
  centralina ha ricominciato a contare, cioè una gara che non si è vista partire: a manche aperta
  la chiude «incompleta» e ne apre un'altra «contaminata»; fra le manche (Disconnetti e Connetti,
  pagina riaperta) apre la manche dopo. Uno più alto dopo A4 non conta, con un avviso una volta
  per manche; lo stesso numero, in silenzio. ⭐ **Dopo A7** il riferimento fra le manche non sono i
  giri della manche chiusa ma quelli della **gara annullata** (`d.annullo`, corsia → giri, salvato,
  cancellato quando la manche si rifà): un passaggio dopo A7 conta ancora quella, e coi giri della
  manche chiusa (più alti) sembrava una gara nuova, che apriva una manche fantasma e faceva saltare
  la rotazione per tutto il resto. Un giro più alto o uguale non conta (un avviso, «Giri dopo
  l'annullo…»); uno più basso è una gara partita senza che la serie la vedesse. Sotto la classifica,
  finché non si rifà, «Manche N annullata: si rifà con le stesse corsie», anche se il motore è
  ripartito (col programma a tempo un passaggio rimette la «pratica» in gara: prima lì compariva
  «Aggiungi una manche», il consiglio sbagliato). ⭐ **A4 fra le manche dopo dei giri «dopo la
  fine»** (ci si è ricollegati quando la manche dopo era già avanti): la serie non la conta da sola
  (la stessa cosa la vedrebbe un'auto passata dopo la fine e un A4 ripetuto), ma lo dice, una volta,
  coi giri visti per corsia, e la riga resta sotto la classifica (`note.serieFineNonVista`, in
  memoria: `_visti`, `_nonVista`) finché non parte la manche dopo o non la si aggiunge a mano.
  Un `aborted` con `perso` (il collegamento) non è A7. Dopo l'ultima manche la serie è finita, e
  la prima partenza dopo è «fuori dalla serie»: il tabellone torna quello della centralina coi
  nomi della rosa, foglio e CSV restano.
- **«~» solo dove il conto può sbagliare**: una manche incompleta, contaminata o aggiunta a mano,
  finché non la si corregge; «inizio non visto» da solo no, perché i giri della centralina sono
  assoluti.
- **I conti**: totale = somma delle manche chiuse; a fine serie + settore/100, sempre in
  **centesimi interi** (`giri × 100 + settore`: 152 + 47/100 in virgola mobile può non essere
  un altro 152,47); a pari totale ex aequo, in ordine di corsia di partenza; distacco in giri
  interi; proiezione a fine serie = media per manche × manche, intera; niente proiezione dentro
  la manche (la durata del programma a tempo non è confermata).
- **Spenta = sorda**: con la casella spenta, un altro sistema o una centralina con meno corsie
  della serie (un DS200 al posto del DS300) la serie non guarda gli eventi, ogni domanda dà il
  neutro, e il riquadro dice perché; spegnere **sospende**, non cancella («Nuova serie» sì).
- **Lo schermo**: durante una manche il tabellone è quello del motore, identico (lo prova il
  test), coi soli nomi della rotazione; la cella guida è quella del DS col valore del DS e, al
  posto della sua nota («su 25», «individuali»), «Manche 3 di 6», intera (tipo `serieManche`,
  classi `intera` e `valcede`): se non ci stanno tutti e tre cede prima l'etichetta, poi il
  **valore**, che si rimpicciolisce (`--vc-n`, la nota, scritta da `etichetteIntere` sul valore;
  `--adatta-k` misurato con le cifre come «0», perché il valore ha le cifre tabulari). Accodata alla
  nota del DS, la nota non ci stava: a 667 px in tedesco il valore usciva dalla cella, a 320 px
  «Manga…». Sotto la classifica, alle luci, la riga intera delle
  corsie («Manche 2: C1 Bruno · …»: il motore mostra solo le corsie che conosce). Fra le manche,
  col motore fermo, la classifica della serie (vista `serieDs`: totale a misura piena, i giri
  dell'ultima manche con la sua corsia nella targhetta col contorno del colore di quella corsia,
  «A fine serie», la **prossima corsia** a misura piena, e la striscia della riga del colore
  della corsia dopo), cella «PROSSIMA · Manche 3 di 6» (`serieTra`). Fra le manche col motore in
  gara (una gara non vista partire) il tabellone del motore coi nomi della manche dopo, e una
  riga che lo dice. A serie finita la vista `serieFine` (il totale coi centesimi, più piccoli,
  la manche, il settore) e «VINCE · 🏁 …» (`serieFine`, «🏁» a pari totale). Il riferimento dei
  nomi: la manche che corre; fra le manche l'ultima chiusa (la prossima col motore in gara); a
  serie finita l'ultima.
- **Il riquadro** nella sezione «Gara» delle impostazioni, solo quando comanda la centralina, con la targhetta
  «mai provato»: la casella, corsie e manche (spenti a serie cominciata), lo stato, gli avvisi, il
  **foglio** (persone × manche: corsia e giri, correggibili ✎; il settore a serie finita; prima
  della prima manche è il piano) e i pulsanti «Nuova serie», «Scarta l'ultima manche», «Aggiungi
  una manche a mano», CSV. Il foglio non mostra i giri della manche in corso, quindi non si
  riscrive mentre arrivano, e quando si riscrive ricorda il campo col cursore e quello che c'era
  scritto (la trappola dell'elenco ridisegnato sotto le dita).
- **La memoria**: `localStorage["cronometro.serieDs"]` (`v:1`), salvata a ogni cambio, la manche
  in corso compresa: una ricarica non perde niente. Un JSON rotto o di un'altra versione si
  butta, e il registro lo dice. Il sito e la pagina servita dal ponte sono due origini, con due
  memorie.
- **La voce**: a ogni manche chiusa «Fine manche 2 di 6: in testa alla serie …», alla fine «Serie
  finita: in testa …» (a pari giri «… decidono i settori»), DOPO la frase del motore («Vince …»
  o «Gara finita»: l'ascoltatore della serie viene dopo). Il via resta quello della centralina.
- **Il CSV** (`csvSerieDs`, dal tabellone con la serie attiva e dal riquadro): una coppia
  giri/corsia per manche, totale coi decimali della lingua, settore, giri, e le note in fondo
  (niente «*» accanto ai numeri: in un foglio di calcolo non sarebbero più numeri).
Lo tengono fermo `web/cronometro/serie-ds.test.js` (rotazione, conto, partenze perse, annulli,
settori, ricarica tagliata in ogni punto, nomi senza scritture sul motore, correzioni, i frame
veri per il decoder del DS200 e del DS300, duemila sessioni a caso, e il motore con e senza la
serie attaccata; i passaggi dopo A7, la gara chiusa senza averne visto la partenza, le corsie di
nessuno, ventimila serie salvate storte), `tools/test-motore-gp.js` (la terza passata) e
`tools/test-cronometro-serie.js` (la pagina; spenta = identica sulla cattura vera, col modulo
bloccato e col modulo spento; la guardia, anche con cinque risposte storte che non lanciano e con
un modulo che lancia alla nascita; le misure con 2, 6 e 8 persone; la cella guida in cinque lingue
su cinque schermi; il piano che segue la rosa).

**Il DS200, quello che dice davvero** (cattura dell'utente, fatta a fixture del test E2E):
- sequenza di **partenza**: `A1` → `A2` → `A3` → passaggi;
- sequenza di **ripresa dalla pausa**: `A5` → `A6` → **`A2` → `A3`** → passaggi. La
  centralina RIFA' il semaforo. ⚠️ La fase 1 compare **solo** alla partenza vera: è quello
  il criterio per distinguere «gara nuova» da «si riparte», e ci ha risparmiato l'euristica.
- il frame di **fase 1 porta il programma di gara**: tipo-dato `0x3C` (giri individuali) e
  funzione `A1` **insieme** — guardare solo il tipo-dato faceva sparire la partenza. I due
  byte del «programme» danno il numero di giri (`0x25` → 25, letto in BCD: **da confermare**
  su un'altra programmazione).
- `DS200 = 2 corsie, DS300 = 8`, e **quale dei due sia lo dice il byte 4 di ogni frame**:
  il limite di posti si aggiusta da solo, non serve chiederlo.
- ⭐ **DS200 e DS300 sono DUE SISTEMI distinti** nel menu, non un'opzione dello stesso:
  cambiano corsie (2 / 8) e baud (4800 / 57600). Una voce sola obbligava a scegliere il
  **baud** — cioè a ricordare un numero — per dire una cosa che sai benissimo, cioè quale
  scatola hai sul tavolo. Il baud è sceso fra le **avanzate**, si tocca solo per provare, e
  se il byte 4 dice l'altro modello l'app lo **scrive nel registro** invece di correggere
  in silenzio.

⭐ **La precisione è una proprietà del SISTEMA, non della grafica** (`caps.timeDecimals`):
il DS200/DS300 trasmette `HH:MM:SS.dddd`, cioè **diecimillesimi**; il Ninco manda `MMSSCC`,
cioè centesimi; oXigen centesimi via telemetria. Mostrarne quattro dove ne arrivano due
vuol dire inventarne due, e mostrarne due dove ne arrivano quattro vuol dire buttarne via.
Tre regole:
- **il contagiri** (debugger) mostra sempre quello che è arrivato, tutte le cifre;
- **il cronometro** mostra `caps.timeDecimals` del sistema collegato;
- **la voce dice sempre i centesimi**, in tutti i sistemi: è come si citano i tempi, e
  quattro cifre lette ad alta voce sono incomprensibili (scelta dell'utente).

⚠️ Le cifre in più servono soprattutto all'**ordine**, non alla vetrina: il tempo sul giro
arriva al motore **senza arrotondamento**, così due giri pari ai centesimi restano
distinguibili e il giro veloce non è una lotteria. Il tempo trascorso, nella striscia, resta
a due decimali: è un tempo di gara, non un tempo sul giro, e a distanza le cifre in più sono
rumore.

**Scelte già prese, per non ridiscuterle:**
- **GP a giri**: alla bandiera la gara si chiude, gli altri restano ai giri fatti. Chi passa
  dopo non incrementa più (`_lap` conta solo con stato `running`).
- **Prima del via i giri non contano**: le auto girano per scaldare e la pista trasmette lo
  stesso. Il passaggio serve solo a dire "questo posto è occupato".
- **Doppioni**: se il sistema manda il numero di giri, comanda quello; se non lo manda, si
  scartano i passaggi a meno di `minLapMs` (500 ms) l'uno dall'altro.
- **Il primo giro non è un record**: `best` è vero solo quando si migliora davvero.
- **Il simulatore ha il seme fisso** (`SIM.plan()` è puro): stessa gara tutte le volte, ed è
  ciò che rende il motore verificabile in CI.
- **Azzerare è un'azione esplicita** (`command('newrace')`), mai un effetto collaterale di
  uno stato. Era il difetto che cancellava la classifica ad ogni ripresa dalla pausa.
- **Rete di sicurezza**: il numero di giri non torna mai indietro. Se torna indietro, la
  pista ha ricominciato a contare → gara nuova. Vale anche se l'annuncio di partenza si
  perde o se ci si collega a gara iniziata.
  ⭐ **Tranne a gara chiusa quando comanda l'app** (0.8.2, decisione dell'utente del
  26/12/2026): a gara finita o interrotta, con la simulazione e con oXigen, un numero più
  basso vale solo «il posto c'è», e la classifica finale resta. Fino alla 0.8.1 la rete la
  cancellava, e l'orologio ripartiva sotto «Finita»: con oXigen bastava Disconnetti e
  Connetti (la sessione nuova conta da 1) e un passaggio, magari prima del CSV. La regola è
  «chi comanda la gara decide quando ne comincia una nuova» (`race.authority`, la stessa che
  spegne i pulsanti e decide chi chiude la gara al traguardo):
  - quando comanda l'app, nel GP e nella pratica fermata con Stop, una gara nuova comincia
    solo da un suo comando («Via!», Azzera): un numero più basso a gara chiusa è il sistema
    che ha ricominciato a contare per conto suo, mai una gara nuova;
  - quando comanda il sistema (DS200/DS300) le gare le fa partire la centralina, e un numero
    più basso a gara finita è la gara nuova di cui A1, A2 e A3 si sono persi (ci si è
    ricollegati dopo il via). Lì la rete resta: non fa contare niente subito (lo stato resta
    quello della centralina, «Finita»), ma azzera la classifica, così alla ripresa dopo una
    pausa (A5, A6, A2, A3) i giri della gara nuova contano da zero. Con «il posto c'è» anche lì,
    la classifica vecchia restava, e un giro 7 della gara nuova si sommava ai 5 della vecchia,
    col suo giro veloce (provato: `race.test.js`). Se si perde solo A1, A2 e A3 arrivano prima
    dei giri e la gara è già «In gara»: la rete scatta come sempre;
  - la pratica interrotta riparte al primo passaggio (era già così): lì la rete resta, e
    azzera la classifica vecchia a un numero più basso, com'era. Solo a quello, però: se
    passa per primo chi aveva meno giri di quelli che conta adesso, la pratica nuova continua
    la vecchia, e la azzera il primo che passa con un numero più basso. È da decidere con
    l'utente insieme alla pratica partita dal passaggio, che con oXigen Disconnetti non
    interrompe (voce «Da decidere: la pratica con oXigen dopo Disconnetti»);
  - a gara aperta (in gara, in pausa, al semaforo) la rete scatta come sempre.
  Nel codice è una condizione sola in `_lap`, che usa anche `parte` (il primo passaggio che
  fa partire la pratica, deciso una volta all'inizio della funzione).
- **Il GP e la pratica non cambiano per caso**: `tools/test-motore-gp.js` registra 414 gare a
  seme fisso (eventi col contenuto intero, classifiche, tempo, giro veloce dopo ogni passo,
  anche con la simulazione vera) e le confronta con le impronte prese dal motore della
  0.8.0 (riscritte nella 0.8.2, vedi sotto). Un campo che vale `undefined` si scrive con un segno (JSON.stringify lo
  butterebbe). Le impronte si riscrivono (`--aggiorna`) solo per un cambio delle regole
  approvato dall'utente, e il commit dice quale. È successo una volta, nella 0.8.2 (la
  classifica finale che resta): 32 scenari cambiati su 414, e la prova che fossero solo
  quelli l'ha data un **motore oracolo**, cioè il motore vecchio con la sola correzione
  scritta in un altro modo, identico al nuovo in tutti i 414 scenari, evento per evento
  (`node tools/test-motore-gp.js <oracolo> web/cronometro/race.js`). È una prova una tantum,
  e il file non sta nella repo: si rifà dalla race.js della 0.8.1 (`git show
  8739193:web/cronometro/race.js`) con un involucro attorno a `_lap` che, a gara finita o
  interrotta, con `authority` diversa da «sistema» e fuori dalla pratica interrotta, a un
  numero più basso risponde solo «il posto c'è» (`change`). Due revisioni l'hanno rifatto da
  zero, con lo stesso risultato. Un cambio voluto si verifica così, non guardando le
  impronte una a una. Con `manche.js` accanto a `race.js` (la gara
  a manche, quando arriverà) gira anche con quello caricato, e deve dare le stesse impronte.
  Il registro della voce (frasi e suoni di un GP simulato, tutto acceso) sta in
  `test-cronometro-annunci.js`, con l'atteso in `test-cronometro-annunci.registro.json`.
  ⚠️ Il registratore non arriva in fondo al piano della simulazione (vedi le trappole):
  quello che la pista finta fa dopo lo provano `race.test.js` e `manche.test.js`.
- **La pista finta non finisce** (0.9.0, `sim.js`, «Il piano non finisce»): quando la prima
  auto arriva in fondo al suo piano (200 giri o 30 minuti) ne comincia un altro, col seme
  derivato e le stesse auto, coi giri e la benzina che continuano; `plan()` resta identico.
  Serve alle gare a manche lunghe, e cambia anche il GP e la pratica dopo una ventina di
  minuti (a 1×): prima la pista finta smetteva di mandare giri, e un GP più lungo del piano
  non arrivava mai alla bandiera.
- **Voce e suoni di serie** (26/12/2026, decisione dell'utente): «Ultimo giro» a voce acceso
  (succede una volta per gara, e i due rintocchi da soli non dicono di chi è); il suono del
  migliore personale acceso; la voce aspetta la fine della bandiera (~0,8 s) prima di dire
  «Vince …». Chi ha salvato una scelta diversa la tiene.
- **Il distacco si mostra in tempo finché si è nello stesso giro**, e in giri solo da
  doppiati davvero; in pratica non si mostra; subito dopo un sorpasso, finché non si sa, non
  si mostra (mai «+0.0» inventato). La regola sta nel motore (vedi «Il tabellone»).
- **In pratica nessuno vince, né sul tabellone né a voce**: a gara chiusa la cella guida dice
  «Pratica» (`MODES.pratica.vincitore = false`), e dalla 0.8.2 la voce dice «Gara finita»,
  non «Vince …» (deciso da Claude, da confermare con l'utente: in pratica non c'è una gara
  da vincere). La frase la
  sceglie il tipo di `race.traguardo()`, come la cella guida, così schermo e voce dicono la
  stessa cosa; nel GP il tipo è «vince» esattamente quando l'evento `end` ha un vincitore, e
  la voce del GP non cambia (il registro della voce è identico). Col DS200/DS300 programmato
  a tempo o in F1 (per il motore è la pratica) anche la voce tace il vincitore, come la cella,
  che lì mostra il programma: sono gare vere, ma il vincitore lo decide la centralina, che il
  cronometro riporta e non arbitra, e dire un nome vorrebbe dire arbitrarle (deciso da
  Claude nella 0.9.0). L'evento `end` il vincitore lo porta lo stesso (il registratore
  del GP lo tiene fermo).
- **Quando vale un'opzione del sistema** (0.9.1, deciso da Claude, da confermare con
  l'utente): il semaforo dal «Via!» dopo (con le luci accese quella partenza resta com'è; con
  la simulazione la scelta «Subito» cambia anche chi dà il via, `caps.startSequence`, e si
  prende subito, non al via, perché l'interfaccia lo deve sapere prima del tocco); «A fine
  gara» di oXigen dallo Stop dopo, anche della gara in corso; il fattore a ogni giro; seme,
  velocità e guidatori aggiunti della simulazione **dalla prossima gara** (un piano nuovo:
  non a metà gara, che sarebbe un'altra gara, né fra le manche, dove le auto finte
  ripartono col loro ritmo; la velocità a metà gara metterebbe tempi sul giro e distacchi
  su due orologi diversi), e un guidatore tolto **subito** (la pista finta smette di
  mandarne i dati: altrimenti il motore lo ricreerebbe al giro dopo); baud del DS200/DS300 e
  indirizzo del ponte dal prossimo collegamento (aprono la porta). Le preferenze della
  pagina (modalità, giri, manche, voce e suoni) valevano già subito: non sono del sistema.
- **Con oXigen il primo giro dopo «Riprendi» conta ma non ha tempo** (01/01/2027, deciso da
  Claude su delega dell'utente: «scegli tu»). Il controller non ferma il suo cronometro del
  giro in pausa (nella prova del 01/01 il giro a cavallo di una pausa è arrivato con 2586
  conteggi, 26 s, per un giro da 4), quindi quel tempo contiene la sosta, e un tempo stimato
  da noi avrebbe l'errore di quando arriva il dato. Il giro conta, come il primo passaggio di
  una manche, e non entra in ultimo giro, migliore, giro veloce, record né ritmo; la voce lo
  tratta come gli altri giri senza tempo (non lo annuncia). Vale nel GP, in pratica e nella
  gara a manche (anche dopo la pausa automatica a pagina nascosta), per ogni auto, al suo
  primo giro contato dopo la ripresa; un'auto comparsa dopo la ripresa no. Solo oXigen:
  simulazione e DS200/DS300 restano come sono. Come: il modulo del dongle segna quel giro
  (`sosta`), il sistema lo manda al motore con `senzaTempo: true`, e il motore per un giro
  così non cerca un tempo nemmeno di ripiego (senza, avrebbe preso la distanza fra due
  passaggi, cioè di nuovo la sosta). Il registratore del GP non cambia: nessuno dei suoi
  scenari manda `senzaTempo`. `chron02` (un debugger) mostra i conteggi come arrivano.
- **Con oXigen, fra le manche, PAUSA e non STOP** (01/01/2027, deciso da Claude sui fatti
  raccolti dopo la prova in pista; **da confermare in pista**, per questo il ripiego «Stop
  (come prima)» resta selezionabile): vedi «Fra le manche, con oXigen» in «La gara a manche».
  Con lui cambiano due casi del GP, tutti e due a favore del giro vero: la tolleranza dopo
  la Pausa passa da 0,6 a 1 s (un passaggio di poco prima della pausa arriva fino a ~0,9 s
  dopo), e con un dongle 4.15 il giro chiuso un attimo prima della Pausa conta (prima il
  dongle ne tratteneva il numero fino alla ripresa, e lì veniva scartato).
- **Con oXigen, i giri attorno a una Pausa** (02/01/2027, dalla revisione della strada
  «Pausa»; decisi da Claude come correzioni di giri veri che si perdevano, **da confermare
  in pista**):
  - il giro contato dal modulo nella tolleranza dopo una Pausa va al motore a «Riprendi»,
    col suo tempo, in tutte le modalità (la regola «il giro chiuso poco prima della Pausa
    conta» c'era già: non arrivava al motore);
  - una pausa più corta della tolleranza non scarta niente alla ripresa, e il giro trattenuto
    dalla 4.15 che in pausa non si vede (stesso tempo del giro prima) conta alla ripresa;
  - **nella gara a manche** il passaggio in frenata dopo una Pausa a metà manche conta
    (entro 2 s), come quello dopo lo scadere. ⚠️ **Nel GP e in pratica no**: lì un giro
    arrivato più di un secondo dopo la Pausa resta scartato, perché è la regola con cui il
    GP è stato provato e un test di prima la tiene ferma (`test-cronometro-oxigen.js`, «il
    giro fatto in pausa e consegnato alla ripresa: scartato»). Estenderla al GP cambia cosa
    conta come giro: lo decide l'utente (voce «Da decidere», in «In carico all'utente»);
  - il primo «Via!» (Stop, luci, Gara) ha un limite che la pagina non può togliere: dopo lo
    Stop il controller non conta un passaggio fatto entro circa mezzo secondo dal verde.
- **La gara a manche** (0.9.0; conto A, «Via!», Stop e pausa automatica sono risposte
  dell'utente del 26-27/12/2026, vedi «Fatto»; `newrace` fra le manche, l'annullo durante le
  luci, le proiezioni intere e la bandiera allo scadere le ha decise Claude):
  - **conto A**: fra le manche le auto restano dove si sono fermate, il motore fa una corsa
    sola con soste, e la frazione del giro entra solo nel totale (a fine gara solo quella
    dell'ultima manche). Se un giorno un club riporta le auto al via fra le manche, il conto
    giusto è un altro (una frazione per manche, e la somma): sarà un'opzione a parte;
  - **`newrace` fra le manche non azzera**: non contraddice «Azzerare è un'azione
    esplicita», perché la serie è una gara sola, e lì `newrace` vuol dire «il sistema sta per
    dare il via alla manche dopo». Una serie finita non ha l'eccezione: `newrace` a gara
    finita azzera e butta la serie;
  - **la manche dopo parte con «Via!»**, mai da sola: auto che ripartono da sole con
    qualcuno in pista sono un rischio;
  - **Stop chiude tutta la gara**, come la bandiera anticipata del GP; durante le luci della
    manche dopo invece annulla solo quella partenza (una partenza annullata non è una fine
    gara), e fra le manche chiede conferma (deciso da Claude nella revisione: un tocco
    buttava le manche che restavano);
  - **pausa automatica solo nella gara a manche**: nel GP e in pratica non c'è uno scadere
    che arriva tardi, e il registratore li tiene identici;
  - **le proiezioni sono intere** («→26» troncata, «→97» arrotondata): sbagliano di uno o più
    giri, e un decimale prometterebbe una precisione che non c'è; frazione e totale invece
    hanno un decimale (la frazione sbaglia meno di 0,1 giri nove volte su dieci);
  - **la bandiera allo scadere**, non un secondo dopo a manche definitiva: è il momento in
    cui le auto si fermano. All'ultima manche una sola.
- ⭐ **Le due viste** (0.11.0; le otto scelte dell'utente del 02/01/2027, sulla proposta e
  sulle tavole: «Mi trovo con tutto quello che hai detto, approvo le tavole»; come sono
  fatte sta in «Le due viste», più su):
  1. **due viste**, il tabellone (striscia, classifica, barra dei comandi, righe sotto la
     classifica) e le impostazioni; sul tabellone non resta niente delle impostazioni; le
     viste hanno un indirizzo (`#impostazioni`, `#impostazioni/<sezione>`), indietro e avanti
     del browser funzionano, una ricarica resta dov'era;
  2. **cinque sezioni**: Pista (sistema, opzioni, collegamento), Gara (modalità, giri, manche,
     serie della centralina), Guidatori, Voce e suoni, Registro e informazioni (registro,
     CSV, piè, versione); da 700 px elenco e sezione affiancati (iPad in verticale compreso),
     sotto l'elenco e poi la sezione;
  3. **lingua e tema stanno tutti e due nelle impostazioni** (nell'intestazione della vista),
     non sul tabellone;
  4. i **guidatori si rinominano solo dalle impostazioni**;
  5. il **registro** sta nelle impostazioni, e il **CSV** solo lì (via dalla barra dei comandi);
  6. a pista scollegata il tabellone mostra l'**invito «Per cominciare»**, con dentro un
     «Connetti» vero (non un rimando alle impostazioni) e la strada per scegliere il sistema;
  7. nelle impostazioni, a gara in corso (o in pausa, al semaforo, fra le manche), **in cima
     c'è una riga che resta attaccata in alto** con lo stato della gara, «Pausa»/«Riprendi»,
     «Stop» e il ritorno al tabellone;
  8. **le misure del tabellone non cambiano** (stessa `--fs`, stesse disposizioni riga e
     doppia, «Stop» sempre raggiungibile); l'intestazione sopra la striscia si è solo
     abbassata (sul telefono da 70 a 44 px).
  Decise da Claude nella revisione, da confermare: il secondo tocco nello stesso punto che
  non vale; quanto manca su una riga sua, nella riga della gara, sul telefono in verticale;
  niente riga di avviso sopra la riga della gara dopo la pausa a pagina nascosta; tornando
  senza aver cambiato niente non si rimisura.
- **La serie della centralina** (0.10.0; comanda la centralina, totale = somma dei giri che dà,
  settore scritto a mano come spareggio, rotazione dispari su / pari giù, una manche per corsia
  di serie e i nomi per corsia senza toccare la rosa sono dell'utente, 30/12/2026; tutto il
  resto l'ha deciso Claude, **da confermare con l'utente**):
  - le manche si riconoscono dagli eventi del **sistema**, non del motore (vedi «Le manche col
    DS200/DS300»);
  - A1 con una manche che corre la chiude «incompleta» (coi giri visti fin lì, «~») invece di
    buttarla: buttarla sfaserebbe la rotazione per tutte le manche dopo; se nessuno ha girato è
    una partenza rifatta e vale come A7. Una manche senza nessun giro non esiste (A4 o A1 la
    fanno rifare con le stesse corsie);
  - i **nomi** sono quelli della rosa, letti a ogni domanda (una copia nella serie sarebbe stata
    un secondo elenco di nomi da tenere allineato); chi compare si fissa alla prima partenza
    (gli iscritti, più chi gira);
  - **durante la manche** il tabellone della centralina com'è sempre stato, coi soli nomi della
    rotazione; il dettaglio delle manche sta nel foglio e nel CSV;
  - niente proiezione dentro la manche; fra le manche «→N» = media per manche × manche, intera;
  - a pari totale **ex aequo**, senza altri spareggi: lo spareggio è il settore;
  - la serie nasce solo da un A1 con la casella accesa; finita, le gare dopo non sono manche
    finché non si preme «Nuova serie»; spegnere la casella sospende (la serie resta anche da un
    giorno all'altro: il riquadro dice quando è cominciata);
  - le **correzioni a mano** (giri delle manche chiuse ✎, «Scarta», «Aggiungi»): sono il rimedio
    ai frame persi; la versione più stretta, se l'utente le vuole fuori, è solo «Scarta»;
  - la **voce**: una frase della serie per manche chiusa, e alla fine; niente corsie a voce;
    niente frase per una manche chiusa «incompleta» (succede alla partenza della dopo: lo dicono
    registro e riga in alto);
  - la striscia della riga fra le manche ha il colore della corsia DOPO; a serie finita quello
    della corsia di partenza;
  - «~» solo per fine non vista, manche aperta da un giro più basso o aggiunta a mano;
  - una gara chiusa (A4) di cui la serie non ha visto la partenza **non** diventa una manche da
    sola: lo si dice coi giri visti, e la si aggiunge a mano (una manche fantasma costerebbe la
    rotazione; deciso nella revisione);
  - durante la manche la nota del DS nella cella guida («su 25») lascia il posto al numero della
    manche (deciso nella revisione: le due insieme non ci stavano);
  - con la casella spenta, un altro sistema o meno corsie la serie è sorda;
  - a fine serie il totale ha sempre i due decimali («36,00» anche senza settore: la colonna resta
    allineata); l'intestazione della proiezione è «A fine serie», non «A fine gara»; l'avviso
    «programma a giri» una volta per visita (nel riquadro resta finché il programma è a giri).

## Trappole già pagate

- ⭐ **La pagina cresce, e il posto dove deve stare no.** Il cronometro a due viste ha
  aggiunto 65 KB di sorgenti (più di metà commenti), e i test erano tutti verdi: ma il ponte
  ESP32 quelle pagine le tiene in una partizione di 896 KB, dove la 0.10.3 occupava già 219
  blocchi su 224. Non entravano più, e la build del filesystem sarebbe fallita nella CI
  (job «firmware») dopo la pubblicazione. In locale non si vedeva: `pio` non c'è, e chi
  aveva fatto il lavoro l'aveva scritto («non eseguito: build ESP32»). L'ha fatto vedere
  lo script della copia, che avvisava da 800 KB, e l'ha confermato un'immagine costruita
  sul PC con la stessa libreria del filesystem. Un controllo che non si può eseguire va
  sostituito con uno che si può (qui: quanti blocchi servono, contati dallo script, che ora
  si ferma con un errore), non saltato; e un avviso («vicino al limite») che nessuno legge
  perché il passo è verde deve diventare un errore un passo prima del limite vero. Rimedio:
  la copia alleggerita (regole d'oro, «Il firmware NON contiene una copia del sito»).
- ⭐ **Due viste che si danno il cambio nello stesso posto.** Il ritorno («← Tabellone») sta
  in alto a sinistra in una vista, e in alto a sinistra nell'altra c'è il ritorno al sito; ⚙
  sta in alto a destra, e lì nell'altra vista ci sono lingua e tema. Il cambio è immediato,
  quindi il secondo tocco di un doppio tocco cade su quello che è appena comparso sotto il
  dito: a gara in corso si usciva dal cronometro, senza nessuna domanda (visto con due
  tocchi a 0, 60, 250 e 450 ms); su ⚙ cambiava il tema. E due attivazioni senza pausa dello
  stesso ritorno chiedevano due volte lo stesso passo indietro alla cronologia, che arriva
  dopo: il secondo portava fuori dal sito. Le tavole non lo mostrano e i test coi click
  ordinati nemmeno: un comando che fa sparire se stesso va provato **premuto due volte**, col
  puntatore e senza pausa, e guardando che cosa c'è sotto dopo. Rimedio in «Le due viste»
  («Un gesto, un cambio di vista»).
- ⭐ **Una misura che non dà due volte lo stesso numero, e una vista che torna a video.** La
  misura della classifica si controlla sulla pagina vera, quindi dipende da com'è la
  classifica in quel momento: presa al collegamento e rifatta a gara avviata dà un pixel o
  due in più (anche sulla versione di prima, allargando la finestra di un pixel). Finché si
  rimisurava solo quando cambiava qualcosa non si vedeva. Con due viste il tabellone torna a
  video da nascosto, e lì tutto chiede una misura: i numeri crescevano sotto gli occhi al
  primo ritorno, in cinque casi su sei provati a gara in corso. Il test «tornati, le misure
  di prima» c'era, ma a gara ferma, dove le due misure coincidono. Una cosa che «non deve
  cambiare» va provata nello stato in cui la pagina vive di più (in gara), non in quello in
  cui si apre. Rimedio: non rimisurare se non è cambiato niente (`firmaUscita`).
- **Una riga appiccicata in alto, e il fuoco che risale.** `position:sticky` copre quello che
  le scorre sotto, e il browser considera «a video» anche quello che sta dietro: risalendo
  coi campi (Maiusc+Tab) il fuoco finiva su un campo nascosto dalla riga della gara.
  Scendendo no, e col dito nemmeno: si vede solo da tastiera, al contrario. Il documento deve
  sapere quanto spazio è occupato in alto (`scroll-padding-top` su `<html>`).
- **Un controllo che guarda se due gemelli sono uguali non guarda se fanno qualcosa.** «🔊
  delle impostazioni e della riga in alto vanno insieme» passava anche con un 🔊 che non
  accendeva niente (le due caselle restavano uguali). Le mutazioni della revisione ne hanno
  lasciate vive otto così: un gemello si prova dall'effetto (la preferenza salvata, il
  riassunto, lo stato copiato), e un caso che «non c'è» (i comandi con la centralina, l'invito
  sopra una serie salvata) va provato mettendo la pagina in quel caso.
- ⭐ **Una pagina a tutto schermo che non scorre, e un comando che resta fuori.** Nella bozza
  delle due viste il corpo col tabellone era alto quanto la finestra e chiuso
  (`height:100svh; overflow:hidden`), e la classifica prendeva «quello che resta». Ma quello
  che resta può essere meno di niente: su un telefono in orizzontale (568×320), fra le
  manche, con la riga sotto la classifica e la fascia «Aggiorna», striscia, avvisi e comandi
  da soli erano più alti della finestra, la classifica scendeva a zero e «Stop» finiva sotto
  il bordo, senza modo di arrivarci (visto con le misure, non sulle tavole: a 1180×820 e a
  390×844 tornava tutto). Rimedio: il pezzo che scorre ha un minimo, la vista non si
  restringe sotto il suo contenuto, il corpo non è chiuso (lì il documento scorre) e la barra
  dei comandi è appiccicata in basso. «Sempre raggiungibile» si prova sullo schermo più basso
  con tutto acceso insieme, e guardando che sotto il dito ci sia proprio il pulsante
  (`elementFromPoint`), non solo che stia nella finestra.
- ⭐ **Un controllo su un elemento nascosto passa a vuoto.** Con due viste nella stessa
  pagina una delle due è sempre `display:none`: lì le misure sono zero, `offsetParent` è
  nullo e `innerText` è il testo grezzo (senza le maiuscole e gli a capo del foglio di
  stile). Un test scritto per la pagina unica non fallisce per forza: «il foglio della serie
  scorre da solo» confrontava due larghezze, e con zero contro zero passava; «la pagina non
  scorre di lato» e «niente rimasto nella lingua di prima» guardavano solo la vista aperta
  in quel momento, cioè metà pagina. Nei test del cronometro un'azione o uno sguardo a un
  elemento apre prima la sua vista (`tools/cronometro-viste.js`), e i controlli su «quello
  che si vede» girano in ogni vista (`V.inOgniVista`, `V.largo`, `V.tuttoIlTesto`). Un test
  che passa dopo un cambio di struttura va riletto: bisogna sapere che cosa sta misurando.
- ⭐ **Un modulo che conta un giro, e un motore che in quel momento non ascolta.** Il modulo
  del dongle ha una tolleranza dopo la Pausa (il giro chiuso poco prima conta), e il registro
  scriveva «giro N». Ma il motore in pausa non conta: quel giro lo buttava, e tornava solo
  col giro dopo (nel GP, senza evento né tempo; nella gara a manche, con lo scadere di mezzo,
  mai). Due pezzi giusti ognuno per conto suo, e un giro perso nel passaggio fra i due: la
  tolleranza del modulo valeva solo per chron02. Una regola che attraversa due moduli si
  prova dove finisce (i giri del motore), non dove nasce. Rimedio: il sistema tiene da parte
  i giri arrivati a motore in pausa e li dà a «Riprendi» (`_attesa` in `sistemi/oxigen.js`).
- **Una pista finta fedele, e scenari educati.** La pista a tempo (`tools/oxigen-finto.js`)
  era giusta: un secondo modello, scritto da capo in revisione, dava gli stessi numeri. Ma
  gli scenari dei test non avevano mai due giri di fila con lo stesso tempo al conteggio
  (il caso in cui il giro trattenuto dalla 4.15 non si vede), mai una pausa a pochi secondi
  dallo scadere, mai un doppio tocco su Pausa, mai un passaggio in frenata dopo una Pausa a
  metà manche. Quattro modi di perdere un giro, e nessuno visto dalle spazzate (903
  passaggi per variante) sul caso che si aveva in mente. Dopo quel caso vanno provati i suoi
  vicini: gli stessi tempi **uguali**, la stessa cosa **un attimo prima** e **un attimo
  dopo**, due volte di fila.
- **Una correzione che fa fallire un test di prima cambia una regola.** Contare il passaggio
  in frenata dopo una Pausa in tutte le modalità faceva fallire `test-cronometro-oxigen.js`
  («il giro fatto in pausa e consegnato alla ripresa: scartato»: un giro arrivato 1,1 s dopo
  la Pausa, nel GP). Quel test fissa una regola del GP: non si tocca per far passare la
  correzione. La correzione si è fermata dove la regola non c'era (la gara a manche, detta
  al sistema dall'interfaccia), e il GP è diventato una domanda per l'utente.
- ⭐ **Uno script iniettato gira PRIMA dell'orologio finto.** Nei test del browser lo script
  di `addInitScript` (le porte finte, la sintesi finta) parte prima che `page.clock.install()`
  metta i suoi timer: un `setInterval` o un `Date.now()` chiamati lì, subito, sono quelli
  **veri**. La pista finta a tempo di `test-cronometro-manche.js` nasceva lì, col suo
  intervallo da 5 ms: andava avanti col tempo vero, mentre la pagina andava col tempo finto
  di `runFor`. Con Playwright 1.63 tornava lo stesso per caso (ogni timer finto costava a
  `runFor` qualche millisecondo vero, e il tempo vero gli stava dietro). Con la 1.66, che la
  CI installa da sé (`npm i -D playwright`: l'ultima), `runFor` è dieci volte più svelto: i
  dati della pista arrivavano alla pagina a blocchi, con secondi di ritardo, e le regole a
  tempo (tolleranze, ripresa) li giudicavano con l'ora sbagliata. In locale tutto verde,
  nella CI 23 controlli rossi. Rimedio: quello che usa il tempo nasce **dopo**, dentro un
  gesto della pagina (qui all'apertura della porta), quando timer e orologio sono quelli
  finti. Per rifare in locale quello che vede la CI: la stessa versione di Playwright in una
  cartella a parte (`npm i -D playwright`, `npx playwright install chromium`, poi
  `NODE_PATH` e `PLAYWRIGHT_BROWSERS_PATH` verso quella cartella).
- **`page.clock.install()` non ferma il tempo.** Fra un comando e l'altro del test l'orologio
  della pagina scorre col tempo vero: pochi millisecondi, diversi a ogni giro. Un controllo
  su un confine esatto (un giro da 3000 ms atteso come «0:03.xx» esce anche «0:02.99»; due
  giri da 4000 ms hanno lo stesso conteggio una volta sì e una no) fallisce ogni tanto. Nei
  test col tempo finto i numeri si scelgono lontani dai confini (3200 ms, giri di durata
  diversa, una Pausa 0,7 s prima di un passaggio e non 0,5), e il caso del confine si prova
  da riga di comando, dove l'orologio è finto davvero.
- ⭐ **Un finto dispositivo che tiene i byte ma non i tempi.** I finti dongle dei test erano
  copioni a mano: dopo il verde il test spingeva «0 giri», e poi «1 giro» quando gli pareva.
  Rispetto a quello vero erano più educati in cinque modi: riportavano ogni passaggio, e
  subito (quello vero mezzo secondo dopo, più fino a 0,3 s); non toglievano mai un giro
  (il controller toglie il primo giro sotto il secondo dopo uno Stop); azzeravano al verde
  per costruzione (mai un dato di prima arrivato dopo il GARA); tacevano da fermi (quello vero
  manda i suoi dati tre volte al secondo, anche in Stop); consegnavano «un giro 0,5 s dopo
  l'alt» (quello vero in Stop lo azzera). Risultato: la gara a manche con oXigen passava
  tutti i test, e in pista un'auto ferma a un soffio dalla linea poteva perdere un giro
  intero al verde della manche dopo, e un'altra allo scadere. Un test diceva perfino il
  difetto come atteso («il primo dato dopo il verde con già un giro: diventa il punto di
  partenza»). Rimedio: `tools/oxigen-finto.js`, una pista finta **a tempo** (auto,
  controller, dongle nelle varianti 4.14 e 4.15, con e senza modulo PA) che risponde ai
  frame che la pagina manda davvero, e le spazzate (il passaggio da 0 a 3 s dopo il verde, a
  passi di 10 ms). Contro quella pista la strada con lo STOP perde 178 passaggi su 903
  (quelli entro circa mezzo secondo dal verde); la PAUSA nessuno. ⚠️ Anche questa pista è un modello: i suoi tempi sono letti, non misurati,
  e quanto dopo il frame i controller sentano lo stato non si sa (le spazzate lo provano da
  10 ms fino al caso peggiore, 300 ms). Una regola che dipende dai tempi si prova con un
  finto che ha i tempi, e poi in pista.
- **Il dato di prima che arriva dopo il GARA.** Dopo un «Avvia» che segue uno Stop il primo
  dato fa da punto di partenza, qualunque numero porti. Se era già in viaggio porta il numero
  di PRIMA (7), e al dato dopo cala a 0: niente di male, ma il registro diceva «il primo
  dato dopo il via ha già 7 giri… quel giro non conta», che non era vero. E se le
  interrogazioni di prima si perdono, il primo dato può portare già il giro fatto dopo il
  verde: lì il punto di partenza sbagliato costava un giro. Ora il registro dice cosa è
  (il numero di prima), e un solo caso conta subito, quello certo: il primo dato arrivato
  più di 0,9 s dopo l'Avvia con 1 giro e un tempo che sta fra il minimo del controller e il
  tempo passato dal verde (`dopoZero`). Un «1 giro» arrivato subito, o con un tempo più
  lungo del tempo passato, o un «2 giri», restano un punto di partenza: meglio un giro perso
  in un caso raro che un giro inventato.
- **Un giro contato che a video sembra non contato.** Vedi «Il primo passaggio senza tempo
  si deve VEDERE» in «La gara a manche»: il motore aveva contato il giro, ma la cella che
  lampeggiava (l'ultimo giro) mostrava lo stesso tempo di prima. Un numero che cambia si
  accende lui; una cella che non ha un dato nuovo non resta col dato vecchio come se lo
  fosse. E quando un utente dice «non mi sembra», prima di cercare dove si perde il dato si
  rigioca la sua sequenza e si guarda lo schermo.

- **La porta presa prima di avere chi ci scrive.** In `o2-bootloader` `openPort` assegnava
  `port` e subito dopo chiedeva `p.writable.getWriter()`. Se il dongle sparisce fra `open()`
  riuscita e quel punto (mentre si aspetta il DTR, durante la riapertura prima di STOPBOOT),
  l'evento `disconnect` è già passato quando `port` non era ancora quella, `writable` è
  nullo e la riga lancia a metà: «connesso» con una porta morta, nessuna lettura in corso
  che se ne accorga, e «Connetti» spento. Una finestra di pochi millisecondi, vista col
  dongle simulato (`staccaAlDtr`), non su Chrome vero. Rimedio: la porta diventa «nostra»
  solo con chi scrive in mano, altrimenti l'apertura fallisce come ogni apertura fallita. E
  lo stub dei test ora dà `writable` nullo su una porta persa, come il browser: prima dava
  sempre uno scrittore, e il difetto non poteva vederlo.
- **I file in ritardo di un'installazione fallita.** In `sw.js` l'installazione chiede i
  file tutti insieme (`Promise.all`): al primo che non arriva è fallita, ma gli altri
  continuano ad arrivare, a finire in cache e a mandare il loro «fatti: N» alle pagine,
  anche dopo. Premuto «Riprova» in quel momento, la fascia «Aggiorna» li contava per lo
  scaricamento nuovo («21 file» quando il nuovo era a zero: visto in Chromium, col sito
  finto dei test che non dà un file solo). Ora il conto accetta solo i messaggi del service
  worker che sta seguendo, e scarta quelli di uno `redundant`. Due cose imparate
  scrivendone i test: in Chromium `updatefound` arriva **dopo** che `update()` ha risposto
  (con `reg.installing` già al suo posto), quindi chi simula un browser più lento deve
  fermare anche l'evento vero; e `AGGIORNA_SOLO` sceglie i casi dal titolo, non da un
  numero.
- ⭐ **La porta caduta trattata sempre come un riavvio.** Nel configuratore del dongle la
  porta cade spesso perché la pagina lo chiede (STOPBOOT prima di ogni boot, un BOOT senza
  risposta), e `onPortLost` aveva una lettura sola: «il dongle si è riavviato, lo aspetto e
  lo riapro». Staccando il dongle a mano la pagina lo aspettava dieci secondi con «Connetti»
  spento («riapro la porta…»), e l'unico pulsante acceso era «Disconnetti» (l'utente,
  01/01/2027: «la pagina non lo capisce e devo premere prima Disconnetti»); un altro dongle
  già concesso al sito veniva aperto da solo al posto del primo; e se arrivava solo l'evento
  del browser, o lo stacco cadeva mentre la pagina teneva la porta chiusa per riaprirla,
  restava «connesso» senza porta. Eppure la pagina sapeva già distinguere: chi chiede un
  riavvio registra un'attesa (`dropWaiters`) prima di scrivere. Ora (`o2-bootloader`):
  - caduta **con** un'attesa = il riavvio chiesto: si aspetta e si riapre come prima, con
    «Disconnetti» acceso per annullare l'attesa; se scade, la pagina torna scollegata e lo
    dice a video (`#connMsg`), non solo nel registro;
  - caduta **senza** attese = stacco: subito scollegata, targhetta «dongle staccato», la riga
    accanto ai pulsanti, nessuna riapertura da sola, e «Connetti dongle» premibile;
  - la caduta arriva da due strade, la read rifiutata e l'evento `disconnect`
    (`Seriale.on`): si ascoltano tutte e due e conta la prima (`if(p!==port)return`);
  - un'attesa non resta mai appesa: `expectDrop` sta in un `try/finally` (una scrittura
    fallita la lasciava lì, e lo stacco dopo sarebbe passato per un riavvio);
  - a fine operazione «connesso» senza porta e senza attese non è uno stato: è uno stacco.
  Nei 3 s dopo «Aggiornamento firmware» una caduta resta «passato in modalità aggiornamento»
  anche se il dongle l'hai staccato tu: da lì le due cose non si distinguono. Dopo quei 3 s
  l'esito dice «non è passato», e se poi la porta cade sparisce da accanto al pulsante (resta
  nel registro): le due frasi insieme si smentirebbero. `chron02` e il
  cronometro non avevano il difetto (il modulo del dongle chiude la sessione a ogni caduta);
  lì c'era solo una seconda riga nel registro e una seconda `close()` quando la read
  rifiutata arrivava prima dell'evento (`_persa` in `oxigen/dongle.js`), e `chron02` ora
  dice «dongle staccato» anche nella targhetta. Il simulatore dei test faceva cadere la
  porta solo dentro un riavvio o un DONGLEDFU, cioè sempre dopo un comando della pagina: lo
  stacco a mano non lo provava nessuno. Un finto dispositivo deve saper fare anche quello
  che fa l'utente, non solo quello che fa la pagina (`sim.stacca`, `sim.attacca`).
- ⭐ **«Se fra N secondi non è successo niente, ricarico lo stesso».** Il pulsante «Aggiorna»
  delle due PWA chiedeva la versione nuova al service worker, aspettava che prendesse la pagina
  e, per non restare appeso, dopo 5 secondi ricaricava comunque. Tre difetti, tutti visti con
  un sito finto che cambia versione a comando (`tools/test-aggiorna.js`):
  - per quei 5 secondi a video non cambiava niente: sembrava un pulsante rotto (l'utente,
    01/01/2027: «non dà feedback… l'utente pensa che sia bloccato»);
  - se lo scaricamento durava più di 5 secondi (rete lenta), o falliva, la ricarica ridava la
    pagina VECCHIA dalla cache, con la fascia di nuovo accesa: si preme, e non cambia niente.
    La versione nuova finiva di arrivare dopo, a pagina già ricaricata, e a video restava la
    vecchia (nel test, per tutti i 30 s in cui si è aspettato);
  - se la versione nuova era GIÀ arrivata (il browser la cerca da sé quando riapre una pagina
    controllata da un service worker, e nel test Chromium lo fa: con una rete normale è il
    caso di tutti i giorni) l'evento atteso era già passato, e si aspettavano 5 secondi per
    niente.
  Un ripiego a tempo che fa la stessa cosa del caso buono nasconde il caso cattivo invece di
  gestirlo. Ora non si ricarica mai sapendo che la ricarica ridarebbe la pagina di adesso (lo
  si chiede: `servita` in `web/aggiorna.js`; quando si ricarica di preciso sta in «Cornice
  della pagina», fascia «Aggiorna»), e ogni altro esito ha la sua riga e il suo «Riprova».
- ⭐ **Cache nuova, pagina vecchia: `cache.addAll` passa dalla cache del browser.** Il sito
  risponde con `Cache-Control: max-age=600`, e `./` e `./index.html` nell'elenco del service
  worker non hanno la query `?v=`. Con `cache.addAll`, se il browser aveva chiesto la pagina
  alla rete meno di dieci minuti prima (la prima visita, o l'installazione della versione
  precedente: due pubblicazioni ravvicinate), nella cache della versione NUOVA finiva la pagina
  VECCHIA, e ci restava, perché quella cache non si rinnova fino alla versione dopo: service
  worker nuovo, pagina vecchia. Visto col sito finto dei test, che risponde con lo stesso
  `max-age`: tolto `cache: 'reload'`, dopo l'aggiornamento la pagina a video è ancora la
  vecchia con la fascia accesa (21 controlli falliti). Sul sito vero non l'abbiamo visto
  succedere: lì serve la finestra dei dieci minuti, ed è un'ipotesi che sia capitato. Rimedio:
  in `sw.js` ogni file dell'installazione si chiede con `cache: 'reload'`. Un service worker
  che si installa deve prendere i file dalla rete, non da un'altra cache.
  La cache del browser non è l'unica strada per arrivarci: basta un sito che per un po' dia
  il service worker nuovo e la pagina ancora vecchia (una pubblicazione a metà, una copia
  intermedia non ancora rinnovata; anche questo sul sito vero non l'abbiamo visto, è
  un'ipotesi). Col sito finto che fa così, la versione nuova prendeva il comando con la
  pagina vecchia dentro e, attivandosi, buttava la cache di prima (la pagina vecchia chiede
  i suoi file con la `?v=` di prima, che nella cache nuova non ci sono); e «Aggiorna» restava
  fermo su «il sito non la dà ancora» anche col sito tornato a posto, perché il service
  worker nuovo c'era già e non c'era più niente da scaricare. Per questo l'installazione
  guarda la pagina prima di metterla in cache: se non chiama lo stesso `app.js?v=…`
  dell'elenco dei file, fallisce, resta al comando la versione di prima con la sua cache
  intera, e il tentativo dopo riparte da capo.
- **Provare una ricarica con Playwright.** Cinque cose imparate scrivendo
  `tools/test-aggiorna.js`:
  - mentre una navigazione aspetta la risposta, `page.evaluate` sulla pagina di prima resta
    appeso fino alla pagina nuova (e `page.click` aspetta la navigazione che ha fatto partire):
    quello che c'è a video NEL FRATTEMPO (il riscontro al tocco) lo annota la pagina stessa,
    con un `MutationObserver` che scrive in `sessionStorage`, e si legge dopo. Il clic si dà
    con `page.mouse.click`. (Che la pagina di prima in quel tempo sia viva lo dice il suo
    timer, che scatta e lascia traccia.)
  - il «senza rete» del contesto (`setOffline`) non ferma la ricerca della versione nuova da
    parte del service worker: la rete si toglie dal server (chiude la connessione);
  - `page.route` non vede quello che serve un service worker: per cambiare versione serve un
    server che la cambia davvero;
  - mentre si installa, il service worker di Chromium scarica tre file alla volta, non sei
    (osservato: 21 file da 2,5 s l'uno in ~17 s): i tempi dei casi «lenti» devono reggere in
    tutti e due i modi;
  - un service worker nuovo arriva al comando della pagina PRIMA di aver finito di
    attivarsi, e la cache di prima la butta un attimo dopo (osservato: più di un secondo):
    «la cache di prima c'è ancora» si guarda a service worker a regime, o passa anche quando
    non dovrebbe. E «senza rete la pagina si apre ancora» non distingue niente finché i file
    di prima li ha il browser (la sua cache, o quella in memoria della scheda).

- ⭐ **Un testo con `data-i18n` che il codice cambia con lo stato.** Al cambio di lingua il
  motore delle traduzioni riscrive ogni elemento con `data-i18n` col testo della sua chiave: se
  il codice aveva cambiato solo il testo, torna quello del markup. Nel cronometro collegato
  «Disconnetti» tornava «Connetti», e premerlo scollegava; nel contagiri DS200 «arrivano i
  frame» tornava «nessun frame ricevuto». Regola (0.10.1): un testo del dizionario che cambia con
  lo stato si scrive **con la sua chiave** (`scriviChiave` in `app.js`: `data-i18n` e testo
  insieme), e uno coi segnaposto non ha `data-i18n` e lo riscrive il gestore della lingua. Lo
  stesso per i testi senza chiave scritti una volta (la riga di avviso, il programma, la tabella
  dei registri, l'esito della console): si tiene come riscriverli (la chiave coi segnaposto, o
  una funzione), non il testo. `tools/test-cambio-lingua.js` fa due controlli, dopo ogni passo
  che prova: ogni `data-i18n` dice la sua chiave, e dopo il cambio nessun testo visibile resta
  nella lingua di prima. ⚠️ Vedono solo gli stati in cui il test porta la pagina: nella prima
  versione le pagine di `i18n.js` si provavano appena aperte, scollegate, e l'esito dei comandi
  di `chron02`, l'avviso sulla porta di `o2-bootloader` e la lista «Eventi» del contagiri DS200
  (che il test non riempiva) restavano nella lingua di prima senza che nessuno lo vedesse. Un
  testo che si scrive solo in uno stato si prova portando la pagina in quello stato: ora il
  test ci arriva (`chron02` agganciato con «Invia», «togli» e un errore; `o2-bootloader` con
  un altro VID/PID, una porta senza identificativo e in boot sul dongle, col dongle simulato di
  `test-o2bootloader.js`; il contagiri coi frame delle fasi e un giro veloce). Il registro
  (`#log`, `pre`) resta fuori apposta: è storia. Le frasi corte contano solo se sono tutto il
  testo: «nombre» è spagnolo e francese, «System» inglese e tedesco.
- ⭐ **Una preferenza salvata presa così com'è.** `cronometro.cfg` si leggeva con un
  `Object.assign` sui predefiniti: un campo scritto a mano o rovinato (un oggetto col suo
  `toString` che non è una funzione, un elenco di posti che non è un elenco, `"opts":5`) lanciava
  in cima ad `app.js` o disegnando un campo, e la pagina non partiva con nessun sistema.
  Rimedio (0.10.1): `normaCfg` e `normaNomi` leggono campo per campo e passano solo la forma che
  la pagina stessa ci scrive, le opzioni dei sistemi le confronta `valoreBuono` con la loro
  definizione, e il registro dice quali campi sono stati buttati. Un dato che arriva dal
  disco (o da un file importato) si legge come un dato che arriva dalla rete. ⚠️ E la
  normalizzazione non è più stretta di chi usa il dato: la prima versione voleva per un menu
  una delle sue voci, e la velocità 12× della simulazione che il test del tabellone salva a
  mano (il menu arriva a 10× e 30×, il sistema prende qualunque numero) tornava 5×: gara più
  lenta, nessun record personale nel tempo del test, e il test che scade. Si scarta solo
  quello che può lanciare o che il codice non sa usare, non quello che il menu non offre.
- **Una spia con un controllo ritardato usa lo stato di prima.** Per trovare i testi rimasti
  nella lingua di prima, una spia rifaceva il controllo 400 ms dopo il cambio di lingua, con le
  lingue di quel cambio; coi test che ne fanno cinque di fila (e con `page.clock`) quel controllo
  arrivava a lingua già cambiata di nuovo, e segnalava come «vecchie» pagine intere giuste. Un
  controllo che parte dopo deve rileggere lo stato quando parte, non portarselo dietro.
- ⭐ **Una guardia sulle chiamate non è una guardia sui risultati.** La serie della centralina
  passava ogni chiamata da `sicura`, ma la risposta (la vista, la cella guida, le righe sotto la
  classifica, il foglio) la usava fuori: un modulo che non lancia ma risponde storto (una riga
  senza un campo) lasciava il tabellone vuoto per tutto l'intervallo, coi TypeError nei timer, e
  dentro il gestore di un frame (lo stato del motore che ridisegna la striscia) risaliva fino al
  ciclo di lettura e chiudeva la porta della centralina. Il primo test lo provava solo con un
  modulo che lancia, e solo con risposte che arrivavano prima dentro l'ascoltatore della serie
  (guardato): una prova di guardia deve accendere il guasto a metà e far arrivare la risposta
  storta per ogni strada, una alla volta. E il codice che gira in cima alla pagina (la nascita del
  modulo) va in un `try` anche lui: `Number()` su un oggetto salvato con `"toString":1` lancia.
- **Il canvas non sa delle cifre tabulari.** `measureText` misura «11» con le cifre proporzionali,
  e il valore della striscia ha `font-variant-numeric:tabular-nums`: «11 vueltas» usciva più
  stretto di 10 px, e il valore che doveva cedere usciva dalla cella lo stesso. Dove conta, le
  cifre si misurano come «0». E un'etichetta corta accanto a un valore lungo non viene mai
  tagliata: la griglia le dà tutto il suo posto e taglia il vicino, quindi «l'etichetta cede per
  prima» va controllato anche sul valore (`etichetteIntere`, con `valcede`).

- **`page.route` non vede quello che serve il service worker.** Nel test «spenta = identica» la
  pagina col modulo della serie bloccato (`page.route(…).abort()`) aveva il modulo lo stesso: il
  service worker del cronometro, registrato da una pagina di prima nello stesso contesto, lo
  serviva dalla sua cache, e la richiesta non passava dalla rotta. Il confronto passava, ma fra
  due pagine uguali. Rimedio: quella coppia di pagine in un contesto con
  `serviceWorkers: 'block'`, e un controllo che dice se `window.SERIEDS` c'è davvero. Un test che
  confronta due casi deve prima provare che i due casi sono diversi.

- ⭐ **Una scelta fatta prima che la lingua sia decisa.** La voce del cronometro (e del
  contagiri DS200) si sceglieva appena caricato il file, quando `I18N.current` valeva ancora
  «en»: la lingua salvata la legge `I18N.init()`, dentro `avvio()`, dopo. Se il browser
  aveva già le voci (Safari quasi sempre; Chrome tornando sulla pagina nella stessa scheda,
  con le voci già caricate) usciva una voce inglese, e l'evento «voci cambiate», che l'avrebbe
  corretta, non arrivava più: la frase italiana (`lang` giusto) la diceva la voce inglese,
  che vince su `lang`. Alla prima visita le voci arrivano dopo, l'evento scatta a lingua già
  decisa, e andava bene: per questo «a volte, tornando sulla pagina» (l'utente, 30/12/2026).
  Rimedio (0.9.1): la voce si sceglie **a ogni frase**, per la lingua di adesso e dalla lista
  di adesso (che i browser rifanno, con oggetti nuovi, anche senza dirlo). Lezione: niente
  che dipenda dalla lingua si calcola al caricamento; o lo si fa in `avvio()` e al cambio
  di lingua, o al momento dell'uso. Il test lo prende solo con una sintesi finta che ha le
  voci **subito** e non manda l'evento: quella dei test di prima rispondeva `[]`, e una
  lista vuota nasconde proprio questo.
- ⭐ **Un'opzione letta solo quando il sistema nasce.** I sistemi leggevano le opzioni nel
  costruttore (`SISTEMI.create` in `connetti()`), e il gestore delle opzioni le salvava e
  basta: cambiate a sistema collegato, non valevano fino al collegamento dopo, senza che lo
  dicesse niente. L'utente l'ha visto col semaforo («attivo non subito, ma alla seconda
  gara»: il sistema rinasceva fra una gara e l'altra con un Disconnetti, un dongle ripreso o
  la pagina ricaricata). Il test di oXigen se n'era accorto e ci girava attorno: «Le opzioni
  valgono dal collegamento: si scollega e si ricollega». Rimedio (0.9.1): ogni opzione dice
  nella definizione da quando vale (`vale`: subito, `gara`, `collegamento`), la pagina manda
  le opzioni cambiate al sistema collegato (`aggiorna`, nel contratto di `registry.js`), e
  accanto a quelle che non valgono subito c'è scritto da quando. Un test che deve
  ricollegarsi per far valere qualcosa sta descrivendo un difetto: va chiesto perché.
- ⭐ **Togliere dall'elenco non toglie dalla pista.** Nella prima 0.9.1 la simulazione
  prendeva i guidatori tolti «dalla gara dopo», ma intanto continuava a mandarne i giri, e il
  motore, che crea da sé un posto di cui la pista parla, lo ricreava al giro dopo: l'elenco
  lo mostrava di nuovo, le preferenze salvate no, e alla gara dopo (che non lo simulava più)
  restava una riga ferma a zero giri. Il test toglieva il guidatore solo a gara ferma, e
  non poteva vederlo. Rimedio: chi si toglie esce subito, perché la pista finta smette di
  mandarne i dati (`_togli` in `sim.js`). Con una pista vera (oXigen, DS200) un posto tolto
  che continua a correre ricompare, ed è giusto: lì l'auto c'è davvero.
- ⭐ **Un registratore che non arriva dove cambia il codice.** Il piano della simulazione
  che si allunga (0.9.0) cambia il GP e la pratica dopo una ventina di minuti, e i 414
  scenari di `test-motore-gp.js` restavano identici: nessuno arriva in fondo al piano (a 3×
  ne dura ~830 s). Un «identico» vale solo per la parte di comportamento che gli scenari
  attraversano: un cambio fuori da lì va provato con un test suo (qui, un GP più lungo del
  piano in `race.test.js`), e detto all'utente.
- ⭐ **Due misure su due orologi diversi.** La simulazione manda i tempi sul giro del suo
  piano, ma i passaggi arrivano sull'orologio vero: a 5× (la velocità di serie) un giro «di
  7 s» passa in 1,4 s. La gara a manche faceva il ritmo coi tempi del sistema e la frazione
  coi passaggi, e frazione, stima e proiezione uscivano divise per cinque, solo in
  simulazione e solo sopra 1×. Ora il ritmo si fa sugli intervalli fra i passaggi
  (`intervalli` in `manche.js`): una grandezza che ne divide un'altra si misura con lo stesso
  orologio. I test a 1× non potevano vederlo.
- **Una riga nuova accanto alla classifica va contata nelle misure.** `misura()` toglie
  dall'altezza della finestra quello che sta sotto la tabella (avvisi, barra dei comandi), da
  un elenco scritto a mano, e il `ResizeObserver` guarda gli stessi pezzi: la riga della gara
  a manche (`#mancheNote`) all'inizio non c'era, e con lei a video la classifica si misurava
  come se lo spazio ci fosse ancora («Stop» restava raggiungibile solo perché la barra è
  appiccicata). Un elemento nuovo fra la tabella e i comandi va in tutti e due gli elenchi.
- **Uno spazio fisso cambia il testo che leggono i test.** «Manche 2 di\u00a03» (lo spazio
  fisso fa andare a capo dopo il numero della manche, non fra «di» e il totale) arriva a
  `innerText` come U+00A0, e una regex con lo spazio normale non lo trova più: il test della
  gara a manche lo normalizza nel suo `txt`.
- ⭐ **Un limite di frequenza rimanda a un timer, e a pagina nascosta il timer rallenta.** La
  pompa dei frame del dongle ne manda al più uno ogni 50 ms: uno stato cambiato a meno di 40
  ms dall'ultimo frame aspettava il suo `setInterval`. A pagina visibile sono pochi
  millisecondi; a pagina nascosta il browser porta i timer a un secondo e oltre, e su iPhone
  può fermarli: la pausa automatica della gara a manche, una volta su venticinque, restava
  indietro con le auto in gara, mentre la pagina diceva «In pausa». Un'azione che deve
  partire dentro un gestore non può passare da un timer: `subito()`. Il test lo prende solo
  se nasconde la pagina subito dopo un frame (10 ms) e senza far passare tempo.
- **Una pista finta che butta dati che la pista vera manderebbe.** All'alt la simulazione
  segnava come «mandati» i giri che le auto finte avevano fatto mentre la pagina era ferma,
  anche quelli di prima dello scadere, senza mandarli: due giri in meno a un'auto, senza
  «~», proprio sul banco su cui si provano le manche. Il dongle quei dati li consegna (sono
  nel buffer), e la tolleranza del motore esiste per prenderli. Un finto dispositivo deve
  consegnare quello che consegna quello vero, e lasciar decidere le regole.
- ⭐ **Dopo una lettura di 1 byte, la scrittura dopo riceve AB.** In boot su auto o
  controller l'eco di un comando ha la lunghezza dell'ultima risposta del dispositivo, e il
  dongle decide se il comando è una scrittura dal **secondo** byte di quello che ha
  ricevuto: con un'eco di un byte solo guarda un byte rimasto da prima, che dice «lettura».
  L'intestazione di scrittura diventa una lettura, il dispositivo (che aspettava i dati)
  risponde `AB`, e la pagina non lo distingue dall'AB a tutto dell'eco che non coincide
  (questo invece lo manda il dispositivo, e il comando dopo ha la sua risposta: per questo il
  riscontro della pagina dice «con ogni probabilità»). Una **lettura** dopo una lettura di 1 byte
  invece va, ed è per questo che il programma ufficiale ci convive: legge ID e modo con 1
  byte, ma non scrive mai subito dopo una lettura di 1 byte (nelle sue catture le 47
  intestazioni di scrittura vengono 42 dopo una lettura di 5 byte, 4 dopo il `DO` dei dati di
  un'altra scrittura, 1 dopo una lettura di 2 byte). La 2.0.0 leggeva ID e modo
  con 1 byte e sull'auto il ciclo finiva col modo: ogni scrittura sull'auto dopo la lettura
  automatica, con ogni probabilità, riceveva `AB`. Il dongle finto dei test rispondeva `DO` a
  ogni intestazione e non poteva vederlo; ora fa come quello vero (eco lunga quanto l'ultima
  risposta, tipo di operazione dal secondo byte anche quando l'eco non ce l'ha). Rimedio: ID
  e modo si leggono con 2 byte (il valore è nel primo, ripetuto nel secondo), e se dalla
  console arriva una lettura di 1 byte, `doWrite()` rilegge prima la versione con 2 byte e lo
  scrive nel registro (`ecoCorta`, tenuta da `write()`). Lezione: copiare le lunghezze del
  programma ufficiale non basta, conta anche **in che ordine** le usa.

- ⭐ **Il dongle in boot inoltra qualunque cosa, a chiunque.** Dopo `BOOT` il dongle manda
  via radio ogni messaggio così com'è, e accetta in `BOOT` codici di dispositivi che il
  configuratore non conosce (auto A/B e B1, controller vecchi, l'interfaccia delle cartucce).
  Il 25/12/2026 una cartuccia oXigen per SCP-1/SCP-2 è rimasta in uno stato sbagliato dopo
  l'uso della pagina. Da allora `o2-bootloader` parla **solo** con `0c`, `09` e `0a`, e il
  controllo non sta solo nella console: `write()`, da cui passa ogni messaggio, ferma un
  `BOOT` verso altri codici (e ogni `BOOT` che non sia di 5 byte: il dongle lo riconosce dai
  primi 4 caratteri, qualunque sia la lunghezza) e, in boot su auto o controller, ogni primo
  byte diverso dal dispositivo in boot; prima del boot e sul dongle lo fanno `checkRaw` e
  `checkRead`. Un divieto messo solo in un pulsante si scavalca dalla strada accanto. Stessa
  lezione per le letture: con più di 5 byte il comando dopo riceve `AB` e la sessione resta
  bloccata finché non si riaccende il dispositivo, e la console lo permetteva per i registri
  senza nome (fino a 8).
- **Un registro che il dispositivo riscrive all'avvio vale quello che gli scrivi, fino
  all'avvio.** `0x70` sul controller è il MAC O2 di fabbrica, ricavato dal chip a ogni
  accensione; ma una scrittura lo cambia subito, e la lettura restituisce il valore scritto
  fino al riavvio. La console lo lasciava scrivere, e il De Clone, nella stessa sessione,
  rimetteva in `0x20` quel valore come «di fabbrica», con «✓ scritto e riletto uguale». Ora
  `0x70` è di sola lettura, e il modello dei test lo scrive come il firmware: un finto
  dispositivo che ignora una scrittura nasconde proprio questo. Lo stesso registro va letto
  con **3 byte**: con 2, un MAC di fabbrica `42:41` risponderebbe `41 42`, cioè «AB».
- **Ai dati di una scrittura conta anche la risposta strana.** Il dongle torna ad aspettare
  un comando solo dopo `DO` o `AB`: con qualunque altra risposta resta ad aspettare altri
  dati della stessa scrittura, e il messaggio dopo lo prende per quelli. Si spegne tutto
  come per un silenzio, e si rifà il boot.
- ⭐ **Un test che nessuno fa girare.** `test-cronometro-semaforo.js` era fra i controlli
  di questo file ma non nel workflow `ci.yml`, dove i test del browser sono elencati **a
  mano**: suoni, primo bip, annulli a video e movimento ridotto non giravano mai a ogni
  push. Un test nuovo entra nel workflow nello stesso commit che lo crea.
- ⭐ **Una risposta in ritardo risponde alla domanda dopo.** Le risposte Bluetooth dei
  configuratori non dicono a quale richiesta appartengono: una lettura che arrivava appena
  oltre il tempo limite (1,2 s) la prendeva la lettura successiva, e il suo valore finiva
  nel campo sbagliato — l'ID dell'auto diceva 0, e nel riconoscimento controller/modulo un
  controller lento passava per il modulo. Con la lettura automatica succede senza un clic.
  Rimedio (`canale` in `oxigen/ble.js`): dopo un silenzio la domanda dopo aspetta mezzo
  secondo, e quello che arriva lì si scarta; una risposta della lunghezza sbagliata non
  vale. Lo stub dei test ora sa rispondere in ritardo (`__ritardo`), vuoto, storto, e
  scollegarsi: uno stub puntuale non l'avrebbe mai visto.
- **Ricollegarsi mentre la pagina parla ancora col dispositivo di prima.** La lettura
  della connessione vecchia continuava sulla nuova (guardava solo «connesso sì/no»), e la
  coda occupata faceva saltare in silenzio la lettura nuova; in più i campi non si
  svuotavano, e un registro muto sul secondo dispositivo mostrava — e «Imposta» avrebbe
  riscritto — il valore del primo. Ora ogni sequenza ricorda la sua connessione, la nuova
  aspetta che la vecchia si fermi, e alla connessione campi e tabella ripartono vuoti. ⚠️ Il
  configuratore dello scambio non usa la coda di `oxigen/ble.js` e ne era rimasto fuori fino
  alla 1.1.0: dopo Disconnetti e Connetti la lettura (e «Scrivi nome e opzioni») continuava
  sullo scambio nuovo, coi valori del primo. Ora ha `gen`/`vivo()` e `svuota()` come gli
  altri due, e lo stub di `test-lane-config.js` sa scollegarsi. Quando si corregge una
  famiglia di pagine, si guardano tutte, anche quella che non usa il modulo comune.
- **Uno stub che anticipa il riavvio.** Il controller vero trasforma in «.» gli spazi in
  posizione pari del nome quando si riavvia; prima rilegge quello che ha salvato. Lo stub
  dei configuratori lo faceva a ogni lettura, e con la rilettura dopo la scrittura il nome
  sarebbe risultato «diverso» a ogni «Scrivi»: un errore finto, e la pagina avrebbe
  imparato a ignorare le differenze. Ora lo stub lo fa solo con `__riavvia()`. Un finto
  dispositivo deve sbagliare come quello vero, non di più.
- **Una cache nel sistema sopravvive ai comandi locali.** Col DS200 «Azzera» non arriva
  alla centralina: tutto quello che il sistema ricorda («questa fase l'ho già annunciata»)
  resta vero per lui e falso per il motore. Un evento che descrive uno stato si manda ogni
  volta, e i doppioni li scarta chi ne trae un effetto (il bip, la voce).

- ⭐ **`resume()` di Web Audio è asincrono, e il primo bip cade nello stesso tocco.** Il
  contesto si sblocca dentro il tocco su «Via!», ma la prima luce parte nello stesso
  istante, sincrona, e lì il contesto dice ancora «sospeso»: scartare i suoni a contesto
  non pronto voleva dire perdere proprio il primo bip, ogni volta che «Via!» era il primo
  tocco della pagina. Rimedio (`suoni.js`): finché una ripresa chiesta **dentro un tocco
  vero** è in corso, i toni si programmano lo stesso e partono appena il contesto si avvia.
  Fuori da un tocco no: si accumulerebbero e suonerebbero tutti insieme al tocco dopo.
- ⭐ **Dopo `page.goto` Playwright dà l'attivazione alla pagina.** Per qualche secondo
  `navigator.userActivation.isActive` è vero anche senza nessun tocco, quindi un
  AudioContext finto che si avvia «se c'è attivazione» faceva passare per finta il test del
  `.click()` da programma. Il tocco vero si riconosce dall'evento che si sta servendo:
  `window.event.isTrusted`. (E `addInitScript` serializza la funzione: quello che le serve
  le arriva come argomento, non per chiusura.)

- ⭐ **La voce su iPhone e iPad si accende solo dentro un tocco** (ipotesi da confermare
  sull'iPad: è la regola di Safari, non ancora vista sull'iPad dell'utente). Una frase
  chiesta fuori da un tocco, finché in quella visita non ne è partita una dentro un tocco,
  viene buttata **senza nessun evento**: niente errore, `speaking` e `pending` restano falsi.
  Il cronometro parla quasi solo fuori da un tocco — «Via!» dal timer del semaforo, i giri
  dai dati della pista — e la voce torna accesa da `localStorage`, quindi una gara poteva
  restare muta fino alla prima Pausa. Rimedio (0.6.3, `app.js`): al primo `click`/`keydown`
  sul documento, in cattura, una frase vuota con volume 0, finché il browser non dà un
  segno di vita; e se `speaking`/`pending` restano veri 12 s senza un evento, `cancel()` e
  si riparte. Le due cose si dicono nel registro. Il test lo prende con una sintesi finta
  che butta le frasi fuori da un tocco **vero**: un `.click()` da programma non è un tocco
  (`isTrusted` falso), un `page.click()` di Playwright sì. Con la sintesi finta «educata»
  dei test di prima (che dice tutto, sempre) il difetto non si vedeva. Due lezioni in più,
  dalla revisione della 0.6.3:
  - gli errori della voce vanno nel registro **una volta per codice**: un browser dove la
    sintesi non funziona dà lo stesso errore a ogni frase, e una riga per frase (152 su 154
    in 15 s, con la simulazione veloce su un Chromium senza voci) spingeva fuori dal
    registro proprio le righe da copiare;
  - un consiglio scritto nel registro va seguito **alla lettera** prima di scriverlo:
    «tocca 🔊» su una casella già accesa la spegne (e il messaggio compare solo con la voce
    accesa). Quello giusto è «tocca un pulsante, oppure spegni e riaccendi 🔊», e il test
    fa esattamente quello che dice.
- **i18n**: `i18n.js` costruisce il dizionario su `DOMContentLoaded`. Chi disegna prima
  vede la **chiave** al posto del testo, e agganciarsi solo a `i18n:changed` non basta
  (nessuno cambia lingua per leggere lo stato). Ri-disegna anche su `DOMContentLoaded`.
  Lo smoke test controlla le chiavi grezze su tutte le pagine — ma in una lingua sola. Per
  il resto c'è `tools/check-i18n.js`, senza browser: ogni chiave ha tutte le lingue del suo
  motore (le stesse 5 ovunque), ogni chiave usata nel markup esiste, e
  nelle pagine che traducono nessun `<option>`/`<summary>`/`<th>` ha testo senza
  `data-i18n` (le modalità del configuratore auto e il «Log» del controller restavano in
  italiano in ogni lingua). Eccezione motivata: `data-i18n-no="<perché>"` sull'elemento o su
  un antenato — per esempio i nomi delle lingue nel selettore.
- **Web Serial/Bluetooth solo in contesto sicuro**: su `http` non esistono, e il messaggio
  «browser non supportato» è fuorviante. L'indice passa da sé a `https`.
- **La power base Ninco ripete i pacchetti**: un totale non crescente va ignorato, o si
  contano giri da 0 ms e il giro veloce diventa 0.
- ⭐ **Anche il DS200 ripete OGNI frame tre volte**, e non basta che chi cambia stato si
  difenda: `_setState` usciva subito se lo stato non cambiava, ma l'evento `end` lo emetteva
  `_finish`, *prima* di quella guardia — e la voce annunciava il vincitore tre volte. Ogni
  transizione che produce un evento va resa **idempotente dove l'evento nasce**, non dove lo
  stato cambia.
- ⭐ **Ridisegnare una lista mentre ci si scrive dentro.** Rinominare un guidatore emetteva
  `roster`, chi ascolta ricostruiva l'elenco, e la casella sotto le dita spariva col fuoco
  dentro: dopo ogni lettera bisognava ricliccare. Due lezioni: un evento deve dire *cosa* è
  cambiato (`roster` = chi c'è, non come si chiama), e chi ricostruisce un pezzo di pagina
  che può contenere il fuoco deve **ricordarsi dov'era il cursore**. Il test lo prende solo
  se scrive **lettera per lettera** (`pressSequentially`): con `fill()` non si vede nulla.
- **Un'auto in riserva ha `fuel === null`**: se il filtro della tabella guarda solo il
  livello numerico, sparisce proprio quando serve vederla.
- ⭐ **`git reset --hard` — e anche `git checkout <file>` — in una prova** buttano via le
  modifiche non ancora committate. È successo davvero: durante una prova di `check-style.js`
  un `git checkout web/ninco/index.html` ha riportato indietro l'attributo `hidden` che
  avevo aggiunto pochi minuti prima, e siccome `.banner` non nasconde più da sé il contagiri
  Ninco ha detto «browser non supportato» su un Chrome che la Web Serial ce l'ha. Nessun
  test lo vedeva: nel browser dei test la Web Serial non c'è, quindi la fascia si accendeva
  per un motivo legittimo. Ora lo smoke test controlla la cosa **strutturale** — ogni
  `.banner` deve avere `hidden` nel markup — che è l'invariante vera.
- ⭐ **Un `<select>` è largo quanto la sua opzione più lunga**, e in un contenitore flex
  senza `min-width:0` quella larghezza diventa la larghezza della PAGINA. Aggiungere il
  sistema BLE — un nome lungo in un menu a tendina — bastava a far scorrere di lato tutto
  il cronometro a 320 px. La cosa notevole è che il difetto non sta dove sta la modifica:
  il file toccato era `sistemi/ble.js`, il sintomo in `styles.css`. Lo prende lo smoke test,
  che misura `scrollWidth` su ogni pagina; nessuna lettura del diff l'avrebbe visto.
- ⭐ **Grid e flex non si restringono sotto il proprio contenuto** finché non gli dici
  `min-width:0`. Con una tabella dentro, la colonna si allarga fino a contenerla e a
  scorrere in orizzontale diventa **tutta la pagina**: si sposta tutto — titoli, testo,
  pulsanti — per colpa di una colonna sola. Avvolgere la tabella in un `overflow-x:auto`
  **non serve a niente** senza quel `min-width:0`. Stessa storia per `<pre>`: conserva le
  righe com'erano scritte, e senza `overflow-x:auto` sfonda la pagina.
  Lo controlla lo smoke test a 320 px, su tutte le pagine.
- **Un predefinito può nascondere la funzione principale.** Nel configuratore dongle la card
  dei campi (ID, MAC, velocità box) parte vuota, perché quei campi stanno sul chip e sul
  controller e il selettore predefinito è «dongle». Era corretto e spiegato, ma chi apriva
  l'app vedeva solo un paragrafo e concludeva che la funzione non c'era. Spiegare non basta:
  se lo stato predefinito è vuoto, mettici l'azione che lo riempie (lì, due pulsanti).
- **Un pulsante attivo promette che funzionerà.** Nel configuratore dongle i comandi a
  registri erano abilitati appena connessi, ma hanno senso solo dentro una sessione di
  boot: fuori, il frame parte e non torna niente. Chi li premeva vedeva una risposta vuota
  e nessun indizio sul passaggio mancante. Se un'azione ha una precondizione, il pulsante
  resta spento e **dice quale**: vale qui come per i comandi di gara col DS200.
- ⭐ **`requestPort({filters:[…]})` non suggerisce: IMPONE.** Il browser mostra soltanto le
  porte che combaciano, e se il dispositivo si presenta con un VID/PID diverso — un
  adattatore seriale in mezzo, un bootloader diverso, un'altra generazione di dongle — la
  finestra esce **vuota** senza spiegare niente. È il difetto per cui il dongle si vedeva
  su altri siti (che non filtrano) e non nelle nostre app. Regola: **mostra tutte le
  porte**, e dopo l'apertura confronta `port.getInfo()` con il VID/PID atteso e **avvisa**.
  Un avviso, non un divieto. Lo stesso vale per Web Bluetooth (`acceptAllDevices` contro
  `filters`), con l'aggravante che lì i filtri servono anche a limitare i permessi.
- ⭐ **Un cronometro che scorre da solo dentro un debugger.** Il DS200 aveva un orologio
  libero, agganciato ogni tanto ai dati: sembrava corretto perché *ogni tanto* combaciava,
  ma fra un aggancio e l'altro raccontava un tempo che nessuno gli aveva detto — e a
  centralina spenta continuava. Nessun test di parser può vederlo: serve il **tempo che
  passa**, cioè un test che aspetta in silenzio e pretende che il numero non si muova.
- **Una lista di eccezioni senza il perché invecchia in silenzio.** In `check-style.js` le
  deroghe si scrivono con un motivo (`colore-esterno:`, `stile-autonomo:`) proprio per
  questo: una whitelist muta finisce per coprire i casi che il controllo doveva prendere.
- **Un tag che si mangia il precedente**: inserire `<script>…</script>` cercando
  `</script>\n</body>` sostituisce **anche** la chiusura del blocco che c'era prima, e il
  nuovo tag finisce dentro quello vecchio → `SyntaxError: Unexpected token '<'`. L'ha beccato
  lo smoke test, non la lettura del diff.
- **`maxlength` tronca prima che il JS ripulisca**: su un campo MAC con `maxlength="4"`,
  incollare `12 34` dà `12 3` e poi `123` — una cifra persa. Se il valore va normalizzato,
  il limite lo deve fare il filtro (prima togli, poi taglia), non l'attributo.
- ⭐ **`hidden` è un attributo, e qualunque classe con `display:` lo scavalca.** Con
  `.fld{display:flex}`, mettere `hidden` su un campo **non lo nascondeva** — e non lo diceva
  nessuno: restava a video mentre il codice era convinto di averlo tolto. È la stessa
  trappola delle fasce vista dall'altro lato. Ora la chiude per tutto il sito
  `[hidden]{display:none!important}` in cima a `ui.css` (il cronometro la ripete nel suo
  foglio).
- **Una riga di suggerimento sotto un campo sfalsa tutta la fila**: i campi si allineano in
  fondo (`align-items:flex-end`), quindi quello più alto alza la propria etichetta e le
  altre restano indietro. Se la nota è corta, sta **nell'etichetta**, non sotto il campo.
- **`justify-self` vale anche fuori dalla griglia, e un testo su una riga sola non si
  restringe.** Per leggere la larghezza intera della nota della striscia (0.8.2) la nota è
  diventata larga quanto il suo testo (`justify-self:end`): in verticale, dove le celle sono
  blocchi, Chromium applica `justify-self` anche ai blocchi, e la nota si è messa a destra;
  e una nota «larga quanto il testo» con `white-space:nowrap` è larga quanto TUTTO il testo
  (il suo min-content è la riga intera), quindi un nome lungo usciva dalla cella e la pagina
  scorreva di lato (336 px su 320) invece di finire coi puntini. Rimedi: `max-width:100%`
  sulla nota, e `justify-self:start` dove la nota sta sotto il valore. L'ha preso il test del
  tabellone con oXigen (la pagina che scorre), non le schermate.
- **Una classe messa da una funzione, tolta da un'altra.** `muta` (l'etichetta tolta) la
  metteva `etichetteIntere()` sulla cella, ma `renderState` e `renderTesta` riscrivono tutta
  la classe delle celle (`className = "cella stato on"`), e a ogni ridisegno `muta` spariva,
  mentre la chiave dei testi diceva «niente di nuovo». La prima 0.8.2 la rimetteva a ogni
  chiamata; la revisione l'ha spostata sull'etichetta, che nessuno riscrive, e il rimedio è
  sparito. Una classe di stato va sull'elemento che possiede chi la mette.
- ⭐ **`scrollWidth` e `clientWidth` sono arrotondati al pixel, i puntini no.** Il browser
  mette i puntini appena un testo deborda di una frazione di pixel, e per far posto al «…»
  toglie due o tre lettere: «Status» di 52,39 px in un riquadro di 52,20 aveva
  `scrollWidth` e `clientWidth` uguali (52) e usciva «STAT…»; un tempo di 49,05 px in una nota
  larga 49 (`scrollWidth`) usciva «0:06.…». Il test usava la stessa misura, quindi non poteva
  vederlo, e i casi scelti a mano passavano: è saltato fuori da una spazzata di larghezze, un
  caso su venti al telefono in orizzontale. Rimedio: la larghezza del testo con un `Range`
  contro il riquadro, al centesimo, e la larghezza intera di un elemento letta a
  `min-width:max-content` e arrotondata in su; nel test, la stessa misura e una spazzata di
  larghezze (dove cade la soglia dipende dai caratteri della macchina).
- ⭐ **In una griglia, `min-width:0` sulle celle sovrappone i numeri invece di allargare
  la riga.** Il prototipo della 0.8.1 aveva le righe doppie in una griglia di colonne `auto`
  con celle libere di stringersi: con poco posto i numeri finivano uno sopra l'altro, e
  `scrollWidth` diceva che tutto ci stava — quindi nemmeno il controllo di `misura()` se ne
  accorgeva. Rimedio: le celle coi numeri non scendono sotto il loro contenuto
  (`min-width:min-content`), così la riga esce dalla tabella e `scrollWidth` lo vede. E il
  test confronta i **rettangoli** delle celle di ogni riga, non solo `scrollWidth`.
  (`min-content` e non `max-content`: con `max-content` anche l'etichetta dell'ultimo giro
  restava su una riga sola, dove `misura()` l'aveva mandata a capo, e a 320 px la classifica
  scorreva di lato appena compariva «RÉCORD PERSONAL».)
- ⭐ **Un registratore che non fa le domande non le controlla.** Il registratore del GP
  della 0.8.1 registrava solo l'interfaccia della 0.8.0, e le domande nuove (`vista`,
  `traguardo`, che chiede anche `distacco`) non le faceva mai: un distacco salvato sul
  guidatore (che viaggia negli eventi), la classifica riordinata sul posto (che cambiava chi
  ha il viola a parità di tempo) o «ultimo giro» segnato come già detto passavano con 414
  scenari identici, mentre la pagina, che le chiede a ogni ridisegno, avrebbe cambiato il
  GP. Ora il registratore le fa come la pagina, dentro ogni evento e dopo ogni passo, e butta
  la risposta.
- **In una griglia `auto minmax(0,1fr) auto` le colonne `auto` si prendono tutto il loro
  spazio prima della `1fr`.** Nella cella dello stato l'etichetta («STATO», in colonna
  `auto`) restava intera e il tempo trascorso, nella `1fr`, si tagliava per primo: dopo
  un'ora «1:01:…». Chi deve cedere per primo va nella colonna `1fr`.
- **Un campo `undefined` sparisce da `JSON.stringify`.** Il registratore del GP diceva
  «identici» anche con `manche: undefined` aggiunto allo stato del GP, cioè proprio
  l'errore che doveva prendere: ora ogni campo `undefined` si scrive con un segno.
- **Uno scorrimento animato non è finito quando lo misuri.** Il cronometro aveva
  `html{scroll-behavior:smooth}` (per «⚙ Impostazioni» e «↑ Tabellone», quando erano salti
  nella stessa pagina; tolto nella 0.11.0, con le due viste), e allora anche
  `scrollIntoView()` e `scrollTo()` dei test diventano animati: misurare 150 ms dopo voleva
  dire misurare a metà strada. Nei test si scrive `behavior:'instant'`.
- ⭐ **Una regola di disposizione riaccende quello che un'altra aveva spento.** Nel tabellone
  `body:not(.has-fuel) .fuelCol{display:none}` toglieva la benzina ai sistemi che non ce
  l'hanno, ma le righe doppie danno `display:block` a tutte le celle con un selettore più
  specifico: con oXigen e DS200 ricompariva «BENZINA —», in una riga di griglia in più che
  spingeva l'ultimo giro sopra il migliore. Il test girava solo con la simulazione, che la
  benzina ce l'ha. Due lezioni: un «non c'è» si scrive forte (`!important`, come
  `[hidden]`), e il tabellone si prova anche con un sistema **senza** benzina (oXigen col
  dongle finto), in più lingue (le etichette tedesche sono le più lunghe).
- **Un elemento flex va a capo per la sua larghezza di BASE.** Nella barra dei comandi lo
  stato del collegamento aveva `min-width:0` e i puntini, ma `flex-basis:auto`: chi va a
  capo si decide prima di restringere, sulla base, cioè sul testo intero, e l'esportazione
  finiva da sola su una riga. Con base 0 (`flex:1 1 0`, e `max-width:max-content` per non
  farlo allargare) si restringe davvero.
- **`page.clock` ferma anche `requestAnimationFrame`.** Le misure del tabellone le rifà un
  rAF chiesto da `resize` e `ResizeObserver`, che arrivano col tempo vero: con l'orologio
  finto, dopo `setViewportSize` bisogna aspettare tempo vero perché arrivino e poi far
  avanzare l'orologio (due volte: la prima misura ne chiede un'altra). Con un solo
  `runFor(50)` subito, il test del semaforo falliva una volta su quattro. Il test della gara
  a manche aveva lo stesso `runFor` subito dopo il passaggio a 320 px, e nella CI della
  0.9.1 «la pagina non scorre di lato» è fallito (passava in locale e alla 0.9.0): prima
  della misura il documento a 320 px è largo 516. Ora c'è `ridimensiona()` nei suoi
  strumenti: un cambio di finestra con l'orologio finto passa da lì.
- **Un'intestazione di colonna può essere più larga della colonna.** Nel tabellone, con
  tante righe su un telefono, «GIRO VELOCE» su una riga sola era più largo del tempo sotto e
  allargava la colonna fino a far scorrere la classifica. Le intestazioni ora vanno a capo e
  rimpiccioliscono con `--fs`.
- **Nomi di classe che si scontrano fra `ui.css` e l'app**: `.note` è un riquadro giallo nel
  foglio condiviso e una riga smorzata nella guida oXigen. Riusare un nome per un'altra cosa
  richiede di azzerarlo per intero (sfondo, bordo, padding), o te lo porti dietro. Vale anche
  dentro lo stesso foglio: nel tabellone lo `<span class="sub">` sotto il nome prendeva il
  `font-size:14px` di `.sub`, il sottotitolo dell'app, e «Auto 3» diventava minuscolo
  (ora è `.resto`).
- ⭐ **`caps` dichiarate ≠ `caps` vive.** Il limite di posti si applica **appena scegli il
  sistema**, non solo quando ti colleghi: il DS200 ne gestisce 2 e l'app lo sa dal menu.
  Ma allora quello che il sistema dichiara diventa un **divieto vero a video**, e il
  simulatore dichiarava `slots: DEFAULTS.cars` — cioè quanti guidatori si trova in tavola
  all'inizio, non quanti ne regge: «aggiungi guidatore» nasceva spento su una pista finta
  che ti avrebbe seguito volentieri. Nella definizione ci va **quanti ne accetta**; il
  numero si stringe sul reale quando il sistema lo sa (il DS200/DS300 dal byte 4 del
  frame). La simulazione fino alla 0.9.0 si stringeva su quelli che simulava, e a pista
  finta collegata «aggiungi guidatore» si spegneva di nuovo; dalla 0.9.1 resta a 8 e segue
  l'elenco dalla gara dopo (`aggiorna`).
- ⭐ **Service worker che puliscono casa degli altri.** Le cache stanno per ORIGINE, non
  per cartella: Cronometro e DS200 condividono lo stesso «armadio» (e sul dominio ci sono
  anche altri siti). Ognuno all'attivazione cancellava «tutto quello che non si chiama come
  me»: aperto il DS200 spariva la cache del cronometro, e offline non si apriva più. Lo
  stub `ds200/` faceva di peggio, disinstallava TUTTI i service worker e svuotava TUTTE le
  cache. Regola: ognuno cancella solo il **proprio prefisso** (`oxigen-web-`, `cronometro-`,
  `ds200-`) e cerca solo nella **propria** cache. E `version.json` non si mette mai in cache:
  la radice ne salvava una copia per ogni pagina aperta (`?_=<ora>`), senza limite.
  Lo smoke test apre le due PWA una dopo l'altra e conta le cache.
- **Un'ancora sotto una barra appiccicata.** La guida oXigen tiene ricerca e indice fermi in
  alto, e quella barra cambia altezza con la larghezza: a 320 px le etichette vanno a capo e
  supera i 200 px. Con `scroll-margin-top` fisso (96 px) un link da un'altra pagina
  (`#calamite`) atterrava col titolo nascosto sotto la barra. Ora lo script misura la barra
  in `--finder-h` e, a pagina caricata, rifà lo scorrimento all'ancora: i testi li scrive
  i18n.js dopo, e il `ResizeObserver` risponde solo al disegno successivo, quindi al `load`
  la misura va ripresa a mano.
- ⭐ **Una lettura della Web Serial non è un messaggio.** Il dongle manda ogni messaggio in
  un trasferimento USB, e la porta finta dei test consegnava ogni messaggio in una lettura:
  tutto tornava. Il browser invece può spezzare un messaggio in due letture (o attaccarne
  due), e `dongle.js` prendeva ogni lettura per un messaggio a sé. Gli ultimi due byte dei
  dati di un'auto sono il tempo di gara del dongle: dopo una gara corta «05 DC», cioè la
  forma della versione di un dongle **non attivato**. La pagina ci credeva, passava a «non
  attivato» e smetteva di mandare frame: Pausa e Stop non partivano più, e il dongle, che
  non ha timeout, continuava a trasmettere GARA. Con ogni probabilità era il «dopo Stop
  dice non attivato» e il «la Pausa non ferma le auto» della prima prova col cronometro: un
  bug solo. Tre difese: i byte si leggono come un flusso (`taglia` tiene in attesa
  l'inizio di un messaggio);
  dopo l'aggancio niente cambia la fase, perché versione e «non attivato» arrivano solo
  all'avvio; e un comando che non parte non cambia quello che la pagina dice (Pausa senza
  dongle agganciato non mette il cronometro «In pausa»). I test ora spezzano apposta i
  messaggi: una porta finta troppo educata nasconde proprio questo.
- **Rientranza nel simulatore**: nel ciclo che spara gli eventi scaduti, un evento può far
  finire la gara → chi ascolta ferma il simulatore → il piano diventa `null` **mentre siamo
  ancora dentro il ciclo**. Il controllo all'ingresso non basta: va rifatto ad ogni giro.
  (Trovato dal test E2E, non dai test del motore: succede solo con i timer veri.)

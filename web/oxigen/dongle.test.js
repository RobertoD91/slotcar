/* Test da riga di comando del modulo del dongle oXigen (oxigen/dongle.js).
 *
 *   node web/oxigen/dongle.test.js
 *
 * Le pagine che lo usano hanno i loro test nel browser (tools/test-chron02.js e
 * tools/test-cronometro-oxigen.js): qui si guardano le parti pure — cosa arriva,
 * cosa parte — e la sessione con una porta finta e un orologio finto, perché le
 * regole sui giri scartati dipendono dal tempo (0,6 s di tolleranza dopo lo
 * Stop, 1 s per la consegna alla ripresa) e aspettarlo davvero non serve.
 */
"use strict";
const OX = require("./dongle.js");
let fail = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { fail++; console.log("  ❌ " + m); } else console.log("  ✅ " + m); };
const hex = OX.hex;

/* Dati di un'auto, 13 byte, come li manda il dongle. */
function rec({ id, laps = 0, cnt = 0, b0 = 0x80, trig = 0xa8, ver = 0x12, b9 = 0 }) {
  return [b0 | 0x80, id, (cnt >> 8) & 255, cnt & 255, 0, laps & 255, (laps >> 8) & 255, trig, ver, b9, 0, 0, 0];
}

console.log("\n== COSA ARRIVA (parse) ==");
let m = OX.parse([...rec({ id: 3, laps: 2 }), ...rec({ id: 4 })]);
ok(m.length === 2 && m[0].t === "car" && m[1].t === "car", "26 byte = due auto");
m = OX.parse([0x04, 0x0f, 0, 0, 0]);
ok(m.length === 1 && m[0].t === "version" && m[0].main === 4 && m[0].sub === 15, "versione 04 0F 00 00 00 → 4.15");
m = OX.parse([0x04, 0x0f]);
ok(m[0].t === "shortver", "due byte = versione di un dongle non attivato");
m = OX.parse([..."ACTIVENOT"].map(c => c.charCodeAt(0)));
ok(m[0].t === "activenot", "ACTIVENOT riconosciuto");
m = OX.parse([0x41, 0x43, 0x54, 0x01, 0x02, 0x03, 0x04, 0x05, 0x06]);
ok(m[0].t === "token" && m[0].s === "ACT 01 02 03 04 05 06", "ACT con byte non stampabili: in esadecimale");
m = OX.parse([0x99, 1, 2]);
ok(m[0].t === "unknown" && m[0].bytes.length === 3, "dati di un'auto troppo corti: non riconosciuti");
m = OX.parse(rec({ id: 25 }));
ok(m.length === 1 && m[0].t === "unknown", "ID 25: non sono dati di un'auto (fuori allineamento), si scartano");
m = OX.parse([...rec({ id: 3 }).slice(0, 4), 0x37, ...rec({ id: 3 }).slice(5)]);
ok(m.length === 1 && m[0].t === "unknown", "byte 4 diverso da zero: nessun dongle lo manda, si scarta");
let tg = OX.taglia([...rec({ id: 3 }), ...rec({ id: 4 }).slice(0, 7)]);
ok(tg.msgs.length === 1 && tg.resto.length === 7, "flusso: un'auto intera, e 7 byte della seconda che aspettano il resto");
tg = OX.taglia([..."ACTIV"].map(c => c.charCodeAt(0)));
ok(tg.msgs.length === 0 && tg.resto.length === 5, "anche «ACTIV» aspetta il resto");
tg = OX.taglia([0x05, 0xdc, ...rec({ id: 8 })]);
ok(tg.msgs.length === 2 && tg.msgs[0].t === "shortver" && tg.msgs[1].t === "car", "due byte seguiti da altro: versione corta (la sessione decide se crederci), poi l'auto");

console.log("\n== I 13 BYTE DI UN'AUTO ==");
const d = OX.decodeCar(rec({ id: 7, laps: 300, cnt: 4000, b0: 0x13, ver: 0x8c, b9: 0xa4 }));
ok(d.id === 7 && d.laps === 300 && d.cnt === 4000, "ID, giri little-endian e conteggi big-endian");
ok(d.reset === 1 && d.link === 1 && d.pit === 1, "byte 0: riavvio, collegamento, pit-lane");
ok(d.verAuto && OX.versioneDato(d.ver) === "4.12", "versione dell'auto 0x8c → 4.12");
ok(OX.versioneDato(0x12) === "4.18" && OX.versioneDato(0x80) === "", "controller 0x12 → 4.18, 0x80 → non ancora nota");
ok(d.batt === 1 && d.up === 1 && d.round === 1 && d.dn === 0, "byte 9: batteria, freccia su, tondo");

console.log("\n== COSA PARTE (il frame di gara) ==");
let f = OX.buildFrame(OX.ST.FREE, {});
ok(f.length === 11 && f[0] === 0x6f && f[1] === 0xff && f.slice(2).every(x => x === 0),
   "gara libera: 6F FF e il resto a zero, cioè il pattern di aggancio al byte 0: " + hex(f));
f = OX.buildFrame(OX.ST.STOP, {});
ok(f[0] === 0x61 && f[1] === 0x00, "Stop: 61 00");
f = OX.buildFrame(OX.ST.RUN, { max: 200, pit: 0 });
ok(f[0] === 0x03 && f[1] === 200, "gara con velocità massima 200 e giri in pit contati: " + hex(f));
f = OX.buildFrame(OX.ST.FREE, { holding: true });
ok(f[0] === 0x65 && f[1] === 0xff, "il passaggio in pace car prima della gara libera: 65 FF");
f = OX.buildFrame(OX.ST.RUN, { g: { code: 3, arg: 32 }, i: { id: 5, code: 2, arg: 100 } });
ok(f[3] === 3 && f[4] === 32 && f[2] === 5 && f[5] === 0x82 && f[6] === 100, "comandi: per tutte in 3/4, per una sola in 2/5/6");

console.log("\n== DONGLE VECCHI E FATTORE ==");
ok(OX.vecchio(4, 15) === null && OX.vecchio(4, 10) === "old" && OX.vecchio(4, 0) === "v400", "4.15 a posto, 4.10 vecchio, 4.00 col formato diverso");
ok(OX.fattore.leggi() === 99.25, "fattore predefinito 99,25 (senza localStorage)");
ok(OX.fattore.salva(30) === 99.25, "fuori da 50..200 non si salva");
ok(OX.fattore.salva(97.7) === 97.7 && OX.fattore.leggi() === 97.7, "97,7 sì, e resta");

/* ---- la sessione contro una pista finta che tiene i TEMPI ----
 * tools/oxigen-finto.js: controller e dongle che contano un passaggio mezzo
 * secondo dopo, tolgono il primo giro sotto il secondo, azzerano in Stop,
 * in Pausa continuano a contare, e (variante 4.15) in pausa trattengono il
 * numero dei giri. Il copione a mano di qui sopra («0 giri dopo il verde, poi
 * 1») è più educato di un dongle vero, e non vedeva né il giro tolto dal
 * controller dopo uno Stop né il giro trattenuto dal dongle in pausa. */
const FINTO = require("../../tools/oxigen-finto.js");
async function banco(o) {
  const K = FINTO.orologio(5e8);
  const pista = FINTO.pista({ variante: o.variante, pa: o.pa, fase: o.fase, perse: o.perse, ascolto: o.ascolto, t0: K.ora });
  (o.auto || [{ id: 1, giri: o.giri || 0 }]).forEach((a) => pista.auto(a.id, { giri: a.giri || 0 }));
  const s = new OX.Sessione({});
  const giri = [], dati = [];
  s.on("auto", (e) => { dati.push(e); if (e.giro) giri.push(Object.assign({ id: e.d.id, t: K.ora, contati: e.contati }, e.giro)); });
  s.on("tx", (b) => pista.frame(b, K.ora));
  const porta = {
    async open() {}, async close() {}, async setSignals() {},
    getInfo() { return { usbVendorId: 0x1fee, usbProductId: 0x0002 }; },
    writable: { getWriter: () => ({ async write() {}, releaseLock() {} }) },
    readable: new ReadableStream({ start() {} })
  };
  await s.apri(porta);
  s._ricevi(FINTO.VERSIONE[o.variante || "4.15"]);
  K.ogniMs = (ora) => pista.fino(ora).forEach((d) => s._ricevi(d.bytes));
  return {
    s, pista, giri, dati, K,
    avanza: (ms) => K.avanza(ms),
    passa: (id, fra) => pista.passaggio(id, K.ora + fra),
    contati: (id) => { for (let i = dati.length - 1; i >= 0; i--) if (dati[i].d.id === (id || 1)) return dati[i].contati; return null; },
    validi: (id) => giri.filter((g) => g.id === (id || 1) && !g.why),
    async chiudi() { K.ripristina(); s._fermaTimer(); }
  };
}
const VARIANTI = [["4.14", false], ["4.15", false], ["4.14", true], ["4.15", true]];
/* quanto dopo il frame del PC i controller sentono lo stato: non si sa, e le
   spazzate lo provano da subito fino al caso peggiore (alla propria interrogazione) */
const ASCOLTI = [10, 60, 130, "giro"];
const nomeV = (v, pa) => "dongle " + v + (pa ? ", controller col modulo PA" : "");

async function pistaFinta() {
  console.log("\n== LA PISTA FINTA: PAUSA → GARA, IL PRIMO PASSAGGIO CONTA SEMPRE ==");
  /* La spazzata: l'auto ha K giri, la gara va in Pausa (3 s) e riparte; il
     passaggio cade T ms dopo la ripresa, da 0 a 3000 a passi di 10. Il giro
     conta sempre, una volta sola. */
  for (const [v, pa] of VARIANTI) {
    let runs = 0, male = [];
    for (const K of [0, 1, 7]) {
      for (let T = 0; T <= 3000; T += 10) {
        const b = await banco({ variante: v, pa, giri: K, fase: (T * 7 + K * 31) % 300, ascolto: ASCOLTI[(T / 10 + K) % ASCOLTI.length] });
        b.s.stato("run"); b.avanza(4200);
        const prima = b.contati();
        b.s.stato("pause"); b.avanza(3000);
        b.s.stato("run"); b.passa(1, T); b.avanza(T + 1500);
        const val = b.validi(), dopo = b.contati();
        if (!(val.length === 1 && dopo === prima + 1 && b.giri.length === 1)) male.push("K=" + K + " T=" + T + ": " + JSON.stringify(b.giri) + " contati " + prima + "→" + dopo);
        runs++;
        await b.chiudi();
      }
    }
    ok(male.length === 0, nomeV(v, pa) + ": " + runs + " passaggi da 0 a 3 s dopo la ripresa (0, 1 e 7 giri di prima), contati tutti, una volta" +
       (male.length ? " — " + male.length + " no, per esempio " + male.slice(0, 3).join(" | ") : ""));
  }

  console.log("\n== LA PISTA FINTA: STOP → GARA (IL VIA DI SEMPRE) ==");
  /* Dopo uno Stop il controller riparte da zero e toglie da sé il primo giro
     più corto di ~1 s, cioè un passaggio entro circa mezzo secondo dal verde
     (fino a 0,8 s se il verde gli arriva tardi): quel giro al PC non arriva.
     Qui si fissa cosa fa la pagina: da 0,8 s in poi conta sempre, una volta;
     sotto 0,4 s non può contare (e non inventa niente); in mezzo dipende da
     quando il controller ha ricevuto il verde. Mai più di un giro, mai un giro
     coi giri di prima. */
  for (const [v, pa] of VARIANTI) {
    let male = [], persi = 0, soglia = [0, 0];
    for (const K of [0, 1, 7]) {
      for (let T = 0; T <= 3000; T += 10) {
        const b = await banco({ variante: v, pa, giri: K, fase: (T * 7 + K * 31) % 300, ascolto: ASCOLTI[(T / 10 + K) % ASCOLTI.length] });
        b.s.stato("run"); b.avanza(2000);
        b.s.stato("stop"); b.avanza(2500);
        b.s.stato("run"); b.passa(1, T); b.avanza(T + 1500);
        const val = b.validi(), n = b.contati();
        const giusto = T >= 800 ? (val.length === 1 && n === 1) : T <= 400 ? (val.length === 0 && n === 0) : (val.length <= 1 && n === val.length);
        if (!giusto || b.giri.some((g) => g.why)) male.push("K=" + K + " T=" + T + ": " + JSON.stringify(b.giri) + " contati " + n);
        if (!val.length) { persi++; soglia[1] = Math.max(soglia[1], T); } else if (!soglia[0] || T < soglia[0]) soglia[0] = T;
        await b.chiudi();
      }
    }
    ok(male.length === 0, nomeV(v, pa) + ": dopo uno Stop il passaggio conta da 0,8 s dal verde, una volta; sotto 0,4 s il controller non lo riporta (ultimo perso a " +
       soglia[1] + " ms, primo contato a " + soglia[0] + " ms); mai un giro in più" + (male.length ? " — " + male.slice(0, 3).join(" | ") : ""));
  }

  console.log("\n== LA PISTA FINTA: IL GIRO A CAVALLO DELLA PAUSA ==");
  for (const [v, pa] of VARIANTI) {
    /* l'auto taglia il traguardo 0,3 s PRIMA della Pausa: è un giro vero */
    let b = await banco({ variante: v, pa, giri: 3 });
    b.s.stato("run"); b.avanza(4200);
    b.passa(1, 0); b.avanza(300);
    b.s.stato("pause"); b.avanza(3000);
    const inPausa = b.validi().length, cInPausa = b.contati();
    b.s.stato("run"); b.avanza(1500);
    ok(inPausa === 1 && cInPausa === 4 && b.validi().length === 1 && b.contati() === 4 && !b.giri.some((g) => g.why),
       nomeV(v, pa) + ": il passaggio di 0,3 s prima della Pausa conta in pausa, una volta, e alla ripresa non conta di nuovo → " + JSON.stringify(b.giri.map((g) => [g.t - b.K.ora, g.n, g.why, !!g.trattenuto])));
    if (v === "4.15") {
      ok(b.validi()[0].trattenuto === true && b.dati.some((e) => e.rientrati && e.rientrati.contati === 1),
         nomeV(v, pa) + ": lì il dongle tratteneva il numero (contato dal tempo nuovo), e alla ripresa lo consegna («rientrati»)");
    }
    await b.chiudi();
    /* un'auto spinta a mano sul traguardo a metà pausa: non conta */
    b = await banco({ variante: v, pa, giri: 3 });
    b.s.stato("run"); b.avanza(4200);
    b.s.stato("pause"); b.avanza(1500);
    b.passa(1, 0); b.avanza(2500);
    b.s.stato("run"); b.avanza(1500);
    ok(b.validi().length === 0 && b.contati() === 3 && b.giri.length === 1 && b.giri[0].why === "Pause",
       nomeV(v, pa) + ": un passaggio fatto da fermi, a metà pausa, è scartato (una volta: «Pause») e alla ripresa non conta → " + JSON.stringify(b.giri.map((g) => [g.n, g.why])));
    /* …e il giro dopo conta, ed è quello che contiene la sosta */
    b.passa(1, 0); b.avanza(1500);
    ok(b.validi().length === 1 && b.contati() === 4 && b.validi()[0].sosta === true, nomeV(v, pa) + ": il giro vero dopo conta (e porta `sosta`)");
    await b.chiudi();
  }

  console.log("\n== LA PISTA FINTA: IL GIRO TRATTENUTO CHE IN PAUSA NON SI VEDE (STESSO TEMPO DEL GIRO PRIMA) ==");
  /* Giri regolari, tutti con lo stesso tempo al conteggio: l'ultimo passaggio
     cade poco prima della Pausa. Il dongle 4.15 in pausa ne trattiene il numero,
     e il tempo, uguale a quello del giro prima, non dice niente: il giro esce
     al primo dato dopo la ripresa. È un giro vero, e conta, una volta. */
  for (const [v, pa] of VARIANTI) {
    const male = []; let n = 0, uguali = 0, tardi = 0;
    for (const prima of [700, 500, 300, 100]) {
      for (const fase of [20, 120, 220]) {
        const b = await banco({ variante: v, pa, giri: 0, fase });
        b.s.stato("run"); b.avanza(1000);
        for (let k = 0; k < 4; k++) b.passa(1, 2000 + k * 4032);      // 4032 ms = 400 conteggi
        b.avanza(2000 + 3 * 4032 + prima);
        b.s.stato("pause"); b.avanza(3000);
        b.s.stato("run"); b.avanza(1500);
        const val = b.validi();
        if (val.length === 4 && val[3].cnt === val[2].cnt) uguali++;
        if (val.length === 4 && val[3].tardi) tardi++;
        if (!(val.length === 4 && b.contati() === 4 && b.giri.length === 4 && !val[3].sosta)) {
          male.push("passaggio " + prima + " ms prima, fase " + fase + ": " + JSON.stringify(b.giri.map((g) => [g.n, g.cnt, g.why, !!g.trattenuto])));
        }
        /* il giro dopo è quello che contiene la sosta */
        b.passa(1, 0); b.avanza(1500);
        const dopo = b.validi();
        if (!(dopo.length === 5 && dopo[4].sosta === true && b.contati() === 5)) male.push("passaggio " + prima + " ms prima, fase " + fase + ", il giro dopo: " + JSON.stringify(dopo.map((g) => [g.n, g.cnt, !!g.sosta])));
        n++;
        await b.chiudi();
      }
    }
    ok(male.length === 0, nomeV(v, pa) + ": " + n + " giri chiusi poco prima della Pausa con lo stesso tempo del giro prima, contati tutti, una volta" +
       (v === "4.15" ? " (" + tardi + " usciti alla ripresa)" : "") + (male.length ? " — " + male.length + " no, per esempio " + male.slice(0, 3).join(" | ") : ""));
    ok(uguali > 0 && (v !== "4.15" || tardi > 0), nomeV(v, pa) + ": il caso c'è davvero (" + uguali + " volte il tempo è uguale al conteggio)");
  }
  {
    /* …ma un giro fatto DA FERMI a metà pausa, anche col dongle che lo consegna
       alla ripresa, resta scartato: ha un altro tempo (contiene l'attesa) */
    const b = await banco({ variante: "4.15", giri: 0, fase: 120 });
    b.s.stato("run"); b.avanza(1000);
    for (let k = 0; k < 3; k++) b.passa(1, 2000 + k * 4032);
    b.avanza(2000 + 2 * 4032 + 1500);
    b.s.stato("pause"); b.avanza(3000);
    b.passa(1, 0); b.avanza(3000);                    // a mano, 3 s dopo la Pausa
    b.s.stato("run"); b.avanza(1500);
    ok(b.validi().length === 3 && b.contati() === 3 && b.giri.filter((g) => g.why).length === 1,
       "dongle 4.15: un passaggio fatto da fermi a metà pausa resta scartato, anche dopo giri tutti uguali → " + JSON.stringify(b.giri.map((g) => [g.n, g.cnt, g.why])));
    await b.chiudi();
  }

  console.log("\n== LA PISTA FINTA: UNA PAUSA PIÙ CORTA DELLA TOLLERANZA (DOPPIO TOCCO) ==");
  /* Pausa e subito Riprendi, poco dopo un passaggio: in una pausa più corta
     della tolleranza nessun giro può essere stato fatto da fermi, e quello che
     arriva subito dopo la ripresa è il passaggio di prima. Conta, col suo tempo
     (la sosta sta nel giro DOPO). */
  for (const [v, pa] of VARIANTI) {
    const male = []; let n = 0;
    for (const dur of [150, 300, 500, 800]) {
      for (const P of [50, 150, 250, 350, 450, 550, 650, 750]) {
        for (const fase of [0, 60, 120, 180, 240]) {
          const b = await banco({ variante: v, pa, giri: 0, fase });
          b.s.stato("run"); b.avanza(1000);
          b.passa(1, 2000); b.passa(1, 6100); b.passa(1, 10350);
          b.avanza(10350 + P); b.s.stato("pause"); b.avanza(dur); b.s.stato("run");
          b.avanza(2500);
          const val = b.validi();
          if (!(val.length === 3 && b.contati() === 3 && b.giri.length === 3)) {
            male.push("pausa di " + dur + " ms, passaggio " + P + " ms prima, fase " + fase + ": " + JSON.stringify(b.giri.map((g) => [g.n, g.cnt, g.why])));
          }
          n++;
          await b.chiudi();
        }
      }
    }
    ok(male.length === 0, nomeV(v, pa) + ": " + n + " doppi tocchi su Pausa (da 150 a 800 ms) dopo un passaggio: il giro conta sempre, una volta" +
       (male.length ? " — " + male.length + " no, per esempio " + male.slice(0, 3).join(" | ") : ""));
  }
  {
    /* il giro arrivato subito dopo una pausa corta ha il suo tempo; la sosta la
       porta il giro dopo */
    const b = await banco({ variante: "4.14", giri: 0, fase: 0 });
    b.s.stato("run"); b.avanza(1000);
    b.passa(1, 2000); b.passa(1, 6100); b.passa(1, 10350);
    b.avanza(10350 + 50); b.s.stato("pause"); b.avanza(150); b.s.stato("run");
    b.avanza(2500);
    b.passa(1, 0); b.avanza(1500);
    const val = b.validi();
    ok(val.length === 4 && !val[2].sosta && val[3].sosta === true,
       "pausa di 150 ms: il giro di prima tiene il suo tempo, e `sosta` va al giro dopo → " + JSON.stringify(val.map((g) => [g.n, g.cnt, !!g.sosta])));
    await b.chiudi();
  }
  {
    /* una pausa lunga, la ripresa, e un doppio tocco prima che l'auto chiuda
       il giro: quel giro contiene la pausa lunga, e la pausa corta non gliela
       toglie */
    const b = await banco({ variante: "4.14", giri: 0, fase: 0 });
    b.s.stato("run"); b.avanza(1000);
    b.passa(1, 2000); b.passa(1, 6100);
    b.avanza(8000); b.s.stato("pause"); b.avanza(3000); b.s.stato("run");
    b.passa(1, 300);                                   // il giro a cavallo della pausa lunga
    b.avanza(700); b.s.stato("pause"); b.avanza(200); b.s.stato("run");
    b.avanza(2000);
    b.passa(1, 2000); b.avanza(3500);
    const val = b.validi();
    ok(val.length === 4 && val[2].sosta === true && val[2].cnt > 500 && !val[3].sosta,
       "pausa di 3 s, ripresa, doppio tocco: il giro a cavallo della pausa lunga porta `sosta` (" + (val[2] && val[2].cnt) + " conteggi), quello dopo no → " +
       JSON.stringify(val.map((g) => [g.n, g.cnt, !!g.sosta])));
    await b.chiudi();
  }
  for (const [v, pa] of VARIANTI) {
    /* due pause lunghe dentro lo stesso giro: il giro arriva nella tolleranza
       della seconda (col dongle 4.15, trattenuto: contato dal tempo nuovo), e
       contiene la prima */
    const b = await banco({ variante: v, pa, giri: 0, fase: 0 });
    b.s.stato("run"); b.avanza(1000);
    b.passa(1, 2000); b.passa(1, 6100);
    b.avanza(8000); b.s.stato("pause"); b.avanza(3000); b.s.stato("run");
    b.passa(1, 300);
    b.avanza(700); b.s.stato("pause"); b.avanza(3000); b.s.stato("run");
    b.avanza(1500);
    b.passa(1, 2000); b.avanza(3500);
    b.passa(1, 500); b.avanza(2000);
    const val = b.validi();
    ok(val.length === 5 && val[2].sosta === true && val[3].sosta === true && !val[4].sosta && b.contati() === 5,
       nomeV(v, pa) + ": due pause dentro lo stesso giro: il giro arrivato nella tolleranza della seconda porta `sosta` (contiene la prima), quello dopo anche (contiene la seconda), il terzo no → " +
       JSON.stringify(val.map((g) => [g.n, g.cnt, !!g.sosta, !!g.trattenuto])));
    await b.chiudi();
  }

  console.log("\n== LA PISTA FINTA: IL PRIMO GIRO DOPO LA RIPRESA CONTIENE LA SOSTA ==");
  {
    /* due auto: la 1 gira da prima della pausa, la 2 si accende dopo la ripresa */
    const b = await banco({ variante: "4.15", auto: [{ id: 1, giri: 2 }] });
    b.s.stato("run"); b.avanza(4200);
    b.passa(1, 0); b.avanza(4000);                 // giro 3, 4 s prima della pausa
    b.s.stato("pause"); b.avanza(20000);           // 20 s di pausa
    b.s.stato("run");
    b.pista.auto(2, {});                            // un controller acceso adesso
    b.passa(1, 1000); b.passa(2, 1200); b.avanza(3000);
    b.passa(1, 3000); b.passa(2, 3200); b.avanza(5000);
    const g1 = b.validi(1), g2 = b.validi(2);
    ok(g1.length === 3 && g1[1].sosta === true && !g1[0].sosta && !g1[2].sosta,
       "auto 1: il primo giro dopo la ripresa porta `sosta`, quello dopo no → " + JSON.stringify(g1.map((g) => [g.n, g.cnt, !!g.sosta])));
    ok(g1[1].cnt > 2400 && g1[2].cnt > 480 && g1[2].cnt < 510,
       "e i conteggi restano quelli arrivati: " + g1[1].cnt + " (4 s di giro + 20 s di pausa + 1 s) poi " + g1[2].cnt + " (5 s)");
    ok(g2.length >= 1 && g2.every((g) => !g.sosta), "auto 2, comparsa dopo la ripresa: i suoi giri non hanno la sosta → " + JSON.stringify(g2.map((g) => [g.n, g.cnt, !!g.sosta])));
    /* Pausa e Riprendi ripetuti: ogni ripresa segna il giro dopo */
    b.s.stato("pause"); b.avanza(2000); b.s.stato("run"); b.avanza(200);
    b.s.stato("pause"); b.avanza(2000); b.s.stato("run");
    b.passa(1, 800); b.avanza(2500); b.passa(1, 0); b.avanza(1500);
    const g = b.validi(1);
    ok(g.length === 5 && g[3].sosta === true && !g[4].sosta, "due pause di fila: il primo giro dopo ha la sosta, una volta; poi di nuovo un tempo vero");
    await b.chiudi();
  }

  console.log("\n== LA PISTA FINTA: IL PRIMO DATO DOPO IL VIA, E I DATI VECCHI ==");
  for (const v of ["4.14", "4.15"]) {
    /* le interrogazioni dell'auto perse per 1,4 s dopo il verde: il primo dato
       porta già il giro fatto dopo il verde */
    let verde = 0;
    const b = await banco({ variante: v, giri: 7, perse: (id, t) => verde && t >= verde && t < verde + 1400 });
    b.s.stato("run"); b.avanza(2000);
    b.s.stato("stop"); b.avanza(2500);
    verde = b.K.ora; b.s.stato("run");
    b.passa(1, 700); b.avanza(3000);
    const val = b.validi();
    ok(val.length === 1 && val[0].dopoZero === true && b.contati() === 1 && b.dati.some((e) => e.nuovoRif && e.base === 0 && e.giro),
       "dongle " + v + ": il primo dato arriva 1,4 s dopo il verde e porta già 1 giro da " + (val[0] && val[0].cnt) + " conteggi: è il giro fatto dopo il verde, e conta (`dopoZero`)");
    await b.chiudi();
  }
  {
    /* dati vecchi dopo il verde: il numero di prima, ripetuto, non è un giro */
    const K = FINTO.orologio(6e8);
    const s = new OX.Sessione({});
    const ev = [];
    s.on("auto", (e) => ev.push(e));
    await s.apri({ async open() {}, async close() {}, async setSignals() {}, getInfo() { return {}; },
                   writable: { getWriter: () => ({ async write() {}, releaseLock() {} }) }, readable: new ReadableStream({ start() {} }) });
    s._ricevi([4, 15, 0, 0, 0]);
    const arriva = (o) => s._ricevi(rec(Object.assign({ id: 1 }, o)));
    s.stato("run"); K.avanza(300); arriva({ laps: 0 }); K.avanza(5000);
    for (let k = 1; k <= 7; k++) { arriva({ laps: k, cnt: 400 }); K.avanza(1000); }
    s.stato("stop"); K.avanza(3000); arriva({ laps: 7, cnt: 0 });
    s.stato("run");
    const n0 = ev.length;
    K.avanza(20); arriva({ laps: 7, cnt: 0 });          // era già in viaggio
    K.avanza(300); arriva({ laps: 7, cnt: 0 });         // e ancora (il controller non ha ancora il verde)
    K.avanza(300); arriva({ laps: 7, cnt: 0 });
    ok(ev.slice(n0).every((e) => !e.giro) && ev[ev.length - 1].contati - ev[ev.length - 1].base === 0 || ev.slice(n0).every((e) => !e.giro),
       "dopo il verde il numero di prima (7), ripetuto tre volte: nessun giro");
    K.avanza(300); arriva({ laps: 0, cnt: 0 });
    K.avanza(900); arriva({ laps: 1, cnt: 150 });
    const ultimi = ev.slice(n0);
    ok(ultimi.filter((e) => e.giro).length === 1 && ultimi[ultimi.length - 1].giro.n === 1 && ultimi[ultimi.length - 1].contati === 1,
       "poi cala a 0 (nuovo punto di partenza) e il giro 1 conta, una volta");
    /* il primo dato dopo il verde ha già 1 giro, ma arriva SUBITO (o con un
       tempo che non può essere di dopo il verde): è un dato di prima */
    s.stato("stop"); K.avanza(3000); arriva({ laps: 1, cnt: 0 });
    s.stato("run"); K.avanza(50); arriva({ laps: 1, cnt: 150 });
    ok(!ev[ev.length - 1].giro && ev[ev.length - 1].nuovoRif && ev[ev.length - 1].base === 1, "un «1 giro» arrivato 50 ms dopo il verde è il numero di prima: punto di partenza, nessun giro");
    s.stato("stop"); K.avanza(3000);
    s.stato("run"); K.avanza(1500); arriva({ laps: 1, cnt: 900 });
    ok(!ev[ev.length - 1].giro, "e nemmeno un «1 giro» da 9 s arrivato 1,5 s dopo il verde (non può essere di dopo il verde)");
    s.stato("stop"); K.avanza(3000);
    s.stato("run"); K.avanza(1500); arriva({ laps: 2, cnt: 120 });
    ok(!ev[ev.length - 1].giro, "né un primo dato con 2 giri: solo il caso certo conta");
    K.ripristina(); s._fermaTimer();
  }
}

/* ---- la sessione, con una porta e un orologio finti ---- */
(async () => {
  console.log("\n== LA SESSIONE ==");
  let ora = 1000000;
  const DateNow = Date.now;
  Date.now = () => ora;
  const scritti = [], segnali = [];
  let ctl = null;
  const porta = {
    async open() {}, async close() {},
    async setSignals(s) { segnali.push(s); },
    getInfo() { return { usbVendorId: 0x1fee, usbProductId: 0x0002 }; },
    writable: { getWriter: () => ({ async write(b) { scritti.push([...b]); }, releaseLock() {} }) },
    readable: new ReadableStream({ start(c) { ctl = c; } })
  };
  const s = new OX.Sessione({});
  const auto = [], fasi = [];
  s.on("auto", e => auto.push(e));
  s.on("fase", p => fasi.push(p));
  const giro = () => auto.length ? auto[auto.length - 1].giro : null;
  const tick = () => new Promise(r => setTimeout(r, 5));          // le scritture partono in fila, un attimo dopo
  const arriva = async (b) => { ctl.enqueue(new Uint8Array(b)); await tick(); };
  /* Un cambio di stato, col frame che parte subito (la pompa ne manda uno ogni
     50 ms, e l'orologio qui è fermo). */
  const stato = async (k) => { s.lastTxAt = 0; s.stato(k); await tick(); };

  await s.apri(porta);
  ok(segnali.length && segnali[0].dataTerminalReady === true, "DTR alzato all'apertura");
  ok(hex(scritti[0]) === "06 06 06 06", "primo messaggio: quattro 0x06");
  await arriva([4, 15, 0, 0, 0]);
  ok((await s.esito) === "synced" && s.ver === "4.15", "versione → agganciato, 4.15");
  ok(hex(scritti[1]) === "6f ff 00 00 00 00 00 00 00 00 00", "poi il frame di aggancio: " + hex(scritti[1]));

  await stato("run");
  ok(scritti[scritti.length - 1][0] === 0x63, "Avvia: frame di gara, coi giri in pit-lane non contati (63)");
  await arriva(rec({ id: 2, laps: 0 }));
  ok(auto[0].nuovoRif && auto[0].contati === 0 && giro() === null, "il primo dato fa da punto di partenza, non è un giro");
  await arriva(rec({ id: 2, laps: 1, cnt: 4000 }));
  ok(giro() && giro().why === null && giro().n === 1 && auto[auto.length - 1].contati === 1, "giro 1 contato");

  ora += 1000; await stato("stop");
  ora += 300;
  await arriva(rec({ id: 2, laps: 2, cnt: 3900 }));
  ok(giro().why === null, "giro arrivato 0,3 s dopo lo Stop: dentro la tolleranza, conta");
  ora += 500;
  await arriva(rec({ id: 2, laps: 3, cnt: 3900 }));
  ok(giro().why === "Stop" && auto[auto.length - 1].contati === 2, "giro arrivato 0,8 s dopo lo Stop: scartato");

  let nuova = 0; s.on("nuovagara", () => nuova++);
  ora += 1000; await stato("run");
  ok(nuova === 1, "Avvia dopo Stop: il dongle azzera, e il modulo lo dice");
  await arriva(rec({ id: 2, laps: 0 }));
  ok(auto[auto.length - 1].nuovoRif && auto[auto.length - 1].contati === 0, "e si riparte da zero");
  await arriva(rec({ id: 2, laps: 1, cnt: 4100 }));

  /* La tolleranza dopo la Pausa è di 1 s (era 0,6 come dopo lo Stop): in pausa il
     controller continua a contare, e un passaggio di poco prima arriva fino a
     0,9 s dopo. */
  ora += 1000; await stato("pause");
  ora += 1100;
  await arriva(rec({ id: 2, laps: 2, cnt: 9000 }));
  ok(giro().why === "Pause", "giro arrivato 1,1 s dopo la Pausa: scartato");
  ora += 100; await stato("run");
  ora += 50;
  await arriva(rec({ id: 2, laps: 3, cnt: 9500 }));
  ok(giro().why === "Resume", "giro fatto in pausa e consegnato alla ripresa: scartato");
  ora += 2000;
  await arriva(rec({ id: 2, laps: 4, cnt: 4200 }));
  ok(giro().why === null && auto[auto.length - 1].contati === 2 && auto[auto.length - 1].scartati === 2,
     "poi si conta di nuovo: 2 validi, 2 scartati");

  ora += 1000; await stato("stop");
  ora += 1000;
  const primaLibera = scritti.length;
  await stato("free");
  ok(scritti[primaLibera][0] === 0x65 && scritti[primaLibera][1] === 0xff, "gara libera da Stop: prima pace car a FFh");
  ora += 700; s.lastTxAt = 0; s.pump(); await tick();
  ok(scritti[scritti.length - 1][0] === 0x6f, "e dopo 0,6 s gara libera");

  /* subito(): uno stato cambiato a meno di 40 ms dall'ultimo frame aspetta il
     giro della pompa, che a pagina nascosta il browser rallenta. La pausa
     automatica della gara a manche lo manda adesso. */
  console.log("\n== SUBITO: LO STATO ADESSO, SENZA ASPETTARE LA POMPA ==");
  ora += 1000; s.lastTxAt = ora - 10;                 // l'ultimo frame, 10 ms fa
  const primaP = scritti.length;
  s.stato("pause"); await tick();
  ok(scritti.length === primaP, "Pausa 10 ms dopo un frame: la pompa la tiene per il suo giro");
  ok(s.subito() === true, "subito() la manda");
  await tick();
  const fp = scritti[scritti.length - 1];
  ok(scritti.length === primaP + 1 && fp[0] === 0x64 && fp[3] === 0 && fp[5] === 0, "un frame solo, Pausa (64), senza comandi: " + hex(fp));
  ok(s.dirty === true, "e la pompa lo ripete al suo giro, coi comandi in coda");
  ora += 60; s.pump(); await tick();
  ok(scritti.length === primaP + 2 && scritti[scritti.length - 1][0] === 0x64 && !s.dirty, "ripetuto, e poi basta");
  ok(s.subito() === false, "subito() senza niente di nuovo da mandare: niente");

  ora += 1000; await stato("run");
  const fermate = await s.chiudi();
  ok(fermate && scritti[scritti.length - 1][0] === 0x61, "chiudere durante una gara manda prima uno Stop");
  ok(fasi[fasi.length - 1] === "idle" && !s.connesso, "e la sessione si chiude");

  /* ---- letture spezzate ----
   * Il dongle manda messaggi interi (versione da 5 byte, dati da 13 o 26), ma il
   * browser non promette di consegnarli interi: una lettura può finire a metà di
   * un messaggio, e la successiva cominciare dal resto. Dopo una gara gli ultimi
   * tre byte dei dati di ogni auto sono il tempo di gara del dongle, in centesimi
   * (dopo lo Stop: il tempo di gara allo Stop), e per una gara fra 2,56 e 41 s il
   * penultimo vale da 1 a 15. Spezzati gli ultimi due byte, «05 DC» da soli
   * avevano la forma della versione di un dongle NON attivato. */
  console.log("\n== LETTURE SPEZZATE: IL BROWSER NON RISPETTA I CONFINI DEI MESSAGGI ==");
  const porta2 = () => {
    const p = { scritti: [], ctl: null };
    p.porta = {
      async open() {}, async close() {}, async setSignals() {},
      getInfo() { return { usbVendorId: 0x1fee, usbProductId: 0x0002 }; },
      writable: { getWriter: () => ({ async write(b) { p.scritti.push([...b]); }, releaseLock() {} }) },
      readable: new ReadableStream({ start(c) { p.ctl = c; } })
    };
    p.arriva = async (b) => { p.ctl.enqueue(new Uint8Array(b)); await tick(); };
    return p;
  };
  /* Dati di un'auto con il tempo di gara del dongle in coda, come dopo uno Stop. */
  const recT = (o, cs) => { const r = rec(o); r[10] = (cs >> 16) & 255; r[11] = (cs >> 8) & 255; r[12] = cs & 255; return r; };
  const p2 = porta2(), s2 = new OX.Sessione({}), auto2 = [], fasi2 = [];
  s2.on("auto", e => auto2.push(e));
  s2.on("fase", f => fasi2.push(f));
  await s2.apri(p2.porta);
  await p2.arriva([0x04, 0x0f]);
  ok(s2.fase === "version", "«04 0F» da solo non vuol dire ancora «non attivato»: può essere metà della versione");
  await p2.arriva([0x00, 0x00, 0x00]);
  ok(s2.fase === "synced" && s2.ver === "4.15" && !fasi2.includes("notact"), "col resto («00 00 00») è la versione 4.15: agganciato");
  s2.lastTxAt = 0; s2.stato("run"); await tick();
  await p2.arriva(recT({ id: 2, laps: 0 }, 0));
  await p2.arriva(recT({ id: 2, laps: 1, cnt: 4000 }, 1000));
  ora += 5000; s2.lastTxAt = 0; s2.stato("stop"); await tick();
  const dopoStop = recT({ id: 2, laps: 1, cnt: 4000 }, 1500);      // gara fermata a 15,00 s: … 00 05 DC
  ok(dopoStop[11] === 0x05, "dopo lo Stop il penultimo byte dei dati vale 05");
  const primaDi = auto2.length;
  await p2.arriva(dopoStop.slice(0, 11));
  await p2.arriva(dopoStop.slice(11));
  ok(s2.fase === "synced", "13 byte arrivati come 11 + 2: il dongle resta agganciato, niente «non attivato» (fase: " + s2.fase + ")");
  ok(auto2.length === primaDi + 1 && auto2[auto2.length - 1].d.id === 2 && auto2[auto2.length - 1].d.raceT === 1500,
     "e i due pezzi tornano un dato solo, con l'ID e il tempo giusti");
  const due = [...recT({ id: 3, laps: 0 }, 1500), ...recT({ id: 4, laps: 0 }, 1500)];
  await p2.arriva(due.slice(0, 5)); await p2.arriva(due.slice(5, 20)); await p2.arriva(due.slice(20));
  ok(auto2.slice(-2).map(e => e.d.id).join() === "3,4", "26 byte in tre pezzi (5 + 15 + 6): due auto, 3 e 4");
  await p2.arriva([...recT({ id: 5, laps: 0 }, 0), ...recT({ id: 6, laps: 0 }, 0), ...recT({ id: 7, laps: 0 }, 0)]);
  ok(auto2.slice(-3).map(e => e.d.id).join() === "5,6,7", "tre messaggi arrivati attaccati: tre auto");
  s2.lastTxAt = 0; s2.stato("pause"); await tick();
  ok(p2.scritti[p2.scritti.length - 1][0] === 0x64, "e i comandi continuano a partire: Pausa → 64");
  /* In Stop e in Pausa il controller frena e nel byte 7 manda 80h (potenza 0). */
  const log2 = []; s2.on("log", l => log2.push(l));
  ora += 500;
  await p2.arriva(recT({ id: 2, laps: 1, trig: 0xa8 }, 1500));
  ok(!log2.some(l => l === "logNotHalted"), "potenza dopo 0,5 s dalla Pausa: il controller può non aver ancora ricevuto lo stato");
  ora += 1200;
  await p2.arriva(recT({ id: 3, laps: 0, trig: 0x80 }, 1500));
  await p2.arriva(recT({ id: 2, laps: 1, trig: 0xa8 }, 1500));
  await p2.arriva(recT({ id: 2, laps: 1, trig: 0xa8 }, 1500));
  ok(log2.filter(l => l === "logNotHalted").length === 1,
     "dopo 1,5 s il controller 2 manda ancora potenza: una riga nel registro (non sta fermando l'auto), una volta sola");
  await p2.arriva([0x05, 0xdc]);
  await p2.arriva([..."ACTIVENOT"].map(c => c.charCodeAt(0)));
  ok(s2.fase === "synced", "dopo l'aggancio anche un «05 DC» isolato o un ACTIVENOT non lo staccano: si annotano e basta");
  await p2.arriva(recT({ id: 9, laps: 0 }, 0));
  ok(auto2[auto2.length - 1].d.id === 9, "e il dato dopo si legge di nuovo");
  await s2.chiudi();

  /* Il dongle non attivato manda ACTIVENOT all'apertura e poi due byte di
     versione: senza l'ACTIVENOT, i due byte bastano, ma solo se non arriva altro. */
  const p3 = porta2(), s3 = new OX.Sessione({});
  await s3.apri(p3.porta);
  await p3.arriva([0x04, 0x0f]);
  await new Promise(r => setTimeout(r, OX.T.VER_TIMEOUT_MS + 100));
  ok(s3.fase === "notact", "«04 0F» e poi più niente: dongle non attivato (fase: " + s3.fase + ")");
  await s3.chiudi();

  /* ---- dongle staccato ----
   * La porta caduta da sola si viene a sapere da due strade: la lettura in corso
   * rifiutata e l'evento `disconnect` del browser. Arrivano tutte e due, in un
   * ordine che non è promesso, e la seconda può cadere mentre la prima sta ancora
   * aspettando la close() della porta: la sessione si chiude una volta sola. */
  console.log("\n== DONGLE STACCATO: DUE STRADE, UNA CHIUSURA SOLA ==");
  const ascoltiS = {};
  globalThis.window = { addEventListener() {} };
  globalThis.Seriale = { on(ev, fn) { (ascoltiS[ev] = ascoltiS[ev] || []).push(fn); } };
  const portaCheCade = () => {
    const p = { chiuse: 0, ctl: null, persa: false };
    const flusso = new ReadableStream({ start(c) { p.ctl = c; } });
    p.porta = {
      async open() {}, async setSignals() {},
      async close() { p.chiuse++; await new Promise(r => setTimeout(r, 5)); },
      getInfo() { return { usbVendorId: 0x1fee, usbProductId: 0x0002 }; },
      writable: { getWriter: () => ({ async write() {}, releaseLock() {} }) },
      get readable() { return p.persa ? null : flusso; }
    };
    /* come il browser: la lettura in corso rifiutata e `readable` nullo… */
    p.rifiuta = () => { p.persa = true; try { p.ctl.error(new Error("The device has been lost.")); } catch (e) {} };
    /* …e l'evento */
    p.evento = () => { p.persa = true; (ascoltiS.disconnect || []).forEach(f => f(p.porta)); };
    return p;
  };
  const staccato = async (nome, come) => {
    const p = portaCheCade(), s = new OX.Sessione({}), chiuse = [], righe = [];
    s.on("chiusa", c => chiuse.push(c)); s.on("log", l => righe.push(l));
    await s.apri(p.porta);
    await come(p);
    await new Promise(r => setTimeout(r, 40));
    ok(chiuse.length === 1 && chiuse[0].persa === true && !s.connesso && s.porta === null,
       nome + ": la sessione si chiude da sola, una volta, e dice che la porta è caduta (chiusa × " + chiuse.length + ")");
    const perse = righe.filter(l => l === "logLost").length;
    ok(perse === 1 && p.chiuse === 1, nome + ": una riga sola nel registro e una close() sola (righe " + perse + ", close " + p.chiuse + ")");
  };
  await staccato("lettura rifiutata, poi l'evento mentre la porta si chiude", async p => { p.rifiuta(); await new Promise(r => setTimeout(r, 2)); p.evento(); });
  await staccato("l'evento, poi la lettura rifiutata", async p => { p.evento(); p.rifiuta(); });
  await staccato("solo l'evento (la lettura resta in attesa)", async p => { p.evento(); });
  await staccato("solo la lettura rifiutata", async p => { p.rifiuta(); });
  delete globalThis.window; delete globalThis.Seriale;

  await pistaFinta();

  Date.now = DateNow;
  console.log(fail ? `\n❌ ${fail} su ${n} controlli falliti` : `\n✅ ${n} controlli, tutto ok`);
  process.exit(fail ? 1 : 0);
})();

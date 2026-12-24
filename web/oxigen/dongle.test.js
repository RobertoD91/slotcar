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

  ora += 1000; await stato("pause");
  ora += 700;
  await arriva(rec({ id: 2, laps: 2, cnt: 9000 }));
  ok(giro().why === "Pause", "giro in pausa: scartato");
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

  ora += 1000; await stato("run");
  const fermate = await s.chiudi();
  ok(fermate && scritti[scritti.length - 1][0] === 0x61, "chiudere durante una gara manda prima uno Stop");
  ok(fasi[fasi.length - 1] === "idle" && !s.connesso, "e la sessione si chiude");

  Date.now = DateNow;
  console.log(fail ? `\n❌ ${fail} su ${n} controlli falliti` : `\n✅ ${n} controlli, tutto ok`);
  process.exit(fail ? 1 : 0);
})();

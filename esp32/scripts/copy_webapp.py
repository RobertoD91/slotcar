# Copia il Cronometro web dentro esp32/data/, da cui PlatformIO costruisce
# l'immagine LittleFS che il firmware serve.
#
# ⭐ PERCHE' ESISTE QUESTO SCRIPT
#
# Prima l'ESP32 serviva `src/web_index.h`: una COPIA A MANO dell'app, 174 righe
# incollate dentro il firmware. E' invecchiata come invecchiano tutte le copie a
# mano — quando l'abbiamo tolta aveva ancora la vecchia tavolozza rossa, un suo
# dizionario a 5 lingue e il cronometro che scorreva da solo, cioe' proprio
# l'antipattern che avevamo appena eliminato dall'app vera. Nessuno l'aveva
# toccata in mesi perche' nessuno si ricordava che esistesse.
#
# Questo script NON e' una copia a mano: e' un passo di build, deterministico,
# che gira ad ogni `pio run`. La sorgente resta una sola — `web/` — e il
# firmware ne riceve un artefatto. Non c'e' niente da tenere allineato.
#
# ⚠️ La struttura delle cartelle si RISPETTA (web/cronometro/ resta
# data/cronometro/, ui.css resta accanto): cosi' i percorsi relativi dentro
# index.html — `../ui.css`, `../tema.js`, `../ds200-ds300/ds200.js` — funzionano
# senza riscrivere una riga. Appiattire l'albero avrebbe voluto dire riscrivere
# i percorsi, cioe' reintrodurre una trasformazione da mantenere.
import os
import shutil

# ⚠️ PlatformIO NON esegue questo file come uno script normale: lo passa a SCons,
# che fa `exec(compile(...))` — e lì **`__file__` non esiste**. Il primo tentativo
# usava `os.path.abspath(__file__)` e la build è morta con un NameError, mentre il
# controllo in CI (che lo lanciava con `runpy`, dove `__file__` c'è) passava
# tranquillo: validava un percorso di esecuzione diverso da quello vero.
# Quindi: sotto PlatformIO si chiede a lui dov'è il progetto; lanciato a mano si
# ricade su `__file__`, che in quel caso c'è.
try:
    Import("env")  # noqa: F821  (lo inietta SCons)
    ESP32 = env["PROJECT_DIR"]  # noqa: F821
except NameError:
    ESP32 = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WEB = os.path.join(os.path.dirname(ESP32), "web")
DATA = os.path.join(ESP32, "data")

# Solo quello che serve al cronometro. Il resto del sito (i debugger oXigen, la
# guida, l'installer) non c'entra niente con un ponte per il DS200.
# `seriale.js` e `oxigen/` li carica index.html per il sistema oXigen: dal ponte
# (http, non un'origine sicura) quel sistema resta spento perché il browser non
# dà né Web Serial né WebUSB, ma i file devono esserci, o la pagina chiede file
# che non esistono.
# `aggiorna.js` è la fascia «Nuova versione disponibile» di tutte le pagine: sul
# ponte non si accende (non c'è un version.json da confrontare), ma index.html
# lo carica.
FILE = ["ui.css", "tema.js", "seriale.js", "aggiorna.js"]
CARTELLE = [
    ("cronometro", None),
    # il decoder dei frame: index.html lo carica da ../ds200-ds300/
    ("ds200-ds300", ["ds200.js"]),
    # il protocollo del dongle e i testi oXigen: index.html li carica da ../oxigen/
    ("oxigen", ["dongle.js", "testi.js"]),
]
# `sw.js`: la cache-first non ha senso su LittleFS — la pagina la serve un
# dispositivo che hai in mano, e su origine non sicura un service worker non si
# registra nemmeno. I test (`race.test.js`, `manche.test.js`, ogni `*.test.js`):
# girano da riga di comando, non sul dispositivo.
SALTA = {"sw.js"}

# ⭐ I FILE SI COPIANO ALLEGGERITI: senza commenti e senza rientri.
#
# La partizione LittleFS di huge_app.csv e' 0xE0000 = 896 KB, cioe' 224 blocchi
# da 4 KB, e ogni file occupa blocchi interi. Con le due viste del cronometro
# (0.11.0) le pagine sono arrivate a 839 KB: non entravano piu' (provato
# costruendo l'immagine con la stessa libreria del dispositivo: la 0.10.3, 775
# KB, occupava 219 blocchi su 224; la 0.11.0 finiva lo spazio), e `pio run -t
# buildfs` sarebbe fallito. Piu' di meta' di quei byte sono COMMENTI: il
# perche' di ogni regola sta scritto accanto al codice, ed e' giusto che resti
# li', in `web/`. Sul dispositivo non li legge nessuno.
#
# Quindi qui i .js e i .css perdono i commenti, i rientri e le righe vuote, e
# nient'altro: nessun nome cambia, nessuna riga di codice si sposta rispetto
# alle altre. La sorgente resta una sola, `web/`, e questo resta un passo di
# build deterministico: niente da tenere allineato a mano.
#
# ⚠️ Togliere i commenti da un file JavaScript senza un analizzatore vero e'
# delicato: `//` e `/*` compaiono anche dentro le stringhe ("https://...") e
# dentro le espressioni regolari. Le regole, prudenti:
#   - stringhe ('...' e "...") ed espressioni regolari si copiano come sono;
#   - un commento su una riga sola diventa uno spazio, uno su piu' righe un a
#     capo (per JavaScript un commento che contiene un a capo VALE un a capo,
#     e conta per il punto e virgola automatico);
#   - al primo dubbio (un accento grave nel codice, cioe' una stringa che puo'
#     andare a capo; una stringa o un commento che non si chiude) il file si
#     copia INTERO, com'e', e lo si dice.
# Nei CSS un commento si toglie solo se sta a inizio o a fine riga: in mezzo a
# una riga separa due pezzi senza essere uno spazio, e toglierlo li cambierebbe.
#
# Che il risultato sia lo stesso codice lo controlla `tools/check-ponte.js`
# (gli stessi token, uno per uno, con un analizzatore vero) e che la pagina
# cosi' servita funzioni `tools/test-ponte-pagine.js`: tutti e due nella CI.
_PRIMA_DI_UNA_REGEX = set("(,=:[!&|?{};+-*%<>~^")
_PAROLE_PRIMA_DI_UNA_REGEX = {
    "return", "typeof", "instanceof", "in", "of", "new", "delete", "void",
    "throw", "case", "do", "else", "yield", "await",
}


def _righe(pezzi):
    out = []
    for r in "".join(pezzi).split("\n"):
        r = r.strip()
        if r:
            out.append(r)
    return "\n".join(out) + "\n"


def _fine_stringa(s, i):
    """L'indice dopo la stringa che comincia in s[i], o -1 se non si chiude
    sulla sua riga."""
    c = s[i]
    j = i + 1
    n = len(s)
    while j < n and s[j] != c:
        if s[j] == "\\":
            j += 1
        elif s[j] == "\n":
            return -1
        j += 1
    return j + 1 if j < n else -1


def leggero_js(s):
    """Il file senza commenti, rientri e righe vuote; None al primo dubbio."""
    out = []
    i = 0
    n = len(s)
    ultimo = ""  # l'ultima cosa che conta: un segno, "w" + una parola, "s", "r"
    while i < n:
        c = s[i]
        if c == '"' or c == "'":
            j = _fine_stringa(s, i)
            if j < 0:
                return None
            out.append(s[i:j])
            i = j
            ultimo = "s"
        elif c == "`":
            return None
        elif c == "/" and s[i + 1:i + 2] == "/":
            j = s.find("\n", i)
            i = n if j < 0 else j
        elif c == "/" and s[i + 1:i + 2] == "*":
            j = s.find("*/", i + 2)
            if j < 0:
                return None
            out.append("\n" if "\n" in s[i:j] else " ")
            i = j + 2
        elif c == "/":
            # divisione o espressione regolare? Lo dice quello che c'e' prima.
            regex = (
                ultimo == ""
                or (len(ultimo) == 1 and ultimo in _PRIMA_DI_UNA_REGEX)
                or (ultimo[:1] == "w" and ultimo[1:] in _PAROLE_PRIMA_DI_UNA_REGEX)
            )
            if not regex:
                out.append(c)
                i += 1
                ultimo = "/"
                continue
            j = i + 1
            classe = False
            while j < n:
                ch = s[j]
                if ch == "\\":
                    j += 2
                    continue
                if ch == "\n":
                    return None
                if ch == "[":
                    classe = True
                elif ch == "]":
                    classe = False
                elif ch == "/" and not classe:
                    break
                j += 1
            if j >= n:
                return None
            j += 1
            while j < n and (s[j].isalnum() or s[j] in "_$"):
                j += 1
            out.append(s[i:j])
            i = j
            ultimo = "r"
        elif c.isalnum() or c == "_" or c == "$":
            j = i
            while j < n and (s[j].isalnum() or s[j] in "_$"):
                j += 1
            out.append(s[i:j])
            ultimo = "w" + s[i:j]
            i = j
        elif c.isspace():
            out.append(c)
            i += 1
        else:
            out.append(c)
            i += 1
            ultimo = c
    return _righe(out)


def leggero_css(s):
    """Il foglio senza i commenti a inizio o a fine riga, senza rientri e senza
    righe vuote; None al primo dubbio."""
    out = []
    i = 0
    n = len(s)
    inizio_riga = True
    while i < n:
        c = s[i]
        if c == '"' or c == "'":
            j = _fine_stringa(s, i)
            if j < 0:
                return None
            out.append(s[i:j])
            i = j
            inizio_riga = False
        elif c == "/" and s[i + 1:i + 2] == "*":
            j = s.find("*/", i + 2)
            if j < 0:
                return None
            k = s.find("\n", j + 2)
            k = n if k < 0 else k
            fine_riga = s[j + 2:k].strip() == ""
            if inizio_riga or fine_riga:
                i = j + 2  # via: resta l'a capo che c'era
            else:
                out.append(s[i:j + 2])  # in mezzo a una riga: resta com'e'
                i = j + 2
        else:
            out.append(c)
            i += 1
            if c == "\n":
                inizio_riga = True
            elif not c.isspace():
                inizio_riga = False
    return _righe(out)


_LEGGERI = {".js": leggero_js, ".css": leggero_css}
_interi = []


def copia_file(src, dest):
    """Copia un file; i .js e i .css alleggeriti, gli altri come sono."""
    leggero = _LEGGERI.get(os.path.splitext(src)[1])
    if leggero is not None:
        with open(src, "r", encoding="utf-8", newline="") as h:
            testo = h.read()
        nuovo = leggero(testo)
        if nuovo is not None:
            with open(dest, "w", encoding="utf-8", newline="") as h:
                h.write(nuovo)
            return
        _interi.append(os.path.relpath(src, WEB))
    shutil.copy2(src, dest)


# LittleFS: blocchi da 4 KB, un file occupa blocchi interi (8 byte di ogni
# blocco sono suoi), ogni cartella due blocchi. Con questi conti la 0.10.3
# dava 219 blocchi, e l'immagine vera ne occupava 219.
_BLOCCO = 4096
_BLOCCHI = 0xE0000 // _BLOCCO


def blocchi_littlefs():
    usati = 0
    for r, _, fs in os.walk(DATA):
        usati += 2
        for f in fs:
            usati += -(-os.path.getsize(os.path.join(r, f)) // (_BLOCCO - 8))
    return usati


def copia():
    if os.path.isdir(DATA):
        shutil.rmtree(DATA)
    os.makedirs(DATA)

    n = 0
    for f in FILE:
        src = os.path.join(WEB, f)
        if not os.path.isfile(src):
            raise SystemExit("copy_webapp: manca %s" % src)
        copia_file(src, os.path.join(DATA, f))
        n += 1

    for nome, soltanto in CARTELLE:
        src = os.path.join(WEB, nome)
        if not os.path.isdir(src):
            raise SystemExit("copy_webapp: manca la cartella %s" % src)
        for radice, _, files in os.walk(src):
            for f in files:
                if f in SALTA or f.endswith(".test.js"):
                    continue
                if soltanto is not None and f not in soltanto:
                    continue
                pieno = os.path.join(radice, f)
                rel = os.path.relpath(pieno, WEB)
                dest = os.path.join(DATA, rel)
                os.makedirs(os.path.dirname(dest), exist_ok=True)
                copia_file(pieno, dest)
                n += 1

    peso = sum(
        os.path.getsize(os.path.join(r, f))
        for r, _, fs in os.walk(DATA)
        for f in fs
    )
    usati = blocchi_littlefs()
    print("copy_webapp: %d file, %.0f KB -> esp32/data/ (alleggeriti: senza commenti; "
          "%d blocchi LittleFS su %d)" % (n, peso / 1024.0, usati, _BLOCCHI))
    for f in _interi:
        print("copy_webapp: ⚠ %s copiato intero (non so togliergli i commenti senza rischi)" % f)
    # La partizione LittleFS di huge_app.csv e' 0xE0000 = 896 KB. Se l'app
    # cresce fino a non entrarci, meglio saperlo qui, con un errore che si
    # legge, che davanti a un `buildfs` o a un `uploadfs` che fallisce a meta'.
    if usati > _BLOCCHI:
        raise SystemExit(
            "copy_webapp: le pagine non entrano nella partizione LittleFS "
            "(%d blocchi su %d): vedi «I FILE SI COPIANO ALLEGGERITI» in questo file"
            % (usati, _BLOCCHI))
    if usati > _BLOCCHI * 0.9:
        print("copy_webapp: ⚠ vicino al limite della partizione (896 KB)")


copia()

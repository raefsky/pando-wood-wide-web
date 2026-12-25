"""Pando, i promemoria.

Regole:
- al massimo due cenni per scadenza: uno quando si avvicina, uno quando è vicina;
- niente cenni per le scadenze già passate, niente contatori, niente rosso;
- niente finestre la sera tardi e la notte;
- dalla finestrella si può spostare la scadenza con un gesto e una riga di motivo.

Le finestrelle sono quelle di macOS (AppleScript): non serve installare niente.
Su Linux le mostra zenity (vedi linux.py).
"""

import json
import os
import subprocess
import sys
from datetime import date, datetime, timedelta

SU_LINUX = sys.platform.startswith("linux")
if SU_LINUX:
    import linux

GIORNI_VICINO = 7            # primo cenno: una settimana prima
GIORNI_VICINO_RICORRENTE = 3  # per le scadenze settimanali basta qualche giorno prima
GIORNI_IMMINENTE = 1         # secondo cenno: il giorno prima (o il giorno stesso)
ORA_INIZIO, ORA_FINE = 8, 21  # fuori da queste ore Pando non disturba
ATTESA_SECONDI = 60          # se la ignori, la finestrella sparisce da sola

SPOSTAMENTI = [("di un giorno", 1), ("di tre giorni", 3), ("di una settimana", 7), ("di due settimane", 14)]

MESI = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio",
        "agosto", "settembre", "ottobre", "novembre", "dicembre"]

# Per le prove: le finestre non compaiono, le risposte arrivano da un file
FILE_FINTO = os.environ.get("PANDO_FINESTRE_FINTE")


def ora_tranquilla(adesso=None):
    if os.environ.get("PANDO_SEMPRE"):
        return True
    adesso = adesso or datetime.now()
    return ORA_INIZIO <= adesso.hour < ORA_FINE


def data_breve(iso):
    d = date.fromisoformat(iso)
    return "%d %s" % (d.day, MESI[d.month - 1])


def cenni_da_dare(dati, oggi):
    """Quali cenni dare adesso. Restituisce una lista di (id scadenza, tipo, giorni)."""
    risultato = []
    for s in dati.get("scadenze", []):
        if s.get("fatta") or not s.get("data"):
            continue
        try:
            giorni = (date.fromisoformat(s["data"]) - oggi).days
        except ValueError:
            continue
        if giorni < 0:
            continue  # già passata: nessun cenno
        cenni = s.get("cenni") or {}
        if cenni.get("per") != s["data"]:
            cenni = {}  # la data è cambiata: si riparte
        soglia = GIORNI_VICINO_RICORRENTE if s.get("ricorre") else GIORNI_VICINO
        if giorni <= GIORNI_IMMINENTE and "imminente" not in cenni:
            risultato.append((s["id"], "imminente", giorni))
        elif giorni <= soglia and not cenni:
            risultato.append((s["id"], "vicino", giorni))
    return risultato


def segna_cenno(s, tipo):
    cenni = s.get("cenni") or {}
    if cenni.get("per") != s["data"]:
        cenni = {"per": s["data"]}
    cenni[tipo] = date.today().isoformat()
    if tipo == "imminente":
        cenni.setdefault("vicino", cenni[tipo])  # dopo il secondo, mai il primo
    s["cenni"] = cenni


def testo_cenno(s, tipo, giorni):
    if giorni == 0:
        quando = "Oggi"
    elif giorni == 1:
        quando = "Domani"
    else:
        quando = "Tra %d giorni" % giorni
    righe = ["%s: %s" % (quando, s.get("titolo", ""))]
    if s.get("promessoA"):
        righe.append("Promesso a: %s" % s["promessoA"])
    righe.append("")
    righe.append("C'è ancora tempo." if tipo == "vicino" else "Se serve, si può spostare.")
    return "\n".join(righe)


# ---------- Le finestrelle di macOS ----------

def _osascript(righe, argomenti):
    script = ["on run argv"] + righe + ["end run"]
    comando = ["/usr/bin/osascript"]
    for r in script:
        comando += ["-e", r]
    comando += ["--"] + list(argomenti)
    esito = subprocess.run(comando, capture_output=True, text=True, timeout=ATTESA_SECONDI * 3)
    return esito.stdout.rstrip("\n")


def _finta(tipo, testo, scelte):
    """Modalità di prova: registra la domanda e prende la risposta dal file."""
    with open(FILE_FINTO, encoding="utf-8") as f:
        prova = json.load(f)
    prova.setdefault("domande", []).append({"tipo": tipo, "testo": testo, "scelte": scelte})
    risposte = prova.get("risposte", [])
    risposta = risposte.pop(0) if risposte else ""
    with open(FILE_FINTO, "w", encoding="utf-8") as f:
        json.dump(prova, f, ensure_ascii=False, indent=2)
    return risposta


def finestra(testo, bottoni, predefinito):
    """Mostra una finestrella con dei bottoni. Restituisce il bottone scelto, o "" se è sparita da sola."""
    if FILE_FINTO:
        return _finta("finestra", testo, bottoni)
    if SU_LINUX:
        return linux.finestra(testo, bottoni, ATTESA_SECONDI)
    righe = [
        "tell me to activate",
        "set elenco to {}",
        "repeat with i from 3 to count of argv",
        "set end of elenco to item i of argv",
        "end repeat",
        "set r to display dialog (item 1 of argv) with title \"Pando\" buttons elenco "
        "default button (item 2 of argv) giving up after %d" % ATTESA_SECONDI,
        "if gave up of r then return \"\"",
        "return button returned of r",
    ]
    return _osascript(righe, [testo, predefinito] + list(bottoni))


def scegli(testo, voci):
    """Un elenco da cui scegliere. Restituisce la voce scelta, o "" se annullato."""
    if FILE_FINTO:
        return _finta("scegli", testo, voci)
    if SU_LINUX:
        return linux.scegli(testo, voci, ATTESA_SECONDI * 2)
    righe = [
        "tell me to activate",
        "set elenco to {}",
        "repeat with i from 2 to count of argv",
        "set end of elenco to item i of argv",
        "end repeat",
        "set r to choose from list elenco with title \"Pando\" with prompt (item 1 of argv) "
        "OK button name \"Avanti\" cancel button name \"Lascia stare\"",
        "if r is false then return \"\"",
        "return item 1 of r",
    ]
    return _osascript(righe, [testo] + list(voci))


def chiedi_riga(testo):
    """Una riga di testo. Restituisce (confermato, testo)."""
    if FILE_FINTO:
        r = _finta("riga", testo, ["Lascia stare", "Sposta"])
        return (r is not None and r != "LASCIA", r if r != "LASCIA" else "")
    if SU_LINUX:
        return linux.chiedi_riga(testo, ATTESA_SECONDI * 2)
    righe = [
        "tell me to activate",
        "set r to display dialog (item 1 of argv) with title \"Pando\" default answer \"\" "
        "buttons {\"Lascia stare\", \"Sposta\"} default button \"Sposta\" giving up after %d" % (ATTESA_SECONDI * 2),
        "if gave up of r then return \"NO\"",
        "if button returned of r is \"Lascia stare\" then return \"NO\"",
        "return \"SI\" & (text returned of r)",
    ]
    r = _osascript(righe, [testo])
    if r.startswith("SI"):
        return True, r[2:].strip()
    return False, ""


def chiedi_spostamento(s):
    """Il gesto per spostare: di quanto, poi una riga di motivo. Restituisce (nuova data, motivo) o None."""
    voce = scegli("Di quanto sposto «%s»?" % s.get("titolo", ""), [v[0] for v in SPOSTAMENTI])
    giorni = dict(SPOSTAMENTI).get(voce)
    if not giorni:
        return None
    nuova = (date.fromisoformat(s["data"]) + timedelta(days=giorni)).isoformat()
    ok, motivo = chiedi_riga("La sposto al %s.\nPerché? Una riga, se ti va." % data_breve(nuova))
    if not ok:
        return None
    return nuova, motivo

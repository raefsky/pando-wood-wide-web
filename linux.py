"""Pando su Linux: le poche cose che cambiano rispetto al Mac.

- i dati stanno in ~/.local/share/pando;
- l'avvio con il computer è un piccolo file in ~/.config/autostart;
- cartelle, Cestino e finestrelle usano gli strumenti del desktop
  (xdg-open, gio, gdbus, zenity): li porta con sé il pacchetto .deb.
"""

import os
import subprocess
from pathlib import Path


def _cartella(variabile, predefinita):
    """Le cartelle standard di Linux: valgono solo se indicate con un percorso completo."""
    scelta = os.environ.get(variabile, "")
    return Path(scelta) if scelta.startswith("/") else Path.home() / predefinita


CARTELLA_DATI = _cartella("XDG_DATA_HOME", ".local/share") / "pando"
FILE_AVVIO = _cartella("XDG_CONFIG_HOME", ".config") / "autostart" / "pando.desktop"


def percorso_app():
    """Il comando con cui si accende Pando, se è stato acceso dal pacchetto (lo dice il comando stesso)."""
    app = os.environ.get("PANDO_APP", "")
    return Path(app) if app.startswith("/") else None


def contenuto_avvio(app):
    return """[Desktop Entry]
Type=Application
Name=Pando
Comment=Accende Pando con il computer
Exec=%s --avvio
Icon=pando
Terminal=false
""" % app


def apri(cosa):
    """Apre una pagina o una cartella con il programma scelto dall'utente, senza aspettarlo."""
    subprocess.Popen(["xdg-open", str(cosa)], stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL,
                     stderr=subprocess.DEVNULL, start_new_session=True)


def mostra(percorso):
    """Una cartella si apre; un file si mostra selezionato nella sua cartella, senza aprirlo."""
    percorso = os.path.abspath(percorso)
    if os.path.isdir(percorso):
        apri(percorso)
        return
    # L'indirizzo ha tutti i caratteri speciali tradotti, quindi le virgolette qui sotto bastano
    indirizzo = Path(percorso).as_uri().replace("'", "%27")
    try:
        esito = subprocess.run(["gdbus", "call", "--session", "--dest", "org.freedesktop.FileManager1",
                                "--object-path", "/org/freedesktop/FileManager1",
                                "--method", "org.freedesktop.FileManager1.ShowItems",
                                "['%s']" % indirizzo, ""], capture_output=True, timeout=10)
        if esito.returncode == 0:
            return
    except (OSError, subprocess.TimeoutExpired):
        pass
    apri(os.path.dirname(percorso))  # se il gestore dei file non sa selezionare, almeno la cartella


def nel_cestino(percorso):
    """Sposta nel Cestino del desktop: finché non lo svuoti, si può recuperare."""
    subprocess.run(["gio", "trash", "--", str(percorso)], check=True, capture_output=True)


# ---------- Le finestrelle dei promemoria (zenity) ----------

def _zenity(argomenti, attesa):
    """Restituisce (codice di uscita, testo). Se nessuno risponde, la finestrella sparisce da sola."""
    esito = subprocess.run(["zenity", "--title=Pando", "--timeout=%d" % attesa] + argomenti,
                           stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True, timeout=attesa + 60)
    return esito.returncode, esito.stdout.rstrip("\n")


def _testo(t):
    """zenity legge i testi come se avessero dei segni di formattazione: questi restano semplici lettere."""
    return (t.replace("\\", "\\\\").replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;"))


def finestra(testo, bottoni, attesa):
    argomenti = ["--question", "--switch", "--text=" + _testo(testo)]
    argomenti += ["--extra-button=" + b for b in bottoni]
    risposta = _zenity(argomenti, attesa)[1]
    return risposta if risposta in bottoni else ""


def scegli(testo, voci, attesa):
    codice, risposta = _zenity(["--list", "--text=" + _testo(testo), "--column=voce", "--hide-header",
                                "--ok-label=Avanti", "--cancel-label=Lascia stare"] + list(voci), attesa)
    return risposta if codice == 0 and risposta in voci else ""


def chiedi_riga(testo, attesa):
    codice, risposta = _zenity(["--entry", "--text=" + testo,
                                "--ok-label=Sposta", "--cancel-label=Lascia stare"], attesa)
    return (True, risposta.strip()) if codice == 0 else (False, "")

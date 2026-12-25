#!/usr/bin/env python3
"""Costruisce il pacchetto di Pando per Debian: dist/pando_VERSIONE_all.deb

  python3 costruisci_deb.py

Funziona anche sul Mac e usa solo la libreria standard: un .deb è un archivio «ar»
con dentro tre file. Pando è scritto in Python, quindi lo stesso pacchetto («all») va
bene per ogni processore, amd64 compreso.
"""

import gzip
import hashlib
import io
import re
import sys
import tarfile
import time
from pathlib import Path

RADICE = Path(__file__).resolve().parent
VERSIONE = re.search(r'^VERSIONE = "([\d.]+)"', (RADICE / "pando.py").read_text(encoding="utf-8"), re.M).group(1)
AUTORE = "Roberto Lanza <128406811+raefsky@users.noreply.github.com>"
SITO = "https://github.com/raefsky/pando-wood-wide-web"

PROGRAMMA = ["pando.py", "linux.py", "promemoria.py", "attivita.py", "web/partenza-esempio.json",
             "web/index.html", "web/app.js", "web/stile.css", "web/tavola.js", "web/guida.js",
             "web/prima.js", "web/sottofondo.js", "web/manifest.webmanifest",
             "web/icone/pando-32.png", "web/icone/pando-192.png", "web/icone/pando-512.png",
             "web/icone/pando-maschera-512.png", "web/icone/apple-touch-icon.png"]

COMANDO = """#!/bin/sh
# Accende Pando, o apre la sua pagina se è già acceso.
case "$XDG_DATA_HOME" in
  /*) dati="$XDG_DATA_HOME/pando" ;;
  *) dati="$HOME/.local/share/pando" ;;
esac
# La cartella dei dati la legge solo chi usa Pando
[ -d "$dati" ] || { mkdir -p "${dati%/*}" && mkdir -m 700 "$dati"; } || exit 1
export PANDO_APP=/usr/bin/pando
exec /usr/bin/python3 -B -E -s /usr/share/pando/pando.py "$@" >> "$dati/pando.log" 2>&1
"""

VOCE_MENU = """[Desktop Entry]
Type=Application
Version=1.0
Name=Pando
GenericName=Quaderno di campo
GenericName[en]=Field notebook
Comment=Un quaderno di campo per i tuoi progetti
Comment[en]=A field notebook for your projects
Exec=pando
Icon=pando
Terminal=false
StartupNotify=false
Categories=Office;ProjectManagement;
Keywords=progetti;scadenze;idee;note;bosco;projects;
"""

CONTROLLO = """Package: pando
Version: {versione}
Architecture: all
Maintainer: {autore}
Installed-Size: {peso}
Depends: python3 (>= 3.9), xdg-utils, zenity, libglib2.0-bin
Recommends: firefox-esr | www-browser
Section: non-free/utils
Priority: optional
Homepage: {sito}
Description: quaderno di campo per i tuoi progetti
 Ogni progetto è un albero che cresce, dal seme al frutto. Pando tiene insieme
 progetti, scadenze e idee, senza classifiche e senza rimproveri.
 .
 Si apre nel browser, ma i dati restano in un file su questo computer, nella
 cartella ~/.local/share/pando. Non serve internet e non serve iscriversi.
"""

DIRITTI = """Format: https://www.debian.org/doc/packaging-manuals/copyright-format/1.0/
Upstream-Name: Pando
Source: {sito}

Files: *
Copyright: 2026 Roberto Lanza
License: PolyForm-Noncommercial-1.0.0
{licenza}
"""

STORIA = """pando ({versione}) stable; urgency=medium

  * Prima versione di Pando per Debian.

 -- {autore}  {data}
"""


def file_del_pacchetto():
    """Tutto quello che finisce sul computer: percorso -> (contenuto, permessi)."""
    licenza = (RADICE / "LICENSE").read_text(encoding="utf-8").strip()
    licenza = "\n".join(" " + (r.rstrip() or ".") for r in licenza.splitlines())
    data = time.strftime("%a, %d %b %Y %H:%M:%S +0000", time.gmtime())
    file = {"usr/share/pando/" + n: ((RADICE / n).read_bytes(), 0o644) for n in PROGRAMMA}
    file["usr/bin/pando"] = (COMANDO.encode(), 0o755)
    file["usr/share/applications/pando.desktop"] = (VOCE_MENU.encode(), 0o644)
    icone = "usr/share/icons/hicolor/"
    for lato in (32, 192, 512):
        file[icone + "%dx%d/apps/pando.png" % (lato, lato)] = (
            (RADICE / ("web/icone/pando-%d.png" % lato)).read_bytes(), 0o644)
    file[icone + "scalable/apps/pando.svg"] = ((RADICE / "icona/Pando.svg").read_bytes(), 0o644)
    file["usr/share/doc/pando/copyright"] = (DIRITTI.format(sito=SITO, licenza=licenza).encode(), 0o644)
    file["usr/share/doc/pando/changelog.gz"] = (
        gzip.compress(STORIA.format(versione=VERSIONE, autore=AUTORE, data=data).encode(), 9, mtime=0), 0o644)
    return file


def archivio(file):
    """Un .tar.gz con tutto di proprietà di root e le cartelle elencate prima dei file."""
    uscita, adesso, viste = io.BytesIO(), int(time.time()), set()
    with tarfile.open(fileobj=uscita, mode="w:gz", format=tarfile.GNU_FORMAT) as tar:
        def aggiungi(nome, contenuto, permessi):
            voce = tarfile.TarInfo("./" + nome if nome else "./")
            voce.mode, voce.mtime, voce.uname, voce.gname = permessi, adesso, "root", "root"
            if contenuto is None:
                voce.type = tarfile.DIRTYPE
                tar.addfile(voce)
            else:
                voce.size = len(contenuto)
                tar.addfile(voce, io.BytesIO(contenuto))
        aggiungi("", None, 0o755)
        for nome in sorted(file):
            for cartella in reversed(Path(nome).parents):
                if str(cartella) != "." and cartella not in viste:
                    viste.add(cartella)
                    aggiungi(str(cartella), None, 0o755)
            aggiungi(nome, *file[nome])
    return uscita.getvalue()


def main():
    file = file_del_pacchetto()
    peso = sum((len(c) + 1023) // 1024 for c, _ in file.values())
    controllo = CONTROLLO.format(versione=VERSIONE, autore=AUTORE, sito=SITO, peso=peso)
    impronte = "".join("%s  %s\n" % (hashlib.md5(file[n][0]).hexdigest(), n) for n in sorted(file))
    parti = [("debian-binary", b"2.0\n"),
             ("control.tar.gz", archivio({"control": (controllo.encode(), 0o644),
                                          "md5sums": (impronte.encode(), 0o644)})),
             ("data.tar.gz", archivio(file))]
    destinazione = RADICE / "dist" / ("pando_%s_all.deb" % VERSIONE)
    destinazione.parent.mkdir(exist_ok=True)
    with open(destinazione, "wb") as f:
        f.write(b"!<arch>\n")
        for nome, contenuto in parti:
            f.write(("%-16s%-12d%-6d%-6d%-8s%-10d`\n" % (nome, time.time(), 0, 0, "100644", len(contenuto))).encode())
            f.write(contenuto + (b"\n" if len(contenuto) % 2 else b""))
    print("Fatto: %s (%d KB)" % (destinazione, destinazione.stat().st_size // 1024))


if __name__ == "__main__":
    sys.exit(main())

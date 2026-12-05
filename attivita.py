"""Pando, il rilevamento dell'attività.

Per ogni cartella o file indicato in un progetto, Pando guarda la data
dell'ultima modifica. Così sa quando hai toccato un progetto senza che tu
debba scriverlo.

Regole:
- si leggono solo le informazioni sui file (nome, data), mai il contenuto;
- non si apre, non si sposta, non si cambia niente;
- i file "solo nel cloud" (per esempio iCloud con "Ottimizza spazio") non si
  scaricano mai: di una cartella non scaricata si prende la data e basta,
  senza entrarci;
- i file e le cartelle nascosti (che iniziano con un punto) non contano;
- i collegamenti (alias e link simbolici) non si seguono;
- c'è un limite di file e di tempo, così una cartella enorme non blocca Pando.
"""

import os
import stat
import time
from datetime import datetime

MAX_VOCI = 20000      # oltre, ci si ferma e si tiene quello che si è visto
MAX_SECONDI = 4       # per ogni puntatore
MAX_PROFONDITA = 12

# Su macOS i file e le cartelle non scaricati dal cloud hanno questo segno
SF_DATALESS = getattr(stat, "SF_DATALESS", 0x40000000)


def _non_scaricato(info):
    return bool(getattr(info, "st_flags", 0) & SF_DATALESS)


def ultima_modifica(percorso):
    """Restituisce un dizionario con:
    - stato: "ok", "manca", "permesso" (macOS non lascia leggere), "parziale" (troppi file);
    - ultima: la data e ora dell'ultima modifica, come testo ISO, o None.
    """
    try:
        info = os.lstat(percorso)
    except FileNotFoundError:
        return {"stato": "manca", "ultima": None}
    except PermissionError:
        return {"stato": "permesso", "ultima": None}
    except OSError:
        return {"stato": "manca", "ultima": None}

    piu_recente = info.st_mtime
    stato_finale = "ok"
    if stat.S_ISDIR(info.st_mode) and not _non_scaricato(info):
        inizio = time.monotonic()
        da_vedere = [(percorso, 0)]
        viste = 0
        while da_vedere:
            cartella, profondita = da_vedere.pop()
            try:
                with os.scandir(cartella) as voci:
                    for voce in voci:
                        if voce.name.startswith("."):
                            continue
                        viste += 1
                        if viste > MAX_VOCI or time.monotonic() - inizio > MAX_SECONDI:
                            stato_finale = "parziale"
                            da_vedere = []
                            break
                        try:
                            v = voce.stat(follow_symlinks=False)
                        except OSError:
                            continue
                        if stat.S_ISLNK(v.st_mode):
                            continue
                        if v.st_mtime > piu_recente:
                            piu_recente = v.st_mtime
                        if (stat.S_ISDIR(v.st_mode) and not _non_scaricato(v)
                                and profondita < MAX_PROFONDITA):
                            da_vedere.append((voce.path, profondita + 1))
            except PermissionError:
                if cartella == percorso:
                    return {"stato": "permesso", "ultima": None}
            except OSError:
                continue
    # Una data nel futuro (orologio sbagliato su un altro computer) non conta
    piu_recente = min(piu_recente, time.time())
    return {"stato": stato_finale,
            "ultima": datetime.fromtimestamp(piu_recente).isoformat(timespec="minutes")}


def puntatori_mac(dati):
    """Tutti i percorsi sul Mac indicati nei progetti."""
    percorsi = []
    for prog in dati.get("progetti", []):
        for punt in prog.get("puntatori", []) or []:
            if punt.get("tipo") == "mac" and punt.get("indirizzo"):
                percorsi.append(punt["indirizzo"])
    return percorsi

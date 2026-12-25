#!/usr/bin/env python3
"""Pando, il programma locale.

Cosa fa:
1. serve la pagina dell'app all'indirizzo http://127.0.0.1:8765
2. legge e salva i dati in un solo file JSON, sul Mac;
3. apre la pagina all'accensione e la prima volta di ogni giorno;
4. manda i promemoria delle scadenze (vedi promemoria.py);
5. legge le date di modifica delle cartelle dei progetti (vedi attivita.py).

Di solito Pando si usa come app: Pando.app contiene questo programma.
Per chi sviluppa:
  python3 pando.py                 accende Pando da qui e apre la pagina
  python3 pando.py --costruisci    crea dist/Pando.app e dist/Pando.dmg

Usa solo la libreria standard di Python: niente da installare.
L'app non tocca mai i file dei tuoi progetti.
"""

import sys
sys.dont_write_bytecode = True  # niente file di cache dentro l'app: ne romperebbero la firma

import json
import os
import re
import shutil
import subprocess
import threading
import time
import urllib.request
import webbrowser
from datetime import date, datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

import attivita
import promemoria

SU_LINUX = sys.platform.startswith("linux")
if SU_LINUX:
    import linux  # le poche cose che su Linux cambiano: vedi linux.py

PORTA = int(os.environ.get("PANDO_PORTA", "8765"))  # la porta si cambia solo per le prove
INDIRIZZO = "127.0.0.1"  # solo questo Mac, mai la rete
CARTELLA_APP = Path(__file__).resolve().parent
CARTELLA_WEB = CARTELLA_APP / "web"

# I dati stanno dove le app del Mac tengono i loro: Libreria › Application Support › Pando.
# Su Linux stanno in ~/.local/share/pando.
# Si può cambiare con la variabile PANDO_DATI (serve per le prove).
CARTELLA_DATI = linux.CARTELLA_DATI if SU_LINUX else Path.home() / "Library" / "Application Support" / "Pando"
FILE_DATI = Path(os.environ.get("PANDO_DATI", CARTELLA_DATI / "pando.json"))

# Gli ambiti e i tipi della prima volta: quelli personali, se ci sono, o l'esempio
FILE_PARTENZA_PERSONALE = CARTELLA_DATI / "partenza.json"
FILE_PARTENZA_ESEMPIO = CARTELLA_WEB / "partenza-esempio.json"

# Cose che servono solo al programma (per esempio l'ultima volta che ha aperto la pagina)
FILE_STATO_LOCALE = FILE_DATI.with_name("stato-locale.json")

ETICHETTA_AVVIO = "local.pando"
FILE_AVVIO = linux.FILE_AVVIO if SU_LINUX else Path.home() / "Library" / "LaunchAgents" / (ETICHETTA_AVVIO + ".plist")
OGNI_QUANTO = 300  # secondi tra un controllo e l'altro (5 minuti)
APRI_DALLE = 6     # la pagina del giorno si apre solo dalle 6 del mattino

MAX_DIMENSIONE = 5 * 1024 * 1024  # 5 MB bastano e avanzano
ELENCHI = ("ambiti", "progetti", "scadenze", "nati", "idee")

TIPI_FILE = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".webmanifest": "application/manifest+json; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".ico": "image/x-icon",
}

blocco = threading.Lock()

# Le date di modifica lette dalle cartelle dei progetti. Restano in memoria e basta.
memoria_attivita = {}
blocco_attivita = threading.Lock()


def partenza():
    """Gli ambiti e i tipi di progetto della prima volta.
    Se c'è personale/partenza.json (solo sul tuo Mac) si usa quello, altrimenti l'esempio generico."""
    for file in (FILE_PARTENZA_PERSONALE, FILE_PARTENZA_ESEMPIO):
        try:
            with open(file, encoding="utf-8") as f:
                scelta = json.load(f)
            if isinstance(scelta.get("ambiti"), list):
                return scelta
        except (OSError, ValueError, AttributeError):
            continue
    return {"ambiti": []}


def ambiti_proposti(ambiti):
    """Dalla lista di partenza, quelli segnati come «proposto» (se ce ne sono), senza il segno.
    Nel browser la lista intera si mostra alla prima apertura, e ognuno sceglie i suoi."""
    proposti = [a for a in ambiti if isinstance(a, dict) and a.get("proposto")]
    return [{k: v for k, v in a.items() if k != "proposto"} for a in (proposti or ambiti) if isinstance(a, dict)]


def dati_iniziali():
    """Gli ambiti di partenza. Sono modificabili ed eliminabili tutti."""
    scelta = partenza()
    dati = {
        "versione": 1,
        "rev": 0,
        "ambiti": ambiti_proposti(scelta["ambiti"]),
        "progetti": [],
        "scadenze": [],
        "nati": [],
        "idee": [],
    }
    if isinstance(scelta.get("tipi"), list):
        dati["tipi"] = scelta["tipi"]
    return dati


def leggi_dati():
    if not FILE_DATI.exists():
        dati = dati_iniziali()
        scrivi_dati(dati)
        return dati
    with open(FILE_DATI, encoding="utf-8") as f:
        return json.load(f)


def scrivi_dati(dati):
    """Salva in modo sicuro: prima un file temporaneo, poi lo scambio.

    Se qualcosa va storto a metà, il file vecchio resta intatto.
    Prima dello scambio conserva una copia del file precedente (pando.json.bak).
    """
    testo = json.dumps(dati, ensure_ascii=False, indent=2)
    if len(testo) < 10:
        raise ValueError("dati vuoti, non salvo")
    FILE_DATI.parent.mkdir(parents=True, exist_ok=True)
    temporaneo = FILE_DATI.with_name(FILE_DATI.name + ".tmp")
    with open(temporaneo, "w", encoding="utf-8") as f:
        f.write(testo)
        f.flush()
        os.fsync(f.fileno())
    # Controllo: il file scritto si rilegge ed è completo
    with open(temporaneo, encoding="utf-8") as f:
        json.load(f)
    if FILE_DATI.exists() and FILE_DATI.stat().st_size > 0:
        shutil.copy2(FILE_DATI, FILE_DATI.with_name(FILE_DATI.name + ".bak"))
    os.replace(temporaneo, FILE_DATI)


def modifica_dati(funzione):
    """Legge, cambia e risalva i dati in un colpo solo. Le pagine aperte se ne accorgono dal numero di revisione."""
    with blocco:
        dati = leggi_dati()
        risultato = funzione(dati)
        dati["rev"] = int(dati.get("rev") or 0) + 1
        scrivi_dati(dati)
        return risultato


def impostazioni(dati):
    # copiaOgni: ogni quanti giorni ricordare la copia di sicurezza (0 = mai)
    imp = {"promemoria": True, "paginaOgniGiorno": True, "copiaOgni": 30}
    imp.update(dati.get("impostazioni") or {})
    return imp


def log(testo):
    print("%s  %s" % (datetime.now().strftime("%Y-%m-%d %H:%M"), testo), flush=True)


def espandi(percorso):
    """Accetta anche percorsi con ~ e con le virgolette che il Finder aggiunge copiando."""
    return os.path.expanduser(percorso.strip().strip("'\""))


COLORE_VALIDO = re.compile(r"^#[0-9a-fA-F]{6}$")


def dati_validi(dati):
    """Controlla che i dati abbiano la forma giusta prima di salvarli.
    Serve anche come protezione: niente colori o link strani che la pagina potrebbe eseguire."""
    if not isinstance(dati, dict):
        return False
    if not all(isinstance(dati.get(k), list) for k in ELENCHI):
        return False
    if not all(isinstance(x, dict) for k in ELENCHI for x in dati[k]):
        return False
    for a in dati["ambiti"]:
        if "colore" in a and not COLORE_VALIDO.match(str(a["colore"])):
            return False
        tipi = a.get("tipiData", [])
        if not isinstance(tipi, list) or not all(isinstance(x, dict) for x in tipi):
            return False
    for s in dati["scadenze"]:
        tappe = s.get("tappe", [])
        if not isinstance(tappe, list) or not all(isinstance(x, dict) for x in tappe):
            return False
    for prog in dati["progetti"]:
        puntatori = prog.get("puntatori") or []
        if not isinstance(puntatori, list):
            return False
        for punt in puntatori:
            # «cartella»: scelta nella versione web, che ne guarda le date da sola
            if not isinstance(punt, dict) or punt.get("tipo") not in ("mac", "link", "cartella"):
                return False
            indirizzo = str(punt.get("indirizzo", ""))
            if punt["tipo"] == "link" and not re.match(r"^https?://", indirizzo, re.I):
                return False
    return True


class Gestore(BaseHTTPRequestHandler):
    def log_message(self, formato, *argomenti):
        pass  # niente chiacchiere nel terminale

    def rispondi(self, codice, corpo, tipo="application/json; charset=utf-8"):
        if isinstance(corpo, (dict, list)):
            corpo = json.dumps(corpo, ensure_ascii=False)
        if isinstance(corpo, str):
            corpo = corpo.encode("utf-8")
        self.send_response(codice)
        self.send_header("Content-Type", tipo)
        self.send_header("Content-Length", str(len(corpo)))
        self.send_header("Cache-Control", "no-store")
        # Protezioni per il browser:
        # - la pagina esegue solo i suoi file, niente codice da fuori o inserito nei dati;
        # - nessun altro sito può mostrarla dentro la sua (per farti cliccare senza che tu lo sappia);
        # - il browser non indovina il tipo dei file e non dice ai siti esterni da dove arrivi.
        self.send_header("Content-Security-Policy",
                         "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; "
                         "img-src 'self' data:; connect-src 'self'; object-src 'none'; "
                         "base-uri 'none'; form-action 'self'; frame-ancestors 'none'")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("Cross-Origin-Resource-Policy", "same-origin")
        self.end_headers()
        self.wfile.write(corpo)

    def host_ammesso(self):
        """La richiesta deve essere indirizzata proprio a Pando su questo Mac.
        Così un sito che si finge "localhost" (DNS rebinding) non può leggere né cambiare i dati."""
        host = (self.headers.get("Host") or "").strip().lower()
        if host in ("%s:%d" % (INDIRIZZO, PORTA), "localhost:%d" % PORTA):
            return True
        self.rispondi(403, {"errore": "Indirizzo non ammesso"})
        return False

    def origine_ammessa(self):
        origine = self.headers.get("Origin")
        return not origine or origine in ("http://%s:%d" % (INDIRIZZO, PORTA), "http://localhost:%d" % PORTA)

    def do_GET(self):
        if not self.host_ammesso():
            return
        percorso = self.path.split("?")[0]
        if percorso == "/api/percorso":
            # Dice solo se un percorso esiste e se è una cartella. Non apre i file.
            domanda = parse_qs(urlparse(self.path).query).get("p", [""])[0]
            p = espandi(domanda)
            try:
                esiste = bool(domanda) and os.path.exists(p)
                cartella = esiste and os.path.isdir(p)
            except OSError:
                esiste, cartella = False, False
            self.rispondi(200, {"esiste": esiste, "cartella": cartella})
            return
        if percorso == "/api/attivita":
            # Le date di modifica delle cartelle dei progetti
            try:
                with blocco:
                    dati = leggi_dati()
                self.rispondi(200, aggiorna_attivita(dati, solo_nuovi=True))
            except Exception as e:
                self.rispondi(500, {"errore": "Non riesco a leggere le date: %s" % e})
            return
        if percorso == "/api/esporta":
            self.esporta()
            return
        if percorso == "/api/partenza":
            # Gli ambiti e i tipi di partenza: la pagina li usa per completare i dati di chi c'era già
            self.rispondi(200, partenza())
            return
        if percorso == "/api/stato":
            try:
                with blocco:
                    rev = leggi_dati().get("rev")
            except Exception:
                rev = None
            self.rispondi(200, {"rev": rev, "sistema": "linux" if SU_LINUX else "mac", "avvioAutomatico": avvio_attivo(),
                                "dallApp": bool(percorso_app()), "appAlSuoPosto": app_spostabile(),
                                "cartellaDati": str(FILE_DATI.parent),
                                "ultimaCopia": leggi_stato_locale().get("ultimaEsportazione")})
            return
        if percorso == "/api/dati":
            try:
                with blocco:
                    self.rispondi(200, leggi_dati())
            except Exception as e:
                self.rispondi(500, {"errore": "Non riesco a leggere i dati: %s" % e})
            return
        if percorso == "/":
            percorso = "/index.html"
        file = (CARTELLA_WEB / percorso.lstrip("/")).resolve()
        # Si servono solo i file dentro la cartella web
        if CARTELLA_WEB not in file.parents or not file.is_file():
            self.rispondi(404, "Non trovato", "text/plain; charset=utf-8")
            return
        tipo = TIPI_FILE.get(file.suffix, "application/octet-stream")
        self.rispondi(200, file.read_bytes(), tipo)

    def do_POST(self):
        if not self.host_ammesso():
            return
        if self.path == "/api/spegni":
            if not self.origine_ammessa():
                self.rispondi(403, {"errore": "Origine non ammessa"})
                return
            self.rispondi(200, {"ok": True})
            log("spento (dalla pagina o con «Esci» dal Dock)")
            # Uscita "pulita": l'avvio automatico non lo riaccende fino al prossimo login
            threading.Timer(0.3, lambda: os._exit(0)).start()
            return
        if self.path in ("/api/avvio", "/api/togli"):
            self.avvio_e_togli()
            return
        if self.path == "/api/ripristina":
            self.ripristina()
            return
        self.apri_nel_finder()

    def avvio_e_togli(self):
        """L'avvio con il Mac (acceso o spento) e «Togli Pando dal Mac»."""
        if not self.origine_ammessa():
            self.rispondi(403, {"errore": "Origine non ammessa"})
            return
        try:
            lunghezza = int(self.headers.get("Content-Length") or 0)
            richiesta = json.loads(self.rfile.read(min(lunghezza, 1000)).decode("utf-8") or "{}")
        except Exception:
            self.rispondi(400, {"errore": "Richiesta illeggibile"})
            return
        try:
            if self.path == "/api/avvio":
                if richiesta.get("attivo"):
                    attiva_avvio()
                else:
                    togli_avvio()
                self.rispondi(200, {"ok": True, "avvioAutomatico": avvio_attivo()})
                return
            togli_pando(bool(richiesta.get("dati")))
        except Exception as e:
            self.rispondi(400, {"errore": str(e)})
            return
        self.rispondi(200, {"ok": True})
        log("Pando tolto dal Mac" + (" con i dati" if richiesta.get("dati") else ""))
        threading.Timer(0.5, lambda: os._exit(0)).start()

    def esporta(self):
        """La copia di sicurezza: il file dei dati così com'è, con la data nel nome.
        Il browser la mette nei Download; da lì la carichi tu dove tieni le copie."""
        with blocco:
            try:
                leggi_dati()  # se il file non c'è ancora, lo crea
                contenuto = FILE_DATI.read_bytes()
            except Exception as e:
                self.rispondi(500, {"errore": "Non riesco a leggere i dati: %s" % e})
                return
        nome = "pando-copia-%s.json" % date.today().isoformat()
        self.send_response(200)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Disposition", 'attachment; filename="%s"' % nome)
        self.send_header("Content-Length", str(len(contenuto)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        self.wfile.write(contenuto)
        cambia_stato_locale(ultimaEsportazione=date.today().isoformat())
        log("copia di sicurezza esportata")

    def ripristina(self):
        """Riprende i dati da una copia. I dati di adesso non si perdono: restano in un file a parte."""
        if not self.origine_ammessa():
            self.rispondi(403, {"errore": "Origine non ammessa"})
            return
        lunghezza = int(self.headers.get("Content-Length") or 0)
        if lunghezza <= 0 or lunghezza > MAX_DIMENSIONE:
            self.rispondi(400, {"errore": "Il file è vuoto o troppo grande"})
            return
        try:
            copia = json.loads(self.rfile.read(lunghezza).decode("utf-8"))
        except Exception:
            self.rispondi(400, {"errore": "Il file non si legge: non sembra una copia di Pando"})
            return
        if not dati_validi(copia):
            self.rispondi(400, {"errore": "Il file non sembra una copia di Pando"})
            return
        with blocco:
            try:
                attuali = leggi_dati()
                da_parte = FILE_DATI.with_name("prima-del-ripristino-%s.json" % datetime.now().strftime("%Y-%m-%d-%H%M%S"))
                shutil.copy2(FILE_DATI, da_parte)
                copia["rev"] = int(attuali.get("rev") or 0) + 1
                scrivi_dati(copia)
            except Exception as e:
                self.rispondi(500, {"errore": "Ripristino non riuscito: %s" % e})
                return
        log("dati ripresi da una copia; quelli di prima sono in %s" % da_parte.name)
        self.rispondi(200, {"ok": True, "rev": copia["rev"], "daParte": da_parte.name})

    def apri_nel_finder(self):
        """Mostra nel Finder un percorso. Solo se è un puntatore di un progetto."""
        if self.path != "/api/apri":
            self.rispondi(404, {"errore": "Non trovato"})
            return
        if not self.origine_ammessa():
            self.rispondi(403, {"errore": "Origine non ammessa"})
            return
        try:
            lunghezza = int(self.headers.get("Content-Length") or 0)
            richiesta = json.loads(self.rfile.read(min(lunghezza, 10000)).decode("utf-8"))
            voluto = richiesta.get("percorso", "")
        except Exception:
            self.rispondi(400, {"errore": "Richiesta illeggibile"})
            return
        with blocco:
            try:
                dati = leggi_dati()
            except Exception as e:
                self.rispondi(500, {"errore": str(e)})
                return
        noti = set()
        for prog in dati.get("progetti", []):
            for punt in prog.get("puntatori", []) or []:
                if punt.get("tipo") == "mac":
                    noti.add(punt.get("indirizzo", ""))
        if not voluto or voluto not in noti:
            self.rispondi(403, {"errore": "Percorso non presente nei progetti"})
            return
        p = espandi(voluto)
        if not os.path.exists(p):
            self.rispondi(404, {"errore": "Non trovo questo percorso su questo computer"})
            return
        if SU_LINUX:
            linux.mostra(p)
            self.rispondi(200, {"ok": True})
            return
        # Una cartella si apre nel Finder; un file si mostra selezionato, senza aprirlo
        comando = ["open", p] if os.path.isdir(p) else ["open", "-R", p]
        subprocess.run(comando, check=False)
        self.rispondi(200, {"ok": True})

    def do_PUT(self):
        if not self.host_ammesso():
            return
        if self.path != "/api/dati":
            self.rispondi(404, {"errore": "Non trovato"})
            return
        # Accetta solo richieste dalla pagina di Pando stessa
        if not self.origine_ammessa():
            self.rispondi(403, {"errore": "Origine non ammessa"})
            return
        lunghezza = int(self.headers.get("Content-Length") or 0)
        if lunghezza <= 0 or lunghezza > MAX_DIMENSIONE:
            self.rispondi(400, {"errore": "Dimensione non valida"})
            return
        try:
            nuovi = json.loads(self.rfile.read(lunghezza).decode("utf-8"))
        except Exception:
            self.rispondi(400, {"errore": "Dati illeggibili"})
            return
        if not dati_validi(nuovi):
            self.rispondi(400, {"errore": "Dati non validi, non salvo"})
            return
        with blocco:
            try:
                attuali = leggi_dati()
                # Se un'altra finestra ha salvato nel frattempo, non sovrascrivo
                if nuovi.get("rev") != attuali.get("rev"):
                    self.rispondi(409, {"errore": "conflitto", "rev": attuali.get("rev")})
                    return
                nuovi["rev"] = int(attuali.get("rev") or 0) + 1
                scrivi_dati(nuovi)
            except Exception as e:
                self.rispondi(500, {"errore": "Salvataggio non riuscito: %s" % e})
                return
        self.rispondi(200, {"ok": True, "rev": nuovi["rev"]})


def apri_pagina(punto=""):
    indirizzo = "http://%s:%d/%s" % (INDIRIZZO, PORTA, punto)
    if SU_LINUX:
        linux.apri(indirizzo)
    else:
        webbrowser.open(indirizzo)


# ---------- La pagina del giorno ----------

def leggi_stato_locale():
    try:
        with open(FILE_STATO_LOCALE, encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return {}


blocco_stato_locale = threading.Lock()


def cambia_stato_locale(**valori):
    with blocco_stato_locale:
        stato = leggi_stato_locale()
        stato.update(valori)
        try:
            FILE_STATO_LOCALE.parent.mkdir(parents=True, exist_ok=True)
            with open(FILE_STATO_LOCALE, "w", encoding="utf-8") as f:
                json.dump(stato, f)
        except OSError as e:
            log("non riesco a scrivere lo stato locale: %s" % e)


def ricorda_apertura():
    cambia_stato_locale(ultimaApertura=date.today().isoformat())


def apertura_quotidiana(dati):
    """Il Mac spesso resta acceso per giorni: la prima volta di ogni giorno riapre la pagina."""
    if not impostazioni(dati)["paginaOgniGiorno"]:
        return
    if datetime.now().hour < APRI_DALLE:
        return
    if leggi_stato_locale().get("ultimaApertura") == date.today().isoformat():
        return
    ricorda_apertura()
    apri_pagina()


# ---------- I promemoria ----------

def controlla_promemoria(dati):
    if not impostazioni(dati)["promemoria"] or not promemoria.ora_tranquilla():
        return
    for id_scadenza, tipo, giorni in promemoria.cenni_da_dare(dati, date.today()):
        # Prima si segna il cenno, così non si ripete anche se qualcosa va storto
        def segna(d, id_scadenza=id_scadenza, tipo=tipo):
            for s in d["scadenze"]:
                if s.get("id") == id_scadenza:
                    promemoria.segna_cenno(s, tipo)
                    return dict(s)
            return None
        s = modifica_dati(segna)
        if not s:
            continue
        log("cenno %s: %s" % (tipo, s.get("titolo")))
        scelta = promemoria.finestra(promemoria.testo_cenno(s, tipo, giorni),
                                     ["Sposta…", "Apri Pando", "Va bene"], "Va bene")
        if scelta == "Apri Pando":
            apri_pagina()
        elif scelta == "Sposta…":
            esito = promemoria.chiedi_spostamento(s)
            if esito:
                sposta(id_scadenza, esito[0], esito[1])


def sposta(id_scadenza, nuova, motivo):
    def cambia(d):
        for s in d["scadenze"]:
            if s.get("id") == id_scadenza:
                s.setdefault("spostamenti", []).append(
                    {"da": s["data"], "a": nuova, "motivo": motivo, "il": date.today().isoformat()})
                # Le tappe non ancora fatte si spostano insieme alla scadenza
                salto = date.fromisoformat(nuova) - date.fromisoformat(s["data"])
                for tappa in s.get("tappe") or []:
                    if not tappa.get("fatta") and tappa.get("data"):
                        try:
                            tappa["data"] = (date.fromisoformat(tappa["data"]) + salto).isoformat()
                        except ValueError:
                            pass
                s["data"] = nuova
    modifica_dati(cambia)
    log("spostata al %s" % nuova)


# ---------- L'attività ----------

def aggiorna_attivita(dati, solo_nuovi=False):
    """Legge le date di modifica dei puntatori. Con solo_nuovi, solo quelli mai letti.
    Si leggono solo i percorsi scritti nei progetti, niente altro."""
    with blocco_attivita:
        percorsi = attivita.puntatori_mac(dati)
        for indirizzo in percorsi:
            if solo_nuovi and indirizzo in memoria_attivita:
                continue
            memoria_attivita[indirizzo] = attivita.ultima_modifica(espandi(indirizzo))
        # Si dimenticano i puntatori tolti dai progetti
        for indirizzo in list(memoria_attivita):
            if indirizzo not in percorsi:
                del memoria_attivita[indirizzo]
        return dict(memoria_attivita)


# ---------- Il promemoria della copia di sicurezza ----------

GIORNI_TRA_AVVISI_COPIA = 7  # se rispondi «Più tardi», se ne riparla tra una settimana


def controlla_copia(dati):
    """Raro: solo se è passato il tempo scelto dall'ultima copia, e mai più di una volta a settimana."""
    ogni = impostazioni(dati).get("copiaOgni") or 0
    if not ogni or not promemoria.ora_tranquilla():
        return
    if not (dati.get("progetti") or dati.get("scadenze") or dati.get("idee") or dati.get("nati")):
        return  # niente da mettere al sicuro
    oggi = date.today()
    stato = leggi_stato_locale()
    riferimento = stato.get("ultimaEsportazione") or stato.get("inizioCopie")
    if not riferimento:
        cambia_stato_locale(inizioCopie=oggi.isoformat())  # si comincia a contare da oggi
        return
    try:
        if (oggi - date.fromisoformat(riferimento)).days < ogni:
            return
        avviso = stato.get("ultimoAvvisoCopia")
        if avviso and (oggi - date.fromisoformat(avviso)).days < GIORNI_TRA_AVVISI_COPIA:
            return
    except ValueError:
        pass
    cambia_stato_locale(ultimoAvvisoCopia=oggi.isoformat())
    log("ricordata la copia di sicurezza")
    scelta = promemoria.finestra(
        "Ogni tanto conviene mettere al sicuro i dati di Pando.\n\n"
        "In Impostazioni, «Esporta una copia» crea un file con la data. "
        "Poi lo carichi dove tieni le tue copie.",
        ["Più tardi", "Apri Pando"], "Apri Pando")
    if scelta == "Apri Pando":
        apri_pagina("#copia")


def ciclo(apri):
    """Gira in sottofondo: ogni cinque minuti guarda se c'è qualcosa da fare."""
    while True:
        try:
            with blocco:
                dati = leggi_dati()
            if apri:
                apertura_quotidiana(dati)
            aggiorna_attivita(dati)
            controlla_promemoria(dati)
            controlla_copia(dati)
        except Exception as e:
            log("errore nel controllo: %s" % e)
        time.sleep(OGNI_QUANTO)


# ---------- Pando.app, l'avvio con il Mac e come togliere tutto ----------
#
# Pando si usa come una normale app del Mac: Pando.app contiene il programma
# (in Contents/Resources/pando) e i dati stanno in Libreria › Application Support › Pando.
# Sul Mac Pando lascia solo tre cose, tutte togliibili dalle Impostazioni:
#   1. l'app (dove l'hai messa, di solito in Applicazioni);
#   2. la cartella dei dati in Application Support;
#   3. se lo vuoi, il file che la accende con il Mac (LaunchAgents/local.pando.plist).

NOME_APP = "Pando"
VERSIONE = "1.1"


def percorso_app():
    """Dove si trova Pando.app, se Pando è stato acceso dall'app (lo dice l'app stessa)."""
    if SU_LINUX:
        return linux.percorso_app()
    app = os.environ.get("PANDO_APP", "").rstrip("/")
    return Path(app) if app.endswith(".app") else None


def app_spostabile():
    """Se l'app gira direttamente dal .dmg o non è ancora stata spostata, macOS la apre da un posto temporaneo."""
    app = percorso_app()
    return bool(app) and "/AppTranslocation/" not in str(app) and not str(app).startswith("/Volumes/")


def contenuto_avvio(app):
    if SU_LINUX:
        return linux.contenuto_avvio(app)
    return """<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>{etichetta}</string>
  <key>ProgramArguments</key>
  <array>
    <string>/usr/bin/open</string>
    <string>-a</string>
    <string>{app}</string>
  </array>
  <key>RunAtLoad</key><true/>
</dict>
</plist>
""".format(etichetta=ETICHETTA_AVVIO, app=xml_sicuro(str(app)))


def xml_sicuro(t):
    return t.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


def avvio_attivo():
    return FILE_AVVIO.exists()


def attiva_avvio():
    """Pando si accenderà con il Mac. Vale dal prossimo accesso: adesso è già acceso."""
    app = percorso_app()
    if not app or not app_spostabile():
        raise ValueError("Prima sposta Pando nella cartella Applicazioni e riaprilo da lì.")
    FILE_AVVIO.parent.mkdir(parents=True, exist_ok=True)
    FILE_AVVIO.write_text(contenuto_avvio(app), encoding="utf-8")
    log("avvio automatico attivato")


def togli_avvio():
    if not SU_LINUX:
        subprocess.run(["launchctl", "bootout", "gui/%d/%s" % (os.getuid(), ETICHETTA_AVVIO)], capture_output=True)
    if FILE_AVVIO.exists():
        FILE_AVVIO.unlink()
    log("avvio automatico tolto")


def aggiorna_avvio():
    """Se hai spostato l'app, l'avvio con il Mac segue la nuova posizione."""
    app = percorso_app()
    if avvio_attivo() and app and app_spostabile():
        try:
            if str(app) not in FILE_AVVIO.read_text(encoding="utf-8"):
                FILE_AVVIO.write_text(contenuto_avvio(app), encoding="utf-8")
                log("avvio con il Mac aggiornato: l'app ora è in %s" % app)
        except OSError:
            pass


def nel_cestino(percorso):
    """Sposta nel Cestino (si può ancora recuperare), senza cancellare davvero."""
    if SU_LINUX:
        return linux.nel_cestino(percorso)
    cestino = Path.home() / ".Trash"
    destinazione = cestino / percorso.name
    if destinazione.exists():
        destinazione = cestino / ("%s %s" % (percorso.name, datetime.now().strftime("%H.%M.%S")))
    shutil.move(str(percorso), str(destinazione))
    return destinazione


def togli_pando(anche_i_dati):
    """Toglie quello che Pando ha messo sul Mac. L'app la trascini tu nel Cestino: te la mostriamo nel Finder."""
    togli_avvio()
    cartella = FILE_DATI.parent
    if anche_i_dati and cartella.exists() and cartella.name.lower() == NOME_APP.lower():
        nel_cestino(cartella)
    app = percorso_app()
    if app and app.exists() and not SU_LINUX:  # su Linux il pacchetto lo toglie chi usa il computer
        subprocess.run(["open", "-R", str(app)])


# ---------- Costruire l'app e il file .dmg (per chi sviluppa Pando) ----------

def script_app():
    """Il piccolo programma AppleScript che fa da faccia di Pando.app.
    - aprirla (o cliccarla nel Dock) accende Pando, o apre la pagina se è già acceso;
    - «Esci» dal Dock spegne Pando; se Pando si spegne dalla pagina, l'app si chiude da sola;
    - se manca Python di Apple, propone di installarlo.
    Niente variabili che durano tra un'apertura e l'altra: AppleScript le riscriverebbe
    dentro l'app, e la firma non sarebbe più valida."""
    pagina = "http://%s:%d/" % (INDIRIZZO, PORTA)
    valori = {
        "pagina": testo_applescript(pagina),
        "stato": testo_applescript(pagina + "api/stato"),
        "spegni": testo_applescript(pagina + "api/spegni"),
        "origine": testo_applescript("Origin: http://%s:%d" % (INDIRIZZO, PORTA)),
    }
    return """on acceso()
  try
    set codice to do shell script "/usr/bin/curl -s -m 3 -o /dev/null -w '%{{http_code}}' " & quoted form of {stato}
    return codice is "200"
  on error
    return false
  end try
end acceso

on pythonPresente()
  try
    do shell script "/usr/bin/xcode-select -p"
    return true
  on error
    return false
  end try
end pythonPresente

on accendi()
  if not pythonPresente() then
    set r to display dialog "Pando usa Python, che si trova negli «strumenti da riga di comando» di Apple. Sono gratuiti e servono una volta sola." & return & return & "Li installo adesso? Ci vogliono alcuni minuti. Quando hanno finito, riapri Pando." buttons {{"Non ora", "Installa"}} default button "Installa" with title "Pando"
    if button returned of r is "Installa" then
      try
        do shell script "/usr/bin/xcode-select --install"
      end try
    end if
    quit
    return
  end if
  set luogo to POSIX path of (path to me)
  set programma to luogo & "Contents/Resources/pando/pando.py"
  set dati to POSIX path of (path to home folder) & "Library/Application Support/Pando"
  -- Pando parte in sottofondo e apre la pagina da solo
  do shell script "mkdir -p " & quoted form of dati & "; PANDO_APP=" & quoted form of luogo & " PYTHONDONTWRITEBYTECODE=1 /usr/bin/python3 " & quoted form of programma & " --avvio >> " & quoted form of (dati & "/pando.log") & " 2>&1 &"
end accendi

on run
  if acceso() then
    open location {pagina}
  else
    accendi()
  end if
end run

on reopen
  if acceso() then
    open location {pagina}
  else
    accendi()
  end if
end reopen

on idle
  if not acceso() then
    delay 5
    if not acceso() then quit
  end if
  return 30
end idle

on quit
  try
    do shell script "/usr/bin/curl -s -m 3 -X POST -H " & quoted form of {origine} & " -d '{{}}' " & quoted form of {spegni}
  end try
  continue quit
end quit
""".format(**valori)


def testo_applescript(t):
    return '"' + t.replace("\\", "\\\\").replace('"', '\\"') + '"'


FILE_DA_METTERE = ["pando.py", "promemoria.py", "attivita.py", "web/partenza-esempio.json",
                   "web/index.html", "web/app.js", "web/stile.css", "web/tavola.js", "web/guida.js",
                   "web/prima.js", "web/sottofondo.js", "web/manifest.webmanifest",
                   "web/icone/pando-32.png", "web/icone/pando-192.png", "web/icone/pando-512.png",
                   "web/icone/pando-maschera-512.png", "web/icone/apple-touch-icon.png"]


# La finestra del .dmg: sfondo di Pando, l'app a sinistra, Applicazioni a destra.
# Lo sfondo è icona/sfondo-dmg.svg, reso in icona/sfondo-dmg.tiff (a due misure, per gli
# schermi normali e Retina) con: swift icona/rendi-svg.swift ... e tiffutil -cathidpicheck.
FINESTRA_DMG = """
tell application "Finder"
  tell disk "%s"
    open
    set current view of container window to icon view
    set toolbar visible of container window to false
    set statusbar visible of container window to false
    set bounds of container window to {200, 120, 800, 568}
    set opzioni to the icon view options of container window
    set arrangement of opzioni to not arranged
    set icon size of opzioni to 112
    set text size of opzioni to 13
    set background picture of opzioni to file ".background:sfondo.tiff"
    set position of item "%s.app" of container window to {150, 210}
    set position of item "Applicazioni" of container window to {450, 210}
    close
    open
    update without registering applications
    delay 2
    try
      set bounds of container window to {200, 120, 800, 568}
    end try
    delay 1
    close
  end tell
end tell
"""


def crea_dmg(vassoio, destinazione):
    """Crea il .dmg con la finestra curata e l'icona del disco.
    Se il Finder non si lascia comandare, il .dmg viene lo stesso, solo più semplice."""
    grezzo = destinazione.with_name("grezzo.dmg")
    mega = sum(f.stat().st_size for f in vassoio.rglob("*") if f.is_file() and not f.is_symlink()) // 2**20
    subprocess.run(["hdiutil", "create", "-volname", NOME_APP, "-srcfolder", str(vassoio), "-ov",
                    "-fs", "HFS+", "-format", "UDRW", "-size", "%dm" % (mega + 20), str(grezzo)],
                   check=True, capture_output=True)
    uscita = subprocess.run(["hdiutil", "attach", "-readwrite", "-noverify", str(grezzo)],
                            check=True, capture_output=True, text=True).stdout
    disco = Path(uscita.strip().splitlines()[-1].split("\t")[-1].strip())
    try:
        finestra = subprocess.run(["osascript", "-e", FINESTRA_DMG % (disco.name, NOME_APP)],
                                  capture_output=True, text=True)
        if finestra.returncode != 0:
            print("La finestra del .dmg resta semplice: il Finder non ha risposto (%s)"
                  % finestra.stderr.strip())
        # L'icona del disco si mette per ultima, dopo il lavoro del Finder
        shutil.copy2(CARTELLA_APP / "icona" / "Pando.icns", disco / ".VolumeIcon.icns")
        # Il segno "ha un'icona sua" (kHasCustomIcon) nelle informazioni del Finder
        if shutil.which("SetFile"):
            subprocess.run(["SetFile", "-a", "C", str(disco)], capture_output=True)
        else:
            subprocess.run(["xattr", "-wx", "com.apple.FinderInfo", "00000000000000000400" + "0" * 44,
                            str(disco)], capture_output=True)
        subprocess.run(["sync"])
    finally:
        subprocess.run(["hdiutil", "detach", str(disco)], capture_output=True)
    if destinazione.exists():
        destinazione.unlink()
    subprocess.run(["hdiutil", "convert", str(grezzo), "-format", "UDZO", "-o", str(destinazione)],
                   check=True, capture_output=True)
    grezzo.unlink()


def costruisci():
    """Crea dist/Pando.app e dist/Pando.dmg partendo da questa cartella. Non installa niente."""
    dist = CARTELLA_APP / "dist"
    app = dist / (NOME_APP + ".app")
    if dist.exists():
        shutil.rmtree(dist)
    dist.mkdir()
    subprocess.run(["osacompile", "-s", "-o", str(app), "-e", script_app()], check=True)
    risorse = app / "Contents" / "Resources"
    for nome in FILE_DA_METTERE:
        dest = risorse / "pando" / nome
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(CARTELLA_APP / nome, dest)
    shutil.copy2(CARTELLA_APP / "icona" / "Pando.icns", risorse / "applet.icns")
    info = str(app / "Contents" / "Info.plist")
    for chiave, tipo, valore in (("CFBundleIdentifier", "-string", ETICHETTA_AVVIO),
                                 ("CFBundleName", "-string", NOME_APP),
                                 ("CFBundleDisplayName", "-string", NOME_APP),
                                 ("CFBundleShortVersionString", "-string", VERSIONE),
                                 ("CFBundleVersion", "-string", VERSIONE)):
        subprocess.run(["plutil", "-replace", chiave, tipo, valore, info], check=True)
    subprocess.run(["plutil", "-remove", "LSUIElement", info], capture_output=True)
    # L'icona generica di AppleScript sta in Assets.car e avrebbe la precedenza sulla foglia
    subprocess.run(["plutil", "-remove", "CFBundleIconName", info], capture_output=True)
    if (risorse / "Assets.car").exists():
        (risorse / "Assets.car").unlink()
    subprocess.run(["xattr", "-cr", str(app)], check=True)
    # Firma locale, senza account sviluppatore
    subprocess.run(["codesign", "--force", "--deep", "-s", "-", str(app)], check=True, capture_output=True)
    # Il .dmg: l'app e un collegamento ad Applicazioni, per trascinarla dentro
    vassoio = dist / "vassoio"
    vassoio.mkdir()
    shutil.copytree(app, vassoio / app.name, symlinks=True)
    os.symlink("/Applications", vassoio / "Applicazioni")
    (vassoio / ".background").mkdir()
    shutil.copy2(CARTELLA_APP / "icona" / "sfondo-dmg.tiff", vassoio / ".background" / "sfondo.tiff")
    crea_dmg(vassoio, dist / (NOME_APP + ".dmg"))
    shutil.rmtree(vassoio)
    # Resta solo il .dmg: una seconda Pando.app sul Mac confonderebbe il Finder e Spotlight
    shutil.rmtree(app)
    print("Fatto: %s" % (dist / (NOME_APP + ".dmg")))
    return 0


def spegni_se_acceso():
    try:
        richiesta = urllib.request.Request("http://%s:%d/api/spegni" % (INDIRIZZO, PORTA), data=b"{}", method="POST",
                                           headers={"Origin": "http://%s:%d" % (INDIRIZZO, PORTA)})
        urllib.request.urlopen(richiesta, timeout=2)
        time.sleep(1)
    except Exception:
        pass


def main():
    if "--costruisci" in sys.argv:
        sys.exit(costruisci())
    apri = "--senza-browser" not in sys.argv
    try:
        server = ThreadingHTTPServer((INDIRIZZO, PORTA), Gestore)
    except OSError:
        # Pando è già acceso: basta aprire la pagina
        if apri:
            apri_pagina()
        return
    FILE_DATI.parent.mkdir(parents=True, exist_ok=True)
    log("Pando è acceso su http://%s:%d (dati in %s)" % (INDIRIZZO, PORTA, FILE_DATI))
    aggiorna_avvio()
    if apri:
        ricorda_apertura()
        threading.Timer(0.5, apri_pagina).start()
    threading.Thread(target=ciclo, args=(apri,), daemon=True).start()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()

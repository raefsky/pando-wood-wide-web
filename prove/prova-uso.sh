#!/bin/bash
# La parte di prova-debian.sh che gira come utente normale, dentro uno schermo finto.
set -euo pipefail
U=http://127.0.0.1:8765
DATI=$HOME/.local/share/pando
trap 'echo "ERRORE alla riga $LINENO"; cat "$DATI/pando.log" || true; foto errore || true' ERR
foto() { import -window root "$FOTO/$1.png"; }
aspetta() { for _ in $(seq 60); do if eval "$1"; then return 0; fi; sleep 1; done; echo "Atteso invano: $1"; return 1; }
finestra() { xdotool search --onlyvisible --name "$1" >/dev/null 2>&1; }
posta() { curl -fsS -H "Origin: $U" -H "Content-Type: application/json" -d "$2" "$U$1"; }
openbox & sleep 2

echo "- la voce c'è nel menu, con la sua icona"
xfce4-appfinder >/dev/null 2>&1 & aspetta 'finestra "Application Finder"'; sleep 2
xdotool type --delay 80 pando; sleep 2; foto 1-menu
pkill xfce4-appfinder || true

echo "- si apre dalla voce del menu, nel browser"
export PANDO_SEMPRE=1   # i promemoria di giorno e di notte: la prova può girare a qualsiasi ora
gio launch /usr/share/applications/pando.desktop
aspetta 'curl -fs $U/api/stato >/dev/null'
curl -fs $U/api/stato | tee /tmp/stato.json; echo
python3 - <<'P'
import json
s = json.load(open("/tmp/stato.json"))
assert s["sistema"] == "linux" and s["dallApp"] and s["appAlSuoPosto"], s
assert s["cartellaDati"].endswith("/.local/share/pando"), s
P
aspetta 'finestra "Pando"'; sleep 12; foto 2-pagina
[ "$(stat -c %a "$DATI")" = 700 ]

echo "- riaprirlo dal menu non accende un secondo Pando"
gio launch /usr/share/applications/pando.desktop; sleep 3
[ "$(pgrep -fc /usr/share/pando/pando.py)" = 1 ]

echo "- salva i dati"
mkdir -p "$HOME/Progetti/L'orto & il <prato>"; touch "$HOME/Progetti/semi d'autunno.txt"
cat > /tmp/dati.py <<'P'
import json, os, urllib.request, datetime
U = "http://127.0.0.1:8765"
d = json.load(urllib.request.urlopen(U + "/api/dati"))
casa = os.path.expanduser("~/Progetti/")
a = d["ambiti"][0]["id"]
d["progetti"].append({"id": "p1", "nome": "Orto di prova", "ambito": a, "fase": "germoglio", "note": "", "puntatori": [
    {"id": "u1", "tipo": "mac", "indirizzo": casa + "L'orto & il <prato>", "nome": ""},
    {"id": "u2", "tipo": "mac", "indirizzo": casa + "semi d'autunno.txt", "nome": ""}]})
d["scadenze"].append({"id": "s1", "titolo": "Semina & <cura> \\ prova", "ambito": a,
                      "data": (datetime.date.today() + datetime.timedelta(days=1)).isoformat()})
r = urllib.request.Request(U + "/api/dati", data=json.dumps(d).encode(), method="PUT", headers={"Origin": U})
assert json.load(urllib.request.urlopen(r))["ok"]
P
python3 /tmp/dati.py
grep -q "Orto di prova" "$DATI/pando.json"
curl -fsS $U/api/attivita | grep -q '"ok"'
curl -fsS -OJ --output-dir /tmp $U/api/esporta; ls /tmp/pando-copia-*.json

echo "- apre una cartella e mostra un file selezionato"
posta /api/apri "{\"percorso\": \"$HOME/Progetti/L'orto & il <prato>\"}"; echo
aspetta 'finestra "prato"'; foto 3-cartella; pkill -i thunar || true; sleep 1
posta /api/apri "{\"percorso\": \"$HOME/Progetti/semi d'autunno.txt\"}"; echo
aspetta 'finestra "Progetti"'; sleep 1; foto 4-file; pkill -i thunar || true

echo "- si accende con il computer, e smette"
posta /api/avvio '{"attivo": true}'; echo
desktop-file-validate "$HOME/.config/autostart/pando.desktop"; cat "$HOME/.config/autostart/pando.desktop"
posta /api/avvio '{"attivo": false}'; echo
[ ! -e "$HOME/.config/autostart/pando.desktop" ]

echo "- si spegne, e all'accensione manda il promemoria"
posta /api/spegni '{}'; echo; sleep 2
! curl -fs $U/api/stato >/dev/null
pkill firefox || true; sleep 2
gio launch /usr/share/applications/pando.desktop
aspetta 'pgrep -x zenity >/dev/null'; sleep 12
W=$(xdotool search --onlyvisible --class zenity | tail -1); xdotool windowactivate --sync "$W"; sleep 1; foto 5-promemoria
# I tre bottoni si provano direttamente con le finestre vere, dal programma installato
xdotool key Escape; sleep 1
cat > /tmp/finestre.py <<'P'
import subprocess, sys, threading, time
sys.path.insert(0, "/usr/share/pando")
import promemoria
def tasti(foto, *t):
    def fai():
        time.sleep(3)
        w = subprocess.check_output("xdotool search --onlyvisible --class zenity | tail -1", shell=True, text=True).strip()
        subprocess.run(["xdotool", "windowactivate", "--sync", w]); time.sleep(1)
        for x in t:
            subprocess.run(["xdotool"] + x); time.sleep(.5)
        subprocess.run(["import", "-window", "root", "%s/%s.png" % (sys.argv[1], foto)])
        subprocess.run(["xdotool", "key", "Return"])
    threading.Thread(target=fai).start()
bottoni = ["Sposta…", "Apri Pando", "Va bene"]
viste = []
for n in range(3):
    tasti("6-bottone-%d" % n, *([["key", "Tab"]] * n))
    viste.append(promemoria.finestra("Domani: Semina & <cura> \\ prova", bottoni, "Va bene"))
print(viste); assert sorted(viste) == sorted(bottoni), viste
tasti("7-scelta", ["key", "Down"], ["key", "Up"])
v = promemoria.scegli("Di quanto sposto «Semina & <cura> \\ prova»?", [x[0] for x in promemoria.SPOSTAMENTI])
print(v); assert v == "di un giorno", v
tasti("8-motivo", ["type", "piove"])
r = promemoria.chiedi_riga("La sposto al 3 marzo.\nPerché? Una riga, se ti va.")
print(r); assert r == (True, "piove"), r
P
python3 -B /tmp/finestre.py "$FOTO"

echo "- «Togli Pando» mette i dati nel Cestino"
posta /api/togli '{"dati": true}'; echo; sleep 2
[ ! -e "$DATI/pando.json" ]
ls "$HOME/.local/share/Trash/files/pando/pando.json"
! curl -fs $U/api/stato >/dev/null

#!/bin/bash
# Prova il pacchetto su un Debian 13 usa e getta (lo lancia .github/workflows/debian.yml, da root).
#   prove/prova-debian.sh dist/pando_X_all.deb cartella-delle-foto
# Lo installa, lo apre dalla voce del menu, usa le sue funzioni e lo toglie. Al primo errore si ferma.
set -euo pipefail
DEB=$(realpath "$1"); FOTO=$(realpath -m "$2"); mkdir -p "$FOTO"; chmod 777 "$FOTO"
export DEBIAN_FRONTEND=noninteractive LANG=C.UTF-8
passo() { echo; echo "=== $*"; }

passo "Sistema"
. /etc/os-release; echo "$PRETTY_NAME, $(dpkg --print-architecture)"
[ "$VERSION_ID" = 13 ] && [ "$(dpkg --print-architecture)" = amd64 ]

passo "Installazione"
apt-get install -y "$DEB" >/tmp/apt.log 2>&1 || { tail -30 /tmp/apt.log; exit 1; }
dpkg -s pando | grep -E "^(Status|Version|Architecture)"
dpkg --verify pando
echo "Strumenti per la prova..."
apt-get install -y --no-install-recommends lintian desktop-file-utils xvfb xauth dbus-x11 openbox thunar \
  xfce4-appfinder adwaita-icon-theme librsvg2-common xdotool imagemagick x11-utils curl fonts-dejavu gvfs-daemons procps >/tmp/apt2.log 2>&1 \
  || { tail -30 /tmp/apt2.log; exit 1; }

passo "Controlli sul pacchetto"
desktop-file-validate /usr/share/applications/pando.desktop
lintian --fail-on error "$DEB"

passo "Uso, da utente normale"
useradd -m -s /bin/bash prova
cp "$(dirname "$0")/prova-uso.sh" /tmp/prova-uso.sh; chmod 755 /tmp/prova-uso.sh
runuser -u prova -- env -i HOME=/home/prova USER=prova PATH=/usr/bin:/bin LANG=C.UTF-8 FOTO="$FOTO" \
  xvfb-run -a -s "-screen 0 1280x900x24" dbus-run-session -- bash /tmp/prova-uso.sh

passo "Disinstallazione"
runuser -u prova -- mkdir -p /home/prova/.local/share/pando
runuser -u prova -- touch /home/prova/.local/share/pando/resta
apt-get purge -y pando >/tmp/apt3.log 2>&1
for f in /usr/bin/pando /usr/share/pando /usr/share/applications/pando.desktop /usr/share/icons/hicolor/scalable/apps/pando.svg; do
  [ ! -e "$f" ] || { echo "Rimasto: $f"; exit 1; }
done
[ -e /home/prova/.local/share/pando/resta ]
echo "Tolto tutto, e i dati dell'utente non sono stati toccati."
echo; echo "TUTTE LE PROVE PASSATE"

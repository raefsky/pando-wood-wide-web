#!/bin/sh
# Doppio clic per accendere Pando e aprire la pagina nel browser.
# Per spegnerlo: chiudi questa finestra del Terminale.
cd "$(dirname "$0")"
exec /usr/bin/python3 pando.py

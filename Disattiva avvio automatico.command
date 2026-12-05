#!/bin/sh
# Doppio clic: Pando non si accenderà più da solo, e si spegne.
cd "$(dirname "$0")"
/usr/bin/python3 pando.py --disinstalla
echo
echo "Puoi chiudere questa finestra."

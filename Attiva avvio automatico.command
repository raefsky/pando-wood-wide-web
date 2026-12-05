#!/bin/sh
# Doppio clic: Pando si accenderà da solo ogni volta che accendi il Mac.
cd "$(dirname "$0")"
/usr/bin/python3 pando.py --installa
echo
echo "Puoi chiudere questa finestra."

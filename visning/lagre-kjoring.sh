#!/bin/sh
# Lagrer siste kjøring som en fixture, så den kan spilles av senere:
#
#   ./visning/lagre-kjoring.sh lekkasje
#   → http://localhost:8080/visning/?kilde=replay&fil=fixtures/lekkasje
#
# Kopierer bare. logg/ røres ikke.
set -eu

if [ $# -ne 1 ]; then
  echo "Bruk: $0 <navn>" >&2
  exit 1
fi

her=$(cd "$(dirname "$0")" && pwd)
logg="$her/../logg"
navn=$(basename "$1")

if [ ! -s "$logg/verksted.js" ]; then
  echo "Fant ingen hendelseslogg i $logg/verksted.js. Kjør backend først." >&2
  exit 1
fi

cp "$logg/verksted.js" "$her/fixtures/$navn.logg.js"
if [ -s "$logg/tavle.js" ]; then
  cp "$logg/tavle.js" "$her/fixtures/$navn.tavle.js"
else
  echo "Ingen tavle i $logg/tavle.js. Lagrer bare loggen." >&2
fi
echo "Lagret. Spill av med ?kilde=replay&fil=fixtures/$navn"

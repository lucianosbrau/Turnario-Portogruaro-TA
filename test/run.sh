#!/bin/sh
# Esegue tutte le suite di collaudo del Turnario TA Portogruaro.
# Prerequisiti: node >= 18, esbuild e jsdom (npm install --no-save esbuild jsdom,
# oppure in /tmp/node_modules con NODE_PATH=/tmp/node_modules).
# Fallimento di una suite = uscita con codice != 0.
REPO="$(cd "$(dirname "$0")/.." && pwd)"
export TURNARIO_REPO="$REPO"
export TZ="Europe/Rome"   # collaudi sulle date: fuso del distaccamento
BUNDLE="${APP_BUNDLE:-/tmp/turnario-pg-app-bundle.js}"
SOGLIA_BUNDLE="${SOGLIA_BUNDLE:-/tmp/turnario-pg-app-bundle-soglia.js}"
export ENGINE_BUNDLE="/tmp/turnario-pg-engine-bundle.mjs"
export STORE_BUNDLE="/tmp/turnario-pg-store-bundle.mjs"
export LOCK_BUNDLE="/tmp/turnario-pg-lock-bundle.mjs"
export APP_BUNDLE="$BUNDLE"
export SOGLIA_BUNDLE
export NODE_PATH="/tmp/node_modules${NODE_PATH:+:$NODE_PATH}"

if [ -x "$REPO/node_modules/.bin/esbuild" ]; then ESB="$REPO/node_modules/.bin/esbuild";
elif [ -n "$ESBUILD_BIN" ]; then ESB="$ESBUILD_BIN";
elif [ -x /tmp/node_modules/.bin/esbuild ]; then ESB="/tmp/node_modules/.bin/esbuild";
else ESB="esbuild"; fi

echo "== build bundle"
"$ESB" "$REPO/js/main.js" --bundle --outfile="$BUNDLE" --format=iife || exit 1
"$ESB" "$REPO/js/engine.js" --bundle --format=esm --outfile="$ENGINE_BUNDLE" || exit 1
"$ESB" "$REPO/js/store.js" --bundle --format=esm --outfile="$STORE_BUNDLE" || exit 1
"$ESB" "$REPO/js/lock.js" --bundle --format=esm --outfile="$LOCK_BUNDLE" || exit 1

# bundle variante con SOGLIA_AUTISTI_MIN = 5, per collaudare il ramo della
# soglia con un valore diverso da quello di config (2)
SRC=/tmp/turnario-pg-src-soglia
rm -rf "$SRC"; mkdir -p "$SRC"
cp -r "$REPO/js" "$SRC/js"
sed -i -E 's/SOGLIA_AUTISTI_MIN = (null|[0-9]+)/SOGLIA_AUTISTI_MIN = 5/' "$SRC/js/config.js"
grep -q "SOGLIA_AUTISTI_MIN = 5" "$SRC/js/config.js" || { echo "== patch soglia non applicato"; exit 1; }
"$ESB" "$SRC/js/main.js" --bundle --outfile="$SOGLIA_BUNDLE" --format=iife || exit 1

FAIL=0
for t in reg-statico reg-conteggi-soglie reg-cancellazione reg-export-excel; do
  echo "== $t"
  node "$REPO/test/$t.js"
  rc=$?
  if [ "$rc" -ne 0 ]; then echo "== $t USCITA CON CODICE $rc"; FAIL=1; fi
done
for t in reg-motore reg-oggi reg-lock; do
  echo "== $t"
  node "$REPO/test/$t.mjs"
  rc=$?
  if [ "$rc" -ne 0 ]; then echo "== $t USCITA CON CODICE $rc"; FAIL=1; fi
done
if [ "$FAIL" = "0" ]; then echo "== TUTTE LE SUITE PASSATE"; else echo "== ALMENO UNA SUITE FALLITA"; fi
exit $FAIL

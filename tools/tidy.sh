#!/bin/bash
# tidy.sh <file.mjs>...: lays code out to be read by strangers. PRETTIER=/path/to/prettier/bin/prettier.cjs (npm package prettier, 3.10.3).
set -eu
node "${PRETTIER:?point PRETTIER to prettier.cjs}" --no-config --print-width 110 --write "$@"
# Prettier leaves comments as they are: break the long ones too.
for f; do awk '/^ *\/\/ / && length($0) > 110 { i = $0; sub(/\/\/.*/, "", i); n = split(substr($0, length(i) + 4), w, " "); l = i "//"
  for (k = 1; k <= n; k++) { if (length(l) + length(w[k]) > 108) { print l; l = i "//" } l = l " " w[k] } print l; next } 1' "$f" > "$f.new"; cat "$f.new" > "$f"; rm "$f.new"; done

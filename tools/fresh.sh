#!/bin/bash
# build into a scratch folder and reload the test page: TB=<folder served on 4183> WS=<file> tools/fresh.sh
npx vite build --outDir "$TB" --emptyOutDir 2>&1 | grep -iE "error|built"; URL0=http://localhost:4183/ node tools/reload.mjs

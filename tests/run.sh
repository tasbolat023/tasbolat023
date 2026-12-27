#!/bin/sh
set -e
npx esbuild tests/unit.test.ts --bundle --platform=node --format=esm --log-level=warning --outfile=.tmp/unit.test.mjs
node --test .tmp/unit.test.mjs tests/rls.test.mjs
npx vite build --logLevel warn
node tests/e2e.mjs
node tests/trello.e2e.mjs
node tests/features.e2e.mjs
node tests/reflect.e2e.mjs

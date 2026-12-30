#!/bin/sh
set -e
# тесттер нақты серверге қосылмайды
export VITE_SUPABASE_URL= VITE_SUPABASE_KEY=
npx esbuild tests/unit.test.ts --bundle --platform=node --format=esm --log-level=warning --outfile=.tmp/unit.test.mjs
npx esbuild tests/split.test.ts --bundle --platform=node --format=esm --log-level=warning --outfile=.tmp/split.test.mjs
npx esbuild tests/habits.test.ts --bundle --platform=node --format=esm --log-level=warning --outfile=.tmp/habits.test.mjs
npx esbuild tests/money.test.ts --bundle --platform=node --format=esm --log-level=warning --outfile=.tmp/money.test.mjs
npx esbuild tests/track.test.ts --bundle --platform=node --format=esm --log-level=warning --outfile=.tmp/track.test.mjs
node --test .tmp/track.test.mjs .tmp/money.test.mjs .tmp/unit.test.mjs .tmp/split.test.mjs .tmp/habits.test.mjs tests/rls.test.mjs
npx tsc --noEmit
npx vite build --logLevel warn
node tests/e2e.mjs
node tests/trello.e2e.mjs
node tests/features.e2e.mjs
node tests/reflect.e2e.mjs
node tests/safety.e2e.mjs
node tests/english.e2e.mjs
node tests/turnik.e2e.mjs
node tests/habits.e2e.mjs
node tests/today.e2e.mjs
node tests/yesterday.e2e.mjs
node tests/money.e2e.mjs
node tests/track.e2e.mjs
node tests/fix.e2e.mjs

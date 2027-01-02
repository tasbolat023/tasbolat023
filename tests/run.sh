#!/bin/sh
set -e
# тесттер нақты серверге қосылмайды
export VITE_SUPABASE_URL= VITE_SUPABASE_KEY=
sh tests/unit.sh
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
node tests/life.e2e.mjs
node tests/session.e2e.mjs
node tests/topics.e2e.mjs
node tests/plan.e2e.mjs
node tests/lifecal.e2e.mjs
node tests/counts.e2e.mjs
node tests/weekrate.e2e.mjs
node tests/slip.e2e.mjs
node tests/food.e2e.mjs
node tests/focus.e2e.mjs
node tests/amount.e2e.mjs
node tests/self.e2e.mjs
node tests/evening.e2e.mjs
node tests/goalstep.e2e.mjs
node tests/parts.e2e.mjs
node tests/link.e2e.mjs
node tests/lifts.e2e.mjs
node tests/body.e2e.mjs
node tests/calc.e2e.mjs
node tests/quick.e2e.mjs
node tests/full.e2e.mjs
node tests/family.e2e.mjs
node tests/library.e2e.mjs
node tests/libday.e2e.mjs
node tests/pairs.e2e.mjs
node tests/hide.e2e.mjs
node tests/work.e2e.mjs
node tests/effect.e2e.mjs

#!/bin/sh
set -e
export VITE_SUPABASE_URL= VITE_SUPABASE_KEY=
npx esbuild tests/unit.test.ts --bundle --platform=node --format=esm --log-level=warning --outfile=.tmp/unit.test.mjs
npx esbuild tests/split.test.ts --bundle --platform=node --format=esm --log-level=warning --outfile=.tmp/split.test.mjs
npx esbuild tests/habits.test.ts --bundle --platform=node --format=esm --log-level=warning --outfile=.tmp/habits.test.mjs
npx esbuild tests/money.test.ts --bundle --platform=node --format=esm --log-level=warning --outfile=.tmp/money.test.mjs
npx esbuild tests/track.test.ts --bundle --platform=node --format=esm --log-level=warning --outfile=.tmp/track.test.mjs
npx esbuild tests/life.test.ts --resolve-extensions=.ts,.tsx,.js,.mjs,.json --bundle --platform=node --format=esm --log-level=warning --outfile=.tmp/life.test.mjs
npx esbuild tests/plan.test.ts --bundle --platform=node --format=esm --log-level=warning --outfile=.tmp/plan.test.mjs
npx esbuild tests/lifecal.test.ts --bundle --platform=node --format=esm --log-level=warning --outfile=.tmp/lifecal.test.mjs
npx esbuild tests/food.test.ts --bundle --platform=node --format=esm --log-level=warning --outfile=.tmp/food.test.mjs
npx esbuild tests/self.test.ts --bundle --platform=node --format=esm --log-level=warning --outfile=.tmp/self.test.mjs
npx esbuild tests/amount.test.ts --bundle --platform=node --format=esm --log-level=warning --outfile=.tmp/amount.test.mjs
npx esbuild tests/body.test.ts --bundle --platform=node --format=esm --log-level=warning --outfile=.tmp/body.test.mjs
npx esbuild tests/merge.test.ts --bundle --platform=node --format=esm --log-level=warning --outfile=.tmp/merge.test.mjs
npx esbuild tests/family.test.ts --bundle --platform=node --format=esm --log-level=warning --outfile=.tmp/family.test.mjs
npx esbuild tests/library.test.ts --bundle --platform=node --format=esm --log-level=warning --outfile=.tmp/library.test.mjs
npx esbuild tests/path.test.ts --bundle --platform=node --format=esm --log-level=warning --outfile=.tmp/path.test.mjs
npx esbuild tests/effect.test.ts --resolve-extensions=.ts,.tsx,.js,.mjs,.json --bundle --platform=node --format=esm --log-level=warning --outfile=.tmp/effect.test.mjs
npx esbuild tests/work.test.ts --bundle --platform=node --format=esm --log-level=warning --outfile=.tmp/work.test.mjs
node --test --test-force-exit .tmp/work.test.mjs .tmp/path.test.mjs .tmp/effect.test.mjs .tmp/library.test.mjs .tmp/family.test.mjs .tmp/merge.test.mjs .tmp/body.test.mjs .tmp/self.test.mjs .tmp/amount.test.mjs .tmp/food.test.mjs .tmp/lifecal.test.mjs .tmp/plan.test.mjs .tmp/life.test.mjs .tmp/track.test.mjs .tmp/money.test.mjs .tmp/unit.test.mjs .tmp/split.test.mjs .tmp/habits.test.mjs tests/rls.test.mjs

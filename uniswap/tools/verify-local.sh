#!/bin/sh
# Local only: never broadcast, load .env, spend, or mutate shared spine.
set -eu
ROOT=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
FORGE="$ROOT/bin/forge"
python3 -B -I "$ROOT/test/test_fixtures.py"
python3 -B -I "$ROOT/tools/build_uniswap_fixtures.py"
python3 -B -I "$ROOT/tools/build_differential.py"
# Upstream PoolManager has exact pragma 0.8.26. Preserve pinned source bytes;
# compile it separately. Sentinel product, tests and actual BNN remain 0.8.30.
"$FORGE" build --root "$ROOT" --use 0.8.26 --contracts tools --skip test AdversarialHelpers SentinelTraceHarness --out core-out --cache-path core-cache --sizes
"$FORGE" build --root "$ROOT" --sizes
"$FORGE" test --root "$ROOT" -vv

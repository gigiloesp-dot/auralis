#!/usr/bin/env bash
# Build the audited source overlay in a NEW, isolated directory. No service is
# started, no game state is copied and no existing installation is modified.
set -euo pipefail
[ "$#" -eq 2 ] || { echo 'Usage: prepare-staging.sh Auralis_Approved_Test_Source.zip NEW_DIRECTORY' >&2; exit 2; }
src="$(cd "$(dirname "$0")" && pwd)"
checkpoint="$src/../resume-checkpoint.sh"
expected="360aa12de757a69abbc0da999611b7df9aaedd989d21839b77e49f7dcbe147ff"
[[ "$(sha256sum -- "$1" | cut -d ' ' -f1)" == "$expected" ]] || { echo 'Different source archive: stop; do not force the patch.' >&2; exit 3; }
[[ ! -e "$2" && ! -L "$2" ]] || { echo 'Target must not already exist.' >&2; exit 4; }
bash "$checkpoint" "$1" "$2"
cd -- "$2"
patch --batch --forward --fuzz=0 -p1 --dry-run < "$src/compact-monster-snapshots.patch"
patch --batch --forward --fuzz=0 -p1 < "$src/compact-monster-snapshots.patch"
sha256sum --strict -c <<'HASHES'
ebfc55e9092aee44475a54d107017c3a2463d6dee9a20c87274813e98a5cce42  game/js/fieldTupleWire.js
a89709764e97b214f1388d540919666a35c93d459f6c67846b66e56c5d1e44f7  game/js/onlineAlpha.js
2efc06a6323092dc4f3b2fbd47d91b76f89ec98ebde1f7d4910a399e703681e1  server/fieldCombat.mjs
2e3319a268b4fb3e6d94757bcd631d2ea675efcc80f13f37de9f158a718e16d9  server/sharedMonsters.mjs
59cd2485a79c9f97eae269ba7794e3c50b1d47f4301f88825a38937bf1675342  server/start.mjs
HASHES
for f in game/js/fieldTupleWire.js game/js/onlineAlpha.js server/{fieldCombat,sharedMonsters,start}.mjs; do node --check "$f"; done
printf '%s\n' 'Staged source only. No assets, account data, server start, or deployment.'

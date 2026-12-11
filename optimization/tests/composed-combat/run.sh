#!/bin/sh
set -eu
[ "${AURALIS_WORKER_COMPOSED_TEST:-0}" = "1" ]
[ -n "${AURALIS_FIXTURE_SOURCE:-}" ]
p=$(cd "$(dirname "$0")" && pwd)
source_dir=$(cd "$AURALIS_FIXTURE_SOURCE" && pwd)
test -f "$source_dir/server/accounts.mjs"
test -f "$source_dir/game/js/monsters/MonsterStream.js"
dir=$(mktemp -d)
trap 'rm -rf "$dir"' EXIT
ln -s "$source_dir" "$dir/combined-long"
mkdir -p "$dir/pilot/runtime/server"
cp "$p/"*.mjs "$dir/pilot/"
ln -s "$source_dir/game" "$dir/pilot/runtime/game"
for file in "$source_dir/server/"*.mjs; do
  case "${file##*/}" in
    accounts.mjs|sharedFieldLoot.mjs) cp "$file" "$dir/pilot/runtime/server/";;
    *) ln -s "$file" "$dir/pilot/runtime/server/";;
  esac
done
patch -fs "$dir/pilot/runtime/server/accounts.mjs" < "$p/../../worker/composed-base-accountstore.patch"
patch -fs "$dir/pilot/runtime/server/accounts.mjs" < "$p/../../worker/composed-accountstore.patch"
patch -fs "$dir/pilot/runtime/server/sharedFieldLoot.mjs" < "$p/../../worker/composed-public-loot.patch"
AURALIS_WORKER_ACCOUNTSTORE_TEST=1 node "$dir/pilot/entry.mjs"

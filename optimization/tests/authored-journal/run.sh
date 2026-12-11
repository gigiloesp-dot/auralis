#!/bin/sh
set -eu
[ "${AURALIS_WORKER_DYNAMIC_AUTHORED_TEST:-0}" = "1" ]
[ -n "${AURALIS_FIXTURE_SOURCE:-}" ]
p=$(cd "$(dirname "$0")" && pwd)
source_dir=$(cd "$AURALIS_FIXTURE_SOURCE" && pwd)
test -f "$source_dir/server/accounts.mjs"
test -f "$source_dir/game/js/monsters/MonsterStream.js"
dir=$(mktemp -d)
trap 'rm -rf "$dir"' EXIT
ln -s "$source_dir" "$dir/combined-long"
mkdir -p "$dir/worker-accountstore/runtime/server" "$dir/pilot"
cp "$p/"*.mjs "$dir/pilot/"
ln -s "$source_dir/game" "$dir/worker-accountstore/runtime/game"
for file in "$source_dir/server/"*.mjs; do
  case "${file##*/}" in
    accounts.mjs|sharedFieldLoot.mjs) cp "$file" "$dir/worker-accountstore/runtime/server/";;
    *) ln -s "$file" "$dir/worker-accountstore/runtime/server/";;
  esac
done
patch -fs "$dir/worker-accountstore/runtime/server/accounts.mjs" < "$p/../../worker/composed-base-accountstore.patch"
AURALIS_WORKER_ACCOUNTSTORE_TEST=1 node "$dir/pilot/entry.mjs"

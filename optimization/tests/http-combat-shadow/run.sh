#!/bin/sh
set -eu
[ "${AURALIS_HTTP_SHADOW_HARNESS:-0}" = "1" ]
[ -n "${AURALIS_FIXTURE_SOURCE:-}" ]
p=$(cd "$(dirname "$0")" && pwd)
source_dir=$(cd "$AURALIS_FIXTURE_SOURCE" && pwd)
test -f "$source_dir/server/start.mjs"
test -f "$source_dir/game/js/monsters/MonsterStream.js"
dir=$(mktemp -d)
trap 'rm -rf "$dir"' EXIT
ln -s "$source_dir" "$dir/combined-long"
mkdir -p "$dir/pilot/runtime/server"
cp "$p/"*.mjs "$dir/pilot/"
ln -s "$source_dir/game" "$dir/pilot/runtime/game"
for file in "$source_dir/server/"*.mjs; do
  case "${file##*/}" in
    start.mjs) cp "$file" "$dir/pilot/runtime/server/";;
    *) ln -s "$file" "$dir/pilot/runtime/server/";;
  esac
done
ln -s "$dir/pilot/shadow.mjs" "$dir/pilot/runtime/server/localShadow.mjs"
patch -fs "$dir/pilot/runtime/server/start.mjs" < "$p/start-shadow.patch"
node "$dir/pilot/entry.mjs"

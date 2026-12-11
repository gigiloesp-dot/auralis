#!/bin/sh
set -eu
[ "${AURALIS_PROJECTILE_CHECKPOINT_TEST:-0}" = "1" ]
[ -n "${AURALIS_FIXTURE_SOURCE:-}" ]
p=$(cd "$(dirname "$0")" && pwd)
source_dir=$(cd "$AURALIS_FIXTURE_SOURCE" && pwd)
test -f "$source_dir/server/fieldSkills.mjs"
test -f "$source_dir/game/js/monsters/MonsterStream.js"
dir=$(mktemp -d)
trap 'rm -rf "$dir"' EXIT
ln -s "$source_dir" "$dir/combined-long"
mkdir "$dir/pilot"
cp "$p/"*.mjs "$dir/pilot/"
node "$dir/pilot/entry.mjs"

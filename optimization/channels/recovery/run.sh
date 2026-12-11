#!/bin/sh
set -eu
[ "${AURALIS_CHANNEL_RECOVERY_LAB:-0}" = "1" ]
repo=$(cd "$(dirname "$0")/../.." && pwd)
source_dir=$(cd "${AURALIS_CHANNEL_CLOCK_FIXTURE:?set exact isolated fixture with both clock/transport patches}" && pwd)
[ -f "$source_dir/server/fieldClock.mjs" ]
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
ln -s "$source_dir" "$tmp/combined-long"
mkdir -p "$tmp/pilot/runtime/server"
cp "$repo/tests/composed-combat/"*.mjs "$tmp/pilot/"
ln -s "$source_dir/game" "$tmp/pilot/runtime/game"
for file in "$source_dir/server/"*.mjs; do
 case "${file##*/}" in
  accounts.mjs|sharedFieldLoot.mjs) cp "$file" "$tmp/pilot/runtime/server/";;
  *) ln -s "$file" "$tmp/pilot/runtime/server/";;
 esac
done
p="$repo/channels/recovery"
(cd "$tmp/pilot" && patch --fuzz=0 -fs -p1 < "$p/process-transport.patch" && patch --fuzz=0 -fs -p1 < "$p/clock-contract.patch")
python3 "$p/prepare-store.py" "$repo/worker" "$tmp/pilot/runtime/server"
AURALIS_WORKER_COMPOSED_TEST=1 AURALIS_WORKER_ACCOUNTSTORE_TEST=1 node "$tmp/pilot/entry.mjs"

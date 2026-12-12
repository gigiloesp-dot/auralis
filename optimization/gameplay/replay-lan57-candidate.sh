#!/usr/bin/env bash
# Restore a new, fully isolated LAN57 test tree. This never starts or patches a server.
set -euo pipefail
if [[ $# -ne 3 ]]; then
 echo "Usage: $0 SAFE_SMOKE_ARCHIVE OPTIMIZATION_CHECKOUT NEW_TEST_DIRECTORY" >&2
 exit 2
fi
smoke=$(realpath -- "$1")
patchroot=$(realpath -- "$2")/optimization
out=$3
[[ -d "$patchroot/channels" && -d "$patchroot/gameplay" ]] || { echo "Use a checkout of the optimization branch." >&2; exit 2; }
printf '%s  %s\n' 682319d8a4db323b2c862ad7ae47fc90a35869a8312b465e8549cdd246652d9d "$smoke" | sha256sum --check
mkdir -- "$out"
unzip -q "$smoke" -d "$out"
cd "$out"
apply(){ local patch=$1;shift;git apply --ignore-space-change --whitespace=nowarn "$@" "$patch"; }
for p in qualification-runtime qualification-tests windows-load-guard-lab measured-memory-preset-lab stability-integrated-runtime stability-integrated-tests;do
 apply "$patchroot/channels/LAN57-$p.patch"
done
for p in gameplay-convergence-runtime gameplay-convergence-qa;do apply "$patchroot/gameplay/LAN57-$p.patch";done
apply "$patchroot/gameplay/LAN57-weapon-jewelry-affixes.patch" --include=game/js/equipment/rarity.js --include=server/affix-scope.test.mjs
apply "$patchroot/gameplay/LAN57-greenhills-bridge.patch"
apply "$patchroot/gameplay/LAN57-region-bridges-and-gear-drops.patch" --include='*addedRegionBridges.js' --include='*regionContent.js' --include='*regional-bridge-sweep.test.mjs'
for p in mirror-oasis-footbridges eastern-giant-packs world-clearance-converged quest-journal-converged quest-map-dot-test pk-two-item-atomic death-protections-atomic monster-short-labels admin-level-grant monster-online-feed-labels capital-superbosses staff-god-pve-travel physical-gold hide-world-jewelry admin-hud-below-pvp character-appearance-tab monster-bounded-route siege-door-entry chest-webgl-arcs world-edge-backdrop atlas-hunting-ranges boss-respawn-ribbon safe-city-building-fade forest-obstacle-audit chat-filter-locales; do
 apply "$patchroot/gameplay/LAN57-$p.patch"
done
printf 'Isolated candidate files restored. No process has been started.\n'

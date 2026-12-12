#!/usr/bin/env bash
set -u
cd "$(dirname "$0")"
out="$PWD/results-v2"; mkdir -p "$out"
run() {
  local build="$1" label="$2" pattern="$3"; shift 3
  printf '%s started %s\n' "$(date -u +%FT%TZ)" "$label" >> "$out/progress"
  (cd "$build" && env "$@" node --test --test-reporter=spec --test-name-pattern="$pattern" server/channel-lab.test.mjs) > "$out/$label.log" 2>&1
  local code=$?
  printf '%s exited %s %s\n' "$(date -u +%FT%TZ)" "$label" "$code" >> "$out/progress"
  return 0
}
bench() {
 local build="$1" label="$2" stage="$3" duration="$4"
 run "$build" "$label" "channel capacity fixture" AURALIS_RUN_CHANNEL_LOAD=1 AURALIS_CHANNEL_QUALIFIED_LOAD=1 AURALIS_CHANNEL_LIMITED_PROFILE_LOAD=1 AURALIS_CHANNEL_SUSTAIN_LOAD=1 AURALIS_CHANNEL_LOAD_SECONDS="$duration" AURALIS_CHANNEL_STUDY_CHANNELS="$stage" AURALIS_CHANNEL_STUDY_TRACE="$out/$label.ndjson"
}
bench combined combined-stability 3 90
bench soak 1-channel-matrix 1 90
bench soak 2-channel-matrix 2 90
bench soak 3-channel-matrix 3 90
bench soak three-channels-30min 3 1800

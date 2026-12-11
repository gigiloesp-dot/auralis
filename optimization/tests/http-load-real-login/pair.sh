#!/bin/bash
set -euo pipefail
[ "${AURALIS_SYNTHETIC_HTTP_LOAD:-0}" = "1" ]
: "${AURALIS_TEST_SOURCE:?isolate the input source explicitly}"
d="$(cd "$(dirname "$0")"&&pwd)"
gate="$(mktemp -d /tmp/auralis-load-pair-XXXXXX)"
p0=''; p1=''
takedown(){ for p in "$p0" "$p1";do if [ -n "$p" ];then kill "$p" 2>/dev/null || true;fi;done; rm -rf "$gate"; }
trap takedown EXIT
first="${1:-offset}"; count="${2:-100}"; ms="${3:-45000}"
case "$first" in offset) second=base;; base) second=offset;; *) exit 2;; esac
export AURALIS_SYNTHETIC_PAIR_GATE="$gate"
case "${AURALIS_PAIR_CANDIDATE:-snapshot-offsets}" in
 snapshot-offsets) flag=AURALIS_SNAPSHOT_INDEX_OFFSETS ;;
 walk-bounds) flag=AURALIS_WALK_BOUNDS_TEST ;;
 caravan-lookup) flag=AURALIS_CARAVAN_LOOKUP_TEST ;;
 *) exit 2 ;;
esac
env AURALIS_SYNTHETIC_PAIR_ID=offset "$flag=1" bash "$d/run.sh" "$count" "$ms" dispersed >"$gate/offset.out" & p1=$!
env AURALIS_SYNTHETIC_PAIR_ID=base "$flag=0" bash "$d/run.sh" "$count" "$ms" dispersed >"$gate/base.out" & p0=$!
until [[ -f "$gate/offset.ready" && -f "$gate/base.ready" ]];do
 kill -0 "$p0"&&kill -0 "$p1"
 sleep 1
done
finish_trial(){
 local who="$1"
 touch "$gate/$who.go"
 if [[ "$who" == base ]];then wait "$p0";p0='';else wait "$p1";p1='';fi
 printf 'PAIR_TRIAL %s\n' "$who"
 cat "$gate/$who.out"
}
finish_trial "$first"
finish_trial "$second"

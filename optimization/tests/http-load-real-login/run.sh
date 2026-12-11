#!/bin/bash
set -euo pipefail
[ "${AURALIS_SYNTHETIC_HTTP_LOAD:-0}" = "1" ]
: "${AURALIS_TEST_SOURCE:?isolate the input source explicitly}"
d="$(cd "$(dirname "$0")"&&pwd)"
test_source="$(realpath "$AURALIS_TEST_SOURCE")"
[ -f "$test_source/server/start.mjs" ]
fixture="$(mktemp -d /tmp/auralis-http-load-XXXXXX)"
p=''
relay_pid=''
clean(){ if [ -n "$relay_pid" ];then kill "$relay_pid" 2>/dev/null || true; wait "$relay_pid" 2>/dev/null || true;fi; if [ -n "$p" ];then kill "$p" 2>/dev/null || true; wait "$p" 2>/dev/null || true;fi; rm -rf "$fixture"; }
trap clean EXIT
count="${1:-10}"; ms="${2:-6500}"; mode="${3:-dispersed}"
cpu_sample="${AURALIS_CPU_SAMPLE:-0}"; profile_args=()
if [[ "$cpu_sample" == 1 ]]; then profile_args=(--require "$d/profile.cjs"); elif [[ "$cpu_sample" != 0 ]];then exit 2;fi
loop_tail="${AURALIS_LOOP_TAIL_TEST:-0}"
if [[ "$loop_tail" == 1 ]];then
 [[ "$cpu_sample" == 0 ]]
 profile_args+=(--require "$d/server-loop.cjs")
elif [[ "$loop_tail" != 0 ]];then exit 2
fi


AURALIS_SYNTHETIC_HTTP_LOAD=1 node "$d/seed.mjs" "$test_source" "$fixture" "$mode" "$count"
boot_started="$(date +%s%3N)"
(cd "$fixture" && exec env -i "PATH=$PATH" "HOME=$HOME" LC_ALL=C.UTF-8 TZ=UTC HOST=127.0.0.1 PORT=0 AURALIS_CPU_SAMPLE="$cpu_sample" AURALIS_CPU_RESULT="$fixture/cpu-summary.json" AURALIS_CPU_SOURCE="$test_source" AURALIS_CLOCK_TIMING_TEST="${AURALIS_CLOCK_TIMING_TEST:-0}" AURALIS_SNAPSHOT_INDEX_OFFSETS="${AURALIS_SNAPSHOT_INDEX_OFFSETS:-0}" AURALIS_MONSTER_ACTIVATION_GRID="${AURALIS_MONSTER_ACTIVATION_GRID:-0}" AURALIS_WALK_BOUNDS_TEST="${AURALIS_WALK_BOUNDS_TEST:-0}" AURALIS_CARAVAN_LOOKUP_TEST="${AURALIS_CARAVAN_LOOKUP_TEST:-0}" AURALIS_ACCOUNT_READ_DIAG="${AURALIS_ACCOUNT_READ_DIAG:-0}" AURALIS_PREWARM_PUBLIC_AREAS="${AURALIS_PREWARM_PUBLIC_AREAS:-0}" AURALIS_PREWARM_WORKERS="${AURALIS_PREWARM_WORKERS:-0}" AURALIS_LOOP_TAIL_TEST="$loop_tail" AURALIS_TAIL_SPANS_TEST="${AURALIS_TAIL_SPANS_TEST:-0}" AURALIS_HTTP_PATH_TEST="${AURALIS_HTTP_PATH_TEST:-0}" AURALIS_KERNEL_TIMING_TEST="${AURALIS_KERNEL_TIMING_TEST:-0}" AURALIS_EXACT_TARGET_ONCE_TEST="${AURALIS_EXACT_TARGET_ONCE_TEST:-0}" AURALIS_JOIN_PREP_TEST="${AURALIS_JOIN_PREP_TEST:-0}" AURALIS_PEER_MOTION_SHADOW_TEST="${AURALIS_PEER_MOTION_SHADOW_TEST:-0}" AURALIS_PEER_MOTION_SHADOW_SAMPLE="${AURALIS_PEER_MOTION_SHADOW_SAMPLE:-1}" AURALIS_PEER_MOTION_WIRE_TEST="${AURALIS_PEER_MOTION_WIRE_TEST:-0}" AURALIS_STORAGE_PROFILE_TEST="${AURALIS_STORAGE_PROFILE_TEST:-0}" AURALIS_STORAGE_ATTR_TEST="${AURALIS_STORAGE_ATTR_TEST:-0}" AURALIS_CARAVAN_PROOF_TEST="${AURALIS_CARAVAN_PROOF_TEST:-0}" AURALIS_DATA_DIR="$fixture/data" AURALIS_SHARED_FIELD_COMBAT=1 AURALIS_SHARED_FIELD_AUTHORITY=1 AURALIS_SHARED_FIELD_ACTIONS=1 AURALIS_PRIVATE_INSTANCES=1 AURALIS_SHARED_FIELD_SKILLS=1 AURALIS_SHARED_FIELD_AI=1 AURALIS_AUTHORED_BASIC=1 AURALIS_ENEMY_ABILITIES=1 AURALIS_AUTONOMOUS_COMBAT=1 AURALIS_PEER_APPEARANCE_WIRE=1 AURALIS_PRESENCE_READ_CACHE=1 AURALIS_SNAPSHOT_GRID=1 AURALIS_REUSE_PRESENCE_FRAME=1 AURALIS_FIELD_TUPLE_WIRE=1 AURALIS_COLLISION_PACKED_KEYS="${COLL_KEYS:-0}" taskset -c "${AURALIS_SERVER_DIAG_CPU:-7}" node "${profile_args[@]}" "$test_source/server/start.mjs" > "$fixture/stdout.log" 2> "$fixture/stderr.log") &
p=$!
for i in $(seq 1 400);do
 port="$(grep -oE 'http://127\.0\.0\.1:[0-9]+' "$fixture/stdout.log" |cut -d : -f3 || true)"
 if [ -n "$port" ]; then break; fi
 if ! kill -0 "$p" 2>/dev/null;then cat "$fixture/stderr.log" >&2;exit 1;fi
 sleep 0.1
done
if [[ "${AURALIS_PREWARM_PUBLIC_AREAS:-0}" == 1 ]]; then grep -F 'Auralis public area prewarm:' "$fixture/stdout.log"; fi
boot_memory(){
 if [[ "${AURALIS_REPORT_STARTUP:-0}" == 1 && -r "/proc/$p/status" ]];then
  awk -v phase="$1" '/^VmRSS:/{rss=$2}/^VmHWM:/{hwm=$2} END{if(rss)printf "COLD_RSS %s %d %d\n",phase,rss,hwm}' "/proc/$p/status"
 fi
}
boot_memory listen
if [[ "${AURALIS_REPORT_STARTUP:-0}" == 1 ]]; then printf 'COLD_LISTEN_MS %s\n' "$(( $(date +%s%3N) - boot_started ))"; fi
if [[ "${AURALIS_HTTP_RELAY_TEST:-0}" == 1 ]];then
 [[ -n "$port" && "$port" =~ ^[0-9]+$ ]]
 (cd "$fixture" && exec taskset -c "${AURALIS_RELAY_DIAG_CPU:-6}" node "$d/local-accept-relay.cjs" "$port" "$count") >"$fixture/relay.log" 2>&1 &
 relay_pid=$!
 port=''
 for i in $(seq 1 200);do
  port="$(awk '/^LAB_RELAY_LISTEN [0-9]+$/{print $2}' "$fixture/relay.log")"
  [[ -z "$port" ]] || break
  if ! kill -0 "$relay_pid" 2>/dev/null;then cat "$fixture/relay.log" >&2;exit 1;fi
  sleep .05
 done
 [[ "$port" =~ ^[0-9]+$ ]]
fi
node -e 'const [port,fixture,accounts,n,d,m]=process.argv.slice(1);if(!port||!n||!d)throw Error("Missing ephemeral fixture");console.log(JSON.stringify({port:+port,fixture,accounts,sizes:[+n],modes:[m],duration:+d,period:250,ephemeral:true}))' "$port" "$d/fixture-tuple.cjs" "$fixture/login-fixtures.json" "$count" "$ms" "$mode" > "$fixture/options.json"
cpu_pid=0; if [[ "$cpu_sample" == 1 ]];then cpu_pid=$p;fi
AURALIS_CPU_SAMPLE_PID="$cpu_pid" S9_LONG=1 S11_POOL=128 S6_TEST_WIRE=1 AURALIS_TEST_SOURCE="$test_source" taskset -c "${AURALIS_CLIENT_DIAG_CPU:-8}" node "$d/load-pool.cjs" "$fixture/options.json"

boot_memory stage_done
if [[ "${AURALIS_CLOCK_TIMING_TEST:-0}" == 1 ]]; then grep "^CLOCK_DIAG " "$fixture/stdout.log" || true; fi

if [[ "$cpu_sample" == 1 && -f "$fixture/cpu-summary.json" ]];then printf "CPU_SUMMARY "; cat "$fixture/cpu-summary.json"; printf "\n";fi

if [[ "${AURALIS_ACCOUNT_READ_DIAG:-0}" == 1 ]]; then grep "^ACCOUNT_JSON_DIAG " "$fixture/stdout.log" || true; fi

if [[ "$loop_tail" == 1 ]]; then grep '^SERVER_LOOP_DIAG ' "$fixture/stdout.log" || true; fi

if [[ "${AURALIS_TAIL_SPANS_TEST:-0}" == 1 ]]; then grep '^SYNC_SPAN_DIAG ' "$fixture/stdout.log" || true; fi

if [[ "${AURALIS_JOIN_PREP_TEST:-0}" == 1 ]]; then grep '^JOIN_PREP_DIAG ' "$fixture/stdout.log" || true; fi

if [[ "${AURALIS_PEER_MOTION_SHADOW_TEST:-0}" == 1 ]]; then grep '^PEER_MOTION_SHADOW ' "$fixture/stdout.log" || true; fi

if [[ "${AURALIS_STORAGE_PROFILE_TEST:-0}" == 1 ]]; then grep '^STORAGE_PROFILE ' "$fixture/stdout.log"; fi

#!/bin/bash
set -euo pipefail
[ "${AURALIS_SYNTHETIC_HTTP_LOAD:-0}" = "1" ]
: "${AURALIS_TEST_SOURCE:?isolate the input source explicitly}"
d="$(cd "$(dirname "$0")"&&pwd)"
export AURALIS_REPORT_STARTUP=1
for mode in none serial workers workers serial none; do
  pre=0; workers=0
  if [[ "$mode" != none ]];then pre=1;fi
  if [[ "$mode" == workers ]];then workers=1;fi
  printf 'COLD_TRIAL %s\n' "$mode"
  before="$(date +%s%3N)"
  AURALIS_PREWARM_PUBLIC_AREAS="$pre" AURALIS_PREWARM_WORKERS="$workers" bash "$d/run.sh" 4 5000 dispersed
  printf 'COLD_TOTAL_MS %s\n' "$(( $(date +%s%3N)-before ))"
done

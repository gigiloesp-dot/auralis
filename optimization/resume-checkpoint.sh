#!/usr/bin/env bash
# Restore only one of the source-only test archives recorded in CONTINUE.md.
set -euo pipefail
case "${1:-}" in
  */Auralis_Approved_Test_Source.zip|Auralis_Approved_Test_Source.zip)
    wanted=360aa12de757a69abbc0da999611b7df9aaedd989d21839b77e49f7dcbe147ff
    manifest=Restored_Build_Source.sha256 ;;
  */Auralis_Tuple_Combined_Test_Source.zip|Auralis_Tuple_Combined_Test_Source.zip)
    wanted=6b826546ad56c81f2aaa23f45d69699e77d368302c485915bbd9ed05bcf5a713
    manifest=Tuple_Combined.sha256 ;;
  *) printf 'Use an approved source-only archive listed in CONTINUE.md\n' >&2; exit 2 ;;
esac
[ "$#" -eq 2 ] || { printf 'Usage: resume-checkpoint.sh <source.zip> <new-test-directory>\n' >&2; exit 2; }
source_zip="$(realpath "$1")"
expected="$(sha256sum "$source_zip")"
[ "${expected%% *}" = "$wanted" ] || { printf 'Archive checksum differs; refused\n' >&2; exit 3; }
[ ! -e "$2" ] || { printf 'Destination already exists; refused\n' >&2; exit 4; }
mkdir -- "$2"
unzip -q "$source_zip" -d "$2"
( cd "$2"; sha256sum --quiet -c "$manifest"; node --check server/start.mjs )
printf 'Verified source restored. No server started.\n'

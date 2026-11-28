#!/bin/sh
# T78's capture in one PC job: the Calendar's selected day and today's ring (bare, in the colours piece, and in
# DateInput's open calendar) before and after the circle, at 390 and 1280 px, Sage and Cobalt Mono, light and dark.
#   ringmaster heavy t78 --kind capture --on pc --out <abs-out> sh demo/e2e/calendar.sh <abs-out> [<ref>] [before]
# "Before" is Calendar.tsx at <ref> (default main; on the PC pass a SHA), put in place for the first pass and restored
# from HEAD on exit. "before" as the third argument runs the first pass only.
set -eu
out=${1:-captures/T78}
ref=${2:-main}
only=${3:-}
root=$(cd "$(dirname "$0")/../.." && pwd)
case "$out" in /*) ;; *) out="$root/$out" ;; esac
cd "$root"
file=packages/ui-react/src/components/Calendar.tsx
git cat-file -e "$ref^{commit}" 2>/dev/null || { echo "calendar.sh: $ref is not in this checkout"; exit 1; }
pnpm install --frozen-lockfile --silent
pw=${PW_DIR:-$HOME/.cache/levain-pw}
[ -d "$pw/node_modules/playwright-core" ] || npm i --silent --prefix "$pw" playwright-core@1.65.0
port=${DEMO_PORT:-$((5200 + $$ % 700))}
log=/tmp/levain-demo-vite-$port.log
vite=
stop() { [ -z "$vite" ] || { kill "$vite" 2>/dev/null || true; wait "$vite" 2>/dev/null || true; pkill -f "vite --port $port" 2>/dev/null || true; vite=; }; }
trap 'stop; git checkout -q HEAD -- $file' EXIT
serve() {
  (cd demo && exec pnpm exec vite --port $port --strictPort --force >"$log" 2>&1) &
  vite=$!
  i=0
  until curl -sf "http://localhost:$port/" >/dev/null; do
    i=$((i + 1))
    kill -0 $vite 2>/dev/null || { echo "vite exited (port $port taken?)"; cat "$log"; exit 1; }
    [ $i -lt 60 ] || { cat "$log"; exit 1; }
    sleep 0.5
  done
}
git show "$ref:$file" > "$file"
serve
PW_DIR="$pw" node demo/e2e/calendar-capture.mjs "http://localhost:$port/" "$out" before
stop
git checkout -q HEAD -- $file
[ "$only" = before ] && exit 0
serve
PW_DIR="$pw" node demo/e2e/calendar-capture.mjs "http://localhost:$port/" "$out" after compare

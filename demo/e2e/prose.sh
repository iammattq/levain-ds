#!/bin/sh
# T49's browser jobs for Prose (?only=prose), run on the PC:
#   ringmaster heavy t49 --kind capture --on pc --out <abs-out> sh demo/e2e/prose.sh <abs-out> quick|checks|captures|sections [<before-sha>]
# quick: the section at 1280, Sage light, to judge spacing. checks: prose-checks.mjs. captures: the pictures for the
# look. With <before-sha>, captures and sections (which takes no pictures) then compare every section the demo already
# had, to the pixel, with the demo at that commit (a worktree of it).
set -eu
out=${1:-captures/T49}
what=${2:-quick}
before_ref=${3:-}
root=$(cd "$(dirname "$0")/../.." && pwd)
case "$out" in /*) ;; *) out="$root/$out" ;; esac
cd "$root"
pnpm install --frozen-lockfile --silent
pw=${PW_DIR:-$HOME/.cache/levain-pw}
[ -d "$pw/node_modules/playwright-core" ] || npm i --silent --prefix "$pw" playwright-core@1.65.0
port=${DEMO_PORT:-$((5200 + $$ % 700))}
logs=$(mktemp -d)
before="$logs/before"
pids=
cleanup() {
  for p in $pids; do kill "$p" 2>/dev/null || true; done
  pkill -f "vite --port $port " 2>/dev/null || true
  pkill -f "vite --port $((port + 1)) " 2>/dev/null || true
  [ ! -d "$before" ] || git worktree remove --force "$before" 2>/dev/null || true
  rm -rf "$logs"
}
trap cleanup EXIT
# serve <tree> <port>
serve() {
  (cd "$1/demo" && exec pnpm exec vite --port "$2" --strictPort --force >"$logs/$2.log" 2>&1) &
  pid=$!
  pids="$pids $pid"
  i=0
  until curl -sf "http://localhost:$2/" >/dev/null; do
    i=$((i + 1))
    kill -0 $pid 2>/dev/null && [ $i -lt 120 ] || { echo "vite on $2 did not start"; cat "$logs/$2.log"; exit 1; }
    sleep 0.5
  done
}
echo "prose.sh $what at $(git rev-parse HEAD)"
serve "$root" "$port"
if [ "$what" = checks ]; then
  PW_DIR="$pw" node demo/e2e/prose-checks.mjs "http://localhost:$port/" "$out"
  exit
fi
was=
if [ -n "$before_ref" ]; then
  git worktree add --detach "$before" "$before_ref" >/dev/null
  (cd "$before" && pnpm install --frozen-lockfile --silent)
  serve "$before" "$((port + 1))"
  echo "the demo before: $(git -C "$before" rev-parse HEAD)"
  was="http://localhost:$((port + 1))/"
fi
PW_DIR="$pw" node demo/e2e/prose-capture.mjs "http://localhost:$port/" "$out" "$what" "$was"

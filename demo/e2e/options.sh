#!/bin/sh
# T860's captures and checks in one PC job: the options page (demo/e2e/options.html) and the demo itself, served from
# 0.17.0's commit (the before) and this checkout (the after). What each picture and check is: options-capture.mjs.
#   ringmaster heavy t860 --kind capture --on pc --out captures/T860 sh demo/e2e/options.sh captures/T860 <before-commit> [set,…]
# CHECK=1 runs all of it and saves no pictures. <before-commit> must be in this checkout's history.
set -eu
out=${1:-captures/T860}
before=${2:?the before commit (main)}
root=$(cd "$(dirname "$0")/../.." && pwd)
case "$out" in /*) ;; *) out="$root/$out" ;; esac
cd "$root"
pnpm install --frozen-lockfile --silent
pw=${PW_DIR:-$HOME/.cache/levain-pw}
[ -d "$pw/node_modules/playwright-core" ] || npm i --silent --prefix "$pw" playwright-core@1.65.0

# the before in a detached worktree, with this page copied in (an untracked file there; its own files untouched)
old=$(mktemp -d /tmp/levain-t860-before.XXXXXX)
rmdir "$old"
git worktree add -q --detach "$old" "$before"
cp demo/e2e/options.html demo/e2e/options-page.tsx "$old/demo/e2e/"
(cd "$old" && pnpm install --frozen-lockfile --silent --prefer-offline)

p1=${DEMO_PORT:-$((5200 + $$ % 600))}
p2=$((p1 + 1))
(cd "$old/demo" && exec pnpm exec vite --port $p1 --strictPort) >/tmp/levain-t860-vite-before.log 2>&1 &
v1=$!
(cd demo && exec pnpm exec vite --port $p2 --strictPort) >/tmp/levain-t860-vite-after.log 2>&1 &
v2=$!
trap 'kill $v1 $v2 2>/dev/null || true; pkill -f "vite --port $p1" 2>/dev/null || true; pkill -f "vite --port $p2" 2>/dev/null || true; git -C "$root" worktree remove --force "$old" 2>/dev/null || true' EXIT
for p in $p1 $p2; do
  i=0
  until curl -sf "http://localhost:$p/e2e/options.html" >/dev/null; do
    i=$((i + 1)); [ $i -lt 90 ] || { cat /tmp/levain-t860-vite-*.log; exit 1; }; sleep 0.5
  done
done
PW_DIR="$pw" node demo/e2e/options-capture.mjs "http://localhost:$p1/e2e/options.html" "http://localhost:$p2/e2e/options.html" "$out" "$(git rev-parse --short "$before")" "$(git rev-parse --short HEAD)" ${3:-}

#!/bin/sh
# T76's capture in one PC job: the elevation page (demo/e2e/elevation.html) served from main's app (the before) and this
# checkout's (the after), the same page file in both, at 390 and 1280 px, Sage and Cobalt Mono, light and dark; then one
# composite per theme and width.
#   ringmaster heavy t76 --kind capture --on pc --out captures/T76 sh demo/e2e/elevation.sh captures/T76 <before-commit> [frame,…]
# <before-commit>: main's commit (git rev-parse main on the laptop); it must be in this checkout's history.
set -eu
out=${1:-captures/T76}
before=${2:?the before commit (main)}
root=$(cd "$(dirname "$0")/../.." && pwd)
case "$out" in /*) ;; *) out="$root/$out" ;; esac
cd "$root"
pnpm install --frozen-lockfile --silent
pw=${PW_DIR:-$HOME/.cache/levain-pw}
[ -d "$pw/node_modules/playwright-core" ] || npm i --silent --prefix "$pw" playwright-core@1.65.0

# main's app in a detached worktree, with this page copied in (an untracked file there; main's own files untouched)
old=$(mktemp -d /tmp/levain-t76-before.XXXXXX)
rmdir "$old"
git worktree add -q --detach "$old" "$before"
cp demo/e2e/elevation.html demo/e2e/elevation-page.tsx "$old/demo/e2e/"
(cd "$old" && pnpm install --frozen-lockfile --silent --prefer-offline)

p1=${DEMO_PORT:-$((5200 + $$ % 600))}
p2=$((p1 + 1))
(cd "$old/demo" && exec pnpm exec vite --port $p1 --strictPort) >/tmp/levain-t76-vite-before.log 2>&1 &
v1=$!
(cd demo && exec pnpm exec vite --port $p2 --strictPort) >/tmp/levain-t76-vite-after.log 2>&1 &
v2=$!
trap 'kill $v1 $v2 2>/dev/null || true; pkill -f "vite --port $p1" 2>/dev/null || true; pkill -f "vite --port $p2" 2>/dev/null || true; git -C "$root" worktree remove --force "$old" 2>/dev/null || true' EXIT
for p in $p1 $p2; do
  i=0
  until curl -sf "http://localhost:$p/e2e/elevation.html" >/dev/null; do
    i=$((i + 1)); [ $i -lt 90 ] || { cat /tmp/levain-t76-vite-*.log; exit 1; }; sleep 0.5
  done
done
PW_DIR="$pw" node demo/e2e/elevation-capture.mjs "http://localhost:$p1/e2e/elevation.html" "http://localhost:$p2/e2e/elevation.html" "$out" "$(git rev-parse --short "$before")" "$(git rev-parse --short HEAD)" ${3:-}

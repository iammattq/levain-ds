#!/bin/sh
# T80's capture in one PC job: the demo's ChatInput with words typed and `submitDisabled` on (?only=forms), before and
# after the prop, at 390 and 1280 px, Sage and Cobalt Mono, light and dark; then the focus checks in a real browser.
#   ringmaster heavy t80 --kind capture --on pc --out <abs-out> sh demo/e2e/chatinput.sh <abs-out> [<ref>]
# "Before" is ChatInput.tsx at <ref> (default main; on the PC pass a SHA), put in place for the first pass and restored
# from HEAD on exit. Not forms.sh: that one stops at the first pair that differs, and here the arrow should.
set -eu
out=${1:-captures/T80}
ref=${2:-main}
root=$(cd "$(dirname "$0")/../.." && pwd)
case "$out" in /*) ;; *) out="$root/$out" ;; esac
cd "$root"
file=packages/ui-react/src/components/ChatInput.tsx
git cat-file -e "$ref^{commit}" 2>/dev/null || { echo "chatinput.sh: $ref is not in this checkout"; exit 1; }
pnpm install --frozen-lockfile --silent
pw=${PW_DIR:-$HOME/.cache/levain-pw}
[ -d "$pw/node_modules/playwright-core" ] || npm i --silent --prefix "$pw" playwright-core@1.65.0
port=${DEMO_PORT:-$((5200 + $$ % 700))}
log=/tmp/levain-demo-vite-$port.log
whole=$(mktemp -d)
vite=
stop() { [ -z "$vite" ] || { kill "$vite" 2>/dev/null || true; wait "$vite" 2>/dev/null || true; pkill -f "vite --port $port" 2>/dev/null || true; vite=; }; }
trap 'stop; git checkout -q HEAD -- $file; rm -rf "$whole"' EXIT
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
echo "after: $(git rev-parse HEAD); before: ChatInput.tsx at $(git rev-parse "$ref")"
git show "$ref:$file" > "$file"
serve
PW_DIR="$pw" node demo/e2e/chatinput-checks.mjs "http://localhost:$port/" "$out" "$whole" before
stop
git checkout -q HEAD -- $file
serve
PW_DIR="$pw" node demo/e2e/chatinput-checks.mjs "http://localhost:$port/" "$out" "$whole" after

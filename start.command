#!/bin/sh
# Double-click to run Spot's World on this computer. Needs Node 22 or newer, and internet for the games.
cd "$(dirname "$0")" || exit 1
[ -d node_modules ] || npm ci || exit 1
exec npx vite --open

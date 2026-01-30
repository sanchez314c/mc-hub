#!/usr/bin/env bash
# run-source-linux.sh — start MC Hub in dev mode on Linux
# Installs deps if missing, then runs electron-vite dev.

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

if [ ! -d node_modules ]; then
  echo "[mc-hub] installing dependencies..."
  npm install
fi

echo "[mc-hub] starting dev server..."
exec npm run dev

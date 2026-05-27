#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
APP_DIR="$ROOT_DIR/build/StarportTowerDefense.app"
CONTENTS_DIR="$APP_DIR/Contents"
MACOS_DIR="$CONTENTS_DIR/MacOS"
RESOURCES_DIR="$CONTENTS_DIR/Resources"
WEB_DIR="$RESOURCES_DIR/web"
MODULE_CACHE_DIR="$ROOT_DIR/build/module-cache"

mkdir -p "$MACOS_DIR" "$WEB_DIR" "$MODULE_CACHE_DIR"

swiftc "$ROOT_DIR/mac-app/StarportTowerDefense.swift" \
  -module-cache-path "$MODULE_CACHE_DIR" \
  -o "$MACOS_DIR/StarportTowerDefense" \
  -framework Cocoa \
  -framework WebKit

cp "$ROOT_DIR/mac-app/Info.plist" "$CONTENTS_DIR/Info.plist"
cp "$ROOT_DIR/index.html" "$WEB_DIR/index.html"
cp "$ROOT_DIR/shop.html" "$WEB_DIR/shop.html"
cp "$ROOT_DIR/styles.css" "$WEB_DIR/styles.css"
cp "$ROOT_DIR/game.js" "$WEB_DIR/game.js"
cp "$ROOT_DIR/shop.js" "$WEB_DIR/shop.js"
mkdir -p "$WEB_DIR/assets"
cp "$ROOT_DIR"/assets/* "$WEB_DIR/assets/"

echo "$APP_DIR"

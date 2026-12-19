#!/bin/sh
# Zips the assistant plugin into static/downloads/, where the Add site page links to it.
set -e

APP_DIR=$(cd "$(dirname "$0")" && pwd)
BUILD_DIR=$(mktemp -d)

mkdir -p "$BUILD_DIR/sk-cloud-assistant" "$APP_DIR/static/downloads"
cp "$APP_DIR/../assistant-plugin/sk-cloud-assistant.php" "$BUILD_DIR/sk-cloud-assistant/"
rm -f "$APP_DIR/static/downloads/sk-cloud-assistant.zip"
( cd "$BUILD_DIR" && zip -qr "$APP_DIR/static/downloads/sk-cloud-assistant.zip" sk-cloud-assistant )
rm -rf "$BUILD_DIR"
echo "Built $APP_DIR/static/downloads/sk-cloud-assistant.zip"

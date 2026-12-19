#!/bin/sh
# Copies the Site Kit CSS and graphics that the cloud pages reuse, from a built Site Kit checkout.
# Usage: app/sync-site-kit-assets.sh <path to google-site-kit>
set -e

SITE_KIT_DIR=${1:?Pass the path to a Site Kit checkout with a build.}
TARGET=$(dirname "$0")/static/site-kit

mkdir -p "$TARGET"
# Drops the source map comment, since the map isn't copied.
grep -v "sourceMappingURL" "$SITE_KIT_DIR/dist/assets/css/googlesitekit-admin-css.css" > "$TARGET/admin.css"
for svg in logo-sitekit logo-g splash-graphic splash-screenshot splash-screenshot-mobile; do
	cp "$SITE_KIT_DIR/assets/svg/graphics/$svg.svg" "$TARGET/$svg.svg"
done
mkdir -p "$TARGET/icons"
for svg in help documentation support feedback plus date-range; do
	cp "$SITE_KIT_DIR/assets/svg/icons/$svg.svg" "$TARGET/icons/$svg.svg"
done
mkdir -p "$TARGET/modules"
for svg in search-console analytics adsense ads tagmanager pagespeed-insights reader-revenue-manager sign-in-with-google; do
	cp "$SITE_KIT_DIR/assets/svg/graphics/$svg.svg" "$TARGET/modules/$svg.svg"
done
cp "$SITE_KIT_DIR/LICENSE" "$TARGET/LICENSE"
echo "Copied Site Kit assets to $TARGET"

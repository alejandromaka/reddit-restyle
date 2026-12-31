#!/bin/sh
# npm run safari (on a Mac with Xcode): builds the Safari Web Extension into
# dist/safari-extension/ and wraps it in an Xcode project in safari/ (an iPhone
# app and a Mac app, each carrying the extension), then opens it. The project
# points at dist/safari-extension/, so after a change `npm run extension` and
# Run in Xcode is enough; run this again only to start the project over.
#
# safari/ stays out of git: Xcode writes your Apple team into it.
# BUNDLE_ID picks the app's bundle identifier (default: one made from your Mac
# user name, unique enough for a free Apple ID).
set -eu
cd "$(dirname "$0")/.."

if ! xcrun --find safari-web-extension-packager >/dev/null 2>&1 && ! xcrun --find safari-web-extension-converter >/dev/null 2>&1; then
  echo "safari: needs Xcode (from the Mac App Store), opened once so it finishes installing" >&2
  exit 1
fi

npm run extension

ID="${BUNDLE_ID:-local.$(id -un | tr -cd 'A-Za-z0-9').reddit-restyle}"
TOOL=safari-web-extension-packager
xcrun --find "$TOOL" >/dev/null 2>&1 || TOOL=safari-web-extension-converter

xcrun "$TOOL" dist/safari-extension \
  --project-location safari \
  --app-name "Reddit Restyle" \
  --bundle-identifier "$ID" \
  --swift --no-open --force

# Stops the script when the pattern isn't in the file (or there's no file)
must_match() {
  grep -Eq "$1" "$2" || { echo "safari: '$1' not found in $2" >&2; exit 1; }
}

# iOS 16 and up: Xcode otherwise targets only the newest iOS. The project file
# is project.pbxproj or, from Xcode 27, project.xcproj.
PROJECT='safari/Reddit Restyle/Reddit Restyle.xcodeproj'
PBX="$PROJECT/project.pbxproj"
[ -f "$PBX" ] || PBX="$PROJECT/project.xcproj"
must_match 'IPHONEOS_DEPLOYMENT_TARGET' "$PBX"
sed -E -i '' 's/(IPHONEOS_DEPLOYMENT_TARGET[" =:]*)[0-9.]+/\116.0/g' "$PBX"
if grep -E 'IPHONEOS_DEPLOYMENT_TARGET[" =:]*[0-9.]+' "$PBX" | grep -Ev 'IPHONEOS_DEPLOYMENT_TARGET[" =:]*16\.0([^0-9.]|$)'; then
  echo "safari: an iOS target other than 16.0 is left (above)" >&2
  exit 1
fi

# The app's iPhone screen: Apple's template says "You can turn on … in
# Settings" whether or not it's on (it can't tell on iOS). Say what's true.
MAIN='safari/Reddit Restyle/Shared (App)/Resources/Base.lproj/Main.html'
must_match 'You can turn on .* extension in Settings\.' "$MAIN"
sed -i '' 's|You can turn on .* extension in Settings\.|Reddit Restyle is installed. If old.reddit.com isn\&rsquo;t restyled: Settings → Apps → Safari → Extensions → Reddit Restyle, on, and allow old.reddit.com.|' "$MAIN"

echo "safari: project in safari/ (bundle id $ID). Opening Xcode."
open "$PROJECT"

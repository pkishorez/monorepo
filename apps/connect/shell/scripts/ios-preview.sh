#!/usr/bin/env bash
# Usage: ios-preview.sh <pull request number>
#
# Puts a pull request's preview on the connected iPhone as "PR <N> Connect",
# with an icon of its own, beside Connect. There is one preview app: another
# pull request replaces it and what it kept.
set -euo pipefail
cd "$(dirname "$0")/.."

pr=${1:?the number of the pull request, such as 165}
[[ "$pr" =~ ^[1-9][0-9]*$ ]] || { echo "Not a pull request number: $pr" >&2; exit 1; }
STAGE="pr$pr"
export STAGE
url=$(../../../.github/scripts/app-url.sh connect)
id=app.kishore.connect.preview

device=${IOS_DEVICE:-$(xcrun devicectl list devices --json-output - 2>/dev/null |
  node -e '
    const { result } = JSON.parse(require("fs").readFileSync(0, "utf8"));
    const phone = result.devices.find(
      ({ hardwareProperties: it }) =>
        it.platform === "iOS" && it.reality === "physical",
    );
    if (phone) console.log(phone.hardwareProperties.udid);
  ')}
[ -n "$device" ] || { echo "No iPhone is paired with this Mac." >&2; exit 1; }

SHELL_URL="$url" pnpm mobile
xcodebuild -quiet -project ios/App/App.xcodeproj -scheme App \
  -configuration Debug -sdk iphoneos -destination 'generic/platform=iOS' \
  -derivedDataPath ios/build-preview -allowProvisioningUpdates \
  APP_SUFFIX=.preview APP_NAME="PR $pr Connect" \
  ASSETCATALOG_COMPILER_APPICON_NAME=AppIconPreview build

xcrun devicectl device uninstall app --device "$device" "$id" >/dev/null 2>&1 || true
xcrun devicectl device install app --device "$device" \
  ios/build-preview/Build/Products/Debug-iphoneos/App.app
xcrun devicectl device process launch --device "$device" "$id"

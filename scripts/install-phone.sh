#!/bin/zsh
# Build a standalone Release copy of Ketzev and install it on the iPhone.
# With a free Apple ID the install expires after 7 days: run this again to renew it.
# Data on the phone is kept, as long as the app is not deleted from the phone.
#   --ipa  build only and write ~/Desktop/Ketzev.ipa, for installing through SideStore
set -euo pipefail

cd "$(dirname "$0")/.."

PHONE_UDID="${PHONE_UDID:-00008150-000A2C1C2699401C}"
TEAM_ID="${TEAM_ID:-Q6726W454Z}"
DERIVED="$PWD/ios/build-release"

echo "→ Regenerating the iOS project from app.json"
CI=1 npx expo prebuild --platform ios >/dev/null

rm -rf "$DERIVED/Build/Products/Release-iphoneos/Ketzev.app"  # never install a stale build

echo "→ Building Release (5-10 min)"
xcodebuild -workspace ios/Ketzev.xcworkspace -scheme Ketzev -configuration Release \
  -destination "generic/platform=iOS" -derivedDataPath "$DERIVED" \
  DEVELOPMENT_TEAM="$TEAM_ID" CODE_SIGN_STYLE=Automatic \
  -allowProvisioningUpdates -allowProvisioningDeviceRegistration build \
  | grep -E "error:|BUILD (SUCCEEDED|FAILED)" || true

APP="$DERIVED/Build/Products/Release-iphoneos/Ketzev.app"
[[ -d "$APP" ]] || { echo "✗ Build failed, no app at $APP"; exit 1; }

if [[ "${1:-}" == "--ipa" ]]; then
  TMP=$(mktemp -d)  # in the system temp folder, cleared by macOS
  mkdir "$TMP/Payload" && cp -R "$APP" "$TMP/Payload/"
  (cd "$TMP" && zip -qry Ketzev.ipa Payload) && mv "$TMP/Ketzev.ipa" ~/Desktop/Ketzev.ipa
  echo "✓ ~/Desktop/Ketzev.ipa built"
  # Send it into SideStore's own folder on the phone (cable or same Wi-Fi, phone unlocked)
  SIDESTORE_ID="${SIDESTORE_ID:-com.SideStore.SideStore.Q6726W454Z}"
  if xcrun devicectl device copy to --device "$PHONE_UDID" --source ~/Desktop/Ketzev.ipa \
       --destination Documents/Ketzev.ipa --domain-type appDataContainer \
       --domain-identifier "$SIDESTORE_ID" >/dev/null 2>&1; then
    echo "✓ Sent to the phone. In SideStore: My Apps → + → Browse → On My iPhone → SideStore → Ketzev.ipa"
    echo "  Keep the bundle ID co.itara.trainer (untick Append Team ID)."
  else
    echo "! Could not reach the phone (locked or not connected). AirDrop ~/Desktop/Ketzev.ipa instead."
  fi
  exit 0
fi

echo "→ Installing on the phone (keep it unlocked)"
xcrun devicectl device install app --device "$PHONE_UDID" "$APP"

echo "✓ Installed. It expires on $(date -v+7d '+%A %d %b'). Run this script again before then."

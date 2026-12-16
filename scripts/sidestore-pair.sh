#!/bin/zsh
# Re-place SideStore's pairing file on the iPhone (needed after an iOS update or reset).
# Reads this Mac's trust record for the phone from usbmuxd; no third-party tool, no Apple ID.
set -euo pipefail
cd "$(dirname "$0")/.."
PHONE_UDID="${PHONE_UDID:-00008150-000A2C1C2699401C}"
SIDESTORE_ID="${SIDESTORE_ID:-com.SideStore.SideStore.Q6726W454Z}"
TMP=$(mktemp -d)  # holds private pairing keys briefly; system temp, cleared by macOS
python3 -I scripts/sidestore-pairing.py "$PHONE_UDID" "$TMP/PairingFile_Lockdown.plist"
for name in PairingFile_Lockdown.plist ALTPairingFile.mobiledevicepairing; do
  xcrun devicectl device copy to --device "$PHONE_UDID" --source "$TMP/PairingFile_Lockdown.plist" \
    --destination "Documents/$name" --domain-type appDataContainer --domain-identifier "$SIDESTORE_ID" >/dev/null
done
rm -f "$TMP/PairingFile_Lockdown.plist"
echo "✓ Pairing file placed in SideStore. Reopen SideStore."

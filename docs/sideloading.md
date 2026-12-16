# Keeping Ketzev on the iPhone for free (self-built SideStore)

A free Apple ID signs apps for 7 days. SideStore re-signs them on the phone in the background so the Mac is not needed each week. We build SideStore **from source** so the Apple ID password only goes through code we compiled. See [main.md](main.md#install-on-the-phone) for the plain Xcode install.

## What is where

| Piece | Location | Notes |
|---|---|---|
| SideStore source | `~/claude-projects/SideStore` (clone of github.com/SideStore/SideStore, built from commit 4f3d18d, 2026-11-06) | Separate repo, not part of Trainer |
| Signing overrides | `SideStore/CodeSigning.xcconfig`, `SideStore/local.xcconfig` (both git-ignored) | Team `Q6726W454Z`, free entitlements, team ID appended to the bundle ID in Release (`local.xcconfig`). `ORG_IDENTIFIER` is left as `com.SideStore` |
| Installed bundle ID | `com.SideStore.SideStore.Q6726W454Z`, app group `group.com.SideStore.SideStore.Q6726W454Z` | The same scheme official SideStore uses per user; the team ID makes it unique to this account |
| Pairing file | phone: SideStore → Documents → `PairingFile_Lockdown.plist` (+ legacy `ALTPairingFile.mobiledevicepairing`) | Re-place with `npm run phone:pair` |

## Trust: what is compiled from source and what is not

- Compiled here: SideStore and **SideSign** (the code that logs in to Apple with the password, `Dependencies/SideSign`).
- Prebuilt binaries pulled by Swift Package Manager: **OpenSSL** (krzyzanowskim/OpenSSL, checksum-pinned) and **EMProxy** (SideStore/em_proxy v0.9.3, the VPN loopback). Neither sees the password.
- **Anisette server**: still the default `ani.sidestore.io`. It supplies the "Mac identity" headers Apple's login expects. It never receives the password, which SideStore sends straight to Apple. Self-hosting it (Dadoum/anisette-v3-server, Docker) would require the phone to reach the Mac at every refresh, which defeats the point of SideStore, so it was left as is.
- iloader is installed but was **not** signed in to: the pairing file comes from `scripts/sidestore-pairing.py`, which reads this Mac's existing trust record for the phone from usbmuxd.

## Local patch: Apple's 503 on sign-in (2026-11-20)

Since 2026-11-20 Apple's login server (`gsa.apple.com/grandslam/GsService2`) answers **HTTP 503 Service Temporarily Unavailable** to every SideStore build when the `X-MMe-Client-Info` header says `<macOS;…>`, and accepts `<Mac OS X;…>` (SideStore issue #1745; the guide in #1790 also links the on-device anisette `-45063` error to it). SideStore's default client info is `<MacBookPro18,3> <macOS;26.6;25F84> …`.

`scripts/sidestore-patches/sidesign-mac-os-x-client-info.patch` (applied in `Dependencies/SideSign`) adds `AnisetteData.requestClientInfo`, which rewrites `<macOS;` to `<Mac OS X;`. It is used at all four places the header is sent and for the client info passed to anisette provisioning. After `git pull`, re-apply it with `git -C Dependencies/SideSign apply <patch>` unless upstream has fixed it.

## Rebuild SideStore (when updating it)

```bash
cd ~/claude-projects/SideStore && git pull && git submodule update --init
xcodebuild -project AltStore.xcodeproj -scheme SideStore -configuration Release \
  -destination "generic/platform=iOS" -derivedDataPath build/dd \
  -allowProvisioningUpdates -allowProvisioningDeviceRegistration build
xcrun devicectl device install app --device 00008150-000A2C1C2699401C \
  build/dd/Build/Products/Release-iphoneos/SideStore.app      # phone unlocked
```

**Do not change `ORG_IDENTIFIER`.** The code hard-codes `com.SideStore.SideStore` (`Shared/Extensions/Bundle+AltStore.swift`) and looks for an app group containing `group.com.SideStore.SideStore`. A build under `co.itara` installed fine but stopped at launch with "App Group Container Inaccessible".

The first build without the overrides fails with "Application Group 'group.com.SideStore.SideStore' is not available": Release builds use SideStore's own org and IDs unless `ORG_IDENTIFIER` and `MAIN_BUNDLE_IDENTIFIER` are overridden.

## Installing Ketzev through SideStore

`npm run phone:ipa` builds `~/Desktop/Ketzev.ipa` and copies it into SideStore's Documents folder on the phone (phone unlocked, cable or same Wi-Fi). On the phone: SideStore → My Apps → + → Browse → On My iPhone → SideStore → Ketzev.ipa.

**Bundle ID.** SideStore appends the team ID to every app it installs (`co.itara.trainer.Q6726W454Z`) unless **Settings → Advanced Settings → User Customizations → GENERAL → Customize Info.plist** is on. That setting is off by default (`customizeInfoPlist`, `AltStore/Core/Extensions/UserDefaults+AltStore.swift`). With it on, install shows a bundle ID box with an "Append Team ID" checkbox. **Untick it so the ID stays `co.itara.trainer`**: the app then replaces the existing copy and keeps its data. The first SideStore install (2026-12-04) went in as `.Q6726W454Z`, a separate empty copy, because the setting was off; it was removed and reinstalled.

## Pairing on iOS 17+ (this phone: iOS 27)

The Lockdown pairing file from `npm run phone:pair` is enough to open SideStore, but device registration over LocalDevVPN fails with "Lockdown session failed: Broken pipe". iOS 17+ needs a **Remote Pairing** (RPPairing) file: idevice_pair (`brew install --cask idevice-pair`, no Apple ID) → select the iPhone → Remote pairing → Create → "Save to file…", then copy it to the phone as `Documents/PairingFile_RemoteRP.plist` in SideStore's container (`xcrun devicectl device copy to … --domain-identifier com.SideStore.SideStore.Q6726W454Z`). Restart SideStore. Delete the saved copy afterwards; it holds private keys.

## Updates to Ketzev

See [updates.md](updates.md): code-only changes go over the air with `npm run ota`; native changes need a new `.ipa` through SideStore.

## Rules

- LocalDevVPN (App Store) must be connected for every SideStore install and refresh.
- Use SideStore only from now on; `npm run phone` (Xcode) and SideStore can revoke each other's free certificate.
- Free Apple ID: 3 apps at once, 10 new app IDs per week.
- After an iOS update, if SideStore reports a pairing error: `npm run phone:pair` with the phone connected and unlocked.

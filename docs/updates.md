# Updating Ketzev on the phone

Two paths, depending on what changed. The phone runs a Release build installed and renewed by SideStore (see [sideloading.md](sideloading.md)).

## 1. Code-only changes: over the air (EAS Update)

Screens, logic, styling, text, images: anything in JavaScript/TypeScript and bundled assets.

```bash
npm run ota -- "what changed"
```

Publishes an iOS update to the `production` channel of EAS project `@itara-co/trainer` (`eas update --channel production --platform ios --environment production`). The app checks on launch, downloads in the background, and runs the new code on the **next** launch. To see it right away: fully close Ketzev (swipe it away), reopen, wait a few seconds, close and reopen once more.

Setup (2026-12-04):
- `expo-updates` installed; `eas init --account itara-co` linked the project (`extra.eas.projectId` 76aa95bd-…); `eas update:configure --platform ios` set `updates.url` and `ios.runtimeVersion: { policy: "appVersion" }`.
- The app is built locally with xcodebuild, not EAS Build, so the channel is set by hand: `updates.requestHeaders["expo-channel-name"] = "production"` in `app.json`, and the channel was created with `eas channel:create production`.
- `eas update:configure` duplicated the iOS `infoPlist`/`privacyManifests` arrays in `app.json` and wrote resolved plugin values (`extra.router`, `extra.supportsRTL`, an `android.permissions` list) back into it. These were removed by hand; check the diff if the command is ever run again.
- The app reads no `process.env`/`EXPO_PUBLIC_*` values, so the `--environment` flag only satisfies the CLI.

## 2. Native changes: new build through SideStore

Needed when adding a package with native code, changing permissions, plugins or anything else in `app.json`, or upgrading the Expo SDK.

1. **Bump `version` in `app.json`** (e.g. 1.0.0 → 1.1.0). The runtime version follows the app version, so this keeps old over-the-air updates from being sent to a build they don't fit, and new ones from reaching the old build.
2. `npm run phone:ipa`: prebuilds, builds Release, writes `~/Desktop/Ketzev.ipa` and copies it into SideStore on the phone.
3. On the phone: SideStore → My Apps → + → Ketzev.ipa, bundle ID `co.itara.trainer` (see [sideloading.md](sideloading.md#installing-ketzev-through-sidestore)).

Do not install from Xcode (`npm run phone` or Run): a free account's Xcode and SideStore certificates can revoke each other.

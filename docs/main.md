# Trainer (app name: Ketzev) — project index

A personal iPhone running-coach app: a week-by-week plan to a 10 km goal, a GPS run tracker, food guidance, and a Gemini coach that can propose changes to the plan. English and Hebrew.

## Current state

**2026-12-05: Liquid Glass rework in design.** The owner asked for a cleaner look with transparent, Apple-style Liquid Glass panels, keeping the blue theme and the motion. Round 1 (glowing, springy) was rejected as not flat or professional enough. Round 2, after a competitor study of 13 current apps (Runna, Strava, Nike Run Club, Apple Fitness/Health/Weather, Bevel, Copilot, Opal, Flighty and others), offers three flat, neutral-glass directions in cobalt and white: A Sky, B Paper, C Frost. They are clickable on the [design canvas](https://claude.ai/artifact/SPz9vShkpaUrSpzK1W8SRf) and described in [glass directions](directions/glass.md) with [research](research/liquid-glass.md). The owner picked **A · Sky with C's map as the background** (blurred, fading into white or dark), see [glass directions](directions/glass.md#chosen-a--sky-with-cs-map-2026-12-05). **Built on 2026-12-06** (not committed, branch `immersive-redesign`): the design layer (`src/design/glass.tsx`, tokens, components), Today, the session sheet, the live run, the Run tab, the run summary, and a restyle of Fuel, Coach, strength, milestones and the header band everywhere else; see [design system](design-system.md). Checked in the iOS Simulator in light and dark (Today, session sheet, live run, Run, Plan, Fuel, Coach, Progress, Settings, summary, strength, milestone) and the Plan tab in Hebrew. Later the same day: a slim custom glass tab bar, our own glass sheet for session / Settings / recipe, Settings in the iOS Settings layout, shorter Fuel tips, the stacking scroll on Today and Run, and the Plan tab fixed for Hebrew (one week at a time, left to right in both languages). Four app-icon options wait on the canvas. Not yet on the phone. The coach was also fixed and widened the same day: see [coach](coach.md).

### Status as of 2026-11-22, late evening

The second, immersive version of the interface runs in the iOS Simulator. It has not been installed on a phone yet. The work is on git branch `immersive-redesign` and is **not committed**. The first version is saved as branch `v1-signal` (tag `v1-signal-saved`); `git checkout v1-signal` brings it back.

| Area | Status |
|---|---|
| Design, training plan, research, compliance, design direction | Done. Direction A "Signal"; the first build was rejected by the owner as too plain and redone, see [design system](design-system.md) |
| Plan engine, run recorder, fuel rules, coach client, statistics, strength timer | Built, 295 tests passing |
| Training plan | Revised in a coaching review on 2026-11-22: see "What changed in the coaching review" in the [design document](superpowers/specs/2026-11-22-trainer-app-design.md). A plan already saved on a phone refreshes itself on the next launch |
| Elevation | Climb during the run and a height profile on the summary: see [run tracking](run-tracking.md). Not yet checked with real altitude from a phone |
| Screens | Today, Plan (week timetable with the 34-week skyline), Run (map quick start), live run, summary, milestone, session page, Progress, Fuel with photos, recipe page, Coach, strength timer, Settings, onboarding |
| Recipe photos | 30 photos in `assets/recipes/`, sources and licences in [recipe-photos.md](recipe-photos.md). 21 are approximate matches to their recipe, listed there |
| Checked by hand in the Simulator (second version) | Today, Plan, Run, Fuel and Coach tabs; session page; a simulated run with the pace gauge, the live map, pause, hold to finish, the summary and discard; Progress; the strength timer from start to saved; the language switch; Hebrew right to left in dark mode on Today, Plan and Fuel |
| Not checked by hand (second version) | The milestone screen; the kilometre banner on the live screen (no simulated run reached 1 km); the recipe page; onboarding on the new background; the Coach welcome with a key; Hebrew on the Run, Coach, Progress, session, summary and strength screens |
| Coach talking to Gemini with a real key | **Not tested.** No key was available |
| Calendar events and reminders | Built, **not tested** |
| On a real phone | Installed on the owner's iPhone (iOS 27.0.1) on 2026-11-23 as a Release build signed with a free personal team, so it expires after 7 days. Not yet opened: the owner still has to trust the developer profile on the phone. Nothing has been checked on the device |

Checks (2026-12-06): `npx jest` (300 passing), `npx tsc --noEmit` clean, `npx expo lint` clean; `npx expo-doctor` 17 of 18 (newer Expo patch releases are available; updating needs a new native build). Earlier: `npx jest` (295 passing), `npx tsc --noEmit` (clean), `npx expo lint` (clean), `npx expo-doctor` (18 of 18).

A crash was found and fixed during this pass: leaving the run summary while it was shown as a sheet aborted the app. Flows now return home by dismissing (`goHome` in `src/services/begin-run.ts`), and a run started from a session page closes that page first.

## Install on the phone

One command builds a standalone Release copy (the JavaScript is inside the app, so it runs without the Mac, Metro or Wi-Fi) and installs it on the iPhone:

```bash
npm run phone        # scripts/install-phone.sh
```

It is free (personal Apple team), so iOS lets the install run for **7 days**. Run `npm run phone` again before it expires: that renews it, and the runs, plan and settings on the phone are kept. If it does expire, the app just won't open. Connect the phone, run the command again, and everything comes back, as long as the app was **not deleted** from the phone. A permanent install without the weekly renewal needs the paid Apple Developer Program ($99/yr, TestFlight or App Store).

**SideStore (free, renews itself).** Now in use, built from source: see [sideloading.md](sideloading.md), which overrides the generic notes here. [SideStore](https://docs.sidestore.io) re-signs Ketzev on the phone in the background, so the Mac is not needed each week. It still has a 7-day signature under the hood. One-time setup: iloader on the Mac (`brew install --cask iloader`) installs SideStore and its pairing file. LocalDevVPN (App Store) must be connected for every refresh. Then `npm run phone:ipa` writes `~/Desktop/Ketzev.ipa`; AirDrop it to the phone and add it in SideStore → My Apps → +. Do not delete the Xcode-installed Ketzev first: SideStore's FAQ says installing over an existing app keeps its data. Free Apple ID limits: 3 apps at once (SideStore counts as one), 10 new app IDs per week. If iOS updates or the pairing file expires, re-place it from iloader (Manage Pairing File → Place). For a new version of the app, first bump `version` in `app.json` (see [updates.md](updates.md)), then run `npm run phone:ipa` and add it again in SideStore. The Liquid Glass build went out as 1.1.0 on 2026-12-06: a rebuild left at 1.0.0 kept showing the old design on the phone.

What the script runs underneath: the Expo command (`npx expo run:ios --device`) fails at signing because it does not let Xcode create a provisioning profile. Build with Xcode directly, then install with devicectl:

```bash
cd ~/claude-projects/Trainer
xcodebuild -workspace ios/Ketzev.xcworkspace -scheme Ketzev -configuration Release \
  -destination "generic/platform=iOS" DEVELOPMENT_TEAM=<team id> CODE_SIGN_STYLE=Automatic \
  -allowProvisioningUpdates -allowProvisioningDeviceRegistration build
xcrun devicectl device install app --device <device id> \
  ~/Library/Developer/Xcode/DerivedData/Ketzev-*/Build/Products/Release-iphoneos/Ketzev.app
```

Build for `generic/platform=iOS`, not the phone's id: that skips mounting the developer disk image, which fails whenever the phone is locked (`kAMDMobileImageMounterDeviceLocked`, shown by xcodebuild as "developer disk image could not be mounted"). The phone must be **unlocked** for the install step. It must also be paired (`xcrun devicectl manage pair`) and have Developer Mode on, or Xcode will not list it as a build target. With a free personal team the app must be reinstalled every 7 days; data on the phone is kept across reinstalls of the same app. Run `npx expo prebuild --platform ios` first after any change to `app.json`.

## Run it

```bash
cd ~/claude-projects/Trainer
npx expo run:ios --device "iPhone 17 Pro"   # build and open in the Simulator
npx expo start                               # afterwards, just the dev server
```

## Showcase video

`media/ketzev-showcase.mp4`: 78 seconds, 1080 × 1920, no sound. It is a recording of the real app in the Simulator in dark mode, edited with captions. The data in it is demo data (eight weeks of generated training built with the app's own plan engine), loaded for the recording and removed afterwards; the Simulator was restored from a backup. The coach is not in the video because no Gemini key was available.

## Documents

- [Design: app, training plan, design process](superpowers/specs/2026-11-22-trainer-app-design.md)
- [Implementation plan](superpowers/plans/2026-11-22-trainer-v1.md)
- [Design brief: the owner's words](brief.md) · [Market research](research/inspiration.md) · [Compliance](compliance.md)
- Design directions: [A Signal (chosen)](directions/a.md) · [B Timetable](directions/b.md) · [C Horizon](directions/c.md)
- Third pass, Liquid Glass (2026-12-05): [directions A Sky, B Paper, C Frost](directions/glass.md) · [research](research/liquid-glass.md) · [clickable mockups](https://claude.ai/artifact/SPz9vShkpaUrSpzK1W8SRf)
- Features: [Plan engine](plan-engine.md) · [Run tracking](run-tracking.md) · [Coach](coach.md) · [Fuel](fuel.md) · [Recipe photos: sources and licences](recipe-photos.md) · [Progress, milestones and strength](progress-and-strength.md) · [Design system](design-system.md) · [Phone install: SideStore](sideloading.md) · [Updates: over the air and new builds](updates.md)
- [Implementation research: how each immersive feature is built on this stack](research/implementation.md)

## Architecture

Four tabs (Plan, Run, Fuel, Coach) over parts with clear boundaries. `src/domain/types.ts` is the shared contract.

| Folder | Role |
|---|---|
| `src/plan/` | The plan engine. Pure TypeScript |
| `src/run/` | The run recorder. Pure TypeScript |
| `src/fuel/` | Fuel guidance and recipes. Pure TypeScript |
| `src/stats/` | Progress numbers, records, the plan skyline, milestones. Pure TypeScript |
| `src/strength/` | The guided strength session. Pure TypeScript |
| `src/coach/` | Gemini client, function declarations, system instruction |
| `src/storage/` | SQLite; the only code that touches the database |
| `src/state/` | The app store and shared selectors |
| `src/services/` | Phone glue: location tracking, cues, calendar, reminders |
| `src/i18n/` | English and Hebrew strings, number and date formatting |
| `src/design/` | Tokens, theme, shared components; drawn graphics in `src/design/gfx/` |
| `src/app/` | Screens (Expo Router) |

## Key decisions

- Expo SDK 58, iOS only, everything stored on the phone, no backend.
- The plan is authored by Claude and adapted by a rules engine. Gemini only proposes; the owner confirms; the engine checks the five safety limits.
- Two runs a week (Sunday long, Thursday shorter), optional Tuesday strength or bonus run.
- Goal in two milestones: first 10 km (week 21), then 10 km under 60:00 (week 34).
- Free Gemini key, chosen by the owner. Height and weight reach the coach only if switched on.
- App name "Ketzev" came with direction A. It is a proposal the owner has not explicitly confirmed, and it was not checked against existing apps. Bundle id `co.itara.trainer`.
- 2026-12-17: the work in progress (Liquid Glass redesign) was committed on `immersive-redesign` and uploaded to GitHub as `Itaira/ketzev` (default branch `main` = this branch), with a portfolio README and screenshots in `.github/readme/` (frames from `media/ketzev-showcase.mp4`).

## Open with the owner

- Confirm the name "Ketzev", or pick another.
- Read the Hebrew once: interface strings, recipes and permission wording were written by the model.
- Whether to look for a better free model later (the owner raised this).

## To confirm on the phone

- The Gemini model id `gemini-3.8-flash` with a real key. It can be changed in Settings.
- Whether "While Using" location permission is enough for locked-screen tracking.
- Whether spoken cues are heard with the screen locked.
- Whether an existing Google calendar can be picked for workout events.
- Whether app data survives a lapsed TestFlight build.

## Not built yet

- From the research brief ([implementation.md](research/implementation.md)), in its suggested order: zoom transition from a card to its page; dragging a session between days; a bar above the tabs with the next run; a chart scrubber; weather for the next session; sharing a run as an image; Live Activity on the Lock Screen and Dynamic Island; Apple Health. The last two need a second app target and one more native rebuild, and the brief advises doing them after a plain install on the phone has worked.
- From the spec: benchmark results against the on-track line, a calendar and reminder step inside onboarding (both are in Settings), import of an exported file, the "export before day 80" reminder, the action to proceed after a failed week 30 gate.
- Scrolled content passes under the status bar with nothing behind it on Today, Run, Fuel and the summary (visible for a moment in the showcase video).
- Design process phase 8 (anti-generic audit, fresh-eyes review, VoiceOver and Dynamic Type checks) has not been run on the second version.

## Applied from the research, to confirm on the phone

- Spoken cues now take the audio session so music dips for the cue and returns after it, and so they play with the ring switch off and the screen locked. Not verifiable in the Simulator.
- The `expo-audio` setting that removes the unused microphone permission text is in `app.json`; it takes effect at the next native build.
- The live map's route line has a fixed id so it grows in place. Whether that removes all flicker needs a look on a real run.

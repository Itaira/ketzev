# Ketzev

An iPhone running coach that takes you from your first runs to 10 km in under an hour. It combines a week-by-week plan, a GPS run tracker, guidance on what to eat around training, and an AI coach that can suggest changes to the plan. The app works in English and Hebrew.

<p align="center">
  <img src=".github/readme/plan-run.jpg" alt="The 34-week plan, a session's details and the run screen" width="100%">
</p>

## What it does

- **A 34-week plan in two stages:** first 10 km by week 21, then 10 km under 60:00 by week 34. Two runs a week (a long one on Sunday, a shorter one on Thursday) and an optional strength or bonus day.
- **Every session explained:** the target distance and pace range, how the session is structured, and why it's in the plan that week. Sessions can be moved, skipped or marked done.
- **Live GPS tracking** with pace against the target range, spoken cues (music dips under them), kilometre splits, elevation and a route map. After the run you log effort, pain and a note.
- **Progress:** personal records, pace trends, a twelve-week volume chart and milestones such as your first 5 km and your first full week.
- **Fuel:** what to eat before a run, for recovery and on rest days, with simple recipes.
- **Strength:** a guided 12-minute routine.
- **Coach:** chat with Gemini about your training. It can propose a change to the plan, but nothing changes until you confirm.
- **Calendar and reminders** for upcoming sessions.

<p align="center">
  <img src=".github/readme/stats-fuel.jpg" alt="Kilometre splits, progress and milestones, and the Fuel tab" width="100%">
</p>

## How it's built

- **The plan is data, and the coach is checked by code.** The base plan was written ahead of time and ships with the app. When the coach suggests a change, a rules engine checks it against five safety limits before you can accept it: the long run grows by at most 1 km over the previous four weeks, there are no back-to-back run days, at most one hard session a week, no more than four building weeks in a row, and a cap on bonus runs. Safety doesn't depend on the model behaving.
- **Run tracking is a pure reducer.** `reduceRecorder(state, event)` turns GPS fixes and clock ticks into distance, moving time, pace, splits and cues. That makes the hardest part of the app unit-testable without a phone. The device code only feeds it location updates and plays the cues.
- **No back end.** Everything is stored on the phone in SQLite. The only network call is to Gemini, with the user's own free API key, and height and weight are shared with the coach only if you switch that on.
- **Design.** Three directions were mocked up, compared with 13 current running and fitness apps, and narrowed down. The current branch moves the interface to Apple's Liquid Glass style.

## Tech

TypeScript · React Native 0.88 · Expo SDK 58 (Expo Router, expo-location, expo-maps, expo-sqlite, expo-notifications, expo-calendar) · React Native Skia · Gemini API · i18n (English / Hebrew, right-to-left) · Jest

## Run it

```bash
npm install
npx expo run:ios        # needs Xcode; builds a development client for the iOS Simulator
npm test
```

Status: the app runs in the iOS Simulator and has been installed on an iPhone for testing. The Liquid Glass redesign is in progress. Documentation starts at [docs/main.md](docs/main.md).

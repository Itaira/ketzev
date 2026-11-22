# Trainer (app name: Ketzev) — project index

A personal iPhone running-coach app: a week-by-week plan to a 10 km goal, a GPS run tracker, food guidance, and a Gemini coach that can propose changes to the plan. English and Hebrew.

## Current state (2026-11-22, evening)

A first working version runs in the iOS Simulator. It has not been installed on a phone yet.

| Area | Status |
|---|---|
| Design, training plan, research, compliance, design direction | Done and approved. Direction A "Signal" chosen |
| Plan engine, run recorder, fuel rules, coach client | Built, 225 tests passing |
| Screens: onboarding, Plan, Run, live run, summary, session detail, whole plan, Fuel, recipe, Coach, Settings | Built |
| Checked by hand in the Simulator | Onboarding, a full simulated run (start, pause, hold to finish, save), moving a session, undo note, all four tabs, Settings, whole plan, Hebrew right-to-left, dark and light |
| Coach talking to Gemini with a real key | **Not tested.** No key was available. The request shape was checked against Google's endpoint with an invalid key, which returned the expected "key not valid" error |
| Calendar events and reminders | Built, **not tested** (they need permission prompts answered on a device) |
| On a real phone | **Not done.** Needs the owner's Apple sign-in |

Checks: `npx jest` (225 passing), `npx tsc --noEmit` (clean), `npx expo lint` (clean).

## Run it

```bash
cd ~/claude-projects/Trainer
npx expo run:ios --device "iPhone 17 Pro"   # build and open in the Simulator
npx expo start                               # afterwards, just the dev server
```

## Documents

- [Design: app, training plan, design process](superpowers/specs/2026-11-22-trainer-app-design.md)
- [Implementation plan](superpowers/plans/2026-11-22-trainer-v1.md)
- [Design brief: the owner's words](brief.md) · [Market research](research/inspiration.md) · [Compliance](compliance.md)
- Design directions: [A Signal (chosen)](directions/a.md) · [B Timetable](directions/b.md) · [C Horizon](directions/c.md)
- Features: [Plan engine](plan-engine.md) · [Run tracking](run-tracking.md) · [Coach](coach.md) · [Fuel](fuel.md) · [Design system](design-system.md)

## Architecture

Four tabs (Plan, Run, Fuel, Coach) over parts with clear boundaries. `src/domain/types.ts` is the shared contract.

| Folder | Role |
|---|---|
| `src/plan/` | The plan engine. Pure TypeScript |
| `src/run/` | The run recorder. Pure TypeScript |
| `src/fuel/` | Fuel guidance and recipes. Pure TypeScript |
| `src/coach/` | Gemini client, function declarations, system instruction |
| `src/storage/` | SQLite; the only code that touches the database |
| `src/state/` | The app store and shared selectors |
| `src/services/` | Phone glue: location tracking, cues, calendar, reminders |
| `src/i18n/` | English and Hebrew strings, number and date formatting |
| `src/design/` | Tokens, theme, shared components |
| `src/app/` | Screens (Expo Router) |

## Key decisions

- Expo SDK 58, iOS only, everything stored on the phone, no backend.
- The plan is authored by Claude and adapted by a rules engine. Gemini only proposes; the owner confirms; the engine checks the five safety limits.
- Two runs a week (Sunday long, Thursday shorter), optional Tuesday strength or bonus run.
- Goal in two milestones: first 10 km (week 21), then 10 km under 60:00 (week 34).
- Free Gemini key, chosen by the owner. Height and weight reach the coach only if switched on.
- App name "Ketzev" came with direction A. It is a proposal the owner has not explicitly confirmed, and it was not checked against existing apps. Bundle id `co.itara.trainer`.
- Nothing has been committed to git since the template's first commit; the owner has not asked for a commit.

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

- From direction A: the session block opening as a shared-element transition, sideways paging of live metrics, slide to lock, the finish animation, the full-width effort drag.
- From the spec: a pace chart on the summary, benchmark results against the on-track line, personal records, a calendar picker and reminder step inside onboarding (both are in Settings), import of an exported file, the "export before day 80" reminder, the action to proceed after a failed week 30 gate.
- Design process phase 8 (anti-generic audit, fresh-eyes review, VoiceOver and Dynamic Type checks) has not been run.
- The simulated run did not reach 1 km, so the spoken kilometre cue and a full split were not observed in the app (they are covered by the recorder's tests).

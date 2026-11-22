# Run tracking

Back to the [project index](main.md). Design: [spec, section 5 "Run tab"](superpowers/specs/2026-11-22-trainer-app-design.md).

## Parts

| File | Role |
|---|---|
| `src/run/index.ts` | Pure maths. `reduceRecorder(state, event)` turns GPS fixes and clock ticks into distance, moving time, pace, splits, segment progress and cues. `toRunRecord` produces the saved record. 111 tests cover this module and the fuel module together |
| `src/services/tracker.ts` | Phone glue: asks expo-location for fixes, feeds the reducer, speaks and vibrates the cues, keeps the screen awake |
| `src/services/begin-run.ts` | Every Start control calls this. It asks for location permission at the first tap, then opens the live screen |
| `src/app/live.tsx` | The start moment and the live screen |
| `src/app/summary/[id].tsx` | The run summary, effort, pain and note; also used to view a saved run |
| `src/app/(tabs)/run.tsx` | Quick start, progress numbers and history |

## Fixed values in the recorder

A fix is accepted when its accuracy is 30 m or better. A fix implying more than 8 m/s adds no distance. Movement under 3 m is ignored. Auto-pause starts after 10 s under 0.5 m/s. Current pace is taken over the last 15 s. The "ease off" cue fires after 60 s faster than the easy range, at most once every 3 minutes, and only on the all-easy runs of Phase 1.

## How tracking keeps going with the screen locked

`startRun` first tries background location updates through a task defined at app load. If iOS refuses, it falls back to foreground-only tracking and the live screen says so. The interval timer does not fire in the background, so each incoming fix first advances the clock from its own timestamp.

## Not confirmed yet (needs a real phone outdoors)

- Whether "While Using the App" permission is enough for locked-screen tracking, or "Always" is needed.
- Whether spoken cues are heard with the screen locked. The app declares the audio background mode, but expo-speech does not configure an audio session.

## Not built yet

Sideways paging of live metrics, slide to lock, a pace chart on the summary, and Apple Health.

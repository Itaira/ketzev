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

## Added in the second design pass

- A pace gauge on the live screen: the target range as a band, the current pace as a marker, and "In range", "Ease off" or "Pick it up".
- A banner for each finished kilometre with its pace.
- A Numbers / Map switch. The map is dark, follows the runner natively and draws the route so far.
- Spoken cues own the audio session (`prepareCueAudio` and `speak` in `src/services/tracker.ts`): music ducks for the cue and returns.
- The summary has a hero with rolling totals, a dark route map, a pace chart once there are two full kilometres, splits coloured by effort, and an effort scale in the effort colours.

## Elevation

The owner asked for climb while running and a height profile at the end.

- Each GPS point carries the phone's altitude when it is valid (`alt` on `RunPoint`; a negative vertical accuracy from iOS means invalid and is dropped). It is stored in a new `alt` column of the points table, added to older databases at start-up.
- `src/run/elevation.ts` holds the maths, with 10 tests. Phone altitude is noisy, so it is averaged over 30 m of route either side of each point, and a rise or fall only counts once it reaches 3 m. Without both steps a flat run would show tens of metres of climb.
- `elevationStats` gives climb, descent, highest and lowest. `elevationProfile` gives evenly spaced samples for the chart. The saved run carries `ascentM` and `descentM`.
- The live screen shows the climb so far under the distance. The summary shows climb in the hero and an Elevation card with the profile and the four numbers. A run with no altitude shows neither, and the hero shows the energy estimate instead.

Checked in the Simulator with a temporary fake hill, since the Simulator reports no altitude; the fake was removed. **Not checked with real altitude from a phone.** GPS altitude is the weakest part of GPS; the phone's barometer would be more accurate and is a possible later step (it needs the motion permission and a native rebuild).

## Kilometre by kilometre

`kmStats` in `src/run/kmStats.ts` (7 tests) turns a finished run into one row per kilometre: pace, time elapsed, the gap to the run's average pace, climb and descent, and which full kilometres were the fastest and slowest. `elevationByKm` attributes each counted rise or fall to the kilometre it happened in, so the rows add up to the run's totals. The summary shows it as a table in place of the old splits list; the climb column appears only when altitude was recorded.

## Not built yet

Sideways paging of live metrics, slide to lock, Live Activity on the Lock Screen, and Apple Health.

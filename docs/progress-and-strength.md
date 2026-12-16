# Progress, milestones and the strength timer

Back to the [project index](main.md).

## Progress (`src/stats/`, `src/app/progress.tsx`)

Pure functions over the plan and the saved runs, with 42 tests shared with the strength module:

| Function | Used for |
|---|---|
| `planSkyline` | The 34-week bar graph on the Plan tab and the road on Today and Progress |
| `weekSummary`, `streakWeeks` | The week ring and counters on Today; the header of each week on the Plan tab |
| `weeklyDistances` | The last-12-weeks bars |
| `personalRecords`, `totals`, `paceTrend` | Records, the headline total and the easy-pace line |
| `consistencyGrid` | The 12-week grid of done, planned, missed and rest days |
| `achievements`, `newlyEarned` | The 19 milestones and the moment one is reached |

Strength sessions are stored as runs of kind `strength` with no distance. Screens that count running filter them out.

## Milestones (`src/app/milestone.tsx`)

When a saved run earns a milestone, the summary opens the milestone screen before going home: gold track, a closing ring, three taps of haptics. The list is fixed: first run; 3, 5, 7 and 10 km in one run; 1, 4, 8 and 16 full weeks; 10, 25 and 50 runs; 25, 50, 100 and 250 km in total; 5 km under 35:00 and 30:00; 10 km under 60:00.

Not tested in the app yet: no test run has crossed a new milestone since this screen was added.

## Strength timer (`src/strength/`, `src/app/strength.tsx`)

Two rounds of squats, reverse lunges, calf raises, glute bridges and plank, about 12 and a half minutes. A pure reducer drives prepare, work, rest and round-rest phases; the screen shows one ring, one exercise name and the next one, speaks each change, and taps on the last three seconds. Saving marks the week's optional session done.

Not tested in the app yet: the screen type-checks and its logic is covered by tests, but it has not been run through by hand.

# Plan engine

Back to the [project index](main.md). The rules it implements: [spec, section 4](superpowers/specs/2026-11-22-trainer-app-design.md). The plan was authored by Claude and ships as data; Gemini never generates it.

## Parts (`src/plan/`)

| File | Role |
|---|---|
| `template.ts`, `sessions.ts` | The 34 authored weeks as data, Block B for extensions, the maintenance cycle, and the builders for each kind of session |
| `paces.ts` | Riegel prediction, starting paces from the onboarding answer, pace ranges |
| `schedule.ts`, `weeks.ts`, `dates.ts` | Laying weeks onto the calendar; date maths on plain `YYYY-MM-DD` strings so nothing shifts with time zones |
| `adapt.ts` | `advance`: what happens when time passes (missed long runs, step-backs, a forced lighter week) |
| `record.ts` | `recordRun`: marking sessions done, benchmarks, the effort rule, the pain flow, the week 30 gate, the time trial |
| `actions.ts` | `applyAction`: every change a person or the coach asks for, validated before it is applied; `undo`; `moveOptions` |
| `validate.ts`, `measure.ts` | The five safety limits |
| `projection.ts`, `queries.ts` | Projected dates, on-track status, and lookups the screens use |
| `refresh.ts` | `refreshTemplates`: brings a saved plan up to a revised authored plan. `PLAN_TEMPLATE_VERSION` is bumped whenever `template.ts` changes |

94 tests, including the coaching rules of the second revision (see the spec, "What changed in the coaching review"), every weekly total in the spec tables, the authored plan passing all five limits, each row of the adaptation table, and the 28:45 gate.

## Decisions the builder made where the spec was open

The safer reading was chosen each time (less running, not more).

- Reductions round down to 0.1 km.
- A skipped long run counts the same as a missed one.
- Moving a session is allowed only within its own Sunday-to-Saturday week, to a day that is not next to another run, and not onto a day that already has a run.
- The optional session is strength on Tuesday. Changing its distance turns it into a bonus easy run, capped at half that week's long run or 4 km, from plan week 5.
- A pain pause lasts for the next two planned sessions (easy, half distance). Two pain-free runs end it and the paused week repeats. A second pain report stops scheduling until the owner resumes from the Plan screen.
- The time trial passes only when strictly under the goal time.
- Maintenance Thursdays (the spec gave no distances): tempo 5.5 km, goal pace 6 km, 5K pace 6 km, easy 4 km.
- `setGoalTime` accepts 30:00 to 2:00:00.

## Known gaps

- After a failed week 30 gate the spec lets the owner go to the final block anyway. There is no action for that yet.
- Undo restores the weeks only, not benchmarks or the pain state. Undoing a change the engine made itself (for example a repeat) is re-applied the next time the app opens.
- Engine summaries are written in English; the Plan screen translates the latest one.

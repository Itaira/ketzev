# Trainer: personal running coach app — design

Date: 2026-11-22 · Status: approved by the owner on 2026-11-22 ("A sounds good ye", "lets have it running tonight") · Working title: "Trainer", shown in the app as "Ketzev"

After approval the owner chose design direction A and a free Gemini key, and skipped the three-variation comparison in section 7, phase 6. What is built and what is not is tracked in [the project index](../../main.md).

## 1. Intent

A personal iPhone app that coaches one runner (the owner) from "2 km at 6:00/km" to "10 km at a good time", and keeps coaching after that. It replaces three things the owner would otherwise juggle: a training plan, a run tracker, and someone to ask.

Why an app and not a PDF plan: the plan has to move when life moves (cancelled evenings), it has to react to how runs actually went, and the owner wants one place to run, see progress, get food guidance, and talk the plan over with an AI coach.

### The runner

| | |
|---|---|
| Current level | Runs 2 km continuously at about 6:00/km |
| Free time | Sunday evening and Thursday evening. Sessions sometimes get cancelled and moved to another day |
| First goal | Run 10 km at a good time |
| Units | km, min/km |

### Goals

1. A professional, safe, week-by-week plan that runs until the goal is reached, shown as a weekly timetable.
2. A live GPS run tracker with the stats a runner expects (time, distance, pace, splits, route), plus history and progress.
3. Food guidance tied to the plan: what to eat before and after sessions, and recipe ideas. Guiding, not strict.
4. A Gemini coach chat that knows the plan and the run history, gives advice, and can change the plan together with the owner.
5. Installed on the owner's iPhone through TestFlight. Workouts appear in the phone calendar.
6. A premium, smooth, native-feeling design that does not look machine-generated.
7. English and Hebrew, with Hebrew laid out right to left.

### Non-goals (version 1)

- Android, iPad layouts, Apple Watch app, heart-rate sensors.
- Accounts, sign-in, cloud sync, a backend server, social features.
- Calorie counting, macro tracking, weight-loss programming, meal logging.
- App Store public release (TestFlight only).
- Sports other than running, and goals other than a 10 km time. The data model should not block adding them later.

### Anti-goals

- A plan that gets the owner injured or burnt out: progression that is too fast, or "make up" sessions stacked after a missed one.
- The AI silently rewriting the plan. Every change is shown and confirmed first.
- A copy of Nike Run Club's look. Same kind of stats, original design.
- Diet advice that reads as medical or as a strict regime.

## 2. Decisions and who made them

Stated by the owner: the four features, TestFlight install, Gemini through an AI Studio API key, calendar connection, the goal, current level, free days, height and weight, "use skills only where relevant", and that the look is designed with the building-client-websites method and pipeline, applied to an app, "so it won't look like AI slop" (see section 7). On the look, in the owner's words: "profesional, organised, modern, clean and motivating"; "Nike run club is nice i like the timer quickstart for runs tab". Languages: "English and hebrew as well". On who writes the plan: "I want you to plan my workout plan tho on fable along with the skills yeah? dont leave it to gemini, gemini will only adjust, recommend, advise and tweak". The plan in section 4 is therefore authored by Claude and ships in the app as data; Gemini never generates it.

Calls made by Claude (correct any of these):

| Call | Reason |
|---|---|
| "A good time" = 10 km under 60:00 | Standard first serious 10 km target; it equals holding today's 2 km pace for 10 km. Changeable in the app |
| Two milestones: first run 10 km non-stop, then 10 km under 60:00 | Distance before speed is the safe order |
| Plan built on 2 runs a week, third session optional | That is the free time the owner gave. The question about a third session was not answered, so it is an optional extra, never required |
| Sunday = long run, Thursday = shorter/quality run | Four days of recovery after the harder session. Swappable |
| Week starts on Sunday | Matches the owner's schedule |
| The plan is authored data plus a rules engine; Gemini edits it only through confirmed, validated changes | A plan invented live by a chat model can be inconsistent or unsafe |
| Benchmarks change paces and the length of the last phase, never the distance build-up | Fitness improves faster than tendons and bones adapt; skipping distance weeks is how beginners get hurt |
| The finish date is a projection the app shows, not something the owner or the coach can set | Compressing the plan to hit a date would break the safety limits |
| Phone calendar instead of the Google Calendar API; the owner picks which calendar receives the events | Choosing an existing Google calendar on the phone puts workouts in Google Calendar with no Google sign-in setup |
| Gemini key is pasted into Settings and kept in the iPhone Keychain; the phone calls Gemini directly | Personal app, no server needed, key never ships inside the app file. Google advises a server in front of the key for public apps, so this would change if the app were ever shared |
| Height and weight are sent to the coach only if the owner switches that on | On a free Gemini key Google may use what is sent to improve its products and reviewers may read it (see [compliance](../../compliance.md), section 5). The fuel guidance runs on the phone and does not need Gemini |
| All data stays on the phone, with a manual export/import file | No accounts needed; export protects against losing the phone |
| No reverse engineering of other apps | A run tracker needs no decompiling, and the design must be original |
| Expo skills are used for native building blocks, underneath the design pipeline | The pipeline decides how it looks; the Expo skills cover how native screens are built |
| The app follows the phone's language, with a switch in Settings | The owner asked for English and Hebrew; how the choice is made was not specified |
| Hebrew is laid out right to left; times, distances and paces keep their left-to-right digits | Standard Hebrew app behaviour |
| The coach replies in the language the owner writes in | Natural for a chat; the rest of the app uses the chosen language |
| The Run tab opens on a quick-start screen: one large start control, today's session preselected | The owner singled out Nike Run Club's quick start as what they like. The idea is reused, the design is original |

## 3. Approaches considered

**A. Expo (React Native) app, everything on the phone — chosen.** One TypeScript codebase, native iOS controls, background GPS, calendar, notifications and Keychain all available as maintained Expo modules, and a direct build-to-TestFlight path that the owner's Expo account already supports. The plan engine is plain TypeScript and can be tested without a phone. Trade-off: needs a custom development build (not Expo Go) because of background location.

**B. Native Swift/SwiftUI app.** Best possible native feel and the easiest route to Apple Watch and Live Activities later. Trade-off: slower to build and iterate, and none of the version 1 features need it.

**C. Web app (installable from the browser).** Fastest to ship, no Apple Developer fee. Rejected: iOS stops location updates for web apps when the screen locks, which breaks the run tracker, and it is not a TestFlight install.

Within A, two ways to produce the plan were weighed: let Gemini generate it, or author it and let a rules engine adapt it. The second was chosen (see the table above). Gemini's role is advice and proposed edits.

Picked by Claude: the owner asked for outcomes and left the build method open.

## 4. The training plan

### Principles

- **Easy means easy.** Most running is at a pace where full sentences are possible. Today's 6:00/km is probably too fast for that; slowing down is what unlocks distance. Walk breaks are allowed and count.
- **Distance first, then speed.** No structured hard running until 5 km is comfortable.
- **One quality session a week** (Thursday). Sunday's long run stays fully easy until the last phase, where it sometimes ends with a faster finish.
- **Three building weeks, then a lighter week.** A lighter week is at least 15% below the biggest of the three weeks before it, usually 20–30%.
- **Small steps.** The long run never exceeds the longest run of the previous four weeks by more than 1 km. With only two runs a week the long run is a large share of the week, so the cap is on the long run itself rather than on a weekly percentage.
- **Never make up a missed run by adding it to another.**
- **Benchmarks set the paces.** Timed efforts in weeks 8, 16, 22 and 30 recalculate every pace range and the projected finish date.

### Effort and pace ranges

Effort is the instruction; pace is a guide.

| Name | How it feels | Share of predicted 10 km pace |
|---|---|---|
| Easy | Full sentences. Could keep going | 115–130% (slower) |
| Steady | Short sentences | 105–110% |
| Tempo | A few words. Comfortably hard | 98–102% |
| Goal pace | 10 km target pace | fixed by the goal: 5:55–6:00 /km |
| 5K pace | Hard but repeatable | 95–97% |
| Strides | 20 seconds fast and relaxed, walk back, 4 times | by feel |

"Predicted 10 km pace" is a measure of fitness, not of what the owner can run today. It comes from the latest timed effort using the Riegel formula: time₂ = time₁ × (distance₂ / distance₁)^1.06.

**Starting paces** come from one onboarding question, "How does your 2 km at 6:00/km feel?", which sets an equivalent all-out 2 km time:

| Answer | Equivalent 2 km | Predicted 10 km | Easy | Steady | Tempo |
|---|---|---|---|---|---|
| Hard, near my limit | 12:00 | 66:05 | 7:36–8:35 | 6:56–7:16 | 6:29–6:44 |
| Moderate | 11:15 | 61:57 | 7:07–8:03 | 6:30–6:49 | 6:04–6:19 |
| Comfortable | 10:30 | 57:49 | 6:39–7:31 | 6:04–6:22 | 5:40–5:54 |

During Phase 1 the only pace cue is "ease off", given when the owner has been faster than the quick end of Easy for more than a minute.

### Week by week (two runs a week)

Distances in km. A quality session is 1 km easy, the repeats with a jog between them, then easy running to reach the stated total (at least 300 m). Strides do not make a session "quality".

**Phase 1 — Foundation, weeks 1–8. Target: 5 km non-stop.** All easy, walk breaks allowed.

| Week | Sunday (long) | Thursday | Total |
|---|---|---|---|
| 1 | 2.5 easy | 2 easy | 4.5 |
| 2 | 3 easy | 2.5 easy | 5.5 |
| 3 | 3.5 easy | 2.5 easy + strides | 6 |
| 4 lighter | 3 easy | 2 easy | 5 |
| 5 | 4 easy | 3 easy + strides | 7 |
| 6 | 4.5 easy | 3 easy + strides | 7.5 |
| 7 | **5 easy — first 5 km** | 3 easy + strides | 8 |
| 8 lighter | 2.5 easy | Benchmark, 4: 1 easy, then 3 km timed | 6.5 |

**Phase 2 — Build, weeks 9–16. Target: 8 km long run, first faster running.**

| Week | Sunday (long) | Thursday | Total |
|---|---|---|---|
| 9 | 5.5 easy | 3.5 easy + strides | 9 |
| 10 | 6 easy | 4: 2 × 1 km steady (400 m jog) | 10 |
| 11 | 6.5 easy | 4.5: 3 × 800 m steady (300 m jog) | 11 |
| 12 lighter | 5 easy | 3 easy + strides | 8 |
| 13 | 7 easy | 4.5: 2 × 1 km tempo (400 m jog) | 11.5 |
| 14 | 7.5 easy | 5.5: 3 × 1 km tempo (300 m jog) | 13 |
| 15 | 8 easy | 5: 2 × 1.5 km tempo (400 m jog) | 13 |
| 16 lighter | 5 easy | Benchmark, 6: 1 easy, then 5 km timed | 11 |

**Phase 3 — Reach 10, weeks 17–22. Target: 10 km non-stop.**

| Week | Sunday (long) | Thursday | Total |
|---|---|---|---|
| 17 | 8.5 easy | 5: 3 × 1 km tempo (200 m jog) | 13.5 |
| 18 | 9 easy | 6: 2 × 2 km tempo (400 m jog) | 15 |
| 19 | 9.5 easy | 6.5: 4 × 1 km tempo (200 m jog) | 16 |
| 20 lighter | 7 easy | 4 easy + strides | 11 |
| 21 | **10 easy — milestone 1: first 10 km** | 4 easy | 14 |
| 22 lighter | 6 easy | Benchmark, 6: 1 easy, then 5 km timed | 12 |

**Phase 4 — Faster 10, weeks 23–34. Target: 10 km under 60:00.** Three four-week blocks.

| Week | Sunday (long) | Thursday | Total |
|---|---|---|---|
| *Block A* | | | |
| 23 | 9 easy | 6: 3 × 1 km goal pace (300 m jog) | 15 |
| 24 | 10 easy | 6.5: 4 × 1 km goal pace (300 m jog) | 16.5 |
| 25 | 10, last 2 steady | 6: 5 × 600 m at 5K pace (400 m jog) | 16 |
| 26 lighter | 7 easy | 5 easy + strides | 12 |
| *Block B* | | | |
| 27 | 11 easy | 7.5: 5 × 1 km goal pace (300 m jog) | 18.5 |
| 28 | 10, last 3 steady | 7: 6 × 600 m at 5K pace (400 m jog) | 17 |
| 29 | 11 easy | 8.5: 3 × 2 km goal pace (500 m jog) | 19.5 |
| 30 lighter | 8 easy | Benchmark, 6: 1 easy, then 5 km timed | 14 |
| *Final block* | | | |
| 31 | 12 easy | 8.5: 2 × 3 km goal pace (800 m jog) | 20.5 |
| 32 | 10, last 3 at goal pace | 6: 5 × 600 m at 5K pace (400 m jog) | 16 |
| 33 taper | 7 easy + strides | 4.5: 2 × 1 km goal pace (400 m jog) | 11.5 |
| 34 | **10 km time trial — milestone 2: under 60:00** | 3 very easy | 13 |

The 34 weeks are a projection: about 5 months to the first 10 km and about 8 to the timed goal.

### What changed in the coaching review (2026-11-22)

The owner asked for the plan to be gone over "with professional techniques and methods". The distance build-up, the lighter weeks, the benchmarks and the five safety limits were kept. These things changed:

| Change | Method behind it | Where |
|---|---|---|
| The easy range now reaches 130% of 10 km pace instead of 125% | Daniels' training intensities, computed from his published equations for a runner at this level: easy 115–137%, threshold 100–101%, interval about 92%. Only the easy range was too narrow; beginners most often err by running easy days too fast | Pace ranges |
| Strides start in week 3 instead of week 7, and the taper long run carries them | Short relaxed accelerations build running economy and coordination at almost no fatigue cost, which matters most when there are only two runs a week | Thursdays of weeks 3, 5, 6, 7; week 33 |
| Planned walk breaks in the long runs of weeks 1–4: one minute at each kilometre cue | Run-walk (Galloway): lowers strain while the body adapts to time on feet | Guidance on the session page |
| Tempo recoveries shorten from 400 m to 200 m between 1 km repeats | Cruise intervals: threshold work is run with short recoveries, about a minute per five minutes of running. Progress comes from density before speed | Weeks 11–19 |
| Each block of Phase 4 has two goal-pace sessions and one 5K-pace session | A 10 km is limited by threshold first and aerobic power second; a 5K-pace session every third week trains the second without crowding out the first | Weeks 25, 28, 32 |
| A faster-finish long run is never in the same week as its block's biggest goal-pace session, and no week has more than 40% of its distance at steady effort or harder | Hard-day and easy-day separation, and keeping most running easy. With two runs a week the share of faster running is high by nature, so it is capped | Weeks 28, 29, 32 |
| The taper is deeper: week 33 is 44% below the peak week, with goal-pace running kept | Taper practice for a 10 km: cut volume by 40–60% over the last one to two weeks and keep intensity | Week 33 |
| A warm-up routine before every run; a pacing plan for benchmarks and the time trial | An even or slightly negative split is the fastest way to run a time trial | Guidance on the session page |

Tests pin each rule: the stride weeks, the recovery sequence, the make-up of each block, the pairing rule, the 40% cap and the taper depth.

Looked at and left as they were: the Riegel exponent (1.06), the 12 km long-run ceiling, the three-up one-down pattern, and the benchmark distances.

Not changeable by the plan, so stated here: two runs a week is the real limit on how fast the timed goal comes. A third easy session of 20–30 minutes remains the single most effective addition. And if the time trial falls in a hot month, the 60-minute target is harder; the time-trial guidance says to pick the coolest hour.

A plan already saved on a phone is brought up to this revision automatically the next time the app opens (`refreshTemplates`). Sessions already done, skipped, moved in distance by hand or by the coach, or adjusted during a pain pause are left alone.

### Benchmarks and the finish date

- Every benchmark recalculates the pace ranges from its predicted 10 km time.
- **On-track line:** a straight line from the starting prediction to the goal time at week 34. A benchmark more than 2% faster than the line shows "ahead", more than 2% slower shows "behind". This is display only for weeks 8, 16 and 22: Phases 1–3 never shorten.
- **Week 30 gate:** a 5 km of 28:45 or faster predicts a sub-60 10 km, and the final block follows. Slower than 28:45, the engine inserts another Block B (with the new paces) ending in another benchmark, and the projected date moves four weeks. The owner can choose to go to the final block anyway.
- **Bringing the time trial forward:** allowed once two runs of 10 km or more are done and the latest benchmark predicts 60:00 or better. The time trial then replaces the long run of the week after the next lighter week.
- **Time trial misses 60:00:** one lighter week, then another Block B with paces from the time trial result, a taper week, and a new time trial.
- **After the goal:** a repeating four-week maintenance cycle (long runs 8, 9, 10, 7; Thursday rotating tempo, goal pace, 5K pace, easy) until the owner sets a new 10 km target time, which rebuilds Phase 4 around the new goal pace.

### Optional third session

Shown on Tuesday as "optional", never counted as missed:

- **Strength, 15 minutes at home, from week 1:** two rounds of squats, reverse lunges, calf raises, glute bridges, plank. This is the injury-prevention piece.
- **Bonus easy run, from week 5:** half that week's long run distance, capped at 4 km, very easy. It replaces the strength slot on weeks the owner prefers to run.

Bonus runs are logged and count toward weekly distance. They do not change the two main sessions; their effect shows up in the benchmarks.

### How the plan adapts (rules engine)

The plan position ("plan week 12") is tracked separately from the calendar. Repeating or inserting a week pushes every later week, its calendar events and the projected date.

| Situation | What the app does |
|---|---|
| A session is cancelled | Offers the free days left in that week that keep a rest day on both sides, including against next Sunday's long run |
| No room left in the week | Keeps the key session and drops the other. The key session is the long run, except in benchmark weeks and week 34, where it is the benchmark or time trial. Nothing is added elsewhere |
| A benchmark is missed | It replaces the Thursday session of the following week |
| The long run is missed | The plan week repeats, whether or not Thursday was done |
| The long run is cut short (under 80% of planned) | The plan moves on, but the next long run is capped by the 1 km rule, measured from what was actually run |
| Two or three weeks with no long run | Steps back two plan weeks |
| Four or more weeks with no long run | Steps back to the plan week whose long run is closest to 60% of the last one completed; paces are slowed 5% until the next benchmark |
| Long run rated 9–10 effort two weeks running | Repeats the week instead of progressing |
| Four building weeks in a row (after repeats or inserts) | The next week is made lighter: both sessions cut by 25%, no quality |
| Pain reported after a run | See below |

**Pain.** Reporting pain starts a pause: the next sessions become easy runs at half the planned distance (or rest, the owner chooses), with no quality and no long-run growth. The pause ends after two runs in a row logged pain-free, and the plan resumes by repeating the week it paused in. A second pain report during a pause stops the app scheduling runs, advises seeing a professional, and waits for the owner to resume manually. The app shows the rule of thumb: pain that gets worse while running means stop; discomfort that fades after warming up means carry on and watch it. The app states it is not medical advice.

**Safety limits.** These bind the rules engine and every change the AI coach proposes. They are measured against completed runs where a run exists, otherwise against the plan.

1. A long run is never more than 1 km longer than the longest run of the previous four weeks, and never over 12 km in this plan.
2. No runs on consecutive days, including across the week boundary.
3. One quality session a week at most. A quality session is any run with steady, tempo, goal-pace or 5K-pace running, or a benchmark. In Phase 4 only, the long run may also carry a faster finish in at most two of any four weeks.
4. Never more than four building weeks in a row.
5. A bonus run is never longer than half that week's long run or 4 km.

The authored plan above satisfies all five.

## 5. The app

Four tabs, plus Settings behind a profile button.

### Plan tab (home)

```
 Week 5 of 34 · Foundation                    ◉ profile
 ───────────────────────────────────────────────
 TODAY · Sunday
 ┌───────────────────────────────────────────┐
 │ Long run · 4 km easy                      │
 │ 7:07–7:45 /km · about 30 min              │
 │ Fuel: snack 60–90 min before  ›           │
 │                 [ Start run ]             │
 └───────────────────────────────────────────┘
 S   M   T   W   T   F   S
 ●   ·   ○   ·   ●   ·   ·        ● run  ○ optional
 Thu · 3 km easy                    [ Move ]
 ───────────────────────────────────────────────
 Goal: 10 km under 60:00 · projected 18 Jul
 ▓▓▓▓▓░░░░░░░░░░░░░░░░░  first 10 km in 16 weeks
```

This sketch shows content and priority only. The layout and look come from section 7.

- Today's session card, the week strip, and a goal progress bar with the projected date.
- Tap a session for the full description and why it is in the plan.
- Move (pick another day), Skip, or Mark done manually (for a run without the phone).
- Scroll forward through all weeks and phases; past weeks show planned against done.
- Onboarding on first launch: confirms the profile above, asks how the 2 km at 6:00 feels (sets starting paces), food preferences and allergies, start date, usual start time, which calendar to use, and notification permission.

### Run tab

- **Quick start:** the tab opens ready to run. One large start control, with today's planned session preselected (guided) and a one-tap switch to a free run. Starting a run is never more than two taps from opening the app.
- **Live screen:** large time, distance, current pace, average pace; current segment and what is next for guided sessions ("Tempo 2 of 3 · 600 m left"); pause, resume, long-press to finish; lock-screen safe. Auto-pause when stopped.
- **Cues:** spoken and haptic at every km (split pace) and at each segment change, plus the pace cues from section 4.
- **Tracking:** continues with the screen locked and the app in the background. Points with poor accuracy are discarded; pace is smoothed over a short window. Location permission is requested at the first tap on Start, not in onboarding, and only "While Using the App".
- **Summary:** route map, splits table, pace chart, estimated energy (about 68 kcal per km at 68 kg), then effort rating 1–10, optional note, and a pain yes/no. Saving marks the planned session done and feeds the rules engine.
- **History and progress** (lower half of the tab): list of runs; weekly distance chart; longest run; pace trend on easy runs; benchmark results against the on-track line; personal records; consistency (sessions done out of planned).

### Fuel tab

- **Today's guidance**, generated from today's and tomorrow's sessions by fixed rules, using the owner's weight:
  - Evening run days: normal lunch with carbohydrates; a snack 60–90 minutes before (30–60 g carbohydrate: banana, toast and honey, dates); 350–500 ml of fluid in the two hours before.
  - Runs under 60 minutes: water only. Runs past about 75 minutes (late in the plan): optionally 30 g carbohydrate per hour.
  - After: a meal within an hour or two with 20–25 g protein and 55–70 g carbohydrate.
  - Rest days: ordinary balanced eating; daily protein guide of 80–110 g.
  - Before a benchmark or the time trial: familiar food only, the main meal 2–3 hours before, low in fibre and fat.
- **Recipes:** a built-in library of about 30, tagged pre-run snack, recovery dinner, breakfast, rest day, quick; filtered by the owner's preferences. Each has ingredients, steps, time, and why it suits that slot.
- **"More ideas"** asks Gemini for recipes for a chosen slot, respecting preferences; a result can be saved to the library.
- No logging, no calorie targets.

### Coach tab (Gemini)

- A chat. Each request carries: the goal, current phase and week, the next two weeks of sessions, the last four weeks of runs with ratings and notes, current pace ranges, food preferences, and the safety limits. Height and weight are included only if the owner switches on "share body measurements with the coach" (off by default). GPS routes, calendar contents and pain reports are never sent.
- **What the coach sends to Google:** a short note beside the key field in Settings and on first use of the tab. It says what is sent, that with a free key Google may use it to improve its products and human reviewers may read it, and that a key from a project with billing switched on is not used that way.
- The coach is instructed to stay with training and general food guidance, to present itself as an AI running coach and nothing else, and to send pain and health questions to a professional instead of diagnosing. "Not medical advice" appears in onboarding, Fuel, Coach and the pain flow.
- Gemini can propose changes through a fixed set of actions: move a session, skip a session, repeat a week, insert a lighter week, change a session's distance or type, change which weekdays are used, change the goal time, bring the time trial forward, save a recipe. It cannot set the finish date.
- A proposal appears in the chat as a card showing before and after, with Apply and Dismiss. The rules engine checks it against the safety limits first; a proposal that breaks them is shown as blocked, with the reason, and the reason is returned to Gemini so it can suggest something else.
- Applied changes are recorded in a change history that can be undone one step at a time.
- Replies stream in. Without a key or without a connection the tab explains what is missing; the rest of the app works fully offline.
- The model name is a setting, with a current Gemini Flash model as the default (exact name confirmed at build time).

### Calendar and reminders

- In onboarding the owner picks where workout events go: a new "Trainer" calendar on the phone, or an existing calendar. Picking an existing Google calendar makes the workouts appear in Google Calendar everywhere. (iOS is not expected to let an app create a new calendar inside a Google account, which is why the choice exists; to be confirmed on the phone during the build.)
- One event per planned session (title, distance, pace range, fuel tip) at the usual start time (default 19:00). The app remembers which events it created and only ever edits or removes those. Moving or skipping a session updates the event.
- This needs full calendar access, because the write-only permission cannot read back even the app's own events. If the owner declines, the app works without calendar events.
- Local notifications: the evening before, and 90 minutes before with the snack tip. Both can be switched off.

### Settings

Profile (height, weight, weekdays, start time), goal time, language, Gemini key and model, notifications, calendar choice, export and import of all data as one file, reset.

## 6. How it is built

| Area | Choice |
|---|---|
| App | Expo SDK 58, React Native, TypeScript, Expo Router with native tabs. iOS only |
| Build and install | EAS Build and Submit to TestFlight, using the owner's existing Expo account, to an internal testing group containing only the owner (internal builds are not reviewed by Apple). Custom development build for testing on the phone. TestFlight builds expire after 90 days, so a fresh build is submitted about every 12 weeks; whether app data survives a lapsed build was not confirmed, so the app reminds the owner to export before day 80 |
| App configuration | Permission wording in English and Hebrew, privacy manifest, export-compliance flag and background modes as listed in [compliance](../../compliance.md), "Build into version 1" |
| Storage | SQLite on the device (expo-sqlite). Gemini key in the Keychain (expo-secure-store) |
| Run tracking | expo-location with a background task (expo-task-manager), the location background mode and the blue background indicator. Sources disagree on whether "While Using" is enough or "Always" is required; the outdoor run test settles it |
| Map | Apple Maps through expo-maps |
| Voice and haptics | expo-speech, expo-haptics. Spoken cues use the app language (iOS ships a Hebrew voice). Cues with the screen locked may need the audio background mode; not confirmed, checked in the outdoor run test |
| Languages | English and Hebrew from one set of translation files; right-to-left layout for Hebrew; plan text, fuel guidance and the recipe library exist in both; typefaces must cover Latin and Hebrew |
| Calendar, reminders | expo-calendar, expo-notifications |
| AI | Gemini API called from the phone, streaming, with function calling for the plan actions |
| Design | Decided by the design pipeline in section 7. The chosen direction becomes a token-based design system (colour, type, spacing, motion) that every screen uses |

### Parts and their boundaries

- **Plan engine** — pure TypeScript, no phone APIs. Inputs: plan template, profile, completed runs, today's date. Outputs: the schedule, pace ranges, projections, and the result of validating or applying a change. Everything in section 4 lives here. The plan tables and Phase 4 blocks are data, not code.
- **Run recorder** — owns GPS, timing, segments, cues. Produces one finished run record. Knows nothing about the plan beyond the session it was handed.
- **Fuel rules** — pure function from (today's session, tomorrow's session, profile) to guidance; plus the recipe library as data.
- **Coach** — builds the context, talks to Gemini, turns function calls into proposals for the plan engine. It never writes to storage itself.
- **Storage** — the only part that touches SQLite. Tables: profile, goal, plan weeks and sessions, runs, run points, splits, benchmarks, plan changes (for undo), calendar event links, recipes, chat messages.
- **Screens** — read from storage through the parts above.

### Testing

- Plan engine, fuel rules, pace maths and GPS distance maths: unit tests written before the code, including every row of the adaptation table, every safety limit, and a test that the authored plan passes all five limits.
- Run recorder: tested against recorded GPS traces (including noisy ones) so distance and pace can be checked without going outside.
- Coach: tests with canned Gemini responses, covering a valid proposal, a blocked one, and a malformed one.
- Languages: every screen is captured in English and in Hebrew and checked for mirrored layout, clipped text and number direction.
- Coach guard: a test that a pain or medical question gets a referral, not a diagnosis.
- On the phone: one real outdoor run with the screen locked before the first TestFlight build is called done. It checks that tracking continues and that spoken cues are heard while locked.

## 7. Design process

The owner asked for the building-client-websites method, applied to an app. The nine phases carry over as follows. Each writes a file under `docs/`, and each builds on the one before.

| # | Phase | For this app | Output |
|---|---|---|---|
| 1 | Discovery | The owner's own words for how the app should feel, apps liked and disliked, things to avoid. Then three choices: motion depth, home screen layout, languages | `docs/brief.md` |
| 2 | Market research | Ten leading apps: four global running and fitness leaders, three design-forward challengers, two from neighbouring fields (coaching, health, food), one wildcard. Screens and motion studied from store listings, design galleries and walkthrough videos. Ends with category conventions, clichés, the gap, a motion inventory, and three style directions | `docs/research/inspiration.md` |
| 3 | Compliance | Done. Smaller than for a public website: iOS permission wording for location, calendar and notifications, TestFlight upload checks, a health disclaimer, and Gemini API data terms | [`docs/compliance.md`](../../compliance.md) |
| 4 | Three design directions | One brief each: target feeling, type pairing, palette with checked contrast, motion plan, one signature moment, what it deliberately avoids. The ux-psychology skill and the anti-generic recipe are applied to each | `docs/directions/{a,b,c}.md` |
| 5 | Shared architecture | Sections 5 and 6 of this document | this file |
| 6 | Three variations, built in parallel | Each direction builds the Plan screen and the live Run screen at full fidelity, with the real plan data and its full motion, as real app screens. Captured from the iOS Simulator as screenshots and screen recordings. **The owner picks A, B, C or a mix** | `variants/{a,b,c}/` |
| 7 | Full build | The chosen direction extended to every screen and state, following the implementation plan | the app |
| 8 | Review and polish | Anti-generic audit and a fresh-eyes check on screenshots; VoiceOver labels, Dynamic Type, contrast, Reduce Motion; animation smoothness on the phone; the outdoor run test | `docs/review.md` |
| 9 | Handoff | What is built, what was verified, what the owner still provides, next improvements | `docs/main.md` |

Order of work after this document is approved: phases 1–6, then the implementation plan, then phases 7–9. The plan engine and its tests do not depend on the look, so they can be built while the owner is choosing between the three variations.

## 8. What the owner needs to provide

- An Apple Developer Program membership ($99 a year) for TestFlight.
- A Gemini API key from Google AI Studio, pasted into Settings. The owner decides whether it is a free key or one from a project with billing switched on (5 USD minimum prepay when checked); the difference is what Google may do with the chat content.
- An iPhone for the on-device run test.
- Answers to the phase 1 discovery questions.

## 9. Left to the builder

Database access layer; chart library; exact Gemini client (official SDK or direct requests) and model name; GPS filter thresholds; recipe content; notification wording; build order. The visual identity is not left to the builder: it comes out of section 7.

## 10. Sources

- ColinEberhardt/claude-running-coach (MIT): phase structure, build-and-recover pattern, session vocabulary, pace-range approach.
- clawic "running" skill: fuelling tiers, deload size, pain rule. No licence stated, so nothing is copied from it; the figures are common guidance and were checked for sense against the owner's weight.
- The week-by-week plan, the adaptation rules and the two-runs-a-week structure are original to this design.
- A second reader reviewed this document as a builder on 2026-11-22. Its findings (session totals, lighter-week spacing, how the safety limits are measured, benchmark behaviour, pain handling, the calendar assumption, what follows week 34) are resolved in the text above.

# Market research — Trainer (working title)

Phase 2 of the design process ([design document, section 7](../superpowers/specs/2026-11-22-trainer-app-design.md)). Written 2026-11-22. Reads from the [brief](../brief.md). Feeds phase 4 (three design directions).

This is inspiration, not imitation. Every "Steal" line is a principle. No layout, wording, logo or image from any app below may be copied.

## How this was done

| What | Method |
|---|---|
| Finding the apps and their listings | Apple's public App Store search and lookup service (`itunes.apple.com/search`, `/lookup`), United States store, plus the Israel store in Hebrew for the right-to-left reference |
| Screens | Every listing screenshot was downloaded from `mzstatic.com` at 600 px wide and viewed. 52 are kept under [`screens/`](screens/), named by what they show |
| Motion, observed directly | Short screen recordings from the public motion gallery [60fps.design](https://60fps.design/apps) (no login), and Strava's App Store preview video. Eight frames were pulled from each clip with ffmpeg and viewed as a strip. 23 strips are kept under `screens/<app>/motion-*.jpg`. Each strip reads left to right in time |
| Motion, reported only | Apple's "Behind the Design" articles and one third-party design write-up, quoted and named where used |
| Not used | Mobbin (needs a login). Developer websites for Flighty and Gentler Streak were checked for video; the videos there are customer testimonials, not app footage, and were discarded |

Limits to keep in mind:

- Store screenshots are marketing. They show the best screens, often inside a device frame with a headline above. They do not show empty states, errors or settings.
- The gallery clips are undated. Some predate the iOS 26 glass tab bars visible in current store screenshots (Gentler Streak is an example). Treat a clip as proof that the motion existed, not that it ships today.
- A frame strip shows what changes and in what order. It does not show easing or exact duration. Where tempo is described below it is read from the clip length and frame spacing, and is approximate.
- Typefaces are described by what is visible. They are named only where the name is certain.
- Only two of the ten apps have an App Store preview video (Strava, and Athlytic which is not in the ten).

## The ten

| # | App | Slot | Why it is here |
|---|---|---|---|
| 1 | Nike Run Club | Global leader | Named by the owner. The quick-start run screen and the start moment |
| 2 | Strava | Global leader | The record flow, progress charts, route as hero |
| 3 | Runna | Global leader | The closest match to the Plan tab: weeks, sessions, pace targets |
| 4 | Apple Fitness | Global leader | The native iOS baseline: one-tap start, live metrics, rings. Strong motion reference |
| 5 | Gentler Streak | Design-forward challenger | Apple Design Award 2024. Animated data and plain-language status. Strong motion reference |
| 6 | Bevel | Design-forward challenger | Soft depth, morphing transitions, an AI chat and a structured session screen. Strong motion reference |
| 7 | WHOOP | Design-forward challenger | Disciplined dark data design and a coach chat inside a fitness app |
| 8 | Mela | Neighbour: food | Calm, premium recipe screens |
| 9 | Pi | Neighbour: AI chat | A conversation screen that does not look like every other chat |
| 10 | Flighty | Wildcard | "Professional, organised, modern, clean": timetable clarity, live status. Apple Design Award 2023 |
| + | Oura, Hebrew listing | Right-to-left reference | A design-forward health app with a full Hebrew interface in its Israel store screenshots |
| + | ONE ZERO, Hebrew listing | Right-to-left, second sample | An Israeli-made app: Hebrew chat and money numerals |

Looked at and left out of the ten (contact sheets viewed, a few screens kept under [`screens/also-seen/`](screens/also-seen/)): adidas Running, Garmin Connect, Athlytic, Ladder, Crouton, Pestle, (Not Boring) Habits, Things 3, Linear Mobile. Two are worth a glance: adidas Running for a white live-run screen with large black numerals (`screens/also-seen/01-adidas-live-run.jpg`), and Ladder for a home screen that puts a seven-day tick strip directly above today's workout (`screens/also-seen/02-ladder-home-week-strip.jpg`).

---

## Notes per app

### 1. Nike Run Club — https://apps.apple.com/us/app/nike-run-club-running-coach/id387771637

Version 7.79.4, updated 2026-11-09. Evidence: 10 store screenshots viewed, 4 kept; 7 gallery clips viewed as frame strips, 4 kept. Gallery page: https://60fps.design/apps/nike-run-club

```
Feeling in 3 words: loud, athletic, confident
Typography: a very heavy condensed italic display face for numbers and slogans, all capitals for
  slogans; a plain neutral sans for labels and body. Extreme weight contrast: giant figure, tiny label.
Color: white screens for browsing; black for the countdown; a full-screen solid yellow for the live
  run in the clip; volt green for awards. Guided runs use orange and pink duotone photography.
  Activity charts use a single cyan.
Imagery: runner photography and film (the splash crossfades between running scenes behind the logo);
  poster-style plan covers; badge artwork.
Layout & grid: sparse. One idea per screen. The live screen is three small figures in a row at the
  top, one giant figure in the middle, one round control below.
Navigation and path to the main action: five tabs — Home, Plans, Run, Club, Activity — with Run in
  the centre. Run tab, then START: two taps, then a three-second countdown. Source: clip
  "nike-run-club-countdown".
Home screen layout (what leads the screen): not shown in the store screenshots. The Run tab is the
  screen the owner praised: title, a Quickstart / Guided Runs switch, a small "next run" card, a
  faint map with the location dot, and one large round START with a settings button to its left and
  a music button to its right, "Set a Goal" as a text link below.
Motion:
  - Level 1–4: 2 across the app, 3 at the start and at awards
  - Screen transitions: the start is a full-screen takeover. Black screen, the numerals 3, 2, 1 in
    yellow italic fade one after another, then the whole screen becomes yellow and the live figures
    are already in place. Source: "nike-run-club-countdown"
    (screens/nike-run-club/motion-quickstart-countdown-live.jpg)
  - Animated numbers and charts: the distance entry sheet swaps "00" for the typed figure in the
    display face. Source: "nike-run-club-distance-input-sheet". Chart animation not observed.
  - Progress rings: none seen
  - Map and route animation: not observed
  - Start / finish moments: start as above. Finish on the watch: a full-screen line of praise in the
    display face, then the summary with distance on top and splits below. Source:
    "nike-run-club-watch-end-workout" (screens/nike-run-club/motion-watch-finish.jpg). Awards: a
    tile in a carousel grows to a full-screen colour page reading "Award unlocked", then swipes
    through record pages. Source: "nike-run-club-achievements"
    (screens/nike-run-club/motion-achievements.jpg)
  - Haptics: not documented in any source checked
  - Gestures: effort rating is a horizontal drag across the full width; a volt bar fills from the
    left and a giant figure 1–10 with a one-word label changes above it. Source:
    "nike-run-club-difficult-slider" (screens/nike-run-club/motion-effort-slider.jpg)
  - Tempo & easing: fast and hard. The countdown-to-live change reads as a cut or a very short fade.
Dark/light handling: store screenshots show white browsing screens. The run flow ignores the theme:
  black countdown, yellow live screen. Whether browsing screens follow the phone's dark setting was
  not verified.
Typography in numerals: distance is the hero — one figure about a third of the screen wide, heavy
  italic, with the unit as a small word beneath. Pace, heart rate and time sit in a small row above.
  Pace uses prime marks (5'14"). Time uses colons (1:48:04).
Signature moment: the countdown that turns the whole phone into a single colour with one number on it.
Steal: the start of a run deserves the whole screen and a change of state the runner can feel. On the
  live screen pick one hero figure and let the rest be small. Make the start control the largest
  thing on the Run tab with nothing competing.
Avoid: the shouting voice, the italic display face and the volt-on-black look — they are Nike's and
  they are the category cliché. A yellow screen is hard on the eyes at dusk. Community and shop
  content has no place in a one-person app.
```

### 2. Strava — https://apps.apple.com/us/app/strava-run-bike-walk/id426826309

Version 490.0.0, updated 2026-11-18. Evidence: 10 store screenshots viewed, 4 kept; the 30-second App Store preview video downloaded and 16 frames viewed (`screens/strava/motion-app-store-preview-frames.jpg`).

```
Feeling in 3 words: social, sporty, dense
Typography: a wide, slightly rounded sans for headlines in marketing; a compact neutral sans in the
  app. Small labels above medium-weight figures. Little weight contrast.
Color: one orange on near-black in the screenshots and on white in the preview video. Charts are
  orange with a teal comparison line.
Imagery: users' own photos and maps; the route line is the brand shape.
Layout & grid: feed cards — avatar and title, a row of three or four small stats, then a photo or
  map. Busy compared with the others.
Navigation and path to the main action: five tabs — Home, Maps, Record, Groups, You — with Record in
  the centre. Record, then START: two taps. A "Choose a Sport" sheet sits over the map with top
  sports as an icon row.
Home screen layout (what leads the screen): a social feed.
Motion:
  - Level 1–4: 2
  - Screen transitions: the preview video cuts between screens; in-app transitions cannot be read
    from it
  - Animated numbers and charts: the progress chart is shown at two time ranges (3 months, 1 year)
    in consecutive frames; how it animates between them is not visible at this sampling
  - Progress rings: one on the watch ("2 s ahead")
  - Map and route animation: in the preview video a route outline draws itself as a brand title
    card. Source: App Store preview video. In-app route drawing not observed.
  - Start / finish moments: not observed
  - Haptics / gestures: not documented in sources checked
  - Tempo & easing: brisk
Dark/light handling: both exist in official material — dark in the screenshots, light in the preview
  video. Orange is the same in both; only surfaces change.
Typography in numerals: small and tabular. Distance, time and elevation share one size in a row with
  a tiny label above each. Nothing is a hero.
Signature moment: the orange route line on a dark map.
Steal: the route is the most personal picture a run produces — give it room on the summary. A stats
  row of three equal figures with labels above is instantly readable. The same accent can serve dark
  and light if surfaces carry the theme.
Avoid: feed density, leaderboards, kudos, and treating every figure as equally important.
```

### 3. Runna — https://apps.apple.com/us/app/runna-running-plans-coach/id1594204443

Version 8.63.0, updated 2026-11-16. The seller is now Strava Inc. Evidence: 10 store screenshots viewed, 5 kept. No preview video, no gallery clips, no video on runna.com. **Motion not observed.**

```
Feeling in 3 words: structured, coached, earnest
Typography: one geometric sans throughout, medium to bold. Small capital labels with icons.
Color: light grey screens with white cards and a coral accent for plans; a dark screen with mint
  green for the live run. Each session type has its own colour chip (purple long run, green easy,
  navy and so on). Marketing sits on a dark green to rust gradient.
Imagery: almost none in the product. Shield and hexagon badges for distances and records.
Layout & grid: stacked cards. The plan card: plan name, race date, a row of dashes with completed
  weeks filled, then "Total weeks 5/26" and "Total distance 198/526 mi". The week card: date range,
  "Week 1", a five-segment progress bar, workout count and distance, then one row per day — colour
  chip, weekday, session name and distance.
Navigation and path to the main action: the tab bar is not visible in the store screenshots. Taps to
  start a run: not verifiable from the evidence.
Home screen layout (what leads the screen): the plan — overall progress, then the current week as a
  list of days. See screens/runna/01-plan-overview-week.jpg
Motion: not observed. No named source describing it was found.
Dark/light handling: plan screens are shown light, the live run and the run summary dark. Whether
  the app follows the phone setting was not verified.
Typography in numerals: on the live screen the current instruction is the hero and is written as a
  sentence of numbers — "400M @ 4:23/km" in large green — with "Up next: 2KM Cool Down" under it and
  three small figures (next lap, lap time, lap pace) below. Pace is written with a colon and "/km".
  On the watch a horizontal band shows the pace range with a marker and the words "Good pace".
Signature moment: the live instruction line that says what to do now and what comes next.
Steal: on a guided run the hero is the instruction, not the total. Show plan progress as "5/26"
  beside a row of marks — honest and countable. One colour per session type makes a week readable
  before any word is read. A pace band with a marker says "on target" without reading digits.
Avoid: the generic card-on-grey look; badges and shields; six colours where this plan needs three.
```

### 4. Apple Fitness — https://apps.apple.com/us/app/apple-fitness/id1208224953

Version 8.5, updated 2026-09-14. Evidence: 5 store screenshots viewed, 3 kept; 5 gallery clips viewed, 4 kept. Gallery page: https://60fps.design/apps/fitness

```
Feeling in 3 words: native, athletic, exact
Typography: the system face. Bold white titles. Metric figures in a rounded variant with small
  capital units attached to the figure.
Color: pure black with one lime accent for anything tappable. The three rings are red, green and
  cyan, and each ring's figures are set in its colour.
Imagery: none on the tracking screens. Three-dimensional award medals. Trainer photography in the
  subscription area.
Layout & grid: Summary is a grid of dark rounded cards — rings card full width, then half-width
  cards with a figure and a mini bar chart. Workout is a list of tall cards, one per workout type.
Navigation and path to the main action: four tabs in a floating glass capsule — Summary, Fitness+,
  Workout, Sharing. Workout tab, then the round play button on the Outdoor Run card: two taps. Each
  card also holds three option buttons (music, alerts, goal).
  See screens/apple-fitness/02-workout-quick-start.jpg
Home screen layout (what leads the screen): today's rings with three figures beside them.
Motion:
  - Level 1–4: 3
  - Screen transitions: the live workout is a set of full-screen pages swiped sideways (stacked
    metrics, heart-rate zones, splits, elevation chart, speed dial, rings) while the elapsed time and
    the pause row stay pinned at the bottom. Source: "apple-fitness-activity-on-phone"
    (screens/apple-fitness/motion-activity-on-phone.jpg)
  - Animated numbers and charts: live figures tick; the zone bars and elevation bars update in place
    (same clip)
  - Progress rings: three concentric rings; ring drawing on load not captured in the clips
  - Map and route animation: a small static route map in the workout summary; animation not observed
  - Start / finish moments: after a workout, "Rate your effort" — dragging across rising bars changes
    the whole background from teal through indigo to purple while the label changes from Easy to
    Hard. Source: "apple-fitness-effort-slider" (screens/apple-fitness/motion-effort-slider.jpg).
    Awards: a medal turns in from the dark as a 3D object. Source:
    "apple-fitness-metal-badge-showcase" (screens/apple-fitness/motion-badge.jpg)
  - Haptics: not documented in sources checked
  - Gestures: controls can be locked during a workout and unlocked with a slide. Source:
    "apple-fitness-slide-to-unlock-controls" (screens/apple-fitness/motion-slide-unlock.jpg)
  - Tempo & easing: smooth and springy, never slow
Dark/light handling: dark only in every screenshot and clip.
Typography in numerals: four large figures stacked down the screen, each a different colour, with
  the unit in small capitals beside it (5.2 KM/H, 15.06 KM). Elapsed time is yellow and pinned.
  Tabular figures; nothing shifts as digits change.
Signature moment: the effort slider that recolours the whole screen under the finger.
Steal: pin the timer and the pause control and let everything else page. A lock gesture for a phone
  in a pocket or armband. A rating that the whole screen answers. One accent for "this can be tapped"
  and nothing else.
Avoid: black plus lime is the most-used look in fitness (see clichés). Four colours of figure on one
  screen is hard to scan at a glance. The 3D medals are the "heavy 3D" the owner asked to stay away
  from.
Hebrew: the App Store language list for this app includes Hebrew, but the Israel store shows the
  English screenshots, so its right-to-left layout was not observed.
```

### 5. Gentler Streak — https://apps.apple.com/us/app/gentler-streak-workout-tracker/id1576857102

Version 6.0.1, updated 2026-11-15. Evidence: 10 store screenshots viewed, 5 kept; 8 gallery clips viewed, 7 kept. Gallery page: https://60fps.design/apps/gentler-streak. Apple Design Award for Social Impact 2024 and Apple Watch App of the Year 2022 (source: https://developer.apple.com/news/?id=3m0ht22s).

```
Feeling in 3 words: kind, bright, alive
Typography: a friendly geometric sans. Bold status headline, regular paragraph beneath. Figures bold
  with small units attached ("6h 19m", "57 bpm").
Color: white screens with saturated fields that carry meaning — green for "in the healthy range",
  orange for effort, deep purple for sleep, sky blue for wellbeing. Each detail screen takes on its
  subject's colour edge to edge.
Imagery: an abstract heart-shaped mascot with expressions. No photography in the product.
Layout & grid: a greeting, a one-line verdict in bold ("Great Effort Today"), two or three sentences
  of explanation, then the Activity Path chart: a soft green band for the healthy range with a
  dotted line of daily points travelling through it, and a colour-coded strip of days beneath.
Navigation and path to the main action: four tabs in a floating glass capsule — Today, Health,
  Workouts, Insights. Starting a workout is not this app's main action; path not verified.
Home screen layout (what leads the screen): a verdict in words, then the path chart that justifies
  it. See screens/gentler-streak/01-today-activity-path.jpg
Motion:
  - Level 1–4: 3, reaching 4 in the yearly recap
  - Screen transitions: a small card grows into its full screen with its figure and colour carried
    across — the steps tile becomes a full-screen sun-coloured field. Source:
    "gentler-streak-steps-fill-pulse-animation" (screens/gentler-streak/motion-steps-fill.jpg).
    Recap pages change by a coloured wave rising from the bottom. Source:
    "gentler-streak-activity-recap-distance" (screens/gentler-streak/motion-recap-distance.jpg)
  - Animated numbers and charts: in the recap a day count runs up from 0 to 117 while the path line
    draws through its band, ending in a burst of confetti. Source:
    "gentler-streak-activity-recap-active-days"
    (screens/gentler-streak/motion-recap-active-days.jpg). On the activities screen, tapping a summary
    tile (duration, energy, distance, elevation) recolours that tile and redraws the chart above in
    the same colour. Source: "gentler-streak-activities-graph"
    (screens/gentler-streak/motion-activities-graph.jpg). A metric chart can be scrubbed with a
    vertical cursor. Source: "gentler-streak-health-metrics-graph"
  - Progress rings: a running-track shape that fills, in the recap only
  - Map and route animation: route maps exist on activity detail; animation not observed
  - Start / finish moments: the wellbeing screen draws a face stroke by stroke, then a green glow
    blooms behind it. Source: "gentler-streak-wellbeing-header"
    (screens/gentler-streak/motion-wellbeing-header.jpg). Rating perceived exertion changes the
    mascot's expression at every step along a coloured scale. Source:
    "gentler-streak-perceived-exertion-slider" (screens/gentler-streak/motion-exertion-slider.jpg)
  - Haptics: not documented in sources checked
  - Tempo & easing: soft and unhurried. A review of the 2025 redesign says "animations are a touch
    smoother, and the overall pace of navigation is less hurried"
    (https://www.ithinkdiff.com/entler-streak-ios-26-update-liquid-glass/, 2025-09-16)
Dark/light handling: mostly light in the screenshots, with the sleep screen fully dark purple. The
  subject sets the colour more than the phone setting does. System dark mode not verified.
Typography in numerals: bold figures with units set small and tight against them. Pace as 9'44"/km.
  In the recap the figure is the largest thing on the page with its unit at half size beside it.
Signature moment: the count that climbs while its line draws itself.
Steal: lead with a verdict in plain words, then show the evidence. Draw the healthy range as a band
  and the runner as a line inside it — this is exactly the plan's "on-track line". Let numbers arrive
  by counting, tied to the chart that produced them. Let a card become its screen.
Avoid: the mascot and the sweetness — the owner asked for professional. Confetti. Six saturated
  colours.
```

### 6. Bevel — https://apps.apple.com/us/app/bevel-ai-health-coach/id6456176249

Version 3.2.8, updated 2026-11-11. Evidence: 10 store screenshots viewed, 5 kept; 7 gallery clips viewed, 3 kept; one phone recording from the developer's site (https://www.bevel.health/) viewed and kept. Gallery page: https://60fps.design/apps/bevel

```
Feeling in 3 words: soft, polished, airy
Typography: a clean neutral sans, medium weight for figures, regular for text. Marketing headlines
  set a coloured icon and a coloured keyword inside a dark sentence.
Color: near-white screens with pale tinted gradients; white cards with soft shadows. Each score has
  a colour (orange strain, lime recovery, indigo sleep). A dark theme appears in one clip.
Imagery: skies and clouds behind cards; a painted landscape behind the recovery ring; a blob with
  two eyes as the assistant.
Layout & grid: a date title with a dropdown, two status pills, then one card with three ring gauges
  side by side, then a paragraph from the assistant, then sections of small data cards.
Navigation and path to the main action: a floating bar — Home, Journal, Fitness, Biology — with a
  round plus button beside it. The plus opens a blurred grid of nine actions. To ask the assistant:
  plus, then "Ask Bevel" — two taps. Source: "bevel-fab-icon-rotate-menu-pop-interaction"
  (screens/bevel/motion-fab-menu.jpg)
Home screen layout (what leads the screen): three scores as rings, then the assistant's summary.
  See screens/bevel/01-home-scores.jpg
Motion:
  - Level 1–4: 3
  - Screen transitions: four round icons in a two-by-two cluster fly apart and become the leading
    icons of four list rows, then gather back. Source:
    "bevel-activity-icons-morph-to-list-interaction" (screens/bevel/motion-icons-morph-list.jpg).
    Onboarding pages slide sideways with the device mock-ups moving at a different rate. Source:
    "bevel-onboarding-continue-page-transition"
  - Animated numbers and charts: a grey battery placeholder fills to 69% and a green glow spreads
    across the top of the screen when data arrives. Source: "bevel-energy-bank-indicator"
    (screens/bevel/motion-energy-bank.jpg)
  - Progress rings: three ring gauges on home; their drawing was not captured
  - Start / finish moments: in the strength workout a completed set turns green with a tick, a rest
    countdown chip appears between sets, and a floating bar at the bottom carries the current
    exercise, timer and heart rate. Source: video on bevel.health
    (screens/bevel/motion-strength-builder-site.jpg)
  - Haptics: not documented in sources checked
  - Gestures: the plus button turns 45 degrees into a close button as its menu rises
  - Tempo & easing: gentle springs, slight overshoot
Dark/light handling: both. Light in the screenshots, dark in the menu clip; colours of the scores
  hold in both.
Typography in numerals: percentages inside rings, medium weight, with a small percent sign. Detail
  tiles pair one large figure with a small unit ("31.3 ms") and a coloured trend arrow.
Signature moment: the placeholder that fills and lights its surroundings when the data lands.
Steal: show loading as the shape of the thing that is coming, then let it fill. Move objects between
  layouts instead of cutting. A structured session screen — warm-up, repeat ×3, tempo with a pace
  range, cool-down — is easier to read than prose (screens/bevel/04-training-plan-session.jpg).
Avoid: cloud wallpapers, frosted cards, blob assistant with eyes, pastel gradients — this is the
  look most likely to read as machine-made. Three rings in a row (see clichés).
```

### 7. WHOOP — https://apps.apple.com/us/app/whoop/id933944389

Version 5.80.2, updated 2026-11-18. Evidence: 10 store screenshots viewed, 4 kept; one gallery clip (launch only). Gallery page: https://60fps.design/apps/whoop. **In-app motion not observed.**

```
Feeling in 3 words: clinical, serious, dark
Typography: small wide-spaced capital labels; heavy, slightly condensed figures; regular sans for
  explanations. Strong hierarchy from only two styles.
Color: blue-black background, grey-blue cards. Colour is reserved for state: green recovery, blue
  strain, amber and teal on range bars.
Imagery: none in the product.
Layout & grid: a detail screen is one large dial with the figure and its name inside it, then a list
  of rows — icon, capital label, a short range bar, the value, a trend arrow — then an outlined card
  with two sentences of interpretation and a text link.
Navigation and path to the main action: the home screen shows a date switcher, three dials, cards,
  and a bottom bar with a separate round button carrying the brand mark at the right
  (screens/whoop/01-home-dials.jpg). That button most likely opens the coach, which would make asking
  a question two taps; this was not verified.
Home screen layout (what leads the screen): three dials — sleep, recovery, strain.
Motion:
  - Level 1–4: not assessable in the product. The launch is level 2: a circle stroke draws, becomes
    the mark, then the wordmark. Source: "whoop-splash" (screens/whoop/motion-splash.jpg)
  - Everything else: not observed, and no named source describing it was found
Dark/light handling: dark only in all material seen.
Typography in numerals: one figure in the centre of a ring, very large and heavy, with its name in
  small spaced capitals beneath. List values are right-aligned in a column so they can be compared.
Signature moment: one number in one ring on a dark screen.
Steal: reserve colour for state so that green means something. Right-align values so the eye runs
  down one column. End a block of data with two sentences that say what it means. In the coach chat,
  the assistant's replies are plain text beside a small mark and only the user's messages are in
  bubbles — the answer reads like a page, not a text message (screens/whoop/07-coach-chat.jpg).
Avoid: wall-to-wall capitals; the lab-instrument coldness; three dials (see clichés); a gradient
  outline on the chat field, which is the current "AI" tell.
```

### 8. Mela — https://apps.apple.com/us/app/mela-recipe-manager/id1548466041

Version 2.6.2, last updated 2025-06-08 (the oldest of the ten, still on sale and current-looking). Evidence: 7 store screenshots viewed, 5 kept. No video or clips. **Motion not observed.**

```
Feeling in 3 words: calm, editorial, edible
Typography: a bold serif for recipe titles and screen titles; the system sans for everything else.
  Tiny capital labels under figures (PREP, TOTAL). Italic for qualifiers in ingredient lines
  ("black beans dried").
Color: white or charcoal screens with one accent that the user can change (red in most screenshots,
  yellow in the dark one). No gradients.
Imagery: one photograph per recipe, generous, on a clean ground.
Layout & grid: recipe detail — photo, serif title, a single row of facts separated by hairlines
  (servings, prep time, total time), a row of three actions (Cook, Groceries, Adjust), then the
  description. Lists are a thumbnail, a serif title, one line of facts and two lines of summary.
  The meal plan is a column of large date numerals with weekday in small capitals.
Navigation and path to the main action: five tabs. Open a recipe, tap Cook: two taps from the list.
Home screen layout (what leads the screen): the recipe list.
Motion: not observed.
Dark/light handling: both shown. The structure is identical; only the ground and the accent change.
Typography in numerals: quantities are bold and lead each ingredient line, so the eye can run down
  the amounts. Dates are large light numerals. A scale control shows "× 2".
Signature moment: cooking mode — the current step in full ink, every other step faded to pale grey.
  See screens/mela/03-cooking-mode.jpg
Steal: one serif for names gives a utilitarian screen warmth without decoration. A single row of
  facts with hairline dividers. In a step list, dim everything but the current step. Lead with the
  quantity. These suit the Fuel tab's recipes and its "why this suits tonight" line.
Avoid: nothing to avoid in the look; simply do not import list management features the app does not
  have (groceries, feeds).
```

### 9. Pi — https://apps.apple.com/us/app/pi-your-personal-ai/id6445815935

Version 26.1116.0, updated 2026-11-20. Evidence: 7 store screenshots viewed, 3 kept; one gallery clip (launch and first-run only). Gallery page: https://60fps.design/apps/pi. **Conversation motion not observed.**

```
Feeling in 3 words: warm, literary, unhurried
Typography: a serif for everything, including the conversation; italics for emphasis in headlines.
Color: cream ground, near-black text, deep green for actions. Pastel tints behind marketing panels.
Imagery: painted illustrations on topic cards.
Layout & grid: the conversation has no avatars, no names and almost no chrome — one round menu
  button. The assistant's words are set directly on the page at a generous size. The user's message
  sits in a rounded block a shade darker than the page, indented from the leading edge.
Navigation and path to the main action: the app opens on the conversation. To ask: type. One tap to
  focus the field.
Home screen layout (what leads the screen): the conversation itself.
Motion:
  - Level 1–4: 2 to 3 at first run
  - Transitions: at first run a giant wordmark gives way to a line of text that appears word by
    word, while illustrated cards drift in around it, then pages slide to the sign-up. Source:
    "pi-splash" (screens/pi/motion-splash-onboarding.jpg)
  - Streaming replies, typing indicator, voice wave: not observed. The voice screenshot shows a
    nearly empty page with a soft green wave at the bottom edge.
Dark/light handling: light in all material seen. Dark not verified.
Typography in numerals: not relevant — no data.
Signature moment: an answer set like a paragraph in a book.
Steal: treat the coach's reply as writing, not as a chat bubble — more words fit, and it reads as
  advice. Distinguish the two speakers by container (none against tinted) instead of by left and
  right, which also removes a mirroring question in Hebrew. Keep chrome off the conversation.
Avoid: a serif at chat size needs a Hebrew partner of the same quality — check before committing.
  The cream-and-illustration warmth belongs to a companion app, not a training tool.
```

### 10. Flighty — https://apps.apple.com/us/app/flighty-live-flight-tracker/id1358823008

Version 4.12.1, updated 2026-11-12. Evidence: 10 store screenshots viewed, 4 kept. No preview video; the videos on flighty.com are testimonials; no gallery page. **Motion not observed directly** — reported from named sources only. Apple Design Award for Interaction 2023.

```
Feeling in 3 words: precise, reassuring, expert
Typography: a neutral sans. Times are the largest text on the screen, medium weight, coloured by
  status. Everything else is small and grey. Codes and gates sit in compact badges.
Color: white sheets over a satellite map or globe. Status is the only colour: green on time, amber
  and red for delay, with a yellow gate badge borrowed from airport signs. Marketing is dark purple.
Imagery: the map — live aircraft, a blue trail, a 3D globe with route arcs behind the list.
Layout & grid: one line per flight in the list — airline mark, flight number, "Tokyo to San
  Francisco", then departure and arrival each with a status dot and a time, and a countdown at the
  right ("Landing in 3h 30m"). The detail sheet stacks: a tinted banner with the next event and a
  countdown ("Gate departure in 1h 42m") and one sentence of explanation; then one block per airport
  with the time very large, "On time · Departs in 1h 42m" beneath, and the gate badge at the right.
  A changed time shows the old one struck through beside the new one.
  See screens/flighty/08-flight-detail-times.jpg
Navigation and path to the main action: the list is the home screen; one tap opens a flight. A
  floating capsule holds three tabs — Flights, Friends, Passport — with a separate round search
  button beside it. See screens/flighty/02-my-flights-list.jpg
Home screen layout (what leads the screen): a timetable of upcoming flights over a globe.
Motion (reported, not observed):
  - Apple, "Behind the Design: Flighty" (https://developer.apple.com/news/?id=970ncww4, 2023-06-05):
    the app "puts key information front and center at all times — especially through its
    best-in-class Live Activities"; on the Dynamic Island, "at a certain point before a flight takes
    off, the Dynamic Island switches over to flight progress bars and counters"; the look is
    "designed to recall airport signage conventions"; the designer: "Those airport boards have one
    line per flight, and that's a good guiding light — they've had 50 years of figuring out what's
    important", and "We want Flighty to work so well that it feels almost boringly obvious."
  - Blake Crosley's design guide (https://blakecrosley.com/guides/design/flighty) describes a status
    value that changes with a short spring and rolling digits, and a progress bar that moves slowly
    and continuously. The code and values in that guide are the author's own reconstruction, not
    Flighty's, so treat this as an informed description, not a measurement.
  - Level 1–4: likely 2 to 3 on this evidence; not verified
Dark/light handling: light sheets over a dark map in the screenshots; dark Lock Screen widgets. System
  dark mode not verified.
Typography in numerals: the time is the hero, set large in the status colour with AM/PM at the same
  size. A countdown in the same colour sits in the sentence above. Old values are struck through,
  never silently replaced.
Signature moment: the tinted banner that says what happens next and in how long.
Steal: one line per session, like a departure board. Colour means status and nothing else. Put a
  countdown to the next event at the top of the screen ("Tonight 19:00 · in 3 h"). When the plan
  changes, show the old value struck through beside the new — it fits the coach's before-and-after
  proposals and a moved session. A Live Activity on the Lock Screen is the natural home for a run in
  progress.
Avoid: the globe and satellite imagery; the amount of secondary detail a flight needs and a run does
  not.
```

### Right-to-left reference: Oura in Hebrew — https://apps.apple.com/il/app/oura/id1043837948?l=iw

Version 7.32.0, updated 2026-11-17. Evidence: 9 Hebrew store screenshots from the Israel store viewed, 5 kept under [`screens/oura-hebrew/`](screens/oura-hebrew/). The launch clip (English) is from https://60fps.design/apps/oura.

What the Hebrew screens show:

- **Typeface.** One light-to-regular geometric sans covers Hebrew and Latin. Hebrew headlines are set light and large ("קדימה בכל הכוח!"), body regular. Hebrew has no capitals, so the wide-spaced capital labels used in English fitness apps have no equivalent; Oura uses a smaller, bolder weight for labels instead. Hebrew letters have very few ascenders and descenders, so lines look denser and squarer than Latin at the same size; Oura gives Hebrew paragraphs generous line spacing.
- **Mirrored layout.** The tab bar is reversed: "Today" (היום) is the right-most tab and the round plus button moves to the left. The header swaps: menu at the right, share at the left. The row of score chips reads from the right. The back chevron sits at the right and points right. Text is right-aligned or centred. `screens/oura-hebrew/01-home-he.jpg`
- **Numerals.** Western digits everywhere (88, 5,203, 7h 16m). Durations keep Latin unit letters and left-to-right order inside a right-to-left line ("7h 16m", "1h 50m"). Clock times are written 22:30 and 06:46. A range inside a Hebrew phrase reads "22:30 עד 06:46", which places the start time on the right. Percentages sit to the left of their Hebrew label.
- **What is not mirrored.** Time-series charts keep time running left to right (the sleep chart runs 22:30 on the left to 06:46 on the right) even though the surrounding screen is mirrored. `screens/oura-hebrew/04-sleep-he.jpg`
- **What is mirrored that might not be expected.** The arc gauge on the home screen is labelled 100 on the left and 0 on the right — a progress gauge follows reading direction, a time axis does not.
- **A warning.** On the Hebrew sleep screenshot the screen title and a tab label appear in Arabic, not Hebrew. Even a careful team shipped a wrong-language string in its store art. The spec's plan to capture every screen in both languages is the right safeguard.

Second sample, ONE ZERO (an Israeli digital bank) — https://apps.apple.com/il/app/one-zero/id1554109300?l=iw — 7 Hebrew screenshots viewed, 2 kept under [`screens/one-zero-hebrew/`](screens/one-zero-hebrew/):

- A Hebrew chat: the header avatar and name sit at the right; the input placeholder is right-aligned with the menu button at the left; timestamps use Western digits (22:15). In the screenshots the customer's messages are on the right and the banker's on the left. Whether a Hebrew chat should swap sides is a real decision for the Coach tab; Pi's approach (no sides at all) avoids it.
- Digits inside Hebrew headlines stay left to right ("24/6", "0%", "10 דקות"). Currency amounts keep the symbol beside the number (₪16,000, $+27.24).
- The Hebrew typeface is a clean, slightly squared sans at regular and bold; it pairs with a Latin grotesque for "AI" and codes without a visible seam.

Among the running leaders, the App Store language lists for Nike Run Club, Strava, Runna and adidas Running do not include Hebrew. Apple Fitness, Garmin Connect and Oura do. (Source: App Store lookup service, `languageCodesISO2A`, 2026-11-22.)

---

## Synthesis

### 1. Category conventions

Counted across the ten. "Running four" means Nike Run Club, Strava, Runna and Apple Fitness.

**What seven or more of the ten do — users expect these:**

| Convention | Count | Who |
|---|---|---|
| A bottom tab bar with three to five destinations | 8 of 10 seen | Nike Run Club, Strava, Apple Fitness, Gentler Streak, Bevel, WHOOP, Mela, Flighty. Runna's is not visible in its screenshots. Pi has none |
| Neutral surfaces, with colour limited to one accent plus colours that carry meaning | 9 of 10 | All but Gentler Streak, which floods whole screens with colour |
| Numbers as the hero: one large heavy figure with a small label or unit attached | 8 of 10 | All but Pi and Mela |
| Rounded cards as the unit of grouping | 8 of 10 | All but Mela (plain lists) and Pi's conversation |
| The main action reachable in one or two taps from launch | 7 of 10 on the evidence | Nike Run Club, Strava, Apple Fitness, Bevel, Mela, Pi, Flighty. Not verifiable for Runna, Gentler Streak and WHOOP |

**What the running four share — a runner coming from these apps will expect:**

- A round start control, low on the screen, the largest tappable thing in view (Nike Run Club, Strava, Apple Fitness; Runna not verifiable).
- A dedicated run or record tab, in the centre where there are five tabs (Nike Run Club, Strava).
- A map behind or above the start control before the run, and a route line on a map after it.
- A week as the unit: a Monday-to-Sunday bar chart of distance (Nike Run Club, Runna) or a list of the week's days (Runna).
- Three small stats in a row — distance, time, pace — with labels above or below.
- Pace written per kilometre or mile with either prime marks (5'14") or a colon (4:23/km). Both are in use; pick one.
- A live screen that leaves the phone's theme behind: black, or one flat colour.
- Awards for records and milestones (all four).

**What the three challengers share:**

- A sentence or two in plain language above the data, saying what it means today.
- A healthy or usual range drawn as a band, with the user's value shown against it.
- A floating glass capsule for the tab bar (Gentler Streak, Bevel, Oura; also Apple Fitness and Flighty), in four cases with a separate round button beside it for the one action that matters most (Bevel's plus, Oura's plus, Flighty's search, WHOOP's brand-mark button). The capsule is the iOS 26 look and comes with native tabs.

### 2. Category clichés

These make running and fitness apps blur together. Using any of them works against "so it won't look like AI slop".

- **Black with one neon** — volt, lime or mint on pure black. Nike Run Club's awards, Apple Fitness, Ladder, Runna's live screen, Athlytic.
- **Three rings or dials in a row.** Bevel, WHOOP, Athlytic, and Apple's rings behind them all.
- **Shouted italic capitals.** Heavy condensed italics and slogans in capitals: Nike Run Club, adidas Running, Ladder, Athlytic's slanted banners.
- **Athlete photography with a colour wash.** Duotone runners, gym models, gradient overlays.
- **Shields, hexagons and laurel wreaths** for badges and awards.
- **The "AI" costume.** A glowing blob or orb, sparkle icons, a gradient outline on the text field, purple-to-blue gradients. Bevel's blob with eyes and WHOOP's outlined field are current examples.
- **Frosted cards over sky or gradient wallpaper.** Bevel most clearly.
- **Confetti** at every milestone.
- **A greeting with the user's first name** as the top line of home ("Good morning, John").
- **Grey screen, white cards, coloured chip per row** — the default look of a plan list (Runna, Crouton).
- **Social proof furniture** — feeds, kudos, leaderboards, streak flames. Irrelevant to a one-person app, and their absence is an advantage.

### 3. Gap and opportunity

1. **A running coach that is at home in Hebrew.** None of Nike Run Club, Strava, Runna or adidas Running lists Hebrew. Oura shows that a mirrored, well-set Hebrew health interface is possible and looks premium. A plan, live run and coach that are typographically native in both scripts is open ground.
2. **A training plan with timetable clarity.** Runna's week is a list of chips and names. Nobody in running applies Flighty's discipline: one line per session, colour only for status, a countdown to the next event, old values struck through when the plan changes. The brief's "organised" points straight at this.
3. **Professional and motivating without shouting or cuteness.** The leaders motivate with slogans and athletes; the challengers with mascots and softness. Between them there is room for a tone that motivates through visible progress against a line — the plan's own "on-track line" and projected date are the material.
4. **One calm system across plan, run, food and coach.** The references split these. Runna has the plan, Nike the run, Bevel the chat and food logging, Mela the recipes. None ties tonight's fuelling to tonight's session on one card, as this app's Plan tab does.
5. **A coach whose proposals are objects, not prose.** In every chat screen examined (WHOOP, Bevel, Pi, ONE ZERO) the assistant returns text and suggestion chips. A before-and-after card with Apply and Dismiss, in the app's own visual language, is not something these apps show.
6. **Motion that carries data, not brand film.** The leaders spend motion on splash films and award pages. The better moments in the research — a count tied to a drawing line, a card becoming its screen — belong to the challengers and sit away from running. Bringing them to the plan and the run summary is unclaimed.
7. **Designed for dusk.** The owner runs in the evening. None of the references shows a palette built for low light outdoors; they are either studio-black or daylight-white. A direction can own this. (Observation from the screenshots, not a claim about the apps' settings.)
8. **Sparseness.** With no feed, no shop, no paywall and no upsell, screens can carry a third of what the leaders carry. That alone will read as premium.

### 4. Motion inventory

Ranked by fit with the brief: between expressive and immersive, rich transitions and animated data, one strong moment at the start and finish of a run, no heavy 3D, never at the cost of legibility on the live screen. All are to be adapted, not copied. Each needs a Reduce Motion fallback, noted in the last column.

| # | Moment | App | What happens | Evidence | Fit, and the calm fallback |
|---|---|---|---|---|---|
| 1 | Start takeover | Nike Run Club | From the Run tab, the screen goes dark, counts 3, 2, 1 in huge numerals, then becomes one flat colour with the live figures already in place | Observed: gallery clip "nike-run-club-countdown", `screens/nike-run-club/motion-quickstart-countdown-live.jpg` | The brief's "one strong moment around starting". Highest fit. Fallback: countdown numerals change without fading; cut to the live screen |
| 2 | Count tied to a drawing line | Gentler Streak | A figure runs up from zero while the line it summarises draws through its band | Observed: "gentler-streak-activity-recap-active-days", `screens/gentler-streak/motion-recap-active-days.jpg` | Goal progress, benchmark results, the run summary. Fallback: final figure and full line shown at once |
| 3 | Card becomes its screen | Gentler Streak, Bevel | A tile expands to full screen carrying its figure and colour; a cluster of icons flies out to become list rows | Observed: "gentler-streak-steps-fill-pulse-animation", `screens/gentler-streak/motion-steps-fill.jpg`; "bevel-activity-icons-morph-to-list-interaction", `screens/bevel/motion-icons-morph-list.jpg` | Today's session card opening into the session detail or the Run screen. Fallback: cross-fade |
| 4 | Effort rating the whole screen answers | Nike Run Club, Apple Fitness, Gentler Streak | Dragging 1–10 fills the screen width, shifts the background hue, or changes a face | Observed: "nike-run-club-difficult-slider", `screens/nike-run-club/motion-effort-slider.jpg`; "apple-fitness-effort-slider", `screens/apple-fitness/motion-effort-slider.jpg`; "gentler-streak-perceived-exertion-slider", `screens/gentler-streak/motion-exertion-slider.jpg` | The spec's post-run effort rating 1–10. A natural place for haptic steps. Fallback: the control alone moves |
| 5 | Metric switch redraws the chart | Gentler Streak | Tapping a summary tile recolours it and redraws the chart above in that colour | Observed: "gentler-streak-activities-graph", `screens/gentler-streak/motion-activities-graph.jpg` | History and progress in the Run tab: distance, pace trend, consistency. Fallback: chart swaps without drawing |
| 6 | Paged live metrics with a pinned timer and a lock | Apple Fitness | Live views swipe sideways while time and pause stay fixed; controls lock and unlock with a slide | Observed: "apple-fitness-activity-on-phone", `screens/apple-fitness/motion-activity-on-phone.jpg`; "apple-fitness-slide-to-unlock-controls", `screens/apple-fitness/motion-slide-unlock.jpg` | The live screen: motion that serves glanceability. Fallback: pages change without the slide |
| 7 | Placeholder fills and lights its surroundings | Bevel | A grey shape of the gauge fills to its value and a soft glow spreads behind it | Observed: "bevel-energy-bank-indicator", `screens/bevel/motion-energy-bank.jpg` | Goal bar and week strip on first load each day. Fallback: value appears filled |
| 8 | Status that rolls, progress that creeps, a live Lock Screen | Flighty | A changed value rolls to its new digits; a progress bar moves slowly and continuously; the Lock Screen and Dynamic Island carry the countdown | Reported, not observed: Apple, https://developer.apple.com/news/?id=970ncww4; Blake Crosley, https://blakecrosley.com/guides/design/flighty (his reconstruction) | A moved session, an updated projected date, a run in progress on the Lock Screen. Lower confidence. Fallback: values replace instantly |

Also seen, lower fit: a route outline that draws itself (Strava, App Store preview video — as a brand card, not in the product); a launch mark that draws stroke by stroke (WHOOP, Oura); awards as rotating 3D objects (Apple Fitness — outside the brief's "no heavy 3D"); a wave that rises to change page (Gentler Streak recap).

Haptics: no source checked documents the haptics of any of the ten. The spec already calls for haptic cues at each kilometre and segment change; the design directions will have to define them without a reference.

### 5. Three candidate style directions — draft for the designer to revise

These are starting points drawn from the research. Names are labels only. Each resolves the brief's tension — "professional, organised, clean" against "modern, motivating" — in a different place. Palette and typeface choices are left open on purpose; where a hint is given it is marked as an assumption.

**A. "Signal" — today's session first**

- Draws on: Nike Run Club (the start moment; one hero figure), Apple Fitness (pinned timer, paged metrics, the lock, one colour for "tap me"), Runna (the live instruction line), Flighty (a countdown to the next event).
- Feeling: focused and ready. All energy is held in one accent and one moment; everything else is quiet.
- Home screen layout: today's session fills the upper two-thirds as a single block — session name, distance, pace range, the fuel line, a countdown to the usual start time, and the Start control inside it. Beneath it a slim week strip, and the goal as a single thin line with the projected date. On a rest day the block becomes the next session with "in 3 days".
- Look (assumption): dark-first with a light twin; flat surfaces, no gradients; a heavy upright grotesque for figures with a Hebrew face of matching weight; one accent that is not volt, lime or mint, and not Strava's orange.
- Motion moments: inventory 1 (start takeover, with an original treatment), 3 (the session block opens into the Run screen), 6 (live paging with pinned time), 4 (effort rating), and 2 on the summary. Tempo: quick springs, short durations.
- Signature moment: the start.
- Avoids: black with neon, italic shouting, athlete photography.
- Risk: closest of the three to the category's default look. It has to win on typography and restraint.

**B. "Timetable" — the week first**

- Draws on: Flighty (one line per item, colour only for status, struck-through changes, "boringly obvious"), Runna (week card, progress as "5/26"), Mela (large date numerals, hairline dividers, a serif for names), Oura in Hebrew (light, spacious Hebrew setting).
- Feeling: organised and expert. Motivation comes from watching the timetable fill in.
- Home screen layout: the week as a timetable. A header line — "Week 5 of 34 · Foundation". Seven rows with the weekday and date numeral at the leading edge; run days are full rows with session, distance and pace range; rest days are thin rules. Today's row is expanded, with the countdown, the fuel line and Start. Completed rows show planned against done. The goal sits as a footer line. Swiping sideways pages to other weeks.
- Look (assumption): light-first with a deep ink dark twin; paper and ink with hairlines; tabular or monospaced figures; a serif or a characterful sans for session names, checked in Hebrew; status colours only — done, today, moved, skipped.
- Motion moments: inventory 8 (values roll when a session moves; the old day strikes through and the row travels to its new day), 3 (a row opens into its session), 5 (charts redraw on metric change), 7 (the week's progress fills on first open), and 1 in a quieter form. Tempo: precise and short; nothing bounces.
- Signature moment: moving a session — the row lifts, the week reflows, the calendar updates.
- Avoids: grey screen with white cards and chips; rings; any wallpaper.
- Risk: can become dry. The live Run screen needs more heat than the Plan screen, and the two must still feel like one app.

**C. "Horizon" — goal progress first**

- Draws on: Gentler Streak (range band with a line of points; counts tied to lines; a verdict in words), Oura (one arc over an atmospheric ground; light type), WHOOP (one figure, one shape; colour reserved for state), Bevel (data that fills and lights its surroundings; objects that move between layouts).
- Feeling: motivating through the long arc. Calm on the surface, with one living picture.
- Home screen layout: one large picture of the whole journey — the path from 2 km today to 10 km under 60:00, drawn as a line through an on-track band, with "you are here", the benchmarks as markers and the projected date at the far end. One sentence beneath says where things stand. Then today's session as a compact row with Start, and the week as seven dots.
- Look (assumption): a restrained dusk palette, defined as flat tokens in dark and light, not as gradients; a light-to-medium geometric sans with a strong Hebrew partner; large light figures.
- Motion moments: inventory 2 (on open, the path draws to today and the date settles), 7 (bands and bars fill as data loads), 3 (the journey picture opens into phase and week detail), 4 (effort rating tints the summary), and 1 at the start of a run. After saving a run, the point advances along the path. Tempo: slower and eased; the most cinematic of the three, without 3D.
- Signature moment: finishing a run moves the point along the path and, when it applies, pulls the projected date nearer.
- Avoids: three rings, mascots, confetti, frosted cards over wallpaper.
- Risk: glow and atmosphere slide easily into the machine-made look named in the clichés. Keep to one picture, flat colour, and no sparkle. Today's Start control is lower on the screen, so the Run tab must carry quick start on its own.

Shared across all three, from the research:

- The Run tab opens on one large round start control, with today's session preselected. This is the convention the owner asked for and three of the running four follow it.
- The live screen has one hero figure, a pinned timer and pause, and — for guided sessions — an instruction line that says now and next.
- The coach's replies are set as text, not bubbles; proposals are before-and-after cards.
- Recipes lead with a name in the direction's display face, one row of facts, and quantities at the leading edge of each line.
- In Hebrew: tab order, headers and progress bars mirror; time-series charts, the map and all figures do not.

### 6. Name check — "Trainer"

Findings only.

- **The App Store is crowded with it.** Four searches of the United States store on 2026-11-22 ("trainer", "trainer running", "run trainer", "trainer coach", 50 results each) returned about 40 distinct apps with "Trainer" in the name, nearly all in Health & Fitness.
- **Near-exact matches exist.** "Trainer: Automatic Rep Counter" (Liquidcoder Ltd, https://apps.apple.com/us/app/trainer-automatic-rep-counter/id6751797713) in the United States store, and "Trainer – AI Gym Workout Coach" (https://apps.apple.com/il/app/trainer-ai-gym-workout-coach/id6757649736) in the Israel store.
- **Running apps built on the word:** "Running Trainer: Tracker&Coach" (FITNESS22 LTD, about 114,000 ratings), "Run Trainer - Running Tracker" (Run Trainer B.V.), "10K Trainer by C25K" (Zen Labs), "Half Marathon Trainer: 21K Run", "Trainr: Running Trainer Coach", "Momentum Run Trainer", "Launchpad: Running Trainer". Established fitness brands also carry it: TrainerRoad, ABC Trainerize.
- **It is a description, not a name.** In almost every listing above "Trainer" is the generic word after a colon. On its own it is hard to search for and unlikely to be protectable. No trademark register was searched; this is an observation, not legal advice.
- **Meanings.** In British English a "trainer" is also a running shoe — apt, not harmful. In German it means coach. In Hebrew the transliteration טריינר is understood as a gym trainer; the Hebrew word is מאמן. The Israel store has running apps that use "מאמן ריצה אישי" ("personal running coach") as a subtitle. No unfortunate meaning was found in English or Hebrew.
- **Inside the product** the name also labels the "Trainer" calendar that holds workout events, where a generic word may be confused with other entries.
- **Practical weight.** The app is distributed to one person through TestFlight, so store collisions carry little risk today. The cost of the name is identity: an icon and wordmark built on "Trainer" will not be distinctive, and the design directions are due to propose name, icon and palette together.
- **Conclusion.** A more distinctive name is worth considering as part of each design direction. It should be short enough for a Home Screen label (about 11 characters), and work in both English and Hebrew, or have a deliberate Hebrew form.

---

## Where the research pushes against the brief

Nothing in the research overturns the brief. Four points need a decision from the designer.

1. **"A dark and a light version of every direction" and the live Run screen.** In the references the live screen ignores the phone's theme: Nike Run Club is solid yellow, Apple Fitness and Runna are black, adidas is white. The owner runs outdoors in the evening and reads at a glance. A single fixed high-contrast appearance for the live screen, with the rest of the app following the phone, is what the category does. This is an exception to the brief's rule, not a rejection of it.
2. **"Every layout has to mirror cleanly."** Oura's Hebrew interface mirrors navigation, headers and progress gauges but keeps time-series charts and all figures left to right. A blanket mirror would be wrong for charts, the map, pace and time strings, and playback-style controls. The chat's left and right also need a deliberate choice.
3. **Motion level 3 to 4 everywhere.** Among the running leaders only the start, the awards and the effort rating rise above level 2; the live screen is nearly still in every app observed. The richest motion in the research sits in summaries, recaps and data screens. The evidence supports spending the motion budget on the start, the finish, the summary and the Plan tab, and keeping the live screen to ticking figures and state changes — which matches the brief's own caution about legibility.
4. **Four tabs and the centre start.** Nike Run Club and Strava put Run in the centre of five tabs, which gives it a privileged position. With four tabs there is no centre, and in Hebrew the order reverses. Bevel, Oura, Flighty and WHOOP show an alternative: a separate round button beside the tab bar. Worth weighing against keeping Run as an ordinary second tab.

One point of agreement worth recording: the owner's request for a Nike-style quick start is also the category convention. A large round start control on a dedicated tab, two taps from launch, appears in three of the four running leaders.

## Sources

App Store listings (United States unless marked):

- Nike Run Club — https://apps.apple.com/us/app/nike-run-club-running-coach/id387771637
- Strava — https://apps.apple.com/us/app/strava-run-bike-walk/id426826309
- Runna — https://apps.apple.com/us/app/runna-running-plans-coach/id1594204443
- Apple Fitness — https://apps.apple.com/us/app/apple-fitness/id1208224953
- Gentler Streak — https://apps.apple.com/us/app/gentler-streak-workout-tracker/id1576857102
- Bevel — https://apps.apple.com/us/app/bevel-ai-health-coach/id6456176249
- WHOOP — https://apps.apple.com/us/app/whoop/id933944389
- Mela — https://apps.apple.com/us/app/mela-recipe-manager/id1548466041
- Pi — https://apps.apple.com/us/app/pi-your-personal-ai/id6445815935
- Flighty — https://apps.apple.com/us/app/flighty-live-flight-tracker/id1358823008
- Oura, Israel store in Hebrew — https://apps.apple.com/il/app/oura/id1043837948?l=iw
- ONE ZERO, Israel store in Hebrew — https://apps.apple.com/il/app/one-zero/id1554109300?l=iw
- adidas Running (looked at) — https://apps.apple.com/us/app/adidas-running-run-tracker/id336599882
- Ladder (looked at) — https://apps.apple.com/us/app/ladder-strength-training-plans/id1502936453

Motion clips (60fps.design; each clip is at `https://60fps.design/shots/<name>` using the names quoted in the notes):

- https://60fps.design/apps/nike-run-club
- https://60fps.design/apps/fitness
- https://60fps.design/apps/gentler-streak
- https://60fps.design/apps/bevel
- https://60fps.design/apps/whoop
- https://60fps.design/apps/oura
- https://60fps.design/apps/pi

Articles:

- Apple, "Behind the Design: How Gentler Streak approaches fitness with 'humanity'", 2024-07-11 — https://developer.apple.com/news/?id=3m0ht22s
- Apple, "Behind the Design: Flighty", 2023-06-05 — https://developer.apple.com/news/?id=970ncww4
- Apple Design Awards, 2026 page (checked for this year's health and fitness entries; they are other apps, among them The Outsiders from Gentler Streak's developers and Harvee, neither studied here) — https://developer.apple.com/design/awards/
- iThinkDifferent, Gentler Streak's iOS 26 redesign, 2025-09-16 — https://www.ithinkdiff.com/entler-streak-ios-26-update-liquid-glass/
- Blake Crosley, design guide on Flighty (third-party reconstruction) — https://blakecrosley.com/guides/design/flighty
- Bevel's site, for one product video — https://www.bevel.health/

## Image index

All paths are under [`screens/`](screens/). Files named `motion-*.jpg` are strips of eight frames from one clip, in time order from left to right.

| Folder | Screens | Motion strips |
|---|---|---|
| `nike-run-club/` | `02-activity-week-stats`, `03-guided-run-start`, `04-plans`, `09-widgets` | `motion-quickstart-countdown-live`, `motion-effort-slider`, `motion-achievements`, `motion-watch-finish` |
| `strava/` | `01-home-feed-and-watch`, `03-record-choose-sport`, `07-progress-chart`, `08-routes-map` | `motion-app-store-preview-frames` (16 frames) |
| `runna/` | `01-plan-overview-week`, `02-live-coaching`, `05-performance-stats`, `06-activity-summary-map`, `10-achievement` | none |
| `apple-fitness/` | `01-summary-rings`, `02-workout-quick-start`, `05-custom-plans` | `motion-activity-on-phone`, `motion-effort-slider`, `motion-slide-unlock`, `motion-badge` |
| `gentler-streak/` | `01-today-activity-path`, `03-health-mascot`, `05-steps`, `06-activity-path-status`, `10-activity-analysis` | `motion-recap-active-days`, `motion-recap-distance`, `motion-steps-fill`, `motion-activities-graph`, `motion-activity-detail`, `motion-wellbeing-header`, `motion-exertion-slider` |
| `bevel/` | `01-home-scores`, `03-ai-chat`, `04-training-plan-session`, `05-strain-chart`, `06-recovery` | `motion-energy-bank`, `motion-icons-morph-list`, `motion-fab-menu`, `motion-strength-builder-site` |
| `whoop/` | `01-home-dials`, `03-recovery-dial`, `07-coach-chat`, `10-stress-monitor` | `motion-splash` |
| `mela/` | `01-recipe-detail`, `02-recipe-list`, `03-cooking-mode`, `04-meal-plan-calendar`, `06-dark-scale-ingredients` | none |
| `pi/` | `02-topic-cards`, `04-voice`, `06-conversation` | `motion-splash-onboarding` |
| `flighty/` | `02-my-flights-list`, `03-live-activities`, `08-flight-detail-times`, `09-passport-stats` | none |
| `oura-hebrew/` | `01-home-he`, `02-vitals-he`, `04-sleep-he`, `07-stress-chart-he`, `08-activity-he` | `motion-splash-en` |
| `one-zero-hebrew/` | `02-fx-numerals-he`, `04-chat-he` | none |
| `also-seen/` | `01-adidas-live-run`, `03-adidas-goals-rings`, `02-ladder-home-week-strip` | none |

View first:

1. `nike-run-club/motion-quickstart-countdown-live.jpg` — the screen the owner praised, and the start moment, in sequence.
2. `runna/02-live-coaching.jpg` — a guided live screen: instruction now, what is next.
3. `runna/01-plan-overview-week.jpg` — the closest existing answer to the Plan tab.
4. `flighty/08-flight-detail-times.jpg` — timetable hierarchy, status colour, countdown banner, struck-through change.
5. `gentler-streak/motion-recap-active-days.jpg` — a count tied to a drawing line.
6. `gentler-streak/01-today-activity-path.jpg` — verdict in words above an on-track band.
7. `oura-hebrew/01-home-he.jpg` and `oura-hebrew/04-sleep-he.jpg` — what mirrors in Hebrew and what does not.
8. `apple-fitness/motion-activity-on-phone.jpg` — paged live metrics with a pinned timer.

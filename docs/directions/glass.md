# Liquid Glass directions (third pass)

Back to the [project index](../main.md). Brief: [Liquid Glass rework](../brief.md#liquid-glass-rework-2026-12-05). Research: [liquid glass](../research/liquid-glass.md) (round two, the competitor study, is at the bottom). Clickable mockups: [canvas](https://claude.ai/artifact/SPz9vShkpaUrSpzK1W8SRf).

## Chosen: A · Sky with C's map (2026-12-05)

The owner: "i like A the most but lets do some changes, make A with the C's map background in place of the blue top background. keep the blur and mix with the white bottom tho."

What that means for the build:
- **Top of every A screen is the runner's map** (last run on Today, the route so far on the live run, blurred further behind sheets), softly blurred (about 2.5 px; 5 px behind a sheet) and masked so it fades into the plain ground by about the middle of the screen: white `#F4F6FA` in light mode, near-black `#0B0C10` in dark.
- **The route itself stays sharp** above the blurred map, in cobalt with a white (light) or dark (dark) edge. On Today it draws once; on the live run it grows with the distance run, over a dotted outline of the planned loop.
- **Text over the map is dark in light mode and white in dark mode** (it was white on blue). The primary pill is now cobalt with white text; secondary controls are white / dark-grey glass.
- **Map colours, decided after a side-by-side (2026-12-05):** light mode uses a **charcoal-slate map** (land `#262B35`, roads `#3B424F`, blue only in the water `#1E2D4A`, like Apple Maps dark; a saturated blue map was tried and rejected because it fought the cobalt route and button) fading into white; dark mode uses a **navy map** (the dark map tinted cobalt) fading into near-black. Text over the map is white in both. The owner first asked about a light map in dark mode; it was shown and dropped because it glares at night.
- **Figures are semibold (600)**, not thin: the owner asked for bolder numbers.
- **One full-width Start run pill**, cobalt at about 75% opacity with a light edge (glass), on Today, the session sheet and the live run's pause / resume. The separate "Details" button is gone: it led to the same sheet. Tapping tonight's run (the big distance) opens the session details.
- **Tonight's run is one Liquid Glass card** over the map: quiet clear glass (flat white 7%, 18 px blur, a faint edge, no drop shadow; softened at the owner's request to "pop out less") holding the time, the distance, the session name and, at the bottom, the Start run pill. The map and route show through it blurred. The Start pill stays cobalt-tinted glass (about 62%, no highlight) rather than clear: on a busy map a clear button stops reading as the primary action, and Apple's guidance is to tint only the main action. The "Last run" chip was dropped; the route shows through the card instead.
- **A "refined" Today was tried and rejected (2026-12-05).** It replaced the cards with a large title and two grouped lists (the week as real sessions, goal + fuel), dropped the Coach tile and the header chip. The owner preferred the card layout: "no i actually liked the one before better." The card layout above is the one to build.
- **The session sheet is translucent Liquid Glass** (2026-12-05, owner's request): white 50–62% in light mode, dark grey 52% in dark, 40 px blur, a light top rim. Its stepper pills and rows are lighter glass on the glass (white 50% in light mode). Today's cards and the blue Start pill show through it, blurred, so the sheet visibly floats over the screen it came from.
- Everything else from A stays: thin large figures, glass cards, − / km / + stepper, Hold to start, the kilometre list on the live run, the sliding tab highlight.
- In the app, the map would be a real `expo-maps` Apple map (already used by `src/design/route-map.tsx`) with points of interest off, under a blur view and a gradient mask.

## Round 2 (2026-12-05)

The owner's verdict on round 1: "more flat, no popup effects, cleaner, white (on light mode) / dark grey (on dark mode) transparent liquid glass, more organised and professional... blue and white main colors." Round 1 (Aurora, Ice, Night Track: coloured light, glow, springy pop-ins) is replaced; it survives only in the canvas version history.

**Shared rules for all three:**
- Glass is neutral: white at 62–82% in light mode, dark grey (#1C1D22–#2E3036) at 55–78% in dark mode, 30 px blur, a 1 px light edge, almost no shadow.
- Colour: cobalt `#2B50F0` for the one primary action and for labels; white; greys. Effort colour (amber for tempo) only where it carries meaning.
- Motion is quiet: content fades up 6 px; sheets slide in with an ease-out curve; the tab highlight slides; hold-to-start fills linearly; values count. No overshoot, scale pops, glows or pulsing halos. Pressed controls dim (iOS style) instead of bouncing.
- Every screen exists in light and dark. The live run defaults to dark (evening, outdoors).
- Archivo stays as the typeface; each direction uses a different weight and width for figures.

| | A · Sky | B · Paper | C · Frost |
|---|---|---|---|
| Draws on | Apple Weather, Copilot Money | Apple Health, Bevel | Opal (the owner's reference), Flighty |
| Background | Cobalt at the top fading into white (light) or navy into near-black (dark) | Plain light grey / near-black, with a faint blue wash behind the title only | The runner's own map, full-bleed, under the glass |
| Figures | Large and **thin** (weight 200–300) | **Semibold**, medium size, inside cards | **Condensed** semibold, tabular |
| Today | Hero figure on blue, white "Start run" pill, glass cards for week, goal, fuel, coach | Health-style cards: coloured label, value, small chart; week as seven small bars | Map with the last route; a frosted sheet holds tonight's run, three stats, Start and Plan |
| Session | Sheet: three big numbers, − / km / + stepper, target pace range bar, Hold to start | Bevel-style step list (warm-up, repeat × 3, tempo, jog, cool-down) that expands per step; tap Start for 3-2-1 | Opal-style sheet: Distance / Time switch, pill stepper, rows, Hold to start |
| Live run | Thin giant distance, glass stats strip, a kilometre list with pace dots | Cards: distance with progress bar, time, pace with range, splits | Route draws itself on the map as you run; frosted sheet with the numbers |
| Signature | The sky that turns to paper | The calmest, most organised layout | The route under the glass |

## Round 1 (replaced)

A · Aurora (dark glass over drifting coloured light, Hold to Start with glowing fill), B · Ice (bright clear glass, tilting cards, Slide to Start), C · Night Track (glass bento over glowing track lanes, morphing controls). Rejected as not flat or professional enough.

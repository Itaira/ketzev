# Direction A — "Signal"

Phase 4 of the design process. Sources: [brief](../brief.md), [research](../research/inspiration.md). Written 2026-11-22.

**Style name:** Signal
**Target feeling:** focused, ready, capable
**Home layout:** today's session first
**Proposed app name:** Ketzev (קצב, Hebrew for pace and rhythm). A proposal only; not checked against existing apps or trademarks.

## Why

- The owner's words: "profesional… modern, clean and motivating", and "Nike run club is nice i like the timer quickstart for runs tab". This direction is the one built around that quick start.
- Research: a large round start control low on the screen is what three of the four running leaders do, and one hero figure on the live screen is the category's strongest idea (Nike Run Club, Apple Fitness).
- Research risk, stated: this is the closest of the three to the category's default look. It has to win on typography and restraint, and it gives up the category's two most worn devices, black with neon and shouted italic capitals.

## Concept line

One signal colour, held back everywhere so that it means exactly one thing: go.

## Home screen (Plan tab)

```
 Week 5 · Foundation                         ◉
 ┌─────────────────────────────────────────┐
 │ TONIGHT · 19:00 · in 2 h 10 min         │
 │                                         │
 │ 4 km                                    │
 │ easy long run                           │
 │ 7:07–7:45 /km · about 30 min            │
 │                                         │
 │ Eat: banana or toast, by 18:00      ›   │
 │                                         │
 │              ( START )                  │
 └─────────────────────────────────────────┘
 S   M   T   W   T   F   S
 ■   ·   ○   ·   □   ·   ·
 ───────────●──────────────────────  10 km
 2 km today's level        projected 18 Jul
```

The session block fills the upper two-thirds. The distance is the largest thing on the screen. On a rest day the block shows the next session and "in 3 days", with the start control replaced by the optional strength session.

## Motion

**Level:** between Expressive and Immersive, spent at the start and finish of a run. **Tempo:** quick springs, 180–320 ms, nothing lingers.
**Tools:** Reanimated for transitions and springs, React Native Skia for the flood and drawn lines, Expo Router native transitions, expo-haptics. Exact APIs confirmed at build.

| # | Moment | What moves | Trigger | From the research |
|---|---|---|---|---|
| 1 | The start (signature) | The round start control grows until it is the screen. The count 3, 2, 1 runs inside it with a haptic tick each, then the live figures settle into place on the flooded colour | Tap Start | Nike Run Club's start takeover, with a different mechanism: the button becomes the screen |
| 2 | Session block opens | The home block expands into the session detail, carrying its distance figure with it | Tap the block | Gentler Streak and Bevel, card becomes its screen |
| 3 | Live paging | Views swipe sideways (figures, map, splits) while time and pause stay pinned; slide to lock | Swipe | Apple Fitness |
| 4 | Finish | The flood drains back down into a single line that becomes the route on the summary map, and the totals count up | Long-press finish | Gentler Streak's count tied to a drawing line |
| 5 | Effort rating | Dragging 1–10 fills the screen width in the signal colour, with a haptic step per number | Drag | Nike Run Club and Apple Fitness effort sliders |
| 6 | Goal line | The marker slides along the goal line to its new place after a saved run | Return to Plan | Bevel's fill |

**Reduce Motion:** the start cuts to the live screen with the count as plain numerals; blocks cross-fade; totals and the goal marker appear at their final values; the effort control alone moves.

The live screen itself stays almost still: ticking figures and state changes only.

## Levers

- **Motion:** fast, sprung, concentrated in two moments.
- **Density:** low. One block, one strip, one line on the home screen.
- **Shape:** squared blocks with a small radius (8), one true circle (the start control). No pills, no soft shadows; separation by surface tone.
- **Colour:** neutral asphalt surfaces, one cobalt signal. Cobalt appears only on things that start or continue a run, and floods the live screen.
- **Type:** heavy and wide for figures, regular for everything else. Size jumps of 4× between the hero figure and its label.
- **Rhythm:** one dominant element per screen, then small supporting rows.
- **Imagery:** none. No athlete photography, no illustration. The map and the owner's own routes are the only pictures.
- **Voice:** direct and numeric. "Start 4 km easy." "Eat by 18:00." "Moved to Monday."

## Type

| Role | Latin and numerals | Hebrew |
|---|---|---|
| Figures and headings | Archivo, weight 800, width 112 (semi-expanded) | Heebo 800 |
| Body and labels | Archivo 400–500, width 100 | Heebo 400–500 |

Both are open-licence (Google Fonts) and both were confirmed to exist with these weights. Heebo is one of the three Hebrew faces the method says to look beyond; it is kept here because only three open Hebrew sans families reach weight 800–900 (Heebo, Rubik, Noto Sans Hebrew) and Heebo's sharp grotesque construction is the closest match to Archivo. A licensed Hebrew grotesque would be an upgrade if the owner ever wants one. Figures always come from Archivo, in both languages. The pairing is checked on screen in both scripts in phase 6.

## Palette

Contrast ratios computed for each pair (WCAG needs 4.5 for text).

| Token | Dark | Light |
|---|---|---|
| Background | `#0E1014` asphalt | `#F3F4F6` |
| Surface | `#181B22` | `#FFFFFF` |
| Text | `#F2F4F7` (17.3 on background, 15.6 on surface) | `#0E1014` (17.3) |
| Muted text | `#9AA3B2` (7.5, 6.8) | `#5B6472` (5.4, 6.0) |
| Signal as text | `#6C8FFF` (6.4, 5.8) | `#1F45E0` (6.4) |
| Signal as fill | `#2B50F0` with white text (6.0) | same |

**Live run screen (fixed, ignores the phone's theme):** `#2B50F0` flood, white figures and labels (6.0). Dark ink on the cobalt fails (3.2) and is not used.

Why cobalt: it is the colour of road and wayfinding signs, it is none of the category's worn accents (volt, lime, mint, Strava's orange), and it stays legible at dusk.

## Signature moment

The start: the button becomes the run.

## Psychology applied

- **Fitts's law:** the start control is at least 88 points across and sits in the thumb's reach.
- **Hick's law and satisficing:** one primary action and one insight (tonight's session) on the home screen.
- **Goal gradient:** the thin goal line shows the marker getting closer after every run.
- **No guilt:** moved and skipped are neutral states in neutral colours; there are no streaks to lose.

## Deliberately avoiding

Black with neon; italic capitals; athlete photography; three rings; shields and laurels; confetti; a first-name greeting; a sparkle or orb for the coach; frosted cards; uniform rounded cards with soft shadows; buttons that say "Get started".

## Risk

Closest to the genre. If the type and the single-colour discipline slip, it reads as another running app.

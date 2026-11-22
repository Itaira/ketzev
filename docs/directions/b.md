# Direction B — "Timetable"

Phase 4 of the design process. Sources: [brief](../brief.md), [research](../research/inspiration.md). Written 2026-11-22.

**Style name:** Timetable
**Target feeling:** organised, expert, in control
**Home layout:** the week first
**Proposed app name:** Luz (לו״ז, everyday Hebrew for a schedule; "light" in Spanish). A proposal only; not checked against existing apps or trademarks.

## Why

- The owner's words: "profesional, organised… clean", and from the first request, "a weekly timetable planning my weekly excercizes until i reach my goal". This direction takes "timetable" literally.
- The owner also said sessions get cancelled and moved. A timetable is the form built for showing changes.
- Research: nobody in running applies the discipline Flighty brings to flights: one line per item, colour only for status, a countdown to the next event, old values struck through when plans change. Runna's week is chips and names.
- Research gap: none of the running leaders lists Hebrew. A timetable set in the classic Hebrew text face is something no competitor has.

## Concept line

A printed timetable that happens to be alive: the plan is the interface, and it updates itself in front of you.

## Home screen (Plan tab)

```
 WEEK 5 OF 34 · FOUNDATION            1 of 2 done
 ────────────────────────────────────────────────
 SUN 22 █ Long run          4 km   7:07–7:45  ✓ 4.1
 ────────────────────────────────────────────────
 MON 23   rest
 TUE 24 ○ Strength          15 min    optional
 WED 25   rest
 ████████████████████████████████████████████████
 THU 26   Easy run          3 km   7:07–7:45
          Tonight 19:00 · in 2 h 10 min
          Eat: banana or toast, by 18:00
          [ START ]
 ████████████████████████████████████████████████
 FRI 27   rest
 SAT 28   rest
 ────────────────────────────────────────────────
 10 km under 60:00 · projected 18 Jul · on track
```

Seven rows, always in the same place. Today's row is the only expanded one and is set in reverse (ink block, paper text) instead of in a colour. Done rows show planned against done on the same line. Swiping sideways pages to other weeks; pulling down shows the whole plan by phase.

## Motion

**Level:** Expressive, precise. **Tempo:** short and exact, 160–260 ms, eased, nothing bounces.
**Tools:** Reanimated layout animations, React Native Skia for charts, Expo Router native transitions, expo-haptics. Exact APIs confirmed at build.

| # | Moment | What moves | Trigger | From the research |
|---|---|---|---|---|
| 1 | Moving a session (signature) | The row lifts, a line strikes through its old day, the row travels to the new day, the week closes up around it, and a line confirms "Calendar updated" | Tap Move, pick a day | Flighty's struck-through old values and rolling status (reported, not observed) |
| 2 | Values roll | When a pace range or the projected date changes, the digits roll to the new value | A benchmark, a move, a coach change applied | Flighty |
| 3 | Row opens | A row expands in place into the session detail, the other rows sliding away | Tap a row | Gentler Streak, card becomes its screen |
| 4 | Week fills in | On first open each day, done rows ink in from the leading edge | Open the app | Bevel's placeholder that fills |
| 5 | The start | Today's reversed row grows to the full screen and becomes the live board; a three-count ticks down in the figures position | Tap Start | Nike Run Club's start, quieter |
| 6 | Charts redraw | Switching between distance, pace and consistency redraws the chart line | Tap a metric | Gentler Streak |

**Reduce Motion:** the moved row appears in its new place with the old day struck through; digits replace instantly; rows and charts change without animation.

## Levers

- **Motion:** exact and short; movement explains a change, never decorates.
- **Density:** medium. A full week is visible without scrolling.
- **Shape:** rules and rows, no cards. Square corners. Hairlines divide.
- **Colour:** paper and ink. Colour appears only as status: done, moved, skipped. Emphasis is by reversal, not by hue.
- **Type:** a serif for names, a plain sans for labels, monospaced figures in columns.
- **Rhythm:** a strict column grid; the one reversed row breaks it on purpose.
- **Imagery:** none beyond the map.
- **Voice:** timetable terse. "Thu 26 · Easy run · 3 km." "Moved from Sun 22." "On track."

## Type

| Role | Latin | Hebrew |
|---|---|---|
| Session and recipe names | Frank Ruhl Libre 500–700 | Frank Ruhl Libre (same family) |
| Labels and body | IBM Plex Sans 400–600 | IBM Plex Sans Hebrew 400–600 |
| Figures (times, distances, paces) | IBM Plex Mono 400–600 | same, left to right |

All open-licence. Frank Ruhl Libre and IBM Plex Sans Hebrew were confirmed in the Google Fonts catalogue with Hebrew and these weights. Frank-Rühl is the face of Hebrew books and newspapers, so the Hebrew timetable reads as printed matter rather than as an app translated afterwards. Plex gives the engineered, schedule-board voice in both scripts from one superfamily. Checked on screen in both scripts in phase 6.

## Palette

Contrast ratios computed for each pair.

| Token | Light | Dark |
|---|---|---|
| Background | `#F5F6F2` paper | `#0C111D` ink |
| Surface | `#FFFFFF` | `#151B2B` |
| Text | `#10172A` (16.4) | `#ECEEE8` (16.1 on background, 14.7 on surface) |
| Muted text | `#5A6170` (5.7, 6.2 on surface) | `#98A0B0` (7.2, 6.5) |
| Hairline | `#C9CDC6` (decorative) | `#2A3142` (decorative) |
| Done | `#1B6E45` (5.8) | `#4CC38A` (8.5) |
| Moved | `#8A5200` (5.9) | `#E5A63A` (8.8) |
| Skipped | `#6B717D` (4.5) with strike-through | `#98A0B0` with strike-through |
| Today's row | reversed: `#F5F6F2` on `#10172A` (16.4) | reversed: `#0C111D` on `#ECEEE8` (16.1) |

Status is never carried by colour alone: done has a tick and the result, moved has "from Sun 22", skipped has a strike-through.

**Live run screen (fixed):** ink `#0C111D`, paper figures `#F5F6F2` (17.4), the current segment row in amber `#F2B84B` (10.5). It is laid out as a board: now, next, then.

The paper is a cool grey-white, not cream, and there is no terracotta or rust anywhere; that pairing is a known machine-made look.

## Signature moment

Moving a session and watching the week, and the phone calendar, rearrange themselves.

## Psychology applied

- **Spatial memory:** the seven rows never reorder on their own; Sunday is always first.
- **Chunking:** the week is the unit, phases group the weeks.
- **Recognition over recall:** planned and done sit on the same line, so nothing has to be remembered.
- **Zeigarnik:** "1 of 2 done" in the header keeps the week feeling open until it is finished.
- **Autonomy:** moving a session is the celebrated interaction, so changing the plan feels like control, not failure.

## Deliberately avoiding

Grey screen with white cards and a coloured chip per row; rings; wallpaper and gradients; cream with a rust accent; a first-name greeting; a sparkle or orb for the coach; confetti; emoji as icons; skeuomorphic split-flap boards.

## Risk

It can turn dry. The live run screen and the finish need more heat than the Plan screen, and the two must still feel like one app.

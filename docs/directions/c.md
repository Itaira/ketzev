# Direction C — "Horizon"

Phase 4 of the design process. Sources: [brief](../brief.md), [research](../research/inspiration.md). Written 2026-11-22.

**Style name:** Horizon
**Target feeling:** motivated, calm, far-sighted
**Home layout:** goal progress first
**Proposed app name:** Ofek (אופק, Hebrew for horizon). A proposal only; not checked against existing apps or trademarks.

## Why

- The owner's words: "motivating", "tracks my improvement", and a plan "until i reach my goal". This direction puts the whole journey from 2 km to 10 km on the first screen.
- The owner's motion answer: "between expressive and immersive - leaning a bit more to immersive but not heavy 3d". This is the most cinematic of the three, built from one drawn picture and no 3D.
- The owner trains on Sunday and Thursday evenings. The research found no reference with a palette built for low light outdoors; they are studio-black or daylight-white.
- Research: Gentler Streak's line of points against an on-track band, with a verdict in words above it, maps directly onto this plan's own on-track line and projected date.

## Concept line

The whole road on one screen: where you started, where you are tonight, and the date the line reaches 10 km.

## Home screen (Plan tab)

```
                                             ◉
 On track. First 10 km in 16 weeks.

 10 km ┤                              ·······◎ 18 Jul
       │                      ········
       │              ░░░░░░░░░░░░░
       │       ░░░░░░●░░░░░
       │  ░░░░─╯ you are here · 4 km
  2 km ┼──╯
       └──◆────────◆──────────◆────────◆──────
          wk 8     wk 16      wk 22    wk 30

 ───────────────────────────────────────────────
 TONIGHT   4 km easy · 7:07–7:45        ( START )
 S ●  M ·  T ○  W ·  T ●  F ·  S ·
```

One picture: the long-run distance over the weeks, drawn through the on-track band, with the benchmarks as markers and the projected date at the far end. One sentence above it says where things stand. Today's session is a compact row with the start control. The journey starts at 2 km, not at zero, because that is where the owner really starts.

## Motion

**Level:** leaning Immersive, without 3D. **Tempo:** slower and eased, 400–900 ms for the picture, quick for controls.
**Tools:** React Native Skia for the journey line and band, Reanimated for transitions, Expo Router native transitions, expo-haptics. Exact APIs confirmed at build.

| # | Moment | What moves | Trigger | From the research |
|---|---|---|---|---|
| 1 | The point advances (signature) | After a run is saved, the journey line extends to a new point, the verdict sentence updates, and when it applies the projected date rolls nearer | Save a run | Gentler Streak's count tied to a drawing line |
| 2 | The road draws | On open, the line draws from the start to today and the date settles at the far end | Open the app (once a day) | Gentler Streak; Bevel's fill |
| 3 | Zoom into the road | Pinching or tapping a phase zooms the picture into that phase and then that week, where the sessions appear on the line | Tap or pinch | Bevel and Gentler Streak, objects moving between layouts |
| 4 | The start | The horizon line of the picture rises to fill the screen and becomes the live screen's progress line; a three-count in the figures position | Tap Start | Nike Run Club's start, in this direction's own picture |
| 5 | Live progress line | During a run a single line crosses the screen as the session's distance is covered, with segment marks | Running | Flighty's slow continuous progress (reported) |
| 6 | Effort rating | Dragging 1–10 warms the summary screen from the cool base toward amber | Drag | Apple Fitness effort slider |

**Reduce Motion:** the picture appears fully drawn; the new point and date appear in place; zoom becomes a cross-fade; the start cuts to the live screen.

## Levers

- **Motion:** eased and continuous on the picture; the rest is quiet.
- **Density:** lowest of the three. One picture, one sentence, one row.
- **Shape:** soft but not round: lines, bands and points. Corners at radius 14 on the few containers there are.
- **Colour:** flat dusk tokens, a deep sea-teal base and one low-sun amber. No gradients, no glow.
- **Type:** large light figures; the lightness is the contrast with A's weight.
- **Rhythm:** a tall picture, then a short row; unequal on purpose.
- **Imagery:** the drawn journey and the owner's own routes. Nothing else.
- **Voice:** a calm verdict in a sentence. "On track. First 10 km in 16 weeks." "A lighter week. That is the plan working."

## Type

| Role | Latin and numerals | Hebrew |
|---|---|---|
| Figures and the verdict sentence | Geologica 300 | Noto Sans Hebrew 300 |
| Body and labels | Geologica 400–500 | Noto Sans Hebrew 400–500 |

Both open-licence and confirmed in the Google Fonts catalogue (Geologica 100–900 with sharpness and slant axes; Noto Sans Hebrew 100–900 with a width axis). Geologica's open, slightly squared rounds give the light figures some character; Noto Sans Hebrew is one of the few open Hebrew families with true light weights and a width axis to tune against it. Figures always come from Geologica. Checked on screen in both scripts in phase 6, with particular attention to light weights outdoors.

## Palette

Contrast ratios computed for each pair.

| Token | Dark | Light |
|---|---|---|
| Background | `#0C2229` deep sea | `#ECF1F2` |
| Surface | `#12303A` | `#FFFFFF` |
| Text | `#EEF3F2` (14.7 on background, 12.4 on surface) | `#0C2229` (14.4) |
| Muted text | `#93AEB3` (7.0, 5.9) | `#4F6B71` (5.0, 5.7 on surface) |
| Amber as text or line | `#F5A93B` (8.3, 7.0) | `#8F5400` (5.4) |
| Amber as fill | `#F5A93B` with `#0C2229` text (8.3) | same |
| On-track band | `#24596A` (a background region) | `#B5CDD2` (a background region) |

The band is low-contrast by design; the line, the points and the labels carry the information at full contrast.

**Live run screen (fixed):** `#0C2229`, figures `#EEF3F2` (14.7), the current figure and the progress line in amber `#F5A93B` (8.3).

Where it comes from: the sea and the low sun at the hour the owner runs. It avoids the violet-to-pink dusk that reads as machine-made, and it is flat colour throughout.

## Signature moment

Finishing a run moves the point along the road and pulls the date nearer.

## Psychology applied

- **Goal gradient:** the remaining distance to the goal is always visible and always shrinking.
- **Endowed progress, used honestly:** the road starts at 2 km because the owner already runs 2 km.
- **Peak-end rule:** the last thing seen after each run is the point advancing, so each session ends on progress.
- **Satisficing:** one verdict sentence, so the picture never has to be decoded.
- **No guilt:** a lighter or repeated week is described as the plan working; the line never goes backwards as a punishment.

## Deliberately avoiding

Three rings; mascots; confetti; frosted cards over wallpaper; glow, orbs and sparkles; violet-to-pink gradients; a first-name greeting; uniform rounded cards with soft shadows.

## Risk

Atmosphere slides easily into the machine-made look. It stays honest only as one picture in flat colour. The start control is lower on this home screen, so the Run tab must carry quick start on its own. Light type weights need checking outdoors.

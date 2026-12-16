# Design system — third pass, "Sky" with the map (Liquid Glass)

Back to the [project index](main.md). Chosen on 2026-12-05 from the [glass directions](directions/glass.md) after a [competitor study](research/liquid-glass.md); clickable mockups: [canvas](https://claude.ai/artifact/SPz9vShkpaUrSpzK1W8SRf). The owner's words: "professional, clean, liquid-glass semi transparent modern design with the blue and white main colors", "more flat, no popup effects".

## The pieces (third pass)

| File | What it is |
|---|---|
| `src/design/tokens.ts` | Palettes (light ground `#F4F6FA`, white glass; dark ground `#0B0C10`, dark grey glass), `glass` (rims, sheet wash, the tinted pill), `overMap` (text and glass over the map, route colours, navy tint), the effort ramp, quiet motion values |
| `src/design/glass.tsx` | `GlassCard` (frosted blur card; `onMap` for cards over the map), `GlassPill` (the full-width cobalt Liquid Glass primary action), `GlassCircle`, `GlassChip`, `HoldToStart`, `Press` (dims when pressed), `MapBackdrop` + `useBackdrop` (the runner's map behind the top of a screen) |
| `src/design/components.tsx` | `Block` is now a `GlassCard`; buttons are pills that dim instead of bouncing; `Label` is sentence case; `Header` is a large title |
| `src/design/gfx/TrackField.tsx` | Now the header band of screens with no map: charcoal (light) / navy (dark) with faint street lines and a soft wash of the effort colour. No moving light |
| `src/design/theme.tsx` | Unchanged API. Figures are Archivo SemiBold at normal width (were Archivo Wide ExtraBold) |

## Rules (third pass)

- **Two materials.** Content (cards, the session card, the sheet) is a frosted blur with a light rim: a blur can fade in. Controls (Start pill, round buttons, chips) are real Liquid Glass on iOS 26+ (`expo-glass-effect`), never faded with opacity, because Liquid Glass stops rendering under opacity < 1.
- **The map is the top of the main screens.** Today, Run and the run summary open on the runner's own map (`expo-maps`, Apple's dark map; navy-tinted in dark mode), softly blurred and fading into the page. Today and Run show the last GPS route, or where the phone last was; the summary shows that run's route; the live run draws the route as it grows. Screens without a map (Fuel, Coach, strength, onboarding, milestones) use the matching header band.
- **Text over the map is light in both themes**; everything below the fade uses the theme.
- **One primary action per screen**: a full-width cobalt glass pill (about 62% in dark, 86% in light so white text reads). Session sheet: Hold to start. Live run: Pause, then Hold to finish + Resume.
- **Quiet motion**: entrances fade up a few points; no springs with overshoot, no scale pops, no glow or pulsing halos. Pressed controls dim.
- **The session is a form sheet** (`presentation: 'formSheet'`, transparent content): on iOS 26 the system draws it as Liquid Glass and the page beneath shows through. Its − / + stepper changes the distance through the plan engine's `changeSession` action, so the safety limits still apply; a refused change shows the reason under the stepper.
- **The live run is always dark** (outdoors, evenings).
- **Hebrew**: the Plan tab's weeks run left to right in both languages (skyline and pages), and the page shows one week at a time, changed by swiping (left = next) or by touching the skyline. A paging list mirrored itself under Hebrew on iOS and showed the wrong week; that list is gone. Text inside each week still reads right to left.

## Later the same day (2026-12-06), at the owner's requests

- **Tab bar**: the system tab bar was "too bulky". It is now `src/design/tab-bar.tsx`: a slim (50 pt), long Liquid Glass capsule, icons only, a highlight that glides to the selected tab, a light tint so icons read over content, and a soft shadow. Tabs use Expo Router's JS `Tabs` with this `tabBar`.
- **Pop-up pages are our own glass sheet** (`GlassSheet` in `src/design/glass.tsx`): session, Settings and recipe. Frosted glass over the page beneath, floating 8 pt from the edges with corners concentric with the screen (screen radius 58 − 8). Drag the grabber down or tap above to close. Presented as `transparentModal` with no system animation; the sheet slides itself. This replaced the system form sheet, which hid scrolling content once the JS tab bar was in, and whose corners could not match the screen.
- **Settings** is laid out like iOS Settings: grouped sections (General, Training, Profile, Coach, Your data) with titles and footnotes, coloured icon tiles, values and switches at the trailing edge; choices open an action sheet.
- **Fuel** shows two short tips (label + a few words) with More for the full advice; the closing "guidance, not a rule" line moved to the small print.
- **Today and Run scroll as a stack**: the map sinks at half speed (and stretches when pulled down); tonight's card falls back and shrinks so the cards below slide up over it. Overscrolling at the top shows the dark band, never the white page.
- **App icon (chosen 2026-12-06)**: "Route, frost", the original park loop, on the roads. The loop around a small park, drawn in cobalt on a frosted light ground, running on a white road with side streets branching off it like a real map (the owner pointed out that the first draft's route ignored the streets; a smoother "Flow" loop was tried, then the owner went back to this one). Three iOS variants: light (`assets/images/icon.png`), dark (navy streets, light-blue route, `icon-dark.png`), tinted (monochrome, `icon-tinted.png`), set through `ios.icon` in `app.json`. The splash screen shows the rounded icon on `#F4F6FA` (light) or `#0B0C10` (dark). The SVG sources are in `assets/images/icon-source/`; PNGs were rendered at 1024 px with headless Chrome. The old blue-dot icon is in git history. Options considered are on the canvas.

## Second pass ("Signal", kept for history)

## Why there is a second pass

The first build followed direction A's "flat surfaces, no gradients, no imagery" literally and shipped almost none of its motion. The owner's verdict: "it seems too simple and plain, i said more immersive design, animations and features." Their original motion answer was "between expressive and immersive". The second pass keeps the identity (cobalt, Archivo, the run as the centre) and adds depth, motion and drawn graphics. The first pass is saved in git as branch `v1-signal`, tag `v1-signal-saved`.

## The pieces

| File | What it is |
|---|---|
| `src/design/tokens.ts` | Palettes, the hero colours, the effort colour ramp (`zoneColor`), phase colours, spacing, radii, motion timings, type scale |
| `src/design/theme.tsx` | `ThemeProvider` (with `force="dark"` for screens that sit on the hero), `Txt`, `Figure` |
| `src/design/components.tsx` | `Screen`, `Block`, `Button`, `IconButton`, `Chip`, `Segmented`, `Stat`, `Row`, `Header`, `Label` |
| `src/design/gfx/TrackField.tsx` | The signature background: a running track's lanes drawn as light on ink by a shader, with two laps of light going round. Tinted by the session's effort |
| `src/design/gfx/RollingNumber.tsx` | Figures whose digits roll into place |
| `src/design/gfx/StructureGraph.tsx` | A session drawn as its own shape: bars as wide as each stretch and as tall as its effort. A plain run is shown as one block per kilometre |
| `src/design/gfx/Ring.tsx` | A progress ring that draws itself |
| `src/design/gfx/JourneyPath.tsx` | The road from 2 km to 10 km: a climbing line that draws itself, with milestones and a breathing "you are here" |
| `src/design/gfx/AreaChart.tsx` | A self-drawing line over a soft fill, for pace |
| `src/design/gfx/RouteSketch.tsx` | A run's route as a line drawing with no map under it |
| `src/design/gfx/Glass.tsx` | Real system glass on iOS 26, blur on older systems |
| `src/design/gfx/HeroStart.tsx` | The start control, with rings of light breathing out of it |
| `src/design/route-map.tsx` | A finished route on a dark Apple map |

## Rules

- **Every main screen opens on a hero:** ink, the track lanes, one huge rolling figure, glass controls. Today, Run, Fuel, the session page, the summary, the strength timer, onboarding and the milestone screen all share it.
- **Colour is information.** Cobalt means go. The effort ramp runs cool to hot (very easy blue, easy blue, steady cyan, tempo amber, goal orange, 5K red, timed gold) and means the same thing in the session graph, the pace gauge, the splits, the day cards and the hero tint. Phases have their own colours on the plan skyline.
- **Things arrive.** Blocks rise in one after another; bars grow; lines draw; digits roll; rings close. Every one checks Reduce Motion and shows its final state instead.
- **Figures always use `Figure` or `RollingNumber`:** Archivo, tabular, left to right in both languages. Text uses `Txt`, which switches to Heebo and right to left in Hebrew. A figure inside a Hebrew sentence is wrapped with `ltr()` from `src/i18n`.
- **The live run screen keeps one fixed look:** cobalt, white figures. It stays nearly still so it reads at a glance; its motion is the pace gauge, the kilometre banner and the start.
- **Text over the moving lines sits on a solid panel:** dark in dark mode, bright in light mode (the guidance on the Fuel tab). The lines themselves are kept soft on Run and Fuel.
- **Maps are dark and quiet:** no points of interest, the route in one colour, and where a map is only a picture it lets touches through so the page scrolls over it.

## Not built yet

- The session block opening as a zoom transition (`Link.AppleZoom`); it opens as a sheet.
- Dragging a session between days on the Plan tab; moving is done from the session page.
- Sideways paging of live metrics and slide to lock (a Numbers / Map switch exists).
- A touch scrubber on the charts.
- The review phase of the design process: anti-generic audit, fresh-eyes check, VoiceOver and Dynamic Type passes.

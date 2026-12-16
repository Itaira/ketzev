# Research: Liquid Glass for the third pass

Back to the [project index](../main.md). Written 2026-12-05 for the [Liquid Glass rework](../brief.md#liquid-glass-rework-2026-12-05).

## Apple's rules (HIG, Materials)

Source: https://developer.apple.com/design/human-interface-guidelines/materials

- Liquid Glass is a **functional layer for controls and navigation** (tab bars, toolbars, sheets, buttons) that floats above content. Content scrolls and shows through beneath it.
- **Do not put Liquid Glass in the content layer.** Content-layer panels use the standard materials (ultraThin, thin, regular, thick): blur, not lensing.
- **Regular** glass blurs and adjusts luminosity for legibility; use it for anything with text. **Clear** is highly translucent and only for controls over visually rich backgrounds (photos, video, our moving light). Over bright content, clear glass needs a **35% dark dimming layer**.
- **Use sparingly** on custom controls: the most important functional elements only.
- Text on materials uses vibrant label colours (label, secondary, tertiary). Thicker materials for fine text.
- Appearance changes with Reduce Transparency and Increase Contrast; designs must survive both.

What this means for the app: the owner asked for "transparent panels" everywhere. We meet that with two tiers:
1. **Controls and navigation** (tab bar, start / hold / pause buttons, steppers, close buttons, sheet chrome): real Liquid Glass, interactive.
2. **Content panels** (session card, stats tiles, week strip): frosted material (blur + a thin light rim + soft shadow), which reads as glass but follows Apple's content-layer rule and is cheaper to render.

Glass only looks like glass over something rich, so every direction puts a **living, coloured background** behind it (aurora light, ice orbs, or the running-track lanes).

## Expo SDK 58: `expo-glass-effect` (installed, ~58.0.6)

Source: https://docs.expo.dev/versions/v58.0.0/sdk/glass-effect/

- `GlassView` (wraps `UIVisualEffectView`, iOS 26+; plain `View` elsewhere). Props: `glassEffectStyle` `'regular' | 'clear' | 'none'` or `{ style, animate, animationDuration }`; `tintColor`; `isInteractive` (default false); `colorScheme` `'auto' | 'light' | 'dark'`.
- `GlassContainer` with `spacing`: glass views within that distance **merge and morph** into each other. This is the native version of direction C's splitting controls.
- `isLiquidGlassAvailable()`; `isGlassEffectAPIAvailable()` (guards a crash on some iOS 26 betas). Reduce Transparency must be read separately with `AccessibilityInfo.isReduceTransparencyEnabled()`.
- **Never set opacity below 1 on a `GlassView` or its parents**: the glass stops rendering. Fade with `glassEffectStyle: { style, animate: true }`, or animate a wrapper's opacity while switching the style to `'none'` near zero.
- A third-party guide says `isInteractive` cannot change after mount (remount with a new `key`). Not confirmed in the official docs; treat as a likely trap.

Already in the app: `src/design/gfx/Glass.tsx` (system glass on iOS 26, blur on older systems), `expo-blur`, Skia (for the moving backgrounds), Reanimated 4.

## The reference

The owner's Mobbin screen: a glass sheet over blurred content; a centred art tile; title; stepper of three glass pills; one glass row with value and chevron; a full-width "Hold to Start" pill with coloured light pooled at its bottom edge. Calm, centred, few elements, large radii (about 44 on the sheet, fully round pills).

## Motion inventory used by the mockups

| Moment | Where | How it would be built |
|---|---|---|
| Light drifting behind glass | A background | Skia: blurred circles on slow sine paths, tinted by session effort |
| Laps of light on the track lanes | B, C background, art tiles | Existing `TrackField` shader, recoloured |
| Sheet rising over blurred content | A, B session | Expo Router form sheet / modal with system glass; spring |
| Hold to start, light fills the pill | A | Gesture Handler long press + Reanimated width + haptic ticks, then 3-2-1 |
| Slide to start | B | Gesture Handler pan, spring back below 85% |
| Card tilts and catches a glare | B Today | Reanimated sensor (gyroscope) instead of the pointer |
| Controls split / merge on pause | A, C live | `GlassContainer` spacing + animated widths |
| Glass tab bar with sliding lens | A | Native tabs on iOS 26 give this for free |
| Bars grow, lines draw, digits roll | all | Existing `StructureGraph`, `AreaChart`, `RollingNumber` |
| Screen zooms out of its card | C session | `Link.AppleZoom` (listed as not built in the design system) |

---

# Second round (2026-12-05, after the owner's feedback)

The owner on the first three mockups: "make all of the designs more flat, no popup effects, cleaner, white(on light mode)/dark grey(on dark mode) transparent liquid glass, more organised and professional feel. use more /building-client-websites with the similar companies and apps compatitors. I want a professional, clean, liquid-glass semi transparent modern design with the blue and white main colors."

## Method

Current US App Store screenshots (iTunes lookup API, 600 px wide), downloaded 2026-12-05 and viewed as one strip per app. Strips are kept in [`screens/glass-2026-12/`](screens/glass-2026-12/); `closeups.jpg` holds the six most relevant screens at a larger size. Store screenshots are marketing: best screens only, no motion. Motion notes below come from the earlier round ([inspiration.md](inspiration.md)). Mobbin was not used (it needs a login).

The owner's reference screen is **Opal** (screen-time app, Apple Design Award 2025): its store page shows the same "− 30m +" stepper and "Start Timer" glass pill.

## The apps

| App | Slot | Version / date | What it does with glass and colour | Steal (a principle) | Avoid |
|---|---|---|---|---|---|
| Runna | Global leader, closest competitor | 8.65.1, 2026-12-04 | Still a dark, brand-green app; little system glass. Plan overview as white cards with a week list | The week as a plain list: day, session, distance | Dark-teal marketing look; dense small type |
| Strava | Global leader | 492.0.0, 2026-12-02 | Dark with orange; maps as hero; glass only in the system tab bar | Route and map as content, chrome stays quiet | Orange-on-black heaviness |
| Nike Run Club | Global leader, the owner's favourite | 7.79.4, 2026-11-09 | Light white screens, huge condensed italic numerals, poster colour on guided runs | One huge figure, tiny label | Shouting type and neon posters (the owner now wants "professional") |
| Apple Fitness | Platform baseline | 8.5, 2026-09-14 | Dark cards in a grid, lime accent, floating glass tab bar | Tile grid for the summary; one clear "play" per workout | Lime-on-black |
| Apple Health | Platform baseline, glass done right | 2.9, 2026-10-19 | **Light**: a soft colour wash only behind the title, fading to pale grey; white cards with a small coloured label + icon, value in large semibold, a tiny chart at right; glass tab bar | The card anatomy: coloured label, big value, small unit, mini chart, chevron. Colour only at the top | Pastel pink/purple wash (ours is blue) |
| Apple Weather | Platform baseline, blue glass | 2.8, 2026-10-19 | The whole screen is the sky; panels are translucent blue-white glass tinted by what is behind; the big figure is **thin**, not bold | Thin, large figures; panels that take the colour of the background; rows with range bars | Photo-real sky imagery |
| Copilot Money | Wildcard, Apple Design Award finalist, **blue and white** | 9.0.1, 2026-12-04 | Cobalt header that fades into white; white cards, hairline dividers, segmented pill on glass, one green/red for meaning | The cobalt-to-white fade; calm white cards; numbers centred with a tiny delta chip | Many small grey labels at once |
| Bevel | Design-forward challenger, Editor's Choice | 3.3.2, 2026-11-26 | Light, airy; the **structured session** is a white sheet: X top-left, "…" top-right, icon, title, a list of steps (Warmup, Repeat ×3, Tempo, Recovery, Cooldown) with targets right-aligned, one black Start pill at the bottom | Session as a clean step list with right-aligned targets; one primary pill | Pastel sky illustration backdrops |
| Gentler Streak | Design-forward challenger, ADA winner | 6.0.2, 2026-11-28 | White, orange mascot, big friendly charts, glass tab bar | Plain-language status line above data | Mascot and cartoon tone |
| Athlytic | Design-forward challenger | 27.1.1, 2026-12-02 | Dark dashboards, coloured rings | — | Busy dashboards, neon |
| StepsApp | Glass redesign | 8.16.3, 2026-12-03 | Neon ring on black, floating tab bar | — | Neon glow (exactly what the owner rejected) |
| Opal | The reference | 4.26, 2026-11-30 | Grey-blue misty backgrounds, dark grey glass panels, a pill stepper and pill CTA, very few elements per screen | Glass as neutral grey, never coloured; few elements; generous radius | Rock and mist imagery |
| Flighty | Wildcard, ADA winner | 4.12.2, 2026-11-24 | Map as hero, white sheet over it, big tabular times, status colour only where it means something | Colour only for status; big tabular figures | Purple marketing |

## Synthesis

1. **Conventions (most of the glass-era apps do these):** a floating glass tab bar; content on white (light) or dark grey (dark) cards with a hairline edge and almost no shadow; one primary pill per screen; colour reserved for meaning (status, category label); sheets with a round X at the top left.
2. **Clichés to avoid:** neon or glow on black (StepsApp, Athlytic); coloured light blobs; bouncy pop-in cards; ultra-heavy condensed numerals everywhere (fine for one figure, tiring as a system).
3. **Gap:** none of the running apps (Runna, Strava, NRC) has adopted the calm, light Liquid Glass look that Health, Weather and Copilot have. A running coach that looks as clean as Apple's own apps, in cobalt and white, stands apart from the category.
4. **Motion inventory for this round** (all quiet, no overshoot): sheet slides up with an ease-out curve; values crossfade or count; tab highlight slides; hold-to-start fills linearly; charts draw once; scroll-edge blur under the header. No scale pops, no glows, no pulsing halos.
5. **Three directions:**
   - **A · Sky** (Apple Weather + Copilot): the screen is cobalt fading to light blue; panels are white glass tinted by the blue behind; large thin figures.
   - **B · Paper** (Apple Health + Bevel): white or near-black ground with a blue wash only behind the title; white / dark grey cards with a coloured label; the session as a step list. The most organised.
   - **C · Frost** (Opal + Flighty): neutral frosted glass over a full-bleed, softly blurred background (the route map, a dusk track); grey glass, cobalt only on the main action; tabular figures.

# Design system — direction A "Signal"

The look was chosen by the owner from three written directions ([A](directions/a.md), [B](directions/b.md), [C](directions/c.md)); A was picked without building the other two. Back to the [project index](main.md).

## Where it lives

| File | Holds |
|---|---|
| `src/design/tokens.ts` | Palettes (dark and light), the fixed live-run colours, spacing, radius, font files, motion timings, type scale |
| `src/design/theme.tsx` | `ThemeProvider`, `useTheme`, `Txt` (text in the app language) and `Figure` (numbers) |
| `src/design/components.tsx` | `Screen`, `Block`, `StartButton`, `Button`, `IconButton`, `Chip`, `Stat`, `Row`, `Header`, `Label`, `Divider` |
| `src/design/route-map.tsx` | The route of a run on Apple Maps |
| `assets/fonts/` | Static font files cut from the Archivo and Heebo variable fonts |

## Rules the code follows

- **One signal colour.** Cobalt appears only on things that start or continue a run, and floods the live run screen. Everything else is neutral.
- **Figures always use `Figure`.** Archivo, tabular digits, left to right in both languages. Text uses `Txt`, which switches to Heebo and right-to-left in Hebrew.
- **One true circle:** the start control. Everything else is a squared block with radius 8, separated by surface tone, never by shadow.
- **The live run screen ignores the phone's theme:** cobalt `#2B50F0` with white text.
- **Motion** is spent on the start (the control grows into the screen, then 3-2-1 with a haptic tick), the totals counting up on the summary, and the goal marker. Every animation checks Reduce Motion.
- **Hebrew:** navigation, lists and bars mirror through the system layout direction. Charts, the map and every figure are pinned left to right with `direction: 'ltr'`.

## Fonts

Cut with fontTools from the Google Fonts variable files (open licence): Archivo at width 112 and weights 600 and 800 for figures and headings, Archivo at width 100 and weights 400, 500, 600 for text, Heebo at 400, 500, 800 for Hebrew. Loaded at start-up with `useFonts`.

## Not built yet from the direction brief

- The session block opening into the session detail as a shared-element transition (it opens as a standard sheet).
- Sideways paging of live metrics, and slide to lock.
- The finish moment where the flood drains into the route line (the summary counts its totals up instead).
- The full-width effort drag (ten tappable steps with haptics are used).

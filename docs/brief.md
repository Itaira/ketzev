# Design brief — Trainer

Phase 1 of the design process ([design document, section 7](superpowers/specs/2026-11-22-trainer-app-design.md)). Written 2026-11-22. The owner is the client. The owner's words below outrank taste in every later decision; each design direction must cite them or the research.

## The owner's words

**How it should feel**

> "profesional, organised, modern,clean and motivating"

**What they like**

> "Nike run club is nice i like the timer quickstart for runs tab."

**What they are afraid of**

> "so it wont look like AI slop"

**From the original request**

> "a professional premium smooth design"

> "a timer with running statistics tab like Nike Run Club"

**Languages**

> "English and hebrew as well."

## Choices made in discovery

| Question | Answer |
|---|---|
| Motion and design depth | "between expressive and immersive - leaning a bit more to immersive but not heavy 3d hardcore too much." |
| Home (Plan) screen layout | Vary across the three variations: one leads with today's session, one with the week timetable, one with goal progress |
| Appearance | Follow the phone: a dark and a light version of every direction |
| Languages | English and Hebrew; Hebrew right to left |
| How it is built | Expo (React Native), iOS only. Chosen by Claude; see the design document, section 3 |

## What this means for the design

- **Five feeling words, in tension.** "Professional, organised, clean" pull toward calm and order; "modern, motivating" and the motion answer pull toward energy. Each direction has to resolve that tension its own way, and say how.
- **Motion sits between expressive and immersive.** Rich transitions, numbers and progress that animate, map and route as living elements, and one strong moment around starting and finishing a run. No heavy 3D scenes. Motion must never cost legibility on the live run screen, and every moment needs a Reduce Motion fallback.
- **Quick start is a requirement, not a style.** The Run tab opens ready to run with one large start control. The idea comes from the owner's praise of Nike Run Club; the visual treatment must be original.
- **Two scripts.** Every typeface choice has to work in Latin and Hebrew, and every layout has to mirror cleanly. Numerals (time, distance, pace) are the hero content and stay left to right.
- **Two appearances.** Each palette is defined as tokens for dark and light, with contrast checked in both.

## Decisions taken from the research (Claude's calls, shared by all three directions)

The [research](research/inspiration.md) raised four points against this brief. Resolved as follows:

1. **The live run screen has one fixed appearance per direction** and does not follow the phone's theme. Every reference does this, and the screen is read at a glance outdoors in the evening. Everything else follows the phone.
2. **Hebrew mirrors navigation, headers, lists and progress bars. It does not mirror charts, the map, or any figure** (time, distance, pace). The coach's replies are set as text across the full width, not as bubbles on opposite sides, so the chat has no left and right to mirror.
3. **Motion is spent on the start, the finish, the run summary and the Plan tab.** The live screen stays nearly still: ticking figures and state changes.
4. **Four tabs, with Run as an ordinary tab** in the order Plan, Run, Fuel, Coach. The owner asked for a "runs tab"; quick start lives there and on the Plan screen.

Also shared: the Run tab opens on one large round start control with today's session preselected; guided sessions show a line that says now and next; coach proposals are before-and-after cards; recipes lead with the name and one row of facts.

The research also found that "Trainer" is a crowded, generic name (about 40 apps in the US store carry the word). Each direction proposes a name. Choosing one is the owner's call.

## Not given (treated as open)

- Apps or looks the owner dislikes.
- Must-haves or things to avoid in the look, such as colours.
- Brand assets: none exist. Name ("Trainer" is a working title), icon and palette come out of the design directions.

Where the owner gave no input, directions lean on the research and mark the choice as Claude's assumption.

## Project facts

- Audience: one person, the owner, who runs 2 km at about 6:00/km, trains Sunday and Thursday evenings.
- Screens: Plan, Run, Fuel, Coach, plus onboarding and Settings.
- The main action: starting today's run.
- Used outdoors, in the evening, while moving, often at a glance.
- Distribution: TestFlight.

## Liquid Glass rework (2026-12-05)

The owner asked for a third pass on the look, after living with the second ("Signal", immersive):

> "I want a rework on the design, its good but i want it to feel cleaner, with transparent panels, liquid glass like apple style. Keep the blue theme its good."

> "I still want it animated, interactive and heavily designed."

> "show me the final results before changing to them"

Reference given: a Mobbin screen of an iOS timer app (dark, a frosted glass sheet rising over blurred content, an art tile, a − / value / + stepper in glass pills, a glass row with a chevron, and a "Hold to Start" pill with coloured light inside it).

What this sets:

- **Keep:** the blue identity (cobalt `#2B50F0`), the effort colour ramp, Archivo figures, the run as the centre, the motion level ("animated, interactive, heavily designed" — see the memory note that flat, minimal UI was rejected as plain).
- **Change:** "cleaner" and "transparent panels": solid ink cards become glass; fewer hard edges and dividers; more air.
- **Process:** three clickable mockups first; no app code changes until the owner picks. Mockups: [Liquid Glass directions canvas](https://claude.ai/artifact/SPz9vShkpaUrSpzK1W8SRf). Directions: [glass directions](directions/glass.md). Research: [liquid glass research](research/liquid-glass.md).

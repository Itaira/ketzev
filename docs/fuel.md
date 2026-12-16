# Fuel

Back to the [project index](main.md). Design: [spec, section 5 "Fuel tab"](superpowers/specs/2026-11-22-trainer-app-design.md).

| File | Role |
|---|---|
| `src/fuel/advice.ts` | `fuelFor` turns today's and tomorrow's sessions and the profile into guidance in English or Hebrew. `estimateMinutes` estimates a session's duration from the pace ranges |
| `src/fuel/recipes.ts` | 30 built-in recipes, six per slot (pre-run snack, recovery dinner, breakfast, rest day, quick), in both languages, with honest dietary tags |
| `src/app/(tabs)/fuel.tsx`, `src/app/recipe/[id].tsx` | The tab and the recipe page |
| `assets/recipes/<recipe-id>.jpg` | One 1200 x 900 photo per built-in recipe. Sources, licences and the approximate matches are listed in [recipe-photos.md](recipe-photos.md). The screens load them through the id-to-file map in `src/fuel/photos.ts` |

Amounts scale with weight. At 68 kg: snack 30–60 g carbohydrate, 350–500 ml fluid in the two hours before, 20–25 g protein and 55–70 g carbohydrate after, 80–110 g protein a day. Under 60 minutes: water only. Over 75 minutes: optionally 30 g carbohydrate per hour.

It runs entirely on the phone and does not need Gemini. Recipes the coach suggests can be saved and appear in the same lists, marked "From the coach".

The Hebrew recipe text was written by the model and has not been read by a native speaker.

# Coach (Gemini)

Back to the [project index](main.md). Design: [spec, section 5 "Coach tab"](superpowers/specs/2026-11-22-trainer-app-design.md). Data terms: [compliance, section 5](compliance.md).

## Parts

| File | Role |
|---|---|
| `src/coach/client.ts` | Streams from the Gemini REST API. Key in the `x-goog-api-key` header only. Yields text, proposed actions and friendly errors |
| `src/coach/actions.ts` | The nine function declarations, validation of what the model returns, and one-line descriptions of each action in both languages |
| `src/coach/context.ts` | The system instruction: who the coach is, the medical-advice guard, the safety limits, and the runner's context |
| `src/app/(tabs)/coach.tsx` | The chat. Replies are plain text across the width; proposals are cards with Apply and Dismiss |

30 tests with canned responses cover streaming, malformed function calls, error mapping, the guard text, and that height and weight are absent unless the owner switches sharing on.

## How a change happens

Gemini never changes the plan. It returns a function call, which becomes a proposal card. Apply sends the action to the plan engine's `applyAction`, which checks the safety limits. A refused action shows "Blocked" with the engine's reason. Proposals are sent back to the model on the next turn as bracketed text lines with their outcome.

## Errors and the key (2026-12-05)

The owner reported the coach showing an error. The old client turned every HTTP 400 into "Google rejected the API key", which hid other causes (Google also answers 400 for a request it cannot accept). Now `describeHttpError` shows the friendly line plus Google's own reason and the status code, e.g. "Google could not accept the request. (400: Invalid JSON payload received.)". The key is scrubbed from anything shown. The key is trimmed when saved and again when sent.

**Test key** in Settings calls `models.get` for the chosen model: it checks the key and the model name without using any generation quota, and shows either "The key works with this model." or Google's reason.

**Quota fallback:** on the free tier `gemini-3.8-flash` allows about 20 requests a day (secondary sources, October 2026). When the chosen model answers 429, the client retries once on `FALLBACK_MODEL` (`gemini-3.5-flash-lite`, about 500 a day).

Plan changes still need the owner's Apply (the owner chose to keep this on 2026-12-05).

## The model

Changed on 2026-12-06 after the owner asked for "the strongest free one". From Google's own pages (aistudio.google.com/docs/pricing, /docs/models, /docs/deprecations, read that day):

- `DEFAULT_MODEL` is **`gemini-4-hydrogen`**: free tier, released 2026-11-12, function calling supported. It is the newest and strongest model with a free tier. Gemini 4 Carbon, Neon and Argon and every Pro model are paid only.
- When it answers 429 (free quota used up), or 404 (not open to this key), the client steps down `FALLBACK_MODELS`: `gemini-3.8-flash`, then `gemini-3.5-flash-lite` (the most free requests). A model typed in Settings is stepped down only on quota, never on 404, so a typo still says "unknown model".
- A saved setting equal to the previous default (`gemini-3.8-flash`) is upgraded automatically (`chosenModel`), so the phone moves to Hydrogen without touching Settings.
- Free-tier request limits for text models are not published on the rate-limits page; they are shown per project in AI Studio. Streaming for Hydrogen is not named on its page; `streamGenerateContent` is the general endpoint. **Not tested with a real key.**

## What is sent to Google

Widened on 2026-12-05 at the owner's request ("give it ... access to my running data"): the goal, today's date, phase and week, the sessions of the next **6 weeks** (so it can propose changes further ahead), **every run and strength session so far** (date, kind, distance, time, pace, climb, timed result, effort, note), the **kilometre splits of the 40 most recent runs**, **totals, personal records, the last 12 weeks of km done against planned, and the goal projection**, pace ranges, and food preferences. Height and weight only if "share height and weight with the coach" is on (off by default). Never GPS points, pain flags or the key. The owner chose a free key, on which Google may use this content to improve its products and reviewers may read it.

## Open

The owner raised looking for better free models with an API later. Not started.

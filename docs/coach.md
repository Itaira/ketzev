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

## The model

`DEFAULT_MODEL` is `gemini-3.8-flash`, chosen by the builder from Google's documentation on 2026-11-22. The documentation pages disagreed with each other in places, so the id is **not confirmed against a live key**. It can be changed in Settings without a rebuild.

Google now labels the endpoint used here (`streamGenerateContent`) as legacy and points new work at its Interactions API. It is still documented as supported. Moving over would touch only `client.ts`.

## What is sent to Google

The goal, today's date, phase and week, the next 14 days of sessions, the last 28 days of runs with notes, pace ranges, and food preferences. Height and weight only if "share height and weight with the coach" is on (off by default). Never GPS points, pain flags or the key. The owner chose a free key, on which Google may use this content to improve its products and reviewers may read it.

## Open

The owner raised looking for better free models with an API later. Not started.

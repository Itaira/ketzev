/**
 * Gemini client: direct REST, streaming, function calling. No SDK.
 *
 * Checked against Google's docs on 2026-11-22:
 *  - Models and recommendations: https://aistudio.google.com/docs/models
 *  - Free tier by model:         https://aistudio.google.com/docs/pricing
 *  - generateContent is now marked "legacy" but supported; guide:
 *    https://aistudio.google.com/docs/function-calling.md?generate-content=true
 *  - Streaming reference (alt=sse, systemInstruction, tools, parts[].functionCall):
 *    https://aistudio.google.com/api-reference/generate-content/stream-generate-content.md
 *  - Index and legacy note:      https://aistudio.google.com/llms.txt
 * (ai.google.dev/gemini-api/docs/* redirects to aistudio.google.com/docs/*.)
 *
 * The key goes in the x-goog-api-key header. It is never put in the URL, an error or a log line.
 */
import type { ChatMessage, CoachEvent, Lang, PlanState } from '@/domain/types';

import { describeAction, FUNCTION_DECLARATIONS, parseFunctionCall } from './actions';

/** Newest stable Flash model that the pricing page lists with a free tier. */
export const DEFAULT_MODEL = 'gemini-3.8-flash';

const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models';
const MAX_HISTORY = 20;

interface Content {
  role: 'user' | 'model';
  parts: { text: string }[];
}

export function historyToContents(history: ChatMessage[]): Content[] {
  const recent = history.filter((m) => !m.error).slice(-MAX_HISTORY);
  const out: Content[] = [];
  for (const m of recent) {
    const lines: string[] = [];
    if (m.text.trim()) lines.push(m.text);
    if (m.role === 'coach') {
      for (const p of m.proposals ?? []) {
        const status =
          p.status === 'blocked'
            ? `blocked${p.blockedReason ? `: ${p.blockedReason}` : ''}`
            : p.status === 'pending'
              ? 'not decided yet'
              : p.status;
        lines.push(`[Proposed change: ${p.summary} - ${status}]`);
      }
    }
    if (lines.length === 0) continue;
    const role = m.role === 'coach' ? 'model' : 'user';
    // Gemini wants the conversation to open with the runner.
    if (out.length === 0 && role === 'model') continue;
    out.push({ role, parts: [{ text: lines.join('\n') }] });
  }
  return out;
}

const MSG = {
  en: {
    key: 'Google rejected the API key. Check the key in Settings.',
    forbidden: 'Google refused access with this key. Check that the key is allowed to use the Gemini API.',
    quota: 'The free quota is used up or you are sending too many requests. Wait a little and try again.',
    offline: 'No connection. Check your internet and try again.',
    model: 'Google does not know this model name. Change the model in Settings.',
    http: 'The coach service had a problem. Try again in a moment.',
    unreadable: 'The coach suggested a change that could not be read, so it was ignored.',
    blocked: 'The coach could not answer that.',
  },
  he: {
    key: 'גוגל דחתה את מפתח ה-API. בדוק את המפתח בהגדרות.',
    forbidden: 'גוגל סירבה לגשת עם המפתח הזה. בדוק שהמפתח מורשה להשתמש ב-Gemini API.',
    quota: 'המכסה החינמית נגמרה או ששלחת יותר מדי בקשות. המתן מעט ונסה שוב.',
    offline: 'אין חיבור. בדוק את האינטרנט ונסה שוב.',
    model: 'גוגל לא מכירה את שם המודל הזה. אפשר לשנות את המודל בהגדרות.',
    http: 'לשירות המאמן הייתה תקלה. נסה שוב בעוד רגע.',
    unreadable: 'המאמן הציע שינוי שאי אפשר היה לקרוא, ולכן הוא לא נלקח בחשבון.',
    blocked: 'המאמן לא יכול היה לענות על זה.',
  },
};

function isAbort(e: unknown): boolean {
  return typeof e === 'object' && e !== null && (e as { name?: string }).name === 'AbortError';
}

export async function* sendToCoach(a: {
  apiKey: string;
  model: string;
  system: string;
  history: ChatMessage[];
  state: PlanState;
  lang: Lang;
  fetchImpl?: typeof fetch;
  signal?: AbortSignal;
}): AsyncGenerator<CoachEvent> {
  const { apiKey, system, history, state, lang, signal } = a;
  const m = MSG[lang] ?? MSG.en;
  const doFetch = a.fetchImpl ?? fetch;
  const model = encodeURIComponent(a.model.replace(/^models\//, ''));

  if (signal?.aborted) return;

  const body = {
    systemInstruction: { parts: [{ text: system }] },
    contents: historyToContents(history),
    tools: [{ functionDeclarations: FUNCTION_DECLARATIONS }],
  };

  let res: Awaited<ReturnType<typeof fetch>>;
  try {
    res = await doFetch(`${ENDPOINT}/${model}:streamGenerateContent?alt=sse`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify(body),
      signal,
    });
  } catch (e) {
    if (isAbort(e) || signal?.aborted) return;
    yield { type: 'error', message: m.offline };
    return;
  }

  if (!res.ok) {
    const s = res.status;
    yield {
      type: 'error',
      message: s === 400 ? m.key : s === 401 || s === 403 ? (s === 401 ? m.key : m.forbidden) : s === 429 ? m.quota : s === 404 ? m.model : m.http,
    };
    return;
  }

  const reader = res.body?.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  const events: CoachEvent[] = [];

  /** Turn one SSE line into events. */
  const handleLine = (rawLine: string): void => {
    const line = rawLine.replace(/\r$/, '');
    if (!line.startsWith('data:')) return;
    const data = line.slice(5).trim();
    if (!data || data === '[DONE]') return;
    let json: any;
    try {
      json = JSON.parse(data);
    } catch {
      return;
    }
    if (json?.promptFeedback?.blockReason) events.push({ type: 'error', message: m.blocked });
    const parts = json?.candidates?.[0]?.content?.parts;
    if (!Array.isArray(parts)) return;
    for (const part of parts) {
      if (part?.thought === true) continue;
      if (typeof part?.text === 'string' && part.text.length > 0) {
        events.push({ type: 'text', delta: part.text });
      }
      if (part?.functionCall) {
        const fc = part.functionCall;
        const parsed = parseFunctionCall(String(fc.name ?? ''), fc.args, state);
        if (parsed.ok) {
          events.push({ type: 'action', action: parsed.action, summary: describeAction(parsed.action, state, lang) });
        } else {
          events.push({ type: 'error', message: m.unreadable });
        }
      }
    }
  };

  const drain = function* (): Generator<CoachEvent> {
    while (events.length) yield events.shift() as CoachEvent;
  };

  try {
    if (reader) {
      for (;;) {
        if (signal?.aborted) return;
        const { done, value } = await reader.read();
        if (signal?.aborted) return;
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        let nl: number;
        while ((nl = buffer.indexOf('\n')) >= 0) {
          handleLine(buffer.slice(0, nl));
          buffer = buffer.slice(nl + 1);
        }
        yield* drain();
      }
      buffer += decoder.decode();
    } else {
      buffer = await res.text();
      buffer.split('\n').slice(0, -1).forEach(handleLine);
      buffer = buffer.slice(buffer.lastIndexOf('\n') + 1);
    }
    if (buffer) handleLine(buffer);
    yield* drain();
  } catch (e) {
    if (isAbort(e) || signal?.aborted) return;
    yield* drain();
    yield { type: 'error', message: m.offline };
    return;
  }

  yield { type: 'done' };
}

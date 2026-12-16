import { describe, expect, it } from '@jest/globals';

import type {
  ChatMessage,
  CoachEvent,
  PaceZones,
  PlanState,
  Profile,
  RunRecord,
  ScheduledSession,
  SessionTemplate,
} from '@/domain/types';

import {
  buildSystemInstruction,
  chosenModel,
  DEFAULT_MODEL,
  describeAction,
  parseFunctionCall,
  sendToCoach,
} from './index';

const KEY = 'AIza-SECRET-KEY-123';

function template(kind: SessionTemplate['kind'], km: number): SessionTemplate {
  return { kind, totalKm: km, segments: [], strides: false };
}

function session(id: string, date: string, kind: SessionTemplate['kind'], km: number): ScheduledSession {
  return { id, slot: kind === 'long' ? 'long' : 'short', date, template: template(kind, km), status: 'planned' };
}

function makeState(): PlanState {
  const mk = (index: number, startDate: string, sessions: ScheduledSession[]) => ({
    index,
    startDate,
    template: {
      planWeek: index + 1,
      phase: 1 as const,
      lighter: false,
      long: template('long', 4),
      short: template('easy', 3),
    },
    origin: 'authored' as const,
    sessions,
  });
  return {
    startDate: '2026-11-22',
    profile: { feel: 'moderate', longDay: 0, shortDay: 4 },
    goal: { distanceKm: 10, targetSeconds: 3600 },
    weeks: [
      mk(0, '2026-11-22', [
        session('w01-short', '2026-11-26', 'easy', 3),
        session('w01-long', '2026-11-22', 'long', 4),
      ]),
      mk(1, '2026-11-29', [
        session('w02-short', '2026-12-03', 'easy', 3),
        session('w02-long', '2026-11-29', 'long', 5),
      ]),
    ],
    benchmarks: [],
    pain: { active: false, painFreeRuns: 0, stopped: false },
    paceMultiplier: 1,
    goalReached: false,
    history: [],
  };
}

const zones: PaceZones = {
  predicted10kSeconds: 3700,
  easy: { fast: 400, slow: 430 },
  steady: { fast: 380, slow: 395 },
  tempo: { fast: 360, slow: 370 },
  goal: { fast: 350, slow: 355 },
  fiveK: { fast: 335, slow: 345 },
};

function makeProfile(share: boolean): Profile {
  return {
    heightCm: 183,
    weightKg: 77,
    feel: 'moderate',
    longDay: 0,
    shortDay: 4,
    startTime: '19:00',
    foodPrefs: ['vegetarian'],
    allergies: 'peanuts',
    shareBodyWithCoach: share,
    lang: 'en',
  };
}

const run: RunRecord = {
  id: 'r1',
  startedAt: 0,
  endedAt: 0,
  date: '2026-11-20',
  kind: 'easy',
  distanceM: 3000,
  movingSeconds: 1230,
  avgPaceSecPerKm: 410,
  splits: [],
  effort: 5,
  pain: true,
  note: 'felt fine',
  points: undefined,
} as unknown as RunRecord;

function sse(obj: unknown): string {
  return `data: ${JSON.stringify(obj)}\r\n\r\n`;
}
function textChunk(text: string) {
  return { candidates: [{ content: { role: 'model', parts: [{ text }] } }] };
}
function callChunk(name: string, args: unknown) {
  return { candidates: [{ content: { role: 'model', parts: [{ functionCall: { name, args } }] } }] };
}

interface Call {
  url: string;
  init: RequestInit;
}
function fakeFetch(chunks: string[], status = 200): { impl: typeof fetch; calls: Call[] } {
  const calls: Call[] = [];
  const enc = new TextEncoder();
  const impl = (async (url: string, init: RequestInit) => {
    calls.push({ url: String(url), init });
    let i = 0;
    return {
      ok: status >= 200 && status < 300,
      status,
      body: {
        getReader: () => ({
          read: async () =>
            i < chunks.length ? { done: false, value: enc.encode(chunks[i++]) } : { done: true, value: undefined },
          releaseLock: () => undefined,
          cancel: async () => undefined,
        }),
      },
      text: async () => chunks.join(''),
    };
  }) as unknown as typeof fetch;
  return { impl, calls };
}

const history: ChatMessage[] = [{ id: 'm1', role: 'user', text: 'Can I move Thursday?', at: 1 }];

async function collect(
  impl: typeof fetch,
  extra: Partial<Parameters<typeof sendToCoach>[0]> = {},
): Promise<CoachEvent[]> {
  const out: CoachEvent[] = [];
  for await (const e of sendToCoach({
    apiKey: KEY,
    model: 'test-model',
    system: 'SYS',
    history,
    state: makeState(),
    lang: 'en',
    fetchImpl: impl,
    ...extra,
  })) {
    out.push(e);
  }
  return out;
}

describe('DEFAULT_MODEL', () => {
  it('is the strongest free model (checked on Google\'s pricing page, 2026-12-06)', () => {
    expect(DEFAULT_MODEL).toBe('gemini-4-hydrogen');
  });
});

describe('sendToCoach streaming', () => {
  it('streams text across several chunks then done', async () => {
    const { impl } = fakeFetch([sse(textChunk('Hel')), sse(textChunk('lo ')), sse(textChunk('there'))]);
    const ev = await collect(impl);
    expect(ev.filter((e) => e.type === 'text').map((e) => (e as any).delta).join('')).toBe('Hello there');
    expect(ev[ev.length - 1]).toEqual({ type: 'done' });
  });

  it('tolerates an SSE line split across chunks', async () => {
    const full = sse(textChunk('split ok'));
    const cut = Math.floor(full.length / 2);
    const { impl } = fakeFetch([full.slice(0, cut), full.slice(cut)]);
    const ev = await collect(impl);
    expect(ev).toEqual([{ type: 'text', delta: 'split ok' }, { type: 'done' }]);
  });

  it('works when the whole body arrives in one chunk', async () => {
    const { impl } = fakeFetch([sse(textChunk('a')) + sse(textChunk('b'))]);
    const ev = await collect(impl);
    expect(ev).toEqual([{ type: 'text', delta: 'a' }, { type: 'text', delta: 'b' }, { type: 'done' }]);
  });

  it('works with LF-only line endings and no trailing blank line', async () => {
    const { impl } = fakeFetch([`data: ${JSON.stringify(textChunk('lf'))}\n`]);
    const ev = await collect(impl);
    expect(ev).toEqual([{ type: 'text', delta: 'lf' }, { type: 'done' }]);
  });

  it('yields an action for a valid function call', async () => {
    const { impl } = fakeFetch([
      sse(textChunk('Sure. ')),
      sse(callChunk('move_session', { session_id: 'w01-short', to_date: '2026-11-27' })),
    ]);
    const ev = await collect(impl);
    const action = ev.find((e) => e.type === 'action') as any;
    expect(action.action).toEqual({ type: 'moveSession', sessionId: 'w01-short', toDate: '2026-11-27' });
    expect(action.summary).toContain('27 Nov');
    expect(ev[ev.length - 1]).toEqual({ type: 'done' });
  });

  it('turns an unknown function into an error event and keeps streaming', async () => {
    const { impl } = fakeFetch([sse(callChunk('delete_everything', {})), sse(textChunk('still here'))]);
    const ev = await collect(impl);
    expect(ev[0].type).toBe('error');
    expect((ev[0] as any).message).toMatch(/could not be read/);
    expect(ev.some((e) => e.type === 'text')).toBe(true);
    expect(ev.some((e) => e.type === 'action')).toBe(false);
  });

  it('errors on a call with a missing argument', async () => {
    const { impl } = fakeFetch([sse(callChunk('move_session', { session_id: 'w01-short' }))]);
    const ev = await collect(impl);
    expect(ev[0].type).toBe('error');
    expect(ev.some((e) => e.type === 'action')).toBe(false);
  });

  it('errors on a session id that does not exist', async () => {
    const { impl } = fakeFetch([sse(callChunk('skip_session', { session_id: 'w99-long' }))]);
    const ev = await collect(impl);
    expect(ev[0].type).toBe('error');
    expect((ev[0] as any).message).toMatch(/could not be read/);
  });

  it('ignores thought parts', async () => {
    const { impl } = fakeFetch([
      sse({ candidates: [{ content: { parts: [{ text: 'secret thinking', thought: true }, { text: 'answer' }] } }] }),
    ]);
    const ev = await collect(impl);
    expect(ev).toEqual([{ type: 'text', delta: 'answer' }, { type: 'done' }]);
  });
});

describe('sendToCoach failures', () => {
  it('shows Google\'s own reason for a 400 that is not about the key', async () => {
    const { impl } = fakeFetch(['{"error":{"code":400,"message":"Invalid JSON payload received.","status":"INVALID_ARGUMENT"}}'], 400);
    const ev = await collect(impl);
    expect((ev[0] as any).message).toMatch(/could not accept the request/);
    expect((ev[0] as any).message).toContain('Invalid JSON payload received.');
  });

  it('steps down the free models after a 429', async () => {
    const { impl, calls } = fakeFetch(['{"error":{"message":"Resource exhausted"}}'], 429);
    const ev = await collect(impl, { model: DEFAULT_MODEL });
    expect(calls.map((c) => c.url.split('/models/')[1].split(':')[0])).toEqual(['gemini-4-hydrogen', 'gemini-3.8-flash', 'gemini-3.5-flash-lite']);
    expect(ev).toHaveLength(1);
  });

  it('does not step down a typed model on 404', async () => {
    const { impl, calls } = fakeFetch(['{"error":{"message":"not found"}}'], 404);
    const ev = await collect(impl, { model: 'gemini-typo' });
    expect(calls).toHaveLength(1);
    expect((ev[0] as any).message).toMatch(/model/i);
  });

  it('upgrades a saved previous default to the current default', () => {
    expect(chosenModel('gemini-3.8-flash')).toBe(DEFAULT_MODEL);
    expect(chosenModel(null)).toBe(DEFAULT_MODEL);
    expect(chosenModel('gemini-3.5-flash-lite')).toBe('gemini-3.5-flash-lite');
  });

  it('never shows the key inside Google\'s error text', async () => {
    const { impl } = fakeFetch([`{"error":{"message":"API key not valid: ${KEY}"}}`], 400);
    const ev = await collect(impl);
    expect((ev[0] as any).message).toMatch(/key/i);
    expect(JSON.stringify(ev)).not.toContain(KEY);
  });

  it.each([
    [400, /key/i],
    [403, /key|access|permission/i],
    [429, /quota|limit|too many/i],
    [404, /model/i],
  ])('maps HTTP %i to a friendly error', async (status, re) => {
    const { impl } = fakeFetch([status === 400 ? '{"error":{"message":"API key not valid. Please pass a valid API key."}}' : '{"error":{"message":"bad"}}'], status);
    const ev = await collect(impl);
    expect(ev).toHaveLength(1);
    expect(ev[0].type).toBe('error');
    expect((ev[0] as any).message).toMatch(re);
  });

  it('maps a thrown network error and never leaks the key', async () => {
    const impl = (async () => {
      throw new TypeError(`Network request failed for key=${KEY}`);
    }) as unknown as typeof fetch;
    const ev = await collect(impl);
    expect(ev).toHaveLength(1);
    expect(ev[0].type).toBe('error');
    expect((ev[0] as any).message).toMatch(/connection|network|internet/i);
    expect(JSON.stringify(ev)).not.toContain(KEY);
  });

  it('ends quietly when aborted before the request', async () => {
    const ctl = new AbortController();
    ctl.abort();
    const impl = (async () => {
      const e = new Error('aborted');
      e.name = 'AbortError';
      throw e;
    }) as unknown as typeof fetch;
    expect(await collect(impl, { signal: ctl.signal })).toEqual([]);
  });

  it('ends quietly when aborted mid-stream', async () => {
    const ctl = new AbortController();
    const { impl } = fakeFetch([sse(textChunk('one')), sse(textChunk('two'))]);
    const out: CoachEvent[] = [];
    for await (const e of sendToCoach({
      apiKey: KEY, model: 'm', system: 's', history, state: makeState(), lang: 'en', fetchImpl: impl, signal: ctl.signal,
    })) {
      out.push(e);
      ctl.abort();
    }
    expect(out).toEqual([{ type: 'text', delta: 'one' }]);
  });
});

describe('request shape', () => {
  it('puts the key in a header, not the URL, and sends declarations and system instruction', async () => {
    const { impl, calls } = fakeFetch([sse(textChunk('x'))]);
    await collect(impl, { system: 'THE SYSTEM TEXT' });
    const { url, init } = calls[0];
    expect(url).toContain('/models/test-model:streamGenerateContent');
    expect(url).toContain('alt=sse');
    expect(url).not.toContain(KEY);
    expect((init.headers as Record<string, string>)['x-goog-api-key']).toBe(KEY);
    expect(init.method).toBe('POST');
    const body = JSON.parse(init.body as string);
    expect(body.systemInstruction.parts[0].text).toBe('THE SYSTEM TEXT');
    const names = body.tools[0].functionDeclarations.map((d: any) => d.name).sort();
    expect(names).toEqual(
      [
        'bring_time_trial_forward',
        'change_session',
        'insert_lighter_week',
        'move_session',
        'repeat_week',
        'save_recipe',
        'set_goal_time',
        'set_run_weekdays',
        'skip_session',
      ].sort(),
    );
    expect(body.contents[0]).toEqual({ role: 'user', parts: [{ text: 'Can I move Thursday?' }] });
    expect(JSON.stringify(body)).not.toContain(KEY);
  });

  it('truncates history to the last 20 messages', async () => {
    const msgs: ChatMessage[] = Array.from({ length: 30 }, (_, i) => ({
      id: `m${i}`,
      role: i % 2 === 0 ? 'user' : 'coach',
      text: `msg-${i}`,
      at: i,
    }));
    const { impl, calls } = fakeFetch([sse(textChunk('x'))]);
    await collect(impl, { history: msgs });
    const body = JSON.parse(calls[0].init.body as string);
    expect(body.contents.length).toBeLessThanOrEqual(20);
    const all = JSON.stringify(body.contents);
    expect(all).toContain('msg-29');
    expect(all).not.toContain('msg-9"');
    expect(all).not.toContain('msg-0"');
    expect(body.contents[0].role).toBe('user');
    expect(body.contents.map((c: any) => c.role)).toEqual(
      body.contents.map((_: any, i: number) => (i % 2 === 0 ? 'user' : 'model')),
    );
  });

  it('tells the model what happened to its proposals', async () => {
    const msgs: ChatMessage[] = [
      { id: 'a', role: 'user', text: 'plan?', at: 1 },
      {
        id: 'b',
        role: 'coach',
        text: 'Try this.',
        at: 2,
        proposals: [
          { id: 'p1', action: { type: 'skipSession', sessionId: 'w01-short' }, status: 'applied', summary: 'Skip Thursday run' },
          { id: 'p2', action: { type: 'skipSession', sessionId: 'w01-long' }, status: 'blocked', summary: 'Skip long run', blockedReason: 'too many skips' },
          { id: 'p3', action: { type: 'skipSession', sessionId: 'w02-long' }, status: 'dismissed', summary: 'Skip next long' },
        ],
      },
      { id: 'c', role: 'user', text: 'thanks', at: 3 },
    ];
    const { impl, calls } = fakeFetch([sse(textChunk('x'))]);
    await collect(impl, { history: msgs });
    const body = JSON.parse(calls[0].init.body as string);
    expect(body.contents[1].role).toBe('model');
    const text = body.contents[1].parts.map((p: any) => p.text).join('\n');
    expect(text).toContain('Try this.');
    expect(text).toMatch(/\[[^\]]*Skip Thursday run[^\]]*applied[^\]]*\]/);
    expect(text).toMatch(/\[[^\]]*Skip long run[^\]]*blocked[^\]]*too many skips[^\]]*\]/);
    expect(text).toMatch(/\[[^\]]*Skip next long[^\]]*dismissed[^\]]*\]/);
  });
});

describe('buildSystemInstruction', () => {
  const base = { state: makeState(), runs: [run], zones, today: '2026-11-24', lang: 'en' as const };

  it('omits height and weight unless shareBodyWithCoach', () => {
    const off = buildSystemInstruction({ ...base, profile: makeProfile(false) });
    expect(off).not.toContain('183');
    expect(off).not.toMatch(/\b77\b/);
    const on = buildSystemInstruction({ ...base, profile: makeProfile(true) });
    expect(on).toContain('183');
    expect(on).toMatch(/\b77\b/);
  });

  it('contains the guard and the safety limits', () => {
    const s = buildSystemInstruction({ ...base, profile: makeProfile(false) });
    expect(s).toMatch(/not a doctor/i);
    expect(s).toMatch(/pain|injur/i);
    expect(s).toMatch(/professional/i);
    expect(s).toMatch(/never .*diagnos|no diagnos/i);
    expect(s).toContain('never more than 1 km longer than the longest run of the previous four weeks');
    expect(s).toContain('No runs on consecutive days');
    expect(s).toMatch(/finish date/i);
  });

  it('includes context: sessions with ids, runs, paces, food, never the pain flag', () => {
    const s = buildSystemInstruction({ ...base, profile: makeProfile(false) });
    expect(s).toContain('2026-11-24');
    expect(s).toContain('w01-short');
    expect(s).toContain('2026-11-26');
    expect(s).toContain('felt fine');
    expect(s).toContain('6:50'); // 410 s/km
    expect(s).toContain('6:40'); // easy fast
    expect(s).toContain('peanuts');
    expect(s).toContain('vegetarian');
    expect(s).not.toMatch(/pain: ?true|painFlag/i);
    expect(s).not.toContain(KEY);
  });

  it('includes every run with splits, climb, strength sessions and records', async () => {
    const old = { ...run, id: 'old', date: '2026-09-01', note: 'ancient-note', ascentM: 24, descentM: 22, splits: [{ km: 1, seconds: 431 }, { km: 2, seconds: 425 }] };
    const lift = { ...run, id: 'lift', kind: 'strength' as const, date: '2026-09-02', distanceM: 0, movingSeconds: 720, splits: [] };
    const s = buildSystemInstruction({ ...base, runs: [old, lift], profile: makeProfile(false) });
    expect(s).toContain('ancient-note');
    expect(s).toContain('km 1 7:11, km 2 7:05');
    expect(s).toContain('climb +24 m / -22 m');
    expect(s).toContain('2026-09-02, strength session, 12 min');
    expect(s).toMatch(/Records: longest run/);
  });
});

describe('parseFunctionCall', () => {
  const st = makeState();
  it('parses each valid function', () => {
    expect(parseFunctionCall('skip_session', { session_id: 'w01-long' }, st)).toEqual({
      ok: true,
      action: { type: 'skipSession', sessionId: 'w01-long' },
    });
    expect(parseFunctionCall('repeat_week', { week_index: 1 }, st)).toEqual({ ok: true, action: { type: 'repeatWeek', weekIndex: 1 } });
    expect(parseFunctionCall('insert_lighter_week', { before_week_index: 1 }, st)).toEqual({
      ok: true,
      action: { type: 'insertLighterWeek', beforeWeekIndex: 1 },
    });
    expect(parseFunctionCall('change_session', { session_id: 'w01-short', total_km: 4 }, st)).toEqual({
      ok: true,
      action: { type: 'changeSession', sessionId: 'w01-short', totalKm: 4 },
    });
    expect(parseFunctionCall('change_session', { session_id: 'w01-short', make_easy: true }, st)).toEqual({
      ok: true,
      action: { type: 'changeSession', sessionId: 'w01-short', makeEasy: true },
    });
    expect(parseFunctionCall('set_run_weekdays', { long_day: 6, short_day: 3 }, st)).toEqual({
      ok: true,
      action: { type: 'setRunWeekdays', longDay: 6, shortDay: 3 },
    });
    expect(parseFunctionCall('set_goal_time', { target_seconds: 3500 }, st)).toEqual({
      ok: true,
      action: { type: 'setGoalTime', targetSeconds: 3500 },
    });
    expect(parseFunctionCall('bring_time_trial_forward', undefined, st)).toEqual({
      ok: true,
      action: { type: 'bringTimeTrialForward' },
    });
  });

  it('rejects bad input without throwing', () => {
    const bad: [string, unknown][] = [
      ['nope', {}],
      ['move_session', null],
      ['move_session', { session_id: 5, to_date: '2026-11-27' }],
      ['move_session', { session_id: 'w01-short', to_date: 'tomorrow' }],
      ['move_session', { session_id: 'zzz', to_date: '2026-11-27' }],
      ['repeat_week', { week_index: 7 }],
      ['repeat_week', { week_index: '1' }],
      ['repeat_week', { week_index: 1.5 }],
      ['insert_lighter_week', { before_week_index: -1 }],
      ['change_session', { session_id: 'w01-short' }],
      ['set_run_weekdays', { long_day: 9, short_day: 1 }],
      ['set_run_weekdays', { long_day: 2, short_day: 2 }],
      ['set_goal_time', { target_seconds: 'fast' }],
      ['save_recipe', { title: 'x' }],
    ];
    for (const [n, a] of bad) {
      const r = parseFunctionCall(n, a, st);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.reason.length).toBeGreaterThan(0);
    }
  });

  it('builds a recipe with same text in en and he, fromCoach and an id', () => {
    const r = parseFunctionCall(
      'save_recipe',
      { title: 'Oats', why: 'Slow carbs', slot: 'preRun', minutes: 10, ingredients: ['oats', 'milk'], steps: ['mix'], tags: ['vegetarian'] },
      st,
    );
    expect(r.ok).toBe(true);
    if (r.ok && r.action.type === 'saveRecipe') {
      const rec = r.action.recipe;
      expect(rec.title).toEqual({ en: 'Oats', he: 'Oats' });
      expect(rec.ingredients).toEqual({ en: ['oats', 'milk'], he: ['oats', 'milk'] });
      expect(rec.fromCoach).toBe(true);
      expect(rec.id).toBeTruthy();
      expect(rec.slot).toBe('preRun');
      expect(rec.minutes).toBe(10);
    }
  });

  it('rejects a recipe with a bad slot or tag', () => {
    const args = { title: 'a', why: 'b', slot: 'dinner', minutes: 5, ingredients: [], steps: [], tags: [] };
    expect(parseFunctionCall('save_recipe', args, st).ok).toBe(false);
    expect(parseFunctionCall('save_recipe', { ...args, slot: 'quick', tags: ['keto'] }, st).ok).toBe(false);
  });
});

describe('describeAction', () => {
  const st = makeState();
  it('describes a move in English with real dates and distances', () => {
    expect(describeAction({ type: 'moveSession', sessionId: 'w01-short', toDate: '2026-11-27' }, st, 'en')).toBe(
      "Move Thursday's 3 km easy run to Friday 27 Nov",
    );
  });
  it('describes a move in Hebrew with digits', () => {
    const s = describeAction({ type: 'moveSession', sessionId: 'w01-short', toDate: '2026-11-27' }, st, 'he');
    expect(s).toMatch(/[֐-׿]/);
    expect(s).toContain('27');
    expect(s).toContain('3');
    expect(s).toContain('שישי');
    expect(s).toContain('חמישי');
  });
  it('describes the other actions in both languages', () => {
    const actions = [
      { type: 'skipSession', sessionId: 'w01-long' },
      { type: 'repeatWeek', weekIndex: 1 },
      { type: 'insertLighterWeek', beforeWeekIndex: 1 },
      { type: 'changeSession', sessionId: 'w01-short', totalKm: 4 },
      { type: 'changeSession', sessionId: 'w01-short', makeEasy: true },
      { type: 'setRunWeekdays', longDay: 6, shortDay: 3 },
      { type: 'setGoalTime', targetSeconds: 3500 },
      { type: 'bringTimeTrialForward' },
    ] as const;
    for (const a of actions) {
      expect(describeAction(a, st, 'en').length).toBeGreaterThan(5);
      expect(describeAction(a, st, 'he')).toMatch(/[֐-׿]/);
    }
    expect(describeAction({ type: 'setGoalTime', targetSeconds: 3500 }, st, 'en')).toContain('58:20');
    expect(describeAction({ type: 'skipSession', sessionId: 'w01-long' }, st, 'en')).toContain('4 km');
  });
});

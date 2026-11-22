import { describe, expect, it } from '@jest/globals';
import type { FoodTag, PaceZones, Profile, RecipeSlot, ScheduledSession, SessionKind, SessionTemplate } from '@/domain/types';
import { estimateMinutes, fuelFor, RECIPES, recipesFor } from './index';

const zones: PaceZones = {
  predicted10kSeconds: 3600,
  easy: { fast: 360, slow: 420 },
  steady: { fast: 340, slow: 360 },
  tempo: { fast: 320, slow: 340 },
  goal: { fast: 355, slow: 365 },
  fiveK: { fast: 300, slow: 310 },
};

const profile = (over: Partial<Profile> = {}): Profile => ({
  heightCm: 174,
  weightKg: 68,
  feel: 'moderate',
  longDay: 0,
  shortDay: 4,
  startTime: '19:00',
  foodPrefs: [],
  allergies: '',
  shareBodyWithCoach: false,
  lang: 'en',
  ...over,
});

function template(kind: SessionKind, km: number, zone: 'easy' | 'timed' | 'veryEasy' = 'easy'): SessionTemplate {
  return {
    kind,
    totalKm: km,
    segments: km === 0 ? [] : [{ kind: zone === 'timed' ? 'timed' : 'easy', zone, distanceM: km * 1000 }],
    strides: false,
  };
}

function session(kind: SessionKind, km: number): ScheduledSession {
  return { id: 'w01-long', slot: 'long', date: '2026-11-22', template: template(kind, km), status: 'planned' };
}

const ALL_TEXT = (a: { short: string; title: string; lines: string[] }) => [a.short, a.title, ...a.lines].join('\n');

describe('estimateMinutes', () => {
  it('uses the midpoint of the zone pace', () => {
    // 5 km at easy midpoint 390 s/km = 1950 s
    expect(estimateMinutes(template('easy', 5), zones)).toBeCloseTo(32.5, 5);
  });

  it('uses the slow end of easy for veryEasy', () => {
    expect(estimateMinutes(template('easy', 5, 'veryEasy'), zones)).toBeCloseTo((5 * 420) / 60, 5);
  });

  it('uses the tempo midpoint for timed', () => {
    expect(estimateMinutes(template('benchmark', 5, 'timed'), zones)).toBeCloseTo((5 * 330) / 60, 5);
  });

  it('handles goal and fiveK zones and sums segments', () => {
    const t: SessionTemplate = {
      kind: 'quality',
      totalKm: 3,
      strides: false,
      segments: [
        { kind: 'rep', zone: 'goal', distanceM: 1000 },
        { kind: 'rep', zone: 'fiveK', distanceM: 2000 },
      ],
    };
    expect(estimateMinutes(t, zones)).toBeCloseTo((360 + 2 * 305) / 60, 5);
  });

  it('is 0 for a session with no segments', () => {
    expect(estimateMinutes(template('strength', 0), zones)).toBe(0);
  });
});

describe('fuelFor evening run (68 kg)', () => {
  const advice = fuelFor({ today: session('easy', 6), tomorrow: null, profile: profile(), zones, lang: 'en' });
  const text = ALL_TEXT(advice);

  it('names a clock time 60 minutes before the usual start in short', () => {
    expect(advice.short).toBe('Eat: banana or toast, by 18:00');
  });

  it('follows the clock for other start times, past midnight arithmetic included', () => {
    const a = fuelFor({ today: session('easy', 6), tomorrow: null, profile: profile({ startTime: '20:30' }), zones, lang: 'en' });
    expect(a.short).toContain('19:30');
    const b = fuelFor({ today: session('easy', 6), tomorrow: null, profile: profile({ startTime: '00:30' }), zones, lang: 'en' });
    expect(b.short).toContain('23:30');
  });

  it('states the amounts the spec gives for 68 kg', () => {
    expect(text).toContain('30–60 g');
    expect(text).toContain('350–500 ml');
    expect(text).toContain('20–25 g');
    expect(text).toContain('55–70 g');
    expect(text).toMatch(/60.{1,6}90 minutes/);
  });

  it('under 60 minutes says water only, with no carbohydrate-per-hour advice', () => {
    expect(text).toMatch(/water only/i);
    expect(text).not.toMatch(/30 g carbohydrate per hour/i);
  });

  it('offers recipe slots', () => {
    expect(advice.slots).toEqual(expect.arrayContaining(['preRun', 'recovery']));
  });

  it('scales amounts with weight', () => {
    const heavy = ALL_TEXT(fuelFor({ today: session('easy', 6), tomorrow: null, profile: profile({ weightKg: 90 }), zones, lang: 'en' }));
    expect(heavy).not.toContain('30–60 g');
    expect(heavy).toContain('40–80 g');
    expect(heavy).toContain('25–30 g');
  });

  it('has no calorie targets', () => {
    expect(text).not.toMatch(/kcal|calorie/i);
  });
});

describe('fuelFor long run past 75 minutes', () => {
  it('offers 30 g carbohydrate per hour as optional', () => {
    // 12 km at 390 s/km = 78 min
    const a = fuelFor({ today: session('long', 12), tomorrow: null, profile: profile(), zones, lang: 'en' });
    expect(estimateMinutes(session('long', 12).template, zones)).toBeGreaterThan(75);
    expect(ALL_TEXT(a)).toMatch(/30 g carbohydrate per hour/i);
    expect(ALL_TEXT(a)).toMatch(/optional/i);
  });

  it('a 60 to 75 minute run gets neither water-only nor the hourly carbohydrate', () => {
    // 10 km at 390 = 65 min
    const t = ALL_TEXT(fuelFor({ today: session('long', 10), tomorrow: null, profile: profile(), zones, lang: 'en' }));
    expect(t).not.toMatch(/water only/i);
    expect(t).not.toMatch(/30 g carbohydrate per hour/i);
  });
});

describe('fuelFor benchmark and time trial days', () => {
  for (const kind of ['benchmark', 'timeTrial'] as const) {
    it(`${kind}: familiar food, main meal 2 to 3 hours before, low fibre and fat`, () => {
      const a = fuelFor({ today: session(kind, 5), tomorrow: null, profile: profile(), zones, lang: 'en' });
      const t = ALL_TEXT(a);
      expect(t).toMatch(/familiar/i);
      expect(t).toMatch(/2.{1,3}3 hours/);
      expect(t).toMatch(/fibre/i);
      expect(t).toMatch(/fat/i);
      expect(a.short).toMatch(/16:00/);
      expect(a.short).toMatch(/17:00/);
    });
  }
});

describe('fuelFor tomorrow and rest days', () => {
  it('a run tomorrow suggests an ordinary evening meal with carbohydrate', () => {
    const a = fuelFor({ today: null, tomorrow: session('easy', 5), profile: profile(), zones, lang: 'en' });
    expect(a.short.length).toBeGreaterThan(0);
    expect(ALL_TEXT(a)).toMatch(/tomorrow/i);
    expect(ALL_TEXT(a)).toMatch(/carbohydrate/i);
  });

  it('a benchmark tomorrow mentions familiar food', () => {
    const a = fuelFor({ today: null, tomorrow: session('benchmark', 5), profile: profile(), zones, lang: 'en' });
    expect(ALL_TEXT(a)).toMatch(/familiar/i);
  });

  it('a rest day gives balanced eating and the daily protein guide at 68 kg', () => {
    const a = fuelFor({ today: null, tomorrow: null, profile: profile(), zones, lang: 'en' });
    expect(ALL_TEXT(a)).toContain('80–110 g');
    expect(ALL_TEXT(a)).toMatch(/balanced/i);
    expect(a.slots).toContain('restDay');
  });

  it('a strength day or a skipped session counts as a day without a run', () => {
    const strength = fuelFor({ today: session('strength', 0), tomorrow: null, profile: profile(), zones, lang: 'en' });
    expect(ALL_TEXT(strength)).toContain('80–110 g');
    const skipped: ScheduledSession = { ...session('easy', 5), status: 'skipped' };
    expect(ALL_TEXT(fuelFor({ today: skipped, tomorrow: null, profile: profile(), zones, lang: 'en' }))).toContain('80–110 g');
  });

  it('never says calories or makes medical claims', () => {
    for (const today of [null, session('easy', 5), session('benchmark', 5)]) {
      const t = ALL_TEXT(fuelFor({ today, tomorrow: session('easy', 5), profile: profile(), zones, lang: 'en' }));
      expect(t).not.toMatch(/kcal|calorie|cure|prevent|treat |disease/i);
    }
  });
});

describe('fuelFor languages', () => {
  const cases: [string, ScheduledSession | null, ScheduledSession | null][] = [
    ['evening run', session('easy', 6), null],
    ['long run', session('long', 12), null],
    ['benchmark', session('benchmark', 5), null],
    ['run tomorrow', null, session('easy', 5)],
    ['rest day', null, null],
  ];
  for (const [name, today, tomorrow] of cases) {
    for (const lang of ['en', 'he'] as const) {
      it(`${name} in ${lang} returns non-empty finished text`, () => {
        const a = fuelFor({ today, tomorrow, profile: profile(), zones, lang });
        expect(a.short.trim()).not.toBe('');
        expect(a.title.trim()).not.toBe('');
        expect(a.lines.length).toBeGreaterThan(1);
        for (const l of a.lines) expect(l.trim()).not.toBe('');
        expect(ALL_TEXT(a)).not.toMatch(/undefined|NaN|\{|\}/);
        if (lang === 'he') expect(ALL_TEXT(a)).toMatch(/[֐-׿]/);
        else expect(a.title).not.toMatch(/[֐-׿]/);
      });
    }
  }

  it('Hebrew evening run carries the clock time and the amounts', () => {
    const a = fuelFor({ today: session('easy', 6), tomorrow: null, profile: profile(), zones, lang: 'he' });
    expect(a.short).toContain('18:00');
    expect(ALL_TEXT(a)).toContain('30–60');
    expect(ALL_TEXT(a)).toContain('350–500');
  });
});

describe('RECIPES', () => {
  const slots: RecipeSlot[] = ['preRun', 'recovery', 'breakfast', 'restDay', 'quick'];

  it('has about 30 recipes across all five slots', () => {
    expect(RECIPES.length).toBeGreaterThanOrEqual(28);
    expect(RECIPES.length).toBeLessThanOrEqual(36);
    for (const s of slots) expect(RECIPES.filter((r) => r.slot === s).length).toBeGreaterThanOrEqual(5);
  });

  it('has unique ids', () => {
    expect(new Set(RECIPES.map((r) => r.id)).size).toBe(RECIPES.length);
  });

  it.each(RECIPES.map((r) => [r.id, r] as const))('%s is complete in both languages', (_id, r) => {
    for (const lang of ['en', 'he'] as const) {
      expect(r.title[lang].trim()).not.toBe('');
      expect(r.why[lang].trim()).not.toBe('');
      expect(r.ingredients[lang].every((x) => x.trim() !== '')).toBe(true);
      expect(r.steps[lang].every((x) => x.trim() !== '')).toBe(true);
    }
    expect(r.title.he).toMatch(/[֐-׿]/);
    expect(r.why.he).toMatch(/[֐-׿]/);
    expect(r.ingredients.he.length).toBe(r.ingredients.en.length);
    expect(r.steps.he.length).toBe(r.steps.en.length);
    expect(r.steps.en.length).toBeGreaterThanOrEqual(2);
    expect(r.steps.en.length).toBeLessThanOrEqual(6);
    expect(r.ingredients.en.length).toBeGreaterThanOrEqual(2);
    expect(r.minutes).toBeGreaterThan(0);
    expect(r.fromCoach).toBeUndefined();
  });

  it('keeps tags honest: vegan implies vegetarian and dairyFree, and no obvious breaking ingredient', () => {
    const breaks: Record<FoodTag, RegExp> = {
      vegan: /\b(egg|eggs|milk|yogurt|yoghurt|cheese|cottage|labneh|butter|honey|chicken|tuna|salmon|fish|beef|meat)\b/i,
      vegetarian: /\b(chicken|tuna|salmon|fish|beef|meat|turkey)\b/i,
      dairyFree: /\b(milk|yogurt|yoghurt|cheese|cottage|labneh|butter|cream)\b/i,
      glutenFree: /\b(bread|toast|pita|pasta|noodles|oats|couscous|soy sauce|granola|wheat|flour|bulgur)\b/i,
    };
    for (const r of RECIPES) {
      if (r.tags.includes('vegan')) {
        expect(r.tags).toEqual(expect.arrayContaining(['vegetarian', 'dairyFree']));
      }
      const text = r.ingredients.en.join(' | ');
      for (const tag of r.tags) {
        expect({ id: r.id, tag, hit: text.match(breaks[tag])?.[0] }).toEqual({ id: r.id, tag, hit: undefined });
      }
    }
  });

  it('every tag is used at least a few times', () => {
    for (const tag of ['vegetarian', 'vegan', 'dairyFree', 'glutenFree'] as FoodTag[]) {
      expect(RECIPES.filter((r) => r.tags.includes(tag)).length).toBeGreaterThanOrEqual(4);
    }
  });
});

describe('recipesFor', () => {
  it('returns only the slot', () => {
    const out = recipesFor('breakfast', []);
    expect(out.length).toBeGreaterThan(0);
    expect(out.every((r) => r.slot === 'breakfast')).toBe(true);
  });

  it('requires every preference tag', () => {
    const out = recipesFor('recovery', ['vegan', 'glutenFree']);
    expect(out.length).toBeGreaterThan(0);
    for (const r of out) {
      expect(r.tags).toEqual(expect.arrayContaining(['vegan', 'glutenFree']));
    }
    expect(out.length).toBeLessThan(recipesFor('recovery', []).length);
  });

  it('puts the library first, then extra recipes that match', () => {
    const base = RECIPES.find((r) => r.slot === 'quick' && r.tags.includes('vegan'))!;
    const extraOk = { ...base, id: 'coach-1', fromCoach: true };
    const extraWrongSlot = { ...base, id: 'coach-2', slot: 'restDay' as const };
    const extraWrongTag = { ...base, id: 'coach-3', tags: [] as FoodTag[] };
    const out = recipesFor('quick', ['vegan'], [extraOk, extraWrongSlot, extraWrongTag]);
    const ids = out.map((r) => r.id);
    expect(ids[ids.length - 1]).toBe('coach-1');
    expect(ids).not.toContain('coach-2');
    expect(ids).not.toContain('coach-3');
    expect(ids.indexOf(base.id)).toBeLessThan(ids.indexOf('coach-1'));
  });
});

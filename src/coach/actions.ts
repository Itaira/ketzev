import type {
  CoachAction,
  FoodTag,
  Lang,
  PlanState,
  Recipe,
  RecipeSlot,
  ScheduledSession,
  SessionKind,
} from '@/domain/types';

import { dayOfMonth, fmtKm, fmtPace, isValidDate, monthIndex, weekday } from './dates';

// ───────────────────────── Function declarations ─────────────────────────

type Schema = { type: string; description?: string; items?: Schema; enum?: string[] };

const str = (description: string): Schema => ({ type: 'string', description });
const int = (description: string): Schema => ({ type: 'integer', description });

const RECIPE_SLOTS: RecipeSlot[] = ['preRun', 'recovery', 'breakfast', 'restDay', 'quick'];
const FOOD_TAGS: FoodTag[] = ['vegetarian', 'vegan', 'dairyFree', 'glutenFree'];

export const FUNCTION_DECLARATIONS = [
  {
    name: 'move_session',
    description: 'Move one planned session to another date within the same week.',
    parameters: {
      type: 'object',
      properties: {
        session_id: str('Id of the session, from the context list.'),
        to_date: str('New date, YYYY-MM-DD.'),
      },
      required: ['session_id', 'to_date'],
    },
  },
  {
    name: 'skip_session',
    description: 'Skip one planned session.',
    parameters: {
      type: 'object',
      properties: { session_id: str('Id of the session, from the context list.') },
      required: ['session_id'],
    },
  },
  {
    name: 'repeat_week',
    description: 'Repeat a whole week of the plan once more.',
    parameters: {
      type: 'object',
      properties: { week_index: int('0-based calendar week index.') },
      required: ['week_index'],
    },
  },
  {
    name: 'insert_lighter_week',
    description: 'Insert a lighter recovery week before the given week.',
    parameters: {
      type: 'object',
      properties: { before_week_index: int('0-based calendar week index to insert before.') },
      required: ['before_week_index'],
    },
  },
  {
    name: 'change_session',
    description: "Change a session's distance and/or make it an easy run. Give at least one of total_km or make_easy.",
    parameters: {
      type: 'object',
      properties: {
        session_id: str('Id of the session, from the context list.'),
        total_km: { type: 'number', description: 'New total distance in km.' },
        make_easy: { type: 'boolean', description: 'True to turn the session into a plain easy run.' },
      },
      required: ['session_id'],
    },
  },
  {
    name: 'set_run_weekdays',
    description: 'Change which weekdays are used for the long run and the short run.',
    parameters: {
      type: 'object',
      properties: {
        long_day: int('Weekday of the long run, 0 = Sunday … 6 = Saturday.'),
        short_day: int('Weekday of the short run, 0 = Sunday … 6 = Saturday.'),
      },
      required: ['long_day', 'short_day'],
    },
  },
  {
    name: 'set_goal_time',
    description: 'Change the 10 km goal time.',
    parameters: {
      type: 'object',
      properties: { target_seconds: int('Goal time for 10 km in seconds, e.g. 3600 for 60:00.') },
      required: ['target_seconds'],
    },
  },
  {
    name: 'bring_time_trial_forward',
    description: 'Bring the 10 km time trial forward when the runner is ready earlier.',
    parameters: { type: 'object', properties: {} },
  },
  {
    name: 'save_recipe',
    description: 'Save a recipe idea to the runner’s recipe list.',
    parameters: {
      type: 'object',
      properties: {
        title: str('Recipe title.'),
        why: str('One sentence on why it suits a runner.'),
        slot: { type: 'string', description: 'When it is eaten.', enum: RECIPE_SLOTS },
        minutes: int('Preparation time in minutes.'),
        ingredients: { type: 'array', description: 'Ingredients with quantities.', items: { type: 'string' } },
        steps: { type: 'array', description: 'Preparation steps.', items: { type: 'string' } },
        tags: {
          type: 'array',
          description: 'Diet tags the recipe satisfies; may be empty.',
          items: { type: 'string', enum: FOOD_TAGS },
        },
      },
      required: ['title', 'why', 'slot', 'minutes', 'ingredients', 'steps', 'tags'],
    },
  },
];

// ───────────────────────── Parsing ─────────────────────────

type Parsed = { ok: true; action: CoachAction } | { ok: false; reason: string };
const fail = (reason: string): Parsed => ({ ok: false, reason });

export function findSession(state: PlanState, id: string): ScheduledSession | undefined {
  for (const w of state.weeks) {
    const s = w.sessions.find((x) => x.id === id);
    if (s) return s;
  }
  return undefined;
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0;
const isInt = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isStrArr = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string');

function weekExists(state: PlanState, index: number): boolean {
  return state.weeks.some((w) => w.index === index);
}

let idCounter = 0;
function newRecipeId(): string {
  idCounter += 1;
  return `coach-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}${idCounter}`;
}

export function parseFunctionCall(name: string, args: unknown, state: PlanState): Parsed {
  const a: Record<string, unknown> = isObj(args) ? args : {};
  const needArgs = name !== 'bring_time_trial_forward';
  if (needArgs && !isObj(args)) return fail(`"${name}" needs arguments`);

  switch (name) {
    case 'move_session': {
      if (!isStr(a.session_id)) return fail('session_id missing or not text');
      if (typeof a.to_date !== 'string' || !isValidDate(a.to_date)) return fail('to_date missing or not YYYY-MM-DD');
      if (!findSession(state, a.session_id)) return fail(`no session with id ${a.session_id}`);
      return { ok: true, action: { type: 'moveSession', sessionId: a.session_id, toDate: a.to_date } };
    }
    case 'skip_session': {
      if (!isStr(a.session_id)) return fail('session_id missing or not text');
      if (!findSession(state, a.session_id)) return fail(`no session with id ${a.session_id}`);
      return { ok: true, action: { type: 'skipSession', sessionId: a.session_id } };
    }
    case 'repeat_week': {
      if (!isInt(a.week_index)) return fail('week_index missing or not a whole number');
      if (!weekExists(state, a.week_index)) return fail(`week_index ${a.week_index} is out of range`);
      return { ok: true, action: { type: 'repeatWeek', weekIndex: a.week_index } };
    }
    case 'insert_lighter_week': {
      if (!isInt(a.before_week_index)) return fail('before_week_index missing or not a whole number');
      if (!weekExists(state, a.before_week_index)) return fail(`before_week_index ${a.before_week_index} is out of range`);
      return { ok: true, action: { type: 'insertLighterWeek', beforeWeekIndex: a.before_week_index } };
    }
    case 'change_session': {
      if (!isStr(a.session_id)) return fail('session_id missing or not text');
      if (!findSession(state, a.session_id)) return fail(`no session with id ${a.session_id}`);
      const action: CoachAction = { type: 'changeSession', sessionId: a.session_id };
      if (a.total_km !== undefined) {
        if (!isNum(a.total_km) || a.total_km <= 0 || a.total_km > 100) return fail('total_km must be a positive number');
        action.totalKm = a.total_km;
      }
      if (a.make_easy !== undefined) {
        if (typeof a.make_easy !== 'boolean') return fail('make_easy must be true or false');
        action.makeEasy = a.make_easy;
      }
      if (action.totalKm === undefined && action.makeEasy === undefined) return fail('give total_km or make_easy');
      return { ok: true, action };
    }
    case 'set_run_weekdays': {
      const { long_day: l, short_day: s } = a;
      if (!isInt(l) || l < 0 || l > 6) return fail('long_day must be a whole number 0 to 6');
      if (!isInt(s) || s < 0 || s > 6) return fail('short_day must be a whole number 0 to 6');
      if (l === s) return fail('long_day and short_day must differ');
      return { ok: true, action: { type: 'setRunWeekdays', longDay: l, shortDay: s } };
    }
    case 'set_goal_time': {
      const t = a.target_seconds;
      if (!isNum(t)) return fail('target_seconds missing or not a number');
      if (t < 1500 || t > 7200) return fail('target_seconds is outside 25:00 to 120:00');
      return { ok: true, action: { type: 'setGoalTime', targetSeconds: Math.round(t) } };
    }
    case 'bring_time_trial_forward':
      return { ok: true, action: { type: 'bringTimeTrialForward' } };
    case 'save_recipe': {
      if (!isStr(a.title)) return fail('title missing');
      if (!isStr(a.why)) return fail('why missing');
      if (typeof a.slot !== 'string' || !RECIPE_SLOTS.includes(a.slot as RecipeSlot)) return fail('slot is not a known recipe slot');
      if (!isNum(a.minutes) || a.minutes <= 0) return fail('minutes must be a positive number');
      if (!isStrArr(a.ingredients)) return fail('ingredients must be a list of text');
      if (!isStrArr(a.steps)) return fail('steps must be a list of text');
      if (!isStrArr(a.tags) || !a.tags.every((t) => FOOD_TAGS.includes(t as FoodTag))) return fail('tags must be a list of known diet tags');
      const recipe: Recipe = {
        id: newRecipeId(),
        slot: a.slot as RecipeSlot,
        tags: a.tags as FoodTag[],
        minutes: a.minutes,
        title: { en: a.title, he: a.title },
        why: { en: a.why, he: a.why },
        ingredients: { en: [...a.ingredients], he: [...a.ingredients] },
        steps: { en: [...a.steps], he: [...a.steps] },
        fromCoach: true,
      };
      return { ok: true, action: { type: 'saveRecipe', recipe } };
    }
    default:
      return fail(`unknown function ${name}`);
  }
}

// ───────────────────────── Describing ─────────────────────────

const DAYS = {
  en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
  he: ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'],
};
const MONTHS = {
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  he: ['בינואר', 'בפברואר', 'במרץ', 'באפריל', 'במאי', 'ביוני', 'ביולי', 'באוגוסט', 'בספטמבר', 'באוקטובר', 'בנובמבר', 'בדצמבר'],
};
const KIND_EN: Record<SessionKind, string> = {
  long: 'long run',
  easy: 'easy run',
  quality: 'quality session',
  benchmark: 'benchmark run',
  timeTrial: 'time trial',
  strength: 'strength session',
  bonus: 'bonus run',
};
/** Definite forms ("the long run"). */
const KIND_HE: Record<SessionKind, string> = {
  long: 'הריצה הארוכה',
  easy: 'הריצה הקלה',
  quality: 'אימון האיכות',
  benchmark: 'ריצת המדד',
  timeTrial: 'ריצת הזמן',
  strength: 'אימון הכוח',
  bonus: 'ריצת הבונוס',
};

function longDate(date: string, lang: Lang): string {
  const d = DAYS[lang][weekday(date)];
  return lang === 'en'
    ? `${d} ${dayOfMonth(date)} ${MONTHS.en[monthIndex(date)]}`
    : `יום ${d}, ${dayOfMonth(date)} ${MONTHS.he[monthIndex(date)]}`;
}

/** "Thursday's 3 km easy run" / "הריצה הקלה של יום חמישי (3 ק״מ)" */
function sessionPhrase(s: ScheduledSession | undefined, id: string, lang: Lang): string {
  if (!s) return id;
  const day = DAYS[lang][weekday(s.date)];
  const km = fmtKm(s.template.totalKm);
  if (lang === 'en') {
    return s.template.kind === 'strength'
      ? `${day}'s strength session`
      : `${day}'s ${km} km ${KIND_EN[s.template.kind]}`;
  }
  return s.template.kind === 'strength'
    ? `${KIND_HE.strength} של יום ${day}`
    : `${KIND_HE[s.template.kind]} של יום ${day} (${km} ק״מ)`;
}

function weekPhrase(state: PlanState, index: number, lang: Lang): string {
  const w = state.weeks.find((x) => x.index === index);
  if (!w) return `#${index + 1}`;
  const d = `${dayOfMonth(w.startDate)} ${MONTHS[lang][monthIndex(w.startDate)]}`;
  return lang === 'en' ? `the week of ${d}` : `השבוע של ${d}`;
}

function goalTime(sec: number): string {
  return fmtPace(sec); // same m:ss layout
}

export function describeAction(action: CoachAction, state: PlanState, lang: Lang): string {
  const en = lang === 'en';
  switch (action.type) {
    case 'moveSession': {
      const p = sessionPhrase(findSession(state, action.sessionId), action.sessionId, lang);
      return en
        ? `Move ${p} to ${longDate(action.toDate, 'en')}`
        : `להעביר את ${p} ל${longDate(action.toDate, 'he')}`;
    }
    case 'skipSession': {
      const p = sessionPhrase(findSession(state, action.sessionId), action.sessionId, lang);
      return en ? `Skip ${p}` : `לדלג על ${p}`;
    }
    case 'repeatWeek': {
      const p = weekPhrase(state, action.weekIndex, lang);
      return en ? `Repeat ${p}` : `לחזור על ${p}`;
    }
    case 'insertLighterWeek': {
      const p = weekPhrase(state, action.beforeWeekIndex, lang);
      return en ? `Add a lighter week before ${p}` : `להוסיף שבוע קל לפני ${p}`;
    }
    case 'changeSession': {
      const p = sessionPhrase(findSession(state, action.sessionId), action.sessionId, lang);
      const parts: string[] = [];
      if (action.totalKm !== undefined) parts.push(en ? `make it ${fmtKm(action.totalKm)} km` : `לעשות אותה ${fmtKm(action.totalKm)} ק״מ`);
      if (action.makeEasy) parts.push(en ? 'make it an easy run' : 'להפוך אותה לריצה קלה');
      const tail = parts.join(en ? ' and ' : ' ו');
      return en ? `Change ${p}: ${tail}` : `לשנות את ${p}: ${tail}`;
    }
    case 'setRunWeekdays':
      return en
        ? `Run on ${DAYS.en[action.longDay]} (long run) and ${DAYS.en[action.shortDay]} (short run)`
        : `לרוץ ביום ${DAYS.he[action.longDay]} (ריצה ארוכה) וביום ${DAYS.he[action.shortDay]} (ריצה קצרה)`;
    case 'setGoalTime':
      return en
        ? `Set the 10 km goal to ${goalTime(action.targetSeconds)}`
        : `לקבוע יעד של ${goalTime(action.targetSeconds)} ל-10 ק״מ`;
    case 'bringTimeTrialForward':
      return en ? 'Bring the 10 km time trial forward' : 'להקדים את מבחן ה-10 ק״מ';
    case 'saveRecipe':
      return en
        ? `Save the recipe "${action.recipe.title.en}"`
        : `לשמור את המתכון "${action.recipe.title.he}"`;
  }
}

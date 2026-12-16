/**
 * The app store. Ties storage, the plan engine and the screens together.
 * Screens read with `useApp(selector)` and change things through `actions`.
 */
import * as Localization from 'expo-localization';
import * as SecureStore from 'expo-secure-store';
import { useSyncExternalStore } from 'react';

import type {
  ChangeResult,
  ChatMessage,
  FoodTag,
  Feel,
  Goal,
  Lang,
  PlanAction,
  PlanState,
  Profile,
  Recipe,
  RunPoint,
  RunRecord,
} from '@/domain/types';
import { advance, applyAction, createPlan, PLAN_TEMPLATE_VERSION, recordRun, refreshTemplates, resumeAfterPain, toISODate, undo } from '@/plan';
import * as db from '@/storage/db';

const KEY_NAME = 'gemini_api_key';

export interface Settings {
  onboarded: boolean;
  model: string | null;
  calendarEnabled: boolean;
  calendarId: string | null;
  remindersEnabled: boolean;
  coachNoteSeen: boolean;
  /** Which revision of the authored plan the saved plan was last brought up to. */
  planTemplateVersion: number;
}

export interface AppState {
  ready: boolean;
  profile: Profile;
  goal: Goal;
  plan: PlanState | null;
  runs: RunRecord[];
  chat: ChatMessage[];
  savedRecipes: Recipe[];
  settings: Settings;
  hasKey: boolean;
  /** Bumped at midnight and on foreground so "today" re-renders. */
  today: string;
}

const defaultProfile: Profile = {
  heightCm: 174,
  weightKg: 68,
  feel: 'moderate',
  longDay: 0,
  shortDay: 4,
  startTime: '19:00',
  foodPrefs: [],
  allergies: '',
  shareBodyWithCoach: false,
  lang: 'system',
};

const defaultSettings: Settings = {
  onboarded: false,
  model: null,
  calendarEnabled: false,
  calendarId: null,
  remindersEnabled: false,
  coachNoteSeen: false,
  // An install from before versions existed has no value saved, and so reads as 1.
  planTemplateVersion: 1,
};

let state: AppState = {
  ready: false,
  profile: defaultProfile,
  goal: { distanceKm: 10, targetSeconds: 3600 },
  plan: null,
  runs: [],
  chat: [],
  savedRecipes: [],
  settings: defaultSettings,
  hasKey: false,
  today: toISODate(new Date()),
};

const listeners = new Set<() => void>();

function set(patch: Partial<AppState>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

export function getState(): AppState {
  return state;
}

/** For services that react to changes (calendar, reminders). */
export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useApp<T>(selector: (s: AppState) => T): T {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => selector(state),
  );
}

/** The language the interface is shown in. */
export function resolveLang(profile: Profile): Lang {
  if (profile.lang !== 'system') return profile.lang;
  const code = Localization.getLocales()[0]?.languageCode;
  return code === 'he' || code === 'iw' ? 'he' : 'en';
}

function persistPlan(plan: PlanState) {
  db.setDoc('plan', plan);
}

export const actions = {
  async init() {
    const profile = { ...defaultProfile, ...(db.getDoc<Profile>('profile') ?? {}) };
    const goal = db.getDoc<Goal>('goal') ?? state.goal;
    const settings = { ...defaultSettings, ...(db.getDoc<Settings>('settings') ?? {}) };
    const runs = db.loadRuns();
    const today = toISODate(new Date());
    let plan = db.getDoc<PlanState>('plan');
    let upToDate = settings;
    if (plan) {
      // Pick up a revised authored plan without losing anything already done or changed.
      if (settings.planTemplateVersion !== PLAN_TEMPLATE_VERSION) {
        plan = refreshTemplates(plan, today);
        upToDate = { ...settings, planTemplateVersion: PLAN_TEMPLATE_VERSION };
        db.setDoc('settings', upToDate);
      }
      plan = advance(plan, today, runs);
      persistPlan(plan);
    }
    let hasKey = false;
    try {
      hasKey = !!(await SecureStore.getItemAsync(KEY_NAME));
    } catch {
      hasKey = false;
    }
    set({ ready: true, profile, goal, settings: upToDate, runs, plan, chat: db.loadChat(), savedRecipes: db.loadRecipes(), hasKey, today });
  },

  /** Call when the app returns to the foreground. */
  refreshToday() {
    const today = toISODate(new Date());
    if (today === state.today && state.plan) return;
    const plan = state.plan ? advance(state.plan, today, state.runs) : null;
    if (plan) persistPlan(plan);
    set({ today, plan });
  },

  completeOnboarding(input: { feel: Feel; startDate: string; foodPrefs: FoodTag[] }) {
    const profile: Profile = { ...state.profile, feel: input.feel, foodPrefs: input.foodPrefs };
    const plan = createPlan({
      startDate: input.startDate,
      profile: { feel: profile.feel, longDay: profile.longDay, shortDay: profile.shortDay },
      goal: state.goal,
    });
    const settings = { ...state.settings, onboarded: true, planTemplateVersion: PLAN_TEMPLATE_VERSION };
    db.setDoc('profile', profile);
    db.setDoc('goal', state.goal);
    db.setDoc('settings', settings);
    const advanced = advance(plan, state.today, state.runs);
    persistPlan(advanced);
    set({ profile, plan: advanced, settings });
  },

  setProfile(patch: Partial<Profile>) {
    const profile = { ...state.profile, ...patch };
    db.setDoc('profile', profile);
    set({ profile });
  },

  setSettings(patch: Partial<Settings>) {
    const settings = { ...state.settings, ...patch };
    db.setDoc('settings', settings);
    set({ settings });
  },

  /** Every plan change, from a person or the coach, goes through the engine's validation. */
  applyPlanAction(action: PlanAction): ChangeResult {
    if (!state.plan) return { ok: false, limit: 'invalidTarget', reason: 'No plan yet.' };
    const result = applyAction(state.plan, action, state.today, state.runs);
    if (result.ok) {
      persistPlan(result.next);
      const goal = action.type === 'setGoalTime' ? result.next.goal : state.goal;
      if (action.type === 'setGoalTime') db.setDoc('goal', goal);
      set({ plan: result.next, goal });
    }
    return result;
  },

  undoPlanChange() {
    if (!state.plan || state.plan.history.length === 0) return;
    const plan = undo(state.plan);
    persistPlan(plan);
    set({ plan });
  },

  /** Manual resume after runs were stopped by a second pain report. */
  resumeAfterPain() {
    if (!state.plan) return;
    const plan = advance(resumeAfterPain(state.plan, state.today), state.today, state.runs);
    persistPlan(plan);
    set({ plan });
  },

  saveRun(run: RunRecord, points: RunPoint[]) {
    db.saveRun(run, points);
    const runs = [...state.runs.filter((r) => r.id !== run.id), run].sort((a, b) => a.startedAt - b.startedAt);
    let plan = state.plan;
    if (plan) {
      plan = advance(recordRun(plan, run, runs), state.today, runs);
      persistPlan(plan);
    }
    set({ runs, plan });
  },

  deleteRun(id: string) {
    db.deleteRun(id);
    set({ runs: state.runs.filter((r) => r.id !== id) });
  },

  addChat(message: ChatMessage) {
    db.saveChatMessage(message);
    set({ chat: [...state.chat.filter((m) => m.id !== message.id), message] });
  },

  /** Replace a message in place (used while a reply streams in). `persist` writes it to disk. */
  updateChat(message: ChatMessage, persist: boolean) {
    if (persist) db.saveChatMessage(message);
    set({ chat: state.chat.map((m) => (m.id === message.id ? message : m)) });
  },

  clearChat() {
    db.clearChat();
    set({ chat: [] });
  },

  saveRecipe(recipe: Recipe) {
    db.saveRecipe(recipe);
    set({ savedRecipes: [...state.savedRecipes.filter((r) => r.id !== recipe.id), recipe] });
  },

  async setApiKey(key: string) {
    await SecureStore.setItemAsync(KEY_NAME, key.trim(), {
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    });
    set({ hasKey: true });
  },

  async removeApiKey() {
    await SecureStore.deleteItemAsync(KEY_NAME);
    set({ hasKey: false });
  },

  /** The key is read only at the moment of a request and never kept in app state. */
  async readApiKey(): Promise<string | null> {
    try {
      return await SecureStore.getItemAsync(KEY_NAME);
    } catch {
      return null;
    }
  },

  exportJson(): string {
    return JSON.stringify(db.exportAll(), null, 2);
  },

  async reset() {
    db.wipeAll();
    try {
      await SecureStore.deleteItemAsync(KEY_NAME);
    } catch {
      // nothing stored
    }
    set({
      profile: defaultProfile,
      goal: { distanceKm: 10, targetSeconds: 3600 },
      plan: null,
      runs: [],
      chat: [],
      savedRecipes: [],
      settings: defaultSettings,
      hasKey: false,
    });
  },
};

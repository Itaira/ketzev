/**
 * The only module that touches SQLite. Everything is stored on the phone.
 * Small documents (profile, goal, plan, settings) are JSON rows in `kv`;
 * runs, GPS points, chat messages and saved recipes have their own tables.
 */
import { openDatabaseSync, type SQLiteDatabase } from 'expo-sqlite';

import type { ChatMessage, Recipe, RunPoint, RunRecord } from '@/domain/types';

let db: SQLiteDatabase | null = null;

function open(): SQLiteDatabase {
  if (db) return db;
  db = openDatabaseSync('trainer.db');
  db.execSync(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS kv (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS runs (id TEXT PRIMARY KEY NOT NULL, started_at INTEGER NOT NULL, json TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS points (run_id TEXT NOT NULL, t INTEGER NOT NULL, lat REAL NOT NULL, lon REAL NOT NULL, acc REAL NOT NULL);
    CREATE INDEX IF NOT EXISTS points_run ON points (run_id, t);
    CREATE TABLE IF NOT EXISTS chat (id TEXT PRIMARY KEY NOT NULL, at INTEGER NOT NULL, json TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS recipes (id TEXT PRIMARY KEY NOT NULL, json TEXT NOT NULL);
  `);
  // Altitude was added after the first version; older databases gain the column here.
  try {
    db.execSync('ALTER TABLE points ADD COLUMN alt REAL');
  } catch {
    // The column is already there.
  }
  return db;
}

export function getDoc<T>(key: string): T | null {
  const row = open().getFirstSync<{ value: string }>('SELECT value FROM kv WHERE key = ?', key);
  if (!row) return null;
  try {
    return JSON.parse(row.value) as T;
  } catch {
    return null;
  }
}

export function setDoc(key: string, value: unknown): void {
  open().runSync('INSERT OR REPLACE INTO kv (key, value) VALUES (?, ?)', key, JSON.stringify(value));
}

export function loadRuns(): RunRecord[] {
  return open()
    .getAllSync<{ json: string }>('SELECT json FROM runs ORDER BY started_at ASC')
    .map((r) => JSON.parse(r.json) as RunRecord);
}

export function saveRun(run: RunRecord, points: RunPoint[]): void {
  const d = open();
  d.withTransactionSync(() => {
    d.runSync('INSERT OR REPLACE INTO runs (id, started_at, json) VALUES (?, ?, ?)', run.id, run.startedAt, JSON.stringify(run));
    d.runSync('DELETE FROM points WHERE run_id = ?', run.id);
    for (const p of points) {
      d.runSync('INSERT INTO points (run_id, t, lat, lon, acc, alt) VALUES (?, ?, ?, ?, ?, ?)', run.id, p.t, p.lat, p.lon, p.acc, p.alt ?? null);
    }
  });
}

export function updateRun(run: RunRecord): void {
  open().runSync('UPDATE runs SET json = ? WHERE id = ?', JSON.stringify(run), run.id);
}

export function deleteRun(id: string): void {
  const d = open();
  d.withTransactionSync(() => {
    d.runSync('DELETE FROM runs WHERE id = ?', id);
    d.runSync('DELETE FROM points WHERE run_id = ?', id);
  });
}

export function loadPoints(runId: string): RunPoint[] {
  return open()
    .getAllSync<Omit<RunPoint, 'alt'> & { alt: number | null }>('SELECT t, lat, lon, acc, alt FROM points WHERE run_id = ? ORDER BY t ASC', runId)
    .map(({ alt, ...p }) => (alt == null ? p : { ...p, alt }));
}

export function loadChat(): ChatMessage[] {
  return open()
    .getAllSync<{ json: string }>('SELECT json FROM chat ORDER BY at ASC')
    .map((r) => JSON.parse(r.json) as ChatMessage);
}

export function saveChatMessage(m: ChatMessage): void {
  open().runSync('INSERT OR REPLACE INTO chat (id, at, json) VALUES (?, ?, ?)', m.id, m.at, JSON.stringify(m));
}

export function clearChat(): void {
  open().execSync('DELETE FROM chat');
}

export function loadRecipes(): Recipe[] {
  return open()
    .getAllSync<{ json: string }>('SELECT json FROM recipes')
    .map((r) => JSON.parse(r.json) as Recipe);
}

export function saveRecipe(r: Recipe): void {
  open().runSync('INSERT OR REPLACE INTO recipes (id, json) VALUES (?, ?)', r.id, JSON.stringify(r));
}

export function wipeAll(): void {
  open().execSync('DELETE FROM kv; DELETE FROM runs; DELETE FROM points; DELETE FROM chat; DELETE FROM recipes;');
}

/** Everything except the API key, as one object, for the manual export. */
export function exportAll(): Record<string, unknown> {
  const d = open();
  const kv: Record<string, unknown> = {};
  for (const row of d.getAllSync<{ key: string; value: string }>('SELECT key, value FROM kv')) {
    try {
      kv[row.key] = JSON.parse(row.value);
    } catch {
      kv[row.key] = null;
    }
  }
  return {
    exportedAt: new Date().toISOString(),
    kv,
    runs: loadRuns(),
    points: d.getAllSync('SELECT run_id, t, lat, lon, acc, alt FROM points ORDER BY run_id, t'),
    chat: loadChat(),
    recipes: loadRecipes(),
  };
}

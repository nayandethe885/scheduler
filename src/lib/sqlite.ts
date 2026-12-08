import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
import { Task, Reminder, Memory, Habit, UserProfile, ChatMessage, FocusSession } from '@/types';

const isServerless = Boolean(
  process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.NETLIFY
);
export const SQLITE_DATA_DIR = isServerless
  ? path.join('/tmp', 'lifeos_data')
  : path.join(process.cwd(), 'data');
export const SQLITE_DB_PATH = path.join(SQLITE_DATA_DIR, 'trailhead.db');

type SqliteStatement = {
  run: (...params: unknown[]) => unknown;
  get: (...params: unknown[]) => Record<string, unknown> | undefined;
  all: (...params: unknown[]) => Record<string, unknown>[];
};

type SqliteDatabase = {
  exec: (sql: string) => void;
  prepare: (sql: string) => SqliteStatement;
};

let dbInstance: SqliteDatabase | null = null;
let sqliteUnavailable = false;

function loadSqliteModule(): { DatabaseSync: new (path: string) => SqliteDatabase } | null {
  try {
    const getBuiltin = (process as unknown as { getBuiltinModule?: (id: string) => unknown }).getBuiltinModule;
    if (typeof getBuiltin === 'function') {
      const mod = getBuiltin('node:sqlite') as { DatabaseSync?: new (path: string) => SqliteDatabase } | undefined;
      if (mod?.DatabaseSync) {
        return mod as { DatabaseSync: new (path: string) => SqliteDatabase };
      }
    }
    const req = createRequire(path.join(process.cwd(), 'package.json'));
    return req('node:sqlite');
  } catch (err) {
    console.warn('Could not load node:sqlite:', err);
    return null;
  }
}

export function getSqliteDb(): SqliteDatabase | null {
  if (sqliteUnavailable) return null;
  if (dbInstance) {
    dbInstance.exec(`
      CREATE TABLE IF NOT EXISTS focus_sessions (
        id TEXT PRIMARY KEY,
        mode TEXT NOT NULL DEFAULT 'focus',
        duration_seconds INTEGER NOT NULL DEFAULT 1500,
        elapsed_seconds INTEGER NOT NULL DEFAULT 0,
        task_id TEXT,
        task_title TEXT,
        ambient_track TEXT NOT NULL DEFAULT 'none',
        completed INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL
      );
    `);
    return dbInstance;
  }

  const sqlite = loadSqliteModule();
  if (!sqlite?.DatabaseSync) {
    sqliteUnavailable = true;
    return null;
  }

  try {
    if (!fs.existsSync(SQLITE_DATA_DIR)) {
      fs.mkdirSync(SQLITE_DATA_DIR, { recursive: true });
    }

    const db = new sqlite.DatabaseSync(SQLITE_DB_PATH);
    db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA foreign_keys = ON;

      CREATE TABLE IF NOT EXISTS tasks (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        description TEXT DEFAULT '',
        status TEXT NOT NULL DEFAULT 'pending',
        priority TEXT NOT NULL DEFAULT 'medium',
        category TEXT NOT NULL DEFAULT 'Work',
        due_date TEXT,
        due_time TEXT,
        recurrence TEXT NOT NULL DEFAULT 'none',
        subtasks TEXT NOT NULL DEFAULT '[]',
        tags TEXT NOT NULL DEFAULT '[]',
        estimated_minutes INTEGER DEFAULT 30,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        completed_at TEXT
      );

      CREATE TABLE IF NOT EXISTS reminders (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        date_time TEXT NOT NULL,
        priority TEXT NOT NULL DEFAULT 'medium',
        is_completed INTEGER NOT NULL DEFAULT 0,
        snoozed_until TEXT,
        task_id TEXT,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS memories (
        id TEXT PRIMARY KEY,
        key TEXT NOT NULL UNIQUE,
        content TEXT NOT NULL,
        category TEXT NOT NULL DEFAULT 'fact',
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS habits (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        category TEXT NOT NULL DEFAULT 'Health',
        icon TEXT NOT NULL DEFAULT 'Sparkles',
        target_days TEXT NOT NULL DEFAULT '[0,1,2,3,4,5,6]',
        completed_dates TEXT NOT NULL DEFAULT '[]',
        streak INTEGER NOT NULL DEFAULT 0,
        color TEXT DEFAULT '#6366f1'
      );

      CREATE TABLE IF NOT EXISTS profiles (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL DEFAULT 'Nayan',
        greeting_title TEXT NOT NULL DEFAULT 'Productivity Architect',
        email TEXT,
        daily_task_goal INTEGER NOT NULL DEFAULT 6,
        focus_goal_minutes INTEGER NOT NULL DEFAULT 120,
        ai_tone TEXT NOT NULL DEFAULT 'friendly',
        theme TEXT NOT NULL DEFAULT 'dark',
        openai_api_key TEXT,
        ai_model TEXT DEFAULT 'gpt-4o-mini',
        gemini_api_key TEXT,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS chat_messages (
        id TEXT PRIMARY KEY,
        sender TEXT NOT NULL,
        text TEXT NOT NULL,
        timestamp TEXT NOT NULL,
        receipt TEXT
      );

      CREATE TABLE IF NOT EXISTS focus_sessions (
        id TEXT PRIMARY KEY,
        mode TEXT NOT NULL DEFAULT 'focus',
        duration_seconds INTEGER NOT NULL DEFAULT 1500,
        elapsed_seconds INTEGER NOT NULL DEFAULT 0,
        task_id TEXT,
        task_title TEXT,
        ambient_track TEXT NOT NULL DEFAULT 'none',
        completed INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_sqlite_tasks_status ON tasks(status);
      CREATE INDEX IF NOT EXISTS idx_sqlite_tasks_due ON tasks(due_date);
      CREATE INDEX IF NOT EXISTS idx_sqlite_reminders_dt ON reminders(date_time);
      CREATE INDEX IF NOT EXISTS idx_sqlite_focus_created ON focus_sessions(created_at);
    `);

    dbInstance = db;
    return dbInstance;
  } catch (err) {
    console.warn('SQLite initialization failed, using fallback:', err);
    sqliteUnavailable = true;
    return null;
  }
}

export function isSqliteSeeded(db: SqliteDatabase): boolean {
  const row = db.prepare('SELECT COUNT(*) as cnt FROM profiles').get();
  return Number(row?.cnt ?? 0) > 0;
}

export function seedSqliteData(
  db: SqliteDatabase,
  seed: {
    tasks: Task[];
    reminders: Reminder[];
    memories: Memory[];
    habits: Habit[];
    profile: UserProfile;
    chatHistory: ChatMessage[];
  }
): void {
  db.exec('BEGIN');
  try {
    const upsertProfile = db.prepare(`
      INSERT OR REPLACE INTO profiles (
        id, name, greeting_title, email, daily_task_goal, focus_goal_minutes,
        ai_tone, theme, openai_api_key, ai_model, gemini_api_key, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    upsertProfile.run(
      'default_user',
      seed.profile.name,
      seed.profile.greetingTitle,
      seed.profile.email || null,
      seed.profile.dailyTaskGoal ?? 6,
      seed.profile.focusGoalMinutes ?? 120,
      seed.profile.aiTone || 'friendly',
      seed.profile.theme || 'dark',
      seed.profile.openaiApiKey || null,
      seed.profile.aiModel || 'gpt-4o-mini',
      seed.profile.geminiApiKey || null,
      new Date().toISOString()
    );

    const insertTask = db.prepare(`
      INSERT OR IGNORE INTO tasks (
        id, title, description, status, priority, category, due_date, due_time,
        recurrence, subtasks, tags, estimated_minutes, created_at, updated_at, completed_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const t of seed.tasks) {
      insertTask.run(
        t.id,
        t.title,
        t.description || '',
        t.status,
        t.priority,
        t.category,
        t.dueDate || null,
        t.dueTime || null,
        t.recurrence || 'none',
        JSON.stringify(t.subtasks || []),
        JSON.stringify(t.tags || []),
        t.estimatedMinutes ?? 30,
        t.createdAt || new Date().toISOString(),
        t.updatedAt || new Date().toISOString(),
        t.completedAt || null
      );
    }

    const insertRem = db.prepare(`
      INSERT OR IGNORE INTO reminders (
        id, title, date_time, priority, is_completed, snoozed_until, task_id, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const r of seed.reminders) {
      insertRem.run(
        r.id,
        r.title,
        r.dateTime,
        r.priority,
        r.isCompleted ? 1 : 0,
        r.snoozedUntil || null,
        r.taskId || null,
        r.createdAt || new Date().toISOString()
      );
    }

    const insertMem = db.prepare(`
      INSERT OR IGNORE INTO memories (id, key, content, category, created_at)
      VALUES (?, ?, ?, ?, ?)
    `);
    for (const m of seed.memories) {
      insertMem.run(
        m.id,
        m.key,
        m.content,
        m.category || 'fact',
        m.createdAt || new Date().toISOString()
      );
    }

    const insertHabit = db.prepare(`
      INSERT OR IGNORE INTO habits (
        id, name, category, icon, target_days, completed_dates, streak, color
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const h of seed.habits) {
      insertHabit.run(
        h.id,
        h.name,
        h.category,
        h.icon,
        JSON.stringify(h.targetDays || [0, 1, 2, 3, 4, 5, 6]),
        JSON.stringify(h.completedDates || []),
        h.streak ?? 0,
        h.color || '#6366f1'
      );
    }

    const insertMsg = db.prepare(`
      INSERT OR IGNORE INTO chat_messages (id, sender, text, timestamp, receipt)
      VALUES (?, ?, ?, ?, ?)
    `);
    for (const msg of seed.chatHistory || []) {
      insertMsg.run(
        msg.id,
        msg.sender,
        msg.text,
        msg.timestamp,
        msg.receipt ? JSON.stringify(msg.receipt) : null
      );
    }

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function mapTaskRow(row: Record<string, unknown>): Task {
  return {
    id: String(row.id),
    title: String(row.title),
    description: row.description ? String(row.description) : undefined,
    status: String(row.status) as Task['status'],
    priority: String(row.priority) as Task['priority'],
    category: String(row.category) as Task['category'],
    dueDate: row.due_date ? String(row.due_date) : undefined,
    dueTime: row.due_time ? String(row.due_time) : undefined,
    recurrence: (row.recurrence ? String(row.recurrence) : 'none') as Task['recurrence'],
    subtasks: typeof row.subtasks === 'string' ? JSON.parse(row.subtasks) : (row.subtasks as Task['subtasks']) || [],
    tags: typeof row.tags === 'string' ? JSON.parse(row.tags) : (row.tags as string[]) || [],
    estimatedMinutes: row.estimated_minutes !== null && row.estimated_minutes !== undefined ? Number(row.estimated_minutes) : undefined,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
    completedAt: row.completed_at ? String(row.completed_at) : undefined,
  };
}

export function mapReminderRow(row: Record<string, unknown>): Reminder {
  return {
    id: String(row.id),
    title: String(row.title),
    dateTime: String(row.date_time),
    priority: String(row.priority) as Reminder['priority'],
    isCompleted: Boolean(Number(row.is_completed)),
    snoozedUntil: row.snoozed_until ? String(row.snoozed_until) : undefined,
    taskId: row.task_id ? String(row.task_id) : undefined,
    createdAt: String(row.created_at),
  };
}

export function mapHabitRow(row: Record<string, unknown>): Habit {
  return {
    id: String(row.id),
    name: String(row.name),
    category: String(row.category),
    icon: String(row.icon),
    targetDays: typeof row.target_days === 'string' ? JSON.parse(row.target_days) : (row.target_days as number[]) || [0, 1, 2, 3, 4, 5, 6],
    completedDates: typeof row.completed_dates === 'string' ? JSON.parse(row.completed_dates) : (row.completed_dates as string[]) || [],
    streak: Number(row.streak ?? 0),
    color: String(row.color || '#6366f1'),
  };
}

export function mapFocusSessionRow(row: Record<string, unknown>): FocusSession {
  return {
    id: String(row.id),
    mode: String(row.mode || 'focus') as FocusSession['mode'],
    durationSeconds: Number(row.duration_seconds ?? 1500),
    elapsedSeconds: Number(row.elapsed_seconds ?? 0),
    taskId: row.task_id ? String(row.task_id) : undefined,
    taskTitle: row.task_title ? String(row.task_title) : undefined,
    ambientTrack: String(row.ambient_track || 'none') as FocusSession['ambientTrack'],
    completed: Boolean(Number(row.completed)),
    createdAt: String(row.created_at),
  };
}

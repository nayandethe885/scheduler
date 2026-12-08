import fs from 'fs';
import path from 'path';
import { Task, Reminder, Memory, Habit, UserProfile, ChatMessage, FocusSession } from '@/types';
import { supabase, isSupabaseConfigured } from './supabase';
import {
  getSqliteDb,
  isSqliteSeeded,
  seedSqliteData,
  mapTaskRow,
  mapReminderRow,
  mapHabitRow,
  mapFocusSessionRow,
  SQLITE_DB_PATH,
} from './sqlite';

export interface DatabaseSchema {
  tasks: Task[];
  reminders: Reminder[];
  memories: Memory[];
  habits: Habit[];
  profile: UserProfile;
  chatHistory: ChatMessage[];
  focusSessions?: FocusSession[];
}

export interface DatabaseStatus {
  engine: 'Supabase PostgreSQL' | 'SQLite (Local SQL)' | 'JSON Fallback';
  connected: boolean;
  location: string;
  counts: {
    tasks: number;
    reminders: number;
    habits: number;
    memories: number;
    chatMessages: number;
    focusSessions: number;
  };
}

const isServerless = Boolean(
  process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.NETLIFY
);
const DATA_DIR = isServerless
  ? path.join('/tmp', 'lifeos_data')
  : path.join(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'lifeos_db.json');
const SEED_FILE = path.join(process.cwd(), 'data', 'lifeos_db.json');

let inMemoryDb: DatabaseSchema | null = null;
let supabaseSeedAttempted = false;

function getRelativeDate(daysOffset: number = 0, hour: number = 10, minute: number = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

function getTodayDateString(daysOffset: number = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  return d.toISOString().split('T')[0];
}

const defaultInitialData: DatabaseSchema = {
  profile: {
    name: 'Nayan',
    greetingTitle: 'Productivity Architect',
    email: 'nayan@lifeos.app',
    dailyTaskGoal: 6,
    focusGoalMinutes: 120,
    aiTone: 'friendly',
    theme: 'dark',
    aiModel: 'gpt-4o-mini',
  },
  tasks: [
    {
      id: 'task-1',
      title: 'Complete React assignment & architecture test',
      description: 'Finish the full-stack state management, unit tests, and dashboard polish.',
      status: 'pending',
      priority: 'high',
      category: 'Study',
      dueDate: getTodayDateString(0),
      dueTime: '10:00 AM',
      recurrence: 'none',
      subtasks: [
        { id: 'sub-1', title: 'Implement AI chat function calling', completed: true },
        { id: 'sub-2', title: 'Design dark glassmorphism dashboard', completed: true },
        { id: 'sub-3', title: 'Write unit tests for task manager', completed: false },
      ],
      tags: ['React', 'University', 'Priority'],
      estimatedMinutes: 60,
      createdAt: getRelativeDate(-1),
      updatedAt: getRelativeDate(0),
    },
    {
      id: 'task-2',
      title: 'Schedule quarterly team sync for Friday',
      description: 'Review upcoming roadmap deliverables, cloud infrastructure, and AI features.',
      status: 'pending',
      priority: 'medium',
      category: 'Work',
      dueDate: getTodayDateString(2),
      dueTime: '02:00 PM',
      recurrence: 'weekly',
      subtasks: [
        { id: 'sub-4', title: 'Draft agenda slide deck', completed: true },
        { id: 'sub-5', title: 'Send calendar invite', completed: false },
      ],
      tags: ['Planning', 'Meetings'],
      estimatedMinutes: 45,
      createdAt: getRelativeDate(-2),
      updatedAt: getRelativeDate(-1),
    },
    {
      id: 'task-3',
      title: 'Review investment portfolio & monthly expenses',
      description: 'Check automated ETF allocations, subscription renewals, and balance ledger.',
      status: 'completed',
      priority: 'low',
      category: 'Finance',
      dueDate: getTodayDateString(-1),
      dueTime: '06:00 PM',
      recurrence: 'monthly',
      subtasks: [],
      tags: ['Budget', 'Finance'],
      estimatedMinutes: 30,
      createdAt: getRelativeDate(-3),
      updatedAt: getRelativeDate(-1),
      completedAt: getRelativeDate(-1),
    },
    {
      id: 'task-4',
      title: '30-minute cardio & stretching routine',
      description: 'Interval running on treadmill followed by spine mobility workout.',
      status: 'pending',
      priority: 'medium',
      category: 'Health',
      dueDate: getTodayDateString(0),
      dueTime: '06:30 PM',
      recurrence: 'daily',
      subtasks: [],
      tags: ['Fitness', 'Cardio'],
      estimatedMinutes: 30,
      createdAt: getRelativeDate(-1),
      updatedAt: getRelativeDate(0),
    },
    {
      id: 'task-5',
      title: 'Brainstorm creative features for LifeOS 2.0',
      description: 'Explore multi-agent workflows, voice wake word triggers, and smart ambient music.',
      status: 'pending',
      priority: 'high',
      category: 'Creative',
      dueDate: getTodayDateString(1),
      dueTime: '04:00 PM',
      recurrence: 'none',
      subtasks: [],
      tags: ['LifeOS', 'AI'],
      estimatedMinutes: 50,
      createdAt: getRelativeDate(0),
      updatedAt: getRelativeDate(0),
    },
  ],
  reminders: [
    {
      id: 'rem-1',
      title: 'Call friend Alex to catch up',
      dateTime: getRelativeDate(0, 20, 0),
      priority: 'medium',
      isCompleted: false,
      createdAt: getRelativeDate(-1),
    },
    {
      id: 'rem-2',
      title: 'Submit assignment deliverables to portal',
      dateTime: getRelativeDate(1, 10, 0),
      priority: 'high',
      isCompleted: false,
      createdAt: getRelativeDate(0),
    },
    {
      id: 'rem-3',
      title: 'Hydration break & 5-minute eye rest',
      dateTime: getRelativeDate(0, 14, 0),
      priority: 'low',
      isCompleted: false,
      createdAt: getRelativeDate(0),
    },
  ],
  memories: [
    {
      id: 'mem-1',
      key: 'study_habit',
      content: 'Prefers deep work and study sessions in 60-90 minute morning blocks.',
      category: 'preference',
      createdAt: getRelativeDate(-5),
    },
    {
      id: 'mem-2',
      key: 'current_focus',
      content: 'Currently learning React 19, TypeScript, and modern AI Agent architectures.',
      category: 'fact',
      createdAt: getRelativeDate(-3),
    },
    {
      id: 'mem-3',
      key: 'friend_name',
      content: 'Close friend is Alex; usually catches up during evening hours.',
      category: 'fact',
      createdAt: getRelativeDate(-2),
    },
  ],
  habits: [
    {
      id: 'hab-1',
      name: 'Hydration (2.5L Water)',
      category: 'Health',
      icon: 'Droplet',
      targetDays: [0, 1, 2, 3, 4, 5, 6],
      completedDates: [getTodayDateString(-2), getTodayDateString(-1), getTodayDateString(0)],
      streak: 5,
      color: '#06b6d4',
    },
    {
      id: 'hab-2',
      name: 'Deep Work Session (90 min)',
      category: 'Productivity',
      icon: 'Brain',
      targetDays: [1, 2, 3, 4, 5],
      completedDates: [getTodayDateString(-1), getTodayDateString(0)],
      streak: 4,
      color: '#8b5cf6',
    },
    {
      id: 'hab-3',
      name: 'Read 20 pages of Book',
      category: 'Learning',
      icon: 'BookOpen',
      targetDays: [0, 1, 2, 3, 4, 5, 6],
      completedDates: [getTodayDateString(-1)],
      streak: 3,
      color: '#10b981',
    },
    {
      id: 'hab-4',
      name: 'Posture & Mobility Stretch',
      category: 'Health',
      icon: 'Activity',
      targetDays: [0, 1, 2, 3, 4, 5, 6],
      completedDates: [getTodayDateString(0)],
      streak: 2,
      color: '#f59e0b',
    },
  ],
  chatHistory: [
    {
      id: 'msg-welcome',
      sender: 'assistant',
      text: 'Good day! I am **LifeOS Copilot**, your personal intelligence assistant. I am connected directly to your tasks, deadlines, and schedule. You can ask me to plan your day, schedule reminders, reschedule tasks, or generate customized study plans. What would you like to achieve today?',
      timestamp: getRelativeDate(0, 8, 30),
    },
  ],
};

// ------------------- LEGACY JSON FALLBACK HELPERS -------------------

function readLegacyJsonSeed(): DatabaseSchema {
  try {
    if (fs.existsSync(DB_FILE)) {
      return JSON.parse(fs.readFileSync(DB_FILE, 'utf-8'));
    }
    if (fs.existsSync(SEED_FILE)) {
      return JSON.parse(fs.readFileSync(SEED_FILE, 'utf-8'));
    }
  } catch {}
  return JSON.parse(JSON.stringify(defaultInitialData));
}

function ensureInitializedSqlite() {
  const db = getSqliteDb();
  if (!db) return null;
  if (!isSqliteSeeded(db)) {
    const initial = readLegacyJsonSeed();
    seedSqliteData(db, initial);
  }
  return db;
}

function readJsonFallback(): DatabaseSchema {
  if (inMemoryDb) return inMemoryDb;
  const parsed = readLegacyJsonSeed();
  inMemoryDb = parsed;
  return parsed;
}

function writeJsonFallback(data: DatabaseSchema): boolean {
  inMemoryDb = data;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tempFile = `${DB_FILE}.tmp.${Date.now()}`;
    fs.writeFileSync(tempFile, JSON.stringify(data, null, 2), 'utf-8');
    fs.renameSync(tempFile, DB_FILE);
    return true;
  } catch {
    return true;
  }
}

export function readDatabase(): DatabaseSchema {
  const db = ensureInitializedSqlite();
  if (db) {
    const tasks = db.prepare('SELECT * FROM tasks ORDER BY created_at DESC').all().map(mapTaskRow);
    const reminders = db.prepare('SELECT * FROM reminders ORDER BY date_time ASC').all().map(mapReminderRow);
    const memories = db.prepare('SELECT * FROM memories ORDER BY created_at ASC').all().map(row => ({
      id: String(row.id),
      key: String(row.key),
      content: String(row.content),
      category: String(row.category) as Memory['category'],
      createdAt: String(row.created_at),
    }));
    const habits = db.prepare('SELECT * FROM habits').all().map(mapHabitRow);
    const profileRow = db.prepare('SELECT * FROM profiles WHERE id = ?').get('default_user');
    const profile: UserProfile = profileRow
      ? {
          name: String(profileRow.name),
          greetingTitle: String(profileRow.greeting_title),
          email: profileRow.email ? String(profileRow.email) : undefined,
          dailyTaskGoal: Number(profileRow.daily_task_goal ?? 6),
          focusGoalMinutes: Number(profileRow.focus_goal_minutes ?? 120),
          aiTone: String(profileRow.ai_tone || 'friendly') as UserProfile['aiTone'],
          theme: String(profileRow.theme || 'dark') as UserProfile['theme'],
          openaiApiKey: profileRow.openai_api_key ? String(profileRow.openai_api_key) : undefined,
          aiModel: profileRow.ai_model ? String(profileRow.ai_model) : undefined,
          geminiApiKey: profileRow.gemini_api_key ? String(profileRow.gemini_api_key) : undefined,
        }
      : defaultInitialData.profile;

    const chatHistory = db.prepare('SELECT * FROM chat_messages ORDER BY timestamp ASC').all().map(row => ({
      id: String(row.id),
      sender: String(row.sender) as ChatMessage['sender'],
      text: String(row.text),
      timestamp: String(row.timestamp),
      receipt: row.receipt ? JSON.parse(String(row.receipt)) : undefined,
    }));

    return { tasks, reminders, memories, habits, profile, chatHistory };
  }
  return readJsonFallback();
}

export function writeDatabase(data: DatabaseSchema): boolean {
  const db = getSqliteDb();
  if (db) {
    seedSqliteData(db, data);
    return true;
  }
  return writeJsonFallback(data);
}

// ------------------- SUPABASE SEED HELPER -------------------

async function ensureSupabaseSeeded(): Promise<void> {
  if (!isSupabaseConfigured() || !supabase || supabaseSeedAttempted) return;
  supabaseSeedAttempted = true;

  try {
    const { count, error } = await supabase
      .from('lifeos_profiles')
      .select('id', { count: 'exact', head: true });

    if (error || (count ?? 0) > 0) return;

    const seed = readDatabase();
    await supabase.from('lifeos_profiles').upsert({
      id: 'default_user',
      name: seed.profile.name,
      greeting_title: seed.profile.greetingTitle,
      email: seed.profile.email || null,
      daily_task_goal: seed.profile.dailyTaskGoal,
      focus_goal_minutes: seed.profile.focusGoalMinutes,
      ai_tone: seed.profile.aiTone,
      theme: seed.profile.theme,
      openai_api_key: seed.profile.openaiApiKey || null,
      ai_model: seed.profile.aiModel || 'gpt-4o-mini',
      gemini_api_key: seed.profile.geminiApiKey || null,
    });

    if (seed.tasks.length > 0) {
      await supabase.from('lifeos_tasks').upsert(
        seed.tasks.map(t => ({
          id: t.id,
          title: t.title,
          description: t.description || '',
          status: t.status,
          priority: t.priority,
          category: t.category,
          due_date: t.dueDate || null,
          due_time: t.dueTime || null,
          recurrence: t.recurrence || 'none',
          subtasks: t.subtasks || [],
          tags: t.tags || [],
          estimated_minutes: t.estimatedMinutes ?? 30,
          created_at: t.createdAt,
          updated_at: t.updatedAt,
          completed_at: t.completedAt || null,
        }))
      );
    }

    if (seed.reminders.length > 0) {
      await supabase.from('lifeos_reminders').upsert(
        seed.reminders.map(r => ({
          id: r.id,
          title: r.title,
          date_time: r.dateTime,
          priority: r.priority,
          is_completed: r.isCompleted,
          snoozed_until: r.snoozedUntil || null,
          task_id: r.taskId || null,
          created_at: r.createdAt,
        }))
      );
    }

    if (seed.memories.length > 0) {
      await supabase.from('lifeos_memories').upsert(
        seed.memories.map(m => ({
          id: m.id,
          key: m.key,
          content: m.content,
          category: m.category,
          created_at: m.createdAt,
        }))
      );
    }

    if (seed.habits.length > 0) {
      await supabase.from('lifeos_habits').upsert(
        seed.habits.map(h => ({
          id: h.id,
          name: h.name,
          category: h.category,
          icon: h.icon,
          target_days: h.targetDays,
          completed_dates: h.completedDates,
          streak: h.streak,
          color: h.color,
        }))
      );
    }

    if (seed.chatHistory.length > 0) {
      await supabase.from('lifeos_chat_messages').upsert(
        seed.chatHistory.map(c => ({
          id: c.id,
          sender: c.sender,
          text: c.text,
          timestamp: c.timestamp,
          receipt: c.receipt || null,
        }))
      );
    }
  } catch (err) {
    console.warn('Supabase initial seed skipped:', err);
  }
}

// ------------------- DATABASE STATUS -------------------

export async function getDatabaseStatus(): Promise<DatabaseStatus> {
  if (isSupabaseConfigured() && supabase) {
    try {
      await ensureSupabaseSeeded();
      const [tasksRes, remsRes, habitsRes, memsRes, chatRes, focusRes] = await Promise.all([
        supabase.from('lifeos_tasks').select('id', { count: 'exact', head: true }),
        supabase.from('lifeos_reminders').select('id', { count: 'exact', head: true }),
        supabase.from('lifeos_habits').select('id', { count: 'exact', head: true }),
        supabase.from('lifeos_memories').select('id', { count: 'exact', head: true }),
        supabase.from('lifeos_chat_messages').select('id', { count: 'exact', head: true }),
        supabase.from('lifeos_focus_sessions').select('id', { count: 'exact', head: true }),
      ]);

      if (!tasksRes.error) {
        return {
          engine: 'Supabase PostgreSQL',
          connected: true,
          location: process.env.NEXT_PUBLIC_SUPABASE_URL || 'Supabase Cloud',
          counts: {
            tasks: tasksRes.count ?? 0,
            reminders: remsRes.count ?? 0,
            habits: habitsRes.count ?? 0,
            memories: memsRes.count ?? 0,
            chatMessages: chatRes.count ?? 0,
            focusSessions: focusRes.count ?? 0,
          },
        };
      }
    } catch (err) {
      console.warn('Supabase status check failed, falling back to local DB:', err);
    }
  }

  const db = ensureInitializedSqlite();
  if (db) {
    return {
      engine: 'SQLite (Local SQL)',
      connected: true,
      location: path.relative(process.cwd(), SQLITE_DB_PATH) || SQLITE_DB_PATH,
      counts: {
        tasks: Number(db.prepare('SELECT COUNT(*) as cnt FROM tasks').get()?.cnt ?? 0),
        reminders: Number(db.prepare('SELECT COUNT(*) as cnt FROM reminders').get()?.cnt ?? 0),
        habits: Number(db.prepare('SELECT COUNT(*) as cnt FROM habits').get()?.cnt ?? 0),
        memories: Number(db.prepare('SELECT COUNT(*) as cnt FROM memories').get()?.cnt ?? 0),
        chatMessages: Number(db.prepare('SELECT COUNT(*) as cnt FROM chat_messages').get()?.cnt ?? 0),
        focusSessions: Number(db.prepare('SELECT COUNT(*) as cnt FROM focus_sessions').get()?.cnt ?? 0),
      },
    };
  }

  const json = readJsonFallback();
  return {
    engine: 'JSON Fallback',
    connected: true,
    location: path.relative(process.cwd(), DB_FILE) || DB_FILE,
    counts: {
      tasks: json.tasks.length,
      reminders: json.reminders.length,
      habits: json.habits.length,
      memories: json.memories.length,
      chatMessages: json.chatHistory.length,
      focusSessions: json.focusSessions?.length ?? 0,
    },
  };
}

// ------------------- TASK REPOSITORY -------------------

function mapSupabaseTask(row: Record<string, unknown>): Task {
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
    subtasks: (row.subtasks as Task['subtasks']) || [],
    tags: (row.tags as string[]) || [],
    estimatedMinutes:
      row.estimated_minutes !== null && row.estimated_minutes !== undefined
        ? Number(row.estimated_minutes)
        : undefined,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
    completedAt: row.completed_at ? String(row.completed_at) : undefined,
  };
}

export async function getTasks(): Promise<Task[]> {
  if (isSupabaseConfigured() && supabase) {
    await ensureSupabaseSeeded();
    const { data, error } = await supabase
      .from('lifeos_tasks')
      .select('*')
      .order('created_at', { ascending: false });
    if (!error && data) {
      return data.map(mapSupabaseTask);
    }
  }

  const db = ensureInitializedSqlite();
  if (db) {
    return db.prepare('SELECT * FROM tasks ORDER BY created_at DESC').all().map(mapTaskRow);
  }

  return readJsonFallback().tasks;
}

export async function getTaskById(id: string): Promise<Task | null> {
  if (isSupabaseConfigured() && supabase) {
    await ensureSupabaseSeeded();
    const { data, error } = await supabase
      .from('lifeos_tasks')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    if (!error && data) return mapSupabaseTask(data);
  }

  const db = ensureInitializedSqlite();
  if (db) {
    const row = db.prepare('SELECT * FROM tasks WHERE id = ?').get(id);
    return row ? mapTaskRow(row) : null;
  }

  return readJsonFallback().tasks.find(t => t.id === id) || null;
}

export async function createTask(
  taskData: Omit<Task, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
): Promise<Task> {
  const now = new Date().toISOString();
  const newTask: Task = {
    ...taskData,
    id: taskData.id || `task-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    status: taskData.status || 'pending',
    priority: taskData.priority || 'medium',
    category: taskData.category || 'Work',
    recurrence: taskData.recurrence || 'none',
    subtasks: taskData.subtasks || [],
    tags: taskData.tags || [],
    createdAt: now,
    updatedAt: now,
  };

  if (isSupabaseConfigured() && supabase) {
    await ensureSupabaseSeeded();
    const { error } = await supabase.from('lifeos_tasks').insert({
      id: newTask.id,
      title: newTask.title,
      description: newTask.description || '',
      status: newTask.status,
      priority: newTask.priority,
      category: newTask.category,
      due_date: newTask.dueDate || null,
      due_time: newTask.dueTime || null,
      recurrence: newTask.recurrence,
      subtasks: newTask.subtasks,
      tags: newTask.tags,
      estimated_minutes: newTask.estimatedMinutes ?? 30,
      created_at: newTask.createdAt,
      updated_at: newTask.updatedAt,
    });
    if (error) console.error('Supabase error on task create:', error);
  }

  const db = ensureInitializedSqlite();
  if (db) {
    db.prepare(`
      INSERT INTO tasks (
        id, title, description, status, priority, category, due_date, due_time,
        recurrence, subtasks, tags, estimated_minutes, created_at, updated_at, completed_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      newTask.id,
      newTask.title,
      newTask.description || '',
      newTask.status,
      newTask.priority,
      newTask.category,
      newTask.dueDate || null,
      newTask.dueTime || null,
      newTask.recurrence || 'none',
      JSON.stringify(newTask.subtasks || []),
      JSON.stringify(newTask.tags || []),
      newTask.estimatedMinutes ?? 30,
      newTask.createdAt,
      newTask.updatedAt,
      newTask.completedAt || null
    );
    return newTask;
  }

  const json = readJsonFallback();
  json.tasks.unshift(newTask);
  writeJsonFallback(json);
  return newTask;
}

export async function updateTask(id: string, updates: Partial<Task>): Promise<Task | null> {
  const existing = await getTaskById(id);
  if (!existing) return null;

  const isBeingCompleted = updates.status === 'completed' && existing.status !== 'completed';
  const isBeingUncompleted =
    updates.status && updates.status !== 'completed' && existing.status === 'completed';

  const updatedTask: Task = {
    ...existing,
    ...updates,
    updatedAt: new Date().toISOString(),
    completedAt: isBeingCompleted
      ? new Date().toISOString()
      : isBeingUncompleted
      ? undefined
      : existing.completedAt,
  };

  if (isSupabaseConfigured() && supabase) {
    const { error } = await supabase
      .from('lifeos_tasks')
      .update({
        title: updatedTask.title,
        description: updatedTask.description || '',
        status: updatedTask.status,
        priority: updatedTask.priority,
        category: updatedTask.category,
        due_date: updatedTask.dueDate || null,
        due_time: updatedTask.dueTime || null,
        recurrence: updatedTask.recurrence || 'none',
        subtasks: updatedTask.subtasks || [],
        tags: updatedTask.tags || [],
        estimated_minutes: updatedTask.estimatedMinutes ?? 30,
        updated_at: updatedTask.updatedAt,
        completed_at: updatedTask.completedAt || null,
      })
      .eq('id', id);
    if (error) console.error('Supabase error on task update:', error);
  }

  const db = ensureInitializedSqlite();
  if (db) {
    db.prepare(`
      UPDATE tasks SET
        title = ?, description = ?, status = ?, priority = ?, category = ?,
        due_date = ?, due_time = ?, recurrence = ?, subtasks = ?, tags = ?,
        estimated_minutes = ?, updated_at = ?, completed_at = ?
      WHERE id = ?
    `).run(
      updatedTask.title,
      updatedTask.description || '',
      updatedTask.status,
      updatedTask.priority,
      updatedTask.category,
      updatedTask.dueDate || null,
      updatedTask.dueTime || null,
      updatedTask.recurrence || 'none',
      JSON.stringify(updatedTask.subtasks || []),
      JSON.stringify(updatedTask.tags || []),
      updatedTask.estimatedMinutes ?? 30,
      updatedTask.updatedAt,
      updatedTask.completedAt || null,
      id
    );
    return updatedTask;
  }

  const json = readJsonFallback();
  const idx = json.tasks.findIndex(t => t.id === id);
  if (idx !== -1) {
    json.tasks[idx] = updatedTask;
    writeJsonFallback(json);
  }
  return updatedTask;
}

export async function deleteTask(id: string): Promise<boolean> {
  let deleted = false;

  if (isSupabaseConfigured() && supabase) {
    const { error } = await supabase.from('lifeos_tasks').delete().eq('id', id);
    if (!error) deleted = true;
    else console.error('Supabase error on task delete:', error);
  }

  const db = ensureInitializedSqlite();
  if (db) {
    const existing = db.prepare('SELECT id FROM tasks WHERE id = ?').get(id);
    if (existing) {
      db.prepare('DELETE FROM tasks WHERE id = ?').run(id);
      return true;
    }
    return deleted;
  }

  const json = readJsonFallback();
  const initialLen = json.tasks.length;
  json.tasks = json.tasks.filter(t => t.id !== id);
  if (json.tasks.length === initialLen) return deleted;
  writeJsonFallback(json);
  return true;
}

// ------------------- REMINDER REPOSITORY -------------------

function mapSupabaseReminder(row: Record<string, unknown>): Reminder {
  return {
    id: String(row.id),
    title: String(row.title),
    dateTime: String(row.date_time),
    priority: String(row.priority) as Reminder['priority'],
    isCompleted: Boolean(row.is_completed),
    snoozedUntil: row.snoozed_until ? String(row.snoozed_until) : undefined,
    taskId: row.task_id ? String(row.task_id) : undefined,
    createdAt: String(row.created_at),
  };
}

export async function getReminders(): Promise<Reminder[]> {
  if (isSupabaseConfigured() && supabase) {
    await ensureSupabaseSeeded();
    const { data, error } = await supabase
      .from('lifeos_reminders')
      .select('*')
      .order('date_time', { ascending: true });
    if (!error && data) {
      return data.map(mapSupabaseReminder);
    }
  }

  const db = ensureInitializedSqlite();
  if (db) {
    return db.prepare('SELECT * FROM reminders ORDER BY date_time ASC').all().map(mapReminderRow);
  }

  return readJsonFallback().reminders.sort(
    (a, b) => new Date(a.dateTime).getTime() - new Date(b.dateTime).getTime()
  );
}

export async function createReminder(
  reminderData: Omit<Reminder, 'id' | 'createdAt'> & { id?: string }
): Promise<Reminder> {
  const newReminder: Reminder = {
    ...reminderData,
    id: reminderData.id || `rem-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    isCompleted: reminderData.isCompleted ?? false,
    priority: reminderData.priority || 'medium',
    createdAt: new Date().toISOString(),
  };

  if (isSupabaseConfigured() && supabase) {
    await ensureSupabaseSeeded();
    const { error } = await supabase.from('lifeos_reminders').insert({
      id: newReminder.id,
      title: newReminder.title,
      date_time: newReminder.dateTime,
      priority: newReminder.priority,
      is_completed: newReminder.isCompleted,
      snoozed_until: newReminder.snoozedUntil || null,
      task_id: newReminder.taskId || null,
      created_at: newReminder.createdAt,
    });
    if (error) console.error('Supabase error on reminder create:', error);
  }

  const db = ensureInitializedSqlite();
  if (db) {
    db.prepare(`
      INSERT INTO reminders (
        id, title, date_time, priority, is_completed, snoozed_until, task_id, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      newReminder.id,
      newReminder.title,
      newReminder.dateTime,
      newReminder.priority,
      newReminder.isCompleted ? 1 : 0,
      newReminder.snoozedUntil || null,
      newReminder.taskId || null,
      newReminder.createdAt
    );
    return newReminder;
  }

  const json = readJsonFallback();
  json.reminders.push(newReminder);
  writeJsonFallback(json);
  return newReminder;
}

export async function updateReminder(
  id: string,
  updates: Partial<Reminder>
): Promise<Reminder | null> {
  const all = await getReminders();
  const existing = all.find(r => r.id === id);
  if (!existing) return null;

  const updated: Reminder = { ...existing, ...updates };

  if (isSupabaseConfigured() && supabase) {
    const { error } = await supabase
      .from('lifeos_reminders')
      .update({
        title: updated.title,
        date_time: updated.dateTime,
        priority: updated.priority,
        is_completed: updated.isCompleted,
        snoozed_until: updated.snoozedUntil || null,
        task_id: updated.taskId || null,
      })
      .eq('id', id);
    if (error) console.error('Supabase error on reminder update:', error);
  }

  const db = ensureInitializedSqlite();
  if (db) {
    db.prepare(`
      UPDATE reminders SET
        title = ?, date_time = ?, priority = ?, is_completed = ?, snoozed_until = ?, task_id = ?
      WHERE id = ?
    `).run(
      updated.title,
      updated.dateTime,
      updated.priority,
      updated.isCompleted ? 1 : 0,
      updated.snoozedUntil || null,
      updated.taskId || null,
      id
    );
    return updated;
  }

  const json = readJsonFallback();
  const index = json.reminders.findIndex(r => r.id === id);
  if (index !== -1) {
    json.reminders[index] = updated;
    writeJsonFallback(json);
  }
  return updated;
}

export async function deleteReminder(id: string): Promise<boolean> {
  let deleted = false;

  if (isSupabaseConfigured() && supabase) {
    const { error } = await supabase.from('lifeos_reminders').delete().eq('id', id);
    if (!error) deleted = true;
    else console.error('Supabase error on reminder delete:', error);
  }

  const db = ensureInitializedSqlite();
  if (db) {
    const existing = db.prepare('SELECT id FROM reminders WHERE id = ?').get(id);
    if (existing) {
      db.prepare('DELETE FROM reminders WHERE id = ?').run(id);
      return true;
    }
    return deleted;
  }

  const json = readJsonFallback();
  const initialLen = json.reminders.length;
  json.reminders = json.reminders.filter(r => r.id !== id);
  if (json.reminders.length === initialLen) return deleted;
  writeJsonFallback(json);
  return true;
}

// ------------------- MEMORY REPOSITORY -------------------

export async function getMemories(): Promise<Memory[]> {
  if (isSupabaseConfigured() && supabase) {
    await ensureSupabaseSeeded();
    const { data, error } = await supabase
      .from('lifeos_memories')
      .select('*')
      .order('created_at', { ascending: true });
    if (!error && data) {
      return data.map(row => ({
        id: String(row.id),
        key: String(row.key),
        content: String(row.content),
        category: String(row.category) as Memory['category'],
        createdAt: String(row.created_at),
      }));
    }
  }

  const db = ensureInitializedSqlite();
  if (db) {
    return db.prepare('SELECT * FROM memories ORDER BY created_at ASC').all().map(row => ({
      id: String(row.id),
      key: String(row.key),
      content: String(row.content),
      category: String(row.category) as Memory['category'],
      createdAt: String(row.created_at),
    }));
  }

  return readJsonFallback().memories;
}

export async function createMemory(
  key: string,
  content: string,
  category: Memory['category'] = 'fact'
): Promise<Memory> {
  const memories = await getMemories();
  const existing = memories.find(m => m.key.toLowerCase() === key.toLowerCase());

  if (existing) {
    const updated: Memory = { ...existing, content, category };

    if (isSupabaseConfigured() && supabase) {
      await supabase
        .from('lifeos_memories')
        .update({ content, category })
        .eq('id', existing.id);
    }

    const db = ensureInitializedSqlite();
    if (db) {
      db.prepare('UPDATE memories SET content = ?, category = ? WHERE id = ?').run(
        content,
        category,
        existing.id
      );
      return updated;
    }

    const json = readJsonFallback();
    const idx = json.memories.findIndex(m => m.id === existing.id);
    if (idx >= 0) {
      json.memories[idx] = updated;
      writeJsonFallback(json);
    }
    return updated;
  }

  const newMem: Memory = {
    id: `mem-${Date.now()}`,
    key,
    content,
    category,
    createdAt: new Date().toISOString(),
  };

  if (isSupabaseConfigured() && supabase) {
    await ensureSupabaseSeeded();
    await supabase.from('lifeos_memories').insert({
      id: newMem.id,
      key: newMem.key,
      content: newMem.content,
      category: newMem.category,
      created_at: newMem.createdAt,
    });
  }

  const db = ensureInitializedSqlite();
  if (db) {
    db.prepare('INSERT INTO memories (id, key, content, category, created_at) VALUES (?, ?, ?, ?, ?)').run(
      newMem.id,
      newMem.key,
      newMem.content,
      newMem.category,
      newMem.createdAt
    );
    return newMem;
  }

  const json = readJsonFallback();
  json.memories.push(newMem);
  writeJsonFallback(json);
  return newMem;
}

export async function deleteMemory(id: string): Promise<boolean> {
  let deleted = false;

  if (isSupabaseConfigured() && supabase) {
    const { error } = await supabase.from('lifeos_memories').delete().eq('id', id);
    if (!error) deleted = true;
  }

  const db = ensureInitializedSqlite();
  if (db) {
    const existing = db.prepare('SELECT id FROM memories WHERE id = ?').get(id);
    if (existing) {
      db.prepare('DELETE FROM memories WHERE id = ?').run(id);
      return true;
    }
    return deleted;
  }

  const json = readJsonFallback();
  const initialLen = json.memories.length;
  json.memories = json.memories.filter(m => m.id !== id);
  if (json.memories.length === initialLen) return deleted;
  writeJsonFallback(json);
  return true;
}

// ------------------- HABITS REPOSITORY -------------------

export async function getHabits(): Promise<Habit[]> {
  if (isSupabaseConfigured() && supabase) {
    await ensureSupabaseSeeded();
    const { data, error } = await supabase.from('lifeos_habits').select('*').order('id');
    if (!error && data) {
      return data.map(row => ({
        id: String(row.id),
        name: String(row.name),
        category: String(row.category),
        icon: String(row.icon),
        targetDays: (row.target_days as number[]) || [0, 1, 2, 3, 4, 5, 6],
        completedDates: (row.completed_dates as string[]) || [],
        streak: Number(row.streak ?? 0),
        color: String(row.color || '#6366f1'),
      }));
    }
  }

  const db = ensureInitializedSqlite();
  if (db) {
    return db.prepare('SELECT * FROM habits').all().map(mapHabitRow);
  }

  return readJsonFallback().habits;
}

export async function toggleHabitDay(habitId: string, dateStr: string): Promise<Habit | null> {
  const habits = await getHabits();
  const habit = habits.find(h => h.id === habitId);
  if (!habit) return null;

  const isCompleted = habit.completedDates.includes(dateStr);
  const nextDates = isCompleted
    ? habit.completedDates.filter(d => d !== dateStr)
    : [...habit.completedDates, dateStr];
  const nextStreak = isCompleted ? Math.max(0, habit.streak - 1) : habit.streak + 1;

  const updated: Habit = {
    ...habit,
    completedDates: nextDates,
    streak: nextStreak,
  };

  if (isSupabaseConfigured() && supabase) {
    const { error } = await supabase
      .from('lifeos_habits')
      .update({ completed_dates: nextDates, streak: nextStreak })
      .eq('id', habitId);
    if (error) console.error('Supabase error on habit toggle:', error);
  }

  const db = ensureInitializedSqlite();
  if (db) {
    db.prepare('UPDATE habits SET completed_dates = ?, streak = ? WHERE id = ?').run(
      JSON.stringify(nextDates),
      nextStreak,
      habitId
    );
    return updated;
  }

  const json = readJsonFallback();
  const target = json.habits.find(h => h.id === habitId);
  if (target) {
    target.completedDates = nextDates;
    target.streak = nextStreak;
    writeJsonFallback(json);
  }
  return updated;
}

// ------------------- PROFILE & CHAT REPOSITORY -------------------

export async function getUserProfile(): Promise<UserProfile> {
  if (isSupabaseConfigured() && supabase) {
    await ensureSupabaseSeeded();
    const { data, error } = await supabase
      .from('lifeos_profiles')
      .select('*')
      .eq('id', 'default_user')
      .maybeSingle();
    if (!error && data) {
      return {
        name: String(data.name),
        greetingTitle: String(data.greeting_title),
        email: data.email ? String(data.email) : undefined,
        dailyTaskGoal: Number(data.daily_task_goal ?? 6),
        focusGoalMinutes: Number(data.focus_goal_minutes ?? 120),
        aiTone: String(data.ai_tone || 'friendly') as UserProfile['aiTone'],
        theme: String(data.theme || 'dark') as UserProfile['theme'],
        openaiApiKey: data.openai_api_key ? String(data.openai_api_key) : undefined,
        aiModel: data.ai_model ? String(data.ai_model) : undefined,
        geminiApiKey: data.gemini_api_key ? String(data.gemini_api_key) : undefined,
      };
    }
  }

  const db = ensureInitializedSqlite();
  if (db) {
    const row = db.prepare('SELECT * FROM profiles WHERE id = ?').get('default_user');
    if (row) {
      return {
        name: String(row.name),
        greetingTitle: String(row.greeting_title),
        email: row.email ? String(row.email) : undefined,
        dailyTaskGoal: Number(row.daily_task_goal ?? 6),
        focusGoalMinutes: Number(row.focus_goal_minutes ?? 120),
        aiTone: String(row.ai_tone || 'friendly') as UserProfile['aiTone'],
        theme: String(row.theme || 'dark') as UserProfile['theme'],
        openaiApiKey: row.openai_api_key ? String(row.openai_api_key) : undefined,
        aiModel: row.ai_model ? String(row.ai_model) : undefined,
        geminiApiKey: row.gemini_api_key ? String(row.gemini_api_key) : undefined,
      };
    }
  }

  return readJsonFallback().profile || defaultInitialData.profile;
}

export async function updateUserProfile(updates: Partial<UserProfile>): Promise<UserProfile> {
  const current = await getUserProfile();
  const next: UserProfile = { ...current, ...updates };
  const now = new Date().toISOString();

  if (isSupabaseConfigured() && supabase) {
    await ensureSupabaseSeeded();
    const { error } = await supabase.from('lifeos_profiles').upsert({
      id: 'default_user',
      name: next.name,
      greeting_title: next.greetingTitle,
      email: next.email || null,
      daily_task_goal: next.dailyTaskGoal,
      focus_goal_minutes: next.focusGoalMinutes,
      ai_tone: next.aiTone,
      theme: next.theme,
      openai_api_key: next.openaiApiKey || null,
      ai_model: next.aiModel || 'gpt-4o-mini',
      gemini_api_key: next.geminiApiKey || null,
      updated_at: now,
    });
    if (error) console.error('Supabase error on profile update:', error);
  }

  const db = ensureInitializedSqlite();
  if (db) {
    db.prepare(`
      INSERT OR REPLACE INTO profiles (
        id, name, greeting_title, email, daily_task_goal, focus_goal_minutes,
        ai_tone, theme, openai_api_key, ai_model, gemini_api_key, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      'default_user',
      next.name,
      next.greetingTitle,
      next.email || null,
      next.dailyTaskGoal ?? 6,
      next.focusGoalMinutes ?? 120,
      next.aiTone || 'friendly',
      next.theme || 'dark',
      next.openaiApiKey || null,
      next.aiModel || 'gpt-4o-mini',
      next.geminiApiKey || null,
      now
    );
    return next;
  }

  const json = readJsonFallback();
  json.profile = next;
  writeJsonFallback(json);
  return next;
}

export async function getChatHistory(): Promise<ChatMessage[]> {
  if (isSupabaseConfigured() && supabase) {
    await ensureSupabaseSeeded();
    const { data, error } = await supabase
      .from('lifeos_chat_messages')
      .select('*')
      .order('timestamp', { ascending: true })
      .limit(100);
    if (!error && data) {
      return data.map(row => ({
        id: String(row.id),
        sender: String(row.sender) as ChatMessage['sender'],
        text: String(row.text),
        timestamp: String(row.timestamp),
        receipt: (row.receipt as ChatMessage['receipt']) || undefined,
      }));
    }
  }

  const db = ensureInitializedSqlite();
  if (db) {
    return db
      .prepare('SELECT * FROM chat_messages ORDER BY timestamp ASC LIMIT 100')
      .all()
      .map(row => ({
        id: String(row.id),
        sender: String(row.sender) as ChatMessage['sender'],
        text: String(row.text),
        timestamp: String(row.timestamp),
        receipt: row.receipt ? JSON.parse(String(row.receipt)) : undefined,
      }));
  }

  return readJsonFallback().chatHistory || [];
}

export async function saveChatMessage(msg: ChatMessage): Promise<void> {
  if (isSupabaseConfigured() && supabase) {
    await ensureSupabaseSeeded();
    const { error } = await supabase.from('lifeos_chat_messages').insert({
      id: msg.id,
      sender: msg.sender,
      text: msg.text,
      timestamp: msg.timestamp,
      receipt: msg.receipt || null,
    });
    if (error) console.error('Supabase error on chat save:', error);
  }

  const db = ensureInitializedSqlite();
  if (db) {
    db.prepare(`
      INSERT OR REPLACE INTO chat_messages (id, sender, text, timestamp, receipt)
      VALUES (?, ?, ?, ?, ?)
    `).run(msg.id, msg.sender, msg.text, msg.timestamp, msg.receipt ? JSON.stringify(msg.receipt) : null);

    // Keep latest 100 messages
    db.exec(`
      DELETE FROM chat_messages
      WHERE id NOT IN (
        SELECT id FROM chat_messages ORDER BY timestamp DESC LIMIT 100
      )
    `);
    return;
  }

  const json = readJsonFallback();
  if (!json.chatHistory) json.chatHistory = [];
  json.chatHistory.push(msg);
  if (json.chatHistory.length > 100) {
    json.chatHistory = json.chatHistory.slice(-100);
  }
  writeJsonFallback(json);
}

// ------------------- FOCUS SESSIONS REPOSITORY -------------------

export async function getFocusSessions(): Promise<FocusSession[]> {
  if (isSupabaseConfigured() && supabase) {
    await ensureSupabaseSeeded();
    const { data, error } = await supabase
      .from('lifeos_focus_sessions')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(50);
    if (!error && data) {
      return data.map(row => ({
        id: String(row.id),
        mode: String(row.mode || 'focus') as FocusSession['mode'],
        durationSeconds: Number(row.duration_seconds ?? 1500),
        elapsedSeconds: Number(row.elapsed_seconds ?? 0),
        taskId: row.task_id ? String(row.task_id) : undefined,
        taskTitle: row.task_title ? String(row.task_title) : undefined,
        ambientTrack: String(row.ambient_track || 'none') as FocusSession['ambientTrack'],
        completed: Boolean(row.completed),
        createdAt: String(row.created_at),
      }));
    }
  }

  const db = ensureInitializedSqlite();
  if (db) {
    return db
      .prepare('SELECT * FROM focus_sessions ORDER BY created_at DESC LIMIT 50')
      .all()
      .map(mapFocusSessionRow);
  }

  return readJsonFallback().focusSessions || [];
}

export async function createFocusSession(
  sessionData: Omit<FocusSession, 'id' | 'createdAt'> & { id?: string }
): Promise<FocusSession> {
  const newSession: FocusSession = {
    ...sessionData,
    id: sessionData.id || `focus-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    createdAt: new Date().toISOString(),
  };

  if (isSupabaseConfigured() && supabase) {
    await ensureSupabaseSeeded();
    const { error } = await supabase.from('lifeos_focus_sessions').insert({
      id: newSession.id,
      mode: newSession.mode,
      duration_seconds: newSession.durationSeconds,
      elapsed_seconds: newSession.elapsedSeconds,
      task_id: newSession.taskId || null,
      task_title: newSession.taskTitle || null,
      ambient_track: newSession.ambientTrack,
      completed: newSession.completed,
      created_at: newSession.createdAt,
    });
    if (error) console.error('Supabase error on focus session save:', error);
  }

  const db = ensureInitializedSqlite();
  if (db) {
    db.prepare(`
      INSERT INTO focus_sessions (
        id, mode, duration_seconds, elapsed_seconds, task_id, task_title, ambient_track, completed, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      newSession.id,
      newSession.mode,
      newSession.durationSeconds,
      newSession.elapsedSeconds,
      newSession.taskId || null,
      newSession.taskTitle || null,
      newSession.ambientTrack,
      newSession.completed ? 1 : 0,
      newSession.createdAt
    );
    return newSession;
  }

  const json = readJsonFallback();
  if (!json.focusSessions) json.focusSessions = [];
  json.focusSessions.unshift(newSession);
  writeJsonFallback(json);
  return newSession;
}

export async function deleteFocusSession(id: string): Promise<boolean> {
  let deleted = false;

  if (isSupabaseConfigured() && supabase) {
    const { error } = await supabase.from('lifeos_focus_sessions').delete().eq('id', id);
    if (!error) deleted = true;
    else console.error('Supabase error on focus session delete:', error);
  }

  const db = ensureInitializedSqlite();
  if (db) {
    const existing = db.prepare('SELECT id FROM focus_sessions WHERE id = ?').get(id);
    if (existing) {
      db.prepare('DELETE FROM focus_sessions WHERE id = ?').run(id);
      return true;
    }
    return deleted;
  }

  const json = readJsonFallback();
  const list = json.focusSessions || [];
  const initialLen = list.length;
  json.focusSessions = list.filter(s => s.id !== id);
  if (json.focusSessions.length === initialLen) return deleted;
  writeJsonFallback(json);
  return true;
}

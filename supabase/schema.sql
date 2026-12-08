-- Trailhead / LifeOS Supabase PostgreSQL Schema
-- Run this in your Supabase SQL Editor when connecting Supabase PostgreSQL

-- 1. Tasks Table
CREATE TABLE IF NOT EXISTS lifeos_tasks (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed', 'archived')),
  priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('high', 'medium', 'low')),
  category TEXT NOT NULL DEFAULT 'Work' CHECK (category IN ('Work', 'Personal', 'Study', 'Health', 'Finance', 'Meeting', 'Creative', 'Other')),
  due_date TEXT,
  due_time TEXT,
  recurrence TEXT NOT NULL DEFAULT 'none' CHECK (recurrence IN ('none', 'daily', 'weekly', 'weekdays', 'monthly')),
  subtasks JSONB DEFAULT '[]'::jsonb,
  tags TEXT[] DEFAULT ARRAY[]::TEXT[],
  estimated_minutes INTEGER DEFAULT 30,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);

-- 2. Reminders Table
CREATE TABLE IF NOT EXISTS lifeos_reminders (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  date_time TIMESTAMPTZ NOT NULL,
  priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('high', 'medium', 'low')),
  is_completed BOOLEAN NOT NULL DEFAULT FALSE,
  snoozed_until TIMESTAMPTZ,
  task_id TEXT REFERENCES lifeos_tasks(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Memories Table (AI Memory)
CREATE TABLE IF NOT EXISTS lifeos_memories (
  id TEXT PRIMARY KEY,
  key TEXT NOT NULL UNIQUE,
  content TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'fact' CHECK (category IN ('preference', 'fact', 'schedule', 'goal')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Habits Table
CREATE TABLE IF NOT EXISTS lifeos_habits (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Health',
  icon TEXT NOT NULL DEFAULT 'Sparkles',
  target_days INTEGER[] DEFAULT ARRAY[0,1,2,3,4,5,6],
  completed_dates TEXT[] DEFAULT ARRAY[]::TEXT[],
  streak INTEGER DEFAULT 0,
  color TEXT DEFAULT '#6366f1',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. User Profile Table
CREATE TABLE IF NOT EXISTS lifeos_profiles (
  id TEXT PRIMARY KEY DEFAULT 'default_user',
  name TEXT NOT NULL DEFAULT 'Nayan',
  greeting_title TEXT NOT NULL DEFAULT 'Productivity Architect',
  email TEXT,
  daily_task_goal INTEGER DEFAULT 6,
  focus_goal_minutes INTEGER DEFAULT 120,
  ai_tone TEXT DEFAULT 'friendly' CHECK (ai_tone IN ('concise', 'friendly', 'executive', 'motivational')),
  theme TEXT DEFAULT 'dark',
  openai_api_key TEXT,
  ai_model TEXT DEFAULT 'gpt-4o-mini',
  gemini_api_key TEXT,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. Chat History Table
CREATE TABLE IF NOT EXISTS lifeos_chat_messages (
  id TEXT PRIMARY KEY,
  sender TEXT NOT NULL CHECK (sender IN ('user', 'assistant')),
  text TEXT NOT NULL,
  timestamp TIMESTAMPTZ DEFAULT NOW(),
  receipt JSONB
);

-- 7. Focus Sessions Table
CREATE TABLE IF NOT EXISTS lifeos_focus_sessions (
  id TEXT PRIMARY KEY,
  mode TEXT NOT NULL DEFAULT 'focus' CHECK (mode IN ('focus', 'shortBreak', 'longBreak')),
  duration_seconds INTEGER NOT NULL DEFAULT 1500,
  elapsed_seconds INTEGER NOT NULL DEFAULT 0,
  task_id TEXT,
  task_title TEXT,
  ambient_track TEXT NOT NULL DEFAULT 'none',
  completed BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_tasks_status ON lifeos_tasks(status);
CREATE INDEX IF NOT EXISTS idx_tasks_due_date ON lifeos_tasks(due_date);
CREATE INDEX IF NOT EXISTS idx_reminders_datetime ON lifeos_reminders(date_time);
CREATE INDEX IF NOT EXISTS idx_chat_timestamp ON lifeos_chat_messages(timestamp);
CREATE INDEX IF NOT EXISTS idx_focus_created_at ON lifeos_focus_sessions(created_at);

-- Open row-level access for personal app workspace (customize with auth.uid() if multi-user)
ALTER TABLE lifeos_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE lifeos_reminders ENABLE ROW LEVEL SECURITY;
ALTER TABLE lifeos_memories ENABLE ROW LEVEL SECURITY;
ALTER TABLE lifeos_habits ENABLE ROW LEVEL SECURITY;
ALTER TABLE lifeos_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE lifeos_chat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE lifeos_focus_sessions ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  CREATE POLICY "Allow all tasks access" ON lifeos_tasks FOR ALL USING (true) WITH CHECK (true);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE POLICY "Allow all reminders access" ON lifeos_reminders FOR ALL USING (true) WITH CHECK (true);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE POLICY "Allow all memories access" ON lifeos_memories FOR ALL USING (true) WITH CHECK (true);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE POLICY "Allow all habits access" ON lifeos_habits FOR ALL USING (true) WITH CHECK (true);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE POLICY "Allow all profiles access" ON lifeos_profiles FOR ALL USING (true) WITH CHECK (true);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE POLICY "Allow all chat access" ON lifeos_chat_messages FOR ALL USING (true) WITH CHECK (true);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE POLICY "Allow all focus sessions access" ON lifeos_focus_sessions FOR ALL USING (true) WITH CHECK (true);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

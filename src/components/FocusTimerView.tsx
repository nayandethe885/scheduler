'use client';

import React, { useState, useEffect, useCallback } from 'react';
import confetti from 'canvas-confetti';
import { motion } from 'framer-motion';
import { 
  Play, 
  Pause, 
  RotateCcw, 
  CloudRain, 
  Wind, 
  Radio, 
  Flame,
  Compass,
  Save,
  Check,
  Trash2,
  Database
} from 'lucide-react';
import { Task, FocusSession } from '@/types';
import { ambientSound } from '@/lib/ambient-sound';
import { sound } from '@/lib/sound';

interface FocusTimerViewProps {
  tasks: Task[];
  onCompleteTask: (task: Task) => Promise<void>;
}

export default function FocusTimerView({ tasks }: FocusTimerViewProps) {
  const [mode, setMode] = useState<'focus' | 'shortBreak' | 'longBreak'>('focus');
  const [duration, setDuration] = useState(25 * 60);
  const [timeLeft, setTimeLeft] = useState(25 * 60);
  const [isRunning, setIsRunning] = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState<string>('');
  const [ambientTrack, setAmbientTrack] = useState<'none' | 'rain' | 'whitenoise' | 'drone'>('none');
  const [completedSessions, setCompletedSessions] = useState(0);
  const [savedSessions, setSavedSessions] = useState<FocusSession[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  const pendingTasks = tasks.filter(t => t.status !== 'completed');

  const fetchSessions = useCallback(async () => {
    try {
      const res = await fetch('/api/focus').then(r => r.json());
      if (res.success && Array.isArray(res.sessions)) {
        setSavedSessions(res.sessions);
        const focusCount = res.sessions.filter(
          (s: FocusSession) => s.mode === 'focus' && (s.completed || s.elapsedSeconds > 0)
        ).length;
        setCompletedSessions(focusCount);
      }
    } catch (err) {
      console.error('Failed to load focus sessions:', err);
    }
  }, []);

  useEffect(() => {
    fetchSessions();
  }, [fetchSessions]);

  const persistSessionToDb = useCallback(
    async (completedFlag: boolean) => {
      const linkedTask = tasks.find(t => t.id === selectedTaskId);
      const elapsedSeconds = completedFlag ? duration : Math.max(0, duration - timeLeft);

      const res = await fetch('/api/focus', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode,
          durationSeconds: duration,
          elapsedSeconds,
          taskId: linkedTask?.id,
          taskTitle: linkedTask?.title,
          ambientTrack,
          completed: completedFlag,
        }),
      }).then(r => r.json());

      if (res.success && res.session) {
        setSavedSessions(prev => [res.session, ...prev]);
        if (mode === 'focus' && (completedFlag || elapsedSeconds > 0)) {
          setCompletedSessions(prev => prev + 1);
        }
      }
    },
    [tasks, selectedTaskId, duration, timeLeft, mode, ambientTrack]
  );

  const handleSelectMode = (newMode: 'focus' | 'shortBreak' | 'longBreak') => {
    setIsRunning(false);
    setMode(newMode);
    const secs = newMode === 'focus' ? 25 * 60 : newMode === 'shortBreak' ? 5 * 60 : 15 * 60;
    setDuration(secs);
    setTimeLeft(secs);
  };

  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined;
    if (isRunning && timeLeft > 0) {
      timer = setInterval(() => {
        setTimeLeft(prev => prev - 1);
      }, 1000);
    } else if (isRunning && timeLeft === 0) {
      setIsRunning(false);
      sound.playNotification();
      persistSessionToDb(true).catch(() => {});
      if (mode === 'focus') {
        try {
          confetti({
            particleCount: 50,
            spread: 60,
            origin: { y: 0.65 },
            colors: ['#d95326', '#141514', '#f4f3ef'],
          });
        } catch {}
      }
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [isRunning, timeLeft, mode, persistSessionToDb]);

  const handleSaveSession = async () => {
    if (isSaving) return;
    setIsSaving(true);
    sound.playClick();
    try {
      await persistSessionToDb(timeLeft === 0);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 2500);
    } catch (err) {
      console.error('Failed to save focus session:', err);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteSession = async (id: string) => {
    sound.playClick();
    try {
      const res = await fetch(`/api/focus?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      }).then(r => r.json());
      if (res.success) {
        setSavedSessions(prev => prev.filter(s => s.id !== id));
      }
    } catch (err) {
      console.error('Failed to delete focus session:', err);
    }
  };

  const handleToggleAmbient = (type: 'rain' | 'whitenoise' | 'drone') => {
    if (ambientTrack === type) {
      ambientSound.stop();
      setAmbientTrack('none');
    } else {
      ambientSound.play(type, 0.25);
      setAmbientTrack(type);
    }
  };

  const handleToggleTimer = () => {
    sound.playClick();
    setIsRunning(!isRunning);
  };

  const handleResetTimer = () => {
    sound.playClick();
    setIsRunning(false);
    setTimeLeft(duration);
  };

  const formatSeconds = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const progressPct = Math.round(((duration - timeLeft) / duration) * 100);

  return (
    <motion.div 
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: "easeOut" }}
      className="max-w-5xl mx-auto space-y-8 pb-16 font-mono"
    >
      {/* 1. Header */}
      <div className="border-[3px] border-black dark:border-white shadow-[6px_6px_0px_#000] dark:shadow-[6px_6px_0px_#fff] bg-white/84 dark:bg-[#161816]/84 backdrop-blur-[3px] p-4 xs:p-6 sm:p-8 flex flex-col md:flex-row md:items-end justify-between gap-4 sm:gap-6 transition-colors duration-200">
        <div className="space-y-2">
          <span className="bg-[#ff4d00] text-white px-2.5 py-0.5 border-2 border-black dark:border-white shadow-[2px_2px_0px_#000] dark:shadow-[2px_2px_0px_#fff] text-xs font-black uppercase tracking-widest inline-block">
            03 // EXPEDITION CHRONOMETER
          </span>
          <h1 className="text-3xl xs:text-4xl sm:text-5xl font-black uppercase tracking-tight text-[#141514] dark:text-[#f4f3ef] font-display-heavy">
            Focus Lab
          </h1>
          <p className="text-[11px] sm:text-xs uppercase tracking-wider font-bold text-[#555] dark:text-[#aaa]">
            HIGH-ALTITUDE CONCENTRATION · AMBIENT FREQUENCIES
          </p>
        </div>

        <div className="flex items-center gap-2 px-3 py-2 border-2 border-black dark:border-white bg-[#ffe600] text-black shadow-[3px_3px_0px_#000] text-xs font-black self-start md:self-auto">
          <Flame className="w-4 h-4 fill-black stroke-black shrink-0" />
          <span className="uppercase">EXPEDITION BLOCKS:</span>
          <span className="text-sm font-black">{completedSessions}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Stopwatch Readout */}
        <div className="lg:col-span-2 border-[3px] border-black dark:border-white shadow-[6px_6px_0px_#000] dark:shadow-[6px_6px_0px_#fff] bg-[#fffdf0]/86 dark:bg-[#181a18]/86 backdrop-blur-[2px] p-4 xs:p-6 sm:p-10 flex flex-col items-center justify-center space-y-6 sm:space-y-8 text-center relative overflow-hidden">
          {/* Background Ambient Pulse when timer is running */}
          {isRunning && (
            <motion.div
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: [1, 1.4, 1], opacity: [0.04, 0.12, 0.04] }}
              transition={{ repeat: Infinity, duration: 2.5, ease: "easeInOut" }}
              className="absolute inset-0 bg-[#ff4d00] pointer-events-none rounded-full"
            />
          )}

          {/* Mode switch buttons */}
          <div className="grid grid-cols-3 sm:flex items-center justify-center gap-1 xs:gap-1.5 sm:gap-2 p-1 border-2 border-black dark:border-white bg-[#ece9df] dark:bg-[#121312] text-xs uppercase shadow-[2px_2px_0px_#000] dark:shadow-[2px_2px_0px_#fff] w-full sm:w-auto max-w-full">
            {[
              { id: 'focus', label: '25M FOCUS' },
              { id: 'shortBreak', label: '05M BREAK' },
              { id: 'longBreak', label: '15M REST' },
            ].map(m => {
              const isSelected = mode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => handleSelectMode(m.id as any)}
                  className={`btn-compact min-w-0 px-1.5 xs:px-3 sm:px-4 py-1.5 xs:py-2 text-[9px] xs:text-[11px] sm:text-xs font-black transition-all cursor-pointer text-center ${
                    isSelected
                      ? 'bg-[#ffe600] text-black border-2 border-black shadow-[2px_2px_0px_#000]'
                      : 'text-[#666] dark:text-[#aaa] hover:text-black dark:hover:text-white'
                  }`}
                >
                  {m.label}
                </button>
              );
            })}
          </div>

          {/* Huge Monospace Digital Chronometer Display */}
          <div className="relative py-2 sm:py-4 flex flex-col items-center justify-center w-full">
            <div className="text-5xl xs:text-7xl md:text-8xl xl:text-9xl font-black tracking-tight text-[#141514] dark:text-[#f4f3ef] leading-none select-none font-mono tabular-nums">
              {formatSeconds(timeLeft)}
            </div>
            
            <div className="text-[10px] xs:text-xs uppercase tracking-widest text-[#555] dark:text-[#bbb] font-black mt-3 sm:mt-4 flex items-center gap-2 text-center">
              <span className={`w-2 h-2 xs:w-2.5 xs:h-2.5 rounded-full shrink-0 ${isRunning ? 'bg-[#ff4d00] animate-ping' : 'bg-[#989a91]'}`} />
              <span className="truncate">{mode === 'focus' ? '// ACTIVE WORK BLOCK' : '// TRAIL RECUPERATION'} — {progressPct}% ELAPSED</span>
            </div>

            {/* Brutalist Hard Border Progress Bar */}
            <div className="w-full max-w-xs sm:max-w-md h-3.5 sm:h-4 border-2 border-black dark:border-white bg-white dark:bg-[#121312] mt-3 sm:mt-4 overflow-hidden shadow-[2px_2px_0px_#000] dark:shadow-[2px_2px_0px_#fff]">
              <motion.div
                className="h-full bg-[#ff4d00]"
                animate={{ width: `${progressPct}%` }}
                transition={{ duration: 0.3, ease: "easeOut" }}
              />
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4 w-full">
            <button
              type="button"
              onClick={handleToggleTimer}
              className={`flex-1 sm:flex-initial px-6 xs:px-8 py-3 xs:py-3.5 text-[11px] xs:text-xs uppercase tracking-widest font-black border-2 border-black dark:border-white shadow-[4px_4px_0px_#000] dark:shadow-[4px_4px_0px_#fff] hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[6px_6px_0px_#000] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none transition-all flex items-center justify-center gap-2 cursor-pointer ${
                isRunning
                  ? 'bg-black text-[#ffe600] dark:bg-white dark:text-black'
                  : 'bg-[#ff4d00] text-white hover:bg-[#e04400]'
              }`}
            >
              {isRunning ? <Pause className="w-4 h-4 fill-current shrink-0" /> : <Play className="w-4 h-4 fill-current shrink-0" />}
              <span>{isRunning ? 'HOLD' : 'COMMENCE FOCUS'}</span>
            </button>

            <button
              type="button"
              onClick={handleResetTimer}
              className="btn-compact p-3 xs:p-3.5 border-2 border-black dark:border-white bg-white dark:bg-[#202020] text-black dark:text-white shadow-[3px_3px_0px_#000] dark:shadow-[3px_3px_0px_#fff] hover:-translate-x-0.5 hover:-translate-y-0.5 active:translate-x-0.5 active:translate-y-0.5 transition cursor-pointer shrink-0"
              title="Reset Timer"
            >
              <RotateCcw className="w-4 h-4 stroke-[2.5]" />
            </button>

            <button
              type="button"
              onClick={handleSaveSession}
              disabled={isSaving}
              className="btn-compact px-5 xs:px-6 py-3 xs:py-3.5 text-[11px] xs:text-xs uppercase tracking-widest font-black border-2 border-black dark:border-white shadow-[4px_4px_0px_#000] dark:shadow-[4px_4px_0px_#fff] transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              title="Save Focus Session to SQL Database"
            >
              {saveSuccess ? (
                <>
                  <Check className="w-4 h-4 stroke-[3] shrink-0" />
                  <span>SAVED TO DB</span>
                </>
              ) : (
                <>
                  <Save className="w-4 h-4 stroke-[2.5] shrink-0" />
                  <span>{isSaving ? 'SAVING...' : 'SAVE'}</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Right 1 Col: Ambient Audio with Equalizer Bars & Task Sync */}
        <div className="space-y-6">
          {/* Ambient Frequencies */}
          <div className="border-[3px] border-black dark:border-white shadow-[5px_5px_0px_#000] dark:shadow-[5px_5px_0px_#fff] bg-[#fffbf0] dark:bg-[#181a18] p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b-2 border-black dark:border-white">
              <div>
                <span className="bg-[#ccff00] text-black px-2 py-0.5 border-2 border-black shadow-[1.5px_1.5px_0px_#000] text-xs font-black uppercase tracking-widest inline-block">
                  AUDIO SYNTH
                </span>
                <h3 className="text-base font-black uppercase tracking-tight text-[#141514] dark:text-[#f4f3ef] font-display-heavy mt-1">
                  Expedition Soundscapes
                </h3>
              </div>

              {/* Animated Audio Equalizer Visualizer Bars */}
              {ambientTrack !== 'none' ? (
                <div className="flex items-end gap-1 h-5">
                  {[0.4, 0.8, 0.3, 0.9, 0.5].map((val, i) => (
                    <motion.div
                      key={i}
                      className="w-1.5 bg-[#ff4d00]"
                      animate={{ height: ['20%', '100%', '30%'] }}
                      transition={{
                        repeat: Infinity,
                        duration: 0.5 + i * 0.12,
                        repeatType: 'reverse',
                        ease: 'easeInOut',
                      }}
                    />
                  ))}
                </div>
              ) : (
                <Radio className="w-4 h-4 text-[#888]" />
              )}
            </div>

            <p className="text-xs font-bold text-[#555] dark:text-[#aaa] uppercase tracking-wider">
              Procedural wind, storm, and drone noise to mask environmental distraction.
            </p>

            <div className="space-y-2.5 text-xs uppercase font-black">
              <button
                type="button"
                onClick={() => handleToggleAmbient('rain')}
                className={`w-full flex items-center justify-between p-3 border-2 border-black dark:border-white shadow-[2px_2px_0px_#000] dark:shadow-[2px_2px_0px_#fff] hover:-translate-x-0.5 hover:-translate-y-0.5 transition cursor-pointer ${
                  ambientTrack === 'rain'
                    ? 'bg-[#ffe600] text-black font-black'
                    : 'bg-white dark:bg-[#202020] text-[#141514] dark:text-[#f4f3ef]'
                }`}
              >
                <div className="flex items-center gap-2">
                  <CloudRain className="w-4 h-4 stroke-[2.5]" />
                  <span>ALPINE RAIN & STORM</span>
                </div>
                <span className="text-[10px] bg-black text-white px-2 py-0.5">{ambientTrack === 'rain' ? 'ACTIVE' : 'START'}</span>
              </button>

              <button
                type="button"
                onClick={() => handleToggleAmbient('whitenoise')}
                className={`w-full flex items-center justify-between p-3 border-2 border-black dark:border-white shadow-[2px_2px_0px_#000] dark:shadow-[2px_2px_0px_#fff] hover:-translate-x-0.5 hover:-translate-y-0.5 transition cursor-pointer ${
                  ambientTrack === 'whitenoise'
                    ? 'bg-[#00e5ff] text-black font-black'
                    : 'bg-white dark:bg-[#202020] text-[#141514] dark:text-[#f4f3ef]'
                }`}
              >
                <div className="flex items-center gap-2">
                  <Wind className="w-4 h-4 stroke-[2.5]" />
                  <span>HIGH-PASS WHITE NOISE</span>
                </div>
                <span className="text-[10px] bg-black text-white px-2 py-0.5">{ambientTrack === 'whitenoise' ? 'ACTIVE' : 'START'}</span>
              </button>

              <button
                type="button"
                onClick={() => handleToggleAmbient('drone')}
                className={`w-full flex items-center justify-between p-3 border-2 border-black dark:border-white shadow-[2px_2px_0px_#000] dark:shadow-[2px_2px_0px_#fff] hover:-translate-x-0.5 hover:-translate-y-0.5 transition cursor-pointer ${
                  ambientTrack === 'drone'
                    ? 'bg-[#ccff00] text-black font-black'
                    : 'bg-white dark:bg-[#202020] text-[#141514] dark:text-[#f4f3ef]'
                }`}
              >
                <div className="flex items-center gap-2">
                  <Compass className="w-4 h-4 stroke-[2.5]" />
                  <span>DEEP CANYON DRONE</span>
                </div>
                <span className="text-[10px] bg-black text-white px-2 py-0.5">{ambientTrack === 'drone' ? 'ACTIVE' : 'START'}</span>
              </button>
            </div>
          </div>

          {/* Target Task Link */}
          <div className="border-[3px] border-black dark:border-white shadow-[5px_5px_0px_#000] dark:shadow-[5px_5px_0px_#fff] bg-[#fffdf0] dark:bg-[#181a18] p-6 space-y-3 font-mono">
            <span className="bg-[#ff4d00] text-white px-2 py-0.5 border-2 border-black shadow-[1.5px_1.5px_0px_#000] text-xs font-black uppercase tracking-widest inline-block">
              EXPEDITION TARGET
            </span>
            <h4 className="text-sm font-black uppercase tracking-tight text-[#141514] dark:text-[#f4f3ef] font-display-heavy">
              Link Focus to Task
            </h4>
            <select
              value={selectedTaskId}
              onChange={e => setSelectedTaskId(e.target.value)}
              className="w-full p-2.5 border-2 border-black dark:border-white shadow-[2px_2px_0px_#000] dark:shadow-[2px_2px_0px_#fff] bg-white dark:bg-[#121312] text-xs font-black text-[#141514] dark:text-[#f4f3ef] uppercase tracking-wider focus:outline-none cursor-pointer"
            >
              <option value="">SELECT TERRAIN TASK...</option>
              {pendingTasks.map(t => (
                <option key={t.id} value={t.id}>{t.title.toUpperCase()}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Saved Focus Sessions Log (SQL Database) */}
      <div className="border-[3px] border-black dark:border-white shadow-[5px_5px_0px_#000] dark:shadow-[5px_5px_0px_#fff] bg-white/86 dark:bg-[#161816]/86 backdrop-blur-[2px] p-4 xs:p-6 space-y-4 font-mono">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b-2 border-black dark:border-white">
          <div className="flex items-center gap-2">
            <span className="bg-[#ccff00] text-black px-2 py-0.5 border-2 border-black shadow-[1.5px_1.5px_0px_#000] text-xs font-black uppercase tracking-widest inline-flex items-center gap-1.5">
              <Database className="w-3.5 h-3.5 stroke-[2.5]" />
              SQL FOCUS LOG
            </span>
            <h3 className="text-sm xs:text-base font-black uppercase tracking-tight text-[#141514] dark:text-[#f4f3ef] font-display-heavy">
              Saved Expedition Sessions ({savedSessions.length})
            </h3>
          </div>
        </div>

        {savedSessions.length === 0 ? (
          <div className="py-6 text-center text-xs font-black text-[#666] dark:text-[#aaa] uppercase border-2 border-dashed border-black/30 dark:border-white/30">
            NO SAVED FOCUS SESSIONS YET — CLICK &quot;SAVE&quot; ABOVE TO STORE IN SQL DATABASE
          </div>
        ) : (
          <div className="space-y-2.5">
            {savedSessions.slice(0, 10).map(session => (
              <div
                key={session.id}
                className="p-3 border-2 border-black dark:border-white shadow-[2px_2px_0px_#000] dark:shadow-[2px_2px_0px_#fff] bg-[#fffdf0] dark:bg-[#202220] flex flex-wrap items-center justify-between gap-3"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`px-2 py-0.5 border border-black text-[10px] font-black uppercase ${
                      session.mode === 'focus'
                        ? 'bg-[#ff4d00] text-white'
                        : session.mode === 'shortBreak'
                        ? 'bg-[#00e5ff] text-black'
                        : 'bg-[#ccff00] text-black'
                    }`}>
                      {session.mode === 'focus' ? 'FOCUS' : session.mode === 'shortBreak' ? 'SHORT BREAK' : 'LONG REST'}
                    </span>
                    <span className="text-xs font-black text-[#141514] dark:text-[#f4f3ef] tabular-nums">
                      {formatSeconds(session.elapsedSeconds)} / {formatSeconds(session.durationSeconds)}
                    </span>
                    {session.completed && (
                      <span className="px-1.5 py-0.5 bg-[#ccff00] text-black border border-black text-[9px] font-black uppercase">
                        COMPLETED
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] font-bold text-[#555] dark:text-[#aaa] truncate">
                    {session.taskTitle ? `TASK: ${session.taskTitle.toUpperCase()}` : 'GENERAL EXPEDITION BLOCK'} · {new Date(session.createdAt).toLocaleString()}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleDeleteSession(session.id)}
                  className="btn-compact p-1.5 border-2 border-black shadow-[2px_2px_0px_#000] cursor-pointer shrink-0"
                  title="Delete saved session"
                >
                  <Trash2 className="w-3.5 h-3.5 stroke-[2.5]" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </motion.div>
  );
}

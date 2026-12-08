'use client';

import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { 
  Search, 
  Plus, 
  Bell, 
  Menu, 
  Sun, 
  Moon,
  Sliders,
  PanelLeft,
  PanelLeftClose,
  LogOut,
  User,
  Download,
} from 'lucide-react';
import { UserProfile } from '@/types';
import { useTheme } from '@/context/ThemeContext';
import { useAuth } from '@/context/AuthContext';

interface NavbarProps {
  profile: UserProfile;
  activeTab?: string;
  isSidebarOpen?: boolean;
  onToggleSidebar?: () => void;
  onOpenNewTask: () => void;
  onOpenNewReminder: () => void;
  onOpenSettings: () => void;
  onOpenInstallModal?: () => void;
  onToggleSidebarMobile: () => void;
  onOpenQuickAI: () => void;
  onSelectTab: (tab: string) => void;
  completionRate: number;
}

export default function Navbar({
  profile,
  activeTab = 'dashboard',
  isSidebarOpen = true,
  onToggleSidebar,
  onOpenNewTask,
  onOpenNewReminder,
  onOpenSettings,
  onOpenInstallModal,
  onToggleSidebarMobile,
  onOpenQuickAI,
  onSelectTab,
  completionRate,
}: NavbarProps) {
  const [time, setTime] = useState<string>('');
  const { theme, toggleTheme } = useTheme();
  const { user, signOut } = useAuth();

  useEffect(() => {
    const updateDateTime = () => {
      const now = new Date();
      setTime(
        now.toLocaleTimeString('en-US', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: false,
        })
      );
    };

    updateDateTime();
    const interval = setInterval(updateDateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  const navLinks = [
    { id: 'dashboard', label: '01 / DASHBOARD', compactLabel: '01 / DASHBOARD' },
    { id: 'tasks', label: '02 / TASKS', compactLabel: '02 / TASKS' },
    { id: 'focus', label: '03 / FOCUS LAB', compactLabel: '03 / FOCUS' },
    { id: 'habits', label: '04 / HABITS', compactLabel: '04 / HABITS' },
    { id: 'ai', label: 'THE COPILOT ↗', compactLabel: 'COPILOT ↗' },
  ];

  return (
    <header className="@container sticky top-0 z-40 w-full max-w-full overflow-x-clip bg-[#f7f4eb] dark:bg-[#0e0f0e] border-b-[3px] border-black dark:border-white px-2.5 xs:px-3.5 sm:px-5 @5xl:px-6 py-2.5 sm:py-3 transition-colors duration-200 shadow-[0_4px_0_0_#000] dark:shadow-[0_4px_0_0_#fff]">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-2 @5xl:gap-3 font-mono min-w-0">
        {/* Left: Brand / Mountain Contour Logo (never squished) */}
        <div className="flex items-center gap-1.5 xs:gap-2.5 shrink-0">
          {/* Universal Sidebar Toggle Button (Desktop & Mobile) */}
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.92 }}
            onClick={onToggleSidebar || onToggleSidebarMobile}
            className="btn-compact p-1.5 xs:p-2 bg-white dark:bg-[#1c1e1c] border-2 border-black dark:border-white shadow-[2px_2px_0px_#000] dark:shadow-[2px_2px_0px_#fff] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none transition text-[#141514] dark:text-[#f4f3ef] cursor-pointer shrink-0"
            aria-label={isSidebarOpen ? 'Collapse sidebar' : 'Open sidebar'}
            title={isSidebarOpen ? 'Collapse sidebar (Ctrl+\\)' : 'Open sidebar (Ctrl+\\)'}
          >
            {isSidebarOpen ? (
              <PanelLeftClose className="w-4 h-4 xs:w-5 xs:h-5 text-[#ff4d00]" />
            ) : (
              <PanelLeft className="w-4 h-4 xs:w-5 xs:h-5 text-[#141514] dark:text-[#f4f3ef]" />
            )}
          </motion.button>

          <button 
            onClick={() => onSelectTab('dashboard')}
            className="btn-raw flex items-center gap-1.5 xs:gap-2 group text-left cursor-pointer shrink-0"
          >
            {/* Trailhead Mountain Peak Glyph with Hover Tilt */}
            <motion.div 
              whileHover={{ scale: 1.1, rotate: -4 }}
              transition={{ type: "spring", stiffness: 450, damping: 20 }}
              className="p-1 xs:p-1.5 bg-[#ffe600] border-2 border-black shadow-[2px_2px_0px_#000] shrink-0"
            >
              <svg 
                className="w-4 h-4 xs:w-5 xs:h-5 text-black" 
                viewBox="0 0 32 28" 
                fill="none" 
                stroke="currentColor" 
                strokeWidth="2.5" 
                strokeLinecap="round" 
                strokeLinejoin="round"
              >
                <path d="M2 24 L10 6 L16 16 L20 10 L30 24 Z" />
              </svg>
            </motion.div>

            <div className="shrink-0">
              <div className="flex items-center gap-1.5">
                <span className="font-extrabold text-xs xs:text-sm sm:text-base tracking-tighter uppercase text-[#141514] dark:text-[#f4f3ef] font-display-heavy whitespace-nowrap">
                  TRAILHEAD
                </span>
              </div>
              <p className="font-bold text-[9px] sm:text-[10px] tracking-widest text-[#141514] dark:text-[#f4f3ef] uppercase whitespace-nowrap hidden @xl:block @5xl:hidden">
                SUPPLY CO. / DENVER
              </p>
            </div>
          </button>
        </div>

        {/* Center: Technical Navigation (container-aware so it fits with or without Sidebar) */}
        <nav className="hidden @5xl:flex items-center justify-center gap-1 @6xl:gap-1.5 @7xl:gap-2 shrink-0">
          {navLinks.map(link => {
            const isActive = activeTab === link.id;
            return (
              <button
                key={link.id}
                onClick={() => onSelectTab(link.id)}
                className={`btn-tab relative text-[10px] @6xl:text-[11px] @7xl:text-xs tracking-wider uppercase px-2 @6xl:px-2.5 py-1.5 font-bold transition-all cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'bg-[#ffe600] text-black border-2 border-black shadow-[2px_2px_0px_#000] @6xl:shadow-[3px_3px_0px_#000] -rotate-1'
                    : 'text-[#141514] dark:text-[#f4f3ef] border-2 border-transparent hover:border-black dark:hover:border-white hover:bg-white dark:hover:bg-[#1a1b1a]'
                }`}
              >
                <span className="@6xl:hidden">{link.compactLabel}</span>
                <span className="hidden @6xl:inline">{link.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Right: Technical Stats, Clock, Switcher, Action Button */}
        <div className="flex items-center gap-1 xs:gap-1.5 @6xl:gap-2 shrink-0">
          {/* Live MST Technical Clock Stamp (shown when center nav is hidden so it never crowds) */}
          <div className="hidden @2xl:flex @5xl:hidden items-center gap-1.5 px-2.5 py-1 text-[10px] sm:text-[11px] font-bold text-black border-2 border-black shadow-[2px_2px_0px_#000] bg-[#ffe600] whitespace-nowrap">
            <span className="w-2 h-2 rounded-full bg-[#ff4d00] animate-pulse shrink-0" />
            <span className="tracking-widest font-black">{time ? `${time} MST` : 'DENVER'}</span>
          </div>

          {/* Search / Copilot Quick Trigger */}
          <motion.button
            whileTap={{ scale: 0.9 }}
            onClick={onOpenQuickAI}
            className="btn-compact p-1.5 xs:p-2 bg-white dark:bg-[#1c1e1c] border-2 border-black dark:border-white shadow-[2px_2px_0px_#000] dark:shadow-[2px_2px_0px_#fff] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none transition text-black dark:text-white cursor-pointer"
            title="Search or Dispatch Copilot"
            aria-label="Search"
          >
            <Search className="w-3.5 h-3.5 xs:w-4 xs:h-4 stroke-[2.5]" />
          </motion.button>

          {/* Dark / Light Mode Switcher with Smooth Rotation Motion */}
          <motion.button
            whileTap={{ scale: 0.85, rotate: 180 }}
            transition={{ duration: 0.25 }}
            onClick={toggleTheme}
            className="btn-compact p-1.5 xs:p-2 bg-white dark:bg-[#1c1e1c] border-2 border-black dark:border-white shadow-[2px_2px_0px_#000] dark:shadow-[2px_2px_0px_#fff] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none transition text-black dark:text-white cursor-pointer"
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {theme === 'dark' ? (
              <Sun className="w-3.5 h-3.5 xs:w-4 xs:h-4 text-[#ffe600] stroke-[2.5]" />
            ) : (
              <Moon className="w-3.5 h-3.5 xs:w-4 xs:h-4 text-[#ff4d00] stroke-[2.5]" />
            )}
          </motion.button>

          {/* Quick Add Reminder */}
          <motion.button
            whileTap={{ scale: 0.9 }}
            onClick={onOpenNewReminder}
            className="btn-compact hidden @lg:flex p-1.5 xs:p-2 bg-white dark:bg-[#1c1e1c] border-2 border-black dark:border-white shadow-[2px_2px_0px_#000] dark:shadow-[2px_2px_0px_#fff] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none transition text-black dark:text-white cursor-pointer"
            title="Add field reminder"
            aria-label="Add reminder"
          >
            <Bell className="w-3.5 h-3.5 xs:w-4 xs:h-4 stroke-[2.5]" />
          </motion.button>

          {/* Download / Install Application Button */}
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.94 }}
            onClick={onOpenInstallModal}
            className="btn-compact flex items-center gap-1 xs:gap-1.5 px-2 @6xl:px-2.5 py-1.5 bg-[#ccff00] hover:bg-[#b8e600] text-black border-2 border-black shadow-[2px_2px_0px_#000] text-[10px] @6xl:text-xs font-black uppercase tracking-wider transition cursor-pointer shrink-0 whitespace-nowrap"
            title="Download & Install Trailhead as Desktop or Mobile App"
            aria-label="Install App"
          >
            <Download className="w-3.5 h-3.5 stroke-[3] animate-bounce shrink-0" />
            <span className="hidden xs:inline">INSTALL</span>
            <span className="hidden @2xl:inline @5xl:hidden">APP</span>
          </motion.button>

          {/* Settings / Configuration */}
          <motion.button
            whileTap={{ scale: 0.9 }}
            onClick={onOpenSettings}
            className="btn-compact p-1.5 xs:p-2 bg-white dark:bg-[#1c1e1c] border-2 border-black dark:border-white shadow-[2px_2px_0px_#000] dark:shadow-[2px_2px_0px_#fff] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none transition text-black dark:text-white cursor-pointer"
            title="Settings & Profile"
            aria-label="Settings"
          >
            <Sliders className="w-3.5 h-3.5 xs:w-4 xs:h-4 stroke-[2.5]" />
          </motion.button>

          {/* Authenticated Explorer Callsign Badge & Sign Out (hidden when open sidebar already shows it) */}
          {user && (
            <div className={`items-center gap-1.5 pl-1 border-l-2 border-black/30 dark:border-white/30 ${
              isSidebarOpen ? 'hidden @3xl:flex @5xl:hidden' : 'hidden @3xl:flex @5xl:hidden @7xl:flex'
            }`}>
              <div 
                className="flex items-center gap-1.5 px-2 py-1 bg-[#ffe600] text-black border-2 border-black shadow-[2px_2px_0px_#000] text-[10px] font-black uppercase tracking-wider"
                title={`Signed in as ${user.email}`}
              >
                <span className="w-2 h-2 rounded-full bg-[#ff4d00] animate-pulse shrink-0" />
                <span className="max-w-[72px] truncate">{user.name}</span>
              </div>

              <motion.button
                whileTap={{ scale: 0.9 }}
                onClick={() => signOut()}
                className="btn-compact p-1.5 xs:p-2 bg-red-100 dark:bg-red-950/80 hover:bg-red-500 hover:text-white border-2 border-black dark:border-white shadow-[2px_2px_0px_#000] dark:shadow-[2px_2px_0px_#fff] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none transition text-red-700 dark:text-red-300 cursor-pointer"
                title="Sign out from Base Station"
                aria-label="Sign out"
              >
                <LogOut className="w-3.5 h-3.5 xs:w-4 xs:h-4 stroke-[2.5]" />
              </motion.button>
            </div>
          )}

          {/* Signature Burnt Orange Action Button with Spring Bounce */}
          <motion.button
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.96 }}
            onClick={onOpenNewTask}
            className="btn-compact flex items-center gap-1 xs:gap-1.5 px-2 xs:px-2.5 @6xl:px-3 py-1.5 sm:py-2 bg-[#ff4d00] hover:bg-[#e04400] text-white border-2 border-black dark:border-white shadow-[2px_2px_0px_#000] sm:shadow-[3px_3px_0px_#000] dark:shadow-[2px_2px_0px_#fff] hover:-translate-x-0.5 hover:-translate-y-0.5 active:translate-x-0.5 active:translate-y-0.5 active:shadow-none font-mono text-[10px] @6xl:text-xs uppercase tracking-wider font-extrabold transition cursor-pointer shrink-0 whitespace-nowrap"
            title="Create new task"
          >
            <Plus className="w-3.5 h-3.5 xs:w-4 xs:h-4 stroke-[3] shrink-0" />
            <span className="hidden @6xl:inline">NEW</span>
            <span className="hidden xs:inline">TASK</span>
          </motion.button>
        </div>
      </div>
    </header>
  );
}

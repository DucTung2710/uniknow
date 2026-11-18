import React, { useState, useEffect, useRef, useMemo } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import {
  LayoutDashboard,
  BookOpenCheck,
  ShieldCheck,
  Swords,
  Trophy,
  GraduationCap,
  MessageSquareHeart,
  Search,
  LogOut,
  Menu,
  X,
  ChevronDown,
  Flame,
  Sparkles,
  Command,
  BookMarked,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  Award,
  Sun,
  Moon,
  Monitor,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useApp, type AppRoute } from '../../context/AppContext';
import {
  UiverseMagicButton,
  UiverseEloBadge,
  UiverseTrustShield,
  UiverseGlassModal,
  UiverseFloatingInput,
} from '../uiverse';
import { PWAInstallButton } from '../uiverse/PWAComponents';
import { QuickAuthModal } from '../auth/QuickAuthModal';
import { playMechanicalClick } from '../../utils/soundEffects';
import type { GradeLevel, ThemeMode } from '../../types';

interface NavItemConfig {
  id: AppRoute;
  label: string;
  compactLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
  badgeTone?: 'blue' | 'purple' | 'amber' | 'emerald';
}

function formatCompactUserName(fullName?: string, username?: string): string {
  const raw = (fullName || username || 'Học Sinh').trim();
  // Extract friendly short name if long title with parentheses (e.g. "Quản Trị Viên Hệ Thống (Admin)" -> "Admin"),
  // while ignoring role/subject tags like "(GV Toán - Lý - Tin THPT)"
  if (/^Quản Trị Viên/i.test(raw)) {
    return 'Quản Trị Viên';
  }
  const parenMatch = raw.match(/\(([^)]+)\)/);
  if (raw.length > 18 && parenMatch?.[1] && !/^GV\b/i.test(parenMatch[1])) {
    return parenMatch[1];
  }
  const cleanName = raw.replace(/\s*\([^)]*\)\s*/g, ' ').trim();
  const words = cleanName.split(/\s+/);
  if (words.length >= 3 && cleanName.length > 16) {
    return words.slice(-2).join(' ');
  }
  return cleanName;
}

export const TopNavbar: React.FC = () => {
  const {
    route,
    setRoute,
    currentUser,
    logout,
    subjects,
    questions,
    setActiveSubjectId,
    selectedGrade,
    setSelectedGrade,
    themeMode,
    resolvedTheme,
    setThemeMode,
    cycleThemeMode,
    isSoundMuted,
    toggleSoundMuted,
  } = useApp();

  const shouldReduceMotion = useReducedMotion();

  // Collapsible Navbar State (persisted in localStorage)
  const [isCollapsed, setIsCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('g10_nav_collapsed') === 'true';
    } catch {
      return false;
    }
  });

  const toggleCollapse = () => {
    playMechanicalClick();
    setIsCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('g10_nav_collapsed', String(next));
      } catch {}
      return next;
    });
  };

  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [paletteGradeFilter, setPaletteGradeFilter] = useState<GradeLevel | 'ALL'>('ALL');
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
  const [quickAuthOpen, setQuickAuthOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  // Sync Command Palette grade filter when opened
  useEffect(() => {
    if (searchOpen) {
      setPaletteGradeFilter(selectedGrade);
    }
  }, [searchOpen, selectedGrade]);

  // Listen to Ctrl + K / Cmd + K & Escape shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setProfileDropdownOpen(false);
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Close Profile Dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    setProfileDropdownOpen(false);
    setMobileMenuOpen(false);
  }, [route]);

  const paletteSubjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return subjects.filter((s) => {
      const gradeMatch =
        paletteGradeFilter === 'ALL' || (s.grade ?? 10) === paletteGradeFilter;
      if (!gradeMatch) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.shortName.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q)
      );
    });
  }, [subjects, paletteGradeFilter, searchQuery]);

  const matchedFormulas = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const results: {
      subjectId: string;
      subjectShort: string;
      formulaTitle: string;
      note: string;
    }[] = [];

    for (const subj of subjects) {
      if (paletteGradeFilter !== 'ALL' && (subj.grade ?? 10) !== paletteGradeFilter) {
        continue;
      }
      for (const ch of subj.chapters) {
        for (const f of ch.formulas) {
          if (
            f.title.toLowerCase().includes(q) ||
            ch.title.toLowerCase().includes(q) ||
            f.note.toLowerCase().includes(q)
          ) {
            results.push({
              subjectId: subj.id,
              subjectShort: subj.shortName,
              formulaTitle: f.title,
              note: f.note,
            });
          }
        }
      }
    }
    return results.slice(0, 4);
  }, [subjects, paletteGradeFilter, searchQuery]);

  const filteredQuestions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return questions
      .filter((item) => {
        if (paletteGradeFilter !== 'ALL' && (item.grade ?? 10) !== paletteGradeFilter) {
          return false;
        }
        return (
          item.topicName.toLowerCase().includes(q) ||
          item.contentTemplate.toLowerCase().includes(q)
        );
      })
      .slice(0, 5);
  }, [questions, paletteGradeFilter, searchQuery]);

  // Hide global topbar when inside Zero-Distraction Exam Room
  if (route === 'exam') return null;

  const mainNavItems: NavItemConfig[] = [
    {
      id: 'dashboard',
      label: 'Bàn Học',
      compactLabel: 'Bàn Học',
      icon: LayoutDashboard,
    },
    {
      id: 'learn',
      label: 'Chuyên Đề & 3D Card',
      compactLabel: 'Chuyên Đề',
      icon: BookOpenCheck,
    },
    {
      id: 'exam',
      label: 'Phòng Thi Chuẩn Hóa',
      compactLabel: 'Phòng Thi',
      icon: ShieldCheck,
      badge: 'Chuẩn hóa',
      badgeTone: 'blue',
    },
    {
      id: 'arena',
      label: 'Đấu trí Học thuật Đối kháng 1-1',
      compactLabel: 'Đối kháng 1-1',
      icon: Swords,
      badge: 'LIVE',
      badgeTone: 'purple',
    },
    {
      id: 'leaderboard',
      label: 'Bảng Vàng',
      compactLabel: 'Bảng Vàng',
      icon: Trophy,
    },
    {
      id: 'teacher',
      label: 'Cổng Giáo Viên',
      compactLabel: 'Giáo Viên',
      icon: GraduationCap,
      badge: currentUser?.role === 'TEACHER' ? 'LMS' : 'GV',
      badgeTone: currentUser?.role === 'TEACHER' ? 'emerald' : 'amber',
    },
    {
      id: 'feedback',
      label: 'Góp Ý',
      compactLabel: 'Góp Ý',
      icon: MessageSquareHeart,
    },
  ];

  const handleNavClick = (targetRoute: AppRoute) => {
    playMechanicalClick();
    setProfileDropdownOpen(false);
    setMobileMenuOpen(false);
    setSearchOpen(false);
    setRoute(targetRoute);
  };

  const compactUserLabel = currentUser
    ? formatCompactUserName(currentUser.fullName, currentUser.username)
    : '';

  const compactRoleOrElo = currentUser
    ? currentUser.role === 'SUPER_ADMIN'
      ? 'ADMIN'
      : currentUser.role === 'TEACHER'
      ? 'GV LMS'
      : `${currentUser.eloRating} ELO`
    : '';

  return (
    <>
      <header className="sticky top-0 z-40 w-full px-2.5 lg:px-3 xl:px-5 py-2.5">
        <div className="max-w-[1440px] mx-auto bg-[#FFFDF9]/90 dark:bg-[#18181B]/90 backdrop-blur-xl border border-[#E6E0D4] dark:border-[#27272A] rounded-2xl shadow-[0_6px_24px_rgba(120,105,80,0.07)] dark:shadow-[0_10px_30px_rgba(0,0,0,0.45)] px-2 sm:px-3 xl:px-4 py-2 flex items-center justify-between gap-1 xl:gap-2">
          {/* ============================================================== */}
          {/* ZONE 1: BRAND LOGO + GRADE SWITCHER + COLLAPSE TOGGLE          */}
          {/* ============================================================== */}
          <div className="flex items-center gap-1.5 sm:gap-2 2xl:gap-3 shrink-0">
            <a
              href="#top"
              onClick={(e) => {
                e.preventDefault();
                handleNavClick('landing');
              }}
              className="flex items-center gap-2 font-display text-xl font-black tracking-tight text-[#1C1917] dark:text-[#F4F4F5] group cursor-pointer whitespace-nowrap shrink-0"
            >
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-[#0284C7] via-[#4F46E5] to-[#7C3AED] flex items-center justify-center text-white text-xs font-black shadow-md shadow-indigo-500/20 group-hover:scale-105 transition-transform">
                  DL
                </div>
                <div className="flex flex-col leading-none">
                  <span className="font-extrabold text-[15px] sm:text-[17px] tracking-tight text-[#1C1917] dark:text-[#F4F4F5]">
                    Deep<span className="text-[#0284C7] dark:text-[#38BDF8]">Learning</span>
                  </span>
                  <span className="font-mono text-[9px] font-bold text-[#78716C] dark:text-[#A1A1AA] tracking-widest uppercase">
                    GDPT 2018
                  </span>
                </div>
              </div>
              <span className="hidden sm:inline-block w-px h-6 bg-[#DFD7C8] dark:bg-[#3F3F46]" />
              <img
                src="/assets/aistudio/fpt-school_0b0beca2.png"
                alt="Trường Phổ Thông FPT"
                className="h-7 w-auto object-contain rounded-lg px-1 py-0.5 bg-transparent dark:bg-white/95 dark:px-1.5"
              />
            </a>

            {/* Segmented Grade Switcher */}
            <div className="hidden min-[1360px]:flex items-center p-0.5 2xl:p-1 rounded-xl bg-[#F5F1E8] dark:bg-[#27272A] border border-[#E2DBD0] dark:border-[#3F3F46] text-[11px] font-mono font-bold shrink-0">
              {(['ALL', 10, 11, 12] as (GradeLevel | 'ALL')[]).map((g) => (
                <button
                  key={String(g)}
                  type="button"
                  onClick={() => {
                    playMechanicalClick();
                    setSelectedGrade(g);
                  }}
                  className={`px-1.5 2xl:px-2 py-1 rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                    selectedGrade === g
                      ? 'bg-[#FFFDF9] dark:bg-[#18181B] text-[#0284C7] dark:text-[#38BDF8] shadow-xs font-black'
                      : 'text-[#78716C] dark:text-[#A1A1AA] hover:text-[#1C1917] dark:hover:text-[#F4F4F5]'
                  }`}
                >
                  {g === 'ALL' ? 'Tất cả' : `K${g}`}
                </button>
              ))}
            </div>

            {/* Collapsible Mode Toggle Button (Desktop >= lg) */}
            <button
              type="button"
              onClick={toggleCollapse}
              aria-pressed={isCollapsed}
              aria-label={
                isCollapsed
                  ? 'Mở rộng thanh điều hướng đầy đủ'
                  : 'Thu gọn thanh điều hướng thành biểu tượng'
              }
              title={
                isCollapsed
                  ? 'Mở rộng thanh điều hướng'
                  : 'Thu gọn thành biểu tượng (Compact)'
              }
              className={`hidden lg:flex items-center justify-center p-1.5 rounded-xl border transition-all cursor-pointer shrink-0 ${
                isCollapsed
                  ? 'bg-[#E0F2FE] dark:bg-[#0284C7]/20 border-[#BAE6FD] dark:border-[#0284C7]/40 text-[#0284C7] dark:text-[#38BDF8]'
                  : 'bg-[#F5F1E8] dark:bg-[#27272A] border-[#DFD7C8] dark:border-[#3F3F46] text-[#78716C] dark:text-[#A1A1AA] hover:text-[#1C1917] dark:hover:text-[#F4F4F5] hover:bg-[#EBE5D8] dark:hover:bg-[#3F3F46]'
              }`}
            >
              {isCollapsed ? (
                <PanelLeftOpen className="w-4 h-4" />
              ) : (
                <PanelLeftClose className="w-4 h-4" />
              )}
            </button>
          </div>

          {/* ============================================================== */}
          {/* ZONE 2: COLLAPSIBLE FLOATING GLASS PILL NAVIGATION (>= lg)     */}
          {/* ============================================================== */}
          <nav
            aria-label="Điều hướng chính"
            className="hidden lg:flex items-center gap-0.5 2xl:gap-1 bg-[#FAF7F2] dark:bg-[#121214]/80 p-1 rounded-xl border border-[#E8E2D6] dark:border-[#27272A]"
          >
            {mainNavItems.map((item) => {
              const isActive = route === item.id;
              const IconComp = item.icon;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  title={isCollapsed ? `${item.label}${item.badge ? ` (${item.badge})` : ''}` : undefined}
                  aria-label={item.label}
                  className={`relative rounded-lg text-[11px] xl:text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1 xl:gap-1.5 whitespace-nowrap shrink-0 ${
                    isCollapsed ? 'p-2' : 'px-1.5 xl:px-2 2xl:px-2.5 py-1.5'
                  } ${
                    isActive
                      ? 'text-[#0284C7] dark:text-[#38BDF8] font-bold'
                      : 'text-[#57534E] dark:text-[#A1A1AA] hover:text-[#1C1917] dark:hover:text-[#F4F4F5] hover:bg-[#F2ECE1]/60 dark:hover:bg-[#27272A]/70'
                  }`}
                >
                  {isActive && (
                    <motion.div
                      layoutId="activeNavPill"
                      className="absolute inset-0 z-0 bg-[#FFFDF9] dark:bg-[#27272A] border border-[#DFD7C8] dark:border-[#3F3F46] rounded-lg shadow-xs"
                      transition={
                        shouldReduceMotion
                          ? { duration: 0 }
                          : { type: 'spring', stiffness: 420, damping: 32 }
                      }
                    />
                  )}

                  <IconComp
                    className={`relative z-10 transition-transform shrink-0 ${
                      isCollapsed ? 'w-4 h-4' : 'w-3 h-3 xl:w-3.5 xl:h-3.5'
                    } ${isActive ? 'text-[#0284C7] dark:text-[#38BDF8] scale-110' : 'text-[#78716C] dark:text-[#A1A1AA]'}`}
                  />

                  {!isCollapsed && (
                    <>
                      <span className="relative z-10 hidden 2xl:inline">{item.label}</span>
                      <span className="relative z-10 2xl:hidden">{item.compactLabel}</span>
                    </>
                  )}

                  {!isCollapsed && item.badge && (
                    <span
                      className={`relative z-10 hidden 2xl:inline-flex text-[9px] font-mono px-1.5 py-0.5 rounded-full font-bold uppercase tracking-wider leading-none ${
                        item.badgeTone === 'purple'
                          ? 'bg-[#F3E8FF] dark:bg-[#7C3AED]/20 text-[#7C3AED] dark:text-[#C4B5FD] border border-[#DDD6FE] dark:border-[#7C3AED]/40'
                          : item.badgeTone === 'emerald'
                          ? 'bg-[#D1FAE5] dark:bg-[#059669]/20 text-[#059669] dark:text-[#34D399] border border-[#A7F3D0] dark:border-[#059669]/40'
                          : item.badgeTone === 'amber'
                          ? 'bg-[#FEF3C7] dark:bg-[#D97706]/20 text-[#D97706] dark:text-[#FBBF24] border border-[#FDE68A] dark:border-[#D97706]/40'
                          : 'bg-[#E0F2FE] dark:bg-[#0284C7]/20 text-[#0284C7] dark:text-[#38BDF8] border border-[#BAE6FD] dark:border-[#0284C7]/40'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}

                  {isCollapsed && item.id === 'arena' && (
                    <span
                      aria-hidden="true"
                      className="relative z-10 w-1.5 h-1.5 rounded-full bg-[#7C3AED]"
                    />
                  )}
                </button>
              );
            })}

            {/* Admin Suite exclusive tab for Super Admin */}
            {currentUser?.role === 'SUPER_ADMIN' && (
              <button
                type="button"
                onClick={() => handleNavClick('admin')}
                title={isCollapsed ? 'Trung Tâm Quản Trị (Admin Suite)' : undefined}
                aria-label="Trung Tâm Quản Trị"
                className={`relative rounded-lg text-[11px] xl:text-xs font-bold transition-all cursor-pointer flex items-center gap-1 xl:gap-1.5 whitespace-nowrap shrink-0 ${
                  isCollapsed ? 'p-2' : 'px-1.5 xl:px-2 py-1.5'
                } ${
                  route === 'admin'
                    ? 'bg-[#FEF3C7] dark:bg-[#D97706]/25 text-[#B45309] dark:text-[#FBBF24] border border-[#FDE68A] dark:border-[#D97706]/40 shadow-xs'
                    : 'text-[#B45309] dark:text-[#FBBF24] hover:bg-[#FEF3C7]/60 dark:hover:bg-[#D97706]/15'
                }`}
              >
                <Sparkles
                  className={`${
                    isCollapsed ? 'w-4 h-4' : 'w-3 h-3 xl:w-3.5 xl:h-3.5'
                  } text-[#D97706] dark:text-[#FBBF24] shrink-0`}
                />
                {!isCollapsed && <span>Admin</span>}
              </button>
            )}
          </nav>

          {/* ============================================================== */}
          {/* ZONE 3: CONTROLS (SOUND, THEME, PWA, SEARCH) + PROFILE + MENU  */}
          {/* ============================================================== */}
          <div className="flex items-center gap-1 sm:gap-1.5 2xl:gap-2 shrink-0">
            {/* Sound Mute/Unmute Toggle */}
            <button
              type="button"
              data-testid="sound-toggle-btn"
              onClick={toggleSoundMuted}
              aria-pressed={!isSoundMuted}
              aria-label={isSoundMuted ? 'Bật hiệu ứng âm thanh' : 'Tắt hiệu ứng âm thanh'}
              title={isSoundMuted ? 'Âm thanh đang tắt (Nhấn để bật)' : 'Âm thanh đang bật (Nhấn để tắt)'}
              className={`w-8 h-8 rounded-xl border flex items-center justify-center transition-all cursor-pointer shrink-0 ${
                isSoundMuted
                  ? 'bg-[#FFF1F2] dark:bg-[#E11D48]/15 border-[#FECDD3] dark:border-[#E11D48]/35 text-[#BE123C] dark:text-[#FDA4AF]'
                  : 'bg-[#F5F1E8] dark:bg-[#27272A] border-[#DFD7C8] dark:border-[#3F3F46] text-[#57534E] dark:text-[#D4D4D8] hover:border-[#0284C7] hover:text-[#0284C7] dark:hover:text-[#38BDF8]'
              }`}
            >
              {isSoundMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            </button>

            {/* Theme Mode Toggle (Light / Dark / System) */}
            <button
              type="button"
              data-testid="theme-toggle-btn"
              onClick={() => {
                playMechanicalClick();
                cycleThemeMode();
              }}
              aria-label={`Chuyển giao diện (Hiện tại: ${themeMode === 'dark' ? 'Tối' : themeMode === 'system' ? 'Hệ thống' : 'Sáng'})`}
              title={`Giao diện: ${themeMode === 'dark' ? 'Tối (Dark)' : themeMode === 'system' ? `Hệ thống (${resolvedTheme === 'dark' ? 'Tối' : 'Sáng'})` : 'Sáng (Light)'} — Nhấn để đổi`}
              className={`w-8 h-8 rounded-xl border flex items-center justify-center transition-all cursor-pointer shrink-0 ${
                resolvedTheme === 'dark'
                  ? 'bg-[#27272A] border-[#3F3F46] text-[#FBBF24] hover:border-[#FBBF24]/60'
                  : 'bg-[#F5F1E8] border-[#DFD7C8] text-[#57534E] hover:border-[#0284C7] hover:text-[#0284C7]'
              }`}
            >
              {themeMode === 'system' ? (
                <Monitor className="w-3.5 h-3.5" />
              ) : resolvedTheme === 'dark' ? (
                <Moon className="w-3.5 h-3.5" />
              ) : (
                <Sun className="w-3.5 h-3.5" />
              )}
            </button>

            {/* Compact PWA Install Button (>= sm) */}
            <PWAInstallButton compact className="hidden sm:inline-flex" />

            {/* Quick Search Command Button */}
            <button
              type="button"
              onClick={() => {
                playMechanicalClick();
                setSearchOpen(true);
              }}
              aria-label="Tìm kiếm công thức"
              className="flex items-center gap-1.5 px-2 xl:px-2.5 py-1.5 rounded-xl bg-[#F5F1E8] dark:bg-[#27272A] border border-[#DFD7C8] dark:border-[#3F3F46] text-xs text-[#57534E] dark:text-[#D4D4D8] hover:text-[#1C1917] dark:hover:text-[#F4F4F5] hover:border-[#0284C7] transition-all cursor-pointer whitespace-nowrap shrink-0"
            >
              <Search className="w-3.5 h-3.5 text-[#78716C] dark:text-[#A1A1AA]" />
              {!isCollapsed && (
                <span className="hidden 2xl:inline text-[11px] font-medium">
                  Tìm công thức...
                </span>
              )}
              <kbd className="hidden xl:inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#FFFDF9] dark:bg-[#18181B] border border-[#E2DBD0] dark:border-[#3F3F46] font-mono text-[9px] text-[#78716C] dark:text-[#A1A1AA]">
                <Command className="w-2.5 h-2.5" />K
              </kbd>
            </button>

            {/* Auth / Compact User Profile Chip */}
            {currentUser ? (
              <div className="relative" ref={profileRef}>
                <button
                  type="button"
                  onClick={() => {
                    playMechanicalClick();
                    setProfileDropdownOpen((prev) => !prev);
                  }}
                  aria-expanded={profileDropdownOpen}
                  aria-label="Mở hồ sơ tài khoản"
                  className="flex items-center gap-2 p-1 sm:pr-2.5 rounded-xl bg-[#FFFDF9] dark:bg-[#27272A] border border-[#DFD7C8] dark:border-[#3F3F46] hover:border-[#0284C7] shadow-xs transition-all cursor-pointer whitespace-nowrap shrink-0 group"
                >
                  <div
                    className={`w-7 h-7 rounded-lg text-white flex items-center justify-center font-bold text-xs shadow-xs ${
                      currentUser.role === 'SUPER_ADMIN'
                        ? 'bg-gradient-to-tr from-[#F59E0B] to-[#E11D48] ring-2 ring-[#F59E0B]/30'
                        : currentUser.role === 'TEACHER'
                        ? 'bg-gradient-to-tr from-[#10B981] to-[#0D9488] ring-2 ring-[#10B981]/30'
                        : 'bg-gradient-to-tr from-[#0284C7] to-[#4F46E5] ring-2 ring-[#0284C7]/25'
                    }`}
                  >
                    {compactUserLabel.charAt(0).toUpperCase()}
                  </div>
                  <div className="hidden sm:flex flex-col text-left leading-tight">
                    <span className="text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5] max-w-[92px] xl:max-w-[112px] truncate">
                      {compactUserLabel}
                    </span>
                    <span
                      className={`font-mono text-[10px] font-bold tabular-nums ${
                        currentUser.role === 'SUPER_ADMIN'
                          ? 'text-[#B45309] dark:text-[#FBBF24]'
                          : currentUser.role === 'TEACHER'
                          ? 'text-[#059669] dark:text-[#34D399]'
                          : 'text-[#0284C7] dark:text-[#38BDF8]'
                      }`}
                    >
                      {compactRoleOrElo}
                    </span>
                  </div>
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-[#78716C] dark:text-[#A1A1AA] hidden xl:block transition-transform duration-150 ${
                      profileDropdownOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {/* Profile Popover Dropdown Card */}
                <AnimatePresence>
                  {profileDropdownOpen && (
                    <motion.div
                      initial={
                        shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.95 }
                      }
                      animate={
                        shouldReduceMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }
                      }
                      exit={
                        shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.95 }
                      }
                      transition={{ duration: 0.15 }}
                      className="absolute right-0 mt-2 w-80 rounded-2xl bg-[#FFFDF9] dark:bg-[#18181B] border border-[#E6E0D4] dark:border-[#27272A] shadow-2xl p-4 z-50 space-y-3.5 text-xs text-[#1C1917] dark:text-[#F4F4F5]"
                    >
                      {/* Summary Header */}
                      <div className="border-b border-[#E6E0D4] dark:border-[#27272A] pb-3 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`font-mono text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider border ${
                              currentUser.role === 'SUPER_ADMIN'
                                ? 'bg-[#FEF3C7] dark:bg-[#D97706]/20 text-[#B45309] dark:text-[#FBBF24] border-[#FDE68A] dark:border-[#D97706]/40'
                                : currentUser.role === 'TEACHER'
                                ? 'bg-[#D1FAE5] dark:bg-[#059669]/20 text-[#047857] dark:text-[#34D399] border-[#A7F3D0] dark:border-[#059669]/40'
                                : 'bg-[#E0F2FE] dark:bg-[#0284C7]/20 text-[#0369A1] dark:text-[#38BDF8] border-[#BAE6FD] dark:border-[#0284C7]/40'
                            }`}
                          >
                            {currentUser.role === 'SUPER_ADMIN'
                              ? 'Root Admin'
                              : currentUser.role === 'TEACHER'
                              ? 'Giáo Viên LMS'
                              : 'Học Sinh THPT'}
                          </span>
                          <div className="flex items-center gap-2 font-mono text-[11px] font-bold">
                            <span className="flex items-center gap-1 text-[#EA580C] dark:text-[#FB923C] tabular-nums">
                              <Flame className="w-3.5 h-3.5 fill-[#EA580C]" />
                              {currentUser.streakDays}d
                            </span>
                            <span className="flex items-center gap-1 text-[#4F46E5] dark:text-[#A5B4FC] tabular-nums">
                              <Award className="w-3.5 h-3.5" />
                              {currentUser.xpPoints} XP
                            </span>
                          </div>
                        </div>
                        <div className="font-bold text-sm text-[#1C1917] dark:text-[#F4F4F5]">
                          {currentUser.fullName}
                        </div>
                        <div className="text-[11px] text-[#78716C] dark:text-[#A1A1AA] truncate">
                          {currentUser.email}
                        </div>
                        <div className="text-[11px] text-[#57534E] dark:text-[#D4D4D8]">
                          {currentUser.schoolName} ·{' '}
                          {/^lớp\b/i.test(currentUser.className)
                            ? currentUser.className
                            : `Lớp ${currentUser.className}`}
                        </div>
                        <div className="flex flex-wrap items-center gap-2 pt-1.5">
                          <UiverseEloBadge
                            elo={currentUser.eloRating}
                            isSandbox={currentUser.role === 'SUPER_ADMIN'}
                          />
                          <UiverseTrustShield score={currentUser.trustScore} />
                        </div>
                      </div>

                      {/* Grade Switcher inside Popover (handy below 1360px) */}
                      <div className="min-[1360px]:hidden space-y-1.5">
                        <div className="text-[11px] font-semibold text-[#78716C] dark:text-[#A1A1AA]">
                          Khối lớp đang học
                        </div>
                        <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[#F5F1E8] dark:bg-[#27272A] border border-[#E2DBD0] dark:border-[#3F3F46] font-mono font-bold">
                          {(['ALL', 10, 11, 12] as (GradeLevel | 'ALL')[]).map((g) => (
                            <button
                              key={String(g)}
                              type="button"
                              onClick={() => {
                                playMechanicalClick();
                                setSelectedGrade(g);
                              }}
                              className={`py-1 rounded-lg text-[11px] transition-all cursor-pointer ${
                                selectedGrade === g
                                  ? 'bg-[#FFFDF9] dark:bg-[#18181B] text-[#0284C7] dark:text-[#38BDF8] shadow-xs font-black'
                                  : 'text-[#78716C] dark:text-[#A1A1AA] hover:text-[#1C1917] dark:hover:text-[#F4F4F5]'
                              }`}
                            >
                              {g === 'ALL' ? 'Tất cả' : `K${g}`}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Theme & Sound & PWA Preferences */}
                      <div className="space-y-2 border-b border-[#E6E0D4] dark:border-[#27272A] pb-3">
                        <div className="flex items-center justify-between text-[11px] font-semibold text-[#78716C] dark:text-[#A1A1AA]">
                          <span>Giao diện hiển thị</span>
                          <button
                            type="button"
                            onClick={toggleSoundMuted}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#F5F1E8] dark:bg-[#27272A] text-[#57534E] dark:text-[#D4D4D8] cursor-pointer"
                          >
                            {isSoundMuted ? (
                              <>
                                <VolumeX className="w-3 h-3 text-[#BE123C] dark:text-[#FDA4AF]" />
                                <span>Tắt âm</span>
                              </>
                            ) : (
                              <>
                                <Volume2 className="w-3 h-3 text-[#059669] dark:text-[#34D399]" />
                                <span>Bật âm</span>
                              </>
                            )}
                          </button>
                        </div>
                        <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#F5F1E8] dark:bg-[#27272A] border border-[#E2DBD0] dark:border-[#3F3F46] font-semibold">
                          {(
                            [
                              { id: 'light', label: 'Sáng', Icon: Sun },
                              { id: 'dark', label: 'Tối', Icon: Moon },
                              { id: 'system', label: 'Hệ thống', Icon: Monitor },
                            ] as { id: ThemeMode; label: string; Icon: React.ComponentType<{ className?: string }> }[]
                          ).map(({ id, label, Icon }) => (
                            <button
                              key={id}
                              type="button"
                              onClick={() => {
                                playMechanicalClick();
                                setThemeMode(id);
                              }}
                              className={`py-1 rounded-lg text-[11px] flex items-center justify-center gap-1 transition-all cursor-pointer ${
                                themeMode === id
                                  ? 'bg-[#FFFDF9] dark:bg-[#18181B] text-[#0284C7] dark:text-[#38BDF8] shadow-xs font-bold'
                                  : 'text-[#78716C] dark:text-[#A1A1AA] hover:text-[#1C1917] dark:hover:text-[#F4F4F5]'
                              }`}
                            >
                              <Icon className="w-3 h-3" />
                              <span>{label}</span>
                            </button>
                          ))}
                        </div>
                        <PWAInstallButton className="w-full justify-center" />
                      </div>

                      {/* Quick Action Shortcuts */}
                      <div className="space-y-1">
                        <button
                          type="button"
                          onClick={() => handleNavClick('dashboard')}
                          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-[#F5F1E8] dark:hover:bg-[#27272A] text-[#57534E] dark:text-[#D4D4D8] hover:text-[#1C1917] dark:hover:text-[#F4F4F5] font-medium transition-colors cursor-pointer text-left"
                        >
                          <LayoutDashboard className="w-4 h-4 text-[#0284C7] dark:text-[#38BDF8]" />
                          <span>Hồ Sơ Năng Lực & Bàn Học</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleNavClick('learn')}
                          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-[#F5F1E8] dark:hover:bg-[#27272A] text-[#57534E] dark:text-[#D4D4D8] hover:text-[#1C1917] dark:hover:text-[#F4F4F5] font-medium transition-colors cursor-pointer text-left"
                        >
                          <BookMarked className="w-4 h-4 text-[#7C3AED] dark:text-[#A78BFA]" />
                          <span>Sổ Tay Công Thức & 3D Card</span>
                        </button>

                        {currentUser.role === 'SUPER_ADMIN' && (
                          <button
                            type="button"
                            onClick={() => handleNavClick('admin')}
                            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-[#FEF3C7] dark:hover:bg-[#D97706]/20 text-[#B45309] dark:text-[#FBBF24] font-bold transition-colors cursor-pointer text-left"
                          >
                            <Settings className="w-4 h-4 text-[#D97706] dark:text-[#FBBF24]" />
                            <span>Trung Tâm Quản Trị Hệ Thống</span>
                          </button>
                        )}
                      </div>

                      {/* Logout */}
                      <div className="border-t border-[#E6E0D4] dark:border-[#27272A] pt-2">
                        <button
                          type="button"
                          onClick={() => {
                            playMechanicalClick();
                            setProfileDropdownOpen(false);
                            logout();
                          }}
                          className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-[#FFF1F2] dark:hover:bg-[#E11D48]/15 text-[#BE123C] dark:text-[#FDA4AF] font-semibold transition-colors cursor-pointer"
                        >
                          <div className="flex items-center gap-2">
                            <LogOut className="w-4 h-4" />
                            <span>Đăng Xuất Khỏi Thiết Bị</span>
                          </div>
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ) : (
              <UiverseMagicButton
                size="sm"
                onClick={() => {
                  setQuickAuthOpen(true);
                }}
              >
                Đăng Nhập
              </UiverseMagicButton>
            )}

            {/* Mobile Drawer Menu Trigger */}
            <button
              type="button"
              onClick={() => {
                playMechanicalClick();
                setMobileMenuOpen(true);
              }}
              className="lg:hidden p-2 rounded-xl bg-[#F5F1E8] dark:bg-[#27272A] border border-[#DFD7C8] dark:border-[#3F3F46] text-[#1C1917] dark:text-[#F4F4F5] hover:bg-[#EBE5D8] dark:hover:bg-[#3F3F46] transition-colors cursor-pointer"
              aria-label="Mở menu"
            >
              <Menu className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {/* ============================================================== */}
      {/* QUICK AUTH MODAL (IN-PLACE PRODUCTION LOGIN)                   */}
      {/* ============================================================== */}
      <QuickAuthModal
        isOpen={quickAuthOpen}
        onClose={() => setQuickAuthOpen(false)}
        onOpenFullAuth={(targetMode) => {
          try {
            sessionStorage.setItem('dl_auth_initial_mode', targetMode);
          } catch {}
          setQuickAuthOpen(false);
          handleNavClick('auth');
        }}
      />

      {/* ============================================================== */}
      {/* MOBILE SLIDE-OVER DRAWER MENU (PHONE / TABLET < lg)            */}
      {/* ============================================================== */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            key="mobile-drawer-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: shouldReduceMotion ? 0 : 0.18 }}
            className="fixed inset-0 z-50 lg:hidden"
          >
            {/* Backdrop */}
            <div
              onClick={() => setMobileMenuOpen(false)}
              className="absolute inset-0 bg-black/40 backdrop-blur-xs"
            />

            {/* Right Slide-Over Panel */}
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Menu điều hướng di động"
              initial={shouldReduceMotion ? { opacity: 0 } : { x: '100%' }}
              animate={shouldReduceMotion ? { opacity: 1 } : { x: 0 }}
              exit={shouldReduceMotion ? { opacity: 0 } : { x: '100%' }}
              transition={
                shouldReduceMotion
                  ? { duration: 0 }
                  : { type: 'spring', damping: 28, stiffness: 340 }
              }
              className="absolute right-0 top-0 bottom-0 w-80 max-w-[85vw] bg-[#FFFDF9]/95 dark:bg-[#18181B]/95 backdrop-blur-2xl border-l border-[#E6E0D4] dark:border-[#27272A] shadow-2xl p-5 flex flex-col justify-between overflow-y-auto"
            >
              <div className="space-y-6">
                {/* Drawer Header */}
                <div className="flex items-center justify-between border-b border-[#E6E0D4] dark:border-[#27272A] pb-4">
                  <div className="flex items-center gap-2 font-display text-lg font-extrabold text-[#1C1917] dark:text-[#F4F4F5]">
                    <div className="w-7 h-7 rounded-lg bg-gradient-to-tr from-[#0284C7] to-[#4F46E5] text-white flex items-center justify-center text-xs font-bold">
                      DL
                    </div>
                    <span>Điều Hướng</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMobileMenuOpen(false)}
                    aria-label="Đóng menu"
                    className="p-2 rounded-lg text-[#78716C] dark:text-[#A1A1AA] hover:text-[#1C1917] dark:hover:text-[#F4F4F5] hover:bg-[#F5F1E8] dark:hover:bg-[#27272A] cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Mobile Grade Switcher */}
                <div className="space-y-2">
                  <span className="text-[11px] font-mono font-bold text-[#78716C] dark:text-[#A1A1AA] uppercase">
                    Chọn Chương Trình Khối Lớp
                  </span>
                  <div className="grid grid-cols-4 gap-1.5 p-1 rounded-xl bg-[#F5F1E8] dark:bg-[#27272A] border border-[#E2DBD0] dark:border-[#3F3F46] text-xs font-mono font-bold text-center">
                    {(['ALL', 10, 11, 12] as (GradeLevel | 'ALL')[]).map((g) => (
                      <button
                        key={String(g)}
                        type="button"
                        onClick={() => {
                          playMechanicalClick();
                          setSelectedGrade(g);
                        }}
                        className={`py-2 rounded-lg transition-all cursor-pointer ${
                          selectedGrade === g
                            ? 'bg-[#0284C7] text-white font-black shadow-xs'
                            : 'text-[#78716C] dark:text-[#A1A1AA] hover:text-[#1C1917] dark:hover:text-[#F4F4F5]'
                        }`}
                      >
                        {g === 'ALL' ? 'Tất cả' : `Lớp ${g}`}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Mobile Theme, Sound & PWA Controls */}
                <div className="space-y-2.5 p-3 rounded-xl bg-[#FAF7F2] dark:bg-[#121214] border border-[#E6E0D4] dark:border-[#27272A]">
                  <div className="flex items-center justify-between text-xs font-semibold text-[#57534E] dark:text-[#D4D4D8]">
                    <span>Giao diện & Âm thanh</span>
                    <button
                      type="button"
                      onClick={toggleSoundMuted}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FFFDF9] dark:bg-[#27272A] border border-[#E2DBD0] dark:border-[#3F3F46] text-[11px] font-bold cursor-pointer"
                    >
                      {isSoundMuted ? (
                        <>
                          <VolumeX className="w-3.5 h-3.5 text-[#BE123C] dark:text-[#FDA4AF]" />
                          <span>Đang tắt âm</span>
                        </>
                      ) : (
                        <>
                          <Volume2 className="w-3.5 h-3.5 text-[#059669] dark:text-[#34D399]" />
                          <span>Đang bật âm</span>
                        </>
                      )}
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#F5F1E8] dark:bg-[#27272A] border border-[#E2DBD0] dark:border-[#3F3F46] text-xs font-semibold">
                    {(
                      [
                        { id: 'light', label: 'Sáng', Icon: Sun },
                        { id: 'dark', label: 'Tối', Icon: Moon },
                        { id: 'system', label: 'Hệ thống', Icon: Monitor },
                      ] as { id: ThemeMode; label: string; Icon: React.ComponentType<{ className?: string }> }[]
                    ).map(({ id, label, Icon }) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => {
                          playMechanicalClick();
                          setThemeMode(id);
                        }}
                        className={`py-1.5 rounded-lg flex items-center justify-center gap-1 text-[11px] transition-all cursor-pointer ${
                          themeMode === id
                            ? 'bg-[#FFFDF9] dark:bg-[#18181B] text-[#0284C7] dark:text-[#38BDF8] shadow-xs font-bold'
                            : 'text-[#78716C] dark:text-[#A1A1AA]'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{label}</span>
                      </button>
                    ))}
                  </div>
                  <PWAInstallButton className="w-full justify-center" />
                </div>

                {/* Drawer Navigation Links */}
                <div className="space-y-1.5">
                  {mainNavItems.map((item) => {
                    const isActive = route === item.id;
                    const IconComp = item.icon;

                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleNavClick(item.id)}
                        className={`w-full flex items-center justify-between px-3.5 py-3 rounded-xl text-sm font-semibold transition-all cursor-pointer ${
                          isActive
                            ? 'bg-[#0284C7] text-white shadow-sm font-bold'
                            : 'text-[#57534E] dark:text-[#D4D4D8] hover:bg-[#F5F1E8] dark:hover:bg-[#27272A] hover:text-[#1C1917] dark:hover:text-[#F4F4F5]'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <IconComp
                            className={`w-5 h-5 ${isActive ? 'text-white' : 'text-[#78716C] dark:text-[#A1A1AA]'}`}
                          />
                          <span>{item.label}</span>
                        </div>
                        {item.badge && (
                          <span
                            className={`text-[10px] font-mono px-2 py-0.5 rounded-full font-bold uppercase ${
                              isActive
                                ? 'bg-white/20 text-white'
                                : 'bg-[#E0F2FE] dark:bg-[#0284C7]/20 text-[#0284C7] dark:text-[#38BDF8]'
                            }`}
                          >
                            {item.badge}
                          </span>
                        )}
                      </button>
                    );
                  })}

                  {currentUser?.role === 'SUPER_ADMIN' && (
                    <button
                      type="button"
                      onClick={() => handleNavClick('admin')}
                      className={`w-full flex items-center justify-between px-3.5 py-3 rounded-xl text-sm font-bold transition-all cursor-pointer ${
                        route === 'admin'
                          ? 'bg-[#D97706] text-white shadow-sm'
                          : 'bg-[#FFFBEB] dark:bg-[#D97706]/15 text-[#B45309] dark:text-[#FBBF24] border border-[#FDE68A] dark:border-[#D97706]/35'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <Sparkles className="w-5 h-5" />
                        <span>Admin Suite</span>
                      </div>
                    </button>
                  )}
                </div>
              </div>

              {/* Drawer Footer */}
              <div className="border-t border-[#E6E0D4] dark:border-[#27272A] pt-4 space-y-2.5">
                {currentUser ? (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-[#1C1917] dark:text-[#F4F4F5] truncate">
                        {currentUser.fullName}
                      </span>
                      <span className="font-mono text-[#0284C7] dark:text-[#38BDF8] font-bold tabular-nums">
                        {compactRoleOrElo}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        playMechanicalClick();
                        setMobileMenuOpen(false);
                        logout();
                      }}
                      className="w-full py-2.5 rounded-xl border border-[#FECDD3] dark:border-[#E11D48]/35 bg-[#FFF1F2] dark:bg-[#E11D48]/15 text-[#BE123C] dark:text-[#FDA4AF] text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Đăng Xuất</span>
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <UiverseMagicButton
                      size="md"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        setQuickAuthOpen(true);
                      }}
                      className="w-full"
                    >
                      Đăng Nhập
                    </UiverseMagicButton>
                    <button
                      type="button"
                      onClick={() => handleNavClick('auth')}
                      className="w-full py-2 rounded-xl border border-[#E6E0D4] dark:border-[#3F3F46] bg-[#FAF7F2] dark:bg-[#27272A] text-[#57534E] dark:text-[#D4D4D8] text-xs font-semibold cursor-pointer"
                    >
                      Đăng Ký Tài Khoản Mới
                    </button>
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ============================================================== */}
      {/* COMMAND PALETTE SEARCH MODAL (CTRL + K)                         */}
      {/* ============================================================== */}
      <UiverseGlassModal
        isOpen={searchOpen}
        onClose={() => setSearchOpen(false)}
        title="Tìm kiếm Chuyên đề, Công thức KaTeX & Câu hỏi Lớp 10-11-12"
      >
        <div className="space-y-4">
          <UiverseFloatingInput
            label="Nhập từ khóa (Ví dụ: Parabol, Newton, Enthalpy, Python, Định lý Sin...)"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                if (matchedFormulas.length > 0) {
                  setActiveSubjectId(matchedFormulas[0].subjectId);
                  setSearchOpen(false);
                  handleNavClick('learn');
                } else if (filteredQuestions.length > 0) {
                  setActiveSubjectId(filteredQuestions[0].subjectId);
                  setSearchOpen(false);
                  handleNavClick('learn');
                } else if (paletteSubjects.length > 0) {
                  setActiveSubjectId(paletteSubjects[0].id);
                  setSearchOpen(false);
                  handleNavClick('learn');
                }
              }
            }}
            autoFocus
          />

          {/* Grade Filter Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#57534E] dark:text-[#A1A1AA]">
              Lọc theo khối lớp:
            </span>
            <div className="flex items-center gap-1 p-1 rounded-xl bg-[#FAF7F2] dark:bg-[#27272A] border border-[#E6E0D4] dark:border-[#3F3F46]">
              {(['ALL', 10, 11, 12] as (GradeLevel | 'ALL')[]).map((g) => (
                <button
                  key={String(g)}
                  type="button"
                  onClick={() => {
                    playMechanicalClick();
                    setPaletteGradeFilter(g);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                    paletteGradeFilter === g
                      ? 'bg-[#FFFDF9] dark:bg-[#18181B] text-[#0284C7] dark:text-[#38BDF8] border border-[#DFD7C8] dark:border-[#3F3F46] shadow-xs'
                      : 'text-[#57534E] dark:text-[#A1A1AA] hover:text-[#1C1917] dark:hover:text-[#F4F4F5]'
                  }`}
                >
                  {g === 'ALL' ? 'Tất cả' : `Lớp ${g}`}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
              Môn học trọng tâm THPT ({paletteSubjects.length}):
            </p>
            <div className="flex flex-wrap gap-2 max-h-36 overflow-y-auto">
              {paletteSubjects.map((subj) => (
                <button
                  key={subj.id}
                  type="button"
                  onClick={() => {
                    setActiveSubjectId(subj.id);
                    if (subj.grade) setSelectedGrade(subj.grade);
                    setSearchOpen(false);
                    handleNavClick('learn');
                  }}
                  className="px-3 py-1.5 rounded-lg bg-[#FAF7F2] dark:bg-[#27272A] border border-[#DFD7C8] dark:border-[#3F3F46] hover:border-[#0284C7] hover:bg-[#F0F9FF] dark:hover:bg-[#0284C7]/20 text-xs font-medium text-[#1C1917] dark:text-[#F4F4F5] transition-colors cursor-pointer"
                >
                  {subj.shortName}
                </button>
              ))}
            </div>
          </div>

          {matchedFormulas.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-[#E6E0D4] dark:border-[#27272A]">
              <p className="text-xs text-[#57534E] dark:text-[#A1A1AA]">Công thức trong Sổ tay:</p>
              {matchedFormulas.map((item, idx) => (
                <button
                  key={`${item.subjectId}_${idx}`}
                  type="button"
                  onClick={() => {
                    setActiveSubjectId(item.subjectId);
                    setSearchOpen(false);
                    handleNavClick('learn');
                  }}
                  className="w-full text-left p-2.5 rounded-xl bg-[#FAF7F2] dark:bg-[#27272A] border border-[#E6E0D4] dark:border-[#3F3F46] hover:border-[#0284C7] transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#0284C7] dark:text-[#38BDF8]">
                      {item.formulaTitle}
                    </span>
                    <span className="text-[10px] font-mono text-[#78716C] dark:text-[#A1A1AA]">
                      {item.subjectShort}
                    </span>
                  </div>
                  <div className="text-xs text-[#3F3B36] dark:text-[#D4D4D8] truncate mt-0.5">{item.note}</div>
                </button>
              ))}
            </div>
          )}

          {filteredQuestions.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-[#E6E0D4] dark:border-[#27272A]">
              <p className="text-xs text-[#57534E] dark:text-[#A1A1AA]">Câu hỏi & Chuyên đề khớp từ khóa:</p>
              {filteredQuestions.map((q) => (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => {
                    setActiveSubjectId(q.subjectId);
                    setSearchOpen(false);
                    handleNavClick('learn');
                  }}
                  className="w-full text-left p-3 rounded-xl bg-[#FAF7F2] dark:bg-[#27272A] border border-[#E6E0D4] dark:border-[#3F3F46] hover:border-[#4F46E5] transition-colors cursor-pointer"
                >
                  <div className="text-xs font-semibold text-[#0284C7] dark:text-[#38BDF8]">{q.topicName}</div>
                  <div className="text-xs text-[#3F3B36] dark:text-[#D4D4D8] truncate mt-0.5">
                    {q.contentTemplate}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </UiverseGlassModal>
    </>
  );
};

// ============================================================================
// UIVERSE TOAST STACK
// ============================================================================
export const UiverseToastStack: React.FC = () => {
  const { toasts, removeToast } = useApp();

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-5 right-5 z-50 flex flex-col gap-2.5 max-w-sm w-full pointer-events-none"
    >
      {toasts.map((t) => {
        const toneStyles = {
          success: 'border-[#059669]/60 bg-[#FFFDF9]/95 dark:bg-[#18181B]/95 text-[#065F46] dark:text-[#34D399]',
          warning: 'border-[#D97706]/60 bg-[#FFFDF9]/95 dark:bg-[#18181B]/95 text-[#92400E] dark:text-[#FBBF24]',
          error: 'border-[#E11D48]/60 bg-[#FFFDF9]/95 dark:bg-[#18181B]/95 text-[#9F1239] dark:text-[#FDA4AF]',
          'anti-cheat-alert':
            'border-[#E11D48] bg-[#FFF1F2]/95 dark:bg-[#4C0519]/95 text-[#9F1239] dark:text-[#FDA4AF] shadow-[0_10px_30px_rgba(225,29,72,0.22)]',
        }[t.type];

        return (
          <div
            key={t.id}
            className={`pointer-events-auto relative overflow-hidden rounded-xl border p-4 backdrop-blur-xl shadow-xl ${toneStyles}`}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-bold tracking-wide">{t.title}</div>
                <div className="text-xs text-[#3F3B36] dark:text-[#D4D4D8] mt-1 leading-relaxed">{t.message}</div>
              </div>
              <button
                type="button"
                onClick={() => removeToast(t.id)}
                className="text-xs text-[#57534E] dark:text-[#A1A1AA] hover:text-[#1C1917] dark:hover:text-[#F4F4F5] cursor-pointer"
              >
                ✕
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
};

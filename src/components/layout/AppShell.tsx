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
  Check,
  ChevronRight,
  Lock,
  LibraryBig,
} from 'lucide-react';
import { useApp, type AppRoute } from '../../context/AppContext';
import {
  UiverseMagicButton,
  UiverseEloBadge,
  UiverseTrustShield,
  UiverseGlassModal,
  UiverseFloatingInput,
  UiverseFormulaSheetDrawer,
} from '../uiverse';
import { PWAInstallButton } from '../uiverse/PWAComponents';
import { QuickAuthModal } from '../auth/QuickAuthModal';
import { KienMascot } from '../mascot/KienMascot';
import { getKienRankInfo, ANT_RANKS } from '../../utils/kienRanks';
import { playMechanicalClick } from '../../utils/soundEffects';
import type { GradeLevel, ThemeMode } from '../../types';

interface NavItemConfig {
  id: AppRoute;
  label: string;
  compactLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  section: 'study' | 'compete' | 'manage';
  badge?: string;
  badgeTone?: 'blue' | 'purple' | 'amber' | 'emerald';
}

const ROUTE_META: Record<AppRoute, { title: string; parent: string }> = {
  landing: { title: 'Trang Chủ', parent: 'Deep Learning' },
  auth: { title: 'Cổng Xác Thực', parent: 'Deep Learning' },
  dashboard: { title: 'Bàn Học Cá Nhân', parent: 'Học tập' },
  learn: { title: 'Chuyên Đề & 3D Card', parent: 'Học tập' },
  exam_hub: { title: 'Kho Đề Tham Khảo', parent: 'Kiểm tra' },
  exam: { title: 'Phòng Thi Đẳng Cấu', parent: 'Kiểm tra' },
  arena: { title: 'Đấu trí Học thuật Đối kháng 1-1', parent: 'Thi đấu' },
  leaderboard: { title: 'Bảng Vàng Vinh Danh', parent: 'Cộng đồng' },
  feedback: { title: 'Góp Ý & Kiến Nghị', parent: 'Cộng đồng' },
  teacher: { title: 'Cổng Giáo Viên (LMS)', parent: 'Quản lý' },
  admin: { title: 'Trung Tâm Quản Trị', parent: 'Hệ thống' },
};

function formatCompactUserName(fullName?: string, username?: string): string {
  const raw = (fullName || username || 'Học Sinh').trim();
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

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    route,
    setRoute,
    currentUser,
    logout,
    subjects,
    questions,
    dailyQuests,
    setActiveSubjectId,
    selectedGrade,
    setSelectedGrade,
    themeMode,
    resolvedTheme,
    setThemeMode,
    cycleThemeMode,
    isSoundMuted,
    toggleSoundMuted,
    addToast,
    formulaHandbookOpen,
    setFormulaHandbookOpen,
  } = useApp();

  const shouldReduceMotion = useReducedMotion();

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
  const [xpPopoverOpen, setXpPopoverOpen] = useState(false);
  const [quickAuthOpen, setQuickAuthOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const profileRef = useRef<HTMLDivElement>(null);
  const xpPopoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (searchOpen) setPaletteGradeFilter(selectedGrade);
  }, [searchOpen, selectedGrade]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setProfileDropdownOpen(false);
        setXpPopoverOpen(false);
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (profileRef.current && !profileRef.current.contains(target)) {
        setProfileDropdownOpen(false);
      }
      if (xpPopoverRef.current && !xpPopoverRef.current.contains(target)) {
        setXpPopoverOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    setProfileDropdownOpen(false);
    setMobileMenuOpen(false);
    setXpPopoverOpen(false);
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
      if (paletteGradeFilter !== 'ALL' && (subj.grade ?? 10) !== paletteGradeFilter) continue;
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
        if (paletteGradeFilter !== 'ALL' && (item.grade ?? 10) !== paletteGradeFilter) return false;
        return (
          item.topicName.toLowerCase().includes(q) ||
          item.contentTemplate.toLowerCase().includes(q)
        );
      })
      .slice(0, 5);
  }, [questions, paletteGradeFilter, searchQuery]);

  const handleNavClick = (targetRoute: AppRoute) => {
    playMechanicalClick();
    setProfileDropdownOpen(false);
    setMobileMenuOpen(false);
    setXpPopoverOpen(false);
    setSearchOpen(false);
    setRoute(targetRoute);
  };

  const scrollToLandingSection = (sectionId: string) => {
    playMechanicalClick();
    setMobileMenuOpen(false);
    if (!currentUser) {
      setQuickAuthOpen(true);
      addToast(
        'warning',
        'Cần đăng nhập',
        'Vui lòng đăng nhập để mở khóa các chuyên đề, Đề đẳng cấu và Lộ trình Năng lực.'
      );
      return;
    }
    if (route !== 'landing') {
      setRoute('landing');
      setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
      }, 120);
    } else {
      document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  // Zero-Distraction Exam Studio bypasses sidebar & topbar completely
  if (route === 'exam') {
    return <main className="flex-1 min-h-screen">{children}</main>;
  }

  const isPublicLayout = route === 'landing' || route === 'auth';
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

  const rankInfo = getKienRankInfo(currentUser?.xpPoints ?? 0, currentUser?.role ?? 'STUDENT');
  const nextRankTier = ANT_RANKS.find((r) => r.level === rankInfo.level + 1);
  const xpDisplay = currentUser?.xpPoints ?? 0;
  const streakDisplay = currentUser?.streakDays ?? 0;

  const navItems: NavItemConfig[] = [
    {
      id: 'dashboard',
      label: 'Bàn Học',
      compactLabel: 'Bàn Học',
      icon: LayoutDashboard,
      section: 'study',
    },
    {
      id: 'learn',
      label: 'Chuyên Đề & 3D Card',
      compactLabel: 'Chuyên Đề',
      icon: BookOpenCheck,
      section: 'study',
    },
    {
      id: 'exam_hub',
      label: 'Kho Đề Tham Khảo',
      compactLabel: 'Kho Đề',
      icon: LibraryBig,
      section: 'study',
    },
    {
      id: 'exam',
      label: 'Phòng Thi Chuẩn Hóa',
      compactLabel: 'Phòng Thi',
      icon: ShieldCheck,
      section: 'study',
      badge: 'Chuẩn hóa',
      badgeTone: 'blue',
    },
    {
      id: 'arena',
      label: 'Đấu trí Học thuật 1-1',
      compactLabel: 'Đối kháng 1-1',
      icon: Swords,
      section: 'compete',
      badge: 'LIVE',
      badgeTone: 'purple',
    },
    {
      id: 'leaderboard',
      label: 'Bảng Vàng Vinh Danh',
      compactLabel: 'Bảng Vàng',
      icon: Trophy,
      section: 'compete',
    },
    {
      id: 'feedback',
      label: 'Góp Ý & Kiến Nghị',
      compactLabel: 'Góp Ý',
      icon: MessageSquareHeart,
      section: 'compete',
    },
    {
      id: 'teacher',
      label: 'Cổng Giáo Viên (LMS)',
      compactLabel: 'Giáo Viên',
      icon: GraduationCap,
      section: 'manage',
      badge: currentUser?.role === 'TEACHER' ? 'LMS' : 'GV',
      badgeTone: currentUser?.role === 'TEACHER' ? 'emerald' : 'amber',
    },
  ];

  const badgeToneClasses: Record<NonNullable<NavItemConfig['badgeTone']>, string> = {
    blue: 'bg-[#E0F2FE] dark:bg-[#0284C7]/20 text-[#0284C7] dark:text-[#38BDF8] border-[#BAE6FD] dark:border-[#0284C7]/35',
    purple: 'bg-[#F0F9FF] dark:bg-[#0284C7]/15 text-[#0369A1] dark:text-[#7DD3FC] border-[#BAE6FD] dark:border-[#0284C7]/35',
    amber: 'bg-[#FAF7F2] dark:bg-[#27272A] text-[#57534E] dark:text-[#D4D4D8] border-[#DFD7C8] dark:border-[#3F3F46]',
    emerald: 'bg-[#F0F9FF] dark:bg-[#0284C7]/15 text-[#0284C7] dark:text-[#38BDF8] border-[#BAE6FD] dark:border-[#0284C7]/35',
  };

  const routeMeta = ROUTE_META[route];

  // Shared Mint XP Popover Body
  const renderMintXpPopover = () => (
    <AnimatePresence>
      {xpPopoverOpen && (
        <motion.div
          initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.97 }}
          animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
          exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.97 }}
          transition={{ duration: 0.16 }}
          className="absolute right-0 top-[calc(100%+12px)] w-[400px] max-w-[calc(100vw-24px)] z-50 effort-card-mint rounded-[24px] p-5 space-y-4 text-left"
        >
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#FFFDF9] dark:bg-[#18181B] border border-[#BAE6FD] dark:border-[#38BDF8]/40 flex items-center justify-center text-[#0284C7] dark:text-[#38BDF8] shrink-0 shadow-xs">
              <Check className="w-5 h-5 stroke-[2.4]" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-[15px] font-extrabold text-[#1C1917] dark:text-[#F4F4F5] truncate">
                  Nhịp Học Hôm Nay ·{' '}
                  <span className="text-[#0284C7] dark:text-[#38BDF8] tabular-nums">
                    {xpDisplay} XP
                  </span>
                </h3>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FAF7F2] dark:bg-[#27272A] border border-[#DFD7C8] dark:border-[#3F3F46] text-[#1C1917] dark:text-[#F4F4F5] font-mono text-[11px] font-bold shrink-0 tabular-nums">
                  <Flame className="w-3.5 h-3.5 fill-[#D97706] text-[#D97706]" />
                  {streakDisplay} ngày
                </span>
              </div>
              <div className="mt-1.5 flex items-center gap-2 flex-wrap">
                <span className={`title-user-comment ${rankInfo.cls}`}>{rankInfo.title}</span>
                <span className="text-[11px] text-[#57534E] dark:text-[#A1A1AA]">
                  {nextRankTier
                    ? `Còn ${rankInfo.xpRemaining} XP lên ${nextRankTier.vi}`
                    : 'Đạt đỉnh Bậc Năng lực Xuất sắc!'}
                </span>
              </div>
              <div className="mt-2 h-1.5 rounded-full bg-[#E0F2FE] dark:bg-[#27272A] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#0284C7] transition-all duration-300"
                  style={{ width: `${rankInfo.progressPercent}%` }}
                />
              </div>
            </div>
          </div>

          {/* 3 Daily Milestone Mini-Cards */}
          <div className="grid grid-cols-3 gap-2.5">
            {dailyQuests.slice(0, 3).map((quest) => {
              const done = quest.completed;
              return (
                <div
                  key={quest.id}
                  className={`effort-mini-card flex flex-col justify-between gap-1.5 ${
                    done ? '' : 'locked'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`w-5 h-5 rounded-md flex items-center justify-center text-[10px] font-bold ${
                        done
                          ? 'bg-[#D1FAE5] dark:bg-[#065F46] text-[#059669] dark:text-[#34D399]'
                          : 'bg-[#F1F5F9] dark:bg-[#27272A] text-[#64748B] dark:text-[#A1A1AA]'
                      }`}
                    >
                      {done ? <Check className="w-3.5 h-3.5" /> : <Lock className="w-3 h-3" />}
                    </span>
                    <span className="font-mono text-[10px] font-bold text-[#059669] dark:text-[#34D399] tabular-nums">
                      +{quest.xpReward} XP
                    </span>
                  </div>
                  <strong className="font-display text-[11px] font-extrabold text-[#1C1917] dark:text-[#F4F4F5] line-clamp-2 leading-snug">
                    {quest.title}
                  </strong>
                  <small className="font-mono text-[10px] font-bold tabular-nums text-[#57534E] dark:text-[#A1A1AA]">
                    {quest.progress}/{quest.target}
                  </small>
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-between pt-1 border-t border-[#A7F3D0]/70 dark:border-[#34D399]/20">
            <button
              type="button"
              onClick={() => handleNavClick('dashboard')}
              className="inline-flex items-center gap-1 text-xs font-bold text-[#0284C7] dark:text-[#38BDF8] hover:underline cursor-pointer"
            >
              <span>Xem huy hiệu & chuỗi học</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setXpPopoverOpen(false)}
              className="px-3 py-1 rounded-full bg-[#FFFDF9] dark:bg-[#27272A] border border-[#A7F3D0] dark:border-[#3F3F46] text-[11px] font-bold text-[#065F46] dark:text-[#A7F3D0] hover:bg-[#ECFDF5] cursor-pointer"
            >
              Thu gọn
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  // Shared Theme & Sound Button Pair
  const renderUtilityButtons = () => (
    <div className="flex items-center gap-1 shrink-0">
      <button
        type="button"
        onClick={toggleSoundMuted}
        aria-label={isSoundMuted ? 'Bật hiệu ứng âm thanh' : 'Tắt hiệu ứng âm thanh'}
        title={isSoundMuted ? 'Bật hiệu ứng âm thanh' : 'Tắt hiệu ứng âm thanh'}
        className="hidden sm:inline-flex p-2 rounded-xl bg-[#F5F1E8] dark:bg-[#27272A] border border-[#DFD7C8] dark:border-[#3F3F46] text-[#57534E] dark:text-[#A1A1AA] hover:text-[#1C1917] dark:hover:text-[#F4F4F5] hover:border-[#0284C7] transition-all cursor-pointer"
      >
        {isSoundMuted ? (
          <VolumeX className="w-4 h-4 text-[#BE123C] dark:text-[#FDA4AF]" />
        ) : (
          <Volume2 className="w-4 h-4 text-[#059669] dark:text-[#34D399]" />
        )}
      </button>

      <button
        type="button"
        onClick={() => {
          playMechanicalClick();
          cycleThemeMode();
        }}
        aria-label="Chuyển đổi giao diện Sáng / Tối / Hệ thống"
        title={`Giao diện: ${
          themeMode === 'system'
            ? `Theo hệ thống (${resolvedTheme === 'dark' ? 'Tối' : 'Sáng'})`
            : themeMode === 'dark'
            ? 'Tối (Dark)'
            : 'Sáng (Sứ Ngà)'
        }`}
        className="hidden min-[430px]:inline-flex p-1.5 sm:p-2 rounded-xl bg-[#F5F1E8] dark:bg-[#27272A] border border-[#DFD7C8] dark:border-[#3F3F46] text-[#57534E] dark:text-[#A1A1AA] hover:text-[#1C1917] dark:hover:text-[#F4F4F5] hover:border-[#0284C7] transition-all cursor-pointer"
      >
        {themeMode === 'system' ? (
          <Monitor className="w-4 h-4 text-[#0284C7] dark:text-[#38BDF8]" />
        ) : resolvedTheme === 'dark' ? (
          <Moon className="w-4 h-4 text-[#FBBF24]" />
        ) : (
          <Sun className="w-4 h-4 text-[#D97706]" />
        )}
      </button>
    </div>
  );

  // Shared User Profile Chip & Dropdown OR Login Button
  const renderAuthOrProfile = () =>
    currentUser ? (
      <div className="relative" ref={profileRef}>
        <button
          type="button"
          onClick={() => {
            playMechanicalClick();
            setXpPopoverOpen(false);
            setProfileDropdownOpen((prev) => !prev);
          }}
          aria-expanded={profileDropdownOpen}
          aria-label="Mở hồ sơ tài khoản"
          className="flex items-center gap-2 p-1 sm:pr-2.5 rounded-xl bg-[#FFFDF9] dark:bg-[#27272A] border border-[#DFD7C8] dark:border-[#3F3F46] hover:border-[#0284C7] shadow-xs transition-all cursor-pointer whitespace-nowrap shrink-0"
        >
          <div
            className="w-7 h-7 rounded-lg bg-[#0284C7] text-white flex items-center justify-center font-bold text-xs shadow-xs"
          >
            {compactUserLabel.charAt(0).toUpperCase()}
          </div>
          <div className="hidden sm:flex flex-col text-left leading-tight">
            <span className="text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5] max-w-[100px] truncate">
              {compactUserLabel}
            </span>
            <span className="font-mono text-[10px] font-bold tabular-nums text-[#0284C7] dark:text-[#38BDF8]">
              {compactRoleOrElo}
            </span>
          </div>
          <ChevronDown
            className={`w-3.5 h-3.5 text-[#78716C] dark:text-[#A1A1AA] hidden md:block transition-transform duration-150 ${
              profileDropdownOpen ? 'rotate-180' : ''
            }`}
          />
        </button>

        <AnimatePresence>
          {profileDropdownOpen && (
            <motion.div
              initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.95 }}
              animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
              exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.95 }}
              transition={{ duration: 0.15 }}
              className="absolute right-0 mt-2 w-80 rounded-2xl bg-[#FFFDF9] dark:bg-[#18181B] border border-[#E6E0D4] dark:border-[#27272A] shadow-2xl p-4 z-50 space-y-3.5 text-xs text-[#1C1917] dark:text-[#F4F4F5]"
            >
              <div className="border-b border-[#E6E0D4] dark:border-[#27272A] pb-3 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className={`title-user-comment ${rankInfo.cls}`}>{rankInfo.title}</span>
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
        className="shrink-0"
        onClick={() => {
          setQuickAuthOpen(true);
        }}
      >
        <span className="whitespace-nowrap">Đăng Nhập</span>
      </UiverseMagicButton>
    );

  return (
    <div id="top" className="min-h-screen flex flex-col overflow-x-hidden max-w-full bg-[#FAF7F2] dark:bg-[#121214] text-[#1C1917] dark:text-[#F4F4F5] transition-colors">
      {isPublicLayout ? (
        <>
          {/* ============================================================== */}
          {/* PUBLIC HEADER (LANDING & AUTH)                                 */}
          {/* ============================================================== */}
          <header className="sticky top-0 z-40 w-full border-b border-[#E6E0D4]/90 dark:border-[#27272A] bg-[#FFFDF9]/90 dark:bg-[#18181B]/90 backdrop-blur-xl">
            <div className="max-w-[1440px] mx-auto px-3 sm:px-6 h-[68px] flex items-center justify-between gap-2 sm:gap-3">
              {/* Brand Cluster: Deep Learning + Divider + FPT School Logo (Never crushed) */}
              <div className="flex items-center gap-1.5 sm:gap-3 shrink-0 relative z-10">
                <button
                  type="button"
                  onClick={() => handleNavClick('landing')}
                  className="flex items-center gap-1.5 sm:gap-3 cursor-pointer group shrink-0"
                >
                  <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                    <KienMascot expression="wave" size={28} headOnly animate={false} />
                    <div className="flex flex-col text-left leading-none shrink-0">
                      <span className="font-display font-extrabold text-[13.5px] sm:text-[16px] 2xl:text-[17px] tracking-tight text-[#1C1917] dark:text-[#F4F4F5] whitespace-nowrap">
                        Deep<span className="text-[#0284C7] dark:text-[#38BDF8]">Learning</span>
                      </span>
                      <span className="hidden sm:block font-mono text-[9px] font-bold text-[#78716C] dark:text-[#A1A1AA] tracking-widest uppercase">
                        GDPT 2018 · THPT
                      </span>
                    </div>
                  </div>
                  <span className="w-px h-5 sm:h-7 bg-[#DFD7C8] dark:bg-[#3F3F46] shrink-0" />
                  <img
                    src="/assets/aistudio/fpt-school_0b0beca2.png"
                    alt="Trường Phổ Thông FPT"
                    className="h-6 sm:h-7 2xl:h-8 w-auto object-contain rounded-lg px-1 py-0.5 bg-transparent dark:bg-white/95 dark:px-2 transition-colors shrink-0"
                  />
                </button>
              </div>

              {/* Center Anchor & Route Links (Desktop xl+) */}
              <nav
                aria-label="Điều hướng trang chủ"
                className="hidden xl:flex items-center min-w-0 max-w-full overflow-hidden gap-0.5 2xl:gap-1 px-1.5 py-1 rounded-full bg-[#F5F1E8]/90 dark:bg-[#27272A]/95 border border-[#DFD7C8] dark:border-[#3F3F46] text-[11px] 2xl:text-xs font-semibold shadow-2xs"
              >
                <button
                  type="button"
                  onClick={() => scrollToLandingSection('mon-hoc')}
                  className="px-2 2xl:px-3 py-1.5 rounded-full text-[#3F3B36] dark:text-[#E4E4E7] hover:text-[#1C1917] dark:hover:text-white hover:bg-[#FFFDF9] dark:hover:bg-[#18181B] transition-all cursor-pointer whitespace-nowrap shrink-0"
                >
                  <span className="2xl:hidden">8 Môn</span>
                  <span className="hidden 2xl:inline">8 Môn THPT</span>
                </button>
                <button
                  type="button"
                  onClick={() => scrollToLandingSection('tinh-nang')}
                  className="px-2 2xl:px-3 py-1.5 rounded-full text-[#3F3B36] dark:text-[#E4E4E7] hover:text-[#1C1917] dark:hover:text-white hover:bg-[#FFFDF9] dark:hover:bg-[#18181B] transition-all cursor-pointer whitespace-nowrap shrink-0"
                >
                  Đề Đẳng Cấu
                </button>
                <button
                  type="button"
                  onClick={() => scrollToLandingSection('lo-trinh')}
                  className="px-2 2xl:px-3 py-1.5 rounded-full text-[#3F3B36] dark:text-[#E4E4E7] hover:text-[#1C1917] dark:hover:text-white hover:bg-[#FFFDF9] dark:hover:bg-[#18181B] transition-all cursor-pointer whitespace-nowrap shrink-0"
                >
                  <span className="2xl:hidden">Lộ Trình</span>
                  <span className="hidden 2xl:inline">Lộ Trình Năng Lực</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleNavClick('exam_hub')}
                  className="px-2 2xl:px-3 py-1.5 rounded-full text-[#1C1917] dark:text-[#F4F4F5] hover:text-[#0369A1] dark:hover:text-[#7DD3FC] hover:bg-[#FFFDF9] dark:hover:bg-[#18181B] font-bold transition-all cursor-pointer whitespace-nowrap shrink-0"
                >
                  <span className="2xl:hidden">Kho Đề</span>
                  <span className="hidden 2xl:inline">Kho Đề Tham Khảo</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playMechanicalClick();
                    setFormulaHandbookOpen(true);
                  }}
                  className="px-2 2xl:px-3 py-1.5 rounded-full text-[#3F3B36] dark:text-[#E4E4E7] hover:text-[#0369A1] dark:hover:text-[#7DD3FC] hover:bg-[#FFFDF9] dark:hover:bg-[#18181B] font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0"
                >
                  <span className="2xl:hidden">Sổ Tay</span>
                  <span className="hidden 2xl:inline">Sổ Tay 1–12</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleNavClick('dashboard')}
                  className="px-2 2xl:px-3 py-1.5 rounded-full text-[#0369A1] dark:text-[#7DD3FC] hover:bg-[#E0F2FE] dark:hover:bg-[#0284C7]/25 font-bold transition-all cursor-pointer whitespace-nowrap shrink-0"
                >
                  <span className="2xl:hidden">Bàn Học →</span>
                  <span className="hidden 2xl:inline">Vào Bàn Học →</span>
                </button>
              </nav>

              {/* Right Utilities + Auth Actions */}
              <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                {renderUtilityButtons()}
                {!currentUser && (
                  <button
                    type="button"
                    onClick={() => {
                      try {
                        sessionStorage.setItem('dl_auth_initial_mode', 'register');
                      } catch {}
                      handleNavClick('auth');
                    }}
                    className="hidden sm:inline-flex items-center px-3.5 py-2 rounded-xl border border-[#DFD7C8] dark:border-[#3F3F46] bg-[#FFFDF9] dark:bg-[#27272A] text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5] hover:border-[#0284C7] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Đăng Ký
                  </button>
                )}
                {renderAuthOrProfile()}
                <button
                  type="button"
                  onClick={() => {
                    playMechanicalClick();
                    setMobileMenuOpen(true);
                  }}
                  className="xl:hidden p-1.5 sm:p-2 rounded-xl bg-[#F5F1E8] dark:bg-[#27272A] border border-[#DFD7C8] dark:border-[#3F3F46] text-[#1C1917] dark:text-[#F4F4F5] cursor-pointer"
                  aria-label="Mở menu điều hướng"
                >
                  <Menu className="w-5 h-5" />
                </button>
              </div>
            </div>
          </header>

          <main className="flex-1 min-w-0 max-w-full overflow-x-hidden">{children}</main>
        </>
      ) : (
        /* ================================================================ */
        /* AUTHENTICATED / WORKSPACE SHELL: COLLAPSIBLE SIDEBAR + TOPBAR    */
        /* ================================================================ */
        <div className="flex-1 flex min-h-0">
          {/* Desktop Persistent Collapsible Left Sidebar */}
          <aside
            aria-label="Thanh điều hướng không gian học"
            className={`hidden lg:flex flex-col shrink-0 sticky top-0 h-screen border-r border-[#E6E0D4] dark:border-[#27272A] bg-[#FFFDF9] dark:bg-[#18181B] transition-[width] duration-200 z-30 ${
              isCollapsed ? 'w-[78px]' : 'w-[292px]'
            }`}
          >
            {/* Sidebar Brand Header: Deep Learning + Trường Phổ Thông FPT */}
            <div className="h-[64px] px-3 border-b border-[#E6E0D4] dark:border-[#27272A] flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => handleNavClick('landing')}
                className="flex items-center gap-2 min-w-0 cursor-pointer group"
                title="Về trang chủ Deep Learning"
              >
                <div className="w-8 h-8 rounded-xl bg-[#0284C7] flex items-center justify-center shrink-0 shadow-sm group-hover:scale-105 transition-transform">
                  <KienMascot expression="guide" size={26} headOnly animate={false} />
                </div>
                {!isCollapsed && (
                  <>
                    <div className="flex flex-col text-left leading-none shrink-0">
                      <span className="font-display font-extrabold text-[14px] tracking-tight text-[#1C1917] dark:text-[#F4F4F5] whitespace-nowrap">
                        Deep<span className="text-[#0284C7] dark:text-[#38BDF8]">Learning</span>
                      </span>
                      <span className="font-mono text-[8.5px] font-bold text-[#78716C] dark:text-[#A1A1AA] uppercase tracking-wider mt-0.5 whitespace-nowrap">
                        GDPT 2018
                      </span>
                    </div>
                    <span className="w-px h-6 bg-[#DFD7C8] dark:bg-[#3F3F46] shrink-0 mx-0.5" />
                    <img
                      src="/assets/aistudio/fpt-school_0b0beca2.png"
                      alt="Trường Phổ Thông FPT"
                      className="h-7 w-auto object-contain rounded-lg px-1 py-0.5 bg-transparent dark:bg-white/95 dark:px-1.5 shrink-0"
                    />
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={toggleCollapse}
                aria-label={isCollapsed ? 'Mở rộng thanh điều hướng' : 'Thu gọn thanh điều hướng'}
                title={isCollapsed ? 'Mở rộng Sidebar' : 'Thu gọn Sidebar'}
                className="p-1.5 rounded-lg text-[#78716C] dark:text-[#A1A1AA] hover:text-[#1C1917] dark:hover:text-[#F4F4F5] hover:bg-[#F5F1E8] dark:hover:bg-[#27272A] transition-colors cursor-pointer shrink-0"
              >
                {isCollapsed ? (
                  <PanelLeftOpen className="w-4 h-4" />
                ) : (
                  <PanelLeftClose className="w-4 h-4" />
                )}
              </button>
            </div>

            {/* Active Grade & Context Pill */}
            {!isCollapsed && (
              <div className="px-3.5 pt-3.5 pb-1">
                <div className="p-2.5 rounded-xl bg-[#FAF7F2] dark:bg-[#121214] border border-[#E6E0D4] dark:border-[#27272A] flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-mono text-[9px] font-bold uppercase tracking-wider text-[#78716C] dark:text-[#A1A1AA]">
                      Không gian học
                    </div>
                    <div className="text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5] truncate">
                      {selectedGrade === 'ALL' ? 'Toàn cấp THPT (10–12)' : `Khối Lớp ${selectedGrade}`}
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-md bg-[#E0F2FE] dark:bg-[#0284C7]/20 border border-[#BAE6FD] dark:border-[#0284C7]/35 font-mono text-[10px] font-bold text-[#0284C7] dark:text-[#38BDF8] shrink-0">
                    THPT
                  </span>
                </div>
              </div>
            )}

            {/* Categorized Sidebar Navigation */}
            <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-4">
              {(
                [
                  { key: 'study', title: 'Học tập & Kiểm tra' },
                  { key: 'compete', title: 'Thi đấu & Cộng đồng' },
                  { key: 'manage', title: 'Giáo viên & Quản lý' },
                ] as const
              ).map((group) => {
                const items = navItems.filter((item) => item.section === group.key);
                return (
                  <div key={group.key} className="space-y-1">
                    {!isCollapsed && (
                      <div className="px-2.5 pb-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[#686259] dark:text-[#A1A1AA]">
                        {group.title}
                      </div>
                    )}
                    {items.map((item) => {
                      const isActive = route === item.id;
                      const IconComp = item.icon;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleNavClick(item.id)}
                          title={isCollapsed ? item.label : undefined}
                          aria-label={item.label}
                          className={`w-full flex items-center ${
                            isCollapsed ? 'justify-center px-2 py-2.5' : 'justify-between px-3 py-2.5'
                          } rounded-xl text-[13px] font-semibold transition-all cursor-pointer group ${
                            isActive
                              ? 'bg-[#0284C7] text-white shadow-[0_6px_16px_-4px_rgba(2,132,199,0.4)] font-bold'
                              : 'text-[#57534E] dark:text-[#D4D4D8] hover:bg-[#F5F1E8] dark:hover:bg-[#27272A] hover:text-[#1C1917] dark:hover:text-[#F4F4F5]'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <IconComp
                              className={`w-[18px] h-[18px] shrink-0 ${
                                isActive
                                  ? 'text-white'
                                  : 'text-[#78716C] dark:text-[#A1A1AA] group-hover:text-[#0284C7] dark:group-hover:text-[#38BDF8]'
                              }`}
                            />
                            {!isCollapsed && <span className="truncate">{item.label}</span>}
                          </div>
                          {!isCollapsed && item.badge && (
                            <span
                              className={`text-[9px] font-mono px-1.5 py-0.5 rounded-full font-bold uppercase border shrink-0 ${
                                isActive
                                  ? 'bg-white/20 text-white border-white/30'
                                  : badgeToneClasses[item.badgeTone || 'blue']
                              }`}
                            >
                              {item.badge}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                );
              })}

              {currentUser?.role === 'SUPER_ADMIN' && (
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => handleNavClick('admin')}
                    title="Admin Suite"
                    className={`w-full flex items-center ${
                      isCollapsed ? 'justify-center px-2 py-2.5' : 'gap-2.5 px-3 py-2.5'
                    } rounded-xl text-[13px] font-bold transition-all cursor-pointer ${
                      route === 'admin'
                        ? 'bg-[#D97706] text-white shadow-sm'
                        : 'bg-[#FFFBEB] dark:bg-[#D97706]/15 text-[#B45309] dark:text-[#FBBF24] border border-[#FDE68A] dark:border-[#D97706]/35'
                    }`}
                  >
                    <Sparkles className="w-[18px] h-[18px] shrink-0" />
                    {!isCollapsed && <span>Admin Suite</span>}
                  </button>
                </div>
              )}
            </nav>

            {/* Sidebar Footer Rank / User Card */}
            <div className="p-3 border-t border-[#E6E0D4] dark:border-[#27272A]">
              {currentUser ? (
                <div
                  className={`rounded-xl bg-[#FAF7F2] dark:bg-[#121214] border border-[#E6E0D4] dark:border-[#27272A] ${
                    isCollapsed ? 'p-2 flex flex-col items-center gap-2' : 'p-2.5 space-y-2'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className="w-8 h-8 rounded-lg bg-[#0284C7] text-white flex items-center justify-center font-bold text-xs shrink-0"
                    >
                      {compactUserLabel.charAt(0).toUpperCase()}
                    </div>
                    {!isCollapsed && (
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5] truncate">
                          {compactUserLabel}
                        </div>
                        <div className="mt-0.5">
                          <span className={`title-user-comment ${rankInfo.cls} text-[9.5px]`}>
                            {rankInfo.title}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                  {!isCollapsed && (
                    <div className="flex items-center justify-between text-[11px] font-mono font-bold pt-1 border-t border-[#E6E0D4] dark:border-[#27272A]">
                      <span className="text-[#0284C7] dark:text-[#38BDF8] tabular-nums">
                        {currentUser.eloRating} ELO
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          playMechanicalClick();
                          logout();
                        }}
                        className="text-[#BE123C] dark:text-[#FDA4AF] hover:underline cursor-pointer"
                      >
                        Đăng xuất
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setQuickAuthOpen(true)}
                  className="w-full py-2 px-3 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-bold text-center transition-colors cursor-pointer"
                >
                  {isCollapsed ? 'ĐN' : 'Đăng Nhập Tài Khoản'}
                </button>
              )}
            </div>
          </aside>

          {/* Right Workspace Column: Slim Sticky Topbar HUD + Content */}
          <div className="flex-1 flex flex-col min-w-0">
            <header className="sticky top-0 z-30 h-[64px] border-b border-[#E6E0D4] dark:border-[#27272A] bg-[#FFFDF9]/90 dark:bg-[#18181B]/90 backdrop-blur-xl px-3 sm:px-5 flex items-center justify-between gap-2">
              {/* Left: Mobile Menu + Breadcrumb */}
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <button
                  type="button"
                  onClick={() => {
                    playMechanicalClick();
                    setMobileMenuOpen(true);
                  }}
                  className="lg:hidden shrink-0 p-2 rounded-xl bg-[#F5F1E8] dark:bg-[#27272A] border border-[#DFD7C8] dark:border-[#3F3F46] text-[#1C1917] dark:text-[#F4F4F5] cursor-pointer"
                  aria-label="Mở menu điều hướng"
                >
                  <Menu className="w-5 h-5" />
                </button>

                {/* Show FPT logo beside Deep Learning in Topbar on tablet (<lg) or when Desktop Sidebar is collapsed */}
                <div
                  className={`items-center gap-2 shrink-0 ${
                    isCollapsed ? 'hidden sm:flex' : 'hidden sm:flex lg:hidden'
                  }`}
                >
                  {isCollapsed && (
                    <span className="font-display font-extrabold text-sm tracking-tight text-[#1C1917] dark:text-[#F4F4F5] whitespace-nowrap">
                      Deep<span className="text-[#0284C7] dark:text-[#38BDF8]">Learning</span>
                    </span>
                  )}
                  <img
                    src="/assets/aistudio/fpt-school_0b0beca2.png"
                    alt="Trường Phổ Thông FPT"
                    className="h-6 w-auto object-contain rounded-md px-1 py-0.5 bg-transparent dark:bg-white/95 dark:px-1.5 shrink-0"
                  />
                  <span className="w-px h-4 bg-[#DFD7C8] dark:bg-[#3F3F46]" />
                </div>

                <div className="flex items-center gap-1.5 min-w-0 text-xs sm:text-sm">
                  <span className="hidden sm:inline text-[#78716C] dark:text-[#A1A1AA] font-medium shrink-0">
                    {routeMeta.parent}
                  </span>
                  <ChevronRight className="hidden sm:inline w-3.5 h-3.5 text-[#A8A29E] shrink-0" />
                  <span className="font-display font-extrabold text-[#1C1917] dark:text-[#F4F4F5] truncate">
                    {routeMeta.title}
                  </span>
                </div>
              </div>

              {/* Right HUD: Grade Switcher + Search + Theme/Sound + Mint XP Pill + Profile */}
              <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                {/* Compact Grade Switcher */}
                <div className="hidden xl:flex items-center p-0.5 rounded-xl bg-[#F5F1E8] dark:bg-[#27272A] border border-[#E2DBD0] dark:border-[#3F3F46] text-[11px] font-mono font-bold">
                  {(['ALL', 10, 11, 12] as (GradeLevel | 'ALL')[]).map((g) => (
                    <button
                      key={String(g)}
                      type="button"
                      onClick={() => {
                        playMechanicalClick();
                        setSelectedGrade(g);
                      }}
                      className={`px-2 py-1 rounded-lg transition-all cursor-pointer ${
                        selectedGrade === g
                          ? 'bg-[#FFFDF9] dark:bg-[#18181B] text-[#0284C7] dark:text-[#38BDF8] shadow-xs font-black'
                          : 'text-[#78716C] dark:text-[#A1A1AA] hover:text-[#1C1917] dark:hover:text-[#F4F4F5]'
                      }`}
                    >
                      {g === 'ALL' ? 'THPT' : `K${g}`}
                    </button>
                  ))}
                </div>

                {/* K-12 Formula Handbook Drawer Trigger */}
                <button
                  type="button"
                  onClick={() => {
                    playMechanicalClick();
                    setFormulaHandbookOpen(true);
                  }}
                  aria-label="Mở Sổ Tay Công Thức và Hằng Số Lớp 1 đến 12"
                  className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#F0F9FF] dark:bg-[#0284C7]/15 border border-[#BAE6FD] dark:border-[#0284C7]/40 text-xs text-[#0369A1] dark:text-[#38BDF8] hover:border-[#0284C7] font-bold transition-all cursor-pointer"
                >
                  <BookMarked className="w-3.5 h-3.5" />
                  <span className="hidden xl:inline text-[11px]">Sổ Tay 1–12</span>
                </button>

                {/* Search Trigger (Ctrl + K) */}
                <button
                  type="button"
                  onClick={() => {
                    playMechanicalClick();
                    setSearchOpen(true);
                  }}
                  aria-label="Tìm kiếm công thức và chuyên đề"
                  className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#F5F1E8] dark:bg-[#27272A] border border-[#DFD7C8] dark:border-[#3F3F46] text-xs text-[#57534E] dark:text-[#D4D4D8] hover:text-[#1C1917] dark:hover:text-[#F4F4F5] hover:border-[#0284C7] transition-all cursor-pointer"
                >
                  <Search className="w-3.5 h-3.5 text-[#78716C] dark:text-[#A1A1AA]" />
                  <span className="hidden md:inline text-[11px] font-medium">Tìm công thức</span>
                  <kbd className="hidden lg:inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#FFFDF9] dark:bg-[#18181B] border border-[#E2DBD0] dark:border-[#3F3F46] font-mono text-[9px] text-[#78716C] dark:text-[#A1A1AA]">
                    <Command className="w-2.5 h-2.5" />K
                  </kbd>
                </button>

                {renderUtilityButtons()}

                {/* Mint Gamification Pill + Effort Popover */}
                <div className="relative" ref={xpPopoverRef}>
                  <button
                    type="button"
                    onClick={() => {
                      playMechanicalClick();
                      setProfileDropdownOpen(false);
                      setXpPopoverOpen((prev) => !prev);
                    }}
                    aria-expanded={xpPopoverOpen}
                    aria-label="Mở bảng nhịp học XP và Streak"
                    className="topbar-xp-trigger cursor-pointer"
                  >
                    <span className="w-5 h-5 rounded-[7px] bg-[#FFFFFF] dark:bg-[#18181B] border border-[#BAE6FD] dark:border-[#38BDF8]/50 text-[#0284C7] dark:text-[#38BDF8] flex items-center justify-center shrink-0">
                      <Check className="w-3 h-3 stroke-[2.5]" />
                    </span>
                    <strong className="font-mono text-xs font-extrabold tabular-nums">
                      {xpDisplay} XP
                    </strong>
                    <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FAF7F2] dark:bg-[#27272A] border border-[#DFD7C8] dark:border-[#3F3F46] text-[#1C1917] dark:text-[#F4F4F5] font-mono text-[11px] font-bold tabular-nums">
                      <Flame className="w-3 h-3 fill-[#D97706] text-[#D97706]" />
                      {streakDisplay}d
                    </span>
                  </button>
                  {renderMintXpPopover()}
                </div>

                {renderAuthOrProfile()}
              </div>
            </header>

            <main className="flex-1 min-w-0 max-w-full overflow-x-hidden">{children}</main>
          </div>
        </div>
      )}

      {/* ================================================================== */}
      {/* GLOBAL FOOTER (VISIBLE ACROSS ALL SCREENS INCLUDING LANDING)       */}
      {/* ================================================================== */}
      <footer className="border-t border-[#E6E0D4] dark:border-[#27272A] bg-[#FFFDF9] dark:bg-[#18181B] py-6 px-6 text-xs text-[#57534E] dark:text-[#A1A1AA] transition-colors">
        <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 font-semibold text-[#1C1917] dark:text-[#F4F4F5]">
            <img
              src="/assets/aistudio/fpt-school_0b0beca2.png"
              alt="Trường Phổ Thông FPT"
              className="h-5 w-auto object-contain rounded px-1 py-0.5 bg-transparent dark:bg-white/95"
            />
            <span>@FPT School - Make by FPT Student</span>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => handleNavClick('feedback')}
              className="hover:text-[#059669] dark:hover:text-[#34D399] font-medium transition-colors cursor-pointer"
            >
              Góp Ý & Lộ Trình Minh Bạch
            </button>
            <span>·</span>
            <button
              type="button"
              onClick={() => handleNavClick('leaderboard')}
              className="hover:text-[#0284C7] dark:hover:text-[#38BDF8] font-medium transition-colors cursor-pointer"
            >
              Bảng Vàng Minh Bạch
            </button>
            <span>·</span>
            <button
              type="button"
              onClick={() => handleNavClick('admin')}
              className="hover:text-[#B45309] dark:hover:text-[#FBBF24] font-medium transition-colors cursor-pointer"
            >
              Trung Tâm Quản Trị
            </button>
          </div>
        </div>
      </footer>

      {/* ================================================================== */}
      {/* QUICK AUTH MODAL (IN-PLACE PRODUCTION LOGIN)                       */}
      {/* ================================================================== */}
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

      {/* ================================================================== */}
      {/* MOBILE SLIDE-OVER DRAWER MENU (PHONE / TABLET < lg)                */}
      {/* ================================================================== */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            key="mobile-drawer-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: shouldReduceMotion ? 0 : 0.18 }}
            className={`fixed inset-0 z-50 ${isPublicLayout ? 'xl:hidden' : 'lg:hidden'}`}
          >
            <div
              onClick={() => setMobileMenuOpen(false)}
              className="absolute inset-0 bg-black/40 backdrop-blur-xs"
            />
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Menu điều hướng di động"
              initial={shouldReduceMotion ? { opacity: 0 } : { x: '-100%' }}
              animate={shouldReduceMotion ? { opacity: 1 } : { x: 0 }}
              exit={shouldReduceMotion ? { opacity: 0 } : { x: '-100%' }}
              transition={
                shouldReduceMotion
                  ? { duration: 0 }
                  : { type: 'spring', damping: 28, stiffness: 340 }
              }
              className="absolute left-0 top-0 bottom-0 w-80 max-w-[85vw] bg-[#FFFDF9]/95 dark:bg-[#18181B]/95 backdrop-blur-2xl border-r border-[#E6E0D4] dark:border-[#27272A] shadow-2xl p-5 flex flex-col justify-between overflow-y-auto"
            >
              <div className="space-y-5">
                <div className="flex items-center justify-between border-b border-[#E6E0D4] dark:border-[#27272A] pb-4 gap-2">
                  <div className="flex items-center gap-2 font-display text-base font-extrabold text-[#1C1917] dark:text-[#F4F4F5] min-w-0">
                    <KienMascot expression="wave" size={30} headOnly animate={false} />
                    <span className="whitespace-nowrap">
                      Deep<span className="text-[#0284C7] dark:text-[#38BDF8]">Learning</span>
                    </span>
                    <span className="w-px h-5 bg-[#DFD7C8] dark:bg-[#3F3F46] shrink-0" />
                    <img
                      src="/assets/aistudio/fpt-school_0b0beca2.png"
                      alt="Trường Phổ Thông FPT"
                      className="h-6 w-auto object-contain rounded-md px-1 py-0.5 bg-transparent dark:bg-white/95 dark:px-1.5 shrink-0"
                    />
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

                <button
                  type="button"
                  onClick={() => {
                    playMechanicalClick();
                    setMobileMenuOpen(false);
                    setSearchOpen(true);
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2.5 rounded-xl bg-[#F5F1E8] dark:bg-[#27272A] border border-[#DFD7C8] dark:border-[#3F3F46] text-xs font-semibold text-[#57534E] dark:text-[#D4D4D8] hover:border-[#0284C7] cursor-pointer"
                >
                  <Search className="w-4 h-4 text-[#0284C7] dark:text-[#38BDF8]" />
                  <span>Tìm nhanh chuyên đề & công thức...</span>
                </button>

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

                {/* Mobile Navigation Links */}
                <div className="space-y-1.5">
                  {navItems.map((item) => {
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
                            className={`w-5 h-5 ${
                              isActive ? 'text-white' : 'text-[#78716C] dark:text-[#A1A1AA]'
                            }`}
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

                {/* Theme & Sound */}
                <div className="space-y-2.5 p-3 rounded-xl bg-[#FAF7F2] dark:bg-[#121214] border border-[#E6E0D4] dark:border-[#27272A]">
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

      {/* ================================================================== */}
      {/* COMMAND PALETTE SEARCH MODAL (CTRL + K)                            */}
      {/* ================================================================== */}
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
                  <div className="text-xs text-[#3F3B36] dark:text-[#D4D4D8] truncate mt-0.5">
                    {item.note}
                  </div>
                </button>
              ))}
            </div>
          )}

          {filteredQuestions.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-[#E6E0D4] dark:border-[#27272A]">
              <p className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
                Câu hỏi & Chuyên đề khớp từ khóa:
              </p>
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
                  <div className="text-xs font-semibold text-[#0284C7] dark:text-[#38BDF8]">
                    {q.topicName}
                  </div>
                  <div className="text-xs text-[#3F3B36] dark:text-[#D4D4D8] truncate mt-0.5">
                    {q.contentTemplate}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </UiverseGlassModal>

      {/* Global K-12 Comprehensive Formula & Constant Handbook Drawer */}
      <UiverseFormulaSheetDrawer
        isOpen={formulaHandbookOpen}
        onClose={() => setFormulaHandbookOpen(false)}
      />
    </div>
  );
};

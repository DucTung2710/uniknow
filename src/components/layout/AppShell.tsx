import React, { Suspense, lazy, useState, useEffect, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import './shell.css';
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
  Heart,
  Users,
  BarChart3,
  MessageCircle,
  FlaskConical,
} from 'lucide-react';
import { useApp, type AppRoute } from '../../context/AppContext';
import { K12_FORMULAS } from '../../data/k12FormulaCatalog';
import {
  buildChatWebSocketUrl,
  chatApi,
  CHAT_UNREAD_EVENT,
} from '../../features/chat/chatApi';
import { UiverseMagicButton } from '../uiverse/Buttons';
import {
  UiverseEloBadge,
  UiverseTrustShield,
  UiverseFloatingInput,
} from '../uiverse/Cards';
import { UiverseGlassModal } from '../uiverse/Overlays';
import { PWAInstallButton } from '../uiverse/PWAComponents';
import { FptSchoolLogo } from '../branding/FptBrandMark';
import { KienMascot } from '../mascot/KienMascot';
import { getKienRankInfo, ANT_RANKS } from '../../utils/kienRanks';
import { playMechanicalClick } from '../../utils/soundEffects';
import type { GradeLevel, ThemeMode } from '../../types';
import type { TeacherTab } from '../../pages/TeacherPortal';

const LazyFormulaSheetDrawer = lazy(() =>
  import('../uiverse/FormulaSheetDrawer').then((m) => ({
    default: m.UiverseFormulaSheetDrawer,
  }))
);
const LazyQuickAuthModal = lazy(() =>
  import('../auth/QuickAuthModal').then((m) => ({
    default: m.QuickAuthModal,
  }))
);
const LazyDonateModal = lazy(() =>
  import('../donate/DonateModal').then((m) => ({
    default: m.DonateModal,
  }))
);
const LazyPrivacyPolicyModal = lazy(() =>
  import('./PrivacyPolicyModal').then((m) => ({
    default: m.PrivacyPolicyModal,
  }))
);

interface NavItemConfig {
  id: AppRoute;
  activeRoutes?: AppRoute[];
  teacherTab?: TeacherTab;
  label: string;
  compactLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  section: 'study' | 'compete' | 'manage';
  badge?: string;
  badgeTone?: 'blue' | 'purple' | 'amber' | 'emerald';
}

const ROUTE_META: Record<AppRoute, { title: string; parent: string }> = {
  'not-found': { title: 'Không tìm thấy trang', parent: 'UniKnow' },
  landing: { title: 'Trang Chủ', parent: 'Deep Learning' },
  auth: { title: 'Cổng Xác Thực', parent: 'Deep Learning' },
  'join-class': {title:'Chọn lớp',parent:'Lớp học'},
  'waiting-approval': {title:'Chờ duyệt vào lớp',parent:'Lớp học'},
  dashboard: { title: 'Bàn học', parent: 'Học tập' },
  learn: { title: 'Chuyên đề & công thức', parent: 'Học tập' },
  'phong-lab': { title: 'Phòng Lab', parent: 'Thực hành' },
  exam_hub: { title: 'Kho đề tham khảo', parent: 'Kiểm tra' },
  exam: { title: 'Phòng thi', parent: 'Kiểm tra' },
  arena: { title: 'Đấu trí 1–1', parent: 'Thi đấu' },
  chat: { title: 'Tin nhắn', parent: 'Cộng đồng' },
  leaderboard: { title: 'Bảng xếp hạng', parent: 'Cộng đồng' },
  feedback: { title: 'Góp ý & hỗ trợ', parent: 'Cộng đồng' },
  teacher: { title: 'Cổng Giáo Viên (LMS)', parent: 'Quản lý' },
  admin: { title: 'Trung Tâm Quản Trị', parent: 'Hệ thống' },
};

function cleanProdName(name?: string): string {
  const raw = (name || '').trim();
  const isDemoMode =
    (import.meta.env?.VITE_APP_MODE || 'production').toLowerCase() === 'demo';
  if (isDemoMode) return raw;
  return raw.replace(/\s*\(Demo\)/gi, '').trim();
}

function formatCompactUserName(fullName?: string, username?: string): string {
  const raw = (cleanProdName(fullName) || username || 'Học Sinh').trim();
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

export const AppShell: React.FC<{
  children: React.ReactNode;
  teacherTab: TeacherTab;
  onTeacherTabChange: (tab: TeacherTab) => void;
}> = ({ children, teacherTab, onTeacherTabChange }) => {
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
    formulaHandbookOpen,
    setFormulaHandbookOpen,
    systemSettings,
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
  const [donateOpen, setDonateOpen] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [chatUnreadCount, setChatUnreadCount] = useState(0);

  useEffect(() => {
    if (!currentUser || typeof window === 'undefined' || typeof fetch === 'undefined') {
      setChatUnreadCount(0);
      return;
    }

    let cancelled = false;
    chatApi
      .fetchUnreadCount()
      .then((count) => {
        if (!cancelled) setChatUnreadCount(count);
      })
      .catch(() => {});

    const onUnreadEvent = (event: Event) => {
      const detail = (event as CustomEvent<{ totalUnread?: number }>).detail;
      if (typeof detail?.totalUnread === 'number') {
        setChatUnreadCount(detail.totalUnread);
      }
    };
    window.addEventListener(CHAT_UNREAD_EVENT, onUnreadEvent);

    let ws: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    if (route !== 'chat' && typeof WebSocket !== 'undefined') {
      const connect = () => {
        if (cancelled) return;
        const url = buildChatWebSocketUrl();
        if (!url) return;
        ws = new WebSocket(url);
        ws.onmessage = (msgEvent) => {
          try {
            const payload = JSON.parse(String(msgEvent.data)) as {
              type?: string;
              totalUnread?: number;
            };
            if (
              (payload.type === 'connected' || payload.type === 'unread_sync') &&
              typeof payload.totalUnread === 'number'
            ) {
              setChatUnreadCount(payload.totalUnread);
            }
          } catch {
            // ignore
          }
        };
        ws.onclose = () => {
          if (!cancelled) reconnectTimer = setTimeout(connect, 4000);
        };
      };
      connect();
    }

    return () => {
      cancelled = true;
      window.removeEventListener(CHAT_UNREAD_EVENT, onUnreadEvent);
      if (reconnectTimer) clearTimeout(reconnectTimer);
      ws?.close();
    };
  }, [currentUser?.id, route]);

  const shellRef = useRef<HTMLDivElement>(null);
  const drawerRef = useRef<HTMLDivElement>(null);
  const pendingDrawerHandbookRef = useRef(false);
  const profileRef = useRef<HTMLDivElement>(null);
  const xpPopoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (searchOpen) setPaletteGradeFilter(selectedGrade);
  }, [searchOpen, selectedGrade]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setMobileMenuOpen(false);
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

  useEffect(() => {
    if (!mobileMenuOpen) return;
    if (searchOpen || quickAuthOpen || donateOpen || privacyOpen || formulaHandbookOpen) {
      setMobileMenuOpen(false);
      return;
    }
    const drawer = drawerRef.current;
    const shell = shellRef.current;
    if (!drawer || !shell) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const root = document.documentElement;
    const previousOverflow = root.style.overflow;
    const previousInert = shell.inert;
    // Lock our own root property; other modals retain ownership of body scroll locks.
    root.style.overflow = 'hidden';
    shell.inert = true;
    drawer.querySelector<HTMLElement>('button')?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        setMobileMenuOpen(false);
      }
      if (event.key !== 'Tab') return;
      const items = [...drawer.querySelectorAll<HTMLElement>('button:not([disabled]), a[href], input:not([disabled]), select, [tabindex="0"]')]
        .filter((item) => item.getClientRects().length > 0);
      const first = items[0];
      const last = items[items.length - 1];
      if (!first || !last) {
        event.preventDefault();
        drawer.focus();
      } else if (event.shiftKey && (document.activeElement === first || !drawer.contains(document.activeElement))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || !drawer.contains(document.activeElement))) {
        event.preventDefault();
        first.focus();
      }
    };
    const breakpoint = window.matchMedia(route === 'landing' || route === 'auth' ? '(min-width: 1280px)' : '(min-width: 1024px)');
    const onResize = () => { if (breakpoint.matches) setMobileMenuOpen(false); };
    onResize();
    document.addEventListener('keydown', onKeyDown, true);
    breakpoint.addEventListener('change', onResize);
    return () => {
      shell.inert = previousInert;
      if (root.style.overflow === 'hidden') root.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKeyDown, true);
      breakpoint.removeEventListener('change', onResize);
      // Do not steal focus from a modal opened by a drawer action.
      if (opener?.isConnected && (drawer.contains(document.activeElement) || document.activeElement === document.body)) opener.focus();
    };
  }, [mobileMenuOpen, searchOpen, quickAuthOpen, donateOpen, privacyOpen, formulaHandbookOpen, route]);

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
      grade: GradeLevel;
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
              grade: subj.grade ?? 10,
              formulaTitle: f.title,
              note: f.note,
            });
          }
        }
      }
    }
    return results.slice(0, 4);
  }, [subjects, paletteGradeFilter, searchQuery]);

  const matchedK12Formulas = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return K12_FORMULAS.filter(
      (f) =>
        f.title.toLowerCase().includes(q) ||
        f.topic.toLowerCase().includes(q) ||
        f.note.toLowerCase().includes(q) ||
        f.tex.toLowerCase().includes(q)
    ).slice(0, 4);
  }, [searchQuery]);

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

  const openHandbookFromDrawer = () => {
    pendingDrawerHandbookRef.current = true;
    setMobileMenuOpen(false);
  };

  const handleDrawerExitComplete = () => {
    if (!pendingDrawerHandbookRef.current) return;
    pendingDrawerHandbookRef.current = false;
    // The exiting drawer sits above the handbook until its animation completes.
    setFormulaHandbookOpen(true);
  };

  const handleNavClick = (targetRoute: AppRoute, tab?: TeacherTab) => {
    if (tab) onTeacherTabChange(tab);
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
    // Tạm ẩn Phòng Lab
    // { id: 'phong-lab', label: 'Phòng Lab', compactLabel: 'Phòng Lab', icon: FlaskConical, section: 'study' },
    {
      id: 'dashboard',
      label: 'Bàn Học',
      compactLabel: 'Bàn Học',
      icon: LayoutDashboard,
      section: 'study',
    },
    {
      id: 'learn',
      label: 'Chuyên đề & công thức',
      compactLabel: 'Chuyên Đề',
      icon: BookOpenCheck,
      section: 'study',
    },
    {
      id: 'exam_hub',
      label: 'Kho đề tham khảo',
      compactLabel: 'Kho Đề',
      icon: LibraryBig,
      section: 'study',
    },
    {
      id: 'exam',
      label: 'Phòng thi',
      compactLabel: 'Phòng Thi',
      icon: ShieldCheck,
      section: 'study',
      badge: 'Chuẩn hóa',
      badgeTone: 'blue',
    },
    {
      id: 'arena',
      label: 'Đấu trí 1–1',
      compactLabel: 'Đối kháng 1-1',
      icon: Swords,
      section: 'compete',
      badge: 'LIVE',
      badgeTone: 'purple',
    },
    {
      id: 'chat',
      label: 'Tin nhắn',
      compactLabel: 'Tin nhắn',
      icon: MessageCircle,
      section: 'compete',
      badge: chatUnreadCount > 0 ? (chatUnreadCount > 99 ? '99+' : String(chatUnreadCount)) : undefined,
      badgeTone: 'blue',
    },
    {
      id: 'leaderboard',
      label: 'Bảng xếp hạng',
      compactLabel: 'Bảng Vàng',
      icon: Trophy,
      section: 'compete',
    },
    {
      id: 'feedback',
      label: 'Góp ý & hỗ trợ',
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

  const teacherNavItems: NavItemConfig[] = [
    // Tạm ẩn Phòng Lab
    // { id: 'phong-lab', label: 'Phòng Lab', compactLabel: 'Phòng Lab', icon: FlaskConical, section: 'study' },
    { id: 'teacher', teacherTab: 'classrooms', label: 'Quản lý lớp', compactLabel: 'Lớp học', icon: GraduationCap, section: 'manage' },
    { id: 'teacher', teacherTab: 'requests', label: 'Yêu cầu vào lớp', compactLabel: 'Chờ duyệt', icon: Users, section: 'manage' },
    { id: 'teacher', teacherTab: 'roster', label: 'Quản lý học sinh', compactLabel: 'Học sinh', icon: Users, section: 'manage' },
    { id: 'teacher', teacherTab: 'assignments', label: 'Quản lý bài tập', compactLabel: 'Bài tập', icon: BookOpenCheck, section: 'manage' },
    { id: 'teacher', teacherTab: 'gradebook', label: 'Chấm bài', compactLabel: 'Chấm bài', icon: ShieldCheck, section: 'manage' },
    { id: 'teacher', teacherTab: 'analytics', label: 'Điểm số', compactLabel: 'Điểm số', icon: BarChart3, section: 'manage' },
    { id: 'learn', label: 'Chuyên đề & công thức', compactLabel: 'Công thức', icon: BookMarked, section: 'study' },
    { id: 'exam_hub', label: 'Kho đề tham khảo', compactLabel: 'Kho đề', icon: LibraryBig, section: 'study' },
    {
      id: 'chat',
      label: 'Tin nhắn',
      compactLabel: 'Tin nhắn',
      icon: MessageCircle,
      section: 'study',
      badge: chatUnreadCount > 0 ? (chatUnreadCount > 99 ? '99+' : String(chatUnreadCount)) : undefined,
      badgeTone: 'blue',
    },
    { id: 'feedback', label: 'Góp ý & hỗ trợ', compactLabel: 'Góp ý', icon: MessageSquareHeart, section: 'study' },
  ];
  const studentNavItems: NavItemConfig[] = [
    // Tạm ẩn Phòng Lab
    // { id: 'phong-lab', label: 'Phòng Lab', compactLabel: 'Phòng Lab', icon: FlaskConical, section: 'study' },
    {
      id: 'dashboard',
      activeRoutes: ['dashboard', 'feedback'],
      label: 'Bàn học',
      compactLabel: 'Bàn học',
      icon: LayoutDashboard,
      section: 'study',
    },
    {
      id: 'learn',
      activeRoutes: ['learn', 'exam_hub'],
      label: 'Ôn tập',
      compactLabel: 'Ôn tập',
      icon: BookOpenCheck,
      section: 'study',
    },
    {
      id: 'exam',
      label: 'Phòng thi',
      compactLabel: 'Phòng thi',
      icon: ShieldCheck,
      section: 'study',
      badge: 'Chuẩn hóa',
      badgeTone: 'blue',
    },
    {
      id: 'arena',
      activeRoutes: ['arena', 'leaderboard'],
      label: 'Đấu 1v1',
      compactLabel: 'Đấu 1v1',
      icon: Swords,
      section: 'compete',
      badge: 'LIVE',
      badgeTone: 'purple',
    },
    {
      id: 'chat',
      label: 'Tin nhắn',
      compactLabel: 'Tin nhắn',
      icon: MessageCircle,
      section: 'compete',
      badge: chatUnreadCount > 0 ? (chatUnreadCount > 99 ? '99+' : String(chatUnreadCount)) : undefined,
      badgeTone: 'blue',
    },
  ];

  const visibleNavItems = currentUser?.role === 'TEACHER'
    ? teacherNavItems
    : currentUser?.role === 'SUPER_ADMIN'
    ? navItems
    : studentNavItems;

  const badgeToneClasses: Record<NonNullable<NavItemConfig['badgeTone']>, string> = {
    blue: 'bg-[#FFEDD5] dark:bg-[#F97316]/20 text-[#C2410C] dark:text-[#FB923C] border-[#FED7AA] dark:border-[#F97316]/35',
    purple: 'bg-[#FFF7ED] dark:bg-[#F97316]/15 text-[#C2410C] dark:text-[#FDBA74] border-[#FED7AA] dark:border-[#F97316]/35',
    amber: 'bg-[#FAF7F2] dark:bg-[#27272A] text-[#57534E] dark:text-[#D4D4D8] border-[#DFD7C8] dark:border-[#3F3F46]',
    emerald: 'bg-[#FFF7ED] dark:bg-[#F97316]/15 text-[#C2410C] dark:text-[#FB923C] border-[#FED7AA] dark:border-[#F97316]/35',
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
          className="shell-xp-popover absolute right-0 top-[calc(100%+12px)] w-[400px] max-w-[calc(100vw-24px)] z-50 effort-card-mint rounded-[24px] p-5 space-y-4 text-left"
        >
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#FFFDF9] dark:bg-[#18181B] border border-[#FED7AA] dark:border-[#FB923C]/40 flex items-center justify-center text-[#F97316] dark:text-[#FB923C] shrink-0 shadow-xs">
              <Check className="w-5 h-5 stroke-[2.4]" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-[15px] font-extrabold text-[#1C1917] dark:text-[#F4F4F5] truncate">
                  Nhịp Học Hôm Nay ·{' '}
                  <span className="text-[#C2410C] dark:text-[#FB923C] tabular-nums">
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
              <div className="mt-2 h-1.5 rounded-full bg-[#FFEDD5] dark:bg-[#27272A] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#F97316] transition-all duration-300"
                  style={{ width: `${rankInfo.progressPercent}%` }}
                />
              </div>
            </div>
          </div>

          {/* 3 Daily Milestone Mini-Cards */}
          {dailyQuests.length > 0 ? (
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
                      <span className="font-mono text-[10px] font-bold text-[#047857] dark:text-[#34D399] tabular-nums">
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
          ) : (
            <div className="rounded-2xl border border-[#E6E0D4] dark:border-[#3F3F46] bg-[#FFFDF9]/90 dark:bg-[#18181B]/90 px-4 py-3 text-xs text-[#57534E] dark:text-[#A1A1AA] leading-relaxed">
              <strong className="block font-display font-bold text-[#1C1917] dark:text-[#F4F4F5] mb-0.5">
                Chưa có nhiệm vụ ngày mới
              </strong>
              Hãy bắt đầu một bài học, lật thẻ SM-2 hoặc làm đề luyện tập để ghi nhận XP và duy trì chuỗi học hôm nay.
            </div>
          )}

          <div className="flex items-center justify-between pt-1 border-t border-[#A7F3D0]/70 dark:border-[#34D399]/20">
            <button
              type="button"
              onClick={() => handleNavClick('dashboard')}
              className="inline-flex items-center gap-1 text-xs font-bold text-[#C2410C] dark:text-[#FB923C] hover:underline cursor-pointer"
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

  // Shared Theme & Sound Utility Buttons
  const renderUtilityButtons = () => (
    <div className="shell-utilities flex items-center gap-1 shrink-0">
      <button
        type="button"
        onClick={toggleSoundMuted}
        aria-label={isSoundMuted ? 'Bật hiệu ứng âm thanh' : 'Tắt hiệu ứng âm thanh'}
        title={isSoundMuted ? 'Bật hiệu ứng âm thanh' : 'Tắt hiệu ứng âm thanh'}
        className="hidden sm:inline-flex p-2 rounded-xl bg-[#F5F1E8] dark:bg-[#27272A] border border-[#DFD7C8] dark:border-[#3F3F46] text-[#57534E] dark:text-[#A1A1AA] hover:text-[#1C1917] dark:hover:text-[#F4F4F5] hover:border-[#F97316] transition-all cursor-pointer"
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
        className="hidden min-[430px]:inline-flex p-1.5 sm:p-2 rounded-xl bg-[#F5F1E8] dark:bg-[#27272A] border border-[#DFD7C8] dark:border-[#3F3F46] text-[#57534E] dark:text-[#A1A1AA] hover:text-[#1C1917] dark:hover:text-[#F4F4F5] hover:border-[#F97316] transition-all cursor-pointer"
      >
        {themeMode === 'system' ? (
          <Monitor className="w-4 h-4 text-[#F97316] dark:text-[#FB923C]" />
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
          className="flex items-center gap-2 p-1 sm:pr-2.5 rounded-xl bg-[#FFFDF9] dark:bg-[#27272A] border border-[#DFD7C8] dark:border-[#3F3F46] hover:border-[#F97316] shadow-xs transition-all cursor-pointer whitespace-nowrap shrink-0"
        >
          <div
            className="w-7 h-7 rounded-lg bg-[#F97316] text-white flex items-center justify-center font-bold text-xs shadow-xs"
          >
            {compactUserLabel.charAt(0).toUpperCase()}
          </div>
          <div className="hidden sm:flex flex-col text-left leading-tight">
            <span className="text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5] max-w-[100px] truncate">
              {compactUserLabel}
            </span>
            <span className="font-mono text-[10px] font-bold tabular-nums text-[#C2410C] dark:text-[#FB923C]">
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
              className="shell-profile-popover absolute right-0 mt-2 w-80 rounded-2xl bg-[#FFFDF9] dark:bg-[#18181B] border border-[#E6E0D4] dark:border-[#27272A] shadow-2xl p-4 z-50 space-y-3.5 text-xs text-[#1C1917] dark:text-[#F4F4F5]"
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
                  {cleanProdName(currentUser.fullName)}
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
                        <span>Bật âm</span>
                      </>
                    ) : (
                      <>
                        <Volume2 className="w-3 h-3 text-[#059669] dark:text-[#34D399]" />
                        <span>Tắt âm</span>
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
                          ? 'bg-[#FFFDF9] dark:bg-[#18181B] text-[#C2410C] dark:text-[#FB923C] shadow-xs font-bold'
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
                  <LayoutDashboard className="w-4 h-4 text-[#F97316] dark:text-[#FB923C]" />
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

                <button
                  type="button"
                  onClick={() => handleNavClick('feedback')}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-[#F5F1E8] dark:hover:bg-[#27272A] text-[#57534E] dark:text-[#D4D4D8] hover:text-[#1C1917] dark:hover:text-[#F4F4F5] font-medium transition-colors cursor-pointer text-left"
                >
                  <MessageSquareHeart className="w-4 h-4 text-[#F97316] dark:text-[#FB923C]" />
                  <span>Góp ý &amp; hỗ trợ</span>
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
      <>
        <button
          type="button"
          onClick={() => {
            playMechanicalClick();
            setQuickAuthOpen(true);
          }}
          className="shell-login sm:hidden shrink-0 px-2.5 py-1.5 rounded-xl bg-gradient-to-r from-[#F97316] to-[#EA580C] text-white text-[11px] font-bold shadow-xs hover:brightness-105 transition-all cursor-pointer whitespace-nowrap"
        >
          Đăng Nhập
        </button>
        <span className="hidden sm:inline-flex shrink-0">
          <UiverseMagicButton
            size="sm"
            onClick={() => {
              setQuickAuthOpen(true);
            }}
          >
            <span className="whitespace-nowrap">Đăng Nhập</span>
          </UiverseMagicButton>
        </span>
      </>
    );

  return (
    <div ref={shellRef} id="top" className="app-shell min-h-screen flex flex-col overflow-x-hidden max-w-full bg-[#FAF7F2] dark:bg-[#121214] text-[#1C1917] dark:text-[#F4F4F5] transition-colors">
      {isPublicLayout ? (
        <>
          {/* ============================================================== */}
          {/* PUBLIC HEADER (LANDING & AUTH)                                 */}
          {/* ============================================================== */}
          <header className="shell-header shell-public-header sticky top-0 z-40 w-full border-b border-[#E6E0D4]/90 dark:border-[#27272A] bg-[#FFFDF9]/90 dark:bg-[#18181B]/90 backdrop-blur-xl">
            <div className="shell-public-header-inner max-w-[1440px] mx-auto px-2.5 sm:px-6 h-[64px] sm:h-[68px] flex items-center justify-between gap-1.5 sm:gap-3">
              {/* Brand Cluster: Deep Learning + Divider + FPT School Logo (Never crushed) */}
              <div className="shell-public-brand flex items-center gap-1 sm:gap-3 shrink-0 relative z-10 min-w-0">
                <button
                  type="button"
                  onClick={() => handleNavClick('landing')}
                  className="flex items-center gap-1 sm:gap-3 cursor-pointer group shrink-0"
                >
                  <div className="flex items-center gap-1 sm:gap-2 shrink-0">
                    <span className="hidden min-[360px]:inline-flex shrink-0">
                      <KienMascot expression="wave" size={24} headOnly animate={false} />
                    </span>
                    <div className="flex flex-col text-left leading-none shrink-0">
                      <span className="font-display font-extrabold text-[12.5px] sm:text-[16px] 2xl:text-[17px] tracking-tight text-[#1C1917] dark:text-[#F4F4F5] whitespace-nowrap">
                        Deep<span className="text-[#F97316] dark:text-[#FB923C]">Learning</span>
                      </span>
                      <span className="hidden sm:block font-mono text-[9px] font-bold text-[#78716C] dark:text-[#A1A1AA] tracking-widest uppercase">
                        GDPT 2018 · THPT
                      </span>
                    </div>
                  </div>
                  <span className="w-px h-4 sm:h-7 bg-[#DFD7C8] dark:bg-[#3F3F46] shrink-0" />
                  <img
                    src="/assets/aistudio/fpt-school_0b0beca2.png"
                    alt="Trường Phổ Thông FPT"
                    className="h-5 sm:h-7 2xl:h-8 w-auto object-contain rounded-lg px-0.5 sm:px-1 py-0 sm:py-0.5 bg-transparent dark:bg-[#F5F1E8]/95 dark:border dark:border-[#3F3F46] dark:px-2 transition-colors shrink-0"
                  />
                </button>
              </div>

              {/* Center Anchor & Route Links (Desktop xl+) */}
              <nav
                aria-label="Điều hướng trang chủ"
                className="hidden xl:flex items-center min-w-0 max-w-full overflow-hidden gap-0.5 2xl:gap-1 px-1.5 py-1 rounded-full bg-[#F5F1E8]/90 dark:bg-[#27272A]/95 border border-[#DFD7C8] dark:border-[#3F3F46] text-[11px] 2xl:text-xs font-semibold shadow-2xs"
              >
                {/* Tạm ẩn Phòng Lab
                <button
                  type="button"
                  onClick={() => handleNavClick('phong-lab')}
                  className="px-2 2xl:px-3 py-1.5 rounded-full text-[#C2410C] dark:text-[#FDBA74] hover:bg-[#FFFDF9] dark:hover:bg-[#18181B] font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-1.5"
                >
                  <FlaskConical className="w-3.5 h-3.5" /> Phòng Lab
                </button>
                */}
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
                  Đề Thi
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
                  className="px-2 2xl:px-3 py-1.5 rounded-full text-[#1C1917] dark:text-[#F4F4F5] hover:text-[#C2410C] dark:hover:text-[#FDBA74] hover:bg-[#FFFDF9] dark:hover:bg-[#18181B] font-bold transition-all cursor-pointer whitespace-nowrap shrink-0"
                >
                  <span className="2xl:hidden">Kho Đề</span>
                  <span className="hidden 2xl:inline">Kho đề tham khảo</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playMechanicalClick();
                    setFormulaHandbookOpen(true);
                  }}
                  className="px-2 2xl:px-3 py-1.5 rounded-full text-[#3F3B36] dark:text-[#E4E4E7] hover:text-[#C2410C] dark:hover:text-[#FDBA74] hover:bg-[#FFFDF9] dark:hover:bg-[#18181B] font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0"
                >
                  <span className="2xl:hidden">Sổ Tay</span>
                  <span className="hidden 2xl:inline">Sổ Tay 1–12</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleNavClick('dashboard')}
                  className="px-2 2xl:px-3 py-1.5 rounded-full text-[#C2410C] dark:text-[#FDBA74] hover:bg-[#FFEDD5] dark:hover:bg-[#F97316]/25 font-bold transition-all cursor-pointer whitespace-nowrap shrink-0"
                >
                  <span className="2xl:hidden">Bàn Học →</span>
                  <span className="hidden 2xl:inline">Vào Bàn Học →</span>
                </button>
              </nav>

              {/* Right Utilities + Auth Actions */}
              <div className="flex items-center gap-1 sm:gap-2 shrink-0">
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
                    className="shell-register hidden sm:inline-flex items-center px-3.5 py-2 rounded-xl border border-[#DFD7C8] dark:border-[#3F3F46] bg-[#FFFDF9] dark:bg-[#27272A] text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5] hover:border-[#F97316] transition-colors cursor-pointer whitespace-nowrap"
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
                  className="xl:hidden p-1.5 sm:p-2 rounded-xl bg-[#F5F1E8] dark:bg-[#27272A] border border-[#DFD7C8] dark:border-[#3F3F46] text-[#1C1917] dark:text-[#F4F4F5] cursor-pointer shrink-0"
                  aria-label="Mở menu điều hướng"
                  aria-expanded={mobileMenuOpen}
                  aria-controls="shell-mobile-navigation"
                >
                  <Menu className="w-4 h-4 sm:w-5 sm:h-5" />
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
            className={`shell-sidebar hidden lg:flex flex-col shrink-0 sticky top-0 h-screen border-r border-[#E6E0D4] dark:border-[#27272A] bg-[#FFFDF9] dark:bg-[#18181B] transition-[width] duration-200 z-30 ${
              isCollapsed ? 'w-[78px]' : 'w-[292px]'
            }`}
          >
            {/* Sidebar Brand Header: Deep Learning + Trường Phổ Thông FPT */}
            <div className="h-[64px] px-3 border-b border-[#E6E0D4] dark:border-[#27272A] flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => handleNavClick('landing')}
                aria-label="Về trang chủ Deep Learning"
                className="flex items-center gap-2 min-w-0 cursor-pointer group"
                title="Về trang chủ Deep Learning"
              >
                <div className="w-8 h-8 rounded-xl bg-[#F97316] flex items-center justify-center shrink-0 shadow-sm group-hover:scale-105 transition-transform">
                  <KienMascot expression="guide" size={26} headOnly animate={false} />
                </div>
                {!isCollapsed && (
                  <>
                    <div className="flex flex-col text-left leading-none shrink-0">
                      <span className="font-display font-extrabold text-[14px] tracking-tight text-[#1C1917] dark:text-[#F4F4F5] whitespace-nowrap">
                        Deep<span className="text-[#F97316] dark:text-[#FB923C]">Learning</span>
                      </span>
                      <span className="font-mono text-[8.5px] font-bold text-[#78716C] dark:text-[#A1A1AA] uppercase tracking-wider mt-0.5 whitespace-nowrap">
                        GDPT 2018
                      </span>
                    </div>
                    <span className="w-px h-6 bg-[#DFD7C8] dark:bg-[#3F3F46] shrink-0 mx-0.5" />
                    <img
                      src="/assets/aistudio/fpt-school_0b0beca2.png"
                      alt="Trường Phổ Thông FPT"
                      className="h-7 w-auto object-contain rounded-lg px-1 py-0.5 bg-transparent dark:bg-[#F5F1E8]/95 dark:border dark:border-[#3F3F46] dark:px-1.5 shrink-0"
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

            {/* Active Grade & FPT School Context Pill */}
            {!isCollapsed && (
              <div className="px-3.5 pt-3.5 pb-1">
                <div className="p-2.5 rounded-xl bg-[#FAF7F2] dark:bg-[#121214] border border-[#E6E0D4] dark:border-[#27272A] flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-mono text-[9px] font-bold uppercase tracking-wider text-[#C2410C] dark:text-[#FDBA74] truncate">
                      FPT SCHOOL · FSCHOOL
                    </div>
                    <div className="text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5] truncate">
                      {selectedGrade === 'ALL' ? 'Toàn cấp THPT (10–12)' : `Khối Lớp ${selectedGrade}`}
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-md bg-[#FFEDD5] dark:bg-[#F97316]/20 border border-[#FED7AA] dark:border-[#F97316]/35 font-mono text-[10px] font-bold text-[#C2410C] dark:text-[#FB923C] shrink-0">
                    THPT
                  </span>
                </div>
              </div>
            )}

            {/* Categorized Sidebar Navigation */}
            <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-4">
              {(
                [
                  {
                    key: 'study',
                    title:
                      currentUser?.role === 'TEACHER'
                        ? 'Học liệu & Hỗ trợ'
                        : 'Học tập & Kiểm tra',
                  },
                  { key: 'compete', title: 'Thi đấu & Cộng đồng' },
                  { key: 'manage', title: 'Giáo viên & Quản lý' },
                ] as const
              ).map((group) => {
                const items = visibleNavItems.filter((item) => item.section === group.key);
                if (items.length === 0) return null;
                return (
                  <div key={group.key} className="space-y-1">
                    {!isCollapsed && (
                      <div className="px-2.5 pb-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[#686259] dark:text-[#A1A1AA]">
                        {group.title}
                      </div>
                    )}
                    {items.map((item) => {
                      const isActive =
                        (item.activeRoutes ? item.activeRoutes.includes(route) : route === item.id) &&
                        (!item.teacherTab || teacherTab === item.teacherTab);
                      const IconComp = item.icon;
                      return (
                        <button
                          key={item.teacherTab ?? item.id}
                          type="button"
                          onClick={() => handleNavClick(item.id, item.teacherTab)}
                          title={isCollapsed ? item.label : undefined}
                          aria-label={item.label}
                          aria-current={isActive ? 'page' : undefined}
                          className={`w-full flex items-center ${
                            isCollapsed ? 'justify-center px-2 py-2.5' : 'justify-between px-3 py-2.5'
                          } rounded-xl text-[13px] font-semibold transition-all cursor-pointer group ${
                            isActive
                              ? 'bg-[#C2410C] text-white shadow-[0_6px_16px_-4px_rgba(234,88,12,0.35)] font-bold'
                              : 'text-[#57534E] dark:text-[#D4D4D8] hover:bg-[#F5F1E8] dark:hover:bg-[#27272A] hover:text-[#1C1917] dark:hover:text-[#F4F4F5]'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0 relative">
                            <IconComp
                              className={`w-[18px] h-[18px] shrink-0 ${
                                isActive
                                  ? 'text-white'
                                  : 'text-[#78716C] dark:text-[#A1A1AA] group-hover:text-[#F97316] dark:group-hover:text-[#FB923C]'
                              }`}
                            />
                            {isCollapsed && item.id === 'chat' && chatUnreadCount > 0 && (
                              <span
                                aria-label={`${chatUnreadCount} tin nhắn chưa đọc`}
                                className="absolute -top-1 -right-1.5 min-w-[14px] h-[14px] px-1 rounded-full bg-[#F97316] text-white text-[9px] font-mono font-bold flex items-center justify-center ring-2 ring-[#FFFDF9] dark:ring-[#18181B]"
                              >
                                {chatUnreadCount > 9 ? '9+' : chatUnreadCount}
                              </span>
                            )}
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
                    aria-label="Quản trị hệ thống"
                    title="Quản trị hệ thống"
                    className={`w-full flex items-center ${
                      isCollapsed ? 'justify-center px-2 py-2.5' : 'gap-2.5 px-3 py-2.5'
                    } rounded-xl text-[13px] font-bold transition-all cursor-pointer ${
                      route === 'admin'
                        ? 'bg-[#D97706] text-white shadow-sm'
                        : 'bg-[#FFFBEB] dark:bg-[#D97706]/15 text-[#B45309] dark:text-[#FBBF24] border border-[#FDE68A] dark:border-[#D97706]/35'
                    }`}
                  >
                    <Sparkles className="w-[18px] h-[18px] shrink-0" />
                    {!isCollapsed && <span>Quản trị hệ thống</span>}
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
                      className="w-8 h-8 rounded-lg bg-[#F97316] text-white flex items-center justify-center font-bold text-xs shrink-0"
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
                      <span className="text-[#C2410C] dark:text-[#FB923C] tabular-nums">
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
                  className="w-full py-2 px-3 rounded-xl bg-[#F97316] hover:bg-[#C2410C] text-white text-xs font-bold text-center transition-colors cursor-pointer"
                >
                  {isCollapsed ? 'ĐN' : 'Đăng Nhập Tài Khoản'}
                </button>
              )}
            </div>
          </aside>

          {/* Right Workspace Column: Slim Sticky Topbar HUD + Content */}
          <div className="flex-1 flex flex-col min-w-0">
            <header className="shell-header shell-workspace-header sticky top-0 z-30 h-[64px] border-b border-[#E6E0D4] dark:border-[#27272A] bg-[#FFFDF9]/90 dark:bg-[#18181B]/90 backdrop-blur-xl px-3 sm:px-5 flex items-center justify-between gap-2">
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
                  aria-expanded={mobileMenuOpen}
                  aria-controls="shell-mobile-navigation"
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
                      Deep<span className="text-[#F97316] dark:text-[#FB923C]">Learning</span>
                    </span>
                  )}
                  <img
                    src="/assets/aistudio/fpt-school_0b0beca2.png"
                    alt="Trường Phổ Thông FPT"
                    className="h-6 w-auto object-contain rounded-md px-1 bg-transparent dark:bg-[#F5F1E8]/95 dark:border dark:border-[#3F3F46] dark:px-1.5 shrink-0"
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
                <div className="hidden lg:flex items-center p-0.5 rounded-xl bg-[#F5F1E8] dark:bg-[#27272A] border border-[#E2DBD0] dark:border-[#3F3F46] text-[11px] font-mono font-bold">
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
                          ? 'bg-[#FFFDF9] dark:bg-[#18181B] text-[#C2410C] dark:text-[#FB923C] shadow-xs font-extrabold'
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
                  className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#FFF7ED] dark:bg-[#F97316]/15 border border-[#FED7AA] dark:border-[#F97316]/40 text-xs text-[#C2410C] dark:text-[#FB923C] hover:border-[#F97316] font-bold transition-all cursor-pointer"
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
                  className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#F5F1E8] dark:bg-[#27272A] border border-[#DFD7C8] dark:border-[#3F3F46] text-xs text-[#57534E] dark:text-[#D4D4D8] hover:text-[#1C1917] dark:hover:text-[#F4F4F5] hover:border-[#F97316] transition-all cursor-pointer"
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
                    className="shell-xp-trigger topbar-xp-trigger cursor-pointer"
                  >
                    <span className="w-5 h-5 rounded-[7px] bg-[#FFFFFF] dark:bg-[#18181B] border border-[#FED7AA] dark:border-[#FB923C]/50 text-[#F97316] dark:text-[#FB923C] flex items-center justify-center shrink-0">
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

            <main className="flex-1 min-w-0 max-w-full overflow-x-hidden">
              {systemSettings.maintenanceMode && (
                <div className="mx-4 sm:mx-6 mt-4 p-3.5 rounded-2xl bg-[#FFF1F2] dark:bg-rose-950/60 border border-[#FECDD3] dark:border-rose-800 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 font-semibold text-[#BE123C] dark:text-[#FDA4AF]">
                    <span>🛠️ CHẾ ĐỘ BẢO TRÌ HỆ THỐNG:</span>
                    <span className="font-normal text-[#1C1917] dark:text-[#F4F4F5]">
                      {systemSettings.maintenanceMessage}
                    </span>
                  </div>
                  {currentUser?.role === 'SUPER_ADMIN' && (
                    <span className="px-2 py-0.5 rounded-md bg-[#1C1917] text-white font-mono text-[10px]">
                      Admin vẫn thao tác bình thường
                    </span>
                  )}
                </div>
              )}
              {children}
            </main>
          </div>
        </div>
      )}

      {/* ================================================================== */}
      {/* GLOBAL FOOTER (VISIBLE ACROSS ALL SCREENS EXCEPT FULL-HEIGHT CHAT) */}
      {/* ================================================================== */}
      {route !== 'chat' && (
      <footer className="border-t border-[#E6E0D4] dark:border-[#27272A] bg-[#FFFDF9] dark:bg-[#18181B] pt-8 pb-6 px-4 sm:px-6 text-[#57534E] dark:text-[#A1A1AA] transition-colors">
        <div className="max-w-[1440px] mx-auto space-y-6">
          {/* Top Architectural Row */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-6 border-b border-[#ECE6DA] dark:border-[#27272A]">
            {/* Brand Lockup (Single FPT Logo + Wordmark, Zero Duplicate Pill) */}
            <div className="md:col-span-5 space-y-2.5">
              <div className="flex items-center gap-3">
                <FptSchoolLogo className="h-7 w-auto shrink-0" />
                <span aria-hidden="true" className="w-px h-5 bg-[#DFD7C8] dark:bg-[#3F3F46] shrink-0" />
                <span className="font-display font-extrabold text-[15px] tracking-tight text-[#1C1917] dark:text-[#F4F4F5] whitespace-nowrap">
                  Deep<span className="text-[#F97316] dark:text-[#FB923C]">Learning</span>
                </span>
              </div>
              <p className="text-[13px] leading-relaxed text-[#57534E] dark:text-[#A1A1AA] max-w-md">
                Hệ sinh thái học tập, luyện đề đẳng cấu và thi đấu ELO chuẩn GDPT 2018 dành cho học sinh{' '}
                <span className="font-semibold text-[#1C1917] dark:text-[#E4E4E7]">
                  Trường Phổ Thông FPT (FPT Schools)
                </span>
                .
              </p>
            </div>

            {/* Clean Unboxed Navigation Links */}
            <div className="md:col-span-7 space-y-2.5">
              <div className="text-[11px] font-semibold tracking-wide text-[#78716C] dark:text-[#A1A1AA]">
                Hệ sinh thái
              </div>
              <div className="grid grid-cols-2 gap-x-6 gap-y-1 text-[13px]">
                <button
                  type="button"
                  onClick={() => handleNavClick('leaderboard')}
                  className="min-h-[40px] py-2 inline-flex items-center text-left font-medium text-[#44403C] dark:text-[#D4D4D8] hover:text-[#F97316] dark:hover:text-[#FB923C] hover:underline underline-offset-4 transition-colors cursor-pointer whitespace-nowrap w-fit"
                >
                  Bảng xếp hạng
                </button>
                <button
                  type="button"
                  onClick={() => handleNavClick('feedback')}
                  className="min-h-[40px] py-2 inline-flex items-center text-left font-medium text-[#44403C] dark:text-[#D4D4D8] hover:text-[#F97316] dark:hover:text-[#FB923C] hover:underline underline-offset-4 transition-colors cursor-pointer whitespace-nowrap w-fit"
                >
                  Góp ý &amp; hỗ trợ
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playMechanicalClick();
                    setPrivacyOpen(true);
                  }}
                  className="min-h-[40px] py-2 inline-flex items-center text-left font-medium text-[#44403C] dark:text-[#D4D4D8] hover:text-[#059669] dark:hover:text-[#34D399] hover:underline underline-offset-4 transition-colors cursor-pointer whitespace-nowrap w-fit"
                >
                  🛡️ Bảo mật dữ liệu (NĐ 13/2023)
                </button>
                <button
                  type="button"
                  onClick={() => handleNavClick('admin')}
                  hidden={currentUser?.role !== 'SUPER_ADMIN'}
                  className="min-h-[40px] py-2 inline-flex items-center text-left font-medium text-[#44403C] dark:text-[#D4D4D8] hover:text-[#B45309] dark:hover:text-[#FBBF24] hover:underline underline-offset-4 transition-colors cursor-pointer whitespace-nowrap w-fit"
                >
                  Quản trị hệ thống
                </button>
              </div>
            </div>
          </div>

          {/* Bottom Hairline Meta & Creator Attribution */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-[12px] text-[#78716C] dark:text-[#A1A1AA]">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="font-medium text-[#44403C] dark:text-[#D4D4D8]">
                Trường Phổ Thông FPT (FSchool)
              </span>
              <span aria-hidden="true">·</span>
              <span>Made by FPT Student</span>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
              <a
                href="https://kaii-dev.vercel.app/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-[#44403C] dark:text-[#E4E4E7] hover:text-[#F97316] dark:hover:text-[#FB923C] transition-colors whitespace-nowrap"
              >
                <span>Nhà phát triển web</span>
                <span aria-hidden="true" className="text-[11px] opacity-75">
                  ↗
                </span>
              </a>
              <span aria-hidden="true" className="w-px h-3.5 bg-[#DFD7C8] dark:bg-[#3F3F46]" />
              <a
                href="https://bebo-dev.vercel.app"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-[#44403C] dark:text-[#E4E4E7] hover:text-[#F97316] dark:hover:text-[#FB923C] transition-colors whitespace-nowrap"
              >
                <span>Đồng sáng lập</span>
                <span aria-hidden="true" className="text-[11px] opacity-75">
                  ↗
                </span>
              </a>
            </div>
          </div>
        </div>
      </footer>
      )}

      {/* ================================================================== */}
      {/* QUICK AUTH MODAL (IN-PLACE PRODUCTION LOGIN)                       */}
      {/* ================================================================== */}
      {quickAuthOpen && (
        <Suspense fallback={null}>
          <LazyQuickAuthModal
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
        </Suspense>
      )}

      {/* ================================================================== */}
      {/* MOBILE SLIDE-OVER DRAWER MENU (PHONE / TABLET < lg)                */}
      {/* ================================================================== */}
      {createPortal(<AnimatePresence onExitComplete={handleDrawerExitComplete}>
        {mobileMenuOpen && (
          <motion.div
            key="mobile-drawer-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: shouldReduceMotion ? 0 : 0.18 }}
            className={`shell-drawer-overlay fixed inset-0 z-50 ${isPublicLayout ? 'xl:hidden' : 'lg:hidden'}`}
          >
            <div
              onClick={() => setMobileMenuOpen(false)}
              className="absolute inset-0 bg-black/40 backdrop-blur-xs"
            />
            <motion.div
              ref={drawerRef}
              id="shell-mobile-navigation"
              tabIndex={-1}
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
              className="shell-drawer absolute left-0 top-0 bottom-0 w-80 max-w-[85vw] bg-[#FFFDF9]/95 dark:bg-[#18181B]/95 backdrop-blur-2xl border-r border-[#E6E0D4] dark:border-[#27272A] shadow-2xl p-5 flex flex-col justify-between overflow-y-auto"
            >
              <div className="space-y-5">
                <div className="flex items-center justify-between border-b border-[#E6E0D4] dark:border-[#27272A] pb-4 gap-2">
                  <div className="flex items-center gap-2 font-display text-base font-extrabold text-[#1C1917] dark:text-[#F4F4F5] min-w-0">
                    <KienMascot expression="wave" size={30} headOnly animate={false} />
                    <span className="whitespace-nowrap">
                      Deep<span className="text-[#F97316] dark:text-[#FB923C]">Learning</span>
                    </span>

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
                  className="w-full flex items-center gap-2 px-3 py-2.5 rounded-xl bg-[#F5F1E8] dark:bg-[#27272A] border border-[#DFD7C8] dark:border-[#3F3F46] text-xs font-semibold text-[#57534E] dark:text-[#D4D4D8] hover:border-[#F97316] cursor-pointer"
                >
                  <Search className="w-4 h-4 text-[#F97316] dark:text-[#FB923C]" />
                  <span>Tìm nhanh chuyên đề & công thức...</span>
                </button>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={openHandbookFromDrawer}
                    className="flex items-center justify-center gap-2 rounded-xl border border-[#DFD7C8] dark:border-[#3F3F46] px-2 text-xs font-semibold"
                  >
                    <BookMarked className="h-4 w-4" /> Sổ tay 1–12
                  </button>
                  <button
                    type="button"
                    onClick={toggleSoundMuted}
                    aria-pressed={!isSoundMuted}
                    className="flex items-center justify-center gap-2 rounded-xl border border-[#DFD7C8] dark:border-[#3F3F46] px-2 text-xs font-semibold"
                  >
                    {isSoundMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                    {isSoundMuted ? 'Bật âm thanh' : 'Tắt âm thanh'}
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
                            ? 'bg-[#F97316] text-white font-extrabold shadow-xs'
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
                  {visibleNavItems.map((item) => {
                    const isActive =
                      (item.activeRoutes ? item.activeRoutes.includes(route) : route === item.id) &&
                      (!item.teacherTab || teacherTab === item.teacherTab);
                    const IconComp = item.icon;
                    return (
                      <button
                        key={item.teacherTab ?? item.id}
                        type="button"
                        onClick={() => handleNavClick(item.id, item.teacherTab)}
                        aria-current={isActive ? 'page' : undefined}
                        className={`w-full flex items-center justify-between px-3.5 py-3 rounded-xl text-sm font-semibold transition-all cursor-pointer ${
                          isActive
                            ? 'bg-[#F97316] text-white shadow-sm font-bold'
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
                                : 'bg-[#FFEDD5] dark:bg-[#F97316]/20 text-[#C2410C] dark:text-[#FB923C]'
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
                        <span>Quản trị hệ thống</span>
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
                            ? 'bg-[#FFFDF9] dark:bg-[#18181B] text-[#C2410C] dark:text-[#FB923C] shadow-xs font-bold'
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
                        {cleanProdName(currentUser.fullName)}
                      </span>
                      <span className="font-mono text-[#C2410C] dark:text-[#FB923C] font-bold tabular-nums">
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
      </AnimatePresence>, document.body)}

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
                  setSelectedGrade(matchedFormulas[0].grade);
                  setActiveSubjectId(matchedFormulas[0].subjectId);
                  setSearchOpen(false);
                  handleNavClick('learn');
                } else if (filteredQuestions.length > 0) {
                  if (filteredQuestions[0].grade) setSelectedGrade(filteredQuestions[0].grade);
                  setActiveSubjectId(filteredQuestions[0].subjectId);
                  setSearchOpen(false);
                  handleNavClick('learn');
                } else if (paletteSubjects.length > 0) {
                  if (paletteSubjects[0].grade) setSelectedGrade(paletteSubjects[0].grade);
                  setActiveSubjectId(paletteSubjects[0].id);
                  setSearchOpen(false);
                  handleNavClick('learn');
                } else if (matchedK12Formulas.length > 0) {
                  setSearchOpen(false);
                  setFormulaHandbookOpen(true);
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
                      ? 'bg-[#FFFDF9] dark:bg-[#18181B] text-[#C2410C] dark:text-[#FB923C] border border-[#DFD7C8] dark:border-[#3F3F46] shadow-xs'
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
                    if (subj.grade) setSelectedGrade(subj.grade);
                    setActiveSubjectId(subj.id);
                    setSearchOpen(false);
                    handleNavClick('learn');
                  }}
                  className="px-3 py-1.5 rounded-lg bg-[#FAF7F2] dark:bg-[#27272A] border border-[#DFD7C8] dark:border-[#3F3F46] hover:border-[#F97316] hover:bg-[#FFF7ED] dark:hover:bg-[#F97316]/20 text-xs font-medium text-[#1C1917] dark:text-[#F4F4F5] transition-colors cursor-pointer"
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
                    setSelectedGrade(item.grade);
                    setActiveSubjectId(item.subjectId);
                    setSearchOpen(false);
                    handleNavClick('learn');
                  }}
                  className="w-full text-left p-2.5 rounded-xl bg-[#FAF7F2] dark:bg-[#27272A] border border-[#E6E0D4] dark:border-[#3F3F46] hover:border-[#F97316] transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#C2410C] dark:text-[#FB923C]">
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
                    if (q.grade) setSelectedGrade(q.grade);
                    setActiveSubjectId(q.subjectId);
                    setSearchOpen(false);
                    handleNavClick('learn');
                  }}
                  className="w-full text-left p-3 rounded-xl bg-[#FAF7F2] dark:bg-[#27272A] border border-[#E6E0D4] dark:border-[#3F3F46] hover:border-[#4F46E5] transition-colors cursor-pointer"
                >
                  <div className="text-xs font-semibold text-[#C2410C] dark:text-[#FB923C]">
                    {q.topicName}
                  </div>
                  <div className="text-xs text-[#3F3B36] dark:text-[#D4D4D8] truncate mt-0.5">
                    {q.contentTemplate}
                  </div>
                </button>
              ))}
            </div>
          )}

          {matchedK12Formulas.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-[#E6E0D4] dark:border-[#27272A]">
              <p className="text-xs text-[#57534E] dark:text-[#A1A1AA]">Sổ tay công thức Lớp 1–12:</p>
              {matchedK12Formulas.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => {
                    setSearchOpen(false);
                    setFormulaHandbookOpen(true);
                  }}
                  className="w-full text-left p-2.5 rounded-xl bg-[#FAF7F2] dark:bg-[#27272A] border border-[#E6E0D4] dark:border-[#3F3F46] hover:border-[#059669] transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#059669] dark:text-[#34D399]">
                      {f.title}
                    </span>
                    <span className="text-[10px] font-mono text-[#78716C] dark:text-[#A1A1AA]">
                      {f.gradeRange}
                    </span>
                  </div>
                  <div className="text-xs text-[#3F3B36] dark:text-[#D4D4D8] truncate mt-0.5">
                    {f.note}
                  </div>
                </button>
              ))}
            </div>
          )}

          {searchQuery.trim() &&
            paletteSubjects.length === 0 &&
            matchedFormulas.length === 0 &&
            filteredQuestions.length === 0 &&
            matchedK12Formulas.length === 0 && (
              <div className="p-4 rounded-xl bg-[#FAF7F2] dark:bg-[#27272A] border border-dashed border-[#DFD7C8] dark:border-[#3F3F46] text-center space-y-2">
                <p className="text-xs font-semibold text-[#57534E] dark:text-[#A1A1AA]">
                  Không tìm thấy kết quả khớp “{searchQuery.trim()}”.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchOpen(false);
                    setFormulaHandbookOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F97316] text-white text-xs font-bold cursor-pointer"
                >
                  Mở Sổ tay công thức 1–12
                </button>
              </div>
            )}
        </div>
      </UiverseGlassModal>

      {/* Global K-12 Comprehensive Formula & Constant Handbook Drawer */}
      {formulaHandbookOpen && (
        <Suspense fallback={null}>
          <LazyFormulaSheetDrawer
            isOpen={formulaHandbookOpen}
            onClose={() => setFormulaHandbookOpen(false)}
          />
        </Suspense>
      )}

      {/* Donate QR Modal */}
      {donateOpen && (
        <Suspense fallback={null}>
          <LazyDonateModal
            isOpen={donateOpen}
            onClose={() => setDonateOpen(false)}
          />
        </Suspense>
      )}

      {/* Decree 13/2023/NĐ-CP Student Data Privacy Policy Modal */}
      {privacyOpen && (
        <Suspense fallback={null}>
          <LazyPrivacyPolicyModal
            isOpen={privacyOpen}
            onClose={() => setPrivacyOpen(false)}
          />
        </Suspense>
      )}
    </div>
  );
};

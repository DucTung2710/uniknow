import type { UserRole } from '../types';

export interface KienRankTier {
  level: number;
  vi: string;
  en: string;
  cls: string;
  minXp: number;
}

export const ANT_RANKS: readonly KienRankTier[] = [
  { level: 1, vi: 'Bậc Năng lực Khởi đầu (Cấp 1)', en: 'Foundational Level 1', cls: 'level_1', minXp: 0 },
  { level: 2, vi: 'Bậc Năng lực Khởi đầu (Cấp 2)', en: 'Foundational Level 2', cls: 'level_2', minXp: 50 },
  { level: 3, vi: 'Bậc Năng lực Khởi đầu (Cấp 3)', en: 'Foundational Level 3', cls: 'level_3', minXp: 200 },
  { level: 4, vi: 'Bậc Năng lực Vững vàng (Cấp 4)', en: 'Proficient Level 4', cls: 'level_4', minXp: 450 },
  { level: 5, vi: 'Bậc Năng lực Vững vàng (Cấp 5)', en: 'Proficient Level 5', cls: 'level_5', minXp: 800 },
  { level: 6, vi: 'Bậc Năng lực Vững vàng (Cấp 6)', en: 'Proficient Level 6', cls: 'level_6', minXp: 1250 },
  { level: 7, vi: 'Bậc Năng lực Chuyên sâu (Cấp 7)', en: 'Advanced Level 7', cls: 'level_7', minXp: 1800 },
  { level: 8, vi: 'Bậc Năng lực Chuyên sâu (Cấp 8)', en: 'Advanced Level 8', cls: 'level_8', minXp: 2450 },
  { level: 9, vi: 'Bậc Năng lực Xuất sắc (Cấp 9)', en: 'Distinguished Level 9', cls: 'level_9', minXp: 3200 },
  { level: 10, vi: 'Bậc Năng lực Xuất sắc (Cấp 10)', en: 'Distinguished Level 10', cls: 'level_10', minXp: 4050 },
];

export interface KienRankProgress {
  level: number;
  title: string;
  cls: string;
  xp: number;
  minXp: number;
  nextXp: number | null;
  progressPercent: number;
  xpRemaining: number;
}

/**
 * Computes the student's 10-tier Kiến rank and XP progress bar from XP points
 * using DeepTrack's quadratic progression formula: floor(sqrt(xp / 50)) + 1.
 */
export function getKienRankInfo(
  xpPoints: number = 0,
  role: UserRole = 'STUDENT'
): KienRankProgress {
  const safeXp = Math.max(0, Math.round(Number(xpPoints) || 0));

  if (role === 'TEACHER') {
    return {
      level: 10,
      title: 'Giáo Viên Xác Thực',
      cls: 'level_teacher',
      xp: safeXp,
      minXp: 0,
      nextXp: null,
      progressPercent: 100,
      xpRemaining: 0,
    };
  }

  if (role === 'SUPER_ADMIN') {
    return {
      level: 10,
      title: 'Quản Trị Hệ Thống',
      cls: 'level_admin',
      xp: safeXp,
      minXp: 0,
      nextXp: null,
      progressPercent: 100,
      xpRemaining: 0,
    };
  }

  const rawLv = Math.floor(Math.sqrt(safeXp / 50)) + 1;
  const idx = Math.min(ANT_RANKS.length - 1, Math.max(0, rawLv - 1));
  const tier = ANT_RANKS[idx];
  const nextTier = idx < ANT_RANKS.length - 1 ? ANT_RANKS[idx + 1] : null;

  if (!nextTier) {
    return {
      level: tier.level,
      title: tier.vi,
      cls: tier.cls,
      xp: safeXp,
      minXp: tier.minXp,
      nextXp: null,
      progressPercent: 100,
      xpRemaining: 0,
    };
  }

  const span = Math.max(1, nextTier.minXp - tier.minXp);
  const progressPercent = Math.max(
    0,
    Math.min(100, Math.round(((safeXp - tier.minXp) / span) * 100))
  );

  return {
    level: tier.level,
    title: tier.vi,
    cls: tier.cls,
    xp: safeXp,
    minXp: tier.minXp,
    nextXp: nextTier.minXp,
    progressPercent,
    xpRemaining: Math.max(0, nextTier.minXp - safeXp),
  };
}

export type BadgeGroupType = 'learning' | 'practice' | 'consistency' | 'community';

export function mapHonorBadgeToDeepTrack(badgeId: string): {
  code: string;
  group: BadgeGroupType;
} {
  const lower = badgeId.toLowerCase();
  if (lower.includes('streak') || lower.includes('daily') || lower.includes('consistent')) {
    return { code: 'steady-four-weeks', group: 'consistency' };
  }
  if (lower.includes('clean') || lower.includes('fair') || lower.includes('shield') || lower.includes('trust')) {
    return { code: 'first-pass', group: 'practice' };
  }
  if (lower.includes('arena') || lower.includes('duel') || lower.includes('win')) {
    return { code: 'perfect-practice', group: 'practice' };
  }
  if (lower.includes('elo') || lower.includes('master') || lower.includes('rank')) {
    return { code: 'twentyfive-practices', group: 'learning' };
  }
  if (lower.includes('first') || lower.includes('flash') || lower.includes('study')) {
    return { code: 'first-checkin', group: 'learning' };
  }
  if (lower.includes('help') || lower.includes('feedback') || lower.includes('community')) {
    return { code: 'helpful-five', group: 'community' };
  }
  return { code: 'ten-practices', group: 'practice' };
}

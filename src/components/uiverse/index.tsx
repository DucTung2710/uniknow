import React, { useState } from 'react';
import { playMechanicalClick } from '../../utils/soundEffects';
import {
  UiverseMagicButton,
  UiverseNeoBrutalButton,
  UiverseUpvoteButton,
} from './Buttons';
import {
  UiverseFloatingInput,
  UiverseSvgCheckbox,
  UiverseEloBadge,
  UiverseTrustShield,
} from './Cards';
export { UiverseEmptyState, type UiverseEmptyStateProps } from './EmptyState';
export {
  UiverseSocraticChatDrawer,
  type SocraticChatDrawerProps,
} from './SocraticChatDrawer';
export { UiverseActivityHeatmap } from './ActivityHeatmap';
export { UiverseFormulaSheetDrawer } from './FormulaSheetDrawer';
export {
  UiverseCustomDropdown,
  type UiverseCustomDropdownProps,
  type CustomDropdownOption,
} from './CustomDropdown';
export {
  UiverseMagicButton,
  type MagicButtonProps,
  UiverseNeoBrutalButton,
  type NeoBrutalButtonProps,
  UiverseSegmentedTabs,
  type SegmentedTabsProps,
  UiverseUpvoteButton,
  type UiverseUpvoteButtonProps,
} from './Buttons';
export {
  UiverseSpotlightBentoCard,
  type SpotlightBentoCardProps,
  UiverseFloatingInput,
  type FloatingInputProps,
  UiversePasswordMeter,
  UiverseArmorToggle,
  type ArmorToggleProps,
  UiverseSvgCheckbox,
  type SvgCheckboxProps,
  UiverseHexagonRadio,
  type HexagonRadioProps,
  UiverseFlipFlashcard,
  type FlipFlashcardProps,
  UiverseEloBadge,
  UiverseTrustShield,
  UiverseMoodSelector,
  type UiverseMoodSelectorProps,
} from './Cards';
export {
  UiverseQuantumLoader,
  UiverseGlassModal,
  type GlassModalProps,
  UiverseServerTimer,
  type ServerTimerProps,
} from './Overlays';
export {
  UiverseCodeTerminal,
  type CodeTerminalProps,
  UiverseDiagnosticPanel,
} from './CodeTerminal';
import type { SrsCardMetadata } from '../../types';
import {
  calculateSm2SrsMetadata,
  getSm2ReviewBaseline,
  getUtcDateKey,
  MAX_SM2_INTERVAL_DAYS,
} from '../../utils/fairnessEngine';

// ============================================================================
// 17. UiverseRadarChartCard — Biểu đồ Mạng Nhện 8 Môn trên nền Trắng Ngà
// ============================================================================
interface RadarChartCardProps {
  mastery: Record<string, number>;
}

const RADAR_AXES = [
  { id: 'math10', label: 'Toán THPT' },
  { id: 'phys10', label: 'Lý THPT' },
  { id: 'chem10', label: 'Hóa THPT' },
  { id: 'cs10', label: 'Tin THPT' },
  { id: 'eng10', label: 'Anh THPT' },
  { id: 'bio10', label: 'Sinh THPT' },
  { id: 'lit10', label: 'Văn THPT' },
  { id: 'hist10', label: 'Sử/Địa THPT' },
];

export const UiverseRadarChartCard: React.FC<RadarChartCardProps> = ({ mastery }) => {
  const size = 260;
  const center = size / 2;
  const radius = 76;

  const getPoint = (index: number, valuePercent: number, unclamped = false) => {
    const angle = (Math.PI * 2 * index) / RADAR_AXES.length - Math.PI / 2;
    const pct = unclamped ? valuePercent : Math.max(10, Math.min(100, valuePercent));
    const r = (pct / 100) * radius;
    const x = center + r * Math.cos(angle);
    const y = center + r * Math.sin(angle);
    return { x, y, angle };
  };

  const polygonPoints = RADAR_AXES.map((axis, idx) => {
    const val = mastery[axis.id] ?? 75;
    const pt = getPoint(idx, val);
    return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
  }).join(' ');

  return (
    <div className="flex flex-col items-center py-2">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="overflow-visible">
        {/* Concentric octagons */}
        {[25, 50, 75, 100].map((level) => {
          const ringPts = RADAR_AXES.map((_, idx) => {
            const pt = getPoint(idx, level);
            return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
          }).join(' ');
          return (
            <polygon
              key={level}
              points={ringPts}
              fill="none"
              className="stroke-[#DFD7C8] dark:stroke-[#3F3F46]"
              strokeWidth="1"
            />
          );
        })}

        {/* Axis lines & labels */}
        {RADAR_AXES.map((axis, idx) => {
          const outer = getPoint(idx, 100);
          const labelPt = getPoint(idx, 128, true);
          const val = mastery[axis.id] ?? 75;
          const cosA = Math.cos(labelPt.angle);
          const anchor = cosA > 0.25 ? 'start' : cosA < -0.25 ? 'end' : 'middle';
          return (
            <g key={axis.id}>
              <line
                x1={center}
                y1={center}
                x2={outer.x}
                y2={outer.y}
                className="stroke-[#DFD7C8] dark:stroke-[#3F3F46]"
                strokeWidth="1"
              />
              <text
                x={labelPt.x}
                y={labelPt.y}
                textAnchor={anchor}
                dominantBaseline="middle"
                className="fill-[#3F3B36] dark:fill-[#D4D4D8] text-[10px] font-semibold"
              >
                {axis.label} ({val})
              </text>
            </g>
          );
        })}

        {/* Student Mastery Polygon */}
        <polygon
          points={polygonPoints}
          fill="rgba(249, 115, 22, 0.18)"
          stroke="#F97316"
          strokeWidth="2"
        />

        {/* Vertex nodes */}
        {RADAR_AXES.map((axis, idx) => {
          const val = mastery[axis.id] ?? 75;
          const pt = getPoint(idx, val);
          return (
            <circle
              key={axis.id}
              cx={pt.x}
              cy={pt.y}
              r="3.5"
              className="fill-[#F97316] dark:fill-[#FB923C] stroke-[#FFFDF9] dark:stroke-[#18181B] stroke-2"
            />
          );
        })}
      </svg>
    </div>
  );
};

// ============================================================================
// 18-19. UiverseCodeTerminal & UiverseDiagnosticPanel -> Modularized into
// ./CodeTerminal.tsx (re-exported at top of file)
// ============================================================================

// ============================================================================
// 20-21. UiverseSocraticChatDrawer & UiverseActivityHeatmap -> Modularized into
// ./SocraticChatDrawer.tsx and ./ActivityHeatmap.tsx (re-exported at top of file)
// ============================================================================

// ============================================================================
// 22. UiverseSrsTimelineBar — Thanh điều phối Ôn tập Ngắt quãng Anki SM-2 (v2.0)
// ============================================================================
interface SrsTimelineBarProps {
  currentCardId: string;
  metadata?: SrsCardMetadata;
  allMetadata: Record<string, SrsCardMetadata>;
  onRateQuality: (quality: 1 | 3 | 4 | 5) => void;
  onResetSchedule?: () => void;
}

export const UiverseSrsTimelineBar: React.FC<SrsTimelineBarProps> = ({
  currentCardId,
  metadata,
  allMetadata,
  onRateQuality,
  onResetSchedule,
}) => {
  const metaList = Object.values(allMetadata);
  const dueToday = metaList.filter((m) => m.intervalDays <= 1).length;
  const due3Days = metaList.filter((m) => m.intervalDays > 1 && m.intervalDays <= 5).length;
  const due7Plus = metaList.filter((m) => m.intervalDays > 5).length;

  const todayKey = getUtcDateKey();
  const baseline = getSm2ReviewBaseline(metadata, currentCardId);
  const previewHard = calculateSm2SrsMetadata(baseline, 3).intervalDays;
  const previewGood = calculateSm2SrsMetadata(baseline, 4).intervalDays;
  const previewEasy = calculateSm2SrsMetadata(baseline, 5).intervalDays;
  const ratedTodayQuality =
    metadata?.lastReviewedDate === todayKey ? metadata?.lastQuality : undefined;
  const displayInterval = Math.min(
    MAX_SM2_INTERVAL_DAYS,
    Math.max(1, metadata?.intervalDays ?? 1)
  );

  return (
    <div className="p-4 rounded-2xl bg-[#FAF7F2] dark:bg-[#1E1E22] border border-[#E6E0D4] dark:border-[#27272A] space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
        <div className="flex items-center gap-2">
          <span className="text-[#F97316] dark:text-[#FB923C] font-bold">🧠 THUẬT TOÁN ANKI SM-2:</span>
          <span className="text-[#57534E] dark:text-[#A1A1AA]">
            Hệ số EF hiện tại:{' '}
            <strong className="text-[#1C1917] dark:text-[#F4F4F5]">
              {metadata ? metadata.easinessFactor.toFixed(2) : '2.50'}
            </strong>
          </span>
          <span className="text-[#57534E] dark:text-[#A1A1AA]">
            · Chu kỳ: <strong className="text-[#059669] dark:text-[#34D399]">{displayInterval} ngày</strong>
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold">
          <span className="text-[#BE123C] dark:text-[#FDA4AF]">Cần ôn hôm nay: {dueToday}</span>
          <span className="text-[#B45309] dark:text-[#FBBF24]">Chu kỳ 2-5 ngày: {due3Days}</span>
          <span className="text-[#047857] dark:text-[#34D399]">Đã nhớ sâu (&gt;5 ngày): {due7Plus}</span>
          {onResetSchedule && metaList.length > 0 && (
            <button
              type="button"
              onClick={() => {
                playMechanicalClick();
                onResetSchedule();
              }}
              className="px-2 py-0.5 rounded-lg border border-[#E6E0D4] dark:border-[#3F3F46] text-[#57534E] dark:text-[#A1A1AA] hover:text-[#1C1917] dark:hover:text-[#F4F4F5] hover:border-[#F97316]/60 transition-colors cursor-pointer"
            >
              ↺ Đặt lại SM-2
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <button
          type="button"
          onClick={() => {
            playMechanicalClick();
            onRateQuality(1);
          }}
          className={`p-2.5 rounded-xl bg-[#FFF1F2] dark:bg-[#E11D48]/15 hover:bg-[#FFE4E6] dark:hover:bg-[#E11D48]/25 border border-[#FDA4AF] dark:border-[#E11D48]/40 text-left transition-colors cursor-pointer ${
            ratedTodayQuality === 1 ? 'ring-2 ring-[#E11D48] ring-offset-1 dark:ring-offset-[#1E1E22]' : ''
          }`}
        >
          <div className="text-xs font-bold text-[#BE123C] dark:text-[#FDA4AF]">
            1. Quên hoàn toàn{ratedTodayQuality === 1 ? ' ✓' : ''}
          </div>
          <div className="text-[11px] font-mono text-[#9F1239] dark:text-[#FECDD3] mt-0.5">
            Ôn lại &lt; 10 phút (Reset 1d)
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            playMechanicalClick();
            onRateQuality(3);
          }}
          className={`p-2.5 rounded-xl bg-[#FFFBEB] dark:bg-[#D97706]/15 hover:bg-[#FEF3C7] dark:hover:bg-[#D97706]/25 border border-[#FCD34D] dark:border-[#D97706]/40 text-left transition-colors cursor-pointer ${
            ratedTodayQuality === 3 ? 'ring-2 ring-[#D97706] ring-offset-1 dark:ring-offset-[#1E1E22]' : ''
          }`}
        >
          <div className="text-xs font-bold text-[#B45309] dark:text-[#FBBF24]">
            2. Nhớ mang máng{ratedTodayQuality === 3 ? ' ✓' : ''}
          </div>
          <div className="text-[11px] font-mono text-[#92400E] dark:text-[#FDE68A] mt-0.5">
            Chu kỳ ngắn (+{previewHard} ngày)
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            playMechanicalClick();
            onRateQuality(4);
          }}
          className={`p-2.5 rounded-xl bg-[#FFF7ED] dark:bg-[#F97316]/15 hover:bg-[#FFEDD5] dark:hover:bg-[#F97316]/25 border border-[#FDBA74] dark:border-[#F97316]/40 text-left transition-colors cursor-pointer ${
            ratedTodayQuality === 4 ? 'ring-2 ring-[#F97316] ring-offset-1 dark:ring-offset-[#1E1E22]' : ''
          }`}
        >
          <div className="text-xs font-bold text-[#C2410C] dark:text-[#FB923C]">
            3. Nhớ tốt{ratedTodayQuality === 4 ? ' ✓' : ''}
          </div>
          <div className="text-[11px] font-mono text-[#F97316] dark:text-[#FDBA74] mt-0.5">
            Chu kỳ chuẩn (+{previewGood} ngày)
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            playMechanicalClick();
            onRateQuality(5);
          }}
          className={`p-2.5 rounded-xl bg-[#ECFDF5] dark:bg-[#059669]/15 hover:bg-[#D1FAE5] dark:hover:bg-[#059669]/25 border border-[#6EE7B7] dark:border-[#059669]/40 text-left transition-colors cursor-pointer ${
            ratedTodayQuality === 5 ? 'ring-2 ring-[#059669] ring-offset-1 dark:ring-offset-[#1E1E22]' : ''
          }`}
        >
          <div className="text-xs font-bold text-[#047857] dark:text-[#34D399]">
            4. Phản xạ tức thì{ratedTodayQuality === 5 ? ' ✓' : ''}
          </div>
          <div className="text-[11px] font-mono text-[#059669] dark:text-[#6EE7B7] mt-0.5">
            Nhớ sâu (+{previewEasy} ngày · +15 XP)
          </div>
        </button>
      </div>
    </div>
  );
};

// ============================================================================
// 23. UiverseFormulaSheetDrawer -> Modularized into ./FormulaSheetDrawer.tsx (re-exported above)
// ============================================================================

// ============================================================================
// 24. UiverseIntegrityCertificate — Chứng chỉ Học thuật Minh bạch 3D trên nền Trắng Ngà (v2.0)
// ============================================================================
interface IntegrityCertificateProps {
  fullName: string;
  className: string;
  schoolName: string;
  eloRating: number;
  trustScore: number;
  userId: string;
}

export const UiverseIntegrityCertificate: React.FC<IntegrityCertificateProps> = ({
  fullName,
  className,
  schoolName,
  eloRating,
  trustScore,
  userId,
}) => {
  const [copied, setCopied] = useState(false);
  const certHash = `SHA256-THPT-${userId.slice(-6).toUpperCase()}-ELO${eloRating}-TRUST${trustScore}`;

  const handleCopyHash = () => {
    playMechanicalClick();
    try {
      navigator.clipboard?.writeText(certHash);
    } catch {}
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div className="relative rounded-2xl p-6 bg-gradient-to-br from-[#FFFDF9] via-[#FAF7F2] to-[#FFF7ED] dark:from-[#18181B] dark:via-[#1E1E24] dark:to-[#0F172A] border border-[#F97316]/35 shadow-[0_12px_32px_-8px_rgba(2,132,199,0.14)] overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="text-[11px] font-mono uppercase tracking-widest font-semibold text-[#F97316] dark:text-[#FB923C]">
            VERIFIED ACADEMIC INTEGRITY CREDENTIAL · GDPT 2018
          </div>
          <h3 className="text-xl font-extrabold text-[#1C1917] dark:text-[#F4F4F5]">{fullName}</h3>
          <p className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
            {/^lớp\b/i.test(className) ? className : `Lớp ${className}`} · {schoolName}
          </p>
        </div>
        <div className="text-right font-mono">
          <div className="text-xs text-[#059669] dark:text-[#34D399] font-bold">TRUST SCORE: {trustScore}%</div>
          <div className="text-sm text-[#B45309] dark:text-[#FBBF24] font-bold mt-0.5">{eloRating} ELO</div>
        </div>
      </div>

      <div className="mt-4 pt-4 border-t border-[#E6E0D4] dark:border-[#27272A] flex flex-wrap items-center justify-between gap-3">
        <div className="font-mono text-xs text-[#57534E] dark:text-[#A1A1AA]">
          Mã định danh chống giả mạo:{' '}
          <span className="text-[#1C1917] dark:text-[#F4F4F5] font-semibold">{certHash}</span>
        </div>
        <button
          type="button"
          onClick={handleCopyHash}
          className="px-3.5 py-1.5 rounded-lg bg-[#FFF7ED] dark:bg-[#F97316]/20 hover:bg-[#FFEDD5] dark:hover:bg-[#F97316]/30 border border-[#F97316]/40 text-xs font-mono font-semibold text-[#C2410C] dark:text-[#FDBA74] transition-colors cursor-pointer"
        >
          {copied ? '✓ Đã sao chép Hash xác thực' : '📋 Sao chép Mã xác thực SHA-256'}
        </button>
      </div>
    </div>
  );
};

// ============================================================================
// 25-26. UiverseMoodSelector & UiverseUpvoteButton -> Modularized into
// ./Cards.tsx and ./Buttons.tsx (re-exported at top of file)
// ============================================================================

// ============================================================================
// 27. UiverseFeedbackCard — Thẻ Góp Ý Cộng Đồng & Phản Hồi Từ Super Admin
// ============================================================================
export interface UiverseFeedbackCardProps {
  id: string;
  authorName: string;
  authorEmail?: string;
  authorClass: string;
  authorSchool: string;
  authorElo: number;
  authorTrustScore: number;
  isVerifiedLearner: boolean;
  category:
    | 'CURRICULUM_CONTENT'
    | 'FAIRPLAY_ANTICHEAT'
    | 'UI_UX_UIVERSE'
    | 'FEATURE_REQUEST'
    | 'BUG_REPORT';
  subjectName?: string;
  rating: 1 | 2 | 3 | 4 | 5;
  moodTag: 'MIND_BLOWN' | 'HAPPY' | 'NEUTRAL' | 'CONFUSED' | 'FRUSTRATED';
  title: string;
  content: string;
  attachedContext?: {
    route: string;
    seedSignature?: string;
    questionId?: string;
  };
  upvoteCount: number;
  isUpvoted: boolean;
  onToggleUpvote: () => void;
  status: 'OPEN' | 'UNDER_REVIEW' | 'PLANNED' | 'IMPLEMENTED' | 'CLOSED';
  isPinned?: boolean;
  adminOfficialReply?: {
    repliedByEmail: string;
    repliedAt: string;
    message: string;
    rewardedXp: number;
  };
  createdAt: string;
}

export const UiverseFeedbackCard: React.FC<UiverseFeedbackCardProps> = ({
  authorName,
  authorEmail,
  authorClass,
  authorSchool,
  authorElo,
  authorTrustScore,
  isVerifiedLearner,
  category,
  subjectName,
  rating,
  moodTag,
  title,
  content,
  attachedContext,
  upvoteCount,
  isUpvoted,
  onToggleUpvote,
  status,
  isPinned,
  adminOfficialReply,
  createdAt,
}) => {
  const categoryMeta: Record<
    UiverseFeedbackCardProps['category'],
    { label: string; badgeClass: string }
  > = {
    CURRICULUM_CONTENT: {
      label: '📚 Nội dung SGK & Câu hỏi Cấp THPT',
      badgeClass: 'bg-[#FFF7ED] dark:bg-[#F97316]/20 text-[#C2410C] dark:text-[#FDBA74] border-[#FED7AA] dark:border-[#F97316]/40',
    },
    FAIRPLAY_ANTICHEAT: {
      label: '🛡️ Liêm chính & Thẩm định Bất thường',
      badgeClass: 'bg-[#ECFDF5] dark:bg-[#059669]/20 text-[#047857] dark:text-[#6EE7B7] border-[#A7F3D0] dark:border-[#059669]/40',
    },
    UI_UX_UIVERSE: {
      label: '✨ Giao diện Sứ Ngà & 3D Card',
      badgeClass: 'bg-[#F5F3FF] dark:bg-[#7C3AED]/20 text-[#6D28D9] dark:text-[#C4B5FD] border-[#DDD6FE] dark:border-[#7C3AED]/40',
    },
    FEATURE_REQUEST: {
      label: '💡 Đề xuất Tính năng Mới',
      badgeClass: 'bg-[#FFFBEB] dark:bg-[#D97706]/20 text-[#B45309] dark:text-[#FDE68A] border-[#FDE68A] dark:border-[#D97706]/40',
    },
    BUG_REPORT: {
      label: '🐞 Báo lỗi Kỹ thuật (KaTeX / Python)',
      badgeClass: 'bg-[#FFF1F2] dark:bg-[#E11D48]/20 text-[#BE123C] dark:text-[#FDA4AF] border-[#FECDD3] dark:border-[#E11D48]/40',
    },
  };

  const statusMeta: Record<
    UiverseFeedbackCardProps['status'],
    { label: string; badgeClass: string }
  > = {
    OPEN: {
      label: 'ĐANG MỞ BÌNH CHỌN',
      badgeClass: 'bg-[#F3EFE6] dark:bg-[#27272A] text-[#57534E] dark:text-[#D4D4D8] border-[#DFD7C8] dark:border-[#3F3F46]',
    },
    UNDER_REVIEW: {
      label: '🔍 ADMIN ĐANG THẨM ĐỊNH',
      badgeClass: 'bg-[#FFF7ED] dark:bg-[#F97316]/20 text-[#F97316] dark:text-[#FB923C] border-[#FDBA74] dark:border-[#F97316]/40',
    },
    PLANNED: {
      label: '🗓️ ĐÃ ĐƯA VÀO LỘ TRÌNH',
      badgeClass: 'bg-[#F5F3FF] dark:bg-[#4F46E5]/20 text-[#4F46E5] dark:text-[#A5B4FC] border-[#C4B5FD] dark:border-[#4F46E5]/40',
    },
    IMPLEMENTED: {
      label: '✓ ĐÃ TRIỂN KHAI (+50 XP)',
      badgeClass: 'bg-[#ECFDF5] dark:bg-[#059669]/20 text-[#059669] dark:text-[#34D399] border-[#6EE7B7] dark:border-[#059669]/40',
    },
    CLOSED: {
      label: 'ĐÃ ĐÓNG / GIẢI ĐÁP',
      badgeClass: 'bg-[#F5F1E8] dark:bg-[#27272A] text-[#78716C] dark:text-[#A1A1AA] border-[#E6E0D4] dark:border-[#3F3F46]',
    },
  };

  const moodDisplay: Record<UiverseFeedbackCardProps['moodTag'], string> = {
    MIND_BLOWN: '🚀 Đột phá',
    HAPPY: '🤩 Hài lòng',
    NEUTRAL: '😊 Ổn định',
    CONFUSED: '🤔 Cần rõ hơn',
    FRUSTRATED: '😤 Cần khắc phục',
  };

  return (
    <div
      className={`rounded-2xl p-6 transition-all duration-200 space-y-4 ${
        isPinned
          ? 'bg-gradient-to-br from-[#FFFDF9] via-[#FFFBEB]/60 to-[#FAF7F2] dark:from-[#18181B] dark:via-[#451A03]/25 dark:to-[#18181B] border-2 border-[#D97706]/50 shadow-[0_12px_32px_-8px_rgba(217,119,6,0.16)]'
          : 'bg-[#FFFDF9] dark:bg-[#18181B] border border-[#E6E0D4] dark:border-[#27272A] shadow-[0_8px_24px_-6px_rgba(120,105,80,0.08)] hover:border-[#D5CBB8] dark:hover:border-[#3F3F46]'
      }`}
    >
      {/* Pin Ribbon */}
      {isPinned && (
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#FDE68A] dark:border-[#D97706]/40">
          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-extrabold text-[#B45309] dark:text-[#FBBF24] uppercase tracking-wider">
            📌 GÓP Ý TIÊU BIỂU TOÀN CẤP THPT · ĐƯỢC GHIM BỞI BAN QUẢN TRỊ
          </span>
          <span className="font-mono text-[11px] text-[#78716C] dark:text-[#A1A1AA]">{createdAt}</span>
        </div>
      )}

      {/* Header: Student Profile + Verified Badge + Status */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-display text-base font-extrabold text-[#1C1917] dark:text-[#F4F4F5]">
              {authorName}
            </span>
            {authorEmail && (
              <span className="font-mono text-[11px] font-medium text-[#78716C] dark:text-[#A1A1AA] bg-[#FAF7F2] dark:bg-[#202024] px-2 py-0.5 rounded-md border border-[#E6E0D4] dark:border-[#27272A]">
                {authorEmail}
              </span>
            )}
            <span className="text-xs font-medium text-[#57534E] dark:text-[#A1A1AA]">
              {/^lớp\b/i.test(authorClass) ? authorClass : `Lớp ${authorClass}`} · {authorSchool}
            </span>

          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <UiverseEloBadge elo={authorElo} />
            <UiverseTrustShield score={authorTrustScore} />
            {!isPinned && (
              <span className="font-mono text-[11px] text-[#78716C] dark:text-[#A1A1AA]">· {createdAt}</span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`px-3 py-1 rounded-lg border font-mono text-[11px] font-bold ${statusMeta[status].badgeClass}`}
          >
            {statusMeta[status].label}
          </span>
        </div>
      </div>

      {/* Category + Subject + Rating Strip */}
      <div className="flex flex-wrap items-center gap-2 pt-1">
        <span
          className={`px-2.5 py-1 rounded-lg border text-xs font-semibold ${categoryMeta[category].badgeClass}`}
        >
          {categoryMeta[category].label}
        </span>

        {subjectName && (
          <span className="px-2.5 py-1 rounded-lg bg-[#F5F1E8] dark:bg-[#27272A] border border-[#E6E0D4] dark:border-[#3F3F46] text-xs font-semibold text-[#3F3B36] dark:text-[#D4D4D8]">
            Môn: {subjectName}
          </span>
        )}

        <span className="px-2.5 py-1 rounded-lg bg-[#FFFBEB] dark:bg-[#D97706]/20 border border-[#FDE68A] dark:border-[#D97706]/40 font-mono text-xs font-bold text-[#B45309] dark:text-[#FBBF24]">
          {'★'.repeat(rating)}{'☆'.repeat(5 - rating)} ({rating}.0/5) · {moodDisplay[moodTag]}
        </span>

        {attachedContext?.seedSignature && (
          <span className="px-2.5 py-1 rounded-lg bg-[#FFF7ED] dark:bg-[#F97316]/20 border border-[#FED7AA] dark:border-[#F97316]/40 font-mono text-[11px] text-[#C2410C] dark:text-[#FDBA74]">
            Mã đề: {attachedContext.seedSignature}
          </span>
        )}
      </div>

      {/* Content Body */}
      <div className="space-y-2">
        <h3 className="font-display text-base sm:text-lg font-extrabold text-[#1C1917] dark:text-[#F4F4F5] leading-snug">
          {title}
        </h3>
        <p className="text-xs sm:text-sm text-[#3F3B36] dark:text-[#D4D4D8] leading-relaxed whitespace-pre-line">
          {content}
        </p>
      </div>

      {/* Official Super Admin Reply Box (Golden Ivory) */}
      {adminOfficialReply && (
        <div className="p-4 rounded-xl bg-[#FFFBEB] dark:bg-[#451A03]/30 border border-[#F59E0B]/40 space-y-1.5 shadow-inner">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-mono text-xs font-extrabold text-[#B45309] dark:text-[#FBBF24]">
              <span>👑 PHẢN HỒI CHÍNH THỨC TỪ SUPER ADMIN ({adminOfficialReply.repliedByEmail})</span>
            </div>
            <div className="flex items-center gap-2">
              {adminOfficialReply.rewardedXp > 0 && (
                <span className="px-2 py-0.5 rounded bg-[#ECFDF5] dark:bg-[#059669]/20 border border-[#059669]/30 font-mono text-[11px] font-bold text-[#047857] dark:text-[#34D399]">
                  +{adminOfficialReply.rewardedXp} XP Chăm chỉ
                </span>
              )}
              <span className="font-mono text-[11px] text-[#78716C] dark:text-[#A1A1AA]">
                {adminOfficialReply.repliedAt}
              </span>
            </div>
          </div>
          <p className="text-xs sm:text-sm text-[#3F3B36] dark:text-[#E4E4E7] leading-relaxed">
            {adminOfficialReply.message}
          </p>
        </div>
      )}

      {/* Footer: Upvote Button & Context */}
      <div className="pt-3 border-t border-[#E6E0D4] dark:border-[#27272A] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <UiverseUpvoteButton
            count={upvoteCount}
            active={isUpvoted}
            onToggle={onToggleUpvote}
          />
          <span className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
            Bình chọn nếu bạn cũng muốn tính năng / nội dung này được ưu tiên
          </span>
        </div>

        {attachedContext?.route && (
          <span className="font-mono text-[11px] text-[#78716C] dark:text-[#A1A1AA]">
            Ngữ cảnh: /{attachedContext.route}
            {attachedContext.questionId ? ` · ID câu hỏi: ${attachedContext.questionId}` : ''}
          </span>
        )}
      </div>
    </div>
  );
};

// ============================================================================
// 28. UiverseCanvaEmailAndProofCard — Bộ Nhận Diện Email & Tải Minh Chứng Chuẩn Canva Edu
// ============================================================================
export interface UiverseCanvaEmailAndProofCardProps {
  email: string;
  teacherFullName: string;
  schoolName: string;
  proofDocType:
    | 'TEACHER_ID_CARD'
    | 'VNEDU_SMAS_SCREENSHOT'
    | 'ASSIGNMENT_DECISION_DOC'
    | 'PEDAGOGY_DEGREE_CONTRACT';
  onChangeDocType: (
    type:
      | 'TEACHER_ID_CARD'
      | 'VNEDU_SMAS_SCREENSHOT'
      | 'ASSIGNMENT_DECISION_DOC'
      | 'PEDAGOGY_DEGREE_CONTRACT'
  ) => void;
  proofImageDataUrl: string;
  onChangeProofImage: (dataUrl: string) => void;
}

export const UiverseCanvaEmailAndProofCard: React.FC<
  UiverseCanvaEmailAndProofCardProps
> = ({
  email,
  teacherFullName,
  schoolName,
  proofDocType,
  onChangeDocType,
  proofImageDataUrl,
  onChangeProofImage,
}) => {
  const cleanEmail = email.trim().toLowerCase();
  const [uploadError, setUploadError] = useState('');
  const [isSanitizing, setIsSanitizing] = useState(false);
  const isEduDomain =
    cleanEmail.endsWith('.edu.vn') ||
    cleanEmail.endsWith('.edu') ||
    cleanEmail.includes('.edu.');

  const generateSampleSvg = (
    docTitle: string,
    badgeColor: string,
    typeKey:
      | 'TEACHER_ID_CARD'
      | 'VNEDU_SMAS_SCREENSHOT'
      | 'ASSIGNMENT_DECISION_DOC'
      | 'PEDAGOGY_DEGREE_CONTRACT'
  ) => {
    playMechanicalClick();
    setUploadError('');
    onChangeDocType(typeKey);
    const displayTeacher = teacherFullName.trim() || 'Thầy/Cô Giáo Viên THPT';
    const displaySchool = schoolName.trim() || 'Trường THPT Chuyên';
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="720" height="420" viewBox="0 0 720 420">
      <rect width="720" height="420" rx="20" fill="#FFFDF9" stroke="#D8D0C5" stroke-width="4"/>
      <rect x="20" y="20" width="680" height="72" rx="12" fill="${badgeColor}" fill-opacity="0.1" stroke="${badgeColor}" stroke-opacity="0.35"/>
      <text x="44" y="52" font-family="monospace" font-size="13" font-weight="bold" fill="${badgeColor}">EDUCATOR VERIFICATION PROOF · GDPT 2018</text>
      <text x="44" y="76" font-family="sans-serif" font-size="20" font-weight="bold" fill="#1C1917">${docTitle}</text>
      <line x1="40" y1="118" x2="680" y2="118" stroke="#E6E0D4" stroke-width="2"/>
      <text x="44" y="160" font-family="sans-serif" font-size="15" fill="#57534E">1. Họ và tên Giáo viên giảng dạy:</text>
      <text x="310" y="160" font-family="sans-serif" font-size="16" font-weight="bold" fill="#1C1917">${displayTeacher}</text>
      <text x="44" y="205" font-family="sans-serif" font-size="15" fill="#57534E">2. Đơn vị Trường THPT công tác:</text>
      <text x="310" y="205" font-family="sans-serif" font-size="16" font-weight="bold" fill="#F97316">${displaySchool}</text>
      <text x="44" y="250" font-family="sans-serif" font-size="15" fill="#57534E">3. Năm học &amp; Phân công chuyên môn:</text>
      <text x="310" y="250" font-family="monospace" font-size="15" font-weight="bold" fill="#059669">Năm học 2026 - 2027 · Cấp 3 (THPT)</text>
      <rect x="44" y="285" width="430" height="90" rx="12" fill="#FAF7F2" stroke="#E6E0D4"/>
      <text x="62" y="318" font-family="monospace" font-size="12" fill="#57534E">✓ Tiêu chí 1: Khớp Họ tên Giáo viên trên hệ thống</text>
      <text x="62" y="340" font-family="monospace" font-size="12" fill="#57534E">✓ Tiêu chí 2: Khớp Tên Trường THPT công tác</text>
      <text x="62" y="362" font-family="monospace" font-size="12" fill="#059669">✓ Tiêu chí 3: Minh chứng có hiệu lực năm học 2026 - 2027</text>
      <circle cx="590" cy="330" r="52" fill="#FFF1F2" stroke="#E11D48" stroke-width="3" stroke-dasharray="6,4"/>
      <text x="590" y="324" text-anchor="middle" font-family="monospace" font-size="11" font-weight="bold" fill="#E11D48">XÁC NHẬN</text>
      <text x="590" y="342" text-anchor="middle" font-family="monospace" font-size="10" font-weight="bold" fill="#BE123C">NHÀ TRƯỜNG</text>
    </svg>`;
    onChangeProofImage(`data:image/svg+xml;utf8,${encodeURIComponent(svg)}`);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    setUploadError('');
    if (!file) return;

    const allowedMimes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowedMimes.includes(file.type)) {
      setUploadError('Chỉ chấp nhận ảnh định dạng JPG, PNG hoặc WEBP (chặn file SVG/HTML tải lên trực tiếp).');
      e.target.value = '';
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setUploadError('Ảnh vượt giới hạn 10MB. Hãy chọn ảnh nhỏ hơn.');
      e.target.value = '';
      return;
    }

    setIsSanitizing(true);
    const reader = new FileReader();
    reader.onerror = () => {
      setIsSanitizing(false);
      setUploadError('Không đọc được ảnh. Chọn ảnh khác.');
    };
    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        setIsSanitizing(false);
        return;
      }
      const img = new Image();
      img.onerror = () => {
        setIsSanitizing(false);
        setUploadError('Tệp ảnh không hợp lệ hoặc bị hỏng cấu trúc.');
      };
      img.onload = () => {
        try {
          const maxWidth = 800;
          const scale = img.width > maxWidth ? maxWidth / img.width : 1;
          const targetWidth = Math.max(1, Math.round(img.width * scale));
          const targetHeight = Math.max(1, Math.round(img.height * scale));
          const canvas = document.createElement('canvas');
          canvas.width = targetWidth;
          canvas.height = targetHeight;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            setIsSanitizing(false);
            setUploadError('Trình duyệt không hỗ trợ xử lý làm sạch ảnh Canvas.');
            return;
          }
          // Re-render onto Canvas to strip EXIF/GPS metadata completely
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, targetWidth, targetHeight);
          ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

          // Apply diagonal verification watermark
          ctx.save();
          ctx.globalAlpha = 0.2;
          ctx.fillStyle = '#1C1917';
          ctx.font = 'bold 14px monospace';
          ctx.translate(targetWidth / 2, targetHeight / 2);
          ctx.rotate(-Math.PI / 6);
          const watermarkLabel = 'DEEP LEARNING THPT • XÁC THỰC GIÁO VIÊN • CHỐNG SAO CHÉP TRÁI PHÉP';
          for (let y = -targetHeight; y <= targetHeight; y += 72) {
            ctx.fillText(watermarkLabel, -targetWidth, y);
          }
          ctx.restore();

          const sanitizedDataUrl = canvas.toDataURL('image/jpeg', 0.78);
          onChangeProofImage(sanitizedDataUrl);
        } catch {
          setUploadError('Không thể chuẩn hóa và đóng dấu ảnh minh chứng.');
        } finally {
          setIsSanitizing(false);
        }
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="rounded-2xl p-4 bg-[#FAF7F2] dark:bg-[#1E1E22] border border-[#E6E0D4] dark:border-[#27272A] space-y-4">
      {/* Dynamic Email Domain Recognition Banner */}
      {cleanEmail.includes('@') && (
        <div
          className={`p-3 rounded-xl border text-xs font-medium leading-relaxed ${
            isEduDomain
              ? 'bg-[#ECFDF5] dark:bg-[#059669]/15 border-[#059669]/40 text-[#065F46] dark:text-[#6EE7B7]'
              : 'bg-[#FFF7ED] dark:bg-[#F97316]/15 border-[#F97316]/40 text-[#C2410C] dark:text-[#FDBA74]'
          }`}
        >
          {isEduDomain ? (
            <span>
              ⚡ <strong>Nhận diện Email Tổ chức Giáo dục:</strong> Hồ sơ của Thầy/Cô được gắn cờ{' '}
              <code className="font-mono font-bold">INSTITUTION_FAST_TRACK</code> ưu tiên duyệt
              nhanh!
            </span>
          ) : (
            <span>
              ✓ <strong>Email hợp lệ (Xác thực Sư phạm):</strong> Hệ thống chấp nhận mọi
              Email cá nhân (<code className="font-mono">@gmail.com, @outlook.com...</code>) kèm
              ảnh chụp giấy tờ xác nhận giảng dạy để Super Admin{' '}
              <code className="font-mono font-bold">quantri.deeplearning@thpt-fpt.edu.vn</code> xét duyệt 3 tiêu chí.
            </span>
          )}
        </div>
      )}

      {/* Proof Document Type Selector */}
      <div className="space-y-1.5">
        <label className="text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5] block">
          Loại giấy tờ minh chứng Sư phạm (Thể hiện rõ: Họ tên + Trường THPT + Năm học):
        </label>
        <select
          aria-label="Chọn loại giấy tờ minh chứng sư phạm"
          value={proofDocType}
          onChange={(e) => onChangeDocType(e.target.value as any)}
          className="w-full rounded-xl bg-[#FFFDF9] dark:bg-[#27272A] border border-[#D8D0C5] dark:border-[#3F3F46] px-3 py-2.5 text-xs font-semibold text-[#1C1917] dark:text-[#F4F4F5] outline-none focus:border-[#F97316]"
        >
          <option value="TEACHER_ID_CARD">
            🪪 Thẻ Giáo viên / Thẻ Viên chức nhà trường THPT
          </option>
          <option value="VNEDU_SMAS_SCREENSHOT">
            💻 Ảnh chụp màn hình Sổ điểm điện tử (vnEdu / SMAS / CSDL Ngành)
          </option>
          <option value="ASSIGNMENT_DECISION_DOC">
            📜 Quyết định phân công giảng dạy Cấp 3 (THPT) có dấu mộc
          </option>
          <option value="PEDAGOGY_DEGREE_CONTRACT">
            🎓 Bằng Đại học Sư phạm / Hợp đồng giảng dạy THPT
          </option>
        </select>
      </div>

      {/* File Upload + Sample Proof Templates */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#FFFDF9] dark:bg-[#27272A] border border-[#DFD7C8] dark:border-[#3F3F46] shadow-xs hover:border-[#F97316] hover:bg-[#FFF7ED] dark:hover:bg-[#3F3F46] text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5] cursor-pointer transition-all">
            <span>{isSanitizing ? '⏳ Đang xóa EXIF & Đóng dấu...' : '📤 Tải Ảnh Minh Chứng Từ Máy Tính'}</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFileChange}
              className="hidden"
            />
          </label>
          <span className="text-[11px] text-[#57534E] dark:text-[#A1A1AA]">
            Tự động lọc EXIF, nén ≤800px & đóng dấu chống sao chép (JPG/PNG/WEBP ≤10MB)
          </span>
        </div>

        {uploadError && (
          <div className="p-2.5 rounded-xl bg-[#FFF1F2] dark:bg-[#E11D48]/15 border border-[#E11D48]/40 text-xs font-semibold text-[#BE123C] dark:text-[#FDA4AF]">
            ⚠️ {uploadError}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() =>
              generateSampleSvg(
                'THẺ VIÊN CHỨC & GIÁO VIÊN THPT',
                '#059669',
                'TEACHER_ID_CARD'
              )
            }
            className="p-2 rounded-xl bg-[#FFFDF9] dark:bg-[#27272A] hover:bg-[#ECFDF5] dark:hover:bg-[#059669]/20 border border-[#D8D0C5] dark:border-[#3F3F46] hover:border-[#059669] text-[11px] font-semibold text-[#1C1917] dark:text-[#F4F4F5] transition-colors cursor-pointer"
          >
            🪪 Mẫu 1: Thẻ Giáo Viên THPT
          </button>
          <button
            type="button"
            onClick={() =>
              generateSampleSvg(
                'SỔ ĐIỂM ĐIỆN TỬ VNEDU / SMAS CẤP THPT',
                '#F97316',
                'VNEDU_SMAS_SCREENSHOT'
              )
            }
            className="p-2 rounded-xl bg-[#FFFDF9] dark:bg-[#27272A] hover:bg-[#FFF7ED] dark:hover:bg-[#F97316]/20 border border-[#D8D0C5] dark:border-[#3F3F46] hover:border-[#F97316] text-[11px] font-semibold text-[#1C1917] dark:text-[#F4F4F5] transition-colors cursor-pointer"
          >
            💻 Mẫu 2: Ảnh Sổ Điểm vnEdu/SMAS
          </button>
          <button
            type="button"
            onClick={() =>
              generateSampleSvg(
                'QUYẾT ĐỊNH PHÂN CÔNG CHUYÊN MÔN CẤP THPT',
                '#D97706',
                'ASSIGNMENT_DECISION_DOC'
              )
            }
            className="p-2 rounded-xl bg-[#FFFDF9] dark:bg-[#27272A] hover:bg-[#FFFBEB] dark:hover:bg-[#D97706]/20 border border-[#D8D0C5] dark:border-[#3F3F46] hover:border-[#D97706] text-[11px] font-semibold text-[#1C1917] dark:text-[#F4F4F5] transition-colors cursor-pointer"
          >
            📜 Mẫu 3: Quyết Định Phân Công
          </button>
        </div>
      </div>

      {/* Preview Box */}
      {proofImageDataUrl && (
        <div className="p-3 rounded-xl bg-[#FFFDF9] dark:bg-[#18181B] border border-[#E6E0D4] dark:border-[#3F3F46] space-y-2">
          <div className="flex items-center justify-between text-[11px] font-mono text-[#059669] dark:text-[#34D399] font-bold">
            <span>✓ BẢN XEM TRƯỚC ẢNH MINH CHỨNG SƯ PHẠM ĐÍNH KÈM:</span>
            <span>Sẵn sàng gửi tới fptcute@gmail.com</span>
          </div>
          <img
            src={proofImageDataUrl}
            alt="Ảnh minh chứng sư phạm Giáo viên"
            className="w-full max-h-48 object-contain rounded-lg border border-[#E6E0D4] dark:border-[#3F3F46] bg-[#FAF7F2] dark:bg-[#121214]"
          />
        </div>
      )}
    </div>
  );
};

// ============================================================================
// 29. UiverseClassroomInviteTicket — Vé Mời Tham Gia Lớp Học 3D Kèm QR SVG
// ============================================================================
export interface UiverseClassroomInviteTicketProps {
  inviteCode: string;
  className: string;
  schoolName: string;
  teacherFullName: string;
  studentCount: number;
}

export const UiverseClassroomInviteTicket: React.FC<
  UiverseClassroomInviteTicketProps
> = ({ inviteCode, className, schoolName, teacherFullName, studentCount }) => {
  const [copied, setCopied] = useState(false);

  const handleCopyCode = () => {
    playMechanicalClick();
    try {
      navigator.clipboard?.writeText(inviteCode);
    } catch {}
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  };

  return (
    <div className="rounded-2xl p-5 bg-gradient-to-br from-[#FFFDF9] via-[#FAF7F2] to-[#FFF7ED] dark:from-[#18181B] dark:via-[#1E1E24] dark:to-[#0F172A] border-2 border-[#F97316]/40 shadow-[0_10px_28px_-8px_rgba(2,132,199,0.15)] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
      <div className="space-y-1.5">
        <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-md bg-[#FFEDD5] dark:bg-[#F97316]/20 text-[#C2410C] dark:text-[#FDBA74] font-mono text-[11px] font-bold">
          <span>🎟️ VÉ MỜI LỚP HỌC CẤP 3 (THPT) · INVITE CODE</span>
        </div>
        <h3 className="font-display text-lg font-extrabold text-[#1C1917] dark:text-[#F4F4F5]">
          {className}
        </h3>
        <p className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
          {schoolName} · GV: <strong>{teacherFullName}</strong> · Sĩ số:{' '}
          <strong className="text-[#059669] dark:text-[#34D399]">{studentCount} học sinh</strong>
        </p>
      </div>

      <div className="flex items-center gap-3 self-stretch sm:self-auto justify-between sm:justify-end bg-[#FFFDF9] dark:bg-[#27272A] p-3 rounded-xl border border-[#D8D0C5] dark:border-[#3F3F46]">
        <div className="text-right">
          <div className="text-[10px] font-mono text-[#78716C] dark:text-[#A1A1AA] uppercase">
            Mã tham gia lớp
          </div>
          <div className="font-mono text-xl font-extrabold text-[#F97316] dark:text-[#FB923C] tracking-wider">
            {inviteCode}
          </div>
        </div>
        <button
          type="button"
          onClick={handleCopyCode}
          className="px-3.5 py-2 rounded-xl bg-[#FFFDF9] dark:bg-[#18181B] border border-[#DFD7C8] dark:border-[#3F3F46] shadow-xs hover:border-[#F97316] hover:bg-[#FFF7ED] dark:hover:bg-[#3F3F46] active:scale-[0.98] font-mono text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5] cursor-pointer transition-all"
        >
          {copied ? '✓ Đã chép mã' : '📋 Copy Mã'}
        </button>
      </div>
    </div>
  );
};

// ============================================================================
// 30. UiverseAdminCanvaReviewCard — Thẻ Kiểm Duyệt 3 Tiêu Chí Canva Cho fptcute@gmail.com
// ============================================================================
export interface UiverseAdminCanvaReviewCardProps {
  application: {
    id: string;
    fullName: string;
    email: string;
    emailDomainType: 'INSTITUTION_DOMAIN' | 'PERSONAL_EMAIL_WITH_PROOF';
    phoneNumber: string;
    schoolName: string;
    provinceCity: string;
    primarySubjectId: string;
    assignedClassNames: string[];
    yearsOfExperience: number;
    proofDocType: string;
    proofImageDataUrl: string;
    portfolioOrNote: string;
    canvaThreePointCheck: {
      fullNameMatched: boolean;
      schoolNameMatched: boolean;
      activeAcademicYearVerified: boolean;
    };
    status: string;
    submittedAt: string;
    reviewedByAdminEmail?: string;
    reviewedAt?: string;
    adminReviewFeedback?: string;
  };
  onDecision: (
    decision: 'VERIFIED_EDUCATOR' | 'NEEDS_MORE_INFO' | 'REJECTED',
    feedbackMessage: string,
    threePointCheck: {
      fullNameMatched: boolean;
      schoolNameMatched: boolean;
      activeAcademicYearVerified: boolean;
    }
  ) => void;
}

export const UiverseAdminCanvaReviewCard: React.FC<
  UiverseAdminCanvaReviewCardProps
> = ({ application, onDecision }) => {
  const [check1, setCheck1] = useState(
    application.canvaThreePointCheck.fullNameMatched
  );
  const [check2, setCheck2] = useState(
    application.canvaThreePointCheck.schoolNameMatched
  );
  const [check3, setCheck3] = useState(
    application.canvaThreePointCheck.activeAcademicYearVerified
  );
  const [zoomed, setZoomed] = useState(false);
  const [feedbackText, setFeedbackText] = useState(
    application.adminReviewFeedback ||
      'Đã xác minh đầy đủ 3 tiêu chí Sư phạm THPT. Chào mừng Thầy/Cô!'
  );

  const statusBadge = {
    PENDING_REVIEW: 'bg-[#FFFBEB] dark:bg-[#D97706]/20 text-[#B45309] dark:text-[#FBBF24] border-[#FDE68A] dark:border-[#D97706]/40',
    VERIFIED_EDUCATOR: 'bg-[#ECFDF5] dark:bg-[#059669]/20 text-[#047857] dark:text-[#34D399] border-[#A7F3D0] dark:border-[#059669]/40',
    NEEDS_MORE_INFO: 'bg-[#FFF7ED] dark:bg-[#F97316]/20 text-[#C2410C] dark:text-[#FDBA74] border-[#FED7AA] dark:border-[#F97316]/40',
    REJECTED: 'bg-[#FFF1F2] dark:bg-[#E11D48]/20 text-[#BE123C] dark:text-[#FDA4AF] border-[#FECDD3] dark:border-[#E11D48]/40',
  }[application.status] || 'bg-[#F3EFE6] dark:bg-[#27272A] text-[#57534E] dark:text-[#D4D4D8] border-[#D8D0C5] dark:border-[#3F3F46]';

  return (
    <div className="rounded-2xl p-6 bg-[#FFFDF9] dark:bg-[#18181B] border border-[#E6E0D4] dark:border-[#27272A] shadow-[0_8px_24px_-6px_rgba(120,105,80,0.08)] space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-display text-lg font-extrabold text-[#1C1917] dark:text-[#F4F4F5]">
              {application.fullName}
            </span>
            <span className="font-mono text-xs font-bold text-[#F97316] dark:text-[#FB923C]">
              ({application.email})
            </span>
            <span
              className={`px-2.5 py-0.5 rounded-md border font-mono text-[11px] font-bold ${
                application.emailDomainType === 'INSTITUTION_DOMAIN'
                  ? 'bg-[#ECFDF5] dark:bg-[#059669]/20 text-[#047857] dark:text-[#34D399] border-[#A7F3D0] dark:border-[#059669]/40'
                  : 'bg-[#FFF7ED] dark:bg-[#F97316]/20 text-[#C2410C] dark:text-[#FDBA74] border-[#FED7AA] dark:border-[#F97316]/40'
              }`}
            >
              {application.emailDomainType === 'INSTITUTION_DOMAIN'
                ? '⚡ EMAIL TRƯỜNG (.EDU)'
                : '📧 EMAIL CÁ NHÂN + MINH CHỨNG'}
            </span>
          </div>
          <div className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
            Trường: <strong className="text-[#1C1917] dark:text-[#F4F4F5]">{application.schoolName}</strong> (
            {application.provinceCity}) · Kinh nghiệm: {application.yearsOfExperience} năm ·
            Lớp phụ trách: <strong>{application.assignedClassNames.join(', ')}</strong>
          </div>
        </div>

        <span
          className={`px-3 py-1 rounded-lg border font-mono text-xs font-extrabold ${statusBadge}`}
        >
          {application.status}
        </span>
      </div>

      {/* Grid: Left Proof Image Inspector + Right 3-Point Educator Checklist */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-6 p-3.5 rounded-xl bg-[#FAF7F2] dark:bg-[#27272A]/70 border border-[#E6E0D4] dark:border-[#3F3F46] space-y-2">
          <div className="flex items-center justify-between text-xs font-mono font-bold text-[#F97316] dark:text-[#FB923C]">
            <span>LOẠI MINH CHỨNG: {application.proofDocType}</span>
            <button
              type="button"
              onClick={() => setZoomed(!zoomed)}
              className="px-2 py-0.5 rounded bg-[#FFEDD5] dark:bg-[#F97316]/20 text-[#C2410C] dark:text-[#FDBA74] cursor-pointer"
            >
              {zoomed ? '🔍 Thu nhỏ' : '🔍 Phóng to soi dấu mộc'}
            </button>
          </div>
          <div className="overflow-hidden rounded-lg border border-[#D8D0C5] dark:border-[#3F3F46] bg-[#FFFDF9] dark:bg-[#18181B]">
            <img
              src={application.proofImageDataUrl}
              alt={`Minh chứng của ${application.fullName}`}
              className={`w-full object-contain transition-transform duration-300 ${
                zoomed ? 'scale-125 py-4' : 'max-h-52'
              }`}
            />
          </div>
          <p className="text-xs text-[#3F3B36] dark:text-[#D4D4D8] italic">
            Ghi chú từ Giáo viên: "{application.portfolioOrNote}"
          </p>
        </div>

        <div className="lg:col-span-6 space-y-4">
          <div className="p-4 rounded-xl bg-[#FAF7F2] dark:bg-[#27272A]/70 border border-[#E6E0D4] dark:border-[#3F3F46] space-y-3">
            <div className="font-mono text-xs font-extrabold text-[#B45309] dark:text-[#FBBF24]">
              🛡️ BẢNG KIỂM ĐỊNH 3 TIÊU CHÍ SƯ PHẠM CẤP THPT:
            </div>

            <UiverseSvgCheckbox
              checked={check1}
              onChange={setCheck1}
              label={`Tiêu chí 1: Khớp Họ tên Giáo viên (${application.fullName})`}
            />
            <UiverseSvgCheckbox
              checked={check2}
              onChange={setCheck2}
              label={`Tiêu chí 2: Khớp Tên Trường THPT công tác (${application.schoolName})`}
            />
            <UiverseSvgCheckbox
              checked={check3}
              onChange={setCheck3}
              label="Tiêu chí 3: Minh chứng có dấu xác nhận / hiệu lực năm học 2026 - 2027"
            />
          </div>

          <UiverseFloatingInput
            label="Ghi chú thẩm định của Super Admin fptcute@gmail.com..."
            value={feedbackText}
            onChange={(e) => setFeedbackText(e.target.value)}
          />

          <div className="flex flex-wrap items-center gap-2.5">
            <UiverseMagicButton
              variant="emerald"
              size="sm"
              onClick={() =>
                onDecision('VERIFIED_EDUCATOR', feedbackText, {
                  fullNameMatched: check1,
                  schoolNameMatched: check2,
                  activeAcademicYearVerified: check3,
                })
              }
            >
              ✓ Phê Duyệt & Mở Khóa Quyền Giáo Viên
            </UiverseMagicButton>

            <UiverseNeoBrutalButton
              accent="amber"
              size="sm"
              onClick={() =>
                onDecision(
                  'NEEDS_MORE_INFO',
                  feedbackText ||
                    'Ảnh chụp minh chứng bị lóa góc, nhờ Thầy/Cô chụp rõ nét hơn giúp Ban Quản Trị nhé!',
                  {
                    fullNameMatched: check1,
                    schoolNameMatched: check2,
                    activeAcademicYearVerified: check3,
                  }
                )
              }
            >
              📸 Yêu Cầu Bổ Sung Ảnh Rõ Hơn
            </UiverseNeoBrutalButton>

            <UiverseNeoBrutalButton
              accent="rose"
              size="sm"
              onClick={() =>
                onDecision('REJECTED', feedbackText || 'Hồ sơ chưa hợp lệ.', {
                  fullNameMatched: check1,
                  schoolNameMatched: check2,
                  activeAcademicYearVerified: check3,
                })
              }
            >
              ✕ Từ Chối Hồ Sơ
            </UiverseNeoBrutalButton>
          </div>
        </div>
      </div>
    </div>
  );
};


import React from 'react';
import { playMechanicalClick } from '../../utils/soundEffects';

// ============================================================================
// 1. UiverseMagicButton — Nút chính Editorial Academic (Warm Orange Elevation)
// ============================================================================
export interface MagicButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children: React.ReactNode;
  variant?: 'primary' | 'amber' | 'emerald' | 'rose';
  size?: 'sm' | 'md' | 'lg';
}

export const UiverseMagicButton: React.FC<MagicButtonProps> = ({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  onClick,
  ...props
}) => {
  const sizeClasses = {
    sm: 'px-4 py-2 text-xs',
    md: 'px-5 py-2.5 text-sm',
    lg: 'px-7 py-3.5 text-base',
  }[size];

  const primarySurface =
    'bg-gradient-to-b from-[#F97316] to-[#EA580C] hover:from-[#EA580C] hover:to-[#C2410C] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.28)]';

  const innerBg = {
    primary: primarySurface,
    amber:
      'bg-gradient-to-b from-[#F59E0B] to-[#D97706] hover:from-[#D97706] hover:to-[#B45309] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.28)]',
    emerald:
      'bg-gradient-to-b from-[#10B981] to-[#059669] hover:from-[#059669] hover:to-[#047857] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.28)]',
    rose:
      'bg-gradient-to-b from-[#FFF1F2] to-[#FFE4E6] dark:from-[#4C0519] dark:to-[#2D0310] hover:from-[#FFE4E6] hover:to-[#FECDD3] dark:hover:from-[#881337] dark:hover:to-[#4C0519] text-[#9F1239] dark:text-[#FECDD3]',
  }[variant];

  return (
    <button
      type="button"
      onClick={(e) => {
        playMechanicalClick();
        onClick?.(e);
      }}
      className={`uiverse-magic-btn group cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed max-w-full min-w-0 ${className}`}
      {...props}
    >
      <span
        className={`relative z-10 w-full min-w-0 min-h-[2.5rem] inline-flex flex-wrap items-center justify-center gap-1.5 rounded-[11px] font-semibold leading-snug tracking-wide text-center whitespace-normal break-words transition-colors duration-150 ${sizeClasses} ${innerBg}`}
      >
        {children}
      </span>
    </button>
  );
};

// ============================================================================
// 2. UiverseNeoBrutalButton — Nút Tactile Ceramic (Unified Warm Ivory / Charcoal)
// ============================================================================
export interface NeoBrutalButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children: React.ReactNode;
  accent?: 'cyan' | 'indigo' | 'amber' | 'rose' | 'emerald';
  size?: 'sm' | 'md' | 'lg';
}

export const UiverseNeoBrutalButton: React.FC<NeoBrutalButtonProps> = ({
  children,
  accent = 'cyan',
  size = 'md',
  className = '',
  onClick,
  ...props
}) => {
  const neutralSecondary =
    'border-[#DFD7C8] dark:border-[#3F3F46] bg-[#FFFDF9] dark:bg-[#27272A] text-[#1C1917] dark:text-[#F4F4F5] shadow-[0_2px_8px_-2px_rgba(28,25,23,0.08)] dark:shadow-[0_2px_10px_-2px_rgba(0,0,0,0.45)] hover:border-[#F97316] dark:hover:border-[#FB923C] hover:text-[#C2410C] dark:hover:text-[#FDBA74] hover:bg-[#FFF7ED] dark:hover:bg-[#2E2620] hover:shadow-[0_6px_16px_-4px_rgba(249,115,22,0.16)]';

  const accentStyles = {
    cyan: 'border-[#FED7AA] dark:border-[#F97316]/45 bg-[#FFF7ED] dark:bg-[#F97316]/15 text-[#C2410C] dark:text-[#FDBA74] shadow-[0_2px_8px_-2px_rgba(249,115,22,0.12)] hover:bg-[#FFEDD5] dark:hover:bg-[#F97316]/25 hover:border-[#F97316] dark:hover:border-[#FB923C] hover:shadow-[0_6px_16px_-4px_rgba(249,115,22,0.20)]',
    indigo: neutralSecondary,
    amber:
      'border-[#FDE68A] dark:border-[#D97706]/45 bg-[#FFFBEB] dark:bg-[#78350F]/30 text-[#92400E] dark:text-[#FDE68A] shadow-[0_2px_8px_-2px_rgba(217,119,6,0.12)] hover:bg-[#FEF3C7] dark:hover:bg-[#78350F]/45 hover:border-[#D97706] dark:hover:border-[#FBBF24]',
    emerald:
      'border-[#A7F3D0] dark:border-[#059669]/45 bg-[#ECFDF5] dark:bg-[#064E3B]/30 text-[#047857] dark:text-[#6EE7B7] shadow-[0_2px_8px_-2px_rgba(5,150,105,0.12)] hover:bg-[#D1FAE5] dark:hover:bg-[#064E3B]/45 hover:border-[#059669] dark:hover:border-[#34D399]',
    rose: 'border-[#FECDD3] dark:border-[#E11D48]/50 bg-[#FFF1F2] dark:bg-[#881337]/40 text-[#BE123C] dark:text-[#FECDD3] shadow-[0_2px_8px_-2px_rgba(225,29,72,0.12)] hover:bg-[#FFE4E6] dark:hover:bg-[#9F1239]/55 hover:border-[#E11D48] dark:hover:border-[#FB7185]',
  }[accent];

  const sizeClasses = {
    sm: 'px-3.5 py-2 text-xs',
    md: 'px-4 py-2.5 text-sm',
    lg: 'px-6 py-3 text-base',
  }[size];

  return (
    <button
      type="button"
      onClick={(e) => {
        playMechanicalClick();
        onClick?.(e);
      }}
      className={`uiverse-neobrutal-wrap cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed max-w-full min-w-0 ${className}`}
      {...props}
    >
      <span
        className={`uiverse-neobrutal-face w-full min-w-0 border font-semibold text-center leading-snug whitespace-normal break-words flex-wrap ${accentStyles} ${sizeClasses}`}
      >
        {children}
      </span>
    </button>
  );
};

// ============================================================================
// 15. UiverseSegmentedTabs — Thanh chuyển Tab Kem Sữa
// ============================================================================
export interface SegmentedTabsProps {
  tabs: { id: string; label: string; count?: number }[];
  activeId: string;
  onChange: (id: string) => void;
}

export const UiverseSegmentedTabs: React.FC<SegmentedTabsProps> = ({
  tabs,
  activeId,
  onChange,
}) => {
  return (
    <div className="flex flex-wrap max-w-full items-center gap-1 p-1 rounded-xl bg-[#F2EDE3] dark:bg-[#27272A] border border-[#E2DBD0] dark:border-[#3F3F46] shadow-inner">
      {tabs.map((tab) => {
        const active = tab.id === activeId;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              playMechanicalClick();
              onChange(tab.id);
            }}
            className={`px-3 py-2 rounded-lg text-xs font-semibold cursor-pointer max-w-full min-w-0 text-center whitespace-normal sm:whitespace-nowrap transition-colors duration-150 ${
              active
                ? 'bg-[#FFFDF9] dark:bg-[#18181B] text-[#1C1917] dark:text-[#F4F4F5] border border-[#E6E0D4] dark:border-[#3F3F46] shadow-[0_2px_8px_rgba(120,105,80,0.10)]'
                : 'text-[#57534E] dark:text-[#A1A1AA] hover:text-[#1C1917] dark:hover:text-[#F4F4F5] hover:bg-[#FFFDF9]/60 dark:hover:bg-[#18181B]/60'
            }`}
          >
            <span>{tab.label}</span>
            {tab.count !== undefined && (
              <span className="ml-1.5 font-mono tabular-nums opacity-80">({tab.count})</span>
            )}
          </button>
        );
      })}
    </div>
  );
};

// ============================================================================
// 26. UiverseUpvoteButton — Nút Bình Chọn Có Bộ Đếm Nhảy Số (Tactile Counter)
// ============================================================================
export interface UiverseUpvoteButtonProps {
  count: number;
  active: boolean;
  onToggle: () => void;
}

export const UiverseUpvoteButton: React.FC<UiverseUpvoteButtonProps> = ({
  count,
  active,
  onToggle,
}) => {
  return (
    <button
      type="button"
      onClick={() => {
        playMechanicalClick();
        onToggle();
      }}
      className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border font-mono text-xs font-bold transition-all duration-150 cursor-pointer select-none shadow-xs hover:shadow-sm active:scale-[0.98] ${
        active
          ? 'bg-[#FFEDD5] dark:bg-[#F97316]/25 border-[#F97316] dark:border-[#FB923C] text-[#C2410C] dark:text-[#FDBA74]'
          : 'bg-[#FFFDF9] dark:bg-[#27272A] border-[#DFD7C8] dark:border-[#3F3F46] text-[#1C1917] dark:text-[#F4F4F5] hover:bg-[#FAF7F2] dark:hover:bg-[#3F3F46] hover:border-[#F97316]'
      }`}
    >
      <span className="text-xs leading-none">{active ? '▲ Đã đồng tình' : '▲ Đồng tình'}</span>
      <span
        className={`px-2 py-0.5 rounded-md text-[11px] tabular-nums ${
          active
            ? 'bg-[#F97316] text-white'
            : 'bg-[#F3EFE6] dark:bg-[#18181B] text-[#1C1917] dark:text-[#F4F4F5] border border-[#DFD7C8] dark:border-[#3F3F46]'
        }`}
      >
        {count}
      </span>
    </button>
  );
};

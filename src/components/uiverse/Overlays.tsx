import React, { useEffect } from 'react';

// ============================================================================
// 10. UiverseQuantumLoader — Hiệu ứng tải dữ liệu 3 vòng quỹ đạo 3D
// ============================================================================
export const UiverseQuantumLoader: React.FC<{ label?: string }> = ({
  label = 'Đang tạo đề thi...',
}) => {
  return (
    <div className="flex flex-col items-center justify-center gap-4 py-6">
      <div className="relative w-20 h-20 flex items-center justify-center">
        <div className="uiverse-orbit-ring-1 absolute inset-0 rounded-full border-2 border-[#F97316] opacity-85" />
        <div className="uiverse-orbit-ring-2 absolute inset-0 rounded-full border-2 border-[#EA580C] opacity-70" />
        <div className="uiverse-orbit-ring-3 absolute inset-0 rounded-full border-2 border-[#FB923C] opacity-60" />
        <div className="w-4 h-4 rounded-full bg-[#F97316] shadow-[0_0_12px_rgba(249,115,22,0.4)]" />
      </div>
      {label && <p className="text-xs font-mono text-[#57534E] dark:text-[#A1A1AA]">{label}</p>}
    </div>
  );
};

// ============================================================================
// 11. UiverseGlassModal — Hộp thoại Kính Sữa Ngọc Trai (Hỗ trợ Escape)
// ============================================================================
export interface GlassModalProps {
  isOpen: boolean;
  onClose?: () => void;
  title: string;
  children: React.ReactNode;
  tone?: 'default' | 'warning' | 'danger';
  maxWidthClass?: string;
}

export const UiverseGlassModal: React.FC<GlassModalProps> = ({
  isOpen,
  onClose,
  title,
  children,
  tone = 'default',
  maxWidthClass = 'max-w-lg',
}) => {
  useEffect(() => {
    if (!isOpen || !onClose) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const borderTone = {
    default: 'border-[#E6E0D4] dark:border-[#27272A] shadow-[0_25px_65px_rgba(60,50,35,0.22)] dark:shadow-[0_25px_65px_rgba(0,0,0,0.6)]',
    warning: 'border-[#D97706]/60 shadow-[0_20px_50px_rgba(217,119,6,0.18)]',
    danger: 'border-[#E11D48]/70 shadow-[0_20px_50px_rgba(225,29,72,0.22)]',
  }[tone];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#1C1917]/35 dark:bg-black/60 backdrop-blur-md"
    >
      <div
        className={`relative w-full ${maxWidthClass} max-h-[90vh] flex flex-col overflow-hidden rounded-2xl bg-[#FFFDF9]/95 dark:bg-[#18181B]/95 backdrop-blur-xl border p-5 sm:p-6 text-[#1C1917] dark:text-[#F4F4F5] ${borderTone}`}
      >
        <div className="absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-[#DFD7C8] dark:via-[#3F3F46] to-transparent" />
        <div className="shrink-0 flex items-start sm:items-center justify-between gap-3 pb-3.5 border-b border-[#E6E0D4] dark:border-[#27272A]">
          <h3 className="min-w-0 flex-1 text-base sm:text-lg font-bold leading-snug break-words text-[#1C1917] dark:text-[#F4F4F5]">
            {title}
          </h3>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="shrink-0 whitespace-nowrap inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[#57534E] dark:text-[#A1A1AA] hover:text-[#1C1917] dark:hover:text-[#F4F4F5] hover:bg-[#F3EFE6] dark:hover:bg-[#27272A] transition-colors cursor-pointer"
            >
              <span>Đóng</span>
              <span aria-hidden="true">✕</span>
            </button>
          )}
        </div>
        <div className="mt-4 overflow-y-auto flex-1 min-w-0 pr-0.5">{children}</div>
      </div>
    </div>
  );
};

// ============================================================================
// 16. UiverseServerTimer — Đồng hồ đếm ngược đồng bộ Server trên nền Trắng Ngà
// ============================================================================
export interface ServerTimerProps {
  remainingSeconds: number;
  totalSeconds: number;
}

export const UiverseServerTimer: React.FC<ServerTimerProps> = ({
  remainingSeconds,
  totalSeconds,
}) => {
  const safeSec = Math.max(0, remainingSeconds);
  const mins = Math.floor(safeSec / 60);
  const secs = safeSec % 60;
  const formatted = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

  const ratio = totalSeconds > 0 ? safeSec / totalSeconds : 1;
  let toneClass = 'bg-[#FFFDF9] dark:bg-[#18181B] border-[#DFD7C8] dark:border-[#3F3F46] text-[#C2410C] dark:text-[#FB923C] shadow-sm';
  if (safeSec <= 60) {
    toneClass = 'bg-[#FFF1F2] dark:bg-[#E11D48]/15 border-[#E11D48] text-[#BE123C] dark:text-[#FDA4AF]';
  } else if (ratio <= 0.2) {
    toneClass = 'bg-[#FFFBEB] dark:bg-[#D97706]/15 border-[#D97706] text-[#B45309] dark:text-[#FBBF24]';
  }

  return (
    <div
      className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl border font-mono text-sm font-bold tabular-nums ${toneClass}`}
    >
      <span>⏱</span>
      <span>{formatted}</span>
      <span className="text-[10px] font-normal text-[#57534E] dark:text-[#A1A1AA]">UTC SYNC</span>
    </div>
  );
};

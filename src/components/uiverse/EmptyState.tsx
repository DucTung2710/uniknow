import React from 'react';
import { Inbox } from 'lucide-react';
import { playMechanicalClick } from '../../utils/soundEffects';

export interface UiverseEmptyStateProps {
  icon?: React.ReactNode;
  emoji?: string;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryLabel?: string;
  onSecondaryAction?: () => void;
  compact?: boolean;
  className?: string;
}

export const UiverseEmptyState: React.FC<UiverseEmptyStateProps> = ({
  icon,
  emoji,
  title,
  description,
  actionLabel,
  onAction,
  secondaryLabel,
  onSecondaryAction,
  compact = false,
  className = '',
}) => {
  return (
    <div
      className={`rounded-2xl bg-[#FAF7F2]/80 dark:bg-[#18181B]/80 border border-dashed border-[#D5CBB8] dark:border-[#3F3F46] flex flex-col items-center justify-center text-center ${
        compact ? 'px-4 py-6 gap-2.5' : 'px-6 py-10 gap-3.5'
      } ${className}`}
    >
      <div
        className={`rounded-2xl bg-[#FFFDF9] dark:bg-[#27272A] border border-[#E6E0D4] dark:border-[#3F3F46] shadow-xs flex items-center justify-center text-[#C2410C] dark:text-[#FB923C] ${
          compact ? 'w-11 h-11 text-xl' : 'w-14 h-14 text-2xl'
        }`}
        aria-hidden="true"
      >
        {icon ?? (emoji ? <span>{emoji}</span> : <Inbox className={compact ? 'w-5 h-5' : 'w-6 h-6'} />)}
      </div>

      <div className="space-y-1 max-w-md">
        <h3
          className={`font-display font-bold text-[#1C1917] dark:text-[#F4F4F5] ${
            compact ? 'text-sm' : 'text-base'
          }`}
        >
          {title}
        </h3>
        <p className="text-xs text-[#57534E] dark:text-[#A1A1AA] leading-relaxed">
          {description}
        </p>
      </div>

      {(actionLabel || secondaryLabel) && (
        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
          {actionLabel && onAction && (
            <button
              type="button"
              onClick={() => {
                playMechanicalClick();
                onAction();
              }}
              className="px-4 py-2 rounded-xl bg-[#F97316] hover:bg-[#C2410C] text-white text-xs font-bold shadow-xs hover:shadow-sm transition-all cursor-pointer"
            >
              {actionLabel}
            </button>
          )}
          {secondaryLabel && onSecondaryAction && (
            <button
              type="button"
              onClick={() => {
                playMechanicalClick();
                onSecondaryAction();
              }}
              className="px-4 py-2 rounded-xl bg-[#FFFDF9] dark:bg-[#27272A] hover:bg-[#F3EFE6] dark:hover:bg-[#3F3F46] border border-[#DFD7C8] dark:border-[#3F3F46] text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5] transition-all cursor-pointer"
            >
              {secondaryLabel}
            </button>
          )}
        </div>
      )}
    </div>
  );
};

import React from 'react';
import { BookOpen, ChevronDown, ChevronUp, Lock, Pencil } from 'lucide-react';
import { UiverseSpotlightBentoCard } from '../uiverse/Cards';
import type { GeneratedQuestionInstance } from '../../types';

export interface ExamQuestionNavigatorProps {
  examQuestions: GeneratedQuestionInstance[];
  currentIndex: number;
  answers: Record<string, unknown>;
  flaggedIds: string[];
  tabSwitchCount: number;
  collapsed: boolean;
  onToggleCollapse: () => void;
  onSelectQuestion: (idx: number) => void;
  canOpenFormulaSheet: boolean;
  onOpenFormulaSheet: () => void;
  onToggleScratchpad: () => void;
}

export const ExamQuestionNavigator: React.FC<ExamQuestionNavigatorProps> = ({
  examQuestions,
  currentIndex,
  answers,
  flaggedIds,
  tabSwitchCount,
  collapsed,
  onToggleCollapse,
  onSelectQuestion,
  canOpenFormulaSheet,
  onOpenFormulaSheet,
  onToggleScratchpad,
}) => {
  const answeredCount = Object.keys(answers).length;
  const hasSections = examQuestions.some((q) => q.examSection);

  const renderPill = (q: GeneratedQuestionInstance, idx: number, heightClass: string) => {
    const isCurrent = idx === currentIndex;
    const isAnswered = answers[q.instanceId] !== undefined && answers[q.instanceId] !== '';
    const isFlag = flaggedIds.includes(q.instanceId);

    const toneClass = isCurrent
      ? 'border-[#F97316] bg-[#F97316] text-white shadow-sm ring-2 ring-[#F97316]/25'
      : isFlag
      ? 'border-[#D97706] dark:border-[#FBBF24] bg-[#FFFBEB] dark:bg-amber-950/50 text-[#B45309] dark:text-[#FCD34D]'
      : isAnswered
      ? 'border-[#059669]/40 dark:border-emerald-700/60 bg-[#ECFDF5] dark:bg-emerald-950/45 text-[#047857] dark:text-[#34D399]'
      : 'border-[#E6E0D4] dark:border-[#3F3F46] bg-[#FAF7F2] dark:bg-[#202024] text-[#57534E] dark:text-[#A1A1AA] hover:border-[#F97316]/50 hover:text-[#1C1917] dark:hover:text-[#F4F4F5]';

    return (
      <button
        key={q.instanceId}
        type="button"
        onClick={() => onSelectQuestion(idx)}
        aria-label={`Câu ${idx + 1}${isCurrent ? ' (đang xem)' : ''}${isAnswered ? ' (đã trả lời)' : ''}${isFlag ? ' (đã đánh dấu)' : ''}`}
        className={`relative ${heightClass} rounded-xl font-mono text-xs font-bold border tabular-nums transition-colors duration-150 cursor-pointer ${toneClass}`}
      >
        {idx + 1}
        {isFlag && !isCurrent && (
          <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-[#D97706]" />
        )}
      </button>
    );
  };

  return (
    <UiverseSpotlightBentoCard className="space-y-4">
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-[#1C1917] dark:text-[#F4F4F5]">
            Danh sách câu hỏi
          </h3>
          <div className="flex items-center gap-2">
            <span className="font-mono text-[11px] font-bold text-[#C2410C] dark:text-[#FB923C] tabular-nums">
              {answeredCount}/{examQuestions.length}
            </span>
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-expanded={!collapsed}
              aria-label={collapsed ? 'Mở rộng bảng câu hỏi' : 'Thu gọn bảng câu hỏi'}
              className="w-7 h-7 rounded-lg border border-[#E6E0D4] dark:border-[#3F3F46] bg-[#FAF7F2] dark:bg-[#202024] text-[#57534E] dark:text-[#A1A1AA] hover:text-[#1C1917] dark:hover:text-[#F4F4F5] inline-flex items-center justify-center cursor-pointer"
            >
              {collapsed ? (
                <ChevronDown className="w-3.5 h-3.5" />
              ) : (
                <ChevronUp className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        </div>
        <div className="h-1.5 w-full rounded-full bg-[#EFECE4] dark:bg-[#27272A] overflow-hidden">
          <div
            className="h-full bg-[#F97316] dark:bg-[#FB923C] transition-[width] duration-300"
            style={{
              width: `${Math.round(
                (answeredCount / Math.max(1, examQuestions.length)) * 100
              )}%`,
            }}
          />
        </div>
      </div>

      {!collapsed && (
        <>
          {hasSections ? (
            <div className="space-y-3">
              {(
                [
                  { sec: 'PHAN_I', label: 'Phần I · Trắc nghiệm (0.25đ/c)' },
                  { sec: 'PHAN_II', label: 'Phần II · Đúng/Sai (1.0đ/c)' },
                  { sec: 'PHAN_III', label: 'Phần III · Trả lời ngắn (0.5đ/c)' },
                ] as const
              ).map(({ sec, label }) => {
                const secItems = examQuestions
                  .map((q, idx) => ({ q, idx }))
                  .filter(({ q }) => q.examSection === sec);
                if (secItems.length === 0) return null;
                return (
                  <div key={sec} className="space-y-1.5">
                    <div className="font-mono text-[10px] font-bold text-[#57534E] dark:text-[#A1A1AA] uppercase">
                      {label}
                    </div>
                    <div className="grid grid-cols-5 gap-2">
                      {secItems.map(({ q, idx }) => renderPill(q, idx, 'h-9'))}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-5 gap-2">
              {examQuestions.map((q, idx) => renderPill(q, idx, 'h-10'))}
            </div>
          )}

          <div className="space-y-1.5 pt-2 border-t border-[#E6E0D4] dark:border-[#27272A] text-[11px] text-[#57534E] dark:text-[#A1A1AA]">
            <div className="flex items-center justify-between">
              <span>Đã trả lời:</span>
              <span className="font-mono font-bold text-[#1C1917] dark:text-[#F4F4F5] tabular-nums">
                {answeredCount}/{examQuestions.length}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span>Đánh dấu xem lại:</span>
              <span className="font-mono font-bold text-[#B45309] dark:text-[#FBBF24] tabular-nums">
                {flaggedIds.length}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span>Số lần chuyển Tab:</span>
              <span
                className={`font-mono font-bold tabular-nums ${
                  tabSwitchCount > 0
                    ? 'text-[#E11D48] dark:text-[#FB7185]'
                    : 'text-[#059669] dark:text-[#34D399]'
                }`}
              >
                {tabSwitchCount}/3
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#E6E0D4] dark:border-[#27272A]">
            {canOpenFormulaSheet ? (
              <button
                type="button"
                onClick={onOpenFormulaSheet}
                className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl border border-[#E6E0D4] dark:border-[#3F3F46] bg-[#FAF7F2] dark:bg-[#202024] hover:border-[#F97316] text-xs font-semibold text-[#1C1917] dark:text-[#F4F4F5] cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5 text-[#F97316]" />
                <span>Bảng công thức</span>
              </button>
            ) : (
              <button
                type="button"
                disabled
                className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl border border-[#E6E0D4] dark:border-[#3F3F46] bg-[#F3EFE6] dark:bg-[#27272A] text-xs font-semibold text-[#78716C] dark:text-[#A1A1AA] opacity-70 cursor-not-allowed"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Công thức khóa</span>
              </button>
            )}
            <button
              type="button"
              onClick={onToggleScratchpad}
              className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl border border-[#E6E0D4] dark:border-[#3F3F46] bg-[#FAF7F2] dark:bg-[#202024] hover:border-[#F97316] text-xs font-semibold text-[#1C1917] dark:text-[#F4F4F5] cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5 text-[#F97316]" />
              <span>Nháp</span>
            </button>
          </div>
        </>
      )}
    </UiverseSpotlightBentoCard>
  );
};

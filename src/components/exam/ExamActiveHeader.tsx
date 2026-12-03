import React from 'react';
import {
  BookOpen,
  Eye,
  EyeOff,
  Layers,
  Lock,
  Pencil,
  ShieldCheck,
} from 'lucide-react';
import { UiverseMagicButton } from '../uiverse/Buttons';
import { UiverseServerTimer } from '../uiverse/Overlays';
import type { GeneratedQuestionInstance } from '../../types';

export interface ExamActiveHeaderProps {
  serverAuthoritativeMode: boolean;
  seedSignature: string;
  activeTournamentTitle: string | null;
  connectionStatus: 'connected' | 'offline';
  pingMs: number | null;
  answeredCount: number;
  totalCount: number;
  remainingSeconds: number;
  totalSeconds: number;
  focusMode: boolean;
  onToggleFocusMode: () => void;
  mobilePaletteOpen: boolean;
  onToggleMobilePalette: () => void;
  onToggleScratchpad: () => void;
  canOpenFormulaSheet: boolean;
  onOpenFormulaSheet: () => void;
  onOpenSocraticLock: () => void;
  isSubmittingExam: boolean;
  onSubmitExam: () => void;
  examQuestions: GeneratedQuestionInstance[];
  answers: Record<string, unknown>;
  currentIndex: number;
  onSelectQuestion: (idx: number) => void;
}

export const ExamActiveHeader: React.FC<ExamActiveHeaderProps> = ({
  serverAuthoritativeMode,
  seedSignature,
  activeTournamentTitle,
  connectionStatus,
  pingMs,
  answeredCount,
  totalCount,
  remainingSeconds,
  totalSeconds,
  focusMode,
  onToggleFocusMode,
  mobilePaletteOpen,
  onToggleMobilePalette,
  onToggleScratchpad,
  canOpenFormulaSheet,
  onOpenFormulaSheet,
  onOpenSocraticLock,
  isSubmittingExam,
  onSubmitExam,
  examQuestions,
  answers,
  currentIndex,
  onSelectQuestion,
}) => {
  const progressPct = Math.round((answeredCount / Math.max(1, totalCount)) * 100);

  return (
    <div className="sticky top-0 z-40 bg-[#FFFDF9]/95 dark:bg-[#18181B]/95 backdrop-blur-xl border-b border-[#E6E0D4] dark:border-[#27272A] shadow-[0_4px_20px_-4px_rgba(28,25,23,0.06)] dark:shadow-none">
      <div className="px-4 sm:px-6 py-2.5 sm:py-3">
        <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#ECFDF5] dark:bg-emerald-950/50 border border-[#059669]/40 dark:border-emerald-700/50 font-mono text-[11px] font-bold text-[#047857] dark:text-[#34D399]">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">
                {serverAuthoritativeMode ? 'ZERO-LEAK SERVER' : 'INTEGRITY SHIELD'}
              </span>
              <span className="sm:hidden">SHIELD</span>
            </span>
            <span className="font-mono text-xs font-bold text-[#C2410C] dark:text-[#FB923C] truncate">
              {seedSignature}
            </span>
            {activeTournamentTitle && (
              <span className="hidden md:inline-block max-w-[260px] truncate text-xs font-semibold text-[#57534E] dark:text-[#A1A1AA]">
                · {activeTournamentTitle}
              </span>
            )}
            {!focusMode && (
              <span className="hidden xl:inline text-xs text-[#57534E] dark:text-[#A1A1AA] tabular-nums">
                {connectionStatus === 'offline'
                  ? '· Ngoại tuyến'
                  : pingMs !== null
                  ? `· Ping ${pingMs}ms`
                  : '· Đã kết nối'}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onToggleMobilePalette}
              className="lg:hidden inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#FAF7F2] dark:bg-[#202024] border border-[#D8D0C5] dark:border-[#3F3F46] font-mono text-[11px] font-bold text-[#1C1917] dark:text-[#F4F4F5] tabular-nums cursor-pointer"
            >
              <Layers className="w-3.5 h-3.5 text-[#F97316]" />
              <span>
                {answeredCount}/{totalCount}
              </span>
            </button>

            <button
              type="button"
              role="switch"
              aria-checked={focusMode}
              onClick={onToggleFocusMode}
              title="Bật/tắt Chế độ Tập trung (Focus Mode)"
              className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                focusMode
                  ? 'bg-[#FFF7ED] dark:bg-[#F97316]/20 border-[#F97316] dark:border-[#FB923C] text-[#C2410C] dark:text-[#FDBA74]'
                  : 'bg-[#FAF7F2] dark:bg-[#202024] border-[#D8D0C5] dark:border-[#3F3F46] text-[#57534E] dark:text-[#D4D4D8] hover:border-[#F97316]'
              }`}
            >
              {focusMode ? (
                <Eye className="w-3.5 h-3.5 text-[#F97316] dark:text-[#FB923C]" />
              ) : (
                <EyeOff className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline">Focus Mode</span>
            </button>

            {!focusMode && (
              <>
                <button
                  type="button"
                  onClick={onToggleScratchpad}
                  className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg bg-[#FAF7F2] dark:bg-[#202024] hover:border-[#F97316] border border-[#D8D0C5] dark:border-[#3F3F46] font-mono text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5] cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5 text-[#F97316]" />
                  <span className="hidden sm:inline">Bảng Nháp</span>
                </button>

                {canOpenFormulaSheet ? (
                  <button
                    type="button"
                    onClick={onOpenFormulaSheet}
                    className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg bg-[#FFF7ED] dark:bg-orange-950/50 hover:bg-[#FFEDD5] dark:hover:bg-orange-900/60 border border-[#F97316]/50 dark:border-orange-700/60 font-mono text-xs font-bold text-[#C2410C] dark:text-[#FDBA74] cursor-pointer"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Công Thức 1–12</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled
                    title="Giáo viên đã tắt bảng công thức cho bài kiểm tra này"
                    className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg bg-[#F3EFE6] dark:bg-[#27272A] border border-[#D8D0C5] dark:border-[#3F3F46] font-mono text-xs font-bold text-[#78716C] dark:text-[#A1A1AA] opacity-70 cursor-not-allowed"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Công thức bị khóa</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={onOpenSocraticLock}
                  aria-label="Trạng thái khóa Socratic AI"
                  className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FFF1F2] dark:bg-rose-950/50 hover:bg-[#FFE4E6] dark:hover:bg-rose-900/60 border border-[#E11D48]/50 dark:border-rose-700/60 font-mono text-xs font-bold text-[#BE123C] dark:text-[#FDA4AF] cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>Khóa AI</span>
                </button>
              </>
            )}

            <UiverseServerTimer
              remainingSeconds={remainingSeconds}
              totalSeconds={totalSeconds}
            />

            <UiverseMagicButton
              variant="emerald"
              size="sm"
              disabled={isSubmittingExam}
              onClick={onSubmitExam}
            >
              {isSubmittingExam ? 'Đang nộp...' : '✓ Nộp Bài'}
            </UiverseMagicButton>
          </div>
        </div>

        {mobilePaletteOpen && (
          <div className="lg:hidden mt-2.5 pt-2.5 border-t border-[#E6E0D4] dark:border-[#27272A]">
            <div className="grid grid-cols-6 sm:grid-cols-10 gap-1.5 max-h-40 overflow-y-auto">
              {examQuestions.map((q, idx) => {
                const isCurrent = idx === currentIndex;
                const isAnswered =
                  answers[q.instanceId] !== undefined && answers[q.instanceId] !== '';
                return (
                  <button
                    key={q.instanceId}
                    type="button"
                    onClick={() => onSelectQuestion(idx)}
                    className={`h-8 rounded-lg font-mono text-xs font-bold border tabular-nums cursor-pointer ${
                      isCurrent
                        ? 'border-[#F97316] bg-[#F97316] text-white'
                        : isAnswered
                        ? 'border-[#059669]/40 bg-[#ECFDF5] dark:bg-emerald-950/45 text-[#047857] dark:text-[#34D399]'
                        : 'border-[#E6E0D4] dark:border-[#3F3F46] bg-[#FAF7F2] dark:bg-[#202024] text-[#57534E] dark:text-[#A1A1AA]'
                    }`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Subtle completion progress line */}
      <div className="h-[2px] w-full bg-[#E6E0D4]/60 dark:bg-[#27272A]">
        <div
          className="h-full bg-[#F97316] dark:bg-[#FB923C] transition-[width] duration-300"
          style={{ width: `${progressPct}%` }}
        />
      </div>
    </div>
  );
};

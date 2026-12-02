import React, { useState } from 'react';
import type { StudyActivityDay } from '../../types';

// ============================================================================
// UiverseActivityHeatmap — Biểu đồ nhiệt Chuyên cần 12 tuần / 84 ngày trên nền Sứ Ngà (v2.0)
// ============================================================================
export const UiverseActivityHeatmap: React.FC<{ days: StudyActivityDay[] }> = ({ days }) => {
  const [hoveredDay, setHoveredDay] = useState<StudyActivityDay | null>(
    days[days.length - 1] || null
  );

  const getCellClass = (level: StudyActivityDay['intensityLevel']) => {
    switch (level) {
      case 0:
        return 'bg-[#EFECE4] dark:bg-[#27272A] border-[#DFD7C8] dark:border-[#3F3F46]';
      case 1:
        return 'bg-[#E0E7FF] dark:bg-[#312E81] border-[#818CF8] dark:border-[#4F46E5]';
      case 2:
        return 'bg-[#FED7AA] dark:bg-[#075985] border-[#FB923C] dark:border-[#F97316]';
      case 3:
        return 'bg-[#F97316] border-[#C2410C]';
      case 4:
        return 'bg-[#059669] border-[#047857]';
    }
  };

  const totalQuestions = days.reduce((acc, d) => acc + d.questionsSolved, 0);
  const totalMinutes = days.reduce((acc, d) => acc + d.studyMinutes, 0);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
        <div className="flex items-center gap-4 text-[#3F3B36] dark:text-[#D4D4D8]">
          <span>
            Tổng câu đã giải:{' '}
            <strong className="text-[#F97316] dark:text-[#FB923C]">{totalQuestions}</strong>
          </span>
          <span>
            Thời lượng tích lũy:{' '}
            <strong className="text-[#059669] dark:text-[#34D399]">{totalMinutes} phút</strong>
          </span>
        </div>
        <div className="flex items-center gap-1.5 text-[11px] text-[#57534E] dark:text-[#A1A1AA]">
          <span>Ít</span>
          {[0, 1, 2, 3, 4].map((lv) => (
            <span
              key={lv}
              className={`w-3 h-3 rounded-[3px] border ${getCellClass(lv as 0 | 1 | 2 | 3 | 4)}`}
            />
          ))}
          <span>Nhiều</span>
        </div>
      </div>

      {/* Heatmap Grid */}
      <div className="grid grid-cols-12 sm:grid-cols-14 md:grid-cols-21 gap-1.5 p-3 rounded-xl bg-[#FAF7F2] dark:bg-[#121214] border border-[#E6E0D4] dark:border-[#27272A]">
        {days.map((d) => (
          <button
            key={d.date}
            type="button"
            aria-label={`${d.date}: ${d.questionsSolved} câu hỏi, ${d.flashcardsReviewed} thẻ, ${d.studyMinutes} phút`}
            onMouseEnter={() => setHoveredDay(d)}
            onClick={() => setHoveredDay(d)}
            title={`${d.date}: ${d.questionsSolved} câu hỏi, ${d.flashcardsReviewed} thẻ, ${d.studyMinutes} phút`}
            className={`h-4 rounded-[4px] border transition-transform hover:scale-125 cursor-pointer ${getCellClass(
              d.intensityLevel
            )}`}
          />
        ))}
      </div>

      {hoveredDay && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#FAF7F2] dark:bg-[#121214] border border-[#E6E0D4] dark:border-[#27272A] text-xs font-mono text-[#3F3B36] dark:text-[#D4D4D8]">
          <span>📅 Ngày: {hoveredDay.date}</span>
          <span>✓ {hoveredDay.questionsSolved} câu hỏi đẳng cấu</span>
          <span>🎴 {hoveredDay.flashcardsReviewed} thẻ Flashcard SM-2</span>
          <span className="text-[#F97316] dark:text-[#FB923C] font-semibold">
            ⏱ {hoveredDay.studyMinutes} phút tập trung
          </span>
        </div>
      )}
    </div>
  );
};

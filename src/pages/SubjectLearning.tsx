import React, { useState, useMemo, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import {
  UiverseMagicButton,
  UiverseNeoBrutalButton,
  UiverseSpotlightBentoCard,
  UiverseFlipFlashcard,
  UiverseSegmentedTabs,
  UiverseHexagonRadio,
  UiverseFloatingInput,
  UiverseArmorToggle,
  UiverseCodeTerminal,
  UiverseSrsTimelineBar,
  UiverseSocraticChatDrawer,
} from '../components/uiverse';
import { MathFormula } from '../components/uiverse/MathFormula';
import {
  generateIsomorphicQuestion,
  gradeQuestionInstance,
} from '../utils/fairnessEngine';
import { KienMascot } from '../components/mascot/KienMascot';
import type { GeneratedQuestionInstance } from '../types';

export const SubjectLearning: React.FC = () => {
  const {
    subjects,
    selectedGrade,
    setSelectedGrade,
    activeSubjectId,
    setActiveSubjectId,
    flashcards,
    srsMetadata,
    rateFlashcardSm2,
    questions,
    setRoute,
    addToast,
  } = useApp();

  const filteredSubjects = useMemo(() => {
    if (selectedGrade === 'ALL') return subjects;
    return subjects.filter((s) => (s.grade ?? 10) === selectedGrade);
  }, [subjects, selectedGrade]);

  const currentSubject =
    filteredSubjects.find((s) => s.id === activeSubjectId) ||
    filteredSubjects[0] ||
    subjects[0];

  const [tab, setTab] = useState<'theory' | 'flashcards' | 'sandbox'>('theory');
  const [seedTick, setSeedTick] = useState(1);
  const [practiceAnswers, setPracticeAnswers] = useState<Record<string, any>>({});
  const [checkedMap, setCheckedMap] = useState<Record<string, boolean>>({});
  const [selectedCardId, setSelectedCardId] = useState<string>('');
  const [flippedCardMap, setFlippedCardMap] = useState<Record<string, boolean>>({});
  const [socraticTarget, setSocraticTarget] = useState<GeneratedQuestionInstance | null>(
    null
  );

  const subjectFlashcards = useMemo(() => {
    // Chỉ lấy chính xác flashcards thuộc môn học hiện tại, tuyệt đối không lấy môn khác
    return flashcards.filter((fc) => fc.subjectId === currentSubject.id);
  }, [flashcards, currentSubject.id]);

  const activeCardId = selectedCardId || subjectFlashcards[0]?.id || '';

  // Keyboard Hotkeys for 3D Flashcards (Space, 1, 2, 3, ArrowLeft, ArrowRight)
  useEffect(() => {
    if (tab !== 'flashcards') return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        setFlippedCardMap((prev) => ({
          ...prev,
          [activeCardId]: !prev[activeCardId],
        }));
      } else if (e.key === '1') {
        e.preventDefault();
        rateFlashcardSm2(activeCardId, 1);
      } else if (e.key === '2') {
        e.preventDefault();
        rateFlashcardSm2(activeCardId, 3);
      } else if (e.key === '3') {
        e.preventDefault();
        rateFlashcardSm2(activeCardId, 5);
      } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        const idx = subjectFlashcards.findIndex((c) => c.id === activeCardId);
        if (idx === -1) return;
        const nextIdx =
          e.key === 'ArrowRight'
            ? (idx + 1) % subjectFlashcards.length
            : (idx - 1 + subjectFlashcards.length) % subjectFlashcards.length;
        const nextCard = subjectFlashcards[nextIdx];
        if (nextCard) {
          setSelectedCardId(nextCard.id);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [tab, activeCardId, subjectFlashcards, rateFlashcardSm2]);

  const subjectQuestions = useMemo(() => {
    const filtered = questions.filter((q) => q.subjectId === currentSubject.id);
    return filtered.map((q) => generateIsomorphicQuestion(q, `practice_${seedTick}`));
  }, [questions, currentSubject.id, seedTick]);

  return (
    <div className="max-w-[1440px] mx-auto px-6 py-8 space-y-6">
      {/* Cấp 3 - THPT Switcher Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-2xl bg-[#FFFDF9] dark:bg-[#18181B] border border-[#E6E0D4] dark:border-[#27272A] shadow-xs">
        <div className="space-y-0.5">
          <div className="font-mono text-xs font-bold text-[#0284C7] dark:text-[#38BDF8]">
            CHƯƠNG TRÌNH CẤP 3 — CẤP THPT (GDPT 2018 & TỐT NGHIỆP THPT)
          </div>
          <p className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
            Chọn Chuyên đề Cấp 3 (THPT) để lọc Sổ tay Công thức KaTeX, Thẻ 3D Flashcard SM-2 và Trạm Thực hành Đẳng cấu:
          </p>
        </div>

        <UiverseSegmentedTabs
          tabs={[
            { id: 'ALL', label: 'Tất Cả Chuyên Đề Cấp 3 (THPT)', count: subjects.length },
            {
              id: '10',
              label: 'Cấp THPT (Nền tảng)',
              count: subjects.filter((s) => (s.grade ?? 10) === 10).length,
            },
            {
              id: '11',
              label: 'Cấp THPT (Chuyên sâu)',
              count: subjects.filter((s) => s.grade === 11).length,
            },
            {
              id: '12',
              label: 'Cấp THPT (Ôn Tốt Nghiệp)',
              count: subjects.filter((s) => s.grade === 12).length,
            },
          ]}
          activeId={String(selectedGrade)}
          onChange={(id) => {
            if (id === 'ALL') setSelectedGrade('ALL');
            else setSelectedGrade(Number(id) as 10 | 11 | 12);
            setPracticeAnswers({});
            setCheckedMap({});
            setSelectedCardId('');
          }}
        />
      </div>

      {/* Subject Selector Strip */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          {filteredSubjects.map((subj) => {
            const isSelected = subj.id === currentSubject.id;
            return (
              <button
                key={subj.id}
                type="button"
                onClick={() => {
                  setActiveSubjectId(subj.id);
                  setPracticeAnswers({});
                  setCheckedMap({});
                  setSelectedCardId('');
                }}
                className={`px-3.5 py-2 rounded-xl border text-xs font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  isSelected
                    ? 'bg-[#0284C7] text-white border-[#0284C7] shadow-[0_3px_0_#0369A1]'
                    : 'bg-[#FFFDF9] dark:bg-[#18181B] text-[#57534E] dark:text-[#D4D4D8] border-[#E6E0D4] dark:border-[#27272A] shadow-[0_2px_0_#E6E0D4] dark:shadow-[0_2px_0_#09090B] hover:text-[#1C1917] dark:hover:text-[#F4F4F5] hover:bg-[#FAF7F2] dark:hover:bg-[#27272A]'
                }`}
              >
                {subj.shortName}
              </button>
            );
          })}
        </div>

        <UiverseMagicButton size="sm" onClick={() => setRoute('exam')}>
          🛡️ Vào Phòng Thi Xếp Hạng Môn {currentSubject.shortName}
        </UiverseMagicButton>
      </div>

      {/* Subject Banner */}
      <UiverseSpotlightBentoCard spotlightColor={`${currentSubject.accentColor}1f`} className="overflow-hidden">
        <div
          className="h-1.5 -mx-6 -mt-6 mb-5"
          style={{ backgroundColor: currentSubject.accentColor }}
        />
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-start sm:items-center gap-4">
            <div className="hidden sm:flex shrink-0">
              <KienMascot
                expression={tab === 'sandbox' ? 'hint' : tab === 'flashcards' ? 'think' : 'guide'}
                size={74}
                interactive
              />
            </div>
            <div className="space-y-2">
              <span
                className="text-xs font-mono font-bold"
                style={{ color: currentSubject.accentColor }}
              >
                CHƯƠNG TRÌNH GIÁO DỤC PHỔ THÔNG 2018 · CẤP 3 (THPT)
              </span>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1C1917] dark:text-[#F4F4F5]">
                {currentSubject.name}
              </h1>
              <p className="text-xs sm:text-sm text-[#57534E] dark:text-[#A1A1AA] max-w-3xl">
                {currentSubject.description}
              </p>
            </div>
          </div>

          <UiverseSegmentedTabs
            tabs={[
              { id: 'theory', label: '1. Sổ Tay Công Thức' },
              {
                id: 'flashcards',
                label: '2. Thẻ Lật 3D SM-2',
                count: subjectFlashcards.length,
              },
              {
                id: 'sandbox',
                label: '3. Trạm Thực Hành & AI Socratic',
                count: subjectQuestions.length,
              },
            ]}
            activeId={tab}
            onChange={(id) => setTab(id as any)}
          />
        </div>
      </UiverseSpotlightBentoCard>

      {/* TAB 1: SMART FORMULA SUMMARY */}
      {tab === 'theory' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {currentSubject.chapters.map((ch) => (
            <UiverseSpotlightBentoCard key={ch.number}>
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-[#E6E0D4] dark:border-[#27272A] pb-3">
                  <h2 className="text-lg font-bold text-[#1C1917] dark:text-[#F4F4F5]">{ch.title}</h2>
                  <span className="font-mono text-xs font-bold text-[#0284C7] dark:text-[#38BDF8]">
                    Tiến độ {ch.progress}%
                  </span>
                </div>

                <div className="space-y-4">
                  {ch.formulas.map((f, idx) => (
                    <div
                      key={idx}
                      className="p-4 rounded-xl bg-[#FAF7F2] dark:bg-[#27272A]/60 border border-[#E6E0D4] dark:border-[#3F3F46] space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                          {f.title}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(f.latex).catch(() => {});
                            addToast(
                              'success',
                              'Đã sao chép công thức LaTeX!',
                              `Đã lưu "${f.title}" vào bộ nhớ tạm.`
                            );
                          }}
                          className="px-2.5 py-1 rounded-lg bg-[#FFFDF9] dark:bg-[#18181B] hover:bg-[#F3EFE6] dark:hover:bg-[#3F3F46] border border-[#E6E0D4] dark:border-[#3F3F46] text-[11px] font-mono font-bold text-[#0284C7] dark:text-[#38BDF8] cursor-pointer"
                        >
                          📋 Copy LaTeX
                        </button>
                      </div>

                      <div className="p-3 rounded-lg bg-[#FFFDF9] dark:bg-[#1E1E22] border border-[#0284C7]/35 overflow-x-auto text-center text-[#1C1917] dark:text-[#F4F4F5]">
                        <MathFormula latex={f.latex} block />
                      </div>

                      <p className="text-xs text-[#57534E] dark:text-[#A1A1AA] leading-relaxed">
                        💡 Ghi chú giải nhanh: {f.note}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </UiverseSpotlightBentoCard>
          ))}
        </div>
      )}

      {/* TAB 2: 3D FLASHCARD DECK WITH ANKI SM-2 SPACED REPETITION */}
      {tab === 'flashcards' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                Bộ Thẻ Lật 3D Học Thuật & Thuật Toán Nhớ Ngắt Quãng Anki SM-2
              </h2>
              <p className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
                Nhấn vào thẻ để lật 180 độ theo trục Y. Chọn mức độ phản xạ bên dưới để
                thuật toán SM-2 tự động tính khoảng cách ngày ôn tập tiếp theo.
              </p>
            </div>
            <div className="px-3 py-1.5 rounded-xl bg-[#FAF7F2] dark:bg-[#18181B] border border-[#E6E0D4] dark:border-[#27272A] text-[11px] font-mono text-[#57534E] dark:text-[#A1A1AA]">
              ⌨️ Phím tắt: <strong className="text-[#0284C7] dark:text-[#38BDF8]">[Space]</strong> Lật thẻ ·{' '}
              <strong className="text-[#E11D48] dark:text-[#FB7185]">[1]</strong> Quên ·{' '}
              <strong className="text-[#D97706] dark:text-[#FBBF24]">[2]</strong> Mơ hồ ·{' '}
              <strong className="text-[#059669] dark:text-[#34D399]">[3]</strong> Thuộc ·{' '}
              <strong className="text-[#1C1917] dark:text-[#F4F4F5]">[←/→]</strong> Chuyển thẻ
            </div>
          </div>

          {subjectFlashcards.length === 0 ? (
            <div className="text-center py-12 border border-dashed border-[#E6E0D4] dark:border-[#3F3F46] rounded-2xl bg-[#FFFDF9] dark:bg-[#18181B] p-8 space-y-3">
              <div className="text-3xl">📚</div>
              <h3 className="font-display font-bold text-lg text-[#1C1917] dark:text-[#F4F4F5]">
                Chuyên đề môn {currentSubject.name} đang được cập nhật thêm thẻ nhớ
              </h3>
              <p className="text-xs text-[#78716C] dark:text-[#A1A1AA] max-w-md mx-auto">
                Hệ thống đang đồng bộ dữ liệu chuẩn SGK mới. Bạn có thể chuyển sang tab Sổ Tay Công Thức hoặc Trạm Thực Hành để học tiếp nhé!
              </p>
            </div>
          ) : (
            <>
              {/* v2.0 Anki SM-2 Timeline Bar */}
              <UiverseSrsTimelineBar
                currentCardId={activeCardId}
                metadata={srsMetadata[activeCardId]}
                allMetadata={srsMetadata}
                onRateQuality={(q) => rateFlashcardSm2(activeCardId, q)}
              />

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {subjectFlashcards.map((fc) => {
                  const meta = srsMetadata[fc.id];
                  const isFocused = fc.id === activeCardId;
                  return (
                    <div
                      key={fc.id}
                      onClick={() => setSelectedCardId(fc.id)}
                      className={`space-y-3 p-2.5 rounded-2xl transition-all ${
                        isFocused ? 'ring-2 ring-[#0284C7] bg-[#FFFDF9]/70 dark:bg-[#18181B]/70' : ''
                      }`}
                    >
                      <UiverseFlipFlashcard
                        frontTitle={fc.frontTitle}
                        frontPrompt={fc.frontPrompt}
                        frontLatex={fc.frontLatex}
                        backTitle={fc.backTitle}
                        backExplanation={fc.backExplanation}
                        backLatex={fc.backLatex}
                        accentColor={currentSubject.accentColor}
                        flipped={!!flippedCardMap[fc.id]}
                        onFlipChange={(next) =>
                          setFlippedCardMap((prev) => ({ ...prev, [fc.id]: next }))
                        }
                      />

                      <div className="flex items-center justify-between px-2 text-[11px] font-mono text-[#57534E] dark:text-[#A1A1AA]">
                        <span>
                          EF: <strong className="text-[#1C1917] dark:text-[#F4F4F5]">{meta?.easinessFactor?.toFixed(2) ?? '2.50'}</strong>
                        </span>
                        <span>
                          Chu kỳ: <strong className="text-[#0284C7] dark:text-[#38BDF8]">+{meta?.intervalDays ?? 1} ngày</strong>
                        </span>
                        <span>
                          Ôn tiếp: <strong className="text-[#059669] dark:text-[#34D399]">{(meta?.nextReviewDate ?? '2026-11-12').slice(0, 10)}</strong>
                        </span>
                      </div>

                      <div className="grid grid-cols-4 gap-1.5">
                        {[
                          { q: 1 as const, label: 'Quên (<10p)', col: 'border-[#E11D48]/50 text-[#BE123C] dark:text-[#FB7185] bg-[#FFF1F2] dark:bg-[#E11D48]/15' },
                          { q: 3 as const, label: 'Khó (+2d)', col: 'border-[#D97706]/50 text-[#B45309] dark:text-[#FBBF24] bg-[#FFFBEB] dark:bg-[#D97706]/15' },
                          { q: 4 as const, label: 'Tốt (+5d)', col: 'border-[#0284C7]/50 text-[#0369A1] dark:text-[#38BDF8] bg-[#F0F9FF] dark:bg-[#0284C7]/15' },
                          { q: 5 as const, label: 'Thuộc (+15XP)', col: 'border-[#059669]/60 text-[#047857] dark:text-[#34D399] bg-[#ECFDF5] dark:bg-[#059669]/15' },
                        ].map((btn) => (
                          <button
                            key={btn.q}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedCardId(fc.id);
                              rateFlashcardSm2(fc.id, btn.q);
                            }}
                            className={`py-1.5 px-1.5 rounded-xl border text-[10px] font-mono font-bold hover:brightness-95 transition-all cursor-pointer ${btn.col}`}
                          >
                            {btn.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 3: PRACTICE SANDBOX (ALL 4 QUESTION TYPES + SOCRATIC AI MENTOR) */}
      {tab === 'sandbox' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                Trạm Thực Hành Nhanh & Gia Sư Gợi Mở Socratic THPT-Mentor
              </h2>
              <p className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
                Có đầy đủ 4 định dạng thi mới: Trắc nghiệm ABCD, Đúng-Sai 4 mệnh đề (0.1 →
                1.0đ), Trả lời ngắn điền số và Code Python (kèm bộ phân tích AST & Big-O).
              </p>
            </div>
            <UiverseNeoBrutalButton
              accent="cyan"
              size="sm"
              onClick={() => {
                setSeedTick((t) => t + 1);
                setPracticeAnswers({});
                setCheckedMap({});
              }}
            >
              🎲 Sinh bộ số liệu mới (#Seed {seedTick})
            </UiverseNeoBrutalButton>
          </div>

          <div className="space-y-6">
            {subjectQuestions.map((inst, idx) => {
              const userAns = practiceAnswers[inst.instanceId];
              const isChecked = !!checkedMap[inst.instanceId];
              const gradeRes = isChecked
                ? gradeQuestionInstance(inst, userAns)
                : null;

              return (
                <UiverseSpotlightBentoCard key={inst.instanceId}>
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono font-bold text-[#0284C7] dark:text-[#38BDF8]">
                      <span>
                        CÂU {idx + 1} · {inst.topicName} · MỨC ĐỘ TIER {inst.difficultyTier}
                      </span>
                      <div className="flex items-center gap-3">
                        <span className="text-[#57534E] dark:text-[#A1A1AA]">Định dạng: {inst.questionType}</span>
                        <button
                          type="button"
                          onClick={() => setSocraticTarget(inst)}
                          className="px-3 py-1 rounded-lg bg-[#EEF2FF] dark:bg-[#4F46E5]/20 hover:bg-[#E0E7FF] dark:hover:bg-[#4F46E5]/30 border border-[#4F46E5]/40 text-[#4338CA] dark:text-[#A5B4FC] font-bold cursor-pointer"
                        >
                          🤖 Hỏi Gia Sư Socratic (3 Bước)
                        </button>
                      </div>
                    </div>

                    <p className="text-base font-medium text-[#1C1917] dark:text-[#F4F4F5] leading-relaxed">
                      {inst.renderedContent}
                    </p>

                    {inst.formulaLatex && (
                      <div className="p-3 rounded-xl bg-[#FAF7F2] dark:bg-[#27272A] border border-[#E6E0D4] dark:border-[#3F3F46] inline-block text-[#1C1917] dark:text-[#F4F4F5]">
                        <MathFormula latex={inst.formulaLatex} />
                      </div>
                    )}

                    {/* Type 1: MULTIPLE CHOICE */}
                    {inst.questionType === 'MULTIPLE_CHOICE' && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {inst.shuffledOptions?.map((opt) => (
                          <UiverseHexagonRadio
                            key={opt.label}
                            label={opt.label}
                            text={opt.text}
                            latex={opt.latex}
                            selected={userAns === opt.label}
                            isCorrectAnswer={
                              isChecked && opt.label === inst.correctOptionLabel
                            }
                            isWrongSelection={
                              isChecked &&
                              userAns === opt.label &&
                              opt.label !== inst.correctOptionLabel
                            }
                            onSelect={() =>
                              setPracticeAnswers((p) => ({
                                ...p,
                                [inst.instanceId]: opt.label,
                              }))
                            }
                          />
                        ))}
                      </div>
                    )}

                    {/* Type 2: TRUE_FALSE_CLUSTER */}
                    {inst.questionType === 'TRUE_FALSE_CLUSTER' && inst.statements && (
                      <div className="space-y-2.5">
                        {inst.statements.map((stmt) => {
                          const currentMap = userAns || {};
                          const chosenVal = currentMap[stmt.id];
                          return (
                            <div
                              key={stmt.id}
                              className="p-3.5 rounded-xl bg-[#FAF7F2] dark:bg-[#27272A]/70 border border-[#E6E0D4] dark:border-[#3F3F46] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                            >
                              <div className="space-y-1 text-sm text-[#1C1917] dark:text-[#F4F4F5]">
                                <div>
                                  <strong className="font-mono text-[#0284C7] dark:text-[#38BDF8] mr-2">
                                    {stmt.id})
                                  </strong>
                                  {stmt.text}
                                </div>
                                {stmt.latex && (
                                  <div className="pl-5">
                                    <MathFormula latex={stmt.latex} />
                                  </div>
                                )}
                              </div>

                              <div className="flex items-center gap-3 shrink-0">
                                <UiverseArmorToggle
                                  size="sm"
                                  checked={chosenVal === true}
                                  onChange={(val) =>
                                    setPracticeAnswers((p) => ({
                                      ...p,
                                      [inst.instanceId]: {
                                        ...(p[inst.instanceId] || {}),
                                        [stmt.id]: val,
                                      },
                                    }))
                                  }
                                  label={
                                    chosenVal === undefined
                                      ? 'Chưa gạt (Mặc định Sai)'
                                      : chosenVal
                                      ? 'ĐÚNG'
                                      : 'SAI'
                                  }
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Type 3: SHORT_ANSWER */}
                    {inst.questionType === 'SHORT_ANSWER' && (
                      <div className="max-w-md">
                        <UiverseFloatingInput
                          label="Nhập kết quả tính toán bằng số (VD: 14 hoặc -2.5)"
                          value={userAns ?? ''}
                          onChange={(e) =>
                            setPracticeAnswers((p) => ({
                              ...p,
                              [inst.instanceId]: e.target.value,
                            }))
                          }
                        />
                      </div>
                    )}

                    {/* Type 4: PYTHON_CODING */}
                    {inst.questionType === 'PYTHON_CODING' && (
                      <UiverseCodeTerminal
                        starterCode={inst.starterCode!}
                        functionName={inst.functionName!}
                        testCases={inst.testCases!}
                        value={userAns ?? inst.starterCode}
                        onChange={(code) =>
                          setPracticeAnswers((p) => ({
                            ...p,
                            [inst.instanceId]: code,
                          }))
                        }
                      />
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <UiverseNeoBrutalButton
                          accent="emerald"
                          size="sm"
                          onClick={() =>
                            setCheckedMap((p) => ({ ...p, [inst.instanceId]: true }))
                          }
                        >
                          ✓ Kiểm Tra Đáp Án & Xem Lời Giải Chi Tiết
                        </UiverseNeoBrutalButton>

                        <UiverseNeoBrutalButton
                          accent="indigo"
                          size="sm"
                          onClick={() => setSocraticTarget(inst)}
                        >
                          💡 Mở Gợi Ý Socratic 3 Bước
                        </UiverseNeoBrutalButton>
                      </div>

                      {gradeRes && (
                        <span
                          className={`font-mono text-xs font-bold ${
                            gradeRes.isFullyCorrect
                              ? 'text-[#059669]'
                              : 'text-[#D97706]'
                          }`}
                        >
                          {gradeRes.detail}
                        </span>
                      )}
                    </div>

                    {isChecked && (
                      <div className="p-4 rounded-xl bg-[#FAF7F2] dark:bg-[#1E1E22] border border-[#0284C7]/40 text-xs sm:text-sm text-[#1C1917] dark:text-[#F4F4F5] space-y-2">
                        <div className="font-bold text-[#0284C7] dark:text-[#38BDF8]">
                          📘 Lời giải chi tiết:
                        </div>
                        <p>{inst.explanationText}</p>
                        {inst.explanationLatex && (
                          <MathFormula latex={inst.explanationLatex} />
                        )}
                      </div>
                    )}
                  </div>
                </UiverseSpotlightBentoCard>
              );
            })}
          </div>
        </div>
      )}

      {/* v2.0 G10-Mentor Socratic AI Slide-Over Drawer */}
      <UiverseSocraticChatDrawer
        isOpen={!!socraticTarget}
        onClose={() => setSocraticTarget(null)}
        question={socraticTarget}
        studentAnswer={
          socraticTarget ? practiceAnswers[socraticTarget.instanceId] : ''
        }
        isLockedDuringRankedExam={false}
      />
    </div>
  );
};

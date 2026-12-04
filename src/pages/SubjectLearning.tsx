import React, { Suspense, lazy, useState, useMemo, useEffect, useRef } from 'react';
import { useApp } from '../context/AppContext';
import { getSubjectTheme } from '../utils/subjectColors';

const LazyExamHub = lazy(() =>
  import('./ExamHub').then((m) => ({ default: m.ExamHub }))
);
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
import { MathFormula, RichMathText } from '../components/uiverse/MathFormula';
import {
  calculateSm2SrsMetadata,
  generateIsomorphicQuestion,
  getSm2ReviewBaseline,
  getUtcDateKey,
  gradeQuestionInstance,
  MAX_SM2_INTERVAL_DAYS,
} from '../utils/fairnessEngine';
import { KienMascot } from '../components/mascot/KienMascot';
import { getStudyFallbackFormulas } from './selfStudy';
import { createStudyHash, readStudyTargetFromHash, type StudyMode } from '../utils/hashRouter';
import type { GeneratedQuestionInstance, GradeLevel, SrsCardMetadata } from '../types';

export const SubjectLearning: React.FC = () => {
  const {
    currentUser,
    subjects,
    selectedGrade,
    setSelectedGrade,
    activeSubjectId,
    setActiveSubjectId,
    flashcards,
    srsMetadata,
    rateFlashcardSm2,
    resetFlashcardsSm2,
    questions,
    setRoute,
    setFormulaHandbookOpen,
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

  const [learnMode, setLearnMode] = useState<'study' | 'exam_hub'>('study');
  const [tab, setTab] = useState<StudyMode>(() => readStudyTargetFromHash(window.location.hash)?.mode || 'theory');
  const hasAppliedDefaultGradeRef = useRef(false);

  useEffect(() => {
    const applyTarget = () => {
      const target = readStudyTargetFromHash(window.location.hash);
      const subject = target && subjects.find((item) => item.id === target.subjectId);
      if (!target || !subject) return;
      hasAppliedDefaultGradeRef.current = true;
      setSelectedGrade(subject.grade ?? 10);
      setActiveSubjectId(subject.id);
      setTab(target.mode);
      setLearnMode('study');
      setPracticeAnswers({});
      setCheckedMap({});
      setSelectedCardId('');
    };
    applyTarget();
    window.addEventListener('hashchange', applyTarget);
    window.addEventListener('popstate', applyTarget);
    return () => { window.removeEventListener('hashchange', applyTarget); window.removeEventListener('popstate', applyTarget); };
  }, [subjects, setSelectedGrade, setActiveSubjectId]);

  useEffect(() => {
    if (hasAppliedDefaultGradeRef.current) return;
    hasAppliedDefaultGradeRef.current = true;
    if (selectedGrade === 'ALL' && (!currentUser || currentUser.role === 'STUDENT')) {
      const gradeMatch = currentUser?.className?.match(/(10|11|12)/);
      const defaultGrade = (
        gradeMatch ? Number(gradeMatch[1]) : subjects.find((s) => s.id === activeSubjectId)?.grade ?? 10
      ) as GradeLevel;
      setSelectedGrade(defaultGrade);
    }
  }, [selectedGrade, currentUser, subjects, activeSubjectId, setSelectedGrade]);

  const questionCountBySubject = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const q of questions) {
      counts[q.subjectId] = (counts[q.subjectId] ?? 0) + 1;
    }
    return counts;
  }, [questions]);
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

  const subjectSrsMetadata = useMemo(() => {
    const allowed = new Set(subjectFlashcards.map((fc) => fc.id));
    const filtered: Record<string, SrsCardMetadata> = {};
    for (const [id, meta] of Object.entries(srsMetadata)) {
      if (allowed.has(id)) filtered[id] = meta;
    }
    return filtered;
  }, [subjectFlashcards, srsMetadata]);

  const activeCardId = selectedCardId || subjectFlashcards[0]?.id || '';
  const todayUtcKey = getUtcDateKey();

  // Keyboard Hotkeys for 3D Flashcards (Space, 1, 2, 3, ArrowLeft, ArrowRight)
  useEffect(() => {
    if (tab !== 'flashcards') return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.defaultPrevented ||
        e.repeat ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        !activeCardId ||
        document.querySelector('[role="dialog"][aria-modal="true"]')
      ) {
        return;
      }
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.tagName === 'BUTTON' ||
          target.tagName === 'A' ||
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

  const k12FallbackFormulas = useMemo(() => {
    return getStudyFallbackFormulas(currentSubject);
  }, [currentSubject.baseCode, currentSubject.grade]);

  const hasChapterFormulas = useMemo(
    () => currentSubject.chapters.some((ch) => ch.formulas.length > 0),
    [currentSubject.chapters]
  );

  const handleCopyLatex = async (latex: string, title: string) => {
    try {
      if (!navigator.clipboard) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(latex);
      addToast('success', 'Đã sao chép công thức LaTeX', title);
    } catch {
      addToast(
        'warning',
        'Chưa thể sao chép',
        'Trình duyệt chưa cho phép truy cập bộ nhớ tạm. Bạn có thể chọn và sao chép công thức trực tiếp.'
      );
    }
  };

  const rememberStudyTarget = (subjectId: string, mode: StudyMode) => {
    try { window.history.replaceState(window.history.state, '', createStudyHash(subjectId, mode)); } catch { /* The current lesson remains usable. */ }
  };

  return (
    <>
      {/* Sub-mode Switcher: Chuyên Đề & Flashcard vs Kho Đề PDF Tham Khảo */}
      <div className="max-w-[1440px] mx-auto px-6 pt-6 pb-2 flex flex-wrap items-center justify-between gap-3">
        <UiverseSegmentedTabs
          tabs={[
            { id: 'study', label: '📚 Chuyên Đề & Flashcard' },
            { id: 'exam_hub', label: '📄 Kho Đề PDF Tham Khảo' },
          ]}
          activeId={learnMode}
          onChange={(id) => setLearnMode(id as 'study' | 'exam_hub')}
        />
      </div>

      {learnMode === 'exam_hub' ? (
        <Suspense fallback={<div className="max-w-[1440px] mx-auto px-6 py-12 text-xs font-mono text-[#57534E] dark:text-[#A1A1AA]">Đang tải Kho Đề PDF...</div>}>
          <LazyExamHub />
        </Suspense>
      ) : (
        <div className="max-w-[1440px] mx-auto px-6 pb-8 pt-3 space-y-6">
      {/* Cấp 3 - THPT Switcher Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-2xl bg-[#FFFDF9] dark:bg-[#18181B] border border-[#E6E0D4] dark:border-[#27272A] shadow-xs">
        <div className="space-y-0.5">
          <div className="font-mono text-xs font-bold text-[#F97316] dark:text-[#FB923C]">
            GÓC HỌC TẬP · LỚP 10–12
          </div>
          <p className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
            Chọn lớp và môn học, sau đó ôn công thức, lật thẻ ghi nhớ hoặc luyện bài tập.
          </p>
        </div>

        <UiverseSegmentedTabs
          tabs={[
            { id: 'ALL', label: 'Tất cả lớp', count: subjects.length },
            {
              id: '10',
              label: 'Lớp 10 · Nền tảng',
              count: subjects.filter((s) => (s.grade ?? 10) === 10).length,
            },
            {
              id: '11',
              label: 'Lớp 11 · Chuyên sâu',
              count: subjects.filter((s) => s.grade === 11).length,
            },
            {
              id: '12',
              label: 'Lớp 12 · Tốt nghiệp',
              count: subjects.filter((s) => s.grade === 12).length,
            },
          ]}
          activeId={String(selectedGrade)}
          onChange={(id) => {
            if (id === 'ALL') setSelectedGrade('ALL');
            else setSelectedGrade(Number(id) as 10 | 11 | 12);
            try { window.history.replaceState(window.history.state, '', '#/learn'); } catch {}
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
            const qCount = questionCountBySubject[subj.id] ?? 0;
            const subjTheme = getSubjectTheme(subj.baseCode);
            return (
              <button
                key={subj.id}
                type="button"
                onClick={() => {
                  setActiveSubjectId(subj.id);
                  rememberStudyTarget(subj.id, tab);
                  setPracticeAnswers({});
                  setCheckedMap({});
                  setSelectedCardId('');
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  isSelected
                    ? 'bg-[#F97316] text-white border-[#F97316] shadow-sm'
                    : 'bg-[#FFFDF9] dark:bg-[#18181B] text-[#57534E] dark:text-[#D4D4D8] border-[#E6E0D4] dark:border-[#27272A] shadow-2xs hover:text-[#1C1917] dark:hover:text-[#F4F4F5] hover:bg-[#FAF7F2] dark:hover:bg-[#27272A]'
                }`}
              >
                <span
                  aria-hidden="true"
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: isSelected ? '#FFFFFF' : subjTheme.accentHex }}
                />
                <span>{subj.shortName}</span>
                {qCount === 0 && (
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[10px] font-semibold ${
                      isSelected
                        ? 'bg-white/20 text-white'
                        : 'bg-[#F5F1E8] dark:bg-[#27272A] text-[#78716C] dark:text-[#A1A1AA] border border-[#E6E0D4] dark:border-[#3F3F46]'
                    }`}
                  >
                    Sắp ra mắt
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <UiverseMagicButton size="sm" onClick={() => setRoute('exam')}>
          🛡️ Vào Phòng Thi Xếp Hạng Môn {currentSubject.shortName}
        </UiverseMagicButton>
      </div>

      {/* Subject Banner */}
      {(() => {
        const activeTheme = getSubjectTheme(currentSubject.baseCode);
        return (
      <UiverseSpotlightBentoCard spotlightColor={`${activeTheme.accentHex}1f`} className="overflow-hidden">
        <div
          className="h-1.5 -mx-6 -mt-6 mb-5"
          style={{ backgroundColor: activeTheme.accentHex }}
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
                className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-[11px] font-mono font-bold ${activeTheme.badgeClass}`}
              >
                CHƯƠNG TRÌNH GDPT 2018 · LỚP {currentSubject.grade ?? 10}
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
              { id: 'theory', label: '1. Công thức' },
              {
                id: 'flashcards',
                label: '2. Thẻ ghi nhớ',
                count: subjectFlashcards.length,
              },
              {
                id: 'sandbox',
                label: '3. Luyện tập',
                count: subjectQuestions.length,
              },
            ]}
            activeId={tab}
            onChange={(id) => { setTab(id as StudyMode); rememberStudyTarget(currentSubject.id, id as StudyMode); }}
          />
        </div>
      </UiverseSpotlightBentoCard>
        );
      })()}

      {/* TAB 1: SMART FORMULA SUMMARY */}
      {tab === 'theory' && (
        hasChapterFormulas ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {currentSubject.chapters.map((ch) => (
              <UiverseSpotlightBentoCard key={ch.number}>
                <div className="space-y-4">
                  <div className="flex items-center justify-between border-b border-[#E6E0D4] dark:border-[#27272A] pb-3">
                    <h2 className="text-lg font-bold text-[#1C1917] dark:text-[#F4F4F5]">{ch.title}</h2>
                    <span className="font-mono text-xs font-bold text-[#F97316] dark:text-[#FB923C]">
                      Tiến độ {ch.progress}%
                    </span>
                  </div>

                  <div className="space-y-4">
                    {ch.formulas.length === 0 ? (
                      <p className="text-xs text-[#78716C] dark:text-[#A1A1AA] py-4 text-center border border-dashed border-[#E6E0D4] dark:border-[#3F3F46] rounded-xl">
                        Chương này chưa có công thức riêng.
                      </p>
                    ) : ch.formulas.map((f, idx) => (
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
                            onClick={async () => {
                              try {
                                if (!navigator.clipboard) throw new Error('Clipboard unavailable');
                                await navigator.clipboard.writeText(f.latex);
                                addToast('success', 'Đã sao chép công thức LaTeX', f.title);
                              } catch {
                                addToast(
                                  'warning',
                                  'Chưa thể sao chép',
                                  'Trình duyệt chưa cho phép truy cập bộ nhớ tạm. Bạn có thể chọn và sao chép công thức trực tiếp.'
                                );
                              }
                          }}
                            className="px-2.5 py-1 rounded-lg bg-[#FFFDF9] dark:bg-[#18181B] hover:bg-[#F3EFE6] dark:hover:bg-[#3F3F46] border border-[#E6E0D4] dark:border-[#3F3F46] text-[11px] font-mono font-bold text-[#F97316] dark:text-[#FB923C] cursor-pointer"
                          >
                            📋 Sao chép LaTeX
                          </button>
                        </div>

                        <div className="p-3 rounded-lg bg-[#FFFDF9] dark:bg-[#1E1E22] border border-[#F97316]/35 overflow-x-auto text-center text-[#1C1917] dark:text-[#F4F4F5]">
                          <MathFormula latex={f.latex} block />
                        </div>

                        <p className="text-xs text-[#57534E] dark:text-[#A1A1AA] leading-relaxed">
                          💡 Ghi chú giải nhanh: <RichMathText text={f.note} />
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </UiverseSpotlightBentoCard>
            ))}
          </div>
        ) : k12FallbackFormulas.length > 0 ? (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-[#FFFDF9] dark:bg-[#18181B] border border-[#E6E0D4] dark:border-[#27272A]">
              <div className="space-y-0.5">
                <div className="font-mono text-xs font-bold text-[#F97316] dark:text-[#FB923C]">
                  SỔ TAY CÔNG THỨC THPT THAM KHẢO · {currentSubject.name.toUpperCase()}
                </div>
                <p className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
                  Hiển thị bộ công thức trọng tâm từ Sổ tay K12 trong khi giáo viên chưa bổ sung công thức riêng cho chương.
                </p>
              </div>
              <UiverseNeoBrutalButton
                accent="amber"
                size="sm"
                onClick={() => setFormulaHandbookOpen(true)}
              >
                📘 Mở Sổ tay Công thức K12
              </UiverseNeoBrutalButton>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {k12FallbackFormulas.map((f) => (
                <UiverseSpotlightBentoCard key={f.id}>
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="font-mono text-[10px] font-bold text-[#F97316] dark:text-[#FB923C]">
                          {f.topic} · {f.gradeRange}
                        </span>
                        <h3 className="text-sm font-bold text-[#1C1917] dark:text-[#F4F4F5] mt-0.5">
                          {f.title}
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleCopyLatex(f.tex, f.title)}
                        className="px-2.5 py-1 rounded-lg bg-[#FFFDF9] dark:bg-[#18181B] hover:bg-[#F3EFE6] dark:hover:bg-[#3F3F46] border border-[#E6E0D4] dark:border-[#3F3F46] text-[11px] font-mono font-bold text-[#F97316] dark:text-[#FB923C] cursor-pointer shrink-0"
                      >
                        📋 Sao chép LaTeX
                      </button>
                    </div>

                    <div className="p-3 rounded-lg bg-[#FAF7F2] dark:bg-[#1E1E22] border border-[#F97316]/35 overflow-x-auto text-center text-[#1C1917] dark:text-[#F4F4F5]">
                      <MathFormula latex={f.tex} block />
                    </div>

                    <p className="text-xs text-[#57534E] dark:text-[#A1A1AA] leading-relaxed">
                      💡 <RichMathText text={f.note} />
                    </p>
                  </div>
                </UiverseSpotlightBentoCard>
              ))}
            </div>
          </div>
        ) : (
          <div className="text-center py-12 border border-dashed border-[#E6E0D4] dark:border-[#3F3F46] rounded-2xl bg-[#FFFDF9] dark:bg-[#18181B] p-8 space-y-4">
            <div className="text-3xl">📖</div>
            <h3 className="font-display font-bold text-lg text-[#1C1917] dark:text-[#F4F4F5]">
              Môn {currentSubject.name} chưa có công thức chuyên đề được nạp
            </h3>
            <p className="text-xs text-[#57534E] dark:text-[#A1A1AA] max-w-md mx-auto leading-relaxed">
              Giáo viên hoặc Quản trị viên có thể bổ sung công thức trong Cổng Quản Trị. Bạn vẫn có thể tra cứu Sổ tay K12 (Toán, Lí, Hóa) hoặc luyện tập môn Toán ngay.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              <UiverseNeoBrutalButton
                accent="amber"
                size="sm"
                onClick={() => setFormulaHandbookOpen(true)}
              >
                📘 Mở Sổ tay Công thức K12
              </UiverseNeoBrutalButton>
              <UiverseNeoBrutalButton
                accent="cyan"
                size="sm"
                onClick={() => setTab('flashcards')}
              >
                📚 Xem Thẻ ghi nhớ
              </UiverseNeoBrutalButton>
            </div>
          </div>
        )
      )}

      {/* TAB 2: 3D FLASHCARD DECK WITH ANKI SM-2 SPACED REPETITION */}
      {tab === 'flashcards' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                Ôn từng thẻ, nhớ lâu hơn
              </h2>
              <p className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
                Nhấn vào thẻ để lật 180 độ theo trục Y. Chọn mức độ phản xạ bên dưới để
                thuật toán SM-2 tự động tính khoảng cách ngày ôn tập tiếp theo.
              </p>
            </div>
            <div className="px-3 py-1.5 rounded-xl bg-[#FAF7F2] dark:bg-[#18181B] border border-[#E6E0D4] dark:border-[#27272A] text-[11px] font-mono text-[#57534E] dark:text-[#A1A1AA]">
              ⌨️ Phím tắt: <strong className="text-[#F97316] dark:text-[#FB923C]">[Space]</strong> Lật thẻ ·{' '}
              <strong className="text-[#E11D48] dark:text-[#FB7185]">[1]</strong> Quên ·{' '}
              <strong className="text-[#D97706] dark:text-[#FBBF24]">[2]</strong> Mơ hồ ·{' '}
              <strong className="text-[#059669] dark:text-[#34D399]">[3]</strong> Thuộc ·{' '}
              <strong className="text-[#1C1917] dark:text-[#F4F4F5]">[←/→]</strong> Chuyển thẻ
            </div>
          </div>

          {subjectFlashcards.length === 0 ? (
            <div className="space-y-6">
              <div className="text-center py-10 border border-dashed border-[#E6E0D4] dark:border-[#3F3F46] rounded-2xl bg-[#FFFDF9] dark:bg-[#18181B] p-6 sm:p-8 space-y-3">
                <div className="text-3xl">📚</div>
                <h3 className="font-display font-bold text-lg text-[#1C1917] dark:text-[#F4F4F5]">
                  Chuyên đề môn {currentSubject.name} hiện chưa có thẻ nhớ SM-2 riêng
                </h3>
                <p className="text-xs text-[#57534E] dark:text-[#A1A1AA] max-w-md mx-auto">
                  {k12FallbackFormulas.length > 0
                    ? 'Bạn có thể lật thẻ ôn nhanh từ Sổ tay Công thức THPT bên dưới hoặc chuyển sang tab Công thức / Luyện tập.'
                    : 'Bạn có thể chuyển sang tab Công thức hoặc Luyện tập, hoặc mở Sổ tay Công thức K12 để tiếp tục ôn tập.'}
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  <UiverseNeoBrutalButton accent="amber" size="sm" onClick={() => setTab('theory')}>
                    📖 Xem Công thức
                  </UiverseNeoBrutalButton>
                  <UiverseNeoBrutalButton accent="cyan" size="sm" onClick={() => setFormulaHandbookOpen(true)}>
                    📘 Sổ tay Công thức K12
                  </UiverseNeoBrutalButton>
                  <UiverseNeoBrutalButton accent="emerald" size="sm" onClick={() => setTab('sandbox')}>
                    🎯 Luyện tập
                  </UiverseNeoBrutalButton>
                </div>
              </div>

              {k12FallbackFormulas.length > 0 && (
                <div className="space-y-3">
                  <div className="text-xs font-mono font-bold text-[#F97316] dark:text-[#FB923C]">
                    THẺ LẬT ÔN NHANH TỪ SỔ TAY THPT ({k12FallbackFormulas.length} THẺ THAM KHẢO)
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {k12FallbackFormulas.map((f) => (
                      <UiverseFlipFlashcard
                        key={f.id}
                        frontTitle={f.title}
                        frontPrompt={`${f.topic} · ${f.gradeRange}`}
                        backTitle="Công thức chuẩn THPT"
                        backExplanation={f.note}
                        backLatex={f.tex}
                        accentColor={currentSubject.accentColor}
                        flipped={!!flippedCardMap[f.id]}
                        onFlipChange={(next) =>
                          setFlippedCardMap((prev) => ({ ...prev, [f.id]: next }))
                        }
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <>
              {/* v2.0 Anki SM-2 Timeline Bar */}
              <UiverseSrsTimelineBar
                currentCardId={activeCardId}
                metadata={srsMetadata[activeCardId]}
                allMetadata={subjectSrsMetadata}
                onRateQuality={(q) => rateFlashcardSm2(activeCardId, q)}
                onResetSchedule={() => resetFlashcardsSm2(subjectFlashcards.map((c) => c.id))}
              />

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {subjectFlashcards.map((fc) => {
                  const meta = srsMetadata[fc.id];
                  const isFocused = fc.id === activeCardId;
                  const baseline = getSm2ReviewBaseline(meta, fc.id);
                  const hardDays = calculateSm2SrsMetadata(baseline, 3).intervalDays;
                  const goodDays = calculateSm2SrsMetadata(baseline, 4).intervalDays;
                  const easyDays = calculateSm2SrsMetadata(baseline, 5).intervalDays;
                  const ratedToday = meta?.lastReviewedDate === todayUtcKey;
                  const nextReviewDateStr = meta?.nextReviewDate?.slice(0, 10);
                  const nextReviewLabel = !nextReviewDateStr
                    ? 'Chưa ôn'
                    : nextReviewDateStr <= todayUtcKey
                    ? 'Hôm nay'
                    : nextReviewDateStr;
                  return (
                    <div
                      key={fc.id}
                      onClick={() => setSelectedCardId(fc.id)}
                      className={`space-y-3 p-2.5 rounded-2xl transition-all ${
                        isFocused ? 'ring-2 ring-[#F97316] bg-[#FFFDF9]/70 dark:bg-[#18181B]/70' : ''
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
                          Chu kỳ: <strong className="text-[#F97316] dark:text-[#FB923C]">+{Math.min(MAX_SM2_INTERVAL_DAYS, Math.max(1, meta?.intervalDays ?? 1))} ngày</strong>
                        </span>
                        <span>
                          Ôn tiếp: <strong className="text-[#059669] dark:text-[#34D399]">{nextReviewLabel}</strong>
                        </span>
                      </div>

                      <div className="grid grid-cols-4 gap-1.5">
                        {[
                          { q: 1 as const, label: 'Quên (1d)', col: 'border-[#E11D48]/50 text-[#BE123C] dark:text-[#FB7185] bg-[#FFF1F2] dark:bg-[#E11D48]/15' },
                          { q: 3 as const, label: `Khó (+${hardDays}d)`, col: 'border-[#D97706]/50 text-[#B45309] dark:text-[#FBBF24] bg-[#FFFBEB] dark:bg-[#D97706]/15' },
                          { q: 4 as const, label: `Tốt (+${goodDays}d)`, col: 'border-[#F97316]/50 text-[#C2410C] dark:text-[#FB923C] bg-[#FFF7ED] dark:bg-[#F97316]/15' },
                          { q: 5 as const, label: `Thuộc (+${easyDays}d)`, col: 'border-[#059669]/60 text-[#047857] dark:text-[#34D399] bg-[#ECFDF5] dark:bg-[#059669]/15' },
                        ].map((btn) => (
                          <button
                            key={btn.q}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedCardId(fc.id);
                              rateFlashcardSm2(fc.id, btn.q);
                            }}
                            className={`py-1.5 px-1.5 rounded-xl border text-[10px] font-mono font-bold hover:brightness-95 transition-all cursor-pointer ${btn.col} ${
                              ratedToday && meta?.lastQuality === btn.q ? 'ring-2 ring-current' : ''
                            }`}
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
                Luyện tập và nhận gợi ý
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
            {subjectQuestions.length === 0 ? (
              <div className="text-center py-12 border border-dashed border-[#E6E0D4] dark:border-[#3F3F46] rounded-2xl bg-[#FFFDF9] dark:bg-[#18181B] p-8 space-y-3">
                <div className="text-3xl">🎯</div>
                <h3 className="font-display font-bold text-lg text-[#1C1917] dark:text-[#F4F4F5]">
                  Môn {currentSubject.name} hiện chưa có câu hỏi luyện tập trong kho
                </h3>
                <p className="text-xs text-[#57534E] dark:text-[#A1A1AA] max-w-md mx-auto">
                  Bạn có thể quay lại xem Công thức, mở Sổ tay K12 hoặc chuyển sang Toán 10 / Phòng Thi để làm đề luyện tập ngay.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  <UiverseNeoBrutalButton accent="amber" size="sm" onClick={() => setTab('theory')}>
                    📖 Xem Công thức
                  </UiverseNeoBrutalButton>
                  <UiverseNeoBrutalButton
                    accent="cyan"
                    size="sm"
                    onClick={() => {
                      setSelectedGrade('ALL');
                      setActiveSubjectId('math10');
                    }}
                  >
                    📐 Chuyển sang Toán 10
                  </UiverseNeoBrutalButton>
                  <UiverseNeoBrutalButton accent="emerald" size="sm" onClick={() => setRoute('exam')}>
                    🏛️ Mở Phòng Thi
                  </UiverseNeoBrutalButton>
                </div>
              </div>
            ) : (
              subjectQuestions.map((inst, idx) => {
              const userAns = practiceAnswers[inst.instanceId];
              const isChecked = !!checkedMap[inst.instanceId];
              const gradeRes = isChecked
                ? gradeQuestionInstance(inst, userAns)
                : null;

              return (
                <UiverseSpotlightBentoCard key={inst.instanceId}>
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono font-bold text-[#F97316] dark:text-[#FB923C]">
                      <span>
                        CÂU {idx + 1} · {inst.topicName} · MỨC ĐỘ TIER {inst.difficultyTier}
                      </span>
                      <div className="flex items-center gap-3">
                        <span className="text-[#57534E] dark:text-[#A1A1AA]">Định dạng: {inst.questionType}</span>
                        <button
                          type="button"
                          onClick={() => setSocraticTarget(inst)}
                          className="px-3 py-1 rounded-lg bg-[#FFF7ED] dark:bg-orange-950/50 hover:bg-[#FFEDD5] dark:hover:bg-orange-900/60 border border-[#F97316]/40 text-[#C2410C] dark:text-[#FB923C] font-bold cursor-pointer"
                        >
                          🤖 Hỏi Gia Sư Socratic (3 Bước)
                        </button>
                      </div>
                    </div>

                    <p className="text-base font-medium text-[#1C1917] dark:text-[#F4F4F5] leading-relaxed">
                      <RichMathText text={inst.renderedContent} />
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
                                  <strong className="font-mono text-[#F97316] dark:text-[#FB923C] mr-2">
                                    {stmt.id})
                                  </strong>
                                  <RichMathText text={stmt.text} />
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
                        starterCode={inst.starterCode ?? ''}
                        functionName={inst.functionName ?? 'solve'}
                        testCases={inst.testCases ?? []}
                        value={userAns ?? inst.starterCode ?? ''}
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
                          ✓ Kiểm tra và xem lời giải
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
                      <div className="p-4 rounded-xl bg-[#FAF7F2] dark:bg-[#1E1E22] border border-[#F97316]/40 text-xs sm:text-sm text-[#1C1917] dark:text-[#F4F4F5] space-y-2">
                        <div className="font-bold text-[#F97316] dark:text-[#FB923C]">
                          📘 Lời giải chi tiết:
                        </div>
                        <p><RichMathText text={inst.explanationText} /></p>
                        {inst.explanationLatex && (
                          <MathFormula latex={inst.explanationLatex} />
                        )}
                      </div>
                    )}
                  </div>
                </UiverseSpotlightBentoCard>
              );
            })
            )}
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
      )}
    </>
  );
};

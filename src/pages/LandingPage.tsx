import React, { useState, useMemo } from 'react';
import {
  Flame,
  Sparkles,
  ShieldCheck,
  Swords,
  ArrowRight,
  Compass,
  BookOpen,
  Cpu,
  GraduationCap,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  UiverseMagicButton,
  UiverseNeoBrutalButton,
  UiverseSpotlightBentoCard,
  UiverseFlipFlashcard,
  UiverseHexagonRadio,
  UiverseTrustShield,
  UiverseRadarChartCard,
  UiverseCodeTerminal,
} from '../components/uiverse';
import { MathFormula } from '../components/uiverse/MathFormula';
import { KienMascot } from '../components/mascot/KienMascot';
import { getKienRankInfo } from '../utils/kienRanks';
import { generateIsomorphicQuestion } from '../utils/fairnessEngine';
import { playSuccessChime, playMechanicalClick } from '../utils/soundEffects';

const SAMPLE_ASK_PROMPTS = [
  { label: 'Tìm đỉnh Parabol Toán 10', subjectId: 'math10' },
  { label: 'Định luật II Newton F = ma', subjectId: 'phys10' },
  { label: 'Biến thiên Enthalpy chuẩn Hóa 10', subjectId: 'chem10' },
  { label: 'Viết hàm đệ quy Python 3', subjectId: 'cs10' },
];

const SUBJECT_PASTEL_THEMES: Record<
  string,
  { bar: string; bg: string; border: string; text: string }
> = {
  math: {
    bar: '#2563EB',
    bg: 'bg-[#EFF6FF] dark:bg-[#1E3A8A]/20',
    border: 'border-[#BFDBFE] dark:border-[#3B82F6]/35',
    text: 'text-[#1D4ED8] dark:text-[#60A5FA]',
  },
  phys: {
    bar: '#D97706',
    bg: 'bg-[#FFFBEB] dark:bg-[#78350F]/25',
    border: 'border-[#FDE68A] dark:border-[#F59E0B]/35',
    text: 'text-[#B45309] dark:text-[#FBBF24]',
  },
  chem: {
    bar: '#7C3AED',
    bg: 'bg-[#F5F3FF] dark:bg-[#4C1D95]/25',
    border: 'border-[#DDD6FE] dark:border-[#8B5CF6]/35',
    text: 'text-[#6D28D9] dark:text-[#C4B5FD]',
  },
  bio: {
    bar: '#059669',
    bg: 'bg-[#ECFDF5] dark:bg-[#064E3B]/25',
    border: 'border-[#A7F3D0] dark:border-[#10B981]/35',
    text: 'text-[#047857] dark:text-[#34D399]',
  },
  cs: {
    bar: '#4F46E5',
    bg: 'bg-[#EEF2FF] dark:bg-[#312E81]/25',
    border: 'border-[#C7D2FE] dark:border-[#6366F1]/35',
    text: 'text-[#4338CA] dark:text-[#A5B4FC]',
  },
  lit: {
    bar: '#E11D48',
    bg: 'bg-[#FFF1F2] dark:bg-[#881337]/25',
    border: 'border-[#FECDD3] dark:border-[#F43F5E]/35',
    text: 'text-[#BE123C] dark:text-[#FDA4AF]',
  },
  eng: {
    bar: '#DB2777',
    bg: 'bg-[#FDF2F8] dark:bg-[#831843]/25',
    border: 'border-[#FBCFE8] dark:border-[#EC4899]/35',
    text: 'text-[#BE185D] dark:text-[#F472B6]',
  },
  hist: {
    bar: '#B45309',
    bg: 'bg-[#FFF7ED] dark:bg-[#7C2D12]/25',
    border: 'border-[#FED7AA] dark:border-[#F97316]/35',
    text: 'text-[#C2410C] dark:text-[#FB923C]',
  },
};

export const LandingPage: React.FC = () => {
  const { setRoute, currentUser, questions, users, subjects, setActiveSubjectId } = useApp();

  const [heroAnswer, setHeroAnswer] = useState<'A' | 'B' | 'C' | 'D' | null>(null);
  const [isomorphicSeedTick, setIsomorphicSeedTick] = useState(1);
  const [askInput, setAskInput] = useState('Tìm tọa độ đỉnh Parabol y = ax² + bx + c như thế nào?');
  const [askSubjectId, setAskSubjectId] = useState('math10');

  const grade10Subjects = useMemo(
    () => subjects.filter((s) => (s.grade ?? 10) === 10).slice(0, 8),
    [subjects]
  );

  const heroQuestion = questions[0];
  const heroInstance = useMemo(
    () => generateIsomorphicQuestion(heroQuestion, `hero_guest_${isomorphicSeedTick}`),
    [heroQuestion, isomorphicSeedTick]
  );

  const studentAInstance = useMemo(
    () => generateIsomorphicQuestion(questions[6], `student_A_${isomorphicSeedTick}`),
    [questions, isomorphicSeedTick]
  );
  const studentBInstance = useMemo(
    () => generateIsomorphicQuestion(questions[6], `student_B_${isomorphicSeedTick + 99}`),
    [questions, isomorphicSeedTick]
  );

  const top3Students = useMemo(
    () =>
      users
        .filter((u) => u.isRankedEligible && !u.isImmutableRoot)
        .sort((a, b) => b.eloRating - a.eloRating)
        .slice(0, 3),
    [users]
  );

  const pythonDemoQuestion = questions.find((q) => q.questionType === 'PYTHON_CODING')!;

  const handleAskKienSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    playMechanicalClick();
    if (currentUser) {
      setActiveSubjectId(askSubjectId);
    }
    setRoute('learn');
  };

  return (
    <div
      className={
        currentUser
          ? 'min-h-screen pb-20 bg-dot-grid'
          : 'min-h-[calc(100vh-68px)] bg-dot-grid flex flex-col justify-center'
      }
    >
      {/* ================================================================== */}
      {/* HERO SECTION (DEEPTRACK STORYTELLING + CHIBI KIẾN + HỎI KIẾN BAR)  */}
      {/* ================================================================== */}
      <section
        className={`relative overflow-hidden pt-10 pb-14 ${
          currentUser ? 'border-b border-[#E6E0D4] dark:border-[#27272A]' : ''
        }`}
      >
        <div
          className="pointer-events-none absolute -top-36 left-1/2 -translate-x-1/2 w-[920px] h-[420px] rounded-full opacity-55 dark:opacity-25 blur-[130px]"
          style={{
            background:
              'radial-gradient(circle, rgba(243,112,33,0.32) 0%, rgba(2,132,199,0.28) 52%, transparent 82%)',
          }}
        />

        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          {/* Left Column */}
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex flex-wrap items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#FFF7ED] dark:bg-[#F37021]/15 border border-[#FED7AA] dark:border-[#F37021]/35 text-[11px] font-mono font-bold text-[#C2410C] dark:text-[#FB923C]">
              <Sparkles className="w-3.5 h-3.5 text-[#F37021]" />
              <span>FPT SCHOOL × DEEP LEARNING · GDPT 2018 · 100% FAIR-PLAY</span>
            </div>

            <h1
              className="font-display text-3xl sm:text-5xl lg:text-[52px] font-extrabold tracking-tight leading-[1.12] text-[#1C1917] dark:text-[#F4F4F5]"
              style={{ textWrap: 'balance' }}
            >
              Chinh Phục THPT Bằng Thực Lực —{' '}
              <span className="bg-gradient-to-r from-[#F37021] via-[#0284C7] to-[#4F46E5] dark:from-[#FB923C] dark:via-[#38BDF8] dark:to-[#818CF8] bg-clip-text text-transparent">
                Học & Thi Đẳng Cấu Cùng Kiến
              </span>
            </h1>

            <p className="text-base sm:text-[17px] text-[#57534E] dark:text-[#A1A1AA] max-w-2xl leading-relaxed">
              Hệ thống luyện đề đẳng cấu chống chép bài, thẻ lật 3D Spaced Repetition, trình chạy code
              Python 3 trực tuyến và đấu trường 1v1 tính điểm ELO chuẩn mực cho cả 3 bộ SGK
              (Kết nối tri thức, Chân trời sáng tạo, Cánh diều).
            </p>

            {/* Interactive "Hỏi Kiến" Prompt Bar */}
            <form
              onSubmit={handleAskKienSubmit}
              className="p-2 rounded-2xl bg-[#FFFDF9] dark:bg-[#18181B] border border-[#DFD7C8] dark:border-[#3F3F46] shadow-[0_12px_28px_-8px_rgba(120,105,80,0.12)] flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
            >
              <div className="flex items-center gap-2.5 flex-1 px-2.5">
                <KienMascot expression="hint" size={34} headOnly animate={false} />
                <input
                  type="text"
                  value={askInput}
                  onChange={(e) => setAskInput(e.target.value)}
                  aria-label="Hỏi Kiến bất kỳ chuyên đề nào"
                  placeholder="Hỏi Kiến chuyên đề Toán, Lý, Hóa, Tin THPT..."
                  className="w-full bg-transparent text-xs sm:text-sm font-medium text-[#1C1917] dark:text-[#F4F4F5] placeholder:text-[#8A847C] outline-none py-2"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2.5 rounded-xl bg-[#F37021] hover:bg-[#EA580C] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0 shadow-sm"
              >
                <span>Hỏi Kiến ngay</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </form>

            {/* Quick Sample Prompt Chips */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-mono font-bold text-[#78716C] dark:text-[#A1A1AA]">
                Gợi ý nhanh:
              </span>
              {SAMPLE_ASK_PROMPTS.map((item) => (
                <button
                  key={item.subjectId}
                  type="button"
                  onClick={() => {
                    playMechanicalClick();
                    setAskInput(item.label);
                    setAskSubjectId(item.subjectId);
                  }}
                  className={`px-2.5 py-1 rounded-full border text-[11px] font-semibold transition-all cursor-pointer ${
                    askSubjectId === item.subjectId
                      ? 'bg-[#FFF7ED] dark:bg-[#F37021]/20 border-[#F37021] text-[#C2410C] dark:text-[#FB923C]'
                      : 'bg-[#FFFDF9] dark:bg-[#18181B] border-[#E6E0D4] dark:border-[#3F3F46] text-[#57534E] dark:text-[#A1A1AA] hover:border-[#0284C7]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {/* Primary CTAs */}
            <div className="flex flex-wrap items-center gap-3.5 pt-1">
              <UiverseMagicButton
                size="lg"
                onClick={() => setRoute(currentUser ? 'dashboard' : 'auth')}
              >
                🚀 {currentUser ? 'Vào Bàn Học Ngay' : 'Bắt Đầu Học Ngay'}
              </UiverseMagicButton>

              <UiverseNeoBrutalButton accent="emerald" size="lg" onClick={() => setRoute('exam_hub')}>
                📚 Kho 1.642 Đề & 415 Dạng
              </UiverseNeoBrutalButton>

              <UiverseNeoBrutalButton accent="cyan" size="lg" onClick={() => setRoute('arena')}>
                ⚔️ Đấu Trường 1v1
              </UiverseNeoBrutalButton>

              <UiverseNeoBrutalButton accent="indigo" size="lg" onClick={() => setRoute('exam')}>
                🛡️ Phòng Thi FairPlay
              </UiverseNeoBrutalButton>
            </div>

            {/* Hero Stats */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 max-w-2xl pt-3 border-t border-[#E6E0D4] dark:border-[#27272A]">
              <div>
                <div className="font-mono text-xl sm:text-2xl font-black text-[#1C1917] dark:text-[#F4F4F5] tabular-nums">
                  1.642 Đề
                </div>
                <div className="text-[11px] text-[#57534E] dark:text-[#A1A1AA]">
                  Sở GD&ĐT & Chuyên (6–12)
                </div>
              </div>
              <div>
                <div className="font-mono text-xl sm:text-2xl font-black text-[#0284C7] dark:text-[#38BDF8] tabular-nums">
                  415 Dạng
                </div>
                <div className="text-[11px] text-[#57534E] dark:text-[#A1A1AA]">
                  33.694 Câu & 30 PDF Gốc
                </div>
              </div>
              <div>
                <div className="font-mono text-xl sm:text-2xl font-black text-[#4F46E5] dark:text-[#818CF8] tabular-nums">
                  8 Môn
                </div>
                <div className="text-[11px] text-[#57534E] dark:text-[#A1A1AA]">
                  Chuẩn GDPT 2018 THPT
                </div>
              </div>
              <div>
                <div className="font-mono text-xl sm:text-2xl font-black text-[#059669] dark:text-[#34D399] tabular-nums">
                  100%
                </div>
                <div className="text-[11px] text-[#57534E] dark:text-[#A1A1AA]">
                  Fair-Play Zero Pay2Win
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Chibi Kiến Hero Stage + Floating Stat Cards */}
          <div className="lg:col-span-5">
            <div className="relative rounded-[28px] bg-[#FFFDF9] dark:bg-[#18181B] border border-[#E6E0D4] dark:border-[#27272A] shadow-[0_24px_54px_-14px_rgba(120,105,80,0.16)] dark:shadow-[0_24px_54px_-14px_rgba(0,0,0,0.55)] p-6 sm:p-8 overflow-hidden">
              <div
                className="pointer-events-none absolute inset-4 rounded-[36px] opacity-80 dark:opacity-35"
                style={{
                  background:
                    'radial-gradient(circle at 50% 45%, rgba(254, 215, 170, 0.55) 0%, rgba(186, 230, 253, 0.35) 55%, transparent 78%)',
                }}
              />

              {/* Top Floating Pill */}
              <div className="relative z-10 flex items-center justify-between gap-2 mb-3">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#ECFDF5] dark:bg-[#064E3B]/60 border border-[#A7F3D0] dark:border-[#10B981]/40 text-[#065F46] dark:text-[#6EE7B7] font-mono text-[11px] font-bold">
                  ✓ +20 XP Nhịp Học Hôm Nay
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FFFBEB] dark:bg-[#78350F]/60 border border-[#FDE68A] dark:border-[#F59E0B]/40 text-[#B45309] dark:text-[#FDE68A] font-mono text-[11px] font-bold">
                  <Flame className="w-3.5 h-3.5 fill-[#D97706] text-[#D97706]" />
                  Chuỗi Ngày
                </span>
              </div>

              {/* Hero Chibi Mascot Illustration */}
              <div className="relative z-10 flex flex-col items-center justify-center py-2">
                <img
                  src="/assets/aistudio/kien-chibi_4b2a782e.svg"
                  alt="Linh vật Kiến Deep Learning"
                  className="w-56 sm:w-64 h-auto object-contain kien-float drop-shadow-[0_18px_28px_rgba(243,112,33,0.22)]"
                />
              </div>

              {/* Bottom Mission Strip inside Hero Card */}
              <div className="relative z-10 mt-3 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    if (currentUser) {
                      setActiveSubjectId('math10');
                    }
                    setRoute('learn');
                  }}
                  className="p-3 rounded-2xl bg-[#FAF7F2] dark:bg-[#27272A] border border-[#E6E0D4] dark:border-[#3F3F46] hover:border-[#0284C7] text-left transition-all cursor-pointer group"
                >
                  <div className="text-[10px] font-mono font-bold text-[#0284C7] dark:text-[#38BDF8] uppercase">
                    Nhiệm vụ gợi ý
                  </div>
                  <div className="text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5] mt-0.5 group-hover:text-[#0284C7]">
                    Thử 3D Flashcard & Lý thuyết →
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setRoute('exam')}
                  className="p-3 rounded-2xl bg-[#FAF7F2] dark:bg-[#27272A] border border-[#E6E0D4] dark:border-[#3F3F46] hover:border-[#F37021] text-left transition-all cursor-pointer group"
                >
                  <div className="text-[10px] font-mono font-bold text-[#F37021] uppercase">
                    Kiểm tra công bằng
                  </div>
                  <div className="text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5] mt-0.5 group-hover:text-[#F37021]">
                    Làm đề Đẳng cấu 15p →
                  </div>
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {currentUser && (
        <>
          {/* ================================================================== */}
          {/* INTERACTIVE LIVE SANDBOX: ISOMORPHIC QUIZ + 3D FLIP FLASHCARD      */}
          {/* ================================================================== */}
          <section className="max-w-[1440px] mx-auto px-4 sm:px-6 pt-12 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <p className="text-xs font-mono font-bold text-[#F37021] uppercase tracking-wider">
                  TRẢI NGHIỆM TRỰC TIẾP · ĐÃ MỞ KHÓA THÀNH VIÊN
                </p>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1C1917] dark:text-[#F4F4F5] mt-1">
              Thử Nghiệm Đề Toán Đẳng Cấu & Thẻ Lật 3D SM-2
            </h2>
          </div>
          <KienMascot
            expression={heroAnswer === heroInstance.correctOptionLabel ? 'praise' : 'guide'}
            size={60}
            interactive
            speech="Bấm vào Kiến để đổi biểu cảm, hoặc thử chọn đáp án bên dưới nhé!"
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <UiverseSpotlightBentoCard
            enableTilt
            spotlightColor="rgba(2, 132, 199, 0.10)"
            className="lg:col-span-7 flex flex-col justify-between"
          >
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-mono font-semibold text-[#0284C7] dark:text-[#38BDF8]">
                  TOÁN CẤP 3 (THPT) · ĐỘNG CƠ SINH SỐ LIỆU ĐỘC LẬP
                </div>
                <button
                  type="button"
                  onClick={() => {
                    playMechanicalClick();
                    setHeroAnswer(null);
                    setIsomorphicSeedTick((t) => t + 1);
                  }}
                  className="px-3 py-1 rounded-xl bg-[#FAF7F2] dark:bg-[#27272A] hover:bg-[#F3EFE6] dark:hover:bg-[#3F3F46] border border-[#DFD7C8] dark:border-[#3F3F46] text-xs font-mono text-[#3F3B36] dark:text-[#E4E4E7] cursor-pointer"
                >
                  🎲 Đổi biến số (#Seed {isomorphicSeedTick})
                </button>
              </div>

              <p className="text-sm sm:text-base text-[#1C1917] dark:text-[#F4F4F5] font-medium leading-relaxed">
                {heroInstance.renderedContent}
              </p>

              {heroInstance.formulaLatex && (
                <div className="px-3 py-2.5 rounded-xl bg-[#FAF7F2] dark:bg-[#27272A] border border-[#E6E0D4] dark:border-[#3F3F46] text-center text-[#1C1917] dark:text-[#F4F4F5]">
                  <MathFormula latex={heroInstance.formulaLatex} />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {heroInstance.shuffledOptions?.map((opt) => {
                  const isSelected = heroAnswer === opt.label;
                  const isCorrect =
                    heroAnswer !== null && opt.label === heroInstance.correctOptionLabel;
                  const isWrong = isSelected && opt.label !== heroInstance.correctOptionLabel;

                  return (
                    <UiverseHexagonRadio
                      key={opt.label}
                      label={opt.label}
                      text={opt.text}
                      selected={isSelected}
                      isCorrectAnswer={isCorrect}
                      isWrongSelection={isWrong}
                      onSelect={() => {
                        setHeroAnswer(opt.label);
                        if (opt.label === heroInstance.correctOptionLabel) {
                          playSuccessChime();
                        }
                      }}
                    />
                  );
                })}
              </div>

              {heroAnswer && (
                <div
                  className={`p-3.5 rounded-xl border text-xs ${
                    heroAnswer === heroInstance.correctOptionLabel
                      ? 'bg-[#ECFDF5] dark:bg-[#059669]/15 border-[#059669]/40 text-[#065F46] dark:text-[#34D399]'
                      : 'bg-[#FFF1F2] dark:bg-[#E11D48]/15 border-[#E11D48]/40 text-[#9F1239] dark:text-[#FB7185]'
                  }`}
                >
                  <div className="font-bold">
                    {heroAnswer === heroInstance.correctOptionLabel
                      ? '🎉 Chính xác tuyệt đối! Bạn vừa giải đề sinh tự động.'
                      : `Chưa chính xác! Đáp án đúng của mã đề này là ${heroInstance.correctOptionLabel}.`}
                  </div>
                  <div className="mt-1 opacity-90">{heroInstance.explanationText}</div>
                </div>
              )}
            </div>
          </UiverseSpotlightBentoCard>

          <div className="lg:col-span-5 flex flex-col justify-center">
            <UiverseFlipFlashcard
              frontTitle="Thẻ Lật 3D · Vật Lí THPT (Chạm để lật)"
              frontPrompt="Định luật II Newton và mối liên hệ giữa Hợp lực F, khối lượng m và gia tốc a?"
              frontLatex="\vec{a} = \frac{\vec{F}_{hl}}{m}"
              backTitle="Công Thức Trọng Tâm Chương 2"
              backExplanation="Gia tốc của một vật cùng hướng với lực tác dụng lên vật. Độ lớn của gia tốc tỉ lệ thuận với độ lớn của lực và tỉ lệ nghịch với khối lượng của vật."
              backLatex="F = m \cdot a \quad (\text{Đơn vị: } 1\text{ N} = 1\text{ kg}\cdot\text{m/s}^2)"
            />
          </div>
        </div>
      </section>

      {/* ================================================================== */}
      {/* 8-SUBJECT PASTEL GRID (#mon-hoc)                                   */}
      {/* ================================================================== */}
      <section id="mon-hoc" className="max-w-[1440px] mx-auto px-4 sm:px-6 pt-16 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-mono font-bold text-[#0284C7] dark:text-[#38BDF8] uppercase tracking-wider">
              CHƯƠNG TRÌNH GDPT 2018 · KHỐI 10 – 11 – 12
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1C1917] dark:text-[#F4F4F5] mt-1">
              8 Môn Học Chuẩn Bản Sắc Pastel — Chọn Môn Bắt Đầu Ngay
            </h2>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {grade10Subjects.map((subj) => {
            const theme =
              SUBJECT_PASTEL_THEMES[subj.baseCode || 'math'] || SUBJECT_PASTEL_THEMES.math;
            return (
              <button
                key={subj.id}
                type="button"
                onClick={() => {
                  playMechanicalClick();
                  setActiveSubjectId(subj.id);
                  setRoute('learn');
                }}
                className="group text-left rounded-2xl bg-[#FFFDF9] dark:bg-[#18181B] border border-[#E6E0D4] dark:border-[#27272A] hover:border-[#C7B99E] dark:hover:border-[#3F3F46] shadow-[0_10px_28px_-10px_rgba(120,105,80,0.1)] hover:shadow-[0_18px_36px_-10px_rgba(2,132,199,0.16)] overflow-hidden transition-all hover:-translate-y-0.5 cursor-pointer flex flex-col justify-between"
              >
                <div className="h-1.5 w-full" style={{ backgroundColor: theme.bar }} />
                <div className="p-5 space-y-3 flex-1 flex flex-col justify-between">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`px-2.5 py-0.5 rounded-full border text-[11px] font-mono font-bold ${theme.bg} ${theme.border} ${theme.text}`}
                      >
                        {subj.shortName}
                      </span>
                      <span className="text-[10px] font-mono font-semibold text-[#78716C] dark:text-[#A1A1AA]">
                        {subj.isMandatory ? 'Bắt buộc' : 'Tự chọn'}
                      </span>
                    </div>
                    <h3 className="font-display text-base font-extrabold text-[#1C1917] dark:text-[#F4F4F5] group-hover:text-[#0284C7] dark:group-hover:text-[#38BDF8] transition-colors">
                      {subj.name}
                    </h3>
                    <p className="text-xs text-[#57534E] dark:text-[#A1A1AA] line-clamp-2 leading-relaxed">
                      {subj.description}
                    </p>
                  </div>
                  <div className="pt-2 border-t border-[#E6E0D4]/70 dark:border-[#27272A] flex items-center justify-between text-[11px] font-bold text-[#0284C7] dark:text-[#38BDF8]">
                    <span>{subj.chapters.length} chuyên đề</span>
                    <span className="group-hover:translate-x-0.5 transition-transform">
                      Mở bài học →
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* ================================================================== */}
      {/* BENTO GRID 6 TRỤ CỘT CÔNG NGHỆ FAIR-PLAY (#tinh-nang)              */}
      {/* ================================================================== */}
      <section id="tinh-nang" className="max-w-[1440px] mx-auto px-4 sm:px-6 pt-16 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-mono font-bold text-[#0284C7] dark:text-[#38BDF8]">
              01. KIẾN TRÚC CÔNG BẰNG HỌC THUẬT & UIVERSE ENGINE
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1C1917] dark:text-[#F4F4F5] mt-1">
              6 Trụ Cột Công Nghệ Đảm Bảo 100% Fair-Play Cho Học Sinh Cấp 3 (THPT)
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              playMechanicalClick();
              setIsomorphicSeedTick((t) => t + 1);
            }}
            className="px-4 py-2 rounded-xl bg-[#FFFDF9] dark:bg-[#18181B] border border-[#0284C7]/45 hover:border-[#0284C7] hover:bg-[#F0F9FF] dark:hover:bg-[#0284C7]/20 text-xs font-mono font-semibold text-[#0369A1] dark:text-[#38BDF8] cursor-pointer self-start shadow-sm"
          >
            🔄 Sinh lại biến số 2 đề song song
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <UiverseSpotlightBentoCard
            className="lg:col-span-7"
            spotlightColor="rgba(79, 70, 229, 0.08)"
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-lg font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                  1. Thuật Toán Sinh Đề Đẳng Cấu (Isomorphic Exam Engine)
                </h3>
                <span className="text-xs font-mono font-semibold text-[#059669] dark:text-[#34D399] shrink-0">
                  Sai số độ khó &lt; 1%
                </span>
              </div>
              <p className="text-xs sm:text-sm text-[#57534E] dark:text-[#A1A1AA]">
                Hai học sinh ngồi cạnh nhau nhận cùng ma trận kiến thức Vật lí THPT nhưng số liệu{' '}
                <code className="text-[#0284C7] dark:text-[#38BDF8] font-semibold">m, a</code> và
                thứ tự đáp án A, B, C, D được biến thiên độc lập theo định danh phiên thi:
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
                <div className="p-4 rounded-xl bg-[#FAF7F2] dark:bg-[#27272A]/70 border border-[#93C5FD] dark:border-[#38BDF8]/40 space-y-2">
                  <div className="flex items-center justify-between text-xs font-mono font-semibold text-[#2563EB] dark:text-[#60A5FA]">
                    <span>ĐỀ HỌC SINH A</span>
                    <span>Seed #A-{isomorphicSeedTick}1</span>
                  </div>
                  <p className="text-xs text-[#1C1917] dark:text-[#F4F4F5] leading-relaxed">
                    {studentAInstance.renderedContent}
                  </p>
                  <div className="grid grid-cols-2 gap-1.5 pt-1">
                    {studentAInstance.shuffledOptions?.map((o) => (
                      <div
                        key={o.label}
                        className={`px-2.5 py-1.5 rounded text-xs font-mono border ${
                          o.label === studentAInstance.correctOptionLabel
                            ? 'border-[#059669] bg-[#ECFDF5] dark:bg-[#059669]/20 text-[#047857] dark:text-[#34D399] font-semibold'
                            : 'border-[#E6E0D4] dark:border-[#3F3F46] bg-[#FFFDF9] dark:bg-[#18181B] text-[#57534E] dark:text-[#A1A1AA]'
                        }`}
                      >
                        {o.label}. {o.text}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-[#FAF7F2] dark:bg-[#27272A]/70 border border-[#C4B5FD] dark:border-[#A78BFA]/40 space-y-2">
                  <div className="flex items-center justify-between text-xs font-mono font-semibold text-[#7C3AED] dark:text-[#C084FC]">
                    <span>ĐỀ HỌC SINH B</span>
                    <span>Seed #B-{isomorphicSeedTick}9</span>
                  </div>
                  <p className="text-xs text-[#1C1917] dark:text-[#F4F4F5] leading-relaxed">
                    {studentBInstance.renderedContent}
                  </p>
                  <div className="grid grid-cols-2 gap-1.5 pt-1">
                    {studentBInstance.shuffledOptions?.map((o) => (
                      <div
                        key={o.label}
                        className={`px-2.5 py-1.5 rounded text-xs font-mono border ${
                          o.label === studentBInstance.correctOptionLabel
                            ? 'border-[#059669] bg-[#ECFDF5] dark:bg-[#059669]/20 text-[#047857] dark:text-[#34D399] font-semibold'
                            : 'border-[#E6E0D4] dark:border-[#3F3F46] bg-[#FFFDF9] dark:bg-[#18181B] text-[#57534E] dark:text-[#A1A1AA]'
                        }`}
                      >
                        {o.label}. {o.text}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </UiverseSpotlightBentoCard>

          <UiverseSpotlightBentoCard
            className="lg:col-span-5"
            spotlightColor="rgba(5, 150, 105, 0.08)"
          >
            <div className="h-full flex flex-col justify-between space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                    2. Khiên Chống Gian Lận FairPlayGuard
                  </h3>
                  <UiverseTrustShield score={100} />
                </div>
                <p className="text-xs sm:text-sm text-[#57534E] dark:text-[#A1A1AA]">
                  Giám sát thời gian thực trong Phòng thi & Đấu trường 1v1, bảo vệ tuyệt đối nỗ lực
                  của học sinh trung thực:
                </p>
              </div>

              <div className="space-y-2 text-xs">
                <div className="p-3 rounded-xl bg-[#FAF7F2] dark:bg-[#27272A]/70 border border-[#E6E0D4] dark:border-[#3F3F46] flex items-center justify-between">
                  <span className="text-[#1C1917] dark:text-[#F4F4F5] font-medium">
                    1. Cảnh báo chuyển Tab lần 1
                  </span>
                  <span className="font-mono font-semibold text-[#D97706] dark:text-[#FBBF24]">
                    -2% Trust Score
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-[#FAF7F2] dark:bg-[#27272A]/70 border border-[#E6E0D4] dark:border-[#3F3F46] flex items-center justify-between">
                  <span className="text-[#1C1917] dark:text-[#F4F4F5] font-medium">
                    2. Rời màn hình lần 2 (Làm mờ đề 5s)
                  </span>
                  <span className="font-mono font-semibold text-[#B45309] dark:text-[#F59E0B]">
                    -5% + Ghi Log Admin
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-[#FAF7F2] dark:bg-[#27272A]/70 border border-[#E6E0D4] dark:border-[#3F3F46] flex items-center justify-between">
                  <span className="text-[#1C1917] dark:text-[#F4F4F5] font-medium">
                    3. Vi phạm lần 3 & Phản xạ &lt; 3s
                  </span>
                  <span className="font-mono font-semibold text-[#E11D48] dark:text-[#FB7185]">
                    Thu bài + Khóa cộng ELO
                  </span>
                </div>
              </div>
            </div>
          </UiverseSpotlightBentoCard>

          <UiverseSpotlightBentoCard className="lg:col-span-4">
            <div className="space-y-3">
              <h3 className="text-lg font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                3. Bản Đồ Năng Lực 8 Môn THPT
              </h3>
              <p className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
                Phân tích đa chiều Toán, Lý, Hóa, Sinh, Tin, Văn, Anh, Sử/Địa theo chuẩn GDPT 2018.
              </p>
              <UiverseRadarChartCard
                mastery={{
                  math10: 94,
                  phys10: 88,
                  chem10: 85,
                  cs10: 92,
                  eng10: 90,
                  bio10: 76,
                  lit10: 82,
                  hist10: 80,
                }}
              />
            </div>
          </UiverseSpotlightBentoCard>

          <UiverseSpotlightBentoCard className="lg:col-span-4">
            <div className="h-full flex flex-col justify-between space-y-4">
              <div>
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                    4. Bảng Vàng Thực Lực (ELO)
                  </h3>
                  <button
                    type="button"
                    onClick={() => setRoute('leaderboard')}
                    className="text-xs font-semibold text-[#0284C7] dark:text-[#38BDF8] hover:underline cursor-pointer"
                  >
                    Xem toàn cấp THPT →
                  </button>
                </div>
                <p className="text-xs text-[#57534E] dark:text-[#A1A1AA] mt-1">
                  Tách biệt hoàn toàn với tài khoản Quản trị viên & Giáo viên.
                </p>
              </div>

              <div className="space-y-2.5">
                {top3Students.length > 0 ? (
                  top3Students.map((stu, idx) => {
                    const rank = getKienRankInfo(stu.xpPoints, stu.role);
                    return (
                      <div
                        key={stu.id}
                        className="p-3 rounded-xl bg-[#FAF7F2] dark:bg-[#27272A]/70 border border-[#E6E0D4] dark:border-[#3F3F46] flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-6 h-6 rounded-lg bg-[#EEF2FF] dark:bg-[#4F46E5]/20 border border-[#4F46E5]/40 font-mono text-xs font-bold text-[#3730A3] dark:text-[#A5B4FC] flex items-center justify-center shrink-0">
                            #{idx + 1}
                          </span>
                          <div className="truncate">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5] truncate">
                                {stu.fullName}
                              </span>
                            </div>
                            <div className="mt-0.5 flex items-center gap-1.5">
                              <span className={`title-user-comment ${rank.cls} text-[9px]`}>
                                {rank.title}
                              </span>
                              <span className="text-[10px] text-[#57534E] dark:text-[#A1A1AA] truncate">
                                {stu.className}
                              </span>
                            </div>
                          </div>
                        </div>
                        <div className="shrink-0 text-right">
                          <div className="font-mono text-xs font-bold text-[#0284C7] dark:text-[#38BDF8]">
                            {stu.eloRating} ELO
                          </div>
                          <div className="text-[10px] font-mono font-semibold text-[#059669] dark:text-[#34D399]">
                            Trust {stu.trustScore}%
                          </div>
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className="p-5 rounded-xl bg-[#FAF7F2] dark:bg-[#27272A]/70 border border-[#E6E0D4] dark:border-[#3F3F46] text-center space-y-3">
                    <div className="text-xs font-semibold text-[#1C1917] dark:text-[#F4F4F5]">
                      Mùa giải xếp hạng mới đã sẵn sàng!
                    </div>
                    <button
                      type="button"
                      onClick={() => setRoute(currentUser ? 'exam' : 'auth')}
                      className="px-3.5 py-1.5 rounded-lg bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-bold transition-colors cursor-pointer"
                    >
                      Tham Gia Xếp Hạng Ngay →
                    </button>
                  </div>
                )}
              </div>
            </div>
          </UiverseSpotlightBentoCard>

          <UiverseSpotlightBentoCard className="lg:col-span-4">
            <div className="h-full flex flex-col justify-between space-y-4">
              <div>
                <h3 className="text-lg font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                  5. Minh Bạch & Kháng Cáo
                </h3>
                <p className="text-xs text-[#57534E] dark:text-[#A1A1AA] mt-1">
                  Tự động hoàn trả điểm ELO (Retroactive Fair Recalculation) nếu phát hiện lỗi đề.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="p-3.5 rounded-xl bg-[#FAF7F2] dark:bg-[#27272A]/70 border border-[#E6E0D4] dark:border-[#3F3F46]">
                  <div className="font-mono text-2xl font-extrabold text-[#0284C7] dark:text-[#38BDF8] tabular-nums">
                    {questions.length}+
                  </div>
                  <div className="text-xs text-[#57534E] dark:text-[#A1A1AA] mt-0.5">
                    Mẫu Câu Hỏi Đẳng Cấu
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-[#FAF7F2] dark:bg-[#27272A]/70 border border-[#E6E0D4] dark:border-[#3F3F46]">
                  <div className="font-mono text-2xl font-extrabold text-[#059669] dark:text-[#34D399] tabular-nums">
                    99.9%
                  </div>
                  <div className="text-xs text-[#57534E] dark:text-[#A1A1AA] mt-0.5">
                    Chỉ Số Công Bằng
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-[#FAF7F2] dark:bg-[#27272A]/70 border border-[#E6E0D4] dark:border-[#3F3F46]">
                  <div className="font-mono text-2xl font-extrabold text-[#7C3AED] dark:text-[#C084FC] tabular-nums">
                    4 Dạng
                  </div>
                  <div className="text-xs text-[#57534E] dark:text-[#A1A1AA] mt-0.5">
                    ABCD · Đ/S · Số · Python
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-[#FAF7F2] dark:bg-[#27272A]/70 border border-[#E6E0D4] dark:border-[#3F3F46]">
                  <div className="font-mono text-2xl font-extrabold text-[#F37021] tabular-nums">
                    10 Cấp
                  </div>
                  <div className="text-xs text-[#57534E] dark:text-[#A1A1AA] mt-0.5">
                    Danh Hiệu Kiến Tri Thức
                  </div>
                </div>
              </div>
            </div>
          </UiverseSpotlightBentoCard>

          <UiverseSpotlightBentoCard className="lg:col-span-12">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              <div className="lg:col-span-4 space-y-3">
                <span className="text-xs font-mono font-semibold text-[#0284C7] dark:text-[#38BDF8]">
                  6. TRÌNH CHẤM CODE TIN HỌC THPT TRỰC TUYẾN
                </span>
                <h3 className="text-xl font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                  Thực Hành Python 3 & Chấm Test Cases Tự Động
                </h3>
                <p className="text-xs sm:text-sm text-[#57534E] dark:text-[#A1A1AA] leading-relaxed">
                  {pythonDemoQuestion.contentTemplate}
                </p>
                <div className="pt-2">
                  <UiverseNeoBrutalButton
                    accent="cyan"
                    size="sm"
                    onClick={() => {
                      setActiveSubjectId('cs10');
                      setRoute('learn');
                    }}
                  >
                    Mở Chuyên Đề Tin Học THPT →
                  </UiverseNeoBrutalButton>
                </div>
              </div>
              <div className="lg:col-span-8">
                <UiverseCodeTerminal
                  starterCode={pythonDemoQuestion.starterCode!}
                  functionName={pythonDemoQuestion.functionName!}
                  testCases={pythonDemoQuestion.testCases!}
                />
              </div>
            </div>
          </UiverseSpotlightBentoCard>
        </div>
      </section>

      {/* ================================================================== */}
      {/* 4-STEP LEARNING PATH WITH KIẾN MASCOTS (#lo-trinh)                 */}
      {/* ================================================================== */}
      <section id="lo-trinh" className="max-w-[1440px] mx-auto px-4 sm:px-6 pt-16 space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-mono font-bold text-[#F37021] uppercase tracking-wider">
              LỘ TRÌNH 4 BƯỚC CÙNG LINH VẬT KIẾN
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1C1917] dark:text-[#F4F4F5] mt-1">
              Từ Học Chắc Nền Đến Chinh Phục Đấu Trường ELO
            </h2>
          </div>
          <KienMascot
            expression="celebrate"
            size={70}
            interactive
            speech="Hoàn thành đều 4 bước mỗi tuần để mở khóa huy hiệu Kiến Thông Thái!"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              step: '1',
              title: 'Chẩn Đoán & Ôn 3D Card',
              desc: 'Ôn công thức KaTeX và lật thẻ 3D SM-2 để ghi nhớ sâu kiến thức nền.',
              icon: BookOpen,
              tone: 'border-t-[#2563EB] text-[#2563EB]',
              actionLabel: 'Mở Chuyên đề',
              route: 'learn' as const,
            },
            {
              step: '2',
              title: 'Hỏi Kiến Theo Phương Pháp Socratic',
              desc: 'Kiến gợi ý từng bước tư duy thay vì chép hộ đáp án, giúp hiểu bản chất.',
              icon: Compass,
              tone: 'border-t-[#F37021] text-[#F37021]',
              actionLabel: 'Thực hành ngay',
              route: 'learn' as const,
            },
            {
              step: '3',
              title: 'Thi Đẳng Cấu FairPlay',
              desc: 'Mỗi học sinh nhận một bộ biến số riêng, chấm tự động cả Python 3 Worker.',
              icon: Cpu,
              tone: 'border-t-[#059669] text-[#059669]',
              actionLabel: 'Vào Phòng Thi',
              route: 'exam' as const,
            },
            {
              step: '★',
              title: 'Đấu 1v1 & Leo Rank Kiến',
              desc: 'Thách đấu phòng PIN, tích lũy XP, chuỗi Streak và 10 cấp danh hiệu Kiến.',
              icon: Swords,
              tone: 'border-t-[#7C3AED] text-[#7C3AED]',
              actionLabel: 'Vào Đấu Trường',
              route: 'arena' as const,
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.step}
                className={`rounded-2xl bg-[#FFFDF9] dark:bg-[#18181B] border border-[#E6E0D4] dark:border-[#27272A] border-t-4 ${item.tone.split(' ')[0]} p-5 flex flex-col justify-between gap-4 shadow-xs`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="w-8 h-8 rounded-full bg-[#FAF7F2] dark:bg-[#27272A] border border-[#DFD7C8] dark:border-[#3F3F46] font-mono text-xs font-black flex items-center justify-center text-[#1C1917] dark:text-[#F4F4F5]">
                      {item.step}
                    </span>
                    <Icon className={`w-5 h-5 ${item.tone.split(' ')[1]}`} />
                  </div>
                  <h3 className="font-display text-base font-extrabold text-[#1C1917] dark:text-[#F4F4F5]">
                    {item.title}
                  </h3>
                  <p className="text-xs text-[#57534E] dark:text-[#A1A1AA] leading-relaxed">
                    {item.desc}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setRoute(item.route)}
                  className="text-xs font-bold text-[#0284C7] dark:text-[#38BDF8] hover:underline text-left cursor-pointer"
                >
                  {item.actionLabel} →
                </button>
              </div>
            );
          })}
        </div>

        {/* Teacher LMS Spotlight Strip */}
        <div className="rounded-3xl bg-gradient-to-r from-[#FFF7ED] via-[#FFFDF9] to-[#EFF6FF] dark:from-[#27272A] dark:via-[#18181B] dark:to-[#1E293B] border border-[#E6E0D4] dark:border-[#3F3F46] p-6 sm:p-8 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-[#FFFDF9] dark:bg-[#18181B] border border-[#E6E0D4] dark:border-[#3F3F46] flex items-center justify-center shrink-0">
              <GraduationCap className="w-7 h-7 text-[#F37021]" />
            </div>
            <div className="space-y-1">
              <div className="font-mono text-[11px] font-bold uppercase text-[#F37021]">
                DÀNH CHO GIÁO VIÊN THPT · LMS TÍCH HỢP
              </div>
              <h3 className="font-display text-lg sm:text-xl font-extrabold text-[#1C1917] dark:text-[#F4F4F5]">
                Sinh 4 Mã Đề A/B/C/D Đẳng Cấu & In Đề A4 Trong 1 Nhấp Chuột
              </h3>
              <p className="text-xs sm:text-sm text-[#57534E] dark:text-[#A1A1AA]">
                Giao bài theo lớp học, theo dõi học sinh AT_RISK và chấm tự luận theo thang Rubric.
              </p>
            </div>
          </div>
          <UiverseNeoBrutalButton
            accent="emerald"
            size="md"
            onClick={() => setRoute('teacher')}
          >
            Mở Cổng Giáo Viên (LMS)
          </UiverseNeoBrutalButton>
        </div>
      </section>
        </>
      )}
    </div>
  );
};

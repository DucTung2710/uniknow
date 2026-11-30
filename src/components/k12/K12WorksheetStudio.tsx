import React, { useState, useEffect, useMemo } from 'react';
import {
  Sparkles,
  Copy,
  Check,
  Printer,
  Eye,
  EyeOff,
  BookOpen,
  Layers,
  AlertTriangle,
  Lightbulb,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import {
  UiverseMagicButton,
  UiverseSpotlightBentoCard,
  UiverseQuantumLoader,
} from '../uiverse';
import { MathFormula, RichMathText } from '../uiverse/MathFormula';
import { getClientAuthHeaders } from '../../utils/securityCrypto';
import {
  K12_COMPARISON_MATRIX,
  K12_TEXTBOOK_SETS,
  buildK12WorksheetMarkdownPrompt,
  buildPrintableK12WorksheetHtml,
  computeFourTierCounts,
  detectK12LevelProfile,
  generateDeterministicK12Worksheet,
  getSuggestedTopicsForGradeSubject,
  type K12Grade,
  type K12TextbookSet,
  type K12WorksheetDocument,
  type K12WorksheetGoal,
} from '../../utils/k12WorksheetEngine';
import { playMechanicalClick, playSuccessChime } from '../../utils/soundEffects';

export interface K12StudioPreset {
  grade: K12Grade;
  subject: string;
  topic: string;
  maDang?: string;
}

interface K12WorksheetStudioProps {
  initialPreset?: K12StudioPreset | null;
  onToast?: (type: 'success' | 'warning' | 'error', title: string, message: string) => void;
}

const ALL_GRADES: K12Grade[] = [6, 7, 8, 9, 10, 11, 12];

export const K12WorksheetStudio: React.FC<K12WorksheetStudioProps> = ({
  initialPreset,
  onToast,
}) => {
  const [grade, setGrade] = useState<K12Grade>(initialPreset?.grade || 10);
  const profile = useMemo(() => detectK12LevelProfile(grade), [grade]);

  const [subject, setSubject] = useState<string>(initialPreset?.subject || profile.subjects[0]);
  const [textbookSet, setTextbookSet] = useState<K12TextbookSet>('Kết nối tri thức');
  const [goal, setGoal] = useState<K12WorksheetGoal>(profile.defaultGoal);
  const [topic, setTopic] = useState<string>(
    initialPreset?.topic || getSuggestedTopicsForGradeSubject(grade, profile.subjects[0])[0]
  );
  const [maDang, setMaDang] = useState<string | undefined>(initialPreset?.maDang);
  const [questionCount, setQuestionCount] = useState<number>(10);

  const [showMatrixComparison, setShowMatrixComparison] = useState(false);
  const [loading, setLoading] = useState(false);
  const [worksheet, setWorksheet] = useState<K12WorksheetDocument>(() =>
    generateDeterministicK12Worksheet({
      grade: initialPreset?.grade || 10,
      subject: initialPreset?.subject || 'Toán',
      textbookSet: 'Kết nối tri thức',
      topic: initialPreset?.topic || 'Hàm số bậc hai & Parabol',
      goal: detectK12LevelProfile(initialPreset?.grade || 10).defaultGoal,
      questionCount: 10,
      maDang: initialPreset?.maDang,
    })
  );

  // Interactive student answers & spoiler toggle for Part 3
  const [studentAnswers, setStudentAnswers] = useState<Record<string, string>>({});
  const [showSolutions, setShowSolutions] = useState<boolean>(false);
  const [copiedPrompt, setCopiedPrompt] = useState<boolean>(false);

  // Apply external preset (e.g. from ExamHub 415 patterns tab)
  useEffect(() => {
    if (!initialPreset) return;
    const nextProf = detectK12LevelProfile(initialPreset.grade);
    setGrade(initialPreset.grade);
    setSubject(initialPreset.subject);
    setGoal(nextProf.defaultGoal);
    setTopic(initialPreset.topic);
    setMaDang(initialPreset.maDang);
    const doc = generateDeterministicK12Worksheet({
      grade: initialPreset.grade,
      subject: initialPreset.subject,
      textbookSet,
      topic: initialPreset.topic,
      goal: nextProf.defaultGoal,
      questionCount,
      maDang: initialPreset.maDang,
    });
    setWorksheet(doc);
    setStudentAnswers({});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPreset]);

  const handleGradeChange = (nextGrade: K12Grade) => {
    playMechanicalClick();
    const nextProf = detectK12LevelProfile(nextGrade);
    setGrade(nextGrade);
    const nextSubj = nextProf.subjects.includes(subject) ? subject : nextProf.subjects[0];
    setSubject(nextSubj);
    const nextGoal = nextProf.goals.includes(goal) ? goal : nextProf.defaultGoal;
    setGoal(nextGoal);
    setMaDang(undefined);
    const suggested = getSuggestedTopicsForGradeSubject(nextGrade, nextSubj);
    if (suggested.length > 0) setTopic(suggested[0]);
  };

  const handleSubjectChange = (nextSubject: string) => {
    playMechanicalClick();
    setSubject(nextSubject);
    setMaDang(undefined);
    const suggested = getSuggestedTopicsForGradeSubject(grade, nextSubject);
    if (suggested.length > 0) setTopic(suggested[0]);
  };

  const suggestedTopics = useMemo(
    () => getSuggestedTopicsForGradeSubject(grade, subject),
    [grade, subject]
  );

  const tierCounts = useMemo(() => computeFourTierCounts(questionCount), [questionCount]);

  const handleGenerateWorksheet = async () => {
    playMechanicalClick();
    setLoading(true);
    setStudentAnswers({});
    const payload = {
      grade,
      subject,
      textbookSet,
      topic: topic.trim() || suggestedTopics[0] || 'Chuyên đề trọng tâm',
      goal,
      questionCount,
      maDang,
    };

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5500);
    try {
      const res = await fetch('/api/gemini/k12-worksheet', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getClientAuthHeaders() },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      if (!res.ok) throw new Error('API fallback');
      const data = await res.json();
      if (data?.worksheet) {
        setWorksheet(data.worksheet);
        playSuccessChime();
        onToast?.(
          'success',
          '✨ Đã sinh Phiếu Bài Tập K-12 chuẩn GDPT 2018',
          `${profile.levelLabel} · ${subject} (${tierCounts.nhanBiet} NB · ${tierCounts.thongHieu} TH · ${tierCounts.vanDung} VD · ${tierCounts.vanDungCao} VDC)`
        );
        return;
      }
      throw new Error('Empty payload');
    } catch {
      const localDoc = generateDeterministicK12Worksheet(payload);
      setWorksheet(localDoc);
      playSuccessChime();
      onToast?.(
        'success',
        '✨ Đã khởi tạo Phiếu Bài Tập Chuẩn GDPT 2018',
        `${profile.levelLabel} · ${subject}`
      );
    } finally {
      clearTimeout(timeoutId);
      setLoading(false);
    }
  };

  const handleCopyPrompt = () => {
    playMechanicalClick();
    const md = buildK12WorksheetMarkdownPrompt({
      grade,
      subject,
      textbookSet,
      topic,
      goal,
      questionCount,
      maDang,
    });
    navigator.clipboard?.writeText(md).catch(() => undefined);
    setCopiedPrompt(true);
    setTimeout(() => setCopiedPrompt(false), 2000);
    onToast?.('success', '📋 Đã sao chép Siêu Prompt K-12', 'Có thể dán trực tiếp vào Gemini / ChatGPT.');
  };

  const handleDownloadPrintableHtml = () => {
    playMechanicalClick();
    const html = buildPrintableK12WorksheetHtml(worksheet);
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `phieu-bai-tap-lop-${worksheet.input.grade}.html`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="space-y-5">
      {/* Studio Configuration Card (Single-Primary #F97316 Accent) */}
      <UiverseSpotlightBentoCard spotlightColor="rgba(249, 115, 22, 0.1)">
        <div className="space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E6E0D4] dark:border-[#27272A] pb-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FFF7ED] dark:bg-[#F97316]/15 border border-[#FED7AA] dark:border-[#F97316]/35 text-[11px] font-mono font-bold text-[#C2410C] dark:text-[#FB923C]">
                <Sparkles className="w-3.5 h-3.5" />
                <span>ALL-IN-ONE K-12 ENGINE · TỰ NHẬN DIỆN CẤP 2 (6–9) & CẤP 3 (10–12)</span>
              </div>
              <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#1C1917] dark:text-[#F4F4F5]">
                Trình Sinh Phiếu Bài Tập Rèn Luyện Năng Lực Toàn Diện
              </h2>
              <p className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
                Tự động áp dụng đúng khung GDPT 2018 (KHTN/Sử-Địa tích hợp ở Cấp 2 vs Phân môn sâu & Đúng/Sai a,b,c,d ở Cấp 3).
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowMatrixComparison((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#3F3F46] hover:border-[#F97316] text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5] cursor-pointer"
            >
              <Layers className="w-3.5 h-3.5 text-[#F97316] dark:text-[#FB923C]" />
              <span>So sánh Cấp 2 và Cấp 3</span>
              {showMatrixComparison ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>
          </div>

          {showMatrixComparison && (
            <div className="overflow-x-auto rounded-2xl border border-[#E6E0D4] dark:border-[#27272A]">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAF7F2] dark:bg-[#202024] border-b border-[#E6E0D4] dark:border-[#27272A]">
                  <tr>
                    <th className="px-4 py-2.5 font-bold text-[#1C1917] dark:text-[#F4F4F5]">Tiêu chí</th>
                    <th className="px-4 py-2.5 font-bold text-[#F97316] dark:text-[#FB923C]">
                      Cấp 2 (THCS: Lớp 6 – 9)
                    </th>
                    <th className="px-4 py-2.5 font-bold text-[#F97316] dark:text-[#FB923C]">
                      Cấp 3 (THPT: Lớp 10 – 12)
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E6E0D4] dark:divide-[#27272A]">
                  {K12_COMPARISON_MATRIX.map((row) => (
                    <tr key={row.criterion} className="bg-[#FFFDF9] dark:bg-[#18181B]">
                      <td className="px-4 py-2.5 font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                        {row.criterion}
                      </td>
                      <td className="px-4 py-2.5 text-[#57534E] dark:text-[#A1A1AA]">{row.cap2}</td>
                      <td className="px-4 py-2.5 text-[#57534E] dark:text-[#A1A1AA]">{row.cap3}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Step 1: Grade Selector (Auto-Detects Cấp 2 vs Cấp 3) */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                1. Chọn Khối Lớp (Hệ thống tự nhận diện Cấp học):
              </label>
              <span className="px-2.5 py-0.5 rounded-lg bg-[#FFF7ED] dark:bg-[#F97316]/20 border border-[#FED7AA] dark:border-[#F97316]/40 font-mono text-[11px] font-bold text-[#F97316] dark:text-[#FB923C]">
                Đang kích hoạt: {profile.levelLabel}
              </span>
            </div>

            <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
              {ALL_GRADES.map((g) => {
                const active = grade === g;
                const isCap2 = g <= 9;
                return (
                  <button
                    key={g}
                    type="button"
                    onClick={() => handleGradeChange(g)}
                    className={`px-3 py-2 rounded-xl border text-center transition-all cursor-pointer ${
                      active
                        ? 'bg-[#F97316] border-[#F97316] text-white shadow-xs'
                        : 'bg-[#FAF7F2] dark:bg-[#202024] border-[#E6E0D4] dark:border-[#3F3F46] text-[#1C1917] dark:text-[#F4F4F5] hover:border-[#F97316]'
                    }`}
                  >
                    <div className="text-xs font-extrabold">Lớp {g}</div>
                    <div
                      className={`text-[10px] font-mono ${
                        active ? 'text-white/85' : 'text-[#78716C] dark:text-[#A1A1AA]'
                      }`}
                    >
                      {isCap2 ? 'Cấp 2' : 'Cấp 3'}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Active Auto-Detect Rule Banner */}
          <div className="p-3.5 rounded-2xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A] grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div>
              <div className="font-mono text-[10px] font-bold text-[#F97316] dark:text-[#FB923C] uppercase">
                Cấu trúc Khoa học / Xã hội
              </div>
              <div className="text-[#1C1917] dark:text-[#F4F4F5] font-semibold mt-0.5">
                {profile.scienceStructure}
              </div>
            </div>
            <div>
              <div className="font-mono text-[10px] font-bold text-[#F97316] dark:text-[#FB923C] uppercase">
                Định dạng Câu hỏi
              </div>
              <div className="text-[#1C1917] dark:text-[#F4F4F5] font-semibold mt-0.5">
                {profile.questionFormatSummary}
              </div>
            </div>
            <div>
              <div className="font-mono text-[10px] font-bold text-[#F97316] dark:text-[#FB923C] uppercase">
                Văn phong & Trọng tâm
              </div>
              <div className="text-[#1C1917] dark:text-[#F4F4F5] font-semibold mt-0.5">
                {profile.capstoneFocus}
              </div>
            </div>
          </div>

          {/* Step 2: Subject Chips (Auto-switched for Cấp 2 vs Cấp 3) */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5]">
              2. Chọn Môn Học ({profile.level === 'CAP_2' ? 'Tích hợp THCS' : 'Phân môn chuyên sâu THPT'}):
            </label>
            <div className="flex flex-wrap gap-2">
              {profile.subjects.map((subj) => {
                const active = subject === subj;
                return (
                  <button
                    key={subj}
                    type="button"
                    onClick={() => handleSubjectChange(subj)}
                    className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                      active
                        ? 'bg-[#F97316] border-[#F97316] text-white'
                        : 'bg-[#FAF7F2] dark:bg-[#202024] border-[#E6E0D4] dark:border-[#3F3F46] text-[#57534E] dark:text-[#D4D4D8] hover:border-[#F97316]'
                    }`}
                  >
                    {subj}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 3: Textbook Set, Goal, Question Count, Topic */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-[#57534E] dark:text-[#A1A1AA]">
                Bộ sách giáo khoa
              </label>
              <select
                aria-label="Chọn bộ sách giáo khoa"
                value={textbookSet}
                onChange={(e) => setTextbookSet(e.target.value as K12TextbookSet)}
                className="w-full px-3 py-2.5 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#DFD7C8] dark:border-[#3F3F46] text-xs font-semibold text-[#1C1917] dark:text-[#F4F4F5] outline-none"
              >
                {K12_TEXTBOOK_SETS.map((tb) => (
                  <option key={tb} value={tb}>
                    {tb}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-[#57534E] dark:text-[#A1A1AA]">
                Mục tiêu phiếu bài tập
              </label>
              <select
                aria-label="Chọn mục tiêu phiếu bài tập"
                value={goal}
                onChange={(e) => setGoal(e.target.value as K12WorksheetGoal)}
                className="w-full px-3 py-2.5 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#DFD7C8] dark:border-[#3F3F46] text-xs font-semibold text-[#1C1917] dark:text-[#F4F4F5] outline-none"
              >
                {profile.goals.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-[#57534E] dark:text-[#A1A1AA]">
                Số câu phân tầng 4 mức (30/35/25/10)
              </label>
              <select
                aria-label="Chọn số câu hỏi"
                value={questionCount}
                onChange={(e) => setQuestionCount(Number(e.target.value))}
                className="w-full px-3 py-2.5 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#DFD7C8] dark:border-[#3F3F46] text-xs font-semibold text-[#1C1917] dark:text-[#F4F4F5] outline-none"
              >
                <option value={8}>8 câu (2 NB · 3 TH · 2 VD · 1 VDC)</option>
                <option value={10}>10 câu (3 NB · 4 TH · 2 VD · 1 VDC)</option>
                <option value={12}>12 câu (4 NB · 4 TH · 3 VD · 1 VDC)</option>
              </select>
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5]">
              3. Tên Chuyên Đề / Bài Học Cụ Thể:
            </label>
            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="VD: Định luật bảo toàn khối lượng / Đạo hàm và ý nghĩa hình học..."
              className="w-full px-4 py-2.5 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#DFD7C8] dark:border-[#3F3F46] focus:border-[#F97316] text-xs sm:text-sm font-medium text-[#1C1917] dark:text-[#F4F4F5] outline-none"
            />
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-mono text-[#78716C] dark:text-[#A1A1AA]">
                Gợi ý nhanh Lớp {grade}:
              </span>
              {suggestedTopics.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => {
                    playMechanicalClick();
                    setTopic(t);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#3F3F46] hover:border-[#F97316] text-[11px] font-semibold text-[#57534E] dark:text-[#D4D4D8] cursor-pointer"
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <UiverseMagicButton onClick={handleGenerateWorksheet} disabled={loading}>
              <Sparkles className="w-4 h-4 text-white" />
              <span>
                {loading
                  ? 'Đang tổng hợp Phiếu Bài Tập K-12...'
                  : '✨ Tạo Phiếu Bài Tập Chuẩn GDPT 2018'}
              </span>
            </UiverseMagicButton>

            <button
              type="button"
              onClick={handleCopyPrompt}
              className="px-4 py-2.5 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#DFD7C8] dark:border-[#3F3F46] hover:border-[#F97316] text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5] inline-flex items-center gap-1.5 cursor-pointer"
            >
              {copiedPrompt ? (
                <Check className="w-4 h-4 text-[#059669]" />
              ) : (
                <Copy className="w-4 h-4 text-[#F97316] dark:text-[#FB923C]" />
              )}
              <span>{copiedPrompt ? 'Đã chép Siêu Prompt' : 'Copy Siêu Prompt (ChatGPT/Gemini)'}</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadPrintableHtml}
              className="px-4 py-2.5 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#DFD7C8] dark:border-[#3F3F46] hover:border-[#F97316] text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-4 h-4 text-[#F97316] dark:text-[#FB923C]" />
              <span>Tải Phiếu In A4 (.html)</span>
            </button>
          </div>
        </div>
      </UiverseSpotlightBentoCard>

      {loading && (
        <UiverseSpotlightBentoCard className="py-12 text-center">
          <UiverseQuantumLoader label={`Đang soạn Phiếu Bài Tập ${profile.levelLabel} · ${subject}...`} />
        </UiverseSpotlightBentoCard>
      )}

      {/* Rendered 3-Part Worksheet Output */}
      {!loading && worksheet && (
        <div className="space-y-5">
          {/* PART 1: TÓM TẮT TRỌNG TÂM KIẾN THỨC */}
          <UiverseSpotlightBentoCard spotlightColor="rgba(249, 115, 22, 0.08)">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6E0D4] dark:border-[#27272A] pb-3">
                <div className="flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-[#F97316] dark:text-[#FB923C]" />
                  <h3 className="font-display text-base sm:text-lg font-extrabold text-[#1C1917] dark:text-[#F4F4F5]">
                    PHẦN 1: TÓM TẮT TRỌNG TÂM KIẾN THỨC & BẪY CẦN TRÁNH
                  </h3>
                </div>
                <span className="font-mono text-[11px] font-bold text-[#F97316] dark:text-[#FB923C]">
                  {worksheet.profile.levelLabel} · {worksheet.input.subject}
                </span>
              </div>

              <p className="text-xs sm:text-sm text-[#3F3B36] dark:text-[#D4D4D8] leading-relaxed">
                {worksheet.part1Summary.coreConceptOverview}
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {worksheet.part1Summary.formulas.map((f, idx) => (
                  <div
                    key={idx}
                    className="p-3.5 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A] space-y-1.5"
                  >
                    <div className="text-xs font-bold text-[#F97316] dark:text-[#FB923C]">
                      {f.title}
                    </div>
                    {f.latex && (
                      <div className="py-1 text-[#1C1917] dark:text-[#F4F4F5] overflow-x-auto">
                        <MathFormula latex={f.latex} />
                      </div>
                    )}
                    <div className="text-[11px] text-[#57534E] dark:text-[#A1A1AA]">{f.note}</div>
                  </div>
                ))}
              </div>

              <div className="p-3.5 rounded-xl bg-[#FFFDF9] dark:bg-[#18181B] border border-[#E6E0D4] dark:border-[#27272A] space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                  <AlertTriangle className="w-3.5 h-3.5 text-[#D97706]" />
                  <span>3 Lỗi Sai Phổ Biến Hay Mất Điểm Oan:</span>
                </div>
                <ul className="space-y-1 text-xs text-[#57534E] dark:text-[#A1A1AA] list-disc pl-5">
                  {worksheet.part1Summary.commonPitfalls.map((p, i) => (
                    <li key={i}>{p}</li>
                  ))}
                </ul>
              </div>
            </div>
          </UiverseSpotlightBentoCard>

          {/* PART 2: HỆ THỐNG CÂU HỎI 4 CẤP ĐỘ */}
          <UiverseSpotlightBentoCard spotlightColor="rgba(249, 115, 22, 0.08)">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E6E0D4] dark:border-[#27272A] pb-3">
                <div>
                  <h3 className="font-display text-base sm:text-lg font-extrabold text-[#1C1917] dark:text-[#F4F4F5]">
                    PHẦN 2: HỆ THỐNG CÂU HỎI PHÂN TẦNG 4 CẤP ĐỘ ({worksheet.part2Questions.length} CÂU)
                  </h3>
                  <p className="text-[11px] font-mono text-[#57534E] dark:text-[#A1A1AA] mt-0.5">
                    {worksheet.tierBreakdown.nhanBiet} Nhận biết · {worksheet.tierBreakdown.thongHieu} Thông hiểu ·{' '}
                    {worksheet.tierBreakdown.vanDung} Vận dụng · {worksheet.tierBreakdown.vanDungCao} Vận dụng cao
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    playMechanicalClick();
                    setShowSolutions((s) => !s);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F97316] hover:bg-[#C2410C] text-white text-xs font-bold cursor-pointer transition-colors"
                >
                  {showSolutions ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  <span>
                    {showSolutions ? 'Ẩn Phần 3 (Đáp án & Lời giải)' : 'Hiện Phần 3: Đáp Án & Lời Giải'}
                  </span>
                </button>
              </div>

              <div className="space-y-4">
                {worksheet.part2Questions.map((q) => {
                  const chosen = studentAnswers[q.id] || '';
                  return (
                    <div
                      key={q.id}
                      className="p-4 rounded-2xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A] space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono text-xs font-extrabold text-[#F97316] dark:text-[#FB923C]">
                          CÂU {q.order} · {q.tierLabel}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-[#FFFDF9] dark:bg-[#18181B] border border-[#E6E0D4] dark:border-[#3F3F46] font-mono text-[10px] font-bold text-[#57534E] dark:text-[#A1A1AA]">
                          {q.questionFormat === 'TRUE_FALSE_CLUSTER'
                            ? 'Đúng/Sai 4 ý (GDPT 2018)'
                            : q.questionFormat === 'SHORT_ANSWER'
                            ? 'Trả lời ngắn'
                            : 'Trắc nghiệm 4 lựa chọn'}
                        </span>
                      </div>

                      <div className="text-sm font-semibold text-[#1C1917] dark:text-[#F4F4F5] leading-relaxed">
                        <RichMathText text={q.prompt} />
                      </div>

                      {q.formulaLatex && (
                        <div className="p-2.5 rounded-xl bg-[#FFFDF9] dark:bg-[#18181B] border border-[#E6E0D4] dark:border-[#27272A] inline-block text-[#1C1917] dark:text-[#F4F4F5] overflow-x-auto max-w-full">
                          <MathFormula latex={q.formulaLatex} />
                        </div>
                      )}

                      {q.questionFormat === 'MULTIPLE_CHOICE' && q.options && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {q.options.map((opt) => {
                            const selected = chosen === opt.label;
                            const isCorrectOpt = showSolutions && q.correctAnswer === opt.label;
                            return (
                              <button
                                key={opt.label}
                                type="button"
                                onClick={() =>
                                  setStudentAnswers((prev) => ({ ...prev, [q.id]: opt.label }))
                                }
                                className={`p-2.5 rounded-xl border text-left text-xs transition-all cursor-pointer flex items-start gap-2 ${
                                  isCorrectOpt
                                    ? 'bg-[#ECFDF5] dark:bg-emerald-950/40 border-[#059669] text-[#047857] dark:text-[#34D399] font-bold'
                                    : selected
                                    ? 'bg-[#FFF7ED] dark:bg-[#F97316]/20 border-[#F97316] text-[#C2410C] dark:text-[#FB923C] font-bold'
                                    : 'bg-[#FFFDF9] dark:bg-[#18181B] border-[#E6E0D4] dark:border-[#3F3F46] text-[#1C1917] dark:text-[#F4F4F5] hover:border-[#F97316]'
                                }`}
                              >
                                <span className="font-mono font-extrabold shrink-0">{opt.label}.</span>
                                <span><RichMathText text={opt.text} /></span>
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {q.questionFormat === 'TRUE_FALSE_CLUSTER' && q.trueFalseStatements && (
                        <div className="space-y-1.5">
                          {q.trueFalseStatements.map((st) => (
                            <div
                              key={st.key}
                              className="p-2.5 rounded-xl bg-[#FFFDF9] dark:bg-[#18181B] border border-[#E6E0D4] dark:border-[#3F3F46] flex flex-wrap items-center justify-between gap-2 text-xs"
                            >
                              <div className="text-[#1C1917] dark:text-[#F4F4F5]">
                                <strong className="font-mono text-[#F97316] dark:text-[#FB923C]">
                                  {st.key})
                                </strong>{' '}
                                <RichMathText text={st.statement} />
                              </div>
                              {showSolutions && (
                                <span
                                  className={`px-2 py-0.5 rounded font-mono text-[10px] font-bold ${
                                    st.isTrue
                                      ? 'bg-[#ECFDF5] dark:bg-emerald-950/60 text-[#047857] dark:text-[#34D399]'
                                      : 'bg-[#FFF1F2] dark:bg-rose-950/60 text-[#BE123C] dark:text-[#FDA4AF]'
                                  }`}
                                >
                                  {st.isTrue ? 'ĐÚNG' : 'SAI'}
                                </span>
                              )}
                            </div>
                          ))}
                        </div>
                      )}

                      {q.questionFormat === 'SHORT_ANSWER' && (
                        <div className="max-w-xs">
                          <input
                            type="text"
                            value={chosen}
                            onChange={(e) =>
                              setStudentAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                            }
                            placeholder="Nhập đáp án số hoặc phân số (VD: 5.6, 3/4)..."
                            className="w-full px-3.5 py-2 rounded-xl bg-[#FFFDF9] dark:bg-[#18181B] border border-[#DFD7C8] dark:border-[#3F3F46] focus:border-[#F97316] text-xs font-mono font-bold text-[#1C1917] dark:text-[#F4F4F5] outline-none"
                          />
                        </div>
                      )}

                      {showSolutions && (
                        <div className="p-3 rounded-xl bg-[#FFFDF9] dark:bg-[#18181B] border border-[#FED7AA] dark:border-[#F97316]/40 space-y-1.5 text-xs">
                          <div className="font-mono font-bold text-[#F97316] dark:text-[#FB923C]">
                            ✓ Đáp án chuẩn: {q.correctAnswer}
                          </div>
                          <div className="text-[#3F3B36] dark:text-[#D4D4D8] whitespace-pre-line leading-relaxed">
                            <RichMathText text={q.stepByStepSolution} />
                          </div>
                          <div className="flex items-start gap-1.5 text-[11px] font-semibold text-[#57534E] dark:text-[#A1A1AA] pt-1">
                            <Lightbulb className="w-3.5 h-3.5 text-[#F97316] dark:text-[#FB923C] shrink-0 mt-0.5" />
                            <span><RichMathText text={q.trapAndTip} /></span>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </UiverseSpotlightBentoCard>
        </div>
      )}
    </div>
  );
};

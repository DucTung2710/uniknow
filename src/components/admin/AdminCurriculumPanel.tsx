import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import {
  UiverseMagicButton,
  UiverseNeoBrutalButton,
  UiverseSpotlightBentoCard,
  UiverseFloatingInput,
} from '../uiverse';
import { MathFormula, RichMathText } from '../uiverse/MathFormula';
import { quickSanityCheckQuestionWithGemini, type SanityCheckResult } from '../../services/geminiSanityChecker';
import { ensureParameterRulesForQuestion, extractTemplateVariableNames } from '../../utils/adminHelpers';
import type {
  GradeLevel,
  PythonTestCase,
  Question,
  QuestionType,
  Subject,
  TextbookSet,
  TrueFalseClusterStatement,
} from '../../types';

const DEFAULT_TF_STATEMENTS: TrueFalseClusterStatement[] = [
  { id: 'a', text: 'Mệnh đề a) đúng theo lý thuyết chuẩn.', isTrue: true },
  { id: 'b', text: 'Mệnh đề b) sai ở điều kiện biên.', isTrue: false },
  { id: 'c', text: 'Mệnh đề c) đúng khi áp dụng công thức.', isTrue: true },
  { id: 'd', text: 'Mệnh đề d) sai do nhầm dấu.', isTrue: false },
];

const DEFAULT_PY_TESTS: PythonTestCase[] = [
  { id: 'tc_1', input: '3\n4', expectedOutput: '7', description: 'Test cơ bản 1' },
  { id: 'tc_2', input: '10\n20', expectedOutput: '30', description: 'Test cơ bản 2' },
];

function previewInterpolated(template: string, q: Question): string {
  if (!template) return '';
  if (!q.isParameterized || !q.parameterRules?.length) return template;
  let out = template;
  for (const r of q.parameterRules) {
    const lo = r.min ?? 1;
    const hi = r.max ?? 10;
    const midVal = r.mustBeInteger ? Math.round((lo + hi) / 2) : Number(((lo + hi) / 2).toFixed(1));
    out = out.replace(new RegExp(`\\{\\{${r.varName}\\}\\}`, 'g'), String(midVal));
  }
  return out;
}

export const AdminCurriculumPanel: React.FC = () => {
  const {
    subjects,
    questions,
    flashcards,
    adminCreateQuestion,
    adminUpdateQuestion,
    adminDeleteQuestion,
    adminCloneQuestion,
    adminToggleVerifyQuestion,
    adminUpsertSubject,
    adminDeleteSubject,
    adminUpsertFlashcard,
    adminDeleteFlashcard,
    addToast,
  } = useApp();

  const [subTab, setSubTab] = useState<'questions' | 'subjects' | 'flashcards'>('questions');

  // === 1. QUESTIONS FILTER STATE ===
  const [qGradeFilter, setQGradeFilter] = useState<'all' | GradeLevel>('all');
  const [qSubjectFilter, setQSubjectFilter] = useState<string>('all');
  const [qTypeFilter, setQTypeFilter] = useState<string>('all');
  const [qVerifiedFilter, setQVerifiedFilter] = useState<'all' | 'verified' | 'unverified'>('all');
  const [qSearch, setQSearch] = useState('');

  // === 2. QUESTION COMPOSER / EDITOR STATE (ALL 4 FORMATS + K10-12) ===
  const [editingQId, setEditingQId] = useState<string | null>(null);
  const [qSubjectId, setQSubjectId] = useState<string>(subjects[0]?.id || 'math10');
  const [qChapter, setQChapter] = useState<number>(1);
  const [qTopic, setQTopic] = useState<string>('Hàm số bậc hai (Biến số động)');
  const [qType, setQType] = useState<QuestionType>('MULTIPLE_CHOICE');
  const [qTier, setQTier] = useState<1 | 2 | 3 | 4>(3);
  const [qTextbook, setQTextbook] = useState<TextbookSet | 'ALL'>('ALL');
  const [qEstimatedSeconds, setQEstimatedSeconds] = useState<number>(45);
  const [qIsParameterized, setQIsParameterized] = useState<boolean>(true);
  const [qContent, setQContent] = useState<string>('Cho hàm số f(x) = {{a}}x + {{b}}. Tính giá trị của f(2).');
  const [qLatex, setQLatex] = useState<string>('f(x) = {{a}}x + {{b}} \\Rightarrow f(2) = 2\\cdot {{a}} + {{b}}');
  const [qFormula, setQFormula] = useState<string>('2 * a + b');
  const [qShortExpected, setQShortExpected] = useState<string>('0');
  const [qStaticChoices, setQStaticChoices] = useState<[string, string, string, string]>([
    'Đáp án A (Đúng)',
    'Phương án nhiễu B',
    'Phương án nhiễu C',
    'Phương án nhiễu D',
  ]);
  const [qStaticCorrectIdx, setQStaticCorrectIdx] = useState<number>(0);
  const [qTfStatements, setQTfStatements] = useState<TrueFalseClusterStatement[]>(DEFAULT_TF_STATEMENTS);
  const [qPyStarter, setQPyStarter] = useState<string>('a = int(input())\nb = int(input())\nprint(a + b)');
  const [qPyTests, setQPyTests] = useState<PythonTestCase[]>(DEFAULT_PY_TESTS);
  const [qExplanation, setQExplanation] = useState<string>(
    'Thay x = 2 vào công thức f(x) = {{a}}x + {{b}} ta được 2*{{a}} + {{b}}.'
  );
  const [qVerifiedOnSave, setQVerifiedOnSave] = useState<boolean>(true);

  const [sanityResultsMap, setSanityResultsMap] = useState<Record<string, SanityCheckResult>>({});
  const [sanityLoadingId, setSanityLoadingId] = useState<string | null>(null);

  // === 3. SUBJECTS & CHAPTERS CRUD STATE ===
  const [editingSubId, setEditingSubId] = useState<string | null>(null);
  const [subName, setSubName] = useState('');
  const [subShort, setSubShort] = useState('');
  const [subGrade, setSubGrade] = useState<GradeLevel>(10);
  const [subBaseCode, setSubBaseCode] = useState<Subject['baseCode']>('math');
  const [subDesc, setSubDesc] = useState('');
  const [subChaptersJson, setSubChaptersJson] = useState(
    '[{"chapterNumber":1,"title":"Chương 1 — Mệnh đề & Tập hợp","summary":"Kiến thức nền tảng","keyFormulas":["A \\\\subset B"]}]'
  );

  // === 4. FLASHCARDS CRUD STATE ===
  const [editingFcId, setEditingFcId] = useState<string | null>(null);
  const [fcSubjectId, setFcSubjectId] = useState<string>(subjects[0]?.id || 'math10');
  const [fcGrade, setFcGrade] = useState<GradeLevel>(10);
  const [fcChapter, setFcChapter] = useState<number>(1);
  const [fcFrontTitle, setFcFrontTitle] = useState('');
  const [fcFrontPrompt, setFcFrontPrompt] = useState('');
  const [fcFrontLatex, setFcFrontLatex] = useState('');
  const [fcBackTitle, setFcBackTitle] = useState('Công thức & Ghi nhớ');
  const [fcBackExplanation, setFcBackExplanation] = useState('');
  const [fcBackLatex, setFcBackLatex] = useState('');

  const detectedVars = useMemo(
    () => extractTemplateVariableNames([qContent, qLatex, qFormula, qExplanation]),
    [qContent, qLatex, qFormula, qExplanation]
  );

  const filteredQuestions = useMemo(() => {
    const qText = qSearch.trim().toLowerCase();
    return questions.filter((q) => {
      if (qGradeFilter !== 'all') {
        const subj = subjects.find((s) => s.id === q.subjectId);
        if (subj && subj.grade !== qGradeFilter) return false;
      }
      if (qSubjectFilter !== 'all' && q.subjectId !== qSubjectFilter) return false;
      if (qTypeFilter !== 'all' && q.questionType !== qTypeFilter) return false;
      if (qVerifiedFilter === 'verified' && !q.isVerified) return false;
      if (qVerifiedFilter === 'unverified' && q.isVerified) return false;
      if (
        qText &&
        !`${q.id} ${q.topicName} ${q.contentTemplate} ${q.subjectId}`.toLowerCase().includes(qText)
      ) {
        return false;
      }
      return true;
    });
  }, [questions, subjects, qGradeFilter, qSubjectFilter, qTypeFilter, qVerifiedFilter, qSearch]);

  const loadQuestionIntoForm = (q: Question) => {
    setEditingQId(q.id);
    setQSubjectId(q.subjectId);
    setQChapter(q.chapterNumber || 1);
    setQTopic(q.topicName);
    setQType(q.questionType);
    setQTier(q.difficultyTier);
    setQTextbook(q.textbookSet);
    setQEstimatedSeconds(q.estimatedSeconds || 45);
    setQIsParameterized(q.isParameterized);
    setQContent(q.contentTemplate);
    setQLatex(q.formulaLatex || '');
    setQFormula(q.answerFormula || '');
    setQShortExpected(
      q.correctShortAnswer !== undefined ? String(q.correctShortAnswer) : '0'
    );
    const opts = q.staticOptions || q.optionsPayload;
    if (opts && opts.length >= 4) {
      setQStaticChoices([
        opts[0].text,
        opts[1].text,
        opts[2].text,
        opts[3].text,
      ]);
      const corrIdx = opts.findIndex((o) => o.isCorrect);
      setQStaticCorrectIdx(corrIdx >= 0 ? corrIdx : 0);
    }
    if (q.statementsPayload && q.statementsPayload.length > 0) {
      setQTfStatements(q.statementsPayload);
    }
    setQPyStarter(q.starterCode || '');
    if (q.testCases && q.testCases.length > 0) {
      setQPyTests(q.testCases);
    }
    setQExplanation(q.explanationText);
    setQVerifiedOnSave(q.isVerified);
    setSubTab('questions');
  };

  const resetQuestionForm = () => {
    setEditingQId(null);
    setQTopic('Chuyên đề chuẩn hóa mới');
    setQContent('');
    setQLatex('');
    setQFormula('2 * a + b');
    setQExplanation('');
  };

  const handleSaveQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!qTopic.trim() || !qContent.trim()) {
      addToast('warning', 'Thiếu nội dung câu hỏi', 'Vui lòng nhập Tên chuyên đề và Đề bài.');
      return;
    }

    const basePayload: Omit<Question, 'id' | 'isVerified'> & { isVerified: boolean } = {
      subjectId: qSubjectId,
      chapterNumber: qChapter,
      topicName: qTopic.trim(),
      questionType: qType,
      difficultyTier: qTier,
      estimatedSeconds: Math.max(15, qEstimatedSeconds || 45),
      textbookSet: qTextbook,
      isParameterized: qType === 'PYTHON_CODING' ? false : qIsParameterized,
      contentTemplate: qContent.trim(),
      formulaLatex: qLatex.trim() || undefined,
      explanationText: qExplanation.trim() || 'Lời giải chuẩn hóa từ Super Admin.',
      isVerified: qVerifiedOnSave,
    };

    if (qType === 'MULTIPLE_CHOICE') {
      if (basePayload.isParameterized) {
        basePayload.answerFormula = qFormula.trim() || 'a + b';
        basePayload.parameterRules = ensureParameterRulesForQuestion(undefined, [
          basePayload.contentTemplate,
          basePayload.formulaLatex,
          basePayload.answerFormula,
          basePayload.explanationText,
        ]);
      } else {
        basePayload.staticOptions = qStaticChoices.map((text, idx) => ({
          id: ['A', 'B', 'C', 'D'][idx] || `O${idx}`,
          text,
          isCorrect: idx === qStaticCorrectIdx,
        }));
      }
    } else if (qType === 'TRUE_FALSE_CLUSTER') {
      basePayload.statementsPayload = qTfStatements.map((s, i) => ({
        id: (['a', 'b', 'c', 'd'][i] as 'a' | 'b' | 'c' | 'd') || 'a',
        text: s.text.trim(),
        isTrue: s.isTrue,
      }));
      if (basePayload.isParameterized) {
        basePayload.parameterRules = ensureParameterRulesForQuestion(undefined, [
          basePayload.contentTemplate,
          ...basePayload.statementsPayload.map((s) => s.text),
        ]);
      }
    } else if (qType === 'SHORT_ANSWER') {
      if (basePayload.isParameterized) {
        basePayload.answerFormula = qFormula.trim() || 'a + b';
        basePayload.parameterRules = ensureParameterRulesForQuestion(undefined, [
          basePayload.contentTemplate,
          basePayload.formulaLatex,
          basePayload.answerFormula,
        ]);
      } else {
        const parsed = Number(qShortExpected.replace(',', '.'));
        basePayload.correctShortAnswer = Number.isFinite(parsed) ? parsed : 0;
      }
    } else if (qType === 'PYTHON_CODING') {
      basePayload.starterCode = qPyStarter;
      basePayload.testCases = qPyTests.filter((t) => t.expectedOutput.trim() !== '');
    }

    if (editingQId) {
      const ok = await adminUpdateQuestion(editingQId, basePayload);
      if (ok) resetQuestionForm();
    } else {
      const created = await adminCreateQuestion(basePayload);
      if (created) resetQuestionForm();
    }
  };

  const handleRunSanity = async (q: Question) => {
    setSanityLoadingId(q.id);
    const subjName = subjects.find((s) => s.id === q.subjectId)?.name || q.subjectId;
    const sampleText = previewInterpolated(q.contentTemplate, q);
    const opts = q.staticOptions || q.optionsPayload;
    const correctOpt = opts?.find((o) => o.isCorrect);
    const ansSummary =
      q.answerFormula ||
      correctOpt?.text ||
      (q.correctShortAnswer !== undefined ? String(q.correctShortAnswer) : undefined) ||
      (q.statementsPayload
        ? q.statementsPayload.map((s) => `${s.id}:${s.isTrue ? 'Đ' : 'S'}`).join(',')
        : 'Python Test');
    const res = await quickSanityCheckQuestionWithGemini(sampleText, ansSummary, subjName);
    setSanityResultsMap((prev) => ({ ...prev, [q.id]: res }));
    setSanityLoadingId(null);
    addToast(res.passed ? 'success' : 'warning', `Gemini: ${res.scoreScale10}/10`, res.quickSummary);
  };

  const handleSaveSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subName.trim()) return;
    let parsedChapters: Subject['chapters'] = [];
    try {
      const parsed = JSON.parse(subChaptersJson);
      if (Array.isArray(parsed)) parsedChapters = parsed;
    } catch {
      addToast('error', 'JSON chương học không hợp lệ', 'Vui lòng kiểm tra cú pháp mảng chapters.');
      return;
    }
    await adminUpsertSubject({
      id: editingSubId || undefined,
      name: subName.trim(),
      shortName: subShort.trim() || subName.trim().slice(0, 12),
      grade: subGrade,
      baseCode: subBaseCode,
      description: subDesc.trim(),
      chapters: parsedChapters,
    });
    setEditingSubId(null);
    setSubName('');
    setSubShort('');
    setSubDesc('');
  };

  const handleSaveFlashcard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fcFrontTitle.trim() || !fcBackExplanation.trim()) return;
    await adminUpsertFlashcard({
      id: editingFcId || undefined,
      subjectId: fcSubjectId,
      grade: fcGrade,
      chapterNumber: fcChapter,
      frontTitle: fcFrontTitle.trim(),
      frontPrompt: fcFrontPrompt.trim() || fcFrontTitle.trim(),
      frontLatex: fcFrontLatex.trim() || undefined,
      backTitle: fcBackTitle.trim() || 'Ghi nhớ trọng tâm',
      backExplanation: fcBackExplanation.trim(),
      backLatex: fcBackLatex.trim() || undefined,
    });
    setEditingFcId(null);
    setFcFrontTitle('');
    setFcFrontPrompt('');
    setFcFrontLatex('');
    setFcBackExplanation('');
    setFcBackLatex('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        {[
          { id: 'questions' as const, label: `📚 Câu hỏi (4 định dạng · ${questions.length})` },
          { id: 'subjects' as const, label: `📘 Môn học & Chương (${subjects.length})` },
          { id: 'flashcards' as const, label: `🃏 Flashcards (${flashcards.length})` },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setSubTab(item.id)}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold border cursor-pointer transition-all ${
              subTab === item.id
                ? 'bg-[#FFF7ED] dark:bg-[#F97316]/15 border-[#F97316] text-[#C2410C] dark:text-[#FB923C]'
                : 'bg-[#FAF7F2] dark:bg-[#202024] border-[#E6E0D4] dark:border-[#27272A] text-[#57534E] dark:text-[#A1A1AA]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* SUB-TAB 1: 4-FORMAT QUESTION COMPOSER & LIST */}
      {subTab === 'questions' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5">
            <UiverseSpotlightBentoCard>
              <form onSubmit={handleSaveQuestion} className="space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-base font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                    {editingQId ? `✏️ Sửa Câu Hỏi (${editingQId})` : '➕ Soạn Câu Hỏi Đủ 4 Định Dạng'}
                  </h2>
                  {editingQId && (
                    <button
                      type="button"
                      onClick={resetQuestionForm}
                      className="text-[11px] font-semibold text-[#F97316] underline cursor-pointer"
                    >
                      Hủy sửa
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="text-[11px] font-bold text-[#57534E] dark:text-[#D4D4D8] block mb-1">Môn (Khối 10–12)</label>
                    <select
                      aria-label="Chọn môn học câu hỏi"
                      value={qSubjectId}
                      onChange={(e) => setQSubjectId(e.target.value)}
                      className="w-full h-10 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#D8D0C5] dark:border-[#3F3F46] px-2.5 text-xs font-semibold text-[#1C1917] dark:text-[#F4F4F5]"
                    >
                      {subjects.map((s) => (
                        <option key={s.id} value={s.id}>
                          Lớp {s.grade} · {s.shortName}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-[#57534E] dark:text-[#D4D4D8] block mb-1">Định dạng</label>
                    <select
                      aria-label="Chọn định dạng câu hỏi"
                      value={qType}
                      onChange={(e) => setQType(e.target.value as QuestionType)}
                      className="w-full h-10 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#D8D0C5] dark:border-[#3F3F46] px-2.5 text-xs font-semibold text-[#1C1917] dark:text-[#F4F4F5]"
                    >
                      <option value="MULTIPLE_CHOICE">Trắc nghiệm 4 lựa chọn</option>
                      <option value="TRUE_FALSE_CLUSTER">Chùm Đúng/Sai 4 ý</option>
                      <option value="SHORT_ANSWER">Trả lời ngắn / Điền số</option>
                      <option value="PYTHON_CODING">Lập trình Python AST</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                  <div className="sm:col-span-5 min-w-0">
                    <label className="text-[11px] font-bold text-[#57534E] dark:text-[#A1A1AA] block mb-1">Mức độ</label>
                    <select
                      value={qTier}
                      onChange={(e) => setQTier(Number(e.target.value) as 1 | 2 | 3 | 4)}
                      className="w-full h-10 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#D8D0C5] dark:border-[#3F3F46] px-2.5 text-xs font-semibold"
                    >
                      <option value={1}>Tier 1 — NB</option>
                      <option value={2}>Tier 2 — TH</option>
                      <option value={3}>Tier 3 — VD</option>
                      <option value={4}>Tier 4 — VDC</option>
                    </select>
                  </div>
                  <div className="sm:col-span-3 min-w-0">
                    <label className="text-[11px] font-bold text-[#57534E] dark:text-[#A1A1AA] block mb-1">Chương</label>
                    <input
                      type="number"
                      min={1}
                      max={12}
                      value={qChapter}
                      onChange={(e) => setQChapter(Number(e.target.value) || 1)}
                      className="w-full h-10 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#D8D0C5] dark:border-[#3F3F46] px-2.5 text-xs font-mono"
                    />
                  </div>
                  <div className="sm:col-span-4 min-w-0">
                    <label className="text-[11px] font-bold text-[#57534E] dark:text-[#A1A1AA] block mb-1">Bộ SGK</label>
                    <select
                      value={qTextbook}
                      onChange={(e) => setQTextbook(e.target.value as TextbookSet | 'ALL')}
                      className="w-full h-10 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#D8D0C5] dark:border-[#3F3F46] px-2.5 text-xs font-semibold"
                    >
                      <option value="ALL">ALL</option>
                      <option value="KNTT">KNTT</option>
                      <option value="CD">CD</option>
                      <option value="CTST">CTST</option>
                    </select>
                  </div>
                </div>

                <UiverseFloatingInput
                  label="Tên chuyên đề / Dạng toán"
                  value={qTopic}
                  onChange={(e) => setQTopic(e.target.value)}
                />

                {qType !== 'PYTHON_CODING' && (
                  <label className="flex items-center justify-between p-2.5 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A] text-xs cursor-pointer">
                    <span className="font-semibold text-[#1C1917] dark:text-[#F4F4F5]">
                      Sinh biến số đẳng cấu tự động ({'{{a}}'}, {'{{b}}'}...)
                    </span>
                    <input
                      type="checkbox"
                      checked={qIsParameterized}
                      onChange={(e) => setQIsParameterized(e.target.checked)}
                    />
                  </label>
                )}

                <div>
                  <label className="text-[11px] font-bold text-[#57534E] dark:text-[#D4D4D8] block mb-1">
                    Nội dung câu hỏi (hỗ trợ KaTeX $...$)
                  </label>
                  <textarea
                    rows={3}
                    value={qContent}
                    onChange={(e) => setQContent(e.target.value)}
                    className="w-full p-2.5 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#D8D0C5] dark:border-[#3F3F46] text-xs font-mono"
                  />
                </div>

                {qIsParameterized && detectedVars.length > 0 && qType !== 'PYTHON_CODING' && (
                  <div className="text-[11px] font-mono text-[#047857] dark:text-[#34D399] bg-[#ECFDF5] dark:bg-emerald-950/30 px-2.5 py-1.5 rounded-lg">
                    Biến số tự động nhận diện: {detectedVars.map((v) => `{{${v}}}`).join(', ')} (sinh ngẫu nhiên 2–12)
                  </div>
                )}

                <UiverseFloatingInput
                  label="Công thức LaTeX kèm theo (tùy chọn)"
                  value={qLatex}
                  onChange={(e) => setQLatex(e.target.value)}
                />

                {(qType === 'MULTIPLE_CHOICE' || qType === 'SHORT_ANSWER') && qIsParameterized && (
                  <UiverseFloatingInput
                    label="Công thức tính đáp án đúng (VD: 2 * a + b)"
                    value={qFormula}
                    onChange={(e) => setQFormula(e.target.value)}
                  />
                )}

                {qType === 'MULTIPLE_CHOICE' && !qIsParameterized && (
                  <div className="space-y-1.5 p-2.5 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border">
                    <div className="text-[11px] font-bold text-[#57534E] dark:text-[#D4D4D8]">4 Phương án cố định (tích đáp án đúng):</div>
                    {qStaticChoices.map((choice, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <input
                          type="radio"
                          name="staticCorrectIdx"
                          checked={qStaticCorrectIdx === idx}
                          onChange={() => setQStaticCorrectIdx(idx)}
                        />
                        <input
                          type="text"
                          value={choice}
                          onChange={(e) => {
                            const next = [...qStaticChoices] as [string, string, string, string];
                            next[idx] = e.target.value;
                            setQStaticChoices(next);
                          }}
                          className="flex-1 h-8 rounded-lg bg-white dark:bg-[#18181B] border px-2 text-xs"
                        />
                      </div>
                    ))}
                  </div>
                )}

                {qType === 'SHORT_ANSWER' && !qIsParameterized && (
                  <UiverseFloatingInput
                    label="Đáp án số chuẩn xác"
                    value={qShortExpected}
                    onChange={(e) => setQShortExpected(e.target.value)}
                  />
                )}

                {qType === 'TRUE_FALSE_CLUSTER' && (
                  <div className="space-y-2 p-2.5 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border">
                    <div className="text-[11px] font-bold text-[#57534E] dark:text-[#D4D4D8]">4 Mệnh đề Đúng / Sai:</div>
                    {qTfStatements.map((st, idx) => (
                      <div key={st.id} className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold uppercase w-4">{st.id})</span>
                        <input
                          type="text"
                          value={st.text}
                          onChange={(e) =>
                            setQTfStatements((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, text: e.target.value } : item))
                            )
                          }
                          className="flex-1 h-8 rounded-lg bg-white dark:bg-[#18181B] border px-2 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setQTfStatements((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, isTrue: !item.isTrue } : item))
                            )
                          }
                          className={`px-2 py-1 rounded text-[11px] font-bold cursor-pointer ${
                            st.isTrue ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'
                          }`}
                        >
                          {st.isTrue ? 'Đúng' : 'Sai'}
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {qType === 'PYTHON_CODING' && (
                  <div className="space-y-2 p-2.5 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border">
                    <label className="text-[11px] font-bold text-[#57534E] dark:text-[#D4D4D8] block">Mã Python khởi đầu:</label>
                    <textarea
                      rows={3}
                      value={qPyStarter}
                      onChange={(e) => setQPyStarter(e.target.value)}
                      className="w-full p-2 rounded-lg bg-[#18181B] text-[#E4E4F7] font-mono text-xs"
                    />
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-[#57534E] dark:text-[#D4D4D8]">Test cases ({qPyTests.length}):</span>
                      <button
                        type="button"
                        onClick={() =>
                          setQPyTests((prev) => [
                            ...prev,
                            {
                              id: `tc_${Date.now()}_${prev.length}`,
                              input: '',
                              expectedOutput: '',
                              description: `Test ${prev.length + 1}`,
                            },
                          ])
                        }
                        className="text-[11px] font-bold text-[#F97316] cursor-pointer"
                      >
                        + Thêm Test
                      </button>
                    </div>
                    {qPyTests.map((tc, idx) => (
                      <div key={tc.id} className="grid grid-cols-2 gap-1.5">
                        <input
                          placeholder="stdin"
                          value={tc.input}
                          onChange={(e) =>
                            setQPyTests((prev) =>
                              prev.map((t, i) => (i === idx ? { ...t, input: e.target.value } : t))
                            )
                          }
                          className="h-8 rounded bg-white dark:bg-[#18181B] border px-2 text-xs font-mono"
                        />
                        <input
                          placeholder="Expected stdout"
                          value={tc.expectedOutput}
                          onChange={(e) =>
                            setQPyTests((prev) =>
                              prev.map((t, i) => (i === idx ? { ...t, expectedOutput: e.target.value } : t))
                            )
                          }
                          className="h-8 rounded bg-white dark:bg-[#18181B] border px-2 text-xs font-mono"
                        />
                      </div>
                    ))}
                  </div>
                )}

                <div>
                  <label className="text-[11px] font-bold text-[#57534E] dark:text-[#D4D4D8] block mb-1">Hướng dẫn giải chi tiết:</label>
                  <textarea
                    rows={2}
                    value={qExplanation}
                    onChange={(e) => setQExplanation(e.target.value)}
                    className="w-full p-2 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border text-xs"
                  />
                </div>

                <label className="flex items-center justify-between text-xs font-semibold">
                  <span>Đánh dấu đã thẩm định (isVerified)</span>
                  <input
                    type="checkbox"
                    checked={qVerifiedOnSave}
                    onChange={(e) => setQVerifiedOnSave(e.target.checked)}
                  />
                </label>

                <UiverseMagicButton type="submit" size="md">
                  {editingQId ? '💾 Lưu Cập Nhật Câu Hỏi' : '✨ Lưu Câu Hỏi Vào Ngân Hàng'}
                </UiverseMagicButton>
              </form>
            </UiverseSpotlightBentoCard>
          </div>

          <div className="lg:col-span-7 space-y-4">
            <div className="flex flex-wrap gap-2 items-center">
              <input
                type="text"
                placeholder="Tìm ID, chuyên đề, nội dung..."
                value={qSearch}
                onChange={(e) => setQSearch(e.target.value)}
                className="flex-1 min-w-[180px] h-9 rounded-xl bg-[#FFFDF9] dark:bg-[#18181B] border px-3 text-xs"
              />
              <select
                value={qGradeFilter}
                onChange={(e) =>
                  setQGradeFilter(e.target.value === 'all' ? 'all' : (Number(e.target.value) as GradeLevel))
                }
                className="h-9 rounded-xl bg-[#FFFDF9] dark:bg-[#18181B] border px-2 text-xs font-semibold"
              >
                <option value="all">Mọi khối</option>
                <option value={10}>Lớp 10</option>
                <option value={11}>Lớp 11</option>
                <option value={12}>Lớp 12</option>
              </select>
              <select
                value={qSubjectFilter}
                onChange={(e) => setQSubjectFilter(e.target.value)}
                className="h-9 rounded-xl bg-[#FFFDF9] dark:bg-[#18181B] border px-2 text-xs font-semibold"
              >
                <option value="all">Tất cả môn</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    K{s.grade} · {s.shortName}
                  </option>
                ))}
              </select>
              <select
                value={qTypeFilter}
                onChange={(e) => setQTypeFilter(e.target.value)}
                className="h-9 rounded-xl bg-[#FFFDF9] dark:bg-[#18181B] border px-2 text-xs font-semibold"
              >
                <option value="all">Mọi dạng</option>
                <option value="MULTIPLE_CHOICE">Trắc nghiệm</option>
                <option value="TRUE_FALSE_CLUSTER">Đúng/Sai</option>
                <option value="SHORT_ANSWER">Trả lời ngắn</option>
                <option value="PYTHON_CODING">Python AST</option>
              </select>
              <select
                value={qVerifiedFilter}
                onChange={(e) => setQVerifiedFilter(e.target.value as 'all' | 'verified' | 'unverified')}
                className="h-9 rounded-xl bg-[#FFFDF9] dark:bg-[#18181B] border px-2 text-xs font-semibold"
              >
                <option value="all">Mọi kiểm duyệt</option>
                <option value="verified">Đã duyệt</option>
                <option value="unverified">Chờ duyệt</option>
              </select>
            </div>

            <div className="space-y-3 max-h-[820px] overflow-y-auto pr-1">
              {filteredQuestions.map((q) => (
                <div
                  key={q.id}
                  className="p-4 rounded-2xl bg-[#FFFDF9] dark:bg-[#18181B] border space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono">
                      <span className="font-bold text-[#F97316] uppercase">{q.subjectId}</span>
                      <span>·</span>
                      <span className="px-1.5 py-0.5 rounded bg-[#FAF7F2] dark:bg-[#27272A] border">
                        {q.questionType}
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-[#FAF7F2] dark:bg-[#27272A] border">
                        Tier {q.difficultyTier}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded font-bold ${
                          q.isVerified
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-amber-50 text-amber-700 border border-amber-200'
                        }`}
                      >
                        {q.isVerified ? '✓ Verified' : '⏳ Chưa duyệt'}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleRunSanity(q)}
                        className="px-2 py-1 rounded-lg bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE] text-[11px] font-semibold cursor-pointer"
                      >
                        {sanityLoadingId === q.id ? 'Đang soi...' : '🤖 Gemini'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void adminToggleVerifyQuestion(q.id, !q.isVerified)}
                        className="px-2 py-1 rounded-lg bg-[#ECFDF5] text-[#047857] border border-[#A7F3D0] text-[11px] font-semibold cursor-pointer"
                      >
                        {q.isVerified ? 'Gỡ duyệt' : 'Duyệt'}
                      </button>
                      <button
                        type="button"
                        onClick={() => loadQuestionIntoForm(q)}
                        className="px-2 py-1 rounded-lg bg-[#FFF7ED] text-[#C2410C] border border-[#FED7AA] text-[11px] font-semibold cursor-pointer"
                      >
                        ✏️ Sửa
                      </button>
                      <button
                        type="button"
                        onClick={() => void adminCloneQuestion(q.id)}
                        className="px-2 py-1 rounded-lg bg-[#FAF7F2] text-[#3F3B36] border text-[11px] font-semibold cursor-pointer"
                      >
                        📋 Nhân bản
                      </button>
                      <button
                        type="button"
                        onClick={() => void adminDeleteQuestion(q.id)}
                        className="px-2 py-1 rounded-lg bg-[#FFF1F2] text-[#BE123C] border border-[#FECDD3] text-[11px] font-semibold cursor-pointer"
                      >
                        🗑️ Xóa
                      </button>
                    </div>
                  </div>

                  <div className="text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                    {q.topicName} <span className="font-mono text-[10px] text-[#78716C]">({q.id})</span>
                  </div>

                  <div className="text-xs text-[#3F3B36] dark:text-[#D4D4D8] leading-relaxed">
                    <RichMathText text={previewInterpolated(q.contentTemplate, q)} />
                  </div>

                  {q.formulaLatex && (
                    <div className="p-2 rounded-lg bg-[#FAF7F2] dark:bg-[#202024]">
                      <MathFormula latex={previewInterpolated(q.formulaLatex, q)} />
                    </div>
                  )}

                  {sanityResultsMap[q.id] && (
                    <div className="p-2 rounded-lg bg-[#EFF6FF] dark:bg-blue-950/30 text-[11px] text-[#1D4ED8] dark:text-blue-300">
                      Gemini ({sanityResultsMap[q.id].scoreScale10}/10): {sanityResultsMap[q.id].quickSummary}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 2: SUBJECTS & CHAPTERS CRUD */}
      {subTab === 'subjects' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5">
            <UiverseSpotlightBentoCard>
              <form onSubmit={handleSaveSubject} className="space-y-3">
                <h2 className="font-display text-base font-bold">
                  {editingSubId ? `✏️ Sửa môn (${editingSubId})` : '➕ Thêm Môn Học & Chương'}
                </h2>
                <UiverseFloatingInput label="Tên môn học" value={subName} onChange={(e) => setSubName(e.target.value)} />
                <div className="grid grid-cols-3 gap-2">
                  <UiverseFloatingInput label="Tên ngắn" value={subShort} onChange={(e) => setSubShort(e.target.value)} />
                  <div>
                    <label className="text-[11px] font-bold text-[#57534E] dark:text-[#D4D4D8] block mb-1">Khối</label>
                    <select
                      value={subGrade}
                      onChange={(e) => setSubGrade(Number(e.target.value) as GradeLevel)}
                      className="w-full h-11 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border px-2 text-xs font-semibold"
                    >
                      <option value={10}>Lớp 10</option>
                      <option value={11}>Lớp 11</option>
                      <option value={12}>Lớp 12</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-[#57534E] dark:text-[#D4D4D8] block mb-1">Mã gốc</label>
                    <select
                      value={subBaseCode}
                      onChange={(e) => setSubBaseCode(e.target.value as Subject['baseCode'])}
                      className="w-full h-11 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border px-2 text-xs font-semibold"
                    >
                      {(['math', 'phys', 'chem', 'bio', 'cs', 'lit', 'eng', 'hist'] as const).map((code) => (
                        <option key={code} value={code}>
                          {code}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <UiverseFloatingInput label="Mô tả môn học" value={subDesc} onChange={(e) => setSubDesc(e.target.value)} />
                <div>
                  <label className="text-[11px] font-bold text-[#57534E] dark:text-[#D4D4D8] block mb-1">JSON Danh sách Chương</label>
                  <textarea
                    rows={4}
                    value={subChaptersJson}
                    onChange={(e) => setSubChaptersJson(e.target.value)}
                    className="w-full p-2 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border text-[11px] font-mono"
                  />
                </div>
                <div className="flex gap-2">
                  <UiverseMagicButton type="submit" size="md">
                    💾 Lưu Môn Học
                  </UiverseMagicButton>
                  {editingSubId && (
                    <UiverseNeoBrutalButton type="button" onClick={() => setEditingSubId(null)}>
                      Hủy sửa
                    </UiverseNeoBrutalButton>
                  )}
                </div>
              </form>
            </UiverseSpotlightBentoCard>
          </div>
          <div className="lg:col-span-7 space-y-2.5 max-h-[680px] overflow-y-auto">
            {subjects.map((s) => (
              <div key={s.id} className="p-3.5 rounded-xl bg-[#FFFDF9] dark:bg-[#18181B] border flex items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-bold">
                    {s.name} <span className="text-xs font-mono text-[#F97316]">(K{s.grade} · {s.id})</span>
                  </div>
                  <div className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
                    {s.chapters.length} chương · {s.description}
                  </div>
                </div>
                <div className="flex gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingSubId(s.id);
                      setSubName(s.name);
                      setSubShort(s.shortName);
                      setSubGrade(s.grade || 10);
                      setSubBaseCode(s.baseCode || 'math');
                      setSubDesc(s.description);
                      setSubChaptersJson(JSON.stringify(s.chapters, null, 2));
                    }}
                    className="px-2.5 py-1 rounded-lg bg-[#FFF7ED] text-[#C2410C] border border-[#FED7AA] text-xs font-semibold cursor-pointer"
                  >
                    ✏️ Sửa
                  </button>
                  <button
                    type="button"
                    onClick={() => void adminDeleteSubject(s.id)}
                    className="px-2.5 py-1 rounded-lg bg-[#FFF1F2] text-[#BE123C] border border-[#FECDD3] text-xs font-semibold cursor-pointer"
                  >
                    🗑️ Xóa
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SUB-TAB 3: FLASHCARDS CRUD */}
      {subTab === 'flashcards' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5">
            <UiverseSpotlightBentoCard>
              <form onSubmit={handleSaveFlashcard} className="space-y-3">
                <h2 className="font-display text-base font-bold">
                  {editingFcId ? `✏️ Sửa Flashcard (${editingFcId})` : '➕ Tạo Flashcard Ôn Tập'}
                </h2>
                <div className="grid grid-cols-3 gap-2">
                  <select
                    value={fcSubjectId}
                    onChange={(e) => setFcSubjectId(e.target.value)}
                    className="col-span-2 h-10 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border px-2.5 text-xs font-semibold"
                  >
                    {subjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        K{s.grade} · {s.shortName}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={1}
                    max={12}
                    value={fcChapter}
                    onChange={(e) => setFcChapter(Number(e.target.value) || 1)}
                    placeholder="Chương"
                    className="h-10 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border px-2.5 text-xs font-mono"
                  />
                </div>
                <UiverseFloatingInput label="Mặt trước — Tiêu đề thẻ" value={fcFrontTitle} onChange={(e) => setFcFrontTitle(e.target.value)} />
                <UiverseFloatingInput label="Mặt trước — Câu hỏi / Gợi ý" value={fcFrontPrompt} onChange={(e) => setFcFrontPrompt(e.target.value)} />
                <UiverseFloatingInput label="Mặt trước — LaTeX (tùy chọn)" value={fcFrontLatex} onChange={(e) => setFcFrontLatex(e.target.value)} />
                <UiverseFloatingInput label="Mặt sau — Tiêu đề đáp án" value={fcBackTitle} onChange={(e) => setFcBackTitle(e.target.value)} />
                <div>
                  <label className="text-[11px] font-bold text-[#57534E] dark:text-[#D4D4D8] block mb-1">Mặt sau — Giải thích chi tiết:</label>
                  <textarea
                    rows={3}
                    value={fcBackExplanation}
                    onChange={(e) => setFcBackExplanation(e.target.value)}
                    className="w-full p-2 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border text-xs"
                  />
                </div>
                <UiverseFloatingInput label="Mặt sau — LaTeX (tùy chọn)" value={fcBackLatex} onChange={(e) => setFcBackLatex(e.target.value)} />
                <div className="flex gap-2">
                  <UiverseMagicButton type="submit" size="md">
                    💾 Lưu Flashcard
                  </UiverseMagicButton>
                  {editingFcId && (
                    <UiverseNeoBrutalButton type="button" onClick={() => setEditingFcId(null)}>
                      Hủy sửa
                    </UiverseNeoBrutalButton>
                  )}
                </div>
              </form>
            </UiverseSpotlightBentoCard>
          </div>
          <div className="lg:col-span-7 space-y-2.5 max-h-[680px] overflow-y-auto">
            {flashcards.length === 0 ? (
              <div className="p-6 text-center text-xs text-[#78716C] border border-dashed rounded-2xl">
                Chưa có Flashcard nào. Hãy tạo thẻ mới bên trái.
              </div>
            ) : (
              flashcards.map((fc) => (
                <div key={fc.id} className="p-3.5 rounded-xl bg-[#FFFDF9] dark:bg-[#18181B] border space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-mono font-bold text-[#F97316]">
                      {fc.subjectId} · Chương {fc.chapterNumber}
                    </span>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingFcId(fc.id);
                          setFcSubjectId(fc.subjectId);
                          setFcGrade(fc.grade || 10);
                          setFcChapter(fc.chapterNumber);
                          setFcFrontTitle(fc.frontTitle);
                          setFcFrontPrompt(fc.frontPrompt);
                          setFcFrontLatex(fc.frontLatex || '');
                          setFcBackTitle(fc.backTitle);
                          setFcBackExplanation(fc.backExplanation);
                          setFcBackLatex(fc.backLatex || '');
                        }}
                        className="px-2 py-0.5 rounded bg-[#FFF7ED] text-[#C2410C] border border-[#FED7AA] text-[11px] font-semibold cursor-pointer"
                      >
                        ✏️ Sửa
                      </button>
                      <button
                        type="button"
                        onClick={() => void adminDeleteFlashcard(fc.id)}
                        className="px-2 py-0.5 rounded bg-[#FFF1F2] text-[#BE123C] border border-[#FECDD3] text-[11px] font-semibold cursor-pointer"
                      >
                        🗑️ Xóa
                      </button>
                    </div>
                  </div>
                  <div className="text-xs font-bold">{fc.frontTitle}</div>
                  <div className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
                    <RichMathText text={fc.backExplanation} />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};

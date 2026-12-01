import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUp,
  ArrowDown,
  BookOpen,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  FileSpreadsheet,
  FileText,
  GripVertical,
  Link2,
  Loader2,
  Pencil,
  Play,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
} from 'lucide-react';
import { UiverseFloatingInput, UiverseArmorToggle, UiverseGlassModal } from '../uiverse';
import { MathFormula, RichMathText } from '../uiverse/MathFormula';
import { generateAlgorithmicIsomorphicQuestion } from '../../utils/fairnessEngine';
import {
  ensureParameterRulesForQuestion,
  extractTemplateVariableNames,
} from '../../utils/adminHelpers';
import { getClientAuthHeaders } from '../../utils/securityCrypto';
import { runLocalHeuristicSanityCheck, type SanityCheckWithMode } from '../../services/geminiSanityChecker';
import {
  buildSampleStarterQuestions,
  buildWaygroundSampleCsv,
  parseImportedQuestionsText,
} from './waygroundHelpers';
import type {
  AssignmentDeliveryMode,
  DifficultyTier,
  GradingRubricCriterion,
  Question,
  QuestionType,
  SanityCheckResult,
  Subject,
  UploadedAttachmentFile,
} from '../../types';

interface DraftExtractedQuestion {
  tempId: string;
  draft: Omit<Question, 'id' | 'isVerified'>;
  sanityCheck?: SanityCheckWithMode;
  isChecking?: boolean;
}

const VALID_DRAFT_TYPES: QuestionType[] = [
  'MULTIPLE_CHOICE',
  'TRUE_FALSE_CLUSTER',
  'SHORT_ANSWER',
  'PYTHON_CODING',
];

function normalizeServerDraftItem(
  rawItem: unknown,
  idx: number,
  fallbackSubjectId: string
): DraftExtractedQuestion | null {
  if (!rawItem || typeof rawItem !== 'object') return null;
  const item = rawItem as Record<string, unknown>;
  const contentTemplate = String(item.contentTemplate ?? item.question ?? '').trim();
  if (!contentTemplate) return null;

  const rawType = String(item.questionType || 'MULTIPLE_CHOICE') as QuestionType;
  const questionType: QuestionType = VALID_DRAFT_TYPES.includes(rawType)
    ? rawType
    : 'MULTIPLE_CHOICE';

  const parsedTier = Number(item.difficultyTier);
  const difficultyTier: DifficultyTier =
    parsedTier === 1 || parsedTier === 2 || parsedTier === 3 || parsedTier === 4
      ? parsedTier
      : 2;

  const staticOptions = Array.isArray(item.staticOptions)
    ? item.staticOptions.slice(0, 5).map((opt, optIdx) => {
        const o = (opt && typeof opt === 'object' ? opt : {}) as Record<string, unknown>;
        return {
          id: String(o.id || `opt_${optIdx + 1}`),
          text: String(o.text ?? '').trim() || `Lựa chọn ${String.fromCharCode(65 + optIdx)}`,
          isCorrect: Boolean(o.isCorrect),
        };
      })
    : undefined;

  const rawShort = item.correctShortAnswer;
  const correctShortAnswer =
    rawShort !== undefined && rawShort !== null && rawShort !== '' && Number.isFinite(Number(rawShort))
      ? Number(rawShort)
      : undefined;

  const rawSanity =
    item.sanityCheck && typeof item.sanityCheck === 'object'
      ? (item.sanityCheck as Partial<SanityCheckWithMode>)
      : undefined;
  const sanityCheck: SanityCheckWithMode | undefined =
    rawSanity && typeof rawSanity.passed === 'boolean'
      ? {
          passed: rawSanity.passed,
          mode: rawSanity.mode === 'live' ? 'live' : 'fallback',
          scoreScale10: Number(rawSanity.scoreScale10 ?? (rawSanity.passed ? 7.5 : 4.5)),
          unrealisticDataWarning: rawSanity.unrealisticDataWarning || undefined,
          wordingSuggestion: rawSanity.wordingSuggestion || undefined,
          quickSummary:
            rawSanity.quickSummary ||
            (rawSanity.passed
              ? 'Kiểm tra cấu trúc cục bộ (chưa kết nối Gemini AI)'
              : 'Cần rà soát lại nội dung.'),
        }
      : undefined;

  return {
    tempId: String(item.tempId || `draft_srv_${Date.now()}_${idx + 1}`),
    draft: {
      subjectId: String(item.subjectId || fallbackSubjectId),
      chapterNumber: 1,
      topicName: String(item.topicName || 'Câu hỏi trích xuất AI'),
      questionType,
      difficultyTier,
      estimatedSeconds: 60,
      textbookSet: 'ALL',
      isParameterized: false,
      contentTemplate,
      ...(staticOptions && staticOptions.length > 0 ? { staticOptions } : {}),
      ...(correctShortAnswer !== undefined ? { correctShortAnswer } : {}),
      explanationText:
        String(item.explanationText || '').trim() || 'Lời giải chi tiết do giáo viên biên tập.',
    },
    sanityCheck,
  };
}

function getDraftAnswerText(draft: Omit<Question, 'id' | 'isVerified'>): string | number {
  if (draft.questionType === 'MULTIPLE_CHOICE') {
    const correctOpt = draft.staticOptions?.find((o) => o.isCorrect);
    return correctOpt?.text || draft.staticOptions?.[0]?.text || 'A';
  }
  if (draft.questionType === 'SHORT_ANSWER') {
    return draft.correctShortAnswer ?? (draft.explanationText || '');
  }
  if (draft.questionType === 'TRUE_FALSE_CLUSTER' && draft.statementsPayload?.length) {
    return draft.statementsPayload.map((s) => `${s.id}:${s.isTrue ? 'Đ' : 'S'}`).join(', ');
  }
  return draft.explanationText || '';
}

export type WaygroundStudioStage = 'start' | 'editor';

interface WaygroundAssignmentStudioProps {
  classroomName: string;
  subjects: Subject[];
  questions: Question[];
  asgTitle: string;
  setAsgTitle: (v: string) => void;
  asgDesc: string;
  setAsgDesc: (v: string) => void;
  asgSubjectId: string;
  setAsgSubjectId: (v: string) => void;
  asgMode: AssignmentDeliveryMode;
  setAsgMode: (v: AssignmentDeliveryMode) => void;
  asgDuration: number;
  setAsgDuration: (v: number) => void;
  asgDueDate: string;
  setAsgDueDate: (v: string) => void;
  asgStrictAntiCheat: boolean;
  setAsgStrictAntiCheat: (v: boolean) => void;
  asgAllowFormula: boolean;
  setAsgAllowFormula: (v: boolean) => void;
  selectedQuestionIds: string[];
  setSelectedQuestionIds: React.Dispatch<React.SetStateAction<string[]>>;
  uploadedFiles: UploadedAttachmentFile[];
  setUploadedFiles: React.Dispatch<React.SetStateAction<UploadedAttachmentFile[]>>;
  rubricList: GradingRubricCriterion[];
  setRubricList: React.Dispatch<React.SetStateAction<GradingRubricCriterion[]>>;
  stage: WaygroundStudioStage;
  setStage: (stage: WaygroundStudioStage) => void;
  onCloseStudio: () => void;
  onPublish: () => void;
  onCreateQuestion: (newQ: Omit<Question, 'id' | 'isVerified'>) => Question | null;
  onUpdateQuestion: (questionId: string, updates: Partial<Omit<Question, 'id'>>) => void;
  onGenerateFourCodes: () => void;
  addToast: (type: 'success' | 'warning' | 'error' | 'anti-cheat-alert', title: string, message: string) => void;
  currentUserId?: string;
  isAdmin?: boolean;
  isEditingAssignment?: boolean;
  onDeleteQuestion?: (questionId: string) => void;
}

const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  MULTIPLE_CHOICE: 'MULTIPLE CHOICE',
  TRUE_FALSE_CLUSTER: 'ĐÚNG / SAI',
  SHORT_ANSWER: 'TRẢ LỜI NGẮN',
  PYTHON_CODING: 'THỰC HÀNH CODE',
};

export {
  buildSampleStarterQuestions,
  buildWaygroundSampleCsv,
  parseImportedQuestionsText,
};

export const WaygroundAssignmentStudio: React.FC<WaygroundAssignmentStudioProps> = ({
  classroomName,
  subjects,
  questions,
  asgTitle,
  setAsgTitle,
  asgDesc,
  setAsgDesc,
  asgSubjectId,
  setAsgSubjectId,
  asgMode,
  setAsgMode,
  asgDuration,
  setAsgDuration,
  asgDueDate,
  setAsgDueDate,
  asgStrictAntiCheat,
  setAsgStrictAntiCheat,
  asgAllowFormula,
  setAsgAllowFormula,
  selectedQuestionIds,
  setSelectedQuestionIds,
  uploadedFiles,
  setUploadedFiles,
  rubricList,
  setRubricList,
  stage,
  setStage,
  onCloseStudio,
  onPublish,
  onCreateQuestion,
  onUpdateQuestion,
  onGenerateFourCodes,
  addToast,
  currentUserId,
  isAdmin = false,
  isEditingAssignment = false,
  onDeleteQuestion,
}) => {
  // Start chooser local state
  const [linkDraft, setLinkDraft] = useState('');
  const [promptDraft, setPromptDraft] = useState('');
  const [pasteBoxOpen, setPasteBoxOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [templateDownloaded, setTemplateDownloaded] = useState(false);

  // Draft Extraction Preview & Edit + AI Sanity-Check Modal state
  const [draftModalOpen, setDraftModalOpen] = useState(false);
  const [draftQuestions, setDraftQuestions] = useState<DraftExtractedQuestion[]>([]);
  const [draftSourceLabel, setDraftSourceLabel] = useState('');
  const [draftExtractMode, setDraftExtractMode] = useState<'live' | 'fallback'>('fallback');
  const [isExtractingDrafts, setIsExtractingDrafts] = useState(false);
  const [isCheckingAllSanity, setIsCheckingAllSanity] = useState(false);

  // Editor state
  const [librarySearch, setLibrarySearch] = useState('');
  const [librarySubjectFilter, setLibrarySubjectFilter] = useState<string>('ALL');
  const [onlyIsomorphicLibrary, setOnlyIsomorphicLibrary] = useState(false);
  const [revealedAnswerIds, setRevealedAnswerIds] = useState<Record<string, boolean>>({});
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewAnswers, setPreviewAnswers] = useState<Record<string, string>>({});
  const [createQuestionOpen, setCreateQuestionOpen] = useState(false);
  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(null);

  // Rubric draft inside settings
  const [newRubricTitle, setNewRubricTitle] = useState('');
  const [newRubricMax, setNewRubricMax] = useState(2.5);

  // Question Composer / Editor Form State
  const [qType, setQType] = useState<QuestionType>('MULTIPLE_CHOICE');
  const [qPrompt, setQPrompt] = useState('');
  const [qLatex, setQLatex] = useState('');
  const [qAnswerFormula, setQAnswerFormula] = useState('');
  const [qOptions, setQOptions] = useState(['', '', '', '']);
  const [qCorrectIdx, setQCorrectIdx] = useState(0);
  const [qShortAnswer, setQShortAnswer] = useState('');
  const [qTfStatements, setQTfStatements] = useState<
    { id: 'a' | 'b' | 'c' | 'd'; text: string; isTrue: boolean; explanation: string }[]
  >([
    { id: 'a', text: '', isTrue: true, explanation: '' },
    { id: 'b', text: '', isTrue: false, explanation: '' },
    { id: 'c', text: '', isTrue: true, explanation: '' },
    { id: 'd', text: '', isTrue: false, explanation: '' },
  ]);
  const [qPyFuncName, setQPyFuncName] = useState('solve');
  const [qPyStarter, setQPyStarter] = useState('def solve(n):\n    return n');
  const [qPyInput, setQPyInput] = useState('5');
  const [qPyExpected, setQPyExpected] = useState('5');
  const [qPyDesc, setQPyDesc] = useState('Test case mẫu');
  const [qExplanation, setQExplanation] = useState('');
  const [qSeconds, setQSeconds] = useState(60);

  const canManageQuestion = (q: Question) =>
    Boolean(isAdmin || (!q.isSystemLocked && currentUserId && q.createdByTeacherId === currentUserId));

  const selectedQuestions = useMemo(
    () =>
      selectedQuestionIds
        .map((id) => questions.find((q) => q.id === id))
        .filter((q): q is Question => Boolean(q)),
    [selectedQuestionIds, questions]
  );

  const filteredLibrary = useMemo(() => {
    const q = librarySearch.trim().toLowerCase();
    return questions
      .filter((item) => {
        if (librarySubjectFilter !== 'ALL' && item.subjectId !== librarySubjectFilter) return false;
        if (onlyIsomorphicLibrary && !item.isParameterized) return false;
        if (!q) return true;
        return (
          item.topicName.toLowerCase().includes(q) ||
          item.contentTemplate.toLowerCase().includes(q) ||
          item.subjectId.toLowerCase().includes(q)
        );
      })
      .slice(0, 24);
  }, [questions, librarySearch, librarySubjectFilter, onlyIsomorphicLibrary]);

  const totalPoints = selectedQuestions.length;

  const activeSubjectName =
    subjects.find((s) => s.id === asgSubjectId)?.name || asgSubjectId.toUpperCase();

  const toggleQuestion = (qId: string) => {
    setSelectedQuestionIds((prev) =>
      prev.includes(qId) ? prev.filter((id) => id !== qId) : [...prev, qId]
    );
  };

  const moveQuestion = (index: number, delta: -1 | 1) => {
    setSelectedQuestionIds((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item);
      return next;
    });
  };

  const detectedComposerVars = useMemo(
    () =>
      qType === 'PYTHON_CODING'
        ? []
        : extractTemplateVariableNames([qPrompt, qLatex, qAnswerFormula, qExplanation]),
    [qType, qPrompt, qLatex, qAnswerFormula, qExplanation]
  );

  const openCreateQuestionComposer = () => {
    setEditingQuestionId(null);
    setQType('MULTIPLE_CHOICE');
    setQPrompt('');
    setQLatex('');
    setQAnswerFormula('');
    setQOptions(['', '', '', '']);
    setQCorrectIdx(0);
    setQShortAnswer('');
    setQTfStatements([
      { id: 'a', text: '', isTrue: true, explanation: '' },
      { id: 'b', text: '', isTrue: false, explanation: '' },
      { id: 'c', text: '', isTrue: true, explanation: '' },
      { id: 'd', text: '', isTrue: false, explanation: '' },
    ]);
    setQPyFuncName('solve');
    setQPyStarter('def solve(n):\n    return n');
    setQPyInput('5');
    setQPyExpected('5');
    setQPyDesc('Test case mẫu');
    setQExplanation('');
    setQSeconds(60);
    setCreateQuestionOpen(true);
  };

  const openEditQuestionComposer = (q: Question) => {
    const editable = canManageQuestion(q);
    if (!editable) {
      addToast(
        'warning',
        'Câu hỏi kho chung (Chỉ đọc)',
        'Khi bấm lưu, hệ thống sẽ tạo bản sao thuộc quyền bạn thay vì ghi đè kho chuẩn.'
      );
    }
    setEditingQuestionId(editable ? q.id : null);
    setQType(q.questionType);
    setQPrompt(q.contentTemplate);
    setQLatex(q.formulaLatex || '');
    setQAnswerFormula(q.answerFormula || '');
    const opts = q.staticOptions || q.optionsPayload || [];
    setQOptions([
      opts[0]?.text || '',
      opts[1]?.text || '',
      opts[2]?.text || '',
      opts[3]?.text || '',
    ]);
    const correctIndex = Math.max(0, opts.findIndex((o) => o.isCorrect));
    setQCorrectIdx(correctIndex);
    setQShortAnswer(q.correctShortAnswer !== undefined ? String(q.correctShortAnswer) : '');
    const tf = q.statementsPayload || [];
    setQTfStatements(
      (['a', 'b', 'c', 'd'] as const).map((id, idx) => ({
        id,
        text: tf[idx]?.text || '',
        isTrue: tf[idx]?.isTrue ?? idx % 2 === 0,
        explanation: tf[idx]?.explanation || '',
      }))
    );
    setQPyFuncName(q.functionName || 'solve');
    setQPyStarter(q.starterCode || 'def solve(n):\n    return n');
    const firstTc = q.testCases?.[0];
    setQPyInput(firstTc?.input ?? '5');
    setQPyExpected(firstTc?.expectedOutput ?? '5');
    setQPyDesc(firstTc?.description ?? 'Test case mẫu');
    setQExplanation(q.explanationText || '');
    setQSeconds(q.estimatedSeconds || 60);
    setCreateQuestionOpen(true);
  };

  const handleSaveQuestionComposer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!qPrompt.trim()) {
      addToast('warning', 'Thiếu nội dung câu hỏi', 'Vui lòng nhập đề bài trước khi lưu.');
      return;
    }

    const isParam = detectedComposerVars.length > 0 && qType !== 'PYTHON_CODING';
    const trimmedFormula = qAnswerFormula.trim();
    const dynamicParameterRules = isParam
      ? ensureParameterRulesForQuestion(undefined, [
          qPrompt.trim(),
          qLatex.trim(),
          trimmedFormula,
          qExplanation.trim(),
        ])
      : undefined;

    const cleanOpts = qOptions.map((t, idx) => ({
      id: `opt_${idx + 1}`,
      text: t.trim() || `Lựa chọn ${String.fromCharCode(65 + idx)}`,
      isCorrect: idx === qCorrectIdx,
    }));
    const cleanTf = qTfStatements.map((s) => ({
      id: s.id,
      text: s.text.trim() || `Mệnh đề ${s.id.toUpperCase()}`,
      isTrue: s.isTrue,
      ...(s.explanation.trim() ? { explanation: s.explanation.trim() } : {}),
    }));
    const parsedShort =
      qShortAnswer.trim() !== '' && Number.isFinite(Number(qShortAnswer.trim()))
        ? Number(qShortAnswer.trim())
        : undefined;
    const typePayload: Partial<Question> =
      qType === 'MULTIPLE_CHOICE'
        ? isParam && trimmedFormula
          ? { staticOptions: undefined }
          : { staticOptions: cleanOpts }
        : qType === 'TRUE_FALSE_CLUSTER'
        ? { statementsPayload: cleanTf }
        : qType === 'SHORT_ANSWER'
        ? { correctShortAnswer: isParam && trimmedFormula ? undefined : parsedShort }
        : {
            functionName: qPyFuncName.trim() || 'solve',
            starterCode: qPyStarter,
            testCases: [
              {
                id: 'tc_1',
                input: qPyInput,
                expectedOutput: qPyExpected,
                description: qPyDesc.trim() || 'Test case mẫu',
              },
            ],
          };

    const paramPayload: Partial<Question> = isParam
      ? {
          isParameterized: true,
          parameterRules: dynamicParameterRules,
          ...(trimmedFormula ? { answerFormula: trimmedFormula } : { answerFormula: undefined }),
        }
      : {
          isParameterized: false,
          parameterRules: undefined,
          answerFormula: undefined,
        };

    if (editingQuestionId) {
      onUpdateQuestion(editingQuestionId, {
        questionType: qType,
        contentTemplate: qPrompt.trim(),
        formulaLatex: qLatex.trim() || undefined,
        estimatedSeconds: qSeconds,
        explanationText: qExplanation.trim() || 'Lời giải chuẩn hóa bởi giáo viên.',
        ...paramPayload,
        ...typePayload,
      });
      setCreateQuestionOpen(false);
      return;
    }

    const created = onCreateQuestion({
      subjectId: asgSubjectId,
      chapterNumber: 1,
      topicName: asgTitle.trim() || 'Câu hỏi Giáo viên biên soạn',
      questionType: qType,
      difficultyTier: 2,
      estimatedSeconds: qSeconds,
      textbookSet: 'ALL',
      isParameterized: isParam,
      contentTemplate: qPrompt.trim(),
      formulaLatex: qLatex.trim() || undefined,
      ...(isParam
        ? {
            parameterRules: dynamicParameterRules,
            ...(trimmedFormula ? { answerFormula: trimmedFormula } : {}),
          }
        : {}),
      ...typePayload,
      explanationText: qExplanation.trim() || 'Giải theo hướng dẫn của giáo viên.',
    });

    if (created) {
      setSelectedQuestionIds((prev) => [...prev, created.id]);
      setCreateQuestionOpen(false);
    }
  };

  const mapParsedQuestionsToDrafts = (
    parsed: Omit<Question, 'id' | 'isVerified'>[],
    prefix: string
  ): DraftExtractedQuestion[] =>
    parsed.map((item, idx) => ({
      tempId: `${prefix}_${Date.now()}_${idx + 1}`,
      draft: item,
    }));

  const extractDraftsAndOpenModal = async (
    rawText: string,
    sourceLabel: string,
    preferLocalCsv = false,
    intent: 'extract' | 'generate' = 'extract'
  ): Promise<boolean> => {
    const trimmed = rawText.trim();
    if (!trimmed) {
      addToast(
        'warning',
        'Chưa có nội dung đầu vào',
        'Vui lòng nhập chủ đề, dán đề bài hoặc chọn tệp văn bản.'
      );
      return false;
    }

    setIsExtractingDrafts(true);
    try {
      let nextDrafts: DraftExtractedQuestion[] = [];
      let resolvedExtractMode: 'live' | 'fallback' = 'fallback';

      if (preferLocalCsv) {
        const csvParsed = parseImportedQuestionsText(trimmed, asgSubjectId);
        if (csvParsed.length > 0) {
          nextDrafts = mapParsedQuestionsToDrafts(csvParsed, 'draft_csv');
        }
      }

      if (nextDrafts.length === 0) {
        try {
          const response = await fetch('/api/gemini/extract-questions', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...getClientAuthHeaders(),
            },
            body: JSON.stringify({
              rawText: trimmed,
              intent,
              subjectId: asgSubjectId,
            }),
          });

          if (response.ok) {
            const data = (await response.json()) as { drafts?: unknown[]; mode?: string };
            resolvedExtractMode =
              data?.mode === 'live' || data?.mode === 'gemini' ? 'live' : 'fallback';
            if (Array.isArray(data?.drafts)) {
              nextDrafts = data.drafts
                .map((item, idx) => normalizeServerDraftItem(item, idx, asgSubjectId))
                .filter((d): d is DraftExtractedQuestion => Boolean(d));
            }
          }
        } catch {
          // Offline or proxy unreachable: fall back to deterministic local parser below
        }
      }

      if (nextDrafts.length === 0 && intent !== 'generate') {
        const fallbackParsed = parseImportedQuestionsText(trimmed, asgSubjectId);
        nextDrafts = mapParsedQuestionsToDrafts(fallbackParsed, 'draft_local');
        resolvedExtractMode = 'fallback';
      }

      if (nextDrafts.length === 0) {
        addToast(
          'warning',
          'Chưa nhận diện được câu hỏi',
          'Mỗi câu nên cách nhau bởi dòng trống và có các dòng A. B. C. D.'
        );
        return false;
      }

      setDraftQuestions(nextDrafts);
      setDraftSourceLabel(sourceLabel);
      setDraftExtractMode(resolvedExtractMode);
      setDraftModalOpen(true);
      return true;
    } finally {
      setIsExtractingDrafts(false);
    }
  };

  const checkSingleDraftSanity = async (
    item: DraftExtractedQuestion
  ): Promise<SanityCheckWithMode> => {
    const renderedQuestionText = item.draft.contentTemplate.trim();
    const calculatedAnswer = getDraftAnswerText(item.draft);
    const localFallback = runLocalHeuristicSanityCheck(renderedQuestionText, calculatedAnswer);

    try {
      const response = await fetch('/api/gemini/sanity-check', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...getClientAuthHeaders(),
        },
        body: JSON.stringify({
          renderedQuestionText,
          calculatedAnswer,
          subjectName: activeSubjectName,
        }),
      });

      if (!response.ok) {
        return localFallback;
      }

      const parsed = (await response.json()) as Partial<SanityCheckWithMode>;
      const mode: 'live' | 'fallback' = parsed.mode === 'live' ? 'live' : 'fallback';
      return {
        passed: parsed.passed ?? localFallback.passed,
        mode,
        ...(parsed.rateLimited ? { rateLimited: true } : {}),
        scoreScale10: Number(parsed.scoreScale10 ?? localFallback.scoreScale10),
        unrealisticDataWarning: parsed.unrealisticDataWarning || undefined,
        wordingSuggestion: parsed.wordingSuggestion || undefined,
        quickSummary: parsed.quickSummary || localFallback.quickSummary,
      };
    } catch {
      return localFallback;
    }
  };

  const handleSanityCheckDraft = async (tempId: string) => {
    const target = draftQuestions.find((d) => d.tempId === tempId);
    if (!target) return;

    setDraftQuestions((prev) =>
      prev.map((d) => (d.tempId === tempId ? { ...d, isChecking: true } : d))
    );
    const result = await checkSingleDraftSanity(target);
    setDraftQuestions((prev) =>
      prev.map((d) =>
        d.tempId === tempId ? { ...d, sanityCheck: result, isChecking: false } : d
      )
    );
  };

  const handleSanityCheckAllDrafts = async () => {
    if (draftQuestions.length === 0) return;
    setIsCheckingAllSanity(true);
    setDraftQuestions((prev) => prev.map((d) => ({ ...d, isChecking: true })));

    try {
      const results = await Promise.all(
        draftQuestions.map(async (item) => ({
          tempId: item.tempId,
          sanityCheck: await checkSingleDraftSanity(item),
        }))
      );
      const resultMap = new Map(results.map((r) => [r.tempId, r.sanityCheck]));
      setDraftQuestions((prev) =>
        prev.map((d) => ({
          ...d,
          sanityCheck: resultMap.get(d.tempId) ?? d.sanityCheck,
          isChecking: false,
        }))
      );
      const warnedCount = results.filter(
        (r) =>
          !r.sanityCheck.passed ||
          Boolean(r.sanityCheck.unrealisticDataWarning) ||
          Boolean(r.sanityCheck.wordingSuggestion)
      ).length;
      const anyFallback = results.some((r) => r.sanityCheck.mode !== 'live');
      addToast(
        warnedCount > 0 ? 'warning' : 'success',
        `Đã kiểm tra ${results.length} câu hỏi nháp`,
        warnedCount > 0
          ? `Có ${warnedCount} câu cần xem lại cảnh báo dữ kiện/câu từ trước khi lưu.`
          : anyFallback
          ? 'Kiểm tra cấu trúc cục bộ (chưa kết nối Gemini AI): chưa phát hiện lỗi cú pháp.'
          : 'Tất cả câu hỏi nháp đều đạt chuẩn kiểm định Gemini AI.'
      );
    } finally {
      setIsCheckingAllSanity(false);
    }
  };

  const handleApproveAndSaveDrafts = () => {
    if (draftQuestions.length === 0) return;
    const validDrafts = draftQuestions.filter((item) => item.draft.contentTemplate.trim() !== '');
    if (validDrafts.length === 0) {
      addToast('warning', 'Nội dung câu hỏi trống', 'Vui lòng nhập nội dung đề bài trước khi lưu.');
      return;
    }

    const newIds: string[] = [];
    for (const item of validDrafts) {
      const created = onCreateQuestion({
        ...item.draft,
        contentTemplate: item.draft.contentTemplate.trim(),
      });
      if (created) newIds.push(created.id);
    }

    if (newIds.length > 0) {
      setSelectedQuestionIds((prev) => [...prev, ...newIds]);
      setDraftModalOpen(false);
      setDraftQuestions([]);
      setPasteText('');
      setPasteBoxOpen(false);
      setPromptDraft('');
      setStage('editor');
      addToast(
        'success',
        `Đã duyệt & lưu ${newIds.length} câu hỏi vào đề thi`,
        'Bạn có thể sắp xếp thứ tự hoặc tạo mã đề đẳng cấu ngay trong trình soạn thảo.'
      );
    } else {
      addToast(
        'warning',
        'Không thể lưu câu hỏi nháp',
        'Kiểm tra quyền giáo viên hoặc thử lại sau.'
      );
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const isTextImport = /\.(txt|csv)$/i.test(file.name);

    if (isTextImport) {
      const content = await file.text();
      if (!asgTitle.trim()) {
        setAsgTitle(file.name.replace(/\.[^/.]+$/, ''));
      }
      const isCsv = /\.csv$/i.test(file.name);
      await extractDraftsAndOpenModal(content, `Tệp ${file.name}`, isCsv);
      e.target.value = '';
      return;
    }

    const attachment: UploadedAttachmentFile = {
      id: `att_${Date.now()}`,
      fileName: file.name,
      fileType: file.name.endsWith('.py')
        ? 'PYTHON_STARTER'
        : file.name.endsWith('.pdf')
        ? 'PDF_WORKSHEET'
        : file.name.endsWith('.tex')
        ? 'LATEX_HANDOUT'
        : 'IMAGE_PROBLEM',
      fileSizeKb: Math.max(12, Math.round(file.size / 1024)),
      previewContentOrDataUrl: `Đã đính kèm tệp "${file.name}" (${Math.max(12, Math.round(file.size / 1024))} KB).`,
      uploadedAt: 'Vừa tải lên',
    };
    setUploadedFiles((prev) => [...prev, attachment]);
    if (!asgTitle.trim()) {
      setAsgTitle(file.name.replace(/\.[^/.]+$/, ''));
    }
    setStage('editor');
    e.target.value = '';
  };

  const handleAttachLink = () => {
    const clean = linkDraft.trim();
    if (!clean) return;
    setUploadedFiles((prev) => [
      ...prev,
      {
        id: `att_link_${Date.now()}`,
        fileName: clean,
        fileType: 'PDF_WORKSHEET',
        fileSizeKb: 1,
        previewContentOrDataUrl: `Liên kết tài liệu tham khảo: ${clean}`,
        uploadedAt: 'Vừa gắn liên kết',
      },
    ]);
    setLinkDraft('');
    setStage('editor');
  };

  const handleDownloadSampleCsv = () => {
    const csv = buildWaygroundSampleCsv(activeSubjectName);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'Mau_Cau_Hoi_Wayground.csv';
    link.click();
    URL.revokeObjectURL(url);
    setTemplateDownloaded(true);
    addToast(
      'success',
      'Đã tải file mẫu Mau_Cau_Hoi_Wayground.csv',
      'Hãy nhập câu hỏi vào file CSV vừa tải rồi bấm nút "Thiết bị" để đưa vào bài.'
    );
  };

  const handleImportPastedText = async () => {
    await extractDraftsAndOpenModal(pasteText, 'Đề dán vào');
  };

  const handleStartFromPrompt = async () => {
    const trimmed = promptDraft.trim();
    if (!trimmed) {
      const bySubject = questions.filter((q) => q.subjectId === asgSubjectId).slice(0, 5);
      if (bySubject.length > 0) {
        setSelectedQuestionIds(bySubject.map((q) => q.id));
      }
      setStage('editor');
      return;
    }

    if (!asgTitle.trim()) {
      setAsgTitle(trimmed);
    }
    setLibrarySearch(trimmed);
    await extractDraftsAndOpenModal(trimmed, 'Chủ đề / Lời nhắc AI', false, 'generate');
  };

  const handleStartByStandard = () => {
    const bySubject = questions.filter((q) => q.subjectId === asgSubjectId).slice(0, 6);
    if (bySubject.length > 0) {
      setSelectedQuestionIds(bySubject.map((q) => q.id));
    }
    setLibrarySubjectFilter(asgSubjectId);
    setAsgTitle(`Bài tập chuẩn ${activeSubjectName}`);
    setStage('editor');
  };

  const handleAddSimilarQuestions = () => {
    const candidates = questions.filter(
      (q) => !selectedQuestionIds.includes(q.id) && (q.subjectId === asgSubjectId || librarySubjectFilter === 'ALL')
    );
    const toAdd = candidates.slice(0, 2).map((q) => q.id);
    if (toAdd.length === 0) {
      addToast('warning', 'Không còn câu hỏi mới', 'Đã chọn hết câu hỏi phù hợp trong bộ lọc.');
      return;
    }
    setSelectedQuestionIds((prev) => [...prev, ...toAdd]);
    addToast('success', `Đã thêm ${toAdd.length} câu hỏi tương tự vào bài tập`, 'Bạn có thể chỉnh sửa hoặc đổi thứ tự ngay trên thẻ câu hỏi.');
  };

  const handleAddMissingExplanations = () => {
    let updated = 0;
    for (const q of selectedQuestions) {
      if (!q.explanationText?.trim()) {
        onUpdateQuestion(q.id, {
          explanationText: `Gợi ý hướng dẫn cho "${q.topicName}": Kiểm tra dữ kiện đề bài và đối chiếu đáp án đúng.`,
        });
        updated += 1;
      }
    }
    const revealed: Record<string, boolean> = {};
    selectedQuestions.forEach((q) => {
      revealed[q.id] = true;
    });
    setRevealedAnswerIds((prev) => ({ ...prev, ...revealed }));
    addToast(
      'success',
      updated > 0 ? `Đã bổ sung lời giải cho ${updated} câu` : 'Đã bật hiển thị lời giải thích cho toàn bộ câu hỏi',
      'Nhấn biểu tượng mắt trên từng thẻ để ẩn/hiện phần giải thích.'
    );
  };

  const draftPreviewModal = (
    <UiverseGlassModal
      isOpen={draftModalOpen}
      onClose={() => setDraftModalOpen(false)}
      title={`🛡️ Preview & Edit Câu Hỏi Nháp (${draftQuestions.length} câu · ${draftSourceLabel || activeSubjectName})`}
      maxWidthClass="max-w-4xl"
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#E6E0D4] dark:border-[#27272A]">
          <div className="space-y-1">
            <p className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
              Chỉnh sửa trực tiếp đề bài (hỗ trợ LaTeX <code>$...$</code>) và kiểm tra đáp án trước khi lưu vào ngân hàng đề.
            </p>
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                draftExtractMode === 'live'
                  ? 'bg-[#ECFDF5] dark:bg-emerald-950/40 border-[#A7F3D0] dark:border-emerald-800 text-[#047857] dark:text-[#34D399]'
                  : 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800/60 text-amber-800 dark:text-amber-300'
              }`}
            >
              {draftExtractMode === 'live'
                ? '✨ Trích xuất bằng Gemini AI'
                : '🧭 Trích xuất cấu trúc cục bộ (chưa kết nối Gemini AI)'}
            </span>
          </div>
          <button
            type="button"
            disabled={isCheckingAllSanity || draftQuestions.length === 0}
            onClick={handleSanityCheckAllDrafts}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FFFDF9] dark:bg-[#202024] border border-[#D8D0C5] dark:border-[#3F3F46] hover:border-[#F97316] disabled:opacity-50 text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5] cursor-pointer"
          >
            {isCheckingAllSanity ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#F97316]" />
            ) : (
              <ShieldCheck className="w-3.5 h-3.5 text-[#059669]" />
            )}
            🛡️ Kiểm tra đáp án AI (Sanity-Check) tất cả
          </button>
        </div>

        <div className="space-y-3 max-h-[58vh] overflow-y-auto pr-1">
          {draftQuestions.length === 0 ? (
            <p className="text-xs text-[#57534E] dark:text-[#A1A1AA] py-6 text-center">
              Không còn câu hỏi nháp nào. Hãy đóng cửa sổ và trích xuất lại.
            </p>
          ) : (
            draftQuestions.map((item, idx) => {
              const sc = item.sanityCheck;
              const hasWarning = Boolean(
                sc && (!sc.passed || sc.unrealisticDataWarning || sc.wordingSuggestion)
              );

              return (
                <div
                  key={item.tempId}
                  className="p-4 rounded-2xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A] space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2 py-0.5 rounded-md bg-[#FFEDD5] dark:bg-[#F97316]/20 text-[11px] font-mono font-bold text-[#C2410C] dark:text-[#FB923C]">
                        Câu {idx + 1}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-[#FFFDF9] dark:bg-[#18181B] border border-[#E6E0D4] dark:border-[#3F3F46] text-[10px] font-bold text-[#57534E] dark:text-[#A1A1AA]">
                        {QUESTION_TYPE_LABELS[item.draft.questionType]}
                      </span>
                      {item.isChecking ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-[11px] font-bold text-amber-700 dark:text-amber-300">
                          <Loader2 className="w-3 h-3 animate-spin" />
                          Đang kiểm tra AI...
                        </span>
                      ) : sc && sc.mode !== 'live' && !hasWarning ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-[11px] font-bold text-amber-800 dark:text-amber-300">
                          🧭 Kiểm tra cấu trúc cục bộ (chưa kết nối Gemini AI)
                        </span>
                      ) : sc && !hasWarning ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#ECFDF5] dark:bg-emerald-950/40 border border-[#A7F3D0] dark:border-emerald-800/60 text-[11px] font-bold text-[#047857] dark:text-[#34D399]">
                          ✓ Đạt chuẩn Gemini AI ({sc.scoreScale10}/10)
                        </span>
                      ) : sc && hasWarning ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-orange-50 dark:bg-orange-950/40 border border-orange-300 dark:border-orange-800/70 text-[11px] font-bold text-orange-700 dark:text-orange-300">
                          <AlertTriangle className="w-3 h-3" />
                          {sc.mode === 'live'
                            ? `Cảnh báo Gemini AI (${sc.scoreScale10}/10)`
                            : `Cảnh báo kiểm tra cục bộ (${sc.scoreScale10}/10)`}
                        </span>
                      ) : null}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={Boolean(item.isChecking)}
                        onClick={() => handleSanityCheckDraft(item.tempId)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FFFDF9] dark:bg-[#18181B] border border-[#D8D0C5] dark:border-[#3F3F46] hover:border-[#F97316] disabled:opacity-50 text-[11px] font-bold text-[#1C1917] dark:text-[#F4F4F5] cursor-pointer"
                      >
                        {item.isChecking ? (
                          <Loader2 className="w-3 h-3 animate-spin text-[#F97316]" />
                        ) : (
                          <ShieldCheck className="w-3 h-3 text-[#059669]" />
                        )}
                        🛡️ Kiểm tra đáp án AI (Sanity-Check)
                      </button>
                      <button
                        type="button"
                        aria-label={`Xóa câu nháp ${idx + 1}`}
                        onClick={() =>
                          setDraftQuestions((prev) => prev.filter((d) => d.tempId !== item.tempId))
                        }
                        className="p-1.5 rounded-lg border border-[#D8D0C5] dark:border-[#3F3F46] bg-[#FFFDF9] dark:bg-[#18181B] text-[#78716C] hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Direct contentTemplate editor */}
                  <div className="space-y-1.5">
                    <label className="block text-[11px] font-bold text-[#57534E] dark:text-[#A1A1AA]">
                      Nội dung đề bài (contentTemplate · chỉnh sửa trực tiếp):
                    </label>
                    <textarea
                      rows={3}
                      aria-label={`Chỉnh sửa đề bài câu nháp ${idx + 1}`}
                      value={item.draft.contentTemplate}
                      onChange={(e) => {
                        const value = e.target.value;
                        setDraftQuestions((prev) =>
                          prev.map((d) =>
                            d.tempId === item.tempId
                              ? {
                                  ...d,
                                  draft: { ...d.draft, contentTemplate: value },
                                  sanityCheck: undefined,
                                }
                              : d
                          )
                        );
                      }}
                      className="w-full rounded-xl bg-[#FFFDF9] dark:bg-[#18181B] border border-[#D8D0C5] dark:border-[#3F3F46] focus:border-[#F97316] p-2.5 text-xs text-[#1C1917] dark:text-[#F4F4F5] outline-none font-mono"
                    />
                  </div>

                  {/* Live LaTeX Math Preview */}
                  <div className="p-3 rounded-xl bg-[#FFFDF9] dark:bg-[#18181B] border border-[#E6E0D4] dark:border-[#27272A] space-y-1">
                    <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#78716C] dark:text-[#A1A1AA]">
                      Xem trước công thức toán học (LaTeX)
                    </div>
                    <div className="text-sm font-semibold text-[#1C1917] dark:text-[#F4F4F5]">
                      <RichMathText text={item.draft.contentTemplate || 'Nhập nội dung câu hỏi...'} />
                    </div>
                  </div>

                  {/* Editable Options for MCQ */}
                  {item.draft.questionType === 'MULTIPLE_CHOICE' &&
                    item.draft.staticOptions &&
                    item.draft.staticOptions.length > 0 && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {item.draft.staticOptions.map((opt, optIdx) => (
                          <div
                            key={opt.id}
                            className={`flex items-center gap-2 px-2.5 py-2 rounded-xl border text-xs ${
                              opt.isCorrect
                                ? 'bg-[#ECFDF5] dark:bg-emerald-950/30 border-[#10B981] dark:border-emerald-700'
                                : 'bg-[#FFFDF9] dark:bg-[#18181B] border-[#D8D0C5] dark:border-[#3F3F46]'
                            }`}
                          >
                            <button
                              type="button"
                              aria-label={`Chọn đáp án đúng ${String.fromCharCode(65 + optIdx)} câu ${idx + 1}`}
                              onClick={() => {
                                setDraftQuestions((prev) =>
                                  prev.map((d) => {
                                    if (d.tempId !== item.tempId || !d.draft.staticOptions) return d;
                                    return {
                                      ...d,
                                      draft: {
                                        ...d.draft,
                                        staticOptions: d.draft.staticOptions.map((o, i) => ({
                                          ...o,
                                          isCorrect: i === optIdx,
                                        })),
                                      },
                                      sanityCheck: undefined,
                                    };
                                  })
                                );
                              }}
                              className={`w-6 h-6 rounded-lg font-mono font-bold text-[11px] shrink-0 cursor-pointer ${
                                opt.isCorrect
                                  ? 'bg-[#059669] text-white'
                                  : 'bg-[#FAF7F2] dark:bg-[#27272A] text-[#57534E] dark:text-[#A1A1AA]'
                              }`}
                            >
                              {String.fromCharCode(65 + optIdx)}
                            </button>
                            <div className="min-w-0 flex-1 space-y-1">
                              <input
                                type="text"
                                aria-label={`Nội dung lựa chọn ${String.fromCharCode(65 + optIdx)} câu ${idx + 1}`}
                                value={opt.text}
                                onChange={(e) => {
                                  const nextOptText = e.target.value;
                                  setDraftQuestions((prev) =>
                                    prev.map((d) => {
                                      if (d.tempId !== item.tempId || !d.draft.staticOptions) return d;
                                      return {
                                        ...d,
                                        draft: {
                                          ...d.draft,
                                          staticOptions: d.draft.staticOptions.map((o, i) =>
                                            i === optIdx ? { ...o, text: nextOptText } : o
                                          ),
                                        },
                                        sanityCheck: undefined,
                                      };
                                    })
                                  );
                                }}
                                className="w-full bg-transparent text-xs text-[#1C1917] dark:text-[#F4F4F5] outline-none"
                              />
                              {opt.text.includes('$') && (
                                <div className="text-[11px] text-[#57534E] dark:text-[#A1A1AA]">
                                  <RichMathText text={opt.text} />
                                </div>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                  {/* Sanity Check Warnings / Feedback */}
                  {sc && hasWarning && (
                    <div className="p-3 rounded-xl bg-orange-50 dark:bg-orange-950/30 border border-orange-300 dark:border-orange-800/60 text-xs text-orange-800 dark:text-orange-200 space-y-1">
                      <div className="font-bold flex items-center gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {sc.mode === 'live'
                            ? `Cảnh báo kiểm duyệt Gemini AI (${sc.scoreScale10}/10)`
                            : 'Cảnh báo kiểm tra cấu trúc cục bộ (chưa kết nối Gemini AI)'}
                        </span>
                      </div>
                      {sc.unrealisticDataWarning && (
                        <div>
                          <strong>Dữ kiện phi thực tế:</strong> {sc.unrealisticDataWarning}
                        </div>
                      )}
                      {sc.wordingSuggestion && (
                        <div>
                          <strong>Góp ý diễn đạt:</strong> {sc.wordingSuggestion}
                        </div>
                      )}
                      {!sc.unrealisticDataWarning && !sc.wordingSuggestion && sc.quickSummary && (
                        <div>{sc.quickSummary}</div>
                      )}
                    </div>
                  )}

                  {sc && !hasWarning && sc.quickSummary && (
                    <div
                      className={`text-[11px] font-medium ${
                        sc.mode === 'live'
                          ? 'text-[#047857] dark:text-[#34D399]'
                          : 'text-amber-700 dark:text-amber-300'
                      }`}
                    >
                      {sc.quickSummary}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-[#E6E0D4] dark:border-[#27272A]">
          <button
            type="button"
            onClick={() => setDraftModalOpen(false)}
            className="px-3.5 py-2 rounded-xl border border-[#D8D0C5] dark:border-[#3F3F46] text-xs font-semibold text-[#57534E] dark:text-[#A1A1AA] cursor-pointer"
          >
            Hủy
          </button>
          <button
            type="button"
            disabled={draftQuestions.length === 0}
            onClick={handleApproveAndSaveDrafts}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#059669] hover:bg-[#047857] disabled:opacity-50 text-white text-xs font-extrabold cursor-pointer"
          >
            ✓ Duyệt & Lưu Vào Đề Thi ({draftQuestions.length} câu)
          </button>
        </div>
      </div>
    </UiverseGlassModal>
  );

  // ============================================================================
  // STAGE 1: WAYGROUND START SCREEN ("Bạn muốn bắt đầu như thế nào?")
  // ============================================================================
  if (stage === 'start') {
    return (
      <div className="wayground-shell rounded-2xl border border-[#E6E0D4] dark:border-[#27272A] bg-[#FFFDF9] dark:bg-[#18181B] p-4 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onCloseStudio}
            className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-[#D8D0C5] dark:border-[#3F3F46] text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5] hover:bg-[#FAF7F2] dark:hover:bg-[#27272A] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Quay lại danh sách bài tập
          </button>

          <button
            type="button"
            onClick={() => setStage('editor')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#D8D0C5] dark:border-[#3F3F46] text-xs font-bold text-[#F97316] dark:text-[#FB923C] hover:border-[#F97316] cursor-pointer"
          >
            Mở trình soạn thảo ({selectedQuestionIds.length} câu đang chọn) →
          </button>
        </div>

        <div className="max-w-4xl mx-auto space-y-6">
          <div className="text-center space-y-1.5">
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1C1917] dark:text-[#F4F4F5]">
              Bạn muốn bắt đầu như thế nào?
            </h2>
            <p className="text-xs sm:text-sm text-[#57534E] dark:text-[#A1A1AA]">
              Chọn cách tạo bài tập cho <strong className="text-[#1C1917] dark:text-[#F4F4F5]">{classroomName}</strong> giống quy trình tạo bài trên Wayground
            </p>
          </div>

          {/* Import / Upload Dropzone */}
          <div className="rounded-2xl border-2 border-dashed border-[#D8D0C5] dark:border-[#3F3F46] bg-[#FAF7F2] dark:bg-[#202024] p-5 sm:p-7 space-y-5 text-center">
            <div className="space-y-1">
              <p className="text-sm sm:text-base font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                Tải lên các slide bài học, bảng tính hoặc bất kỳ tài liệu nào
              </p>
              <p className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
                Hỗ trợ PDF, CSV/TXT, ảnh bài tập, LaTeX (.tex), Python (.py) · Dung lượng tối đa 50 MB
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3">
              <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#FFFDF9] dark:bg-[#18181B] border border-[#D8D0C5] dark:border-[#3F3F46] hover:border-[#F97316] text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5] shadow-xs cursor-pointer">
                <Upload className="w-4 h-4 text-[#F97316]" />
                <span>Thiết bị</span>
                <input
                  type="file"
                  accept=".pdf,.txt,.csv,.png,.jpg,.jpeg,.py,.tex"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>

              <div className="flex items-center gap-1.5 rounded-xl bg-[#FFFDF9] dark:bg-[#18181B] border border-[#D8D0C5] dark:border-[#3F3F46] px-3 py-1.5 min-w-[260px] max-w-sm flex-1 sm:flex-initial">
                <Link2 className="w-4 h-4 text-[#57534E] dark:text-[#A1A1AA] shrink-0" />
                <input
                  type="url"
                  aria-label="Dán liên kết tài liệu"
                  value={linkDraft}
                  onChange={(e) => setLinkDraft(e.target.value)}
                  placeholder="Dán bất kỳ liên kết nào..."
                  className="w-full min-w-0 bg-transparent text-xs text-[#1C1917] dark:text-[#F4F4F5] placeholder:text-[#78716C] outline-none"
                />
                {linkDraft.trim() && (
                  <button
                    type="button"
                    onClick={handleAttachLink}
                    className="px-2.5 py-1 rounded-lg bg-[#F97316] text-white text-[11px] font-bold shrink-0 cursor-pointer"
                  >
                    Gắn
                  </button>
                )}
              </div>
            </div>

            <div className="pt-3 border-t border-[#E6E0D4] dark:border-[#27272A] space-y-3">
              <div>
                <div className="text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                  Nhập câu hỏi của bạn
                </div>
                <div className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
                  Bạn đã có danh sách câu hỏi chưa? Hãy dùng mẫu hoặc dán văn bản trực tiếp.
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={handleDownloadSampleCsv}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#FFFDF9] dark:bg-[#18181B] border border-[#D8D0C5] dark:border-[#3F3F46] hover:border-[#F97316] text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5] cursor-pointer"
                >
                  <FileSpreadsheet className="w-4 h-4 text-[#059669]" />
                  Sử dụng mẫu (Tải CSV)
                </button>
                <button
                  type="button"
                  onClick={() => setPasteBoxOpen((prev) => !prev)}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#FFFDF9] dark:bg-[#18181B] border border-[#D8D0C5] dark:border-[#3F3F46] hover:border-[#F97316] text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5] cursor-pointer"
                >
                  <FileText className="w-4 h-4 text-[#F97316]" />
                  Dán danh sách câu hỏi
                </button>
                <button
                  type="button"
                  onClick={() => setStage('editor')}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#FFFDF9] dark:bg-[#18181B] border border-[#D8D0C5] dark:border-[#3F3F46] hover:border-[#F97316] text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5] cursor-pointer"
                >
                  <BookOpen className="w-4 h-4 text-[#D97706]" />
                  Chọn từ ngân hàng đề ({questions.length} câu)
                </button>
              </div>

              {templateDownloaded && (
                <div className="max-w-xl mx-auto p-3 rounded-xl bg-[#ECFDF5] dark:bg-emerald-950/40 border border-[#A7F3D0] dark:border-emerald-800/60 text-xs text-[#047857] dark:text-[#34D399] font-semibold">
                  ✓ Đã tải <code>Mau_Cau_Hoi_Wayground.csv</code> về máy! Sau khi nhập xong câu hỏi, hãy nhấn nút <strong>Thiết bị</strong> ở phía trên để tải file lên ngay.
                </div>
              )}

              {pasteBoxOpen && (
                <div className="max-w-2xl mx-auto text-left p-3.5 rounded-xl bg-[#FFFDF9] dark:bg-[#18181B] border border-[#D8D0C5] dark:border-[#3F3F46] space-y-2.5">
                  <textarea
                    rows={4}
                    aria-label="Dán văn bản câu hỏi"
                    value={pasteText}
                    onChange={(e) => setPasteText(e.target.value)}
                    placeholder={`Câu 1: Công thức nghiệm phương trình bậc hai?\n*A. Đáp án đúng\nB. Phương án B\nC. Phương án C\nD. Phương án D`}
                    className="w-full rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A] p-3 text-xs text-[#1C1917] dark:text-[#F4F4F5] outline-none focus:border-[#F97316]"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setPasteBoxOpen(false)}
                      className="px-3 py-1.5 rounded-lg border border-[#D8D0C5] dark:border-[#3F3F46] text-xs font-semibold text-[#57534E] dark:text-[#A1A1AA] cursor-pointer"
                    >
                      Hủy
                    </button>
                    <button
                      type="button"
                      disabled={isExtractingDrafts}
                      onClick={handleImportPastedText}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#F97316] disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
                    >
                      {isExtractingDrafts && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      {isExtractingDrafts ? 'Đang trích xuất AI...' : 'Trích xuất & Kiểm duyệt'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* 3 Starter Mode Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Card 1: Create by prompt/topic */}
            <div className="wayground-card rounded-2xl border border-[#E6E0D4] dark:border-[#27272A] bg-[#FAF7F2] dark:bg-[#202024] p-4 flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-sm font-extrabold text-[#1C1917] dark:text-[#F4F4F5]">
                    Tạo bằng lời nhắc hoặc văn bản
                  </h3>
                  <Sparkles className="w-4 h-4 text-[#F97316] shrink-0" />
                </div>
                <p className="mt-1 text-xs text-[#57534E] dark:text-[#A1A1AA]">
                  Nhập chủ đề hoặc văn bản đề thi để AI trích xuất bản nháp và kiểm duyệt trước khi lưu.
                </p>
              </div>
              <div className="flex items-center gap-2 rounded-xl bg-[#FFFDF9] dark:bg-[#18181B] border border-[#D8D0C5] dark:border-[#3F3F46] px-2.5 py-1.5">
                <input
                  type="text"
                  aria-label="Nhập đề tài tạo bài tập"
                  value={promptDraft}
                  onChange={(e) => setPromptDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleStartFromPrompt();
                    }
                  }}
                  placeholder="Bắt đầu một đề tài..."
                  className="w-full min-w-0 bg-transparent text-xs text-[#1C1917] dark:text-[#F4F4F5] placeholder:text-[#78716C] outline-none"
                />
                <button
                  type="button"
                  disabled={isExtractingDrafts}
                  onClick={handleStartFromPrompt}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F97316] disabled:opacity-60 text-white text-[11px] font-bold shrink-0 cursor-pointer"
                >
                  {isExtractingDrafts ? <Loader2 className="w-3 h-3 animate-spin" /> : 'Tạo'}
                </button>
              </div>
            </div>

            {/* Card 2: Curriculum standard */}
            <div className="wayground-card rounded-2xl border border-[#E6E0D4] dark:border-[#27272A] bg-[#FAF7F2] dark:bg-[#202024] p-4 flex flex-col justify-between gap-3">
              <div>
                <h3 className="font-display text-sm font-extrabold text-[#1C1917] dark:text-[#F4F4F5]">
                  Tạo theo Chương trình giảng dạy
                </h3>
                <p className="mt-1 text-xs text-[#57534E] dark:text-[#A1A1AA]">
                  Chọn môn & chế độ thi chuẩn GDPT 2018 rồi lấy bộ câu hỏi mẫu.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <select
                  aria-label="Chọn môn học tạo theo chương trình"
                  value={asgSubjectId}
                  onChange={(e) => setAsgSubjectId(e.target.value)}
                  className="min-w-0 flex-1 rounded-xl bg-[#FFFDF9] dark:bg-[#18181B] border border-[#D8D0C5] dark:border-[#3F3F46] px-2.5 py-2 text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5]"
                >
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleStartByStandard}
                  className="px-3 py-2 rounded-xl bg-[#1C1917] dark:bg-[#F4F4F5] text-white dark:text-[#18181B] text-xs font-bold shrink-0 cursor-pointer"
                >
                  Chọn →
                </button>
              </div>
            </div>

            {/* Card 3: Start from scratch */}
            <button
              type="button"
              onClick={() => {
                setSelectedQuestionIds([]);
                setStage('editor');
                openCreateQuestionComposer();
              }}
              className="wayground-card rounded-2xl border border-[#E6E0D4] dark:border-[#27272A] bg-[#FAF7F2] dark:bg-[#202024] hover:border-[#F97316] p-4 text-left flex flex-col justify-between gap-3 cursor-pointer transition-colors"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-sm font-extrabold text-[#1C1917] dark:text-[#F4F4F5]">
                    Bắt đầu từ đầu →
                  </h3>
                  <Pencil className="w-4 h-4 text-[#059669]" />
                </div>
                <p className="mt-1 text-xs text-[#57534E] dark:text-[#A1A1AA]">
                  Mở trang soạn câu hỏi trống và tự thêm từng câu hoặc chọn từ kho bên phải.
                </p>
              </div>
              <span className="text-xs font-bold text-[#F97316] dark:text-[#FB923C]">
                Soạn câu hỏi thủ công + thư viện
              </span>
            </button>
          </div>
        </div>
        {draftPreviewModal}
      </div>
    );
  }

  // ============================================================================
  // STAGE 2: WAYGROUND 2-PANE ASSIGNMENT & QUIZ EDITOR
  // ============================================================================
  return (
    <div className="wayground-shell rounded-2xl border border-[#E6E0D4] dark:border-[#27272A] bg-[#FFFDF9] dark:bg-[#18181B] overflow-hidden">
      {/* Top Bar matching Wayground Quiz Editor */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-[#E6E0D4] dark:border-[#27272A] bg-[#FAF7F2] dark:bg-[#141417]">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <button
            type="button"
            aria-label={isEditingAssignment ? 'Quay lại danh sách đề đã giao' : 'Quay lại màn hình chọn cách tạo bài'}
            onClick={() => (isEditingAssignment ? onCloseStudio() : setStage('start'))}
            className="w-9 h-9 rounded-xl border border-[#D8D0C5] dark:border-[#3F3F46] bg-[#FFFDF9] dark:bg-[#202024] flex items-center justify-center text-[#1C1917] dark:text-[#F4F4F5] hover:border-[#F97316] shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>

          <input
            type="text"
            aria-label="Tiêu đề bài tập"
            value={asgTitle}
            onChange={(e) => setAsgTitle(e.target.value)}
            placeholder="Nhập tên bài tập / đề kiểm tra..."
            className="min-w-0 flex-1 max-w-md rounded-xl bg-[#FFFDF9] dark:bg-[#202024] border border-transparent focus:border-[#F97316] px-3 py-1.5 text-sm font-extrabold text-[#1C1917] dark:text-[#F4F4F5] outline-none"
          />

          {isEditingAssignment && (
            <span className="hidden sm:inline-flex px-2.5 py-1 rounded-lg bg-[#FEF3C7] dark:bg-amber-950/50 border border-[#FCD34D] dark:border-amber-700/50 text-[11px] font-mono font-bold text-[#B45309] dark:text-[#FBBF24] shrink-0">
              Đang sửa đề
            </span>
          )}

          <span className="hidden md:inline-flex px-2.5 py-1 rounded-lg bg-[#FFEDD5] dark:bg-[#F97316]/20 text-[11px] font-mono font-bold text-[#C2410C] dark:text-[#FB923C] shrink-0">
            {classroomName}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#D8D0C5] dark:border-[#3F3F46] bg-[#FFFDF9] dark:bg-[#202024] hover:border-[#F97316] text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5] cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5" />
            Cài đặt
          </button>

          <button
            type="button"
            onClick={() => setPreviewOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#D8D0C5] dark:border-[#3F3F46] bg-[#FFFDF9] dark:bg-[#202024] hover:border-[#F97316] text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5] cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" />
            Xem trước Quiz
          </button>

          <button
            type="button"
            onClick={onPublish}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-white text-xs font-extrabold shadow-xs cursor-pointer"
          >
            <Check className="w-3.5 h-3.5" />
            {isEditingAssignment ? 'Lưu cập nhật' : 'Xuất bản'}
          </button>
        </div>
      </div>

      {/* Main 2-Column Body */}
      <div className="wayground-editor-grid grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_360px]">
        {/* LEFT PANE: QUESTION CARDS */}
        <div className="p-4 sm:p-5 space-y-4 min-w-0">
          {/* Summary + Create Question CTA */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-sm font-extrabold text-[#1C1917] dark:text-[#F4F4F5] tabular-nums">
              {selectedQuestions.length} Câu hỏi · {totalPoints} Điểm · {asgDuration} phút
            </div>
            <button
              type="button"
              onClick={openCreateQuestionComposer}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FFFDF9] dark:bg-[#202024] border border-[#D8D0C5] dark:border-[#3F3F46] hover:border-[#F97316] text-xs font-extrabold text-[#1C1917] dark:text-[#F4F4F5] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-[#F97316]" />
              Tạo câu hỏi
            </button>
          </div>

          {/* Smart Actions Strip matching Wayground "Hành động AI" */}
          <div className="flex flex-wrap items-center gap-2 p-2.5 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A]">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#C2410C] dark:text-[#FB923C] pr-1">
              <Sparkles className="w-3.5 h-3.5" />
              Hành động AI
            </span>

            <button
              type="button"
              onClick={handleAddSimilarQuestions}
              className="px-2.5 py-1.5 rounded-lg bg-[#FFFDF9] dark:bg-[#18181B] border border-[#D8D0C5] dark:border-[#3F3F46] hover:border-[#F97316] text-[11px] font-bold text-[#1C1917] dark:text-[#F4F4F5] cursor-pointer"
            >
              Thêm câu hỏi tương tự
            </button>

            <button
              type="button"
              onClick={handleAddMissingExplanations}
              className="px-2.5 py-1.5 rounded-lg bg-[#FFFDF9] dark:bg-[#18181B] border border-[#D8D0C5] dark:border-[#3F3F46] hover:border-[#F97316] text-[11px] font-bold text-[#1C1917] dark:text-[#F4F4F5] cursor-pointer"
            >
              Thêm lời giải thích cho câu trả lời
            </button>

            <button
              type="button"
              onClick={onGenerateFourCodes}
              className="px-2.5 py-1.5 rounded-lg bg-[#FFFDF9] dark:bg-[#18181B] border border-[#D8D0C5] dark:border-[#3F3F46] hover:border-[#F97316] text-[11px] font-bold text-[#1C1917] dark:text-[#F4F4F5] cursor-pointer"
            >
              Sinh 4 mã đề đẳng cấu
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="px-2.5 py-1.5 rounded-lg bg-[#FFFDF9] dark:bg-[#18181B] border border-[#D8D0C5] dark:border-[#3F3F46] hover:border-[#F97316] text-[11px] font-bold text-[#57534E] dark:text-[#A1A1AA] cursor-pointer"
            >
              File ({uploadedFiles.length}) & Rubric ({rubricList.length})
            </button>
          </div>

          {/* Question List Cards */}
          {selectedQuestions.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#D8D0C5] dark:border-[#3F3F46] bg-[#FAF7F2] dark:bg-[#202024] p-8 text-center space-y-3">
              <p className="text-sm font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                Bài tập chưa có câu hỏi nào
              </p>
              <p className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
                Nhấn "+ Tạo câu hỏi" hoặc chọn nhanh câu hỏi từ bảng "Tìm câu hỏi" bên phải.
              </p>
              <button
                type="button"
                onClick={openCreateQuestionComposer}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#F97316] text-white text-xs font-bold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Tạo câu hỏi đầu tiên
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {selectedQuestions.map((q, idx) => {
                const instance = generateAlgorithmicIsomorphicQuestion(q, `WG_PREVIEW_${q.id}`);
                const numLabel = String(idx + 1).padStart(2, '0');
                const minsLabel = `${Math.max(1, Math.round((q.estimatedSeconds || 60) / 60))} phút`;
                const showExplanation = Boolean(revealedAnswerIds[q.id]);

                return (
                  <div
                    key={q.id}
                    className="wayground-question-card rounded-2xl border border-[#E6E0D4] dark:border-[#27272A] bg-[#FFFDF9] dark:bg-[#202024] p-4 space-y-3"
                  >
                    {/* Top Grip & Order Row */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono font-bold text-[#57534E] dark:text-[#A1A1AA]">
                        <GripVertical className="w-3.5 h-3.5 text-[#A8A29E]" />
                        <span className="text-[#1C1917] dark:text-[#F4F4F5]">
                          {numLabel} {QUESTION_TYPE_LABELS[q.questionType]}
                        </span>
                        <span>· {minsLabel}</span>
                        <span>· 1 Điểm</span>
                        {q.isParameterized && (
                          <span className="px-2 py-0.5 rounded bg-[#FFEDD5] dark:bg-[#F97316]/20 text-[#C2410C] dark:text-[#FB923C]">
                            Đẳng cấu
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-1">
                        <button
                          type="button"
                          aria-label={`Đưa câu ${numLabel} lên`}
                          disabled={idx === 0}
                          onClick={() => moveQuestion(idx, -1)}
                          className="p-1.5 rounded-lg text-[#57534E] dark:text-[#A1A1AA] hover:bg-[#FAF7F2] dark:hover:bg-[#27272A] disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Đưa câu ${numLabel} xuống`}
                          disabled={idx === selectedQuestions.length - 1}
                          onClick={() => moveQuestion(idx, 1)}
                          className="p-1.5 rounded-lg text-[#57534E] dark:text-[#A1A1AA] hover:bg-[#FAF7F2] dark:hover:bg-[#27272A] disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Xem giải thích câu ${numLabel}`}
                          onClick={() =>
                            setRevealedAnswerIds((prev) => ({ ...prev, [q.id]: !prev[q.id] }))
                          }
                          className="p-1.5 rounded-lg text-[#57534E] dark:text-[#A1A1AA] hover:bg-[#FAF7F2] dark:hover:bg-[#27272A] cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Nhân bản câu ${numLabel}`}
                          onClick={() => {
                            const cloned = onCreateQuestion({
                              subjectId: q.subjectId,
                              chapterNumber: q.chapterNumber,
                              topicName: `${q.topicName} (Bản sao)`,
                              questionType: q.questionType,
                              difficultyTier: q.difficultyTier,
                              estimatedSeconds: q.estimatedSeconds,
                              textbookSet: q.textbookSet,
                              isParameterized: q.isParameterized,
                              contentTemplate: q.contentTemplate,
                              formulaLatex: q.formulaLatex,
                              staticOptions: q.staticOptions || q.optionsPayload,
                              statementsPayload: q.statementsPayload,
                              correctShortAnswer: q.correctShortAnswer,
                              starterCode: q.starterCode,
                              functionName: q.functionName,
                              testCases: q.testCases,
                              explanationText: q.explanationText,
                            });
                            if (cloned) {
                              setSelectedQuestionIds((prev) => [...prev, cloned.id]);
                            }
                          }}
                          className="p-1.5 rounded-lg text-[#57534E] dark:text-[#A1A1AA] hover:bg-[#FAF7F2] dark:hover:bg-[#27272A] cursor-pointer"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Xóa câu ${numLabel} khỏi bài`}
                          onClick={() => toggleQuestion(q.id)}
                          className="p-1.5 rounded-lg text-[#BE123C] dark:text-[#FB7185] hover:bg-[#FFF1F2] dark:hover:bg-rose-950/40 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditQuestionComposer(q)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#D8D0C5] dark:border-[#3F3F46] bg-[#FAF7F2] dark:bg-[#18181B] hover:border-[#F97316] text-[11px] font-bold text-[#1C1917] dark:text-[#F4F4F5] cursor-pointer"
                        >
                          <Pencil className="w-3 h-3" />
                          {canManageQuestion(q) ? 'Chỉnh sửa' : 'Sao chép & sửa'}
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono">
                      <span
                        className={`px-2 py-0.5 rounded font-bold ${
                          canManageQuestion(q)
                            ? 'bg-[#ECFDF5] dark:bg-emerald-950/40 text-[#047857] dark:text-[#34D399]'
                            : 'bg-[#F4F1EA] dark:bg-[#27272A] text-[#57534E] dark:text-[#A1A1AA]'
                        }`}
                      >
                        {canManageQuestion(q)
                          ? 'Của tôi · Được sửa/xóa'
                          : q.isSystemLocked
                          ? 'Kho chuẩn · Đã khóa'
                          : 'Kho chung · Chỉ đọc'}
                      </span>
                    </div>

                    {/* Stem + Formula */}
                    <div className="space-y-2 text-sm font-semibold text-[#1C1917] dark:text-[#F4F4F5]">
                      <RichMathText text={instance.renderedContent} />
                      {instance.formulaLatex && (
                        <div className="p-2 rounded-xl bg-[#FAF7F2] dark:bg-[#18181B] border border-[#E6E0D4] dark:border-[#27272A]">
                          <MathFormula latex={instance.formulaLatex} />
                        </div>
                      )}
                    </div>

                    {/* 2-Column Options Grid matching Wayground */}
                    {instance.shuffledOptions && instance.shuffledOptions.length > 0 && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {instance.shuffledOptions.map((opt) => {
                          const isRight = opt.label === instance.correctOptionLabel || Boolean(opt.isCorrect);
                          return (
                            <div
                              key={opt.optionId}
                              className="flex items-start gap-2 text-xs text-[#1C1917] dark:text-[#E4E4E7]"
                            >
                              {isRight ? (
                                <CheckCircle2 className="w-4 h-4 text-[#059669] dark:text-[#34D399] shrink-0 mt-0.5" />
                              ) : (
                                <span className="w-4 h-4 rounded-full border border-[#D8D0C5] dark:border-[#52525B] shrink-0 mt-0.5" />
                              )}
                              <span className={isRight ? 'font-bold text-[#047857] dark:text-[#34D399]' : ''}>
                                <RichMathText text={opt.text} />
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Optional Non-MCQ Answer Preview */}
                    {q.questionType === 'TRUE_FALSE_CLUSTER' && q.statementsPayload && q.statementsPayload.length > 0 ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {q.statementsPayload.map((st) => (
                          <div
                            key={st.id}
                            className="flex items-start gap-2 text-xs rounded-xl border border-[#E6E0D4] dark:border-[#27272A] bg-[#FAF7F2] dark:bg-[#18181B] px-3 py-2"
                          >
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold shrink-0 ${
                                st.isTrue
                                  ? 'bg-[#ECFDF5] text-[#047857] dark:bg-emerald-950/50 dark:text-[#34D399]'
                                  : 'bg-[#FFF1F2] text-[#BE123C] dark:bg-rose-950/50 dark:text-[#FB7185]'
                              }`}
                            >
                              {st.id.toUpperCase()}: {st.isTrue ? 'Đúng' : 'Sai'}
                            </span>
                            <span className="text-[#1C1917] dark:text-[#E4E4E7]">{st.text}</span>
                          </div>
                        ))}
                      </div>
                    ) : q.questionType === 'PYTHON_CODING' ? (
                      <div className="rounded-xl border border-[#E6E0D4] dark:border-[#27272A] bg-[#18181B] text-[#E4E4E7] p-3 text-[11px] font-mono space-y-1">
                        <div className="text-[#FB923C]">
                          def {q.functionName || 'solve'}(...) · {(q.testCases || []).length} test case
                        </div>
                        {q.starterCode && (
                          <pre className="overflow-x-auto whitespace-pre-wrap text-[#A1A1AA]">
                            {q.starterCode}
                          </pre>
                        )}
                      </div>
                    ) : !instance.shuffledOptions && (
                      <div className="text-xs font-mono text-[#059669] dark:text-[#34D399] bg-[#ECFDF5] dark:bg-emerald-950/30 border border-[#A7F3D0] dark:border-emerald-800/50 rounded-xl px-3 py-2">
                        Đáp án chuẩn: {instance.expectedNumericAnswer ?? q.correctShortAnswer ?? 'Theo lời giải / test case'}
                      </div>
                    )}

                    {showExplanation && q.explanationText && (
                      <div className="p-2.5 rounded-xl bg-[#FAF7F2] dark:bg-[#18181B] border border-[#E6E0D4] dark:border-[#27272A] text-xs text-[#57534E] dark:text-[#A1A1AA]">
                        <strong className="text-[#1C1917] dark:text-[#F4F4F5]">Lời giải: </strong>
                        <RichMathText text={q.explanationText} />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* RIGHT PANE: "Tìm câu hỏi" LIBRARY SIDEBAR */}
        <aside className="border-t xl:border-t-0 xl:border-l border-[#E6E0D4] dark:border-[#27272A] bg-[#FAF7F2] dark:bg-[#141417] p-4 space-y-3 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-sm font-extrabold text-[#1C1917] dark:text-[#F4F4F5]">
              Tìm câu hỏi
            </h3>
            <button
              type="button"
              onClick={openCreateQuestionComposer}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FFFDF9] dark:bg-[#202024] border border-[#D8D0C5] dark:border-[#3F3F46] text-[11px] font-bold text-[#1C1917] dark:text-[#F4F4F5] hover:border-[#F97316] cursor-pointer"
            >
              <Plus className="w-3 h-3" />
              Thêm mới
            </button>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#78716C] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              aria-label="Tìm kiếm câu hỏi theo chủ đề"
              value={librarySearch}
              onChange={(e) => setLibrarySearch(e.target.value)}
              placeholder="Tìm kiếm câu hỏi về bất kỳ chủ đề nào..."
              className="w-full rounded-xl bg-[#FFFDF9] dark:bg-[#202024] border border-[#D8D0C5] dark:border-[#3F3F46] pl-8 pr-3 py-2 text-xs text-[#1C1917] dark:text-[#F4F4F5] placeholder:text-[#78716C] outline-none focus:border-[#F97316]"
            />
          </div>

          <div className="flex items-center gap-2">
            <select
              aria-label="Lọc câu hỏi thư viện theo môn"
              value={librarySubjectFilter}
              onChange={(e) => setLibrarySubjectFilter(e.target.value)}
              className="min-w-0 flex-1 rounded-xl bg-[#FFFDF9] dark:bg-[#202024] border border-[#D8D0C5] dark:border-[#3F3F46] px-2.5 py-1.5 text-xs font-semibold text-[#1C1917] dark:text-[#F4F4F5]"
            >
              <option value="ALL">Tất cả môn ({questions.length})</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setOnlyIsomorphicLibrary((v) => !v)}
              className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-bold shrink-0 cursor-pointer ${
                onlyIsomorphicLibrary
                  ? 'bg-[#F97316] border-[#F97316] text-white'
                  : 'bg-[#FFFDF9] dark:bg-[#202024] border-[#D8D0C5] dark:border-[#3F3F46] text-[#57534E] dark:text-[#A1A1AA]'
              }`}
            >
              Đẳng cấu
            </button>
          </div>

          <div className="space-y-2 max-h-[540px] overflow-y-auto pr-1">
            {filteredLibrary.length === 0 ? (
              <div className="p-6 rounded-xl border border-dashed border-[#D8D0C5] dark:border-[#3F3F46] text-center space-y-2.5">
                <Wand2 className="w-6 h-6 mx-auto text-[#F97316]" />
                <p className="text-xs font-semibold text-[#57534E] dark:text-[#A1A1AA]">
                  Không thấy câu hỏi khớp từ khóa.
                </p>
                <button
                  type="button"
                  onClick={openCreateQuestionComposer}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#FFFDF9] dark:bg-[#202024] border border-[#F97316] text-xs font-bold text-[#F97316] cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Tạo câu hỏi mới
                </button>
              </div>
            ) : (
              filteredLibrary.map((q) => {
                const added = selectedQuestionIds.includes(q.id);
                return (
                  <div
                    key={q.id}
                    className="p-3 rounded-xl bg-[#FFFDF9] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A] space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] font-bold text-[#F97316] dark:text-[#FB923C] truncate">
                        [{q.subjectId.toUpperCase()}] {q.topicName}
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        {canManageQuestion(q) && onDeleteQuestion && (
                          <button
                            type="button"
                            aria-label={`Xóa câu hỏi ${q.id} khỏi kho`}
                            onClick={() => {
                              setSelectedQuestionIds((prev) => prev.filter((id) => id !== q.id));
                              onDeleteQuestion(q.id);
                            }}
                            className="p-1 rounded-lg text-[#BE123C] dark:text-[#FB7185] hover:bg-[#FFF1F2] dark:hover:bg-rose-950/40 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => toggleQuestion(q.id)}
                          className={`px-2 py-1 rounded-lg text-[11px] font-bold shrink-0 cursor-pointer ${
                            added
                              ? 'bg-[#ECFDF5] dark:bg-emerald-950/60 text-[#047857] dark:text-[#34D399] border border-[#A7F3D0] dark:border-emerald-700/50'
                              : 'bg-[#FFEDD5] dark:bg-[#F97316]/20 text-[#C2410C] dark:text-[#FB923C]'
                          }`}
                        >
                          {added ? '✓ Đã thêm' : '+ Thêm'}
                        </button>
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-[10px] font-mono text-[#78716C] dark:text-[#A1A1AA]">
                      <span>{QUESTION_TYPE_LABELS[q.questionType]}</span>
                      <span>{canManageQuestion(q) ? 'Của tôi' : 'Kho chung · Chỉ đọc'}</span>
                    </div>
                    <p className="text-xs text-[#1C1917] dark:text-[#E4E4E7] line-clamp-2 leading-snug">
                      {q.contentTemplate}
                    </p>
                  </div>
                );
              })
            )}
          </div>
        </aside>
      </div>

      {/* MODAL A: SETTINGS & RUBRIC & ATTACHMENTS */}
      <UiverseGlassModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        title="⚙️ Cài đặt bài tập, Tệp đính kèm & Rubric"
        maxWidthClass="max-w-2xl"
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <select
              aria-label="Chọn môn học bài tập"
              value={asgSubjectId}
              onChange={(e) => setAsgSubjectId(e.target.value)}
              className="rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#D8D0C5] dark:border-[#3F3F46] px-3 py-2.5 text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5]"
            >
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Chọn chế độ giao bài tập"
              value={asgMode}
              onChange={(e) => setAsgMode(e.target.value as AssignmentDeliveryMode)}
              className="rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#D8D0C5] dark:border-[#3F3F46] px-3 py-2.5 text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5]"
            >
              <option value="ISOMORPHIC_AUTO_EXAM">🎲 Đề Đẳng Cấu Chấm Tự Động</option>
              <option value="HYBRID_WORKSHEET_UPLOAD">📄 Phiếu Bài Tập + Chấm Rubric</option>
              <option value="CODING_LAB_PYTHON10">🐍 Thực Hành Code Python THPT</option>
            </select>
          </div>

          <textarea
            rows={2}
            aria-label="Mô tả hướng dẫn bài tập"
            value={asgDesc}
            onChange={(e) => setAsgDesc(e.target.value)}
            placeholder="Hướng dẫn làm bài cho học sinh..."
            className="w-full rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#D8D0C5] dark:border-[#3F3F46] px-3 py-2 text-xs text-[#1C1917] dark:text-[#F4F4F5] outline-none focus:border-[#F97316]"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <UiverseFloatingInput
              label="Thời gian làm bài (Phút)"
              type="number"
              value={String(asgDuration)}
              onChange={(e) => setAsgDuration(Number(e.target.value) || 15)}
            />
            <UiverseFloatingInput
              label="Hạn chót nộp bài"
              value={asgDueDate}
              onChange={(e) => setAsgDueDate(e.target.value)}
            />
          </div>

          <UiverseArmorToggle
            checked={asgStrictAntiCheat}
            onChange={setAsgStrictAntiCheat}
            label="Kích hoạt Giám sát Liêm chính (Cảnh báo chuyển tab 3 lần)"
          />
          <UiverseArmorToggle
            checked={asgAllowFormula}
            onChange={setAsgAllowFormula}
            label="Cho phép học sinh mở Sổ Tay Công Thức"
          />

          {/* Attachments */}
          <div className="p-3 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A] space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                Tệp phiếu bài tập đính kèm ({uploadedFiles.length})
              </span>
              <label className="px-3 py-1.5 rounded-lg bg-[#FFFDF9] dark:bg-[#18181B] border border-[#D8D0C5] dark:border-[#3F3F46] text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5] cursor-pointer">
                + Đính kèm tệp
                <input type="file" onChange={handleFileUpload} className="hidden" />
              </label>
            </div>
            {uploadedFiles.map((att) => (
              <div key={att.id} className="flex items-center justify-between gap-2 text-xs">
                <span className="truncate text-[#1C1917] dark:text-[#F4F4F5]">
                  📄 {att.fileName} ({att.fileSizeKb} KB)
                </span>
                <button
                  type="button"
                  onClick={() => setUploadedFiles((prev) => prev.filter((f) => f.id !== att.id))}
                  className="text-[#BE123C] dark:text-[#FB7185] font-bold cursor-pointer"
                >
                  Gỡ
                </button>
              </div>
            ))}
          </div>

          {/* Rubric Criteria */}
          <div className="space-y-2">
            <div className="text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5]">
              Thang điểm Rubric:
            </div>
            {rubricList.map((r) => (
              <div
                key={r.id}
                className="flex items-center justify-between gap-2 p-2 rounded-lg bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A] text-xs"
              >
                <span className="text-[#1C1917] dark:text-[#F4F4F5]">{r.criterionTitle}</span>
                <span className="font-mono font-bold text-[#B45309] dark:text-[#FBBF24]">
                  {r.maxPoints}đ
                </span>
              </div>
            ))}
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={newRubricTitle}
                onChange={(e) => setNewRubricTitle(e.target.value)}
                placeholder="Tiêu chí Rubric mới..."
                className="min-w-0 flex-1 rounded-lg bg-[#FAF7F2] dark:bg-[#202024] border border-[#D8D0C5] dark:border-[#3F3F46] px-3 py-2 text-xs text-[#1C1917] dark:text-[#F4F4F5]"
              />
              <input
                type="number"
                step="0.5"
                value={newRubricMax}
                onChange={(e) => setNewRubricMax(Number(e.target.value))}
                className="w-20 rounded-lg bg-[#FAF7F2] dark:bg-[#202024] border border-[#D8D0C5] dark:border-[#3F3F46] px-2.5 py-2 text-xs font-mono text-[#1C1917] dark:text-[#F4F4F5]"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newRubricTitle.trim()) return;
                  setRubricList((prev) => [
                    ...prev,
                    { id: `rub_${Date.now()}`, criterionTitle: newRubricTitle.trim(), maxPoints: newRubricMax },
                  ]);
                  setNewRubricTitle('');
                }}
                className="px-3 py-2 rounded-lg bg-[#F97316] text-white text-xs font-bold cursor-pointer"
              >
                + Thêm
              </button>
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="button"
              onClick={() => setSettingsOpen(false)}
              className="px-4 py-2 rounded-xl bg-[#F97316] text-white text-xs font-bold cursor-pointer"
            >
              Xong
            </button>
          </div>
        </div>
      </UiverseGlassModal>

      {/* MODAL B: CREATE / EDIT QUESTION COMPOSER */}
      <UiverseGlassModal
        isOpen={createQuestionOpen}
        onClose={() => setCreateQuestionOpen(false)}
        title={editingQuestionId ? '✏️ Chỉnh sửa câu hỏi' : '➕ Tạo câu hỏi mới'}
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={handleSaveQuestionComposer} className="space-y-3">
          {!editingQuestionId && (
            <div className="grid grid-cols-2 gap-2">
              <select
                aria-label="Loại câu hỏi"
                value={qType}
                onChange={(e) => setQType(e.target.value as QuestionType)}
                className="rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#D8D0C5] dark:border-[#3F3F46] px-3 py-2 text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5]"
              >
                <option value="MULTIPLE_CHOICE">Trắc nghiệm (Multiple Choice)</option>
                <option value="TRUE_FALSE_CLUSTER">Đúng / Sai 4 mệnh đề</option>
                <option value="SHORT_ANSWER">Trả lời ngắn (Đáp án số)</option>
                <option value="PYTHON_CODING">Code Python (Tin học)</option>
              </select>
              <input
                type="number"
                min={15}
                step={15}
                aria-label="Thời gian dự kiến giây"
                value={qSeconds}
                onChange={(e) => setQSeconds(Number(e.target.value) || 60)}
                placeholder="Giây (VD: 60)"
                className="rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#D8D0C5] dark:border-[#3F3F46] px-3 py-2 text-xs font-mono text-[#1C1917] dark:text-[#F4F4F5]"
              />
            </div>
          )}

          <textarea
            rows={3}
            aria-label="Nội dung câu hỏi"
            value={qPrompt}
            onChange={(e) => setQPrompt(e.target.value)}
            placeholder="Nhập nội dung câu hỏi (có thể dùng biến số {{a}}, {{b}} để sinh đề đẳng cấu)..."
            className="w-full rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#D8D0C5] dark:border-[#3F3F46] px-3 py-2 text-xs sm:text-sm text-[#1C1917] dark:text-[#F4F4F5] outline-none focus:border-[#F97316]"
          />

          <input
            type="text"
            aria-label="Công thức LaTeX kèm theo"
            value={qLatex}
            onChange={(e) => setQLatex(e.target.value)}
            placeholder="Công thức LaTeX (tùy chọn, VD: y = ax^2 + bx + c)"
            className="w-full rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#D8D0C5] dark:border-[#3F3F46] px-3 py-2 text-xs font-mono text-[#1C1917] dark:text-[#F4F4F5]"
          />

          {detectedComposerVars.length > 0 && qType !== 'PYTHON_CODING' && (
            <div className="space-y-2 rounded-xl border border-[#059669]/35 bg-[#ECFDF5]/70 dark:bg-emerald-950/30 p-3">
              <div className="text-[11px] font-mono font-bold text-[#047857] dark:text-[#34D399]">
                Biến số tự động nhận diện: {detectedComposerVars.map((v) => `{{${v}}}`).join(', ')} (sinh ngẫu nhiên 2–12)
              </div>
              {(qType === 'MULTIPLE_CHOICE' || qType === 'SHORT_ANSWER') && (
                <div>
                  <label className="block text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5] mb-1">
                    Công thức tính đáp án đúng (VD: {detectedComposerVars.join(' + ')}):
                  </label>
                  <input
                    type="text"
                    aria-label="Công thức tính đáp án đúng"
                    value={qAnswerFormula}
                    onChange={(e) => setQAnswerFormula(e.target.value)}
                    placeholder={`VD: ${detectedComposerVars.join(' * 2 + ')}`}
                    className="w-full rounded-xl bg-[#FFFDF9] dark:bg-[#18181B] border border-[#D8D0C5] dark:border-[#3F3F46] px-3 py-2 text-xs font-mono text-[#1C1917] dark:text-[#F4F4F5]"
                  />
                </div>
              )}
            </div>
          )}

          {qType === 'MULTIPLE_CHOICE' && !(detectedComposerVars.length > 0 && qAnswerFormula.trim()) && (
            <div className="space-y-2">
              <div className="text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                Các phương án (chọn 1 đáp án đúng):
              </div>
              {qOptions.map((opt, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="wayground-correct-opt"
                    aria-label={`Đáp án đúng ${String.fromCharCode(65 + idx)}`}
                    checked={qCorrectIdx === idx}
                    onChange={() => setQCorrectIdx(idx)}
                    className="accent-[#059669]"
                  />
                  <input
                    type="text"
                    value={opt}
                    onChange={(e) =>
                      setQOptions((prev) => prev.map((v, i) => (i === idx ? e.target.value : v)))
                    }
                    placeholder={`Phương án ${String.fromCharCode(65 + idx)}`}
                    className="min-w-0 flex-1 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#D8D0C5] dark:border-[#3F3F46] px-3 py-1.5 text-xs text-[#1C1917] dark:text-[#F4F4F5]"
                  />
                </div>
              ))}
            </div>
          )}

          {qType === 'TRUE_FALSE_CLUSTER' && (
            <div className="space-y-2">
              <div className="text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                4 mệnh đề Đúng / Sai (chuẩn THPT 2025):
              </div>
              {qTfStatements.map((st, idx) => (
                <div key={st.id} className="flex flex-wrap items-center gap-2">
                  <span className="w-6 text-xs font-mono font-bold uppercase text-[#57534E] dark:text-[#A1A1AA]">
                    {st.id})
                  </span>
                  <input
                    type="text"
                    value={st.text}
                    onChange={(e) =>
                      setQTfStatements((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, text: e.target.value } : item))
                      )
                    }
                    placeholder={`Nội dung mệnh đề ${st.id.toUpperCase()}`}
                    className="min-w-0 flex-1 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#D8D0C5] dark:border-[#3F3F46] px-3 py-1.5 text-xs text-[#1C1917] dark:text-[#F4F4F5]"
                  />
                  <select
                    aria-label={`Đáp án mệnh đề ${st.id.toUpperCase()}`}
                    value={st.isTrue ? 'true' : 'false'}
                    onChange={(e) =>
                      setQTfStatements((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, isTrue: e.target.value === 'true' } : item
                        )
                      )
                    }
                    className="rounded-lg bg-[#FAF7F2] dark:bg-[#202024] border border-[#D8D0C5] dark:border-[#3F3F46] px-2.5 py-1.5 text-xs font-bold"
                  >
                    <option value="true">Đúng</option>
                    <option value="false">Sai</option>
                  </select>
                </div>
              ))}
            </div>
          )}

          {qType === 'SHORT_ANSWER' && !(detectedComposerVars.length > 0 && qAnswerFormula.trim()) && (
            <div>
              <label className="block text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5] mb-1">
                Đáp án số chuẩn (tối đa 4 ký tự khi chấm tự động):
              </label>
              <input
                type="number"
                step="any"
                aria-label="Đáp án trả lời ngắn chuẩn"
                value={qShortAnswer}
                onChange={(e) => setQShortAnswer(e.target.value)}
                placeholder="VD: 12 hoặc 3.5"
                className="w-full rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#D8D0C5] dark:border-[#3F3F46] px-3 py-2 text-xs font-mono text-[#1C1917] dark:text-[#F4F4F5]"
              />
            </div>
          )}

          {qType === 'PYTHON_CODING' && (
            <div className="space-y-2.5 rounded-xl border border-[#E6E0D4] dark:border-[#27272A] bg-[#FAF7F2] dark:bg-[#141417] p-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  aria-label="Tên hàm Python"
                  value={qPyFuncName}
                  onChange={(e) => setQPyFuncName(e.target.value)}
                  placeholder="Tên hàm (VD: solve)"
                  className="rounded-xl bg-[#FFFDF9] dark:bg-[#202024] border border-[#D8D0C5] dark:border-[#3F3F46] px-3 py-1.5 text-xs font-mono"
                />
                <input
                  type="text"
                  aria-label="Mô tả test case"
                  value={qPyDesc}
                  onChange={(e) => setQPyDesc(e.target.value)}
                  placeholder="Mô tả test case"
                  className="rounded-xl bg-[#FFFDF9] dark:bg-[#202024] border border-[#D8D0C5] dark:border-[#3F3F46] px-3 py-1.5 text-xs"
                />
              </div>
              <textarea
                rows={3}
                aria-label="Mã khởi tạo Python"
                value={qPyStarter}
                onChange={(e) => setQPyStarter(e.target.value)}
                placeholder="def solve(n): ..."
                className="w-full rounded-xl bg-[#18181B] text-[#E4E4E7] border border-[#3F3F46] px-3 py-2 text-xs font-mono"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  aria-label="Input test case"
                  value={qPyInput}
                  onChange={(e) => setQPyInput(e.target.value)}
                  placeholder="Input mẫu (VD: 5)"
                  className="rounded-xl bg-[#FFFDF9] dark:bg-[#202024] border border-[#D8D0C5] dark:border-[#3F3F46] px-3 py-1.5 text-xs font-mono"
                />
                <input
                  type="text"
                  aria-label="Output mong đợi"
                  value={qPyExpected}
                  onChange={(e) => setQPyExpected(e.target.value)}
                  placeholder="Output mong đợi"
                  className="rounded-xl bg-[#FFFDF9] dark:bg-[#202024] border border-[#D8D0C5] dark:border-[#3F3F46] px-3 py-1.5 text-xs font-mono"
                />
              </div>
            </div>
          )}

          <input
            type="text"
            aria-label="Lời giải thích đáp án"
            value={qExplanation}
            onChange={(e) => setQExplanation(e.target.value)}
            placeholder="Lời giải thích hiển thị cho học sinh sau khi nộp (tùy chọn)..."
            className="w-full rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#D8D0C5] dark:border-[#3F3F46] px-3 py-2 text-xs text-[#1C1917] dark:text-[#F4F4F5]"
          />

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreateQuestionOpen(false)}
              className="px-3.5 py-2 rounded-xl border border-[#D8D0C5] dark:border-[#3F3F46] text-xs font-semibold text-[#57534E] dark:text-[#A1A1AA] cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-[#F97316] text-white text-xs font-bold cursor-pointer"
            >
              {editingQuestionId ? 'Lưu chỉnh sửa' : '+ Thêm vào bài tập'}
            </button>
          </div>
        </form>
      </UiverseGlassModal>

      {/* MODAL C: STUDENT QUIZ PREVIEW */}
      <UiverseGlassModal
        isOpen={previewOpen}
        onClose={() => setPreviewOpen(false)}
        title={`▶ Xem trước Quiz: ${asgTitle || 'Bài tập mới'}`}
        maxWidthClass="max-w-2xl"
      >
        <div className="space-y-4 max-h-[65vh] overflow-y-auto pr-1">
          {selectedQuestions.length === 0 ? (
            <p className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
              Chưa có câu hỏi nào được chọn để xem trước.
            </p>
          ) : (
            selectedQuestions.map((q, idx) => {
              const inst = generateAlgorithmicIsomorphicQuestion(q, `STUDENT_PREVIEW_${idx}`);
              return (
                <div
                  key={q.id}
                  className="p-4 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A] space-y-2.5"
                >
                  <div className="text-xs font-mono font-bold text-[#F97316] dark:text-[#FB923C]">
                    Câu {idx + 1} / {selectedQuestions.length}
                  </div>
                  <div className="text-sm font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                    <RichMathText text={inst.renderedContent} />
                  </div>
                  {inst.shuffledOptions && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {inst.shuffledOptions.map((opt) => {
                        const chosen = previewAnswers[q.id] === opt.label;
                        return (
                          <button
                            key={opt.optionId}
                            type="button"
                            onClick={() =>
                              setPreviewAnswers((prev) => ({ ...prev, [q.id]: opt.label }))
                            }
                            className={`text-left px-3 py-2 rounded-xl border text-xs cursor-pointer ${
                              chosen
                                ? 'bg-[#FFEDD5] dark:bg-[#F97316]/20 border-[#F97316] font-bold text-[#1C1917] dark:text-[#F4F4F5]'
                                : 'bg-[#FFFDF9] dark:bg-[#18181B] border-[#D8D0C5] dark:border-[#3F3F46] text-[#1C1917] dark:text-[#D4D4D8]'
                            }`}
                          >
                            <strong>{opt.label}.</strong> <RichMathText text={opt.text} />
                          </button>
                        );
                      })}
                    </div>
                  )}
                  {q.questionType === 'TRUE_FALSE_CLUSTER' && q.statementsPayload && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {q.statementsPayload.map((st) => (
                        <div
                          key={st.id}
                          className="px-3 py-2 rounded-xl border border-[#D8D0C5] dark:border-[#3F3F46] bg-[#FFFDF9] dark:bg-[#18181B] text-xs text-[#1C1917] dark:text-[#D4D4D8]"
                        >
                          <strong className="uppercase">{st.id})</strong> {st.text}
                        </div>
                      ))}
                    </div>
                  )}
                  {q.questionType === 'SHORT_ANSWER' && (
                    <input
                      type="text"
                      aria-label={`Nhập đáp án câu ${idx + 1}`}
                      value={previewAnswers[q.id] || ''}
                      onChange={(e) =>
                        setPreviewAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                      }
                      placeholder="Học sinh nhập đáp án số tại đây..."
                      className="w-full rounded-xl border border-[#D8D0C5] dark:border-[#3F3F46] bg-[#FFFDF9] dark:bg-[#18181B] px-3 py-2 text-xs font-mono"
                    />
                  )}
                  {q.questionType === 'PYTHON_CODING' && (
                    <pre className="p-3 rounded-xl bg-[#18181B] text-[#E4E4E7] text-xs font-mono overflow-x-auto">
                      {q.starterCode || `def ${q.functionName || 'solve'}(n):\n    pass`}
                    </pre>
                  )}
                </div>
              );
            })
          )}
        </div>
      </UiverseGlassModal>

      {draftPreviewModal}
    </div>
  );
};

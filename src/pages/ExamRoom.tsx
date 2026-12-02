import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  ExternalLink,
  Eye,
  FileText,
  KeyRound,
  Layers,
  Lock,
  Pencil,
  Play,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  UiverseMagicButton,
  UiverseNeoBrutalButton,
  UiverseSpotlightBentoCard,
  UiverseHexagonRadio,
  UiverseFloatingInput,
  UiverseArmorToggle,
  UiverseServerTimer,
  UiverseTrustShield,
  UiverseGlassModal,
  UiverseCodeTerminal,
  UiverseFormulaSheetDrawer,
  UiverseSocraticChatDrawer,
  UiverseEmptyState,
} from '../components/uiverse';
import { MathFormula, RichMathText } from '../components/uiverse/MathFormula';
import { InteractiveScratchpad } from '../components/uiverse/InteractiveScratchpad';
import {
  buildIsomorphicExamPacket,
  gradeQuestionInstance,
  evaluateAntiCheatTelemetry,
  calculateFairEloDelta,
  sealExamPacketAnswers,
  unsealQuestionInstanceAnswers,
} from '../utils/fairnessEngine';
import {
  generateNoctoriumIsomorphicPacket,
  gradeNoctoriumGdpt2018Exam,
  type NoctoriumGdptGradingReport,
} from '../utils/noctoriumBankEngine';
import { installSourceGuard } from '../utils/sourceGuard';
import { getClientAuthHeaders } from '../utils/securityCrypto';
import { accumulateQuestionElapsedMs } from '../utils/uiHelpers';
import {
  clearActiveExamSnapshot,
  computeRemainingSeconds,
  loadActiveExamSnapshot,
  saveActiveExamSnapshot,
} from '../utils/examSessionRecovery';
import { playWarningBuzzer } from '../utils/soundEffects';
import { KienMascot } from '../components/mascot/KienMascot';
import { FptBrandBadge } from '../components/branding/FptBrandMark';
import { KHO_DE_PDF_CATALOG, type KhoDePdfEntry } from '../data/khoDeCatalog';
import type {
  AntiCheatTimelineEvent,
  ExamAttempt,
  GeneratedQuestionInstance,
  NoctoriumExamSessionRequest,
} from '../types';

export const ExamRoom: React.FC = () => {
  const {
    currentUser,
    subjects,
    activeSubjectId,
    setActiveSubjectId,
    questions,
    liveTournaments,
    noctoriumExamRequest,
    launchNoctoriumExam,
    clearNoctoriumExam,
    recordExamAttempt,
    recordMistakeEntry,
    submitFairnessAppeal,
    systemSettings,
    setRoute,
    addToast,
  } = useApp();

  const [examPhase, setExamPhase] = useState<'setup' | 'active' | 'result'>('setup');
  const [selectedSubject, setSelectedSubject] = useState<string>(activeSubjectId || 'math10');
  const [setupGradeTab, setSetupGradeTab] = useState<10 | 11 | 12>(() => {
    const subId = activeSubjectId || 'math10';
    if (subId.endsWith('12')) return 12;
    if (subId.endsWith('11')) return 11;
    return 10;
  });
  const [setupExamPreset, setSetupExamPreset] = useState<'QUICK_15' | 'STANDARD_45' | 'GDPT_22'>(() =>
    systemSettings.defaultExamDurationMinutes === 45 ? 'STANDARD_45' : 'QUICK_15'
  );
  const [durationMinutes, setDurationMinutes] = useState<15 | 45 | 50 | 90>(
    ([15, 45, 50, 90].includes(systemSettings.defaultExamDurationMinutes)
      ? systemSettings.defaultExamDurationMinutes
      : 15) as 15 | 45 | 50 | 90
  );
  const [activeTournamentTitle, setActiveTournamentTitle] = useState<string | null>(null);
  const [activeNoctoriumReq, setActiveNoctoriumReq] =
    useState<NoctoriumExamSessionRequest | null>(null);
  const [gdptReport, setGdptReport] = useState<NoctoriumGdptGradingReport | null>(null);
  const [pdfModalOpen, setPdfModalOpen] = useState(false);
  const [lobbyPdfPreview, setLobbyPdfPreview] = useState<KhoDePdfEntry | null>(null);
  const [lobbyPdfCategory, setLobbyPdfCategory] = useState<'ALL' | 'Sưu tầm' | 'Biên soạn'>('ALL');

  const pdfCountBySubject = useMemo(() => {
    const map: Record<string, number> = {};
    for (const item of KHO_DE_PDF_CATALOG) {
      map[item.subjectId] = (map[item.subjectId] || 0) + 1;
    }
    return map;
  }, []);

  // Teacher Exam Code Entry State
  type TeacherCodeAssignmentPreview = {
    assignmentId: string;
    classroomId: string;
    classroomName: string;
    teacherFullName: string;
    examCode: string;
    title: string;
    description: string;
    subjectId: string;
    subjectName: string;
    deliveryMode: string;
    durationMinutes: number;
    questionCount: number;
    strictAntiCheat: boolean;
    allowFormulaSheet: boolean;
    dueDate: string;
  };
  const [teacherCodeInput, setTeacherCodeInput] = useState('');
  const [isResolvingTeacherCode, setIsResolvingTeacherCode] = useState(false);
  const [isEnteringTeacherExam, setIsEnteringTeacherExam] = useState(false);
  const [teacherCodeError, setTeacherCodeError] = useState<string | null>(null);
  const [resolvedTeacherCode, setResolvedTeacherCode] = useState<{
    kind: 'assignment' | 'classroom';
    code: string;
    classroomId: string;
    classroomName: string;
    teacherFullName: string;
    selectedAssignment: TeacherCodeAssignmentPreview | null;
    assignments: TeacherCodeAssignmentPreview[];
  } | null>(null);
  const [mobilePaletteOpen, setMobilePaletteOpen] = useState(false);

  // Active Exam State
  const [seedSignature, setSeedSignature] = useState('');
  const [examQuestions, setExamQuestions] = useState<GeneratedQuestionInstance[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, any>>({});
  const [flaggedIds, setFlaggedIds] = useState<string[]>([]);
  const [remainingSeconds, setRemainingSeconds] = useState(900);
  const [totalSeconds, setTotalSeconds] = useState(900);
  const [pingMs, setPingMs] = useState<number | null>(null);
  const [connectionStatus, setConnectionStatus] = useState<'connected' | 'offline'>('connected');

  // v2.0 Drawers inside Exam Room
  const [formulaDrawerOpen, setFormulaDrawerOpen] = useState(false);
  const [socraticDrawerOpen, setSocraticDrawerOpen] = useState(false);
  const [scratchpadOpen, setScratchpadOpen] = useState(false);
  const [postExamSocraticQ, setPostExamSocraticQ] =
    useState<GeneratedQuestionInstance | null>(null);

  // Anti-Cheat Telemetry State
  const [tabSwitchCount, setTabSwitchCount] = useState(0);
  const [blurPenaltySeconds, setBlurPenaltySeconds] = useState(0);
  const [violationModal, setViolationModal] = useState<{
    open: boolean;
    count: number;
    message: string;
  }>({ open: false, count: 0, message: '' });
  const [timelineEvents, setTimelineEvents] = useState<AntiCheatTimelineEvent[]>([]);
  const [timeSpentMsByQuestion, setTimeSpentMsByQuestion] = useState<Record<string, number>>({});
  const questionStartRef = useRef<number>(Date.now());
  const examStartRef = useRef<number>(Date.now());
  const examDeadlineAtMsRef = useRef<number | null>(null);
  const restoredExamUserRef = useRef<string | null>(null);
  const answersRef = useRef(answers);
  answersRef.current = answers;
  const flaggedIdsRef = useRef(flaggedIds);
  flaggedIdsRef.current = flaggedIds;
  const timeSpentRef = useRef(timeSpentMsByQuestion);
  timeSpentRef.current = timeSpentMsByQuestion;
  const tabSwitchCountRef = useRef(tabSwitchCount);
  tabSwitchCountRef.current = tabSwitchCount;
  const currentIndexRef = useRef(currentIndex);
  currentIndexRef.current = currentIndex;
  const examQuestionsRef = useRef(examQuestions);
  examQuestionsRef.current = examQuestions;
  const timelineEventsRef = useRef(timelineEvents);
  timelineEventsRef.current = timelineEvents;
  const handleSubmitRef = useRef<(overrideTabCount?: number) => void>(() => {});
  const autoSubmittedRef = useRef(false);
  const serverSessionIdRef = useRef<string | null>(null);
  const [isTeacherCodeSession, setIsTeacherCodeSession] = useState(false);
  const isTeacherCodeSessionRef = useRef(false);
  isTeacherCodeSessionRef.current = isTeacherCodeSession;
  const [teacherExamPolicy, setTeacherExamPolicy] = useState<{
    allowFormulaSheet: boolean;
    strictAntiCheat: boolean;
  } | null>(null);
  const teacherExamPolicyRef = useRef(teacherExamPolicy);
  teacherExamPolicyRef.current = teacherExamPolicy;
  const [serverAuthoritativeMode, setServerAuthoritativeMode] = useState(false);
  const [isSubmittingExam, setIsSubmittingExam] = useState(false);

  // Final Result & Appeal Modal State
  const [completedAttempt, setCompletedAttempt] = useState<ExamAttempt | null>(null);
  const [completedServerSessionId, setCompletedServerSessionId] = useState<string | null>(null);
  const [answerPdfModalOpen, setAnswerPdfModalOpen] = useState(false);
  const [answerPdfBlobUrl, setAnswerPdfBlobUrl] = useState<string | null>(null);
  const [isLoadingAnswerPdf, setIsLoadingAnswerPdf] = useState(false);
  const [answerPdfError, setAnswerPdfError] = useState<string | null>(null);
  const [appealQuestionId, setAppealQuestionId] = useState<string | null>(null);
  const [appealText, setAppealText] = useState('');
  const [mistakeExplanations, setMistakeExplanations] = useState<
    Record<
      string,
      {
        text: string;
        cached: boolean;
        loading: boolean;
        mode?: 'live' | 'fallback';
        rateLimited?: boolean;
      }
    >
  >({});

  useEffect(() => {
    return () => {
      if (answerPdfBlobUrl) {
        URL.revokeObjectURL(answerPdfBlobUrl);
      }
    };
  }, [answerPdfBlobUrl]);

  const resetAnswerPdfViewer = () => {
    setAnswerPdfModalOpen(false);
    setAnswerPdfError(null);
    setIsLoadingAnswerPdf(false);
    setCompletedServerSessionId(null);
    setAnswerPdfBlobUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
  };

  const requestMistakeExplanation = async (
    q: GeneratedQuestionInstance,
    studentWrongAns: string,
    correctAnsDisplay: string
  ) => {
    setMistakeExplanations((prev) => ({
      ...prev,
      [q.instanceId]: {
        text: prev[q.instanceId]?.text || '',
        cached: prev[q.instanceId]?.cached || false,
        loading: true,
      },
    }));

    try {
      const selectedOptionText =
        q.questionType === 'MULTIPLE_CHOICE'
          ? q.shuffledOptions?.find((o) => o.label === studentWrongAns)?.text || ''
          : '';
      const res = await fetch('/api/gemini/explain-mistake', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getClientAuthHeaders() },
        body: JSON.stringify({
          questionId: q.questionId,
          instanceId: q.instanceId,
          selectedOption: studentWrongAns || 'Bỏ trống',
          selectedOptionText,
          questionContent: q.renderedContent,
          renderedQuestionText: q.renderedContent,
          correctAnswer: correctAnsDisplay,
          staticExplanation: q.explanationText,
          subjectName: completedAttempt?.examTitle || 'THPT',
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        explanation?: string;
        cached?: boolean;
        mode?: string;
        rateLimited?: boolean;
        error?: string;
      };
      if (!res.ok || !data.explanation) {
        throw new Error(data.error || 'Không thể tải giải thích AI lúc này.');
      }
      const mode: 'live' | 'fallback' =
        data.mode === 'live' || data.mode === 'gemini' ? 'live' : 'fallback';
      setMistakeExplanations((prev) => ({
        ...prev,
        [q.instanceId]: {
          text: data.explanation!,
          cached: Boolean(data.cached),
          loading: false,
          mode,
          rateLimited: Boolean(data.rateLimited),
        },
      }));
    } catch (err) {
      const offlineText =
        `💡 **Phân tích lỗi sai (chế độ cục bộ ngoại tuyến):** Em đã chọn **${studentWrongAns || 'Bỏ trống'}**, trong khi đáp án đúng là **${correctAnsDisplay || 'theo lời giải chuẩn'}**.\n\n` +
        (q.explanationText
          ? `📘 **Hướng dẫn chuẩn:** ${q.explanationText}`
          : 'Hãy kiểm tra lại điều kiện xác định và phép biến đổi trước khi chọn đáp án.');
      setMistakeExplanations((prev) => ({
        ...prev,
        [q.instanceId]: {
          text: offlineText,
          cached: false,
          loading: false,
          mode: 'fallback',
        },
      }));
      addToast(
        'warning',
        'Đang dùng gợi ý lỗi sai cục bộ',
        err instanceof Error ? `${err.message} Hệ thống đã hiển thị phân tích ngoại tuyến.` : 'Hệ thống đã hiển thị phân tích ngoại tuyến.'
      );
    }
  };

  const handleOpenAuthorizedAnswerPdf = async () => {
    if (!completedServerSessionId) return;
    setAnswerPdfModalOpen(true);
    if (answerPdfBlobUrl) return;
    setIsLoadingAnswerPdf(true);
    setAnswerPdfError(null);
    try {
      const res = await fetch(
        `/api/exam/sessions/${encodeURIComponent(completedServerSessionId)}/answer-pdf`,
        {
          headers: { ...getClientAuthHeaders() },
        }
      );
      if (!res.ok) {
        let msg = 'Không thể mở khóa PDF đáp án lúc này.';
        try {
          const data = (await res.json()) as { error?: string };
          if (data?.error) msg = data.error;
        } catch {}
        setAnswerPdfError(msg);
        addToast('warning', 'Chưa mở khóa được PDF đáp án', msg);
        return;
      }
      const blob = await res.blob();
      const nextUrl = URL.createObjectURL(blob);
      setAnswerPdfBlobUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return nextUrl;
      });
    } catch {
      const msg = 'Lỗi kết nối máy chủ khi tải PDF đáp án chi tiết.';
      setAnswerPdfError(msg);
      addToast('warning', 'Lỗi tải PDF đáp án', msg);
    } finally {
      setIsLoadingAnswerPdf(false);
    }
  };

  const actor = currentUser || {
    id: 'usr_guest_session',
    fullName: 'Thí Sinh Khách',
    username: 'guest_thpt',
    email: 'guest@deeplearning.edu.vn',
    className: 'Cấp THPT',
    role: 'STUDENT' as const,
    eloRating: 1200,
    trustScore: 100,
    calibrationMatchesPlayed: 0,
  };

  const startNoctoriumRequest = async (req: NoctoriumExamSessionRequest) => {
    resetAnswerPdfViewer();
    let resolvedSeed = '';
    let resolvedQuestions: GeneratedQuestionInstance[] = [];
    let serverSessionId: string | null = null;

    try {
      const res = await fetch('/api/exam/start-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getClientAuthHeaders() },
        body: JSON.stringify({
          userId: actor.id,
          userFullName: actor.fullName,
          userEmail: actor.email,
          userClass: actor.className,
          userRole: actor.role,
          userElo: actor.eloRating,
          userTrustScore: actor.trustScore,
          userCalibrationMatches: actor.calibrationMatchesPlayed,
          subjectId: selectedSubject || 'math12',
          durationMinutes: req.durationMinutes,
          tournamentTitle: req.title,
          noctoriumRequest: req,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          sessionId: string;
          seedSignature: string;
          questions: GeneratedQuestionInstance[];
        };
        serverSessionId = data.sessionId;
        resolvedSeed = data.seedSignature;
        resolvedQuestions = data.questions;
      }
    } catch {
      // Offline fallback below
    }

    if (!serverSessionId) {
      try {
        const packet = generateNoctoriumIsomorphicPacket(
          req,
          questions,
          `${actor.id}_${Date.now()}`
        );
        resolvedSeed = packet.seedSignature;
        resolvedQuestions = sealExamPacketAnswers(packet.questions);
      } catch {
        addToast(
          'warning',
          'Chưa thể tạo đề thi',
          'Dữ liệu hiện tại chưa đủ để tạo đề đúng cấu trúc và khối lớp đã chọn. Hãy chọn bộ đề khác hoặc thử lại khi học liệu được bổ sung.'
        );
        return;
      }
    }

    serverSessionIdRef.current = serverSessionId;
    isTeacherCodeSessionRef.current = false;
    setIsTeacherCodeSession(false);
    teacherExamPolicyRef.current = null;
    setTeacherExamPolicy(null);
    setServerAuthoritativeMode(Boolean(serverSessionId));
    setActiveNoctoriumReq(req);
    setActiveTournamentTitle(req.title);
    setGdptReport(null);
    setDurationMinutes(req.durationMinutes);
    setSeedSignature(resolvedSeed);
    setExamQuestions(resolvedQuestions);
    setCurrentIndex(0);
    setAnswers({});
    setMistakeExplanations({});
    setFlaggedIds([]);
    const secs = req.durationMinutes * 60;
    examDeadlineAtMsRef.current = Date.now() + secs * 1000;
    setRemainingSeconds(secs);
    setTotalSeconds(secs);
    setTabSwitchCount(0);
    setBlurPenaltySeconds(0);
    setTimeSpentMsByQuestion({});
    autoSubmittedRef.current = false;
    setIsSubmittingExam(false);
    examStartRef.current = Date.now();
    questionStartRef.current = Date.now();
    setTimelineEvents([
      {
        timestamp: new Date().toLocaleTimeString('vi-VN'),
        secondOffset: 0,
        eventType: 'EXAM_STARTED',
        questionIndex: 1,
        detail: serverSessionId
          ? `Khởi tạo phiên thi Server-Authoritative ${resolvedSeed} (${resolvedQuestions.length} câu · Zero Answer Leakage)`
          : `Khởi tạo đề đẳng cấu GDPT 2018 ${resolvedSeed} (${resolvedQuestions.length} câu)`,
        trustPenalty: 0,
      },
    ]);
    setExamPhase('active');
  };

  useEffect(() => {
    if (!noctoriumExamRequest) return;
    const reqWithCode = noctoriumExamRequest as NoctoriumExamSessionRequest & {
      examCode?: string;
    };
    const pendingReqCode = String(reqWithCode.examCode || '').trim().toUpperCase();
    if (pendingReqCode) {
      setTeacherCodeInput(pendingReqCode);
      void lookupTeacherCodeValue(pendingReqCode);
      clearNoctoriumExam();
      return;
    }
    void startNoctoriumRequest(noctoriumExamRequest);
    clearNoctoriumExam();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [noctoriumExamRequest?.requestId]);

  const handleStartExam = async (customTournamentTitle?: string) => {
    if (systemSettings.maintenanceMode && actor.role !== 'SUPER_ADMIN') {
      addToast(
        'warning',
        'Hệ thống đang bảo trì kỳ thi',
        systemSettings.maintenanceMessage || 'Quản trị viên đang tạm khóa phòng thi để nâng cấp dữ liệu.'
      );
      return;
    }
    resetAnswerPdfViewer();
    const targetQuestionCount = Math.max(1, Number(systemSettings.defaultExamQuestionCount || 5));
    let resolvedSeed = '';
    let resolvedQuestions: GeneratedQuestionInstance[] = [];
    let serverSessionId: string | null = null;

    try {
      const res = await fetch('/api/exam/start-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getClientAuthHeaders() },
        body: JSON.stringify({
          userId: actor.id,
          userFullName: actor.fullName,
          userEmail: actor.email,
          userClass: actor.className,
          userRole: actor.role,
          userElo: actor.eloRating,
          userTrustScore: actor.trustScore,
          userCalibrationMatches: actor.calibrationMatchesPlayed,
          subjectId: selectedSubject,
          durationMinutes,
          questionCount: targetQuestionCount,
          tournamentTitle: customTournamentTitle || null,
          matrixConfig: systemSettings.matrixConfig,
          tabSwitchConfig: systemSettings.tabSwitchConfig,
        }),
      });
      if (res.status === 503) {
        const errPayload = (await res.json().catch(() => ({}))) as { error?: string };
        addToast(
          'warning',
          'Hệ thống đang bảo trì',
          errPayload.error || systemSettings.maintenanceMessage
        );
        return;
      }
      if (res.ok) {
        const data = (await res.json()) as {
          sessionId: string;
          seedSignature: string;
          questions: GeneratedQuestionInstance[];
        };
        serverSessionId = data.sessionId;
        resolvedSeed = data.seedSignature;
        resolvedQuestions = data.questions;
      }
    } catch {
      // Offline fallback below
    }

    if (!serverSessionId) {
      const packet = buildIsomorphicExamPacket(
        questions,
        selectedSubject,
        `${actor.id}_${Date.now()}`,
        targetQuestionCount,
        systemSettings.matrixConfig
      );
      resolvedSeed = packet.seedSignature;
      resolvedQuestions = sealExamPacketAnswers(packet.questions);
    }

    if (resolvedQuestions.length === 0) {
      addToast(
        'warning',
        'Môn học chưa có đủ câu hỏi',
        'Ngân hàng câu hỏi cho môn này đang được cập nhật. Hãy chọn môn khác (như Toán 10–12) hoặc nhập mã đề từ giáo viên.'
      );
      return;
    }

    serverSessionIdRef.current = serverSessionId;
    isTeacherCodeSessionRef.current = false;
    setIsTeacherCodeSession(false);
    teacherExamPolicyRef.current = null;
    setTeacherExamPolicy(null);
    setServerAuthoritativeMode(Boolean(serverSessionId));
    setActiveNoctoriumReq(null);
    setGdptReport(null);
    setActiveTournamentTitle(customTournamentTitle || null);
    setSeedSignature(resolvedSeed);
    setExamQuestions(resolvedQuestions);
    setCurrentIndex(0);
    setAnswers({});
    setMistakeExplanations({});
    setFlaggedIds([]);
    const secs = durationMinutes * 60;
    examDeadlineAtMsRef.current = Date.now() + secs * 1000;
    setRemainingSeconds(secs);
    setTotalSeconds(secs);
    setTabSwitchCount(0);
    setBlurPenaltySeconds(0);
    setTimeSpentMsByQuestion({});
    autoSubmittedRef.current = false;
    setIsSubmittingExam(false);
    examStartRef.current = Date.now();
    questionStartRef.current = Date.now();
    setTimelineEvents([
      {
        timestamp: new Date().toLocaleTimeString('vi-VN'),
        secondOffset: 0,
        eventType: 'EXAM_STARTED',
        questionIndex: 1,
        detail: serverSessionId
          ? `Khởi tạo phiên thi Server-Authoritative ${resolvedSeed} — Đáp án khóa tuyệt đối phía máy chủ`
          : `Khởi tạo đề đẳng cấu ${resolvedSeed} — Kích hoạt Hệ thống Giám sát Liêm chính Học thuật`,
        trustPenalty: 0,
      },
    ]);

    try {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } catch {}

    setExamPhase('active');
  };

  const questionCountBySubject = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const q of questions) {
      counts[q.subjectId] = (counts[q.subjectId] || 0) + 1;
    }
    return counts;
  }, [questions]);

  const getSubjectGrade = (subjectId: string, explicitGrade?: number): 10 | 11 | 12 => {
    if (explicitGrade === 11 || explicitGrade === 12 || explicitGrade === 10) return explicitGrade;
    if (subjectId.endsWith('12')) return 12;
    if (subjectId.endsWith('11')) return 11;
    return 10;
  };

  const subjectsInActiveGrade = useMemo(
    () => subjects.filter((s) => getSubjectGrade(s.id, s.grade) === setupGradeTab),
    [subjects, setupGradeTab]
  );

  const selectedSubjectCount = questionCountBySubject[selectedSubject] || 0;

  const handleSelectGradeTab = (grade: 10 | 11 | 12) => {
    setSetupGradeTab(grade);
    const group = subjects.filter((s) => getSubjectGrade(s.id, s.grade) === grade);
    const alreadyInGrade = group.some((s) => s.id === selectedSubject);
    if (!alreadyInGrade && group.length > 0) {
      const preferred =
        group.find((s) => (questionCountBySubject[s.id] || 0) > 0) || group[0];
      setSelectedSubject(preferred.id);
      setActiveSubjectId(preferred.id);
    }
  };

  const lookupTeacherCodeValue = async (rawCode: string) => {
    const trimmed = rawCode.trim().toUpperCase();
    if (!trimmed) {
      setTeacherCodeError('Vui lòng nhập mã đề kiểm tra hoặc mã lớp do giáo viên cung cấp.');
      setResolvedTeacherCode(null);
      return;
    }
    setTeacherCodeInput(trimmed);
    setIsResolvingTeacherCode(true);
    setTeacherCodeError(null);

    try {
      const res = await fetch('/api/exam/resolve-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getClientAuthHeaders() },
        body: JSON.stringify({ code: trimmed }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setResolvedTeacherCode(null);
        setTeacherCodeError(
          typeof data?.error === 'string'
            ? data.error
            : 'Không tìm thấy mã hợp lệ. Hãy kiểm tra lại với giáo viên.'
        );
        return;
      }
      setResolvedTeacherCode(data);
    } catch {
      setResolvedTeacherCode(null);
      setTeacherCodeError('Không thể kết nối máy chủ để xác thực mã phòng thi.');
    } finally {
      setIsResolvingTeacherCode(false);
    }
  };

  const handleLookupTeacherCode = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    await lookupTeacherCodeValue(teacherCodeInput);
  };

  useEffect(() => {
    if (examPhase !== 'setup') return;
    let pendingCode = '';
    try {
      pendingCode = (sessionStorage.getItem('uniknow_pending_exam_code') || '').trim().toUpperCase();
      if (pendingCode) {
        sessionStorage.removeItem('uniknow_pending_exam_code');
      }
    } catch {
      pendingCode = '';
    }
    if (!pendingCode) return;
    setTeacherCodeInput(pendingCode);
    void lookupTeacherCodeValue(pendingCode);
  }, [examPhase]);

  const handleStartExamByCode = async (assignmentId?: string) => {
    const trimmed = (resolvedTeacherCode?.code || teacherCodeInput).trim().toUpperCase();
    if (!trimmed) {
      setTeacherCodeError('Vui lòng nhập mã đề kiểm tra hoặc mã lớp trước khi vào thi.');
      return;
    }
    if (systemSettings.maintenanceMode && actor.role !== 'SUPER_ADMIN') {
      addToast(
        'warning',
        'Hệ thống đang bảo trì kỳ thi',
        systemSettings.maintenanceMessage || 'Quản trị viên đang tạm khóa phòng thi để nâng cấp dữ liệu.'
      );
      return;
    }

    setIsEnteringTeacherExam(true);
    setTeacherCodeError(null);
    resetAnswerPdfViewer();

    try {
      const res = await fetch('/api/exam/enter-by-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getClientAuthHeaders() },
        body: JSON.stringify({ code: trimmed, assignmentId }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setTeacherCodeError(
          typeof data?.error === 'string'
            ? data.error
            : 'Không thể khởi tạo phòng thi từ mã đã nhập.'
        );
        return;
      }

      const meta = data.examMeta as TeacherCodeAssignmentPreview | undefined;
      const mins = Math.max(1, Number(data.durationMinutes || meta?.durationMinutes || 45));
      const secs = mins * 60;
      const policy = {
        allowFormulaSheet: meta ? Boolean(meta.allowFormulaSheet) : true,
        strictAntiCheat: meta ? Boolean(meta.strictAntiCheat) : false,
      };

      serverSessionIdRef.current = data.sessionId;
      isTeacherCodeSessionRef.current = true;
      setIsTeacherCodeSession(true);
      teacherExamPolicyRef.current = policy;
      setTeacherExamPolicy(policy);
      if (!policy.allowFormulaSheet) {
        setFormulaDrawerOpen(false);
      }
      setServerAuthoritativeMode(true);
      if (meta?.subjectId) {
        setSelectedSubject(meta.subjectId);
        setActiveSubjectId(meta.subjectId);
      }
      setDurationMinutes(
        ([15, 45, 50, 90].includes(mins) ? mins : 45) as 15 | 45 | 50 | 90
      );
      setActiveNoctoriumReq(null);
      setGdptReport(null);
      setActiveTournamentTitle(data.examTitle || meta?.title || `Đề Giáo Viên (${trimmed})`);
      setSeedSignature(data.seedSignature);
      setExamQuestions(data.questions || []);
      setCurrentIndex(0);
      let restoredAnswers: Record<string, any> = {};
      let restoredFlaggedIds: string[] = [];
      if (data.sessionId) {
        try {
          const rawDraft = localStorage.getItem(`uniknow_exam_draft_${data.sessionId}`);
          if (rawDraft) {
            const parsed = JSON.parse(rawDraft) as {
              answers?: Record<string, any>;
              flaggedIds?: string[];
            };
            if (parsed?.answers && typeof parsed.answers === 'object') {
              restoredAnswers = parsed.answers;
            }
            if (Array.isArray(parsed?.flaggedIds)) {
              restoredFlaggedIds = parsed.flaggedIds;
            }
          }
        } catch {
          // Ignore malformed local draft
        }
      }
      setAnswers(restoredAnswers);
      setMistakeExplanations({});
      setFlaggedIds(restoredFlaggedIds);
      examDeadlineAtMsRef.current = Date.now() + secs * 1000;
      setRemainingSeconds(secs);
      setTotalSeconds(secs);
      setTabSwitchCount(0);
      setBlurPenaltySeconds(0);
      setTimeSpentMsByQuestion({});
      setMobilePaletteOpen(false);
      autoSubmittedRef.current = false;
      setIsSubmittingExam(false);
      examStartRef.current = Date.now();
      questionStartRef.current = Date.now();
      setTimelineEvents([
        {
          timestamp: new Date().toLocaleTimeString('vi-VN'),
          secondOffset: 0,
          eventType: 'EXAM_STARTED',
          questionIndex: 1,
          detail: `Vào phòng thi bằng mã giáo viên ${trimmed} · Server-Authoritative ${data.seedSignature}`,
          trustPenalty: 0,
        },
      ]);
      try {
        document.documentElement.requestFullscreen?.().catch(() => {});
      } catch {}
      setExamPhase('active');
    } catch {
      setTeacherCodeError('Mất kết nối máy chủ khi vào phòng thi. Vui lòng thử lại.');
    } finally {
      setIsEnteringTeacherExam(false);
    }
  };

  const handleLaunchSetupExam = () => {
    if (selectedSubjectCount === 0) {
      addToast(
        'warning',
        'Môn học chưa có ngân hàng câu hỏi',
        'Ngân hàng câu hỏi của môn này đang được cập nhật. Hãy chọn môn có sẵn câu hỏi (ví dụ Toán 10–12) hoặc nhập mã giáo viên ở trên.'
      );
      return;
    }
    if (setupExamPreset === 'GDPT_22') {
      const targetSubject = subjects.find((s) => s.id === selectedSubject);
      const gradeLevel = getSubjectGrade(selectedSubject, targetSubject?.grade);
      void startNoctoriumRequest({
        requestId: `gdpt22_${Date.now()}`,
        title: `Đề Chuẩn Hóa 22 Câu GDPT 2018 · ${targetSubject?.name || `Toán ${gradeLevel}`}`,
        gradeCode: gradeLevel === 12 ? 'XFM' : gradeLevel === 11 ? '81V' : 'K68',
        mode: 'FULL_GDPT2018',
        durationMinutes: 90,
        part1Count: 12,
        part2Count: 4,
        part3Count: 6,
      });
      return;
    }
    void handleStartExam();
  };

  const recordCurrentQuestionTime = () => {
    const activeInstance = examQuestionsRef.current[currentIndexRef.current];
    if (examPhase !== 'active' || !activeInstance) return;
    const elapsed = Date.now() - questionStartRef.current;
    const qId = activeInstance.instanceId;
    setTimeSpentMsByQuestion((prev) => accumulateQuestionElapsedMs(prev, qId, elapsed));
    questionStartRef.current = Date.now();
  };

  const triggerTabViolation = (reasonLabel: string = 'Phát hiện rời khỏi màn hình bài thi') => {
    if (examPhase !== 'active') return;
    playWarningBuzzer();

    const cfg = systemSettings.tabSwitchConfig;
    const threshold = Math.max(2, cfg.autoSubmitThreshold || 3);

    setTabSwitchCount((prev) => {
      const nextCount = prev + 1;
      const offsetSec = Math.round((Date.now() - examStartRef.current) / 1000);

      const strictTeacherGuard =
        isTeacherCodeSessionRef.current && Boolean(teacherExamPolicyRef.current?.strictAntiCheat);

      if (isTeacherCodeSessionRef.current && !strictTeacherGuard) {
        const penalty =
          nextCount === 1
            ? cfg.firstPenalty
            : nextCount === 2
              ? cfg.secondPenalty
              : cfg.thirdPenalty;
        setTimelineEvents((ev) => [
          ...ev,
          {
            timestamp: new Date().toLocaleTimeString('vi-VN'),
            secondOffset: offsetSec,
            eventType: 'TAB_SWITCH',
            questionIndex: currentIndex + 1,
            detail: `Ghi nhận rời màn hình lần ${nextCount} tại câu số ${currentIndex + 1} (${reasonLabel}) -> Đã gửi về Sổ điểm Giáo viên`,
            trustPenalty: penalty,
          },
        ]);
        setViolationModal({
          open: true,
          count: nextCount,
          message: `Cảnh báo (lần ${nextCount}): Hành vi rời màn hình bài thi đã được ghi nhận và gửi về Sổ điểm Giáo viên. Em tiếp tục làm bài nghiêm túc nhé!`,
        });
        return nextCount;
      }

      if (nextCount === 1) {
        setTimelineEvents((ev) => [
          ...ev,
          {
            timestamp: new Date().toLocaleTimeString('vi-VN'),
            secondOffset: offsetSec,
            eventType: 'TAB_SWITCH',
            questionIndex: currentIndex + 1,
            detail: `Cảnh báo (1/${threshold}): ${reasonLabel} tại câu số ${currentIndex + 1}`,
            trustPenalty: cfg.firstPenalty,
          },
        ]);
        setViolationModal({
          open: true,
          count: 1,
          message:
            `Cảnh báo (1/${threshold}): Hệ thống phát hiện bạn vừa rời khỏi màn hình bài thi. Vui lòng giữ tập trung để đảm bảo công bằng! (-${cfg.firstPenalty}% Trust Score)`,
        });
      } else if (nextCount < threshold) {
        setBlurPenaltySeconds(5);
        const penalty = nextCount === 2 ? cfg.secondPenalty : cfg.thirdPenalty;
        setTimelineEvents((ev) => [
          ...ev,
          {
            timestamp: new Date().toLocaleTimeString('vi-VN'),
            secondOffset: offsetSec,
            eventType: 'TAB_SWITCH',
            questionIndex: currentIndex + 1,
            detail: `Cảnh báo đỏ (${nextCount}/${threshold}): Rời màn hình lần ${nextCount} tại câu ${currentIndex + 1} -> Làm mờ đề 5s & gửi log về Trung tâm Kiểm duyệt`,
            trustPenalty: penalty,
          },
        ]);
        setViolationModal({
          open: true,
          count: nextCount,
          message:
            `Cảnh báo đỏ (${nextCount}/${threshold}): Đề thi bị làm mờ 5 giây và nhật ký đã được gửi về Trung tâm Kiểm duyệt của Ban Quản trị! (-${penalty}% Trust Score)`,
        });
      } else if (nextCount >= threshold) {
        setTimelineEvents((ev) => [
          ...ev,
          {
            timestamp: new Date().toLocaleTimeString('vi-VN'),
            secondOffset: offsetSec,
            eventType: 'TAB_SWITCH',
            questionIndex: currentIndex + 1,
            detail: `Vi phạm (${threshold}/${threshold}): Chuyển tab lần ${threshold} -> Tự động thu bài ngay lập tức (Auto-Submit with Violation Flag)`,
            trustPenalty: cfg.thirdPenalty,
          },
        ]);
      }

      return nextCount;
    });
  };

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [examPhase]);

  useEffect(() => {
    const threshold = Math.max(2, systemSettings.tabSwitchConfig.autoSubmitThreshold || 3);
    const enforceAutoSubmit =
      !isTeacherCodeSession || Boolean(teacherExamPolicy?.strictAntiCheat);
    if (
      enforceAutoSubmit &&
      examPhase === 'active' &&
      tabSwitchCount >= threshold &&
      !autoSubmittedRef.current
    ) {
      addToast(
        'anti-cheat-alert',
        `Tự động thu bài do vi phạm (${threshold}/${threshold})!`,
        `Bạn đã chuyển tab ${threshold} lần. Hệ thống tự động thu bài để bảo đảm công bằng.`
      );
      handleSubmitRef.current(tabSwitchCount);
    }
  }, [
    tabSwitchCount,
    examPhase,
    isTeacherCodeSession,
    teacherExamPolicy,
    addToast,
    systemSettings.tabSwitchConfig.autoSubmitThreshold,
  ]);

  useEffect(() => {
    if (examPhase !== 'active') return;
    const sid = serverSessionIdRef.current;
    if (!sid) return;

    try {
      localStorage.setItem(
        `uniknow_exam_draft_${sid}`,
        JSON.stringify({ answers, flaggedIds, updatedAt: Date.now() })
      );
    } catch {
      // Ignore storage quota/access errors
    }

    const timer = window.setTimeout(() => {
      fetch(`/api/exam/sessions/${sid}/draft`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...getClientAuthHeaders() },
        body: JSON.stringify({ answers }),
      }).catch(() => {});
    }, 12000);

    return () => {
      window.clearTimeout(timer);
    };
  }, [examPhase, answers, flaggedIds]);

  useEffect(() => {
    if (examPhase !== 'active') return;

    const handleVisibility = () => {
      if (document.hidden) {
        triggerTabViolation('Chuyển sang Tab trình duyệt khác');
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [examPhase, currentIndex]);

  useEffect(() => {
    if (examPhase !== 'active') return;
    const cleanup = installSourceGuard({
      strictGlobal: false,
      onBlockedEvent: (action) => {
        addToast('warning', 'Khiên Bảo Vệ Đề Thi', `Hành vi ${action} bị chặn trong giờ thi.`);
      },
    });
    return () => cleanup();
  }, [examPhase, addToast]);

  useEffect(() => {
    if (examPhase !== 'setup') return;
    if (restoredExamUserRef.current === actor.id) return;
    if (noctoriumExamRequest) return;
    let hasPendingCode = false;
    try {
      hasPendingCode = Boolean((sessionStorage.getItem('uniknow_pending_exam_code') || '').trim());
    } catch {
      hasPendingCode = false;
    }
    if (hasPendingCode) return;

    restoredExamUserRef.current = actor.id;
    const snap = loadActiveExamSnapshot(actor.id);
    if (!snap) return;

    serverSessionIdRef.current = snap.serverSessionId;
    isTeacherCodeSessionRef.current = snap.isTeacherCodeSession;
    setIsTeacherCodeSession(snap.isTeacherCodeSession);
    teacherExamPolicyRef.current = snap.teacherExamPolicy;
    setTeacherExamPolicy(snap.teacherExamPolicy);
    setServerAuthoritativeMode(snap.serverAuthoritativeMode);
    setSelectedSubject(snap.selectedSubject);
    setDurationMinutes(snap.durationMinutes);
    setSeedSignature(snap.seedSignature);
    setActiveTournamentTitle(snap.activeTournamentTitle);
    setActiveNoctoriumReq(snap.activeNoctoriumReq);
    setExamQuestions(snap.examQuestions);
    setCurrentIndex(
      Math.max(0, Math.min(snap.examQuestions.length - 1, Number(snap.currentIndex || 0)))
    );
    setAnswers(snap.answers || {});
    setFlaggedIds(Array.isArray(snap.flaggedIds) ? snap.flaggedIds : []);
    setTabSwitchCount(Number(snap.tabSwitchCount || 0));
    setTimeSpentMsByQuestion(snap.timeSpentMsByQuestion || {});
    setTimelineEvents(Array.isArray(snap.timelineEvents) ? snap.timelineEvents : []);
    setTotalSeconds(snap.totalSeconds);
    examDeadlineAtMsRef.current = snap.deadlineAtMs;
    setRemainingSeconds(computeRemainingSeconds(snap.deadlineAtMs));
    examStartRef.current = snap.startedAtMs || Date.now();
    questionStartRef.current = Date.now();
    autoSubmittedRef.current = false;
    setIsSubmittingExam(false);
    setExamPhase('active');
    addToast(
      'success',
      'Đã khôi phục phiên thi đang làm dở',
      'Tiến độ làm bài và đồng hồ đã được khôi phục sau khi tải lại trang.'
    );
  }, [examPhase, actor.id, noctoriumExamRequest, addToast]);

  useEffect(() => {
    if (examPhase !== 'active' || examQuestions.length === 0) return;
    const deadlineAtMs =
      examDeadlineAtMsRef.current ?? Date.now() + Math.max(0, remainingSeconds) * 1000;
    examDeadlineAtMsRef.current = deadlineAtMs;
    saveActiveExamSnapshot(actor.id, {
      userId: actor.id,
      savedAtMs: Date.now(),
      startedAtMs: examStartRef.current,
      deadlineAtMs,
      totalSeconds,
      durationMinutes,
      selectedSubject,
      seedSignature,
      serverSessionId: serverSessionIdRef.current,
      serverAuthoritativeMode,
      isTeacherCodeSession,
      teacherExamPolicy,
      activeTournamentTitle,
      activeNoctoriumReq,
      examQuestions,
      currentIndex,
      answers,
      flaggedIds,
      tabSwitchCount,
      timeSpentMsByQuestion,
      timelineEvents,
    });
  }, [
    examPhase,
    actor.id,
    totalSeconds,
    durationMinutes,
    selectedSubject,
    seedSignature,
    serverAuthoritativeMode,
    isTeacherCodeSession,
    teacherExamPolicy,
    activeTournamentTitle,
    activeNoctoriumReq,
    examQuestions,
    currentIndex,
    answers,
    flaggedIds,
    tabSwitchCount,
    timeSpentMsByQuestion,
    timelineEvents,
  ]);

  useEffect(() => {
    if (examPhase !== 'active') return;
    if (examDeadlineAtMsRef.current === null) {
      examDeadlineAtMsRef.current = Date.now() + Math.max(0, remainingSeconds) * 1000;
    }
    const tick = () => {
      const deadlineAtMs = examDeadlineAtMsRef.current ?? Date.now();
      const next = computeRemainingSeconds(deadlineAtMs, Date.now());
      setRemainingSeconds(next);
      if (next <= 0 && !autoSubmittedRef.current) {
        clearInterval(timer);
        setTimeout(() => handleSubmitRef.current(), 0);
      }
      setBlurPenaltySeconds((b) => (b > 0 ? b - 1 : 0));
    };
    const timer = setInterval(tick, 1000);

    return () => clearInterval(timer);
  }, [examPhase]);

  useEffect(() => {
    if (examPhase !== 'active') return;
    let cancelled = false;
    const measureHealthRtt = async () => {
      const startedAt = typeof performance !== 'undefined' ? performance.now() : Date.now();
      try {
        const res = await fetch('/api/system/health', { cache: 'no-store' });
        const elapsed = Math.max(
          1,
          Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - startedAt)
        );
        if (!cancelled) {
          setConnectionStatus(res.ok ? 'connected' : 'offline');
          setPingMs(res.ok ? elapsed : null);
        }
      } catch {
        if (!cancelled) {
          setConnectionStatus('offline');
          setPingMs(null);
        }
      }
    };
    void measureHealthRtt();
    const healthTimer = window.setInterval(() => {
      void measureHealthRtt();
    }, 15000);
    return () => {
      cancelled = true;
      window.clearInterval(healthTimer);
    };
  }, [examPhase]);

  // Keyboard Hotkeys for Active Exam Room (A/B/C/D, J/ArrowRight, K/ArrowLeft, F)
  useEffect(() => {
    if (examPhase !== 'active') return;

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

      const activeQ = examQuestions[currentIndex];
      if (!activeQ) return;

      const upper = e.key.toUpperCase();
      if (
        (upper === 'A' || upper === 'B' || upper === 'C' || upper === 'D') &&
        activeQ.questionType === 'MULTIPLE_CHOICE'
      ) {
        e.preventDefault();
        setAnswers((prev) => ({
          ...prev,
          [activeQ.instanceId]: upper,
        }));
      } else if (e.key === 'j' || e.key === 'J' || e.key === 'ArrowRight') {
        e.preventDefault();
        recordCurrentQuestionTime();
        setCurrentIndex((i) => Math.min(examQuestions.length - 1, i + 1));
      } else if (e.key === 'k' || e.key === 'K' || e.key === 'ArrowLeft') {
        e.preventDefault();
        recordCurrentQuestionTime();
        setCurrentIndex((i) => Math.max(0, i - 1));
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        setFlaggedIds((prev) =>
          prev.includes(activeQ.instanceId)
            ? prev.filter((id) => id !== activeQ.instanceId)
            : [...prev, activeQ.instanceId]
        );
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [examPhase, examQuestions, currentIndex]);

  const handleSubmitExam = async (overrideTabCount?: number) => {
    if (autoSubmittedRef.current) return;
    autoSubmittedRef.current = true;
    setIsSubmittingExam(true);

    const latestQuestions = examQuestionsRef.current;
    const latestIndex = currentIndexRef.current;
    const latestAnswers = answersRef.current;
    const latestFlagged = flaggedIdsRef.current;
    const latestTimeline = timelineEventsRef.current;
    const finalTimeSpent = accumulateQuestionElapsedMs(
      timeSpentRef.current,
      latestQuestions[latestIndex]?.instanceId,
      Date.now() - questionStartRef.current
    );
    setTimeSpentMsByQuestion(finalTimeSpent);
    questionStartRef.current = Date.now();

    const finalTabSwitches = overrideTabCount ?? tabSwitchCountRef.current;

    // 1. Primary path: Server-Authoritative Grading (/api/exam/grade-authoritative)
    const activeSessionId = serverSessionIdRef.current;
    let lastServerStatus: number | null = null;
    if (activeSessionId) {
      const retryDelays = [
        600 + Math.random() * 400,
        1500 + Math.random() * 600,
        3000 + Math.random() * 900,
      ];
      let res: Response | null = null;
      for (let attempt = 0; attempt < 4; attempt++) {
        try {
          const attemptRes = await fetch('/api/exam/grade-authoritative', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', ...getClientAuthHeaders() },
            body: JSON.stringify({
              sessionId: activeSessionId,
              answers: latestAnswers,
              timeSpentMsByQuestion: finalTimeSpent,
              flaggedQuestions: latestFlagged,
              tabSwitchCount: finalTabSwitches,
              timelineEvents: latestTimeline,
            }),
          });
          res = attemptRes;
          lastServerStatus = attemptRes.status;
          if (attemptRes.ok || attemptRes.status < 500) {
            break;
          }
        } catch {
          res = null;
          lastServerStatus = null;
        }
        if (attempt < retryDelays.length) {
          await new Promise((resolve) => setTimeout(resolve, retryDelays[attempt]));
        }
      }

      if (res && res.ok) {
        const data = (await res.json()) as {
          attempt: ExamAttempt;
          gdptReport: NoctoriumGdptGradingReport;
          gradedQuestions: GeneratedQuestionInstance[];
          perQuestionResults: {
            instanceId: string;
            questionId: string;
            isFullyCorrect: boolean;
            correctAnswerDisplay: string;
          }[];
        };

        const resultByInst = new Map(
          data.perQuestionResults.map((r) => [r.instanceId, r])
        );
        for (const q of data.gradedQuestions) {
          const r = resultByInst.get(q.instanceId);
          if (r && !r.isFullyCorrect) {
            const userAns = latestAnswers[q.instanceId];
            recordMistakeEntry({
              questionId: q.questionId,
              subjectId: q.subjectId,
              topicName: q.topicName,
              studentWrongAnswer:
                userAns !== undefined && userAns !== '' ? String(userAns) : 'Bỏ trống',
              correctAnswer: r.correctAnswerDisplay,
            });
          }
        }

        setExamQuestions(data.gradedQuestions);
        setGdptReport(data.gdptReport);
        recordExamAttempt(data.attempt);
        setCompletedAttempt(data.attempt);
        setCompletedServerSessionId(activeSessionId);
        setViolationModal({ open: false, count: 0, message: '' });
        setIsSubmittingExam(false);
        serverSessionIdRef.current = null;
        examDeadlineAtMsRef.current = null;
        clearActiveExamSnapshot(actor.id);
        try {
          localStorage.removeItem(`uniknow_exam_draft_${activeSessionId}`);
        } catch {}
        try {
          if (document.fullscreenElement) {
            document.exitFullscreen?.().catch(() => {});
          }
        } catch {}
        setExamPhase('result');
        return;
      }
    }

    if (activeSessionId) {
      try {
        localStorage.setItem(
          `uniknow_exam_draft_${activeSessionId}`,
          JSON.stringify({
            answers: latestAnswers,
            flaggedIds: latestFlagged,
            updatedAt: Date.now(),
          })
        );
      } catch {}
      autoSubmittedRef.current = false;
      setIsSubmittingExam(false);
      if (lastServerStatus === 401) {
        addToast(
          'warning',
          'Phiên đăng nhập đã hết hạn — Đã lưu nháp bài thi',
          'Đáp án của em đã được lưu nháp trên thiết bị. Hãy đăng nhập lại rồi nộp bài!'
        );
      } else {
        addToast(
          'warning',
          'Mạng trường đang chập chờn — Đã lưu bài an toàn',
          'Đáp án của em đã được lưu nháp trên thiết bị. Hãy kiểm tra Wi-Fi và bấm Nộp Bài lại trong thời gian ân hạn!'
        );
      }
      return;
    }

    // 2. Offline fallback path (only when server session was not active)
    let totalPoints = 0;
    const correctMap: Record<string, boolean> = {};
    const unsealedQuestions = latestQuestions.map(unsealQuestionInstanceAnswers);

    for (const q of unsealedQuestions) {
      const userAns = latestAnswers[q.instanceId];
      const res = gradeQuestionInstance(q, userAns);
      totalPoints += res.earnedPoints;
      correctMap[q.instanceId] = res.isFullyCorrect;

      if (!res.isFullyCorrect) {
        recordMistakeEntry({
          questionId: q.questionId,
          subjectId: q.subjectId,
          topicName: q.topicName,
          studentWrongAnswer:
            userAns !== undefined && userAns !== '' ? String(userAns) : 'Bỏ trống',
          correctAnswer:
            q.expectedNumericAnswer !== undefined
              ? String(q.expectedNumericAnswer)
              : q.correctOptionLabel || q.explanationText,
        });
      }
    }

    const gdptSummary = gradeNoctoriumGdpt2018Exam(unsealedQuestions, latestAnswers);
    setGdptReport(gdptSummary);

    const scoreScale10 = activeNoctoriumReq
      ? gdptSummary.scoreScale10
      : unsealedQuestions.length > 0
      ? Number(((totalPoints / unsealedQuestions.length) * 10).toFixed(2))
      : 0;

    const telemetry = evaluateAntiCheatTelemetry({
      currentTrustScore: actor.trustScore,
      tabSwitchCount: finalTabSwitches,
      questions: unsealedQuestions,
      timeSpentMsByQuestion: finalTimeSpent,
      correctByQuestion: correctMap,
      tabSwitchConfig: systemSettings.tabSwitchConfig,
    });

    const isSandbox = actor.role === 'SUPER_ADMIN';
    const eloOutcome = calculateFairEloDelta({
      playerElo: actor.eloRating,
      opponentElo: 1350,
      actualOutcome: scoreScale10 / 10,
      calibrationMatchesPlayed: actor.calibrationMatchesPlayed,
      integrityStatus: telemetry.integrityStatus,
      isSandbox,
    });

    const subjObj = subjects.find((s) => s.id === selectedSubject);
    const attempt: ExamAttempt = {
      id: `att_${Date.now()}`,
      userId: actor.id,
      userFullName: actor.fullName,
      userEmail: actor.email,
      userClass: actor.className,
      subjectId: selectedSubject,
      examTitle:
        activeTournamentTitle ||
        `Đề Chuẩn Hóa ${durationMinutes} Phút: ${subjObj?.name || 'Tổng hợp Cấp THPT'}`,
      examMode: durationMinutes === 15 ? 'RANKED_15M' : 'RANKED_45M',
      seedSignature,
      questions: unsealedQuestions,
      answers: latestAnswers,
      timeSpentMsByQuestion: finalTimeSpent,
      flaggedQuestions: latestFlagged,
      startedAt: new Date(examStartRef.current).toISOString(),
      expiresAt: new Date(examStartRef.current + totalSeconds * 1000).toISOString(),
      submittedAt: new Date().toISOString(),
      scoreScale10,
      eloDelta: eloOutcome.eloDelta,
      xpEarned: telemetry.integrityStatus === 'INVALIDATED' ? 0 : Math.round(scoreScale10 * 12),
      tabSwitchCount: finalTabSwitches,
      fullscreenExitCount: finalTabSwitches > 0 ? 1 : 0,
      suspiciousSpeedCount: telemetry.suspiciousSpeedCount,
      integrityStatus: telemetry.integrityStatus,
      timelineEvents: [
        ...latestTimeline,
        {
          timestamp: new Date().toLocaleTimeString('vi-VN'),
          secondOffset: Math.round((Date.now() - examStartRef.current) / 1000),
          eventType: 'SUBMITTED',
          questionIndex: latestIndex + 1,
          detail: `Hoàn tất nộp bài — Điểm: ${scoreScale10}/10 · Trạng thái: ${telemetry.integrityStatus}`,
          trustPenalty: 0,
        },
      ],
      isSandbox,
    };

    recordExamAttempt(attempt);
    setCompletedAttempt(attempt);
    setCompletedServerSessionId(null);
    setViolationModal({ open: false, count: 0, message: '' });
    setIsSubmittingExam(false);
    examDeadlineAtMsRef.current = null;
    clearActiveExamSnapshot(actor.id);
    if (activeSessionId) {
      serverSessionIdRef.current = null;
      try {
        localStorage.removeItem(`uniknow_exam_draft_${activeSessionId}`);
      } catch {}
    }
    try {
      if (document.fullscreenElement) {
        document.exitFullscreen?.().catch(() => {});
      }
    } catch {}
    setExamPhase('result');
  };
  handleSubmitRef.current = (overrideTabCount?: number) => {
    void handleSubmitExam(overrideTabCount);
  };

  // ============================================================================
  // PHASE 1: EXAM SETUP LOBBY + TEACHER CODE ENTRY (/ui-ux-pro-max)
  // ============================================================================
  if (examPhase === 'setup') {
    const liveTour = liveTournaments.find((t) => t.status === 'LIVE') || liveTournaments[0];
    const selectedSubjectObj = subjects.find((s) => s.id === selectedSubject);
    const activeTeacherAssignment =
      resolvedTeacherCode?.selectedAssignment ||
      resolvedTeacherCode?.assignments?.[0] ||
      null;

    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {/* Top Utility Navigation (Single clear Back link + Mode indicator) */}
        <header className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setRoute('dashboard')}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#FFFDF9] dark:bg-[#18181B] border border-[#E6E0D4] dark:border-[#27272A] hover:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-[#F97316] text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Quay lại Bàn Học</span>
          </button>

          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFF7ED] dark:bg-orange-950/50 border border-[#FDBA74] dark:border-orange-800/60 font-mono text-[11px] font-bold text-[#C2410C] dark:text-[#FB923C]">
            <ShieldCheck className="w-3.5 h-3.5" />
            PHÒNG THI ĐỘC LẬP · SERVER TIMER
          </span>
        </header>

        {systemSettings.maintenanceMode && (
          <div className="p-3.5 rounded-xl bg-[#FFF1F2] dark:bg-rose-950/50 border border-[#FECDD3] dark:border-rose-800 text-xs text-[#BE123C] dark:text-[#FDA4AF] font-semibold">
            🛠️ Chế độ Bảo trì đang bật: {systemSettings.maintenanceMessage}
          </div>
        )}

        {/* CARD 1: ENTER TEACHER EXAM CODE / CLASSROOM INVITE CODE */}
        <section aria-labelledby="teacher-code-heading">
          <UiverseSpotlightBentoCard spotlightColor="rgba(249, 115, 22, 0.14)">
            <div className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1.5 max-w-2xl">
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#FFF7ED] dark:bg-orange-950/60 border border-[#FDBA74] dark:border-orange-800/60 font-mono text-[11px] font-bold text-[#C2410C] dark:text-[#FDBA74]">
                    <KeyRound className="w-3.5 h-3.5" />
                    NHẬP MÃ TỪ GIÁO VIÊN
                  </div>
                  <h2
                    id="teacher-code-heading"
                    className="font-display text-lg sm:text-xl font-extrabold text-[#1C1917] dark:text-[#F4F4F5]"
                  >
                    Vào Phòng Thi Kiểm Tra Của Giáo Viên
                  </h2>
                  <p className="text-xs sm:text-sm text-[#57534E] dark:text-[#A1A1AA]">
                    Nhập <strong className="text-[#1C1917] dark:text-[#F4F4F5]">Mã đề kiểm tra</strong> (VD:{' '}
                    <code className="font-mono font-bold text-[#C2410C] dark:text-[#FDBA74]">KT-8F2A</code>) hoặc{' '}
                    <strong className="text-[#1C1917] dark:text-[#F4F4F5]">Mã lớp học</strong> (VD:{' '}
                    <code className="font-mono font-bold text-[#C2410C] dark:text-[#FDBA74]">FPT-10A1</code>) để mở đúng đề bài giáo viên đã giao.
                  </p>
                </div>

                <UiverseTrustShield score={actor.trustScore} />
              </div>

              <form
                onSubmit={(e) => void handleLookupTeacherCode(e)}
                className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
              >
                <div className="relative flex-1">
                  <label htmlFor="teacher-exam-code-input" className="sr-only">
                    Mã đề kiểm tra hoặc mã lớp học từ giáo viên
                  </label>
                  <KeyRound className="w-4 h-4 text-[#78716C] dark:text-[#A1A1AA] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="teacher-exam-code-input"
                    type="text"
                    value={teacherCodeInput}
                    onChange={(e) => {
                      setTeacherCodeInput(e.target.value.toUpperCase());
                      if (teacherCodeError) setTeacherCodeError(null);
                    }}
                    placeholder="Nhập mã giáo viên (VD: KT-8F2A hoặc FPT-10A1)..."
                    autoComplete="off"
                    spellCheck={false}
                    className="w-full h-12 pl-10 pr-16 rounded-xl bg-[#FAF7F2] dark:bg-[#121214] border-2 border-[#E6E0D4] dark:border-[#27272A] focus:border-[#F97316] dark:focus:border-[#FB923C] focus:outline-none font-mono text-sm sm:text-base font-bold tracking-wider uppercase text-[#1C1917] dark:text-[#F4F4F5] placeholder:normal-case placeholder:tracking-normal placeholder:font-normal placeholder:text-[#78716C] dark:placeholder:text-[#71717A] transition-colors"
                  />
                  {teacherCodeInput && (
                    <button
                      type="button"
                      onClick={() => {
                        setTeacherCodeInput('');
                        setTeacherCodeError(null);
                        setResolvedTeacherCode(null);
                      }}
                      className="absolute right-3 top-1/2 -translate-y-1/2 px-2 py-1 rounded-md text-[11px] font-bold text-[#78716C] hover:text-[#1C1917] dark:text-[#A1A1AA] dark:hover:text-[#F4F4F5] cursor-pointer"
                    >
                      Xóa
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <button
                    type="submit"
                    disabled={isResolvingTeacherCode}
                    className="h-12 px-5 rounded-xl bg-[#1C1917] dark:bg-[#27272A] hover:bg-[#3F3B36] dark:hover:bg-[#3F3F46] text-white font-bold text-xs sm:text-sm border border-[#1C1917] dark:border-[#3F3F46] transition-colors disabled:opacity-60 cursor-pointer whitespace-nowrap"
                  >
                    {isResolvingTeacherCode ? 'Đang kiểm tra...' : 'Kiểm Tra Mã'}
                  </button>
                  <UiverseMagicButton
                    type="button"
                    size="md"
                    disabled={isEnteringTeacherExam || isResolvingTeacherCode}
                    onClick={() =>
                      void handleStartExamByCode(activeTeacherAssignment?.assignmentId)
                    }
                  >
                    {isEnteringTeacherExam ? 'Đang mở đề...' : 'Vào Thi Ngay →'}
                  </UiverseMagicButton>
                </div>
              </form>

              {teacherCodeError && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 p-3.5 rounded-xl bg-[#FFF1F2] dark:bg-rose-950/50 border border-[#FECDD3] dark:border-rose-800/70 text-xs sm:text-sm text-[#BE123C] dark:text-[#FDA4AF]"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{teacherCodeError}</span>
                </div>
              )}

              {resolvedTeacherCode && (
                <div className="p-4 rounded-xl bg-[#ECFDF5]/70 dark:bg-emerald-950/30 border border-[#A7F3D0] dark:border-emerald-800/60 space-y-3">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#047857] dark:text-[#34D399]">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>
                      Đã xác thực mã <span className="font-mono">{resolvedTeacherCode.code}</span> ·{' '}
                      {resolvedTeacherCode.classroomName} (GV: {resolvedTeacherCode.teacherFullName})
                    </span>
                  </div>

                  {resolvedTeacherCode.assignments.length === 0 ? (
                    <p className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
                      Lớp học này hiện chưa có đề kiểm tra nào đang mở. Hãy liên hệ giáo viên để bật phát hành đề.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 gap-2.5">
                      {resolvedTeacherCode.assignments.map((asg) => (
                        <div
                          key={asg.assignmentId}
                          className="p-3.5 rounded-xl bg-[#FFFDF9] dark:bg-[#18181B] border border-[#E6E0D4] dark:border-[#27272A] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="space-y-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-bold text-sm text-[#1C1917] dark:text-[#F4F4F5] truncate">
                                {asg.title}
                              </span>
                              {asg.examCode && (
                                <span className="px-2 py-0.5 rounded-md bg-[#FFF7ED] dark:bg-orange-950/50 border border-[#FDBA74] dark:border-orange-800/60 font-mono text-[11px] font-bold text-[#C2410C] dark:text-[#FDBA74]">
                                  {asg.examCode}
                                </span>
                              )}
                            </div>
                            <div className="flex flex-wrap items-center gap-3 text-xs text-[#57534E] dark:text-[#A1A1AA]">
                              <span>{asg.subjectName}</span>
                              <span>· {asg.questionCount} câu</span>
                              <span>· {asg.durationMinutes} phút</span>
                              <span>· {asg.strictAntiCheat ? 'Giám sát chống chuyển tab' : 'Luyện tập mở'}</span>
                            </div>
                          </div>

                          <UiverseMagicButton
                            variant="emerald"
                            size="sm"
                            disabled={isEnteringTeacherExam}
                            onClick={() => void handleStartExamByCode(asg.assignmentId)}
                          >
                            {isEnteringTeacherExam ? 'Đang mở...' : 'Bắt Đầu Thi Bài Này →'}
                          </UiverseMagicButton>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </UiverseSpotlightBentoCard>
        </section>

        {/* CARD 2: STANDARDIZED PRACTICE & RANKED EXAM STUDIO */}
        <section aria-labelledby="standard-exam-heading">
          <UiverseSpotlightBentoCard spotlightColor="rgba(249, 115, 22, 0.10)">
            <div className="space-y-6">
              {/* Studio Header */}
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E6E0D4] dark:border-[#27272A] pb-4">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <FptBrandBadge label="KHẢO THÍ FPT SCHOOL · FSCHOOL" compact />
                    <span className="text-[11px] font-mono font-bold text-[#F97316] dark:text-[#FB923C]">
                      ISOMORPHIC EXAM ENGINE
                    </span>
                  </div>
                  <h1
                    id="standard-exam-heading"
                    className="font-display text-2xl sm:text-3xl font-extrabold text-[#1C1917] dark:text-[#F4F4F5]"
                  >
                    Tự Luyện &amp; Thi Xếp Hạng Chuẩn Hóa
                  </h1>
                </div>

                {selectedSubjectObj && (
                  <div className="px-3.5 py-2 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A] text-right">
                    <div className="text-[11px] text-[#57534E] dark:text-[#A1A1AA]">Đang chọn</div>
                    <div className="text-xs font-extrabold text-[#1C1917] dark:text-[#F4F4F5]">
                      {selectedSubjectObj.name} ·{' '}
                      <span className="text-[#F97316] dark:text-[#FB923C]">
                        {selectedSubjectCount} câu sẵn sàng
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Step 1: Grade Tabs + 8 Subjects Grid */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <label className="text-xs sm:text-sm font-bold text-[#3F3B36] dark:text-[#D4D4D8] flex items-center gap-2">
                    <Layers className="w-4 h-4 text-[#F97316]" />
                    <span>1. Chọn Khối &amp; Môn Thi (THPT):</span>
                  </label>

                  <div
                    role="tablist"
                    aria-label="Chọn khối lớp THPT"
                    className="inline-flex p-1 rounded-xl bg-[#FAF7F2] dark:bg-[#121214] border border-[#E6E0D4] dark:border-[#27272A]"
                  >
                    {([10, 11, 12] as const).map((grade) => {
                      const active = setupGradeTab === grade;
                      return (
                        <button
                          key={grade}
                          role="tab"
                          aria-selected={active}
                          type="button"
                          onClick={() => handleSelectGradeTab(grade)}
                          className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                            active
                              ? 'bg-[#F97316] text-white shadow-sm'
                              : 'text-[#57534E] dark:text-[#A1A1AA] hover:text-[#1C1917] dark:hover:text-[#F4F4F5]'
                          }`}
                        >
                          Khối {grade}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {subjectsInActiveGrade.map((s) => {
                    const count = questionCountBySubject[s.id] || 0;
                    const pdfCount = pdfCountBySubject[s.id] || 0;
                    const isSelected = selectedSubject === s.id;
                    const isReady = count > 0 || pdfCount > 0;
                    const badgeLabel =
                      count > 0 && pdfCount > 0
                        ? `${count} câu · ${pdfCount} PDF`
                        : count > 0
                        ? `${count} câu`
                        : pdfCount > 0
                        ? `${pdfCount} PDF`
                        : 'Đang cập nhật';
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => {
                          setSelectedSubject(s.id);
                          setActiveSubjectId(s.id);
                        }}
                        className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-2 focus:outline-none focus:ring-2 focus:ring-[#F97316] ${
                          isSelected
                            ? 'border-[#F97316] dark:border-[#FB923C] bg-[#FFF7ED] dark:bg-[#F97316]/15 text-[#C2410C] dark:text-[#FDBA74] shadow-[0_2px_0_#F97316]'
                            : isReady
                            ? 'border-[#E6E0D4] dark:border-[#27272A] bg-[#FAF7F2] dark:bg-[#202024] text-[#1C1917] dark:text-[#F4F4F5] hover:border-[#F97316]/60'
                            : 'border-[#E6E0D4]/70 dark:border-[#27272A]/70 bg-[#FAF7F2]/60 dark:bg-[#1A1A1D] text-[#78716C] dark:text-[#71717A] hover:border-[#D8D0C5] dark:hover:border-[#3F3F46]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-extrabold">{s.shortName}</span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold ${
                              isReady
                                ? 'bg-[#ECFDF5] dark:bg-emerald-950/60 text-[#047857] dark:text-[#34D399]'
                                : 'bg-[#EFECE4] dark:bg-[#27272A] text-[#78716C] dark:text-[#A1A1AA]'
                            }`}
                          >
                            {badgeLabel}
                          </span>
                        </div>
                        <div className="text-[11px] opacity-80 truncate">{s.name}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Step 2: Unified Exam Preset Cards (15m / 45m / 22-Q GDPT 2018) */}
              <div className="space-y-3">
                <label className="text-xs sm:text-sm font-bold text-[#3F3B36] dark:text-[#D4D4D8] flex items-center gap-2">
                  <Clock className="w-4 h-4 text-[#F97316]" />
                  <span>2. Chọn Hình Thức &amp; Thời Lượng Thi:</span>
                </label>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {[
                    {
                      preset: 'QUICK_15' as const,
                      mins: 15 as const,
                      badge: '15 PHÚT',
                      title: 'Kiểm Tra Nhanh (5 Câu)',
                      desc: 'Luyện phản xạ nhanh sau mỗi chương · Hệ số ELO K=24.',
                    },
                    {
                      preset: 'STANDARD_45' as const,
                      mins: 45 as const,
                      badge: '45 PHÚT',
                      title: 'Kiểm Tra 1 Tiết / Giữa Kỳ',
                      desc: 'Ma trận 4 mức độ chuẩn hóa · Bảo vệ chống gian lận nghiêm ngặt.',
                    },
                    {
                      preset: 'GDPT_22' as const,
                      mins: 90 as const,
                      badge: 'GDPT 2018',
                      title: 'Đề Chuẩn 22 Câu (90 Phút)',
                      desc: '12 Trắc nghiệm + 4 Đúng/Sai + 6 Trả lời ngắn chuẩn Bộ GD&ĐT.',
                    },
                  ].map((opt) => {
                    const active = setupExamPreset === opt.preset;
                    return (
                      <button
                        key={opt.preset}
                        type="button"
                        onClick={() => {
                          setSetupExamPreset(opt.preset);
                          setDurationMinutes(opt.mins);
                        }}
                        className={`p-4 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-2 focus:outline-none focus:ring-2 focus:ring-[#F97316] ${
                          active
                            ? 'border-[#F97316] dark:border-[#FB923C] bg-[#FFF7ED] dark:bg-[#F97316]/15 shadow-[0_2px_0_#F97316]'
                            : 'border-[#E6E0D4] dark:border-[#27272A] bg-[#FAF7F2] dark:bg-[#202024] hover:border-[#F97316]/50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`px-2 py-0.5 rounded-md font-mono text-[10px] font-bold ${
                              active
                                ? 'bg-[#F97316] text-white'
                                : 'bg-[#EFECE4] dark:bg-[#27272A] text-[#57534E] dark:text-[#A1A1AA]'
                            }`}
                          >
                            {opt.badge}
                          </span>
                          {active && <CheckCircle2 className="w-4 h-4 text-[#F97316] dark:text-[#FB923C]" />}
                        </div>
                        <div>
                          <div className="text-sm font-extrabold text-[#1C1917] dark:text-[#F4F4F5]">
                            {opt.title}
                          </div>
                          <p className="text-xs text-[#57534E] dark:text-[#A1A1AA] mt-1 leading-relaxed">
                            {opt.desc}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Compact 3-Pillar Integrity Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 p-3.5 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A] text-xs text-[#3F3B36] dark:text-[#D4D4D8]">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#F97316] shrink-0" />
                  <span>Đề đẳng cấu riêng cho <strong className="text-[#1C1917] dark:text-[#F4F4F5]">{actor.fullName}</strong></span>
                </div>
                <div className="flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-[#059669] dark:text-[#34D399] shrink-0" />
                  <span>Sẵn <strong className="text-[#1C1917] dark:text-[#F4F4F5]">Sổ tay Công thức 1–12</strong> ngay trong phòng</span>
                </div>
                <div className="flex items-center gap-2">
                  <Lock className="w-4 h-4 text-[#E11D48] dark:text-[#FB7185] shrink-0" />
                  <span>Khóa AI Socratic &amp; giám sát rời tab (tối đa 3 lần)</span>
                </div>
              </div>

              {/* Focused Action Footer: 1 Secondary Link + 1 Primary CTA */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setRoute('exam_hub')}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] hover:border-[#F97316] border border-[#D8D0C5] dark:border-[#3F3F46] text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5] transition-colors cursor-pointer"
                >
                  <BookOpen className="w-4 h-4 text-[#0891B2] dark:text-[#22D3EE]" />
                  <span>Mở Kho Đề Thi (1.882 Đề)</span>
                  <ArrowRight className="w-3.5 h-3.5 opacity-70" />
                </button>

                <UiverseMagicButton
                  size="lg"
                  disabled={selectedSubjectCount === 0}
                  onClick={handleLaunchSetupExam}
                >
                  {selectedSubjectCount === 0
                    ? 'Môn học đang cập nhật câu hỏi'
                    : '🔒 Bật Chế Độ Tập Trung & Bắt Đầu Làm Bài'}
                </UiverseMagicButton>
              </div>
            </div>
          </UiverseSpotlightBentoCard>
        </section>

        {/* CARD 2B: KHO ĐỀ THI PDF 8 MÔN THEO KHỐI & MÔN ĐANG CHỌN */}
        {(() => {
          const subjectPdfs = KHO_DE_PDF_CATALOG.filter(
            (item) =>
              item.subjectId === selectedSubject &&
              (lobbyPdfCategory === 'ALL' || item.category === lobbyPdfCategory)
          );
          return (
            <section aria-label="Kho đề thi PDF theo môn và khối đang chọn">
              <UiverseSpotlightBentoCard className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[#C2410C] dark:text-[#FB923C]">
                      <FileText className="w-3.5 h-3.5" />
                      <span>Kho Đề PDF 8 Môn THPT · Khối {setupGradeTab}</span>
                    </div>
                    <h2 className="font-display text-base sm:text-lg font-extrabold text-[#1C1917] dark:text-[#F4F4F5]">
                      Đề Thi Tham Khảo {selectedSubjectObj?.name || `Khối ${setupGradeTab}`} ({subjectPdfs.length} đề PDF)
                    </h2>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="inline-flex p-1 rounded-xl bg-[#FAF7F2] dark:bg-[#121214] border border-[#E6E0D4] dark:border-[#27272A]">
                      {(['ALL', 'Sưu tầm', 'Biên soạn'] as const).map((cat) => {
                        const active = lobbyPdfCategory === cat;
                        return (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => setLobbyPdfCategory(cat)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-all ${
                              active
                                ? 'bg-[#F97316] text-white'
                                : 'text-[#57534E] dark:text-[#A1A1AA] hover:text-[#1C1917] dark:hover:text-[#F4F4F5]'
                            }`}
                          >
                            {cat === 'ALL' ? 'Tất cả' : cat}
                          </button>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      onClick={() => setRoute('exam_hub')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FFF7ED] dark:bg-[#F97316]/15 border border-[#FDBA74] dark:border-[#F97316]/35 text-xs font-bold text-[#C2410C] dark:text-[#FB923C] hover:border-[#F97316] cursor-pointer"
                    >
                      <span>Kho 1.882 đề</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {subjectPdfs.length === 0 ? (
                  <p className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
                    Chưa có đề PDF phù hợp bộ lọc cho môn này.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {subjectPdfs.map((item) => (
                      <div
                        key={item.id}
                        className="p-3 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A] flex items-center justify-between gap-3 hover:border-[#F97316]/60 transition-colors"
                      >
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center gap-1.5 text-[10px] font-mono">
                            <span
                              className={`px-1.5 py-0.5 rounded font-bold ${
                                item.category === 'Biên soạn'
                                  ? 'bg-[#ECFDF5] dark:bg-emerald-950/60 text-[#047857] dark:text-[#34D399]'
                                  : 'bg-[#EFECE4] dark:bg-[#27272A] text-[#57534E] dark:text-[#A1A1AA]'
                              }`}
                            >
                              {item.category}
                            </span>
                            <span className="text-[#78716C] dark:text-[#A1A1AA]">{item.fileSizeKb} KB</span>
                          </div>
                          <div className="text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5] truncate">
                            {item.title}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => setLobbyPdfPreview(item)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-[11px] font-bold cursor-pointer"
                          >
                            <Eye className="w-3 h-3" />
                            <span>Xem</span>
                          </button>
                          <a
                            href={item.pdfUrl}
                            download={item.fileName}
                            aria-label={`Tải ${item.title}`}
                            className="p-1.5 rounded-lg bg-[#FFFDF9] dark:bg-[#18181B] border border-[#D8D0C5] dark:border-[#3F3F46] hover:border-[#F97316] text-[#1C1917] dark:text-[#F4F4F5]"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </UiverseSpotlightBentoCard>
            </section>
          );
        })()}

        {/* CARD 3: COMPACT LIVE SYNCHRONIZED TOURNAMENT (IF ACTIVE) */}
        {liveTour && (
          <section aria-label="Kỳ thi khảo sát đồng bộ">
            <UiverseSpotlightBentoCard spotlightColor="rgba(5, 150, 105, 0.10)">
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#059669] animate-pulse" />
                    <span className="font-mono text-xs font-bold text-[#047857] dark:text-[#34D399]">
                      KỲ THI ĐỒNG BỘ THỜI GIAN THỰC ({liveTour.status})
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-[#57534E] dark:text-[#A1A1AA]">
                    <Users className="w-3.5 h-3.5 text-[#F97316]" />
                    {liveTour.registeredCount} thí sinh đang tham gia
                  </span>
                </div>

                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div>
                    <h3 className="text-lg font-extrabold text-[#1C1917] dark:text-[#F4F4F5]">{liveTour.title}</h3>
                    <p className="text-xs text-[#57534E] dark:text-[#A1A1AA] mt-1">
                      Ma trận GDPT 2018: Nhận biết {liveTour.matrixConfig.tier1Percent}% · Thông hiểu{' '}
                      {liveTour.matrixConfig.tier2Percent}% · Vận dụng {liveTour.matrixConfig.tier3Percent}% · VDC{' '}
                      {liveTour.matrixConfig.tier4Percent}%
                    </p>
                  </div>

                  <UiverseMagicButton
                    variant="emerald"
                    size="sm"
                    onClick={() => handleStartExam(liveTour.title)}
                  >
                    <Play className="w-3.5 h-3.5 inline mr-1" />
                    Tham Gia Kỳ Thi Khảo Sát
                  </UiverseMagicButton>
                </div>

                {liveTour.liveLeaderboard.length > 0 && (
                  <div className="pt-3 border-t border-[#E6E0D4] dark:border-[#27272A] grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2.5">
                    {liveTour.liveLeaderboard.slice(0, 4).map((row, idx) => (
                      <div
                        key={row.userId}
                        className="p-2.5 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A] flex items-center justify-between text-xs"
                      >
                        <div className="truncate pr-2">
                          <span className="font-mono text-[#D97706] dark:text-[#FBBF24] font-bold mr-1.5">
                            #{idx + 1}
                          </span>
                          <span className="font-semibold text-[#1C1917] dark:text-[#F4F4F5]">{row.fullName}</span>
                          <div className="text-[10px] text-[#57534E] dark:text-[#A1A1AA]">Lớp {row.className}</div>
                        </div>
                        <span className="font-mono font-bold text-[#F97316] dark:text-[#FB923C] shrink-0">
                          {row.currentScore}đ
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </UiverseSpotlightBentoCard>
          </section>
        )}
        <UiverseGlassModal
          isOpen={Boolean(lobbyPdfPreview)}
          onClose={() => setLobbyPdfPreview(null)}
          title={lobbyPdfPreview ? `${lobbyPdfPreview.title} · Lớp ${lobbyPdfPreview.grade}` : 'Xem Đề PDF'}
          maxWidthClass="max-w-5xl"
        >
          {lobbyPdfPreview && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#57534E] dark:text-[#A1A1AA]">
                <span>
                  Môn: <strong className="text-[#1C1917] dark:text-[#F4F4F5]">{lobbyPdfPreview.subjectLabel}</strong> ·{' '}
                  {lobbyPdfPreview.category} · {lobbyPdfPreview.fileSizeKb} KB
                </span>
                <a
                  href={lobbyPdfPreview.pdfUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white font-bold"
                >
                  <span>Mở PDF ở tab mới</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
              <div className="w-full h-[68vh] min-h-[420px] rounded-2xl overflow-hidden border border-[#E6E0D4] dark:border-[#27272A]">
                <iframe
                  title={lobbyPdfPreview.title}
                  src={lobbyPdfPreview.pdfUrl}
                  className="w-full h-full border-0"
                />
              </div>
            </div>
          )}
        </UiverseGlassModal>
      </div>
    );
  }

  // ============================================================================
  // PHASE 2: ACTIVE ZERO-DISTRACTION EXAM ROOM (WARM IVORY PAPER EDITION)
  // ============================================================================
  if (examPhase === 'active') {
    const activeQ = examQuestions[currentIndex];
    const canOpenFormulaSheet =
      !isTeacherCodeSession || (teacherExamPolicy?.allowFormulaSheet ?? true);
    if (!activeQ) {
      return (
        <div className="max-w-3xl mx-auto px-6 py-12">
          <UiverseEmptyState
            emoji="📋"
            title="Chưa tải được câu hỏi cho phòng thi"
            description="Bộ đề hiện tại chưa có câu hỏi phù hợp. Hãy quay lại màn hình chọn đề để khởi tạo đề mới."
            actionLabel="← Quay lại chọn đề"
            onAction={() => setExamPhase('setup')}
          />
        </div>
      );
    }
    const currentAns = answers[activeQ.instanceId];
    const isFlagged = flaggedIds.includes(activeQ.instanceId);

    return (
      <div
        onCopy={(e) => {
          e.preventDefault();
          addToast('warning', 'Đã chặn sao chép!', 'Không được phép Copy nội dung đề thi.');
        }}
        onContextMenu={(e) => e.preventDefault()}
        className="relative min-h-screen overflow-x-clip bg-[#FAF7F2] dark:bg-[#121214] text-[#1C1917] dark:text-[#F4F4F5] select-none pb-16"
      >
        {/* Dynamic Anti-Leak SVG Watermark Overlay (Spec 5.2.4) */}
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-30 overflow-hidden opacity-[0.045] text-[#78716C] dark:text-[#A1A1AA]"
        >
          <div className="grid grid-cols-3 gap-16 p-12 -rotate-12">
            {Array.from({ length: 12 }).map((_, idx) => (
              <div key={idx} className="font-mono text-sm whitespace-nowrap">
                {actor.username} · {actor.id} · {seedSignature}
              </div>
            ))}
          </div>
        </div>

        {/* Zero-Distraction Top Exam Bar (Responsive for PC & Mobile) */}
        <div className="sticky top-0 z-40 bg-[#FFFDF9]/95 dark:bg-[#18181B]/95 backdrop-blur-xl border-b border-[#E6E0D4] dark:border-[#27272A] shadow-[0_4px_20px_-4px_rgba(28,25,23,0.06)] dark:shadow-none px-4 sm:px-6 py-2.5 sm:py-3">
          <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#ECFDF5] dark:bg-emerald-950/50 border border-[#059669]/40 dark:border-emerald-700/50 font-mono text-[11px] font-bold text-[#047857] dark:text-[#34D399]">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">
                  {serverAuthoritativeMode ? 'ZERO-LEAK SERVER' : 'INTEGRITY SHIELD'}
                </span>
                <span className="sm:hidden">SHIELD</span>
              </span>
              <span className="font-mono text-xs font-bold text-[#F97316] dark:text-[#FB923C] truncate">
                {seedSignature}
              </span>
              {activeTournamentTitle && (
                <span className="hidden md:inline-block max-w-[260px] truncate text-xs font-semibold text-[#57534E] dark:text-[#A1A1AA]">
                  · {activeTournamentTitle}
                </span>
              )}
              <span className="hidden xl:inline text-xs text-[#57534E] dark:text-[#A1A1AA]">
                {connectionStatus === 'offline'
                  ? '· Ngoại tuyến'
                  : pingMs !== null
                  ? `· Ping ${pingMs}ms`
                  : '· Đã kết nối'}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setMobilePaletteOpen((p) => !p)}
                className="lg:hidden inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#FAF7F2] dark:bg-[#202024] border border-[#D8D0C5] dark:border-[#3F3F46] font-mono text-[11px] font-bold text-[#1C1917] dark:text-[#F4F4F5] cursor-pointer"
              >
                <Layers className="w-3.5 h-3.5 text-[#F97316]" />
                <span>
                  {Object.keys(answers).length}/{examQuestions.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setScratchpadOpen((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg bg-[#FAF7F2] dark:bg-[#202024] hover:border-[#F97316] border border-[#D8D0C5] dark:border-[#3F3F46] font-mono text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5] cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5 text-[#F97316]" />
                <span className="hidden sm:inline">Bảng Nháp</span>
              </button>

              {canOpenFormulaSheet ? (
                <button
                  type="button"
                  onClick={() => setFormulaDrawerOpen(true)}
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
                onClick={() => setSocraticDrawerOpen(true)}
                aria-label="Trạng thái khóa Socratic AI"
                className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FFF1F2] dark:bg-rose-950/50 hover:bg-[#FFE4E6] dark:hover:bg-rose-900/60 border border-[#E11D48]/50 dark:border-rose-700/60 font-mono text-xs font-bold text-[#BE123C] dark:text-[#FDA4AF] cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Khóa AI</span>
              </button>

              <UiverseServerTimer
                remainingSeconds={remainingSeconds}
                totalSeconds={totalSeconds}
              />

              <UiverseMagicButton
                variant="emerald"
                size="sm"
                disabled={isSubmittingExam}
                onClick={() => void handleSubmitExam()}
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
                      aria-label={`Câu ${idx + 1}${isAnswered ? ', đã trả lời' : ', chưa trả lời'}`}
                      onClick={() => {
                        recordCurrentQuestionTime();
                        setCurrentIndex(idx);
                        setMobilePaletteOpen(false);
                      }}
                      className={`h-8 rounded-lg font-mono text-xs font-bold border cursor-pointer ${
                        isCurrent
                          ? 'border-[#F97316] bg-[#FFEDD5] dark:bg-[#F97316]/25 text-[#C2410C] dark:text-[#FDBA74]'
                          : isAnswered
                          ? 'border-[#F97316] bg-[#F97316] text-white'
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

        {/* Main 2-Column Exam Layout (75% Left Question, 25% Right Palette) */}
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 pt-6 sm:pt-8 grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8">
          {/* Left Column (9 cols ~ 75%): Current Question */}
          <div className="lg:col-span-9 min-w-0">
            <div
              className={`transition-all duration-300 ${
                blurPenaltySeconds > 0 ? 'blur-md pointer-events-none' : ''
              }`}
            >
              <UiverseSpotlightBentoCard className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E6E0D4] dark:border-[#27272A] pb-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {activeQ.examSection && (
                        <span className="px-2.5 py-0.5 rounded-md bg-[#FFEDD5] dark:bg-[#F97316]/20 text-[#C2410C] dark:text-[#FB923C] font-mono text-[11px] font-bold">
                          {activeQ.examSection === 'PHAN_I'
                            ? 'PHẦN I · TRẮC NGHIỆM (0.25đ)'
                            : activeQ.examSection === 'PHAN_II'
                            ? 'PHẦN II · ĐÚNG/SAI (1.0đ)'
                            : 'PHẦN III · TRẢ LỜI NGẮN (0.5đ)'}
                        </span>
                      )}
                      {activeQ.maDang && (
                        <span className="px-2 py-0.5 rounded-md bg-[#FAF7F2] dark:bg-[#27272A] border border-[#E6E0D4] dark:border-[#3F3F46] text-[#57534E] dark:text-[#D4D4D8] font-mono text-[10px] font-bold">
                          {activeQ.maDang}
                        </span>
                      )}
                    </div>
                    <span className="font-mono text-xs font-bold text-[#F97316] dark:text-[#FB923C] block">
                      CÂU HỎI SỐ {currentIndex + 1} / {examQuestions.length} · CHUYÊN ĐỀ:{' '}
                      {activeQ.topicName.toUpperCase()}
                    </span>
                    <div className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
                      Độ khó: Mức {activeQ.difficultyTier} · Thời gian chuẩn:{' '}
                      {activeQ.estimatedSeconds} giây
                      {activeQ.baiHoc ? ` · ${activeQ.baiHoc}` : ''}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setFlaggedIds((prev) =>
                        prev.includes(activeQ.instanceId)
                          ? prev.filter((id) => id !== activeQ.instanceId)
                          : [...prev, activeQ.instanceId]
                      );
                    }}
                    className={`px-3 py-1.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                      isFlagged
                        ? 'border-[#D97706] dark:border-[#FBBF24] bg-[#FFFBEB] dark:bg-amber-950/50 text-[#B45309] dark:text-[#FCD34D]'
                        : 'border-[#E6E0D4] dark:border-[#27272A] bg-[#FAF7F2] dark:bg-[#202024] text-[#57534E] dark:text-[#A1A1AA] hover:text-[#1C1917] dark:hover:text-[#F4F4F5]'
                    }`}
                  >
                    🚩 {isFlagged ? 'Đã đánh dấu xem lại' : 'Đánh dấu xem lại (Flag)'}
                  </button>
                </div>

                {/* Question Prompt */}
                <div className="text-base sm:text-lg font-medium text-[#1C1917] dark:text-[#F4F4F5] leading-relaxed break-words">
                  <RichMathText text={activeQ.renderedContent} />
                </div>

                {activeQ.formulaLatex && (
                  <div className="mt-2 mb-3 p-4 rounded-xl bg-[#FAF7F2] dark:bg-[#1E1E22] border border-[#E6E0D4] dark:border-[#27272A] inline-block text-[#1C1917] dark:text-[#F4F4F5]">
                    <MathFormula latex={activeQ.formulaLatex} />
                  </div>
                )}

                {/* Answer Input Area by Question Type */}
                {activeQ.questionType === 'MULTIPLE_CHOICE' && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    {activeQ.shuffledOptions?.map((opt: any) => (
                      <UiverseHexagonRadio
                        key={opt.label}
                        label={opt.label}
                        text={opt.text}
                        latex={opt.latex}
                        selected={currentAns === opt.label}
                        onSelect={() => {
                          setAnswers((prev) => ({
                            ...prev,
                            [activeQ.instanceId]: opt.label,
                          }));
                        }}
                      />
                    ))}
                  </div>
                )}

                {activeQ.questionType === 'TRUE_FALSE_CLUSTER' && activeQ.statements && (
                  <div className="space-y-3">
                    <p className="text-xs text-[#F97316] dark:text-[#FB923C] font-mono font-bold">
                      Thang điểm chuẩn Bộ GD&ĐT: Đúng 1 ý (0.1đ) · 2 ý (0.25đ) · 3 ý (0.5đ)
                      · 4 ý (1.0đ)
                    </p>
                    {activeQ.statements.map((stmt: any) => {
                      const mapVal = (currentAns || {})[stmt.id];
                      return (
                        <div
                          key={stmt.id}
                          className="p-3.5 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                        >
                          <div className="text-sm text-[#1C1917] dark:text-[#F4F4F5] space-y-1">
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
                          <UiverseArmorToggle
                            size="sm"
                            checked={mapVal === true}
                            onChange={(val) =>
                              setAnswers((prev) => ({
                                ...prev,
                                [activeQ.instanceId]: {
                                  ...(prev[activeQ.instanceId] || {}),
                                  [stmt.id]: val,
                                },
                              }))
                            }
                            label={
                              mapVal === undefined
                                ? 'Chưa chọn (Sai)'
                                : mapVal
                                ? 'ĐÚNG'
                                : 'SAI'
                            }
                          />
                        </div>
                      );
                    })}
                  </div>
                )}

                {activeQ.questionType === 'SHORT_ANSWER' && (
                  <div className="max-w-md space-y-2">
                    <UiverseFloatingInput
                      label="Điền đáp số ngắn (Số thập phân hoặc phân số, VD: 12, -4.5, 3/4)"
                      value={currentAns ?? ''}
                      onChange={(e) =>
                        setAnswers((prev) => ({
                          ...prev,
                          [activeQ.instanceId]: e.target.value,
                        }))
                      }
                    />
                  </div>
                )}

                {activeQ.questionType === 'PYTHON_CODING' && (
                  <UiverseCodeTerminal
                    starterCode={activeQ.starterCode ?? ''}
                    functionName={activeQ.functionName ?? 'solve'}
                    testCases={activeQ.testCases ?? []}
                    value={currentAns ?? activeQ.starterCode ?? ''}
                    onChange={(newCode) =>
                      setAnswers((prev) => ({
                        ...prev,
                        [activeQ.instanceId]: newCode,
                      }))
                    }
                  />
                )}

                {/* Prev / Next Navigation */}
                <div className="flex items-center justify-between pt-4 border-t border-[#E6E0D4] dark:border-[#27272A]">
                  <UiverseNeoBrutalButton
                    accent="indigo"
                    size="sm"
                    disabled={currentIndex === 0}
                    onClick={() => {
                      recordCurrentQuestionTime();
                      setCurrentIndex((i) => Math.max(0, i - 1));
                    }}
                  >
                    ← Câu trước
                  </UiverseNeoBrutalButton>

                  {currentIndex < examQuestions.length - 1 ? (
                    <UiverseNeoBrutalButton
                      accent="cyan"
                      size="sm"
                      onClick={() => {
                        recordCurrentQuestionTime();
                        setCurrentIndex((i) => Math.min(examQuestions.length - 1, i + 1));
                      }}
                    >
                      Câu tiếp theo →
                    </UiverseNeoBrutalButton>
                  ) : (
                    <UiverseMagicButton
                      variant="emerald"
                      size="sm"
                      disabled={isSubmittingExam}
                      onClick={() => handleSubmitExam()}
                    >
                      {isSubmittingExam ? 'Đang nộp...' : '✓ Hoàn Tất & Nộp Bài Thi'}
                    </UiverseMagicButton>
                  )}
                </div>
              </UiverseSpotlightBentoCard>
            </div>
          </div>

          {/* Right Column (3 cols ~ 25%): Question Palette & Live Tournament Ticker */}
          <div className="lg:col-span-3 min-w-0 space-y-6">
            <UiverseSpotlightBentoCard className="space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                    Bản Đồ Câu Hỏi (Palette)
                  </h3>
                  <span className="font-mono text-[11px] font-bold text-[#F97316] dark:text-[#FB923C] tabular-nums">
                    {Object.keys(answers).length}/{examQuestions.length}
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-[#EFECE4] dark:bg-[#27272A] overflow-hidden">
                  <div
                    className="h-full bg-[#F97316] dark:bg-[#FB923C] transition-all duration-300"
                    style={{
                      width: `${Math.round(
                        (Object.keys(answers).length / Math.max(1, examQuestions.length)) * 100
                      )}%`,
                    }}
                  />
                </div>
              </div>

              {examQuestions.some((q) => q.examSection) ? (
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
                          {secItems.map(({ q, idx }) => {
                            const isCurrent = idx === currentIndex;
                            const isAnswered =
                              answers[q.instanceId] !== undefined && answers[q.instanceId] !== '';
                            const isFlag = flaggedIds.includes(q.instanceId);
                            return (
                              <button
                                key={q.instanceId}
                                type="button"
                                aria-label={`Câu ${idx + 1}${isAnswered ? ', đã trả lời' : ', chưa trả lời'}${isFlag ? ', đã cắm cờ' : ''}`}
                                onClick={() => {
                                  recordCurrentQuestionTime();
                                  setCurrentIndex(idx);
                                }}
                                className={`relative h-9 rounded-xl font-mono text-xs font-bold border transition-all cursor-pointer ${
                                  isCurrent
                                    ? 'border-[#F97316] dark:border-[#FB923C] bg-[#FFEDD5] dark:bg-[#F97316]/20 text-[#C2410C] dark:text-[#FDBA74] shadow-[0_3px_0_#F97316]'
                                    : isAnswered
                                    ? 'border-[#F97316] bg-[#F97316] text-white shadow-[0_2px_0_#C2410C]'
                                    : 'border-[#E6E0D4] dark:border-[#3F3F46] bg-[#FAF7F2] dark:bg-[#202024] text-[#57534E] dark:text-[#A1A1AA] shadow-[0_2px_0_#E6E0D4] dark:shadow-[0_2px_0_#09090B]'
                                }`}
                              >
                                {idx + 1}
                                {isFlag && (
                                  <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-[#D97706]" />
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="grid grid-cols-5 gap-2">
                  {examQuestions.map((q, idx) => {
                    const isCurrent = idx === currentIndex;
                    const isAnswered =
                      answers[q.instanceId] !== undefined && answers[q.instanceId] !== '';
                    const isFlag = flaggedIds.includes(q.instanceId);

                    return (
                      <button
                        key={q.instanceId}
                        type="button"
                        aria-label={`Câu ${idx + 1}${isAnswered ? ', đã trả lời' : ', chưa trả lời'}${isFlag ? ', đã cắm cờ' : ''}`}
                        onClick={() => {
                          recordCurrentQuestionTime();
                          setCurrentIndex(idx);
                        }}
                        className={`relative h-10 rounded-xl font-mono text-xs font-bold border transition-all cursor-pointer ${
                          isCurrent
                            ? 'border-[#F97316] dark:border-[#FB923C] bg-[#FFEDD5] dark:bg-[#F97316]/20 text-[#C2410C] dark:text-[#FDBA74] shadow-[0_3px_0_#F97316]'
                            : isAnswered
                            ? 'border-[#F97316] bg-[#F97316] text-white shadow-[0_2px_0_#C2410C]'
                            : 'border-[#E6E0D4] dark:border-[#3F3F46] bg-[#FAF7F2] dark:bg-[#202024] text-[#57534E] dark:text-[#A1A1AA] shadow-[0_2px_0_#E6E0D4] dark:shadow-[0_2px_0_#09090B]'
                        }`}
                      >
                        {idx + 1}
                        {isFlag && (
                          <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-[#D97706]" />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="space-y-1.5 pt-2 border-t border-[#E6E0D4] dark:border-[#27272A] text-[11px] text-[#57534E] dark:text-[#A1A1AA]">
                <div className="flex items-center justify-between">
                  <span>Đã trả lời:</span>
                  <span className="font-mono font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                    {Object.keys(answers).length}/{examQuestions.length}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span>Đánh dấu xem lại:</span>
                  <span className="font-mono font-bold text-[#D97706] dark:text-[#FBBF24]">{flaggedIds.length}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span>Số lần chuyển Tab:</span>
                  <span
                    className={`font-mono font-bold ${
                      tabSwitchCount > 0 ? 'text-[#E11D48] dark:text-[#FB7185]' : 'text-[#059669] dark:text-[#34D399]'
                    }`}
                  >
                    {tabSwitchCount}/3
                  </span>
                </div>
              </div>
            </UiverseSpotlightBentoCard>

            {/* v2.0 Live Tournament Ticker */}
            <UiverseSpotlightBentoCard className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono font-bold text-[#F97316] dark:text-[#FB923C]">
                  📡 TIẾN ĐỘ PHÒNG THI CHUNG
                </span>
                <span className="text-[10px] font-mono font-bold text-[#F97316] dark:text-[#FB923C]">LIVE SYNC</span>
              </div>
              <div className="space-y-2 text-xs">
                {(liveTournaments[0]?.liveLeaderboard ?? []).length > 0 ? (
                  (liveTournaments[0]?.liveLeaderboard ?? []).slice(0, 3).map((r, i) => (
                    <div
                      key={r.userId}
                      className="p-2 rounded-lg bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A] flex items-center justify-between"
                    >
                      <span className="truncate pr-2 text-[#1C1917] dark:text-[#F4F4F5] font-medium">
                        #{i + 1} {r.fullName} ({r.className})
                      </span>
                      <span className="font-mono text-[#F97316] dark:text-[#FB923C] font-bold">
                        {r.currentScore}đ
                      </span>
                    </div>
                  ))
                ) : (
                  <div className="p-2.5 rounded-lg bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A] text-[11px] text-[#57534E] dark:text-[#A1A1AA]">
                    Đang đồng bộ kết quả trực tiếp từ các thí sinh trong phòng thi...
                  </div>
                )}
              </div>
            </UiverseSpotlightBentoCard>
          </div>
        </div>

        {/* Academic Integrity Warning Glass Modal (1/3 and 2/3) */}
        <UiverseGlassModal
          isOpen={violationModal.open}
          onClose={() => setViolationModal({ open: false, count: 0, message: '' })}
          title={`⚠️ Cảnh Báo Giám Sát Liêm Chính Học Thuật (${violationModal.count}/3)`}
          tone={violationModal.count === 1 ? 'warning' : 'danger'}
        >
          <div className="space-y-4 text-xs sm:text-sm text-[#3F3B36] dark:text-[#D4D4D8]">
            <p className="leading-relaxed">{violationModal.message}</p>
            {blurPenaltySeconds > 0 && (
              <div className="p-3 rounded-xl bg-[#FFF1F2] dark:bg-rose-950/50 border border-[#E11D48] dark:border-rose-700 font-mono font-bold text-center text-[#BE123C] dark:text-[#FDA4AF]">
                Đang làm mờ đề thi phạt cảnh cáo: còn {blurPenaltySeconds} giây...
              </div>
            )}
            <div className="flex justify-end">
              <UiverseMagicButton
                size="sm"
                onClick={() => setViolationModal({ open: false, count: 0, message: '' })}
              >
                Tôi đã hiểu cảnh báo & quay lại làm bài
              </UiverseMagicButton>
            </div>
          </div>
        </UiverseGlassModal>

        {/* v2.0 Legitimate Formula & Periodic Table Drawer */}
        <UiverseFormulaSheetDrawer
          isOpen={formulaDrawerOpen && canOpenFormulaSheet}
          onClose={() => setFormulaDrawerOpen(false)}
        />

        {/* v2.0 Socratic Drawer with Fair-Play Lock active */}
        <UiverseSocraticChatDrawer
          isOpen={socraticDrawerOpen}
          onClose={() => setSocraticDrawerOpen(false)}
          question={activeQ}
          studentAnswer={currentAns}
          isLockedDuringRankedExam={true}
          questionBank={questions}
        />

        {/* Persistent Bottom-Right Floating Scratchpad Trigger (Desktop only — mobile uses Top Bar trigger) */}
        {!scratchpadOpen && (
          <button
            type="button"
            onClick={() => setScratchpadOpen(true)}
            data-testid="floating-scratchpad-btn"
            className="hidden md:inline-flex fixed bottom-5 right-5 z-40 items-center gap-2 px-4 py-2.5 rounded-2xl bg-[#FFFDF9] dark:bg-[#27272A] hover:bg-[#FFF7ED] dark:hover:bg-[#3F3F46] border-2 border-[#1C1917] dark:border-[#FB923C]/60 shadow-[0_6px_0_0_#1C1917] dark:shadow-[0_6px_0_0_#09090B] active:translate-y-0.5 font-mono text-xs font-extrabold text-[#1C1917] dark:text-[#F4F4F5] cursor-pointer transition-all"
          >
            <span>✏️ Mở Bảng Nháp</span>
          </button>
        )}

        {/* v2.0 Interactive Scratchpad Canvas Drawer */}
        <InteractiveScratchpad
          isOpen={scratchpadOpen}
          onClose={() => setScratchpadOpen(false)}
        />

        {/* Reference PDF Modal inside Exam Room */}
        <UiverseGlassModal
          isOpen={pdfModalOpen && Boolean(activeNoctoriumReq?.pdfUrl)}
          onClose={() => setPdfModalOpen(false)}
          title="📄 Tài Liệu Đề PDF Tham Khảo"
          maxWidthClass="max-w-5xl"
        >
          {activeNoctoriumReq?.pdfUrl && (
            <div className="w-full h-[65vh] min-h-[400px] rounded-2xl overflow-hidden border border-[#E6E0D4] dark:border-[#27272A]">
              <iframe
                title="Đề PDF gốc"
                src={activeNoctoriumReq.pdfUrl}
                className="w-full h-full border-0"
              />
            </div>
          )}
        </UiverseGlassModal>
      </div>
    );
  }

  // ============================================================================
  // PHASE 3: POST-EXAM INTEGRITY REPORT & DETAILED SOLUTIONS + APPEALS
  // ============================================================================
  return (
    <div className="max-w-5xl mx-auto px-6 py-10 space-y-8">
      {completedAttempt && (
        <>
          <UiverseSpotlightBentoCard spotlightColor="rgba(5, 150, 105, 0.14)">
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E6E0D4] dark:border-[#27272A] pb-4">
                <div className="flex items-center gap-4">
                  <KienMascot
                    expression={
                      completedAttempt.scoreScale10 >= 8
                        ? 'celebrate'
                        : completedAttempt.scoreScale10 >= 6.5
                        ? 'praise'
                        : 'encourage'
                    }
                    size={72}
                    interactive
                  />
                  <div>
                    <span className="font-mono text-xs font-bold text-[#F97316] dark:text-[#FB923C]">
                      BÁO CÁO KẾT QUẢ & TÍNH TOÀN VẸN BÀI THI (INTEGRITY REPORT)
                    </span>
                    <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1C1917] dark:text-[#F4F4F5] mt-1">
                      {completedAttempt.examTitle}
                    </h1>
                  </div>
                </div>
                <span className="font-mono text-xs text-[#57534E] dark:text-[#A1A1AA]">
                  Mã đề: {completedAttempt.seedSignature}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="p-4 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A]">
                  <div className="text-xs text-[#57534E] dark:text-[#A1A1AA]">Điểm Chuẩn Thang 10</div>
                  <div className="font-mono text-3xl font-extrabold text-[#F97316] dark:text-[#FB923C] mt-1 tabular-nums">
                    {completedAttempt.scoreScale10} / 10
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A]">
                  <div className="text-xs text-[#57534E] dark:text-[#A1A1AA]">Biến Động Thực Lực (ELO)</div>
                  <div
                    className={`font-mono text-2xl font-extrabold mt-1 tabular-nums ${
                      completedAttempt.eloDelta >= 0
                        ? 'text-[#059669] dark:text-[#34D399]'
                        : 'text-[#E11D48] dark:text-[#FB7185]'
                    }`}
                  >
                    {completedAttempt.isSandbox
                      ? '0 (Sandbox Admin)'
                      : completedAttempt.eloDelta >= 0
                      ? `+${completedAttempt.eloDelta} ELO`
                      : `${completedAttempt.eloDelta} ELO`}
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A]">
                  <div className="text-xs text-[#57534E] dark:text-[#A1A1AA]">Điểm Chăm Chỉ (XP)</div>
                  <div className="font-mono text-2xl font-extrabold text-[#D97706] dark:text-[#FBBF24] mt-1 tabular-nums">
                    +{completedAttempt.xpEarned} XP
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A]">
                  <div className="text-xs text-[#57534E] dark:text-[#A1A1AA]">Trạng Thái Liêm Chính</div>
                  <div
                    className={`font-mono text-lg font-extrabold mt-1 ${
                      completedAttempt.integrityStatus === 'CLEAN'
                        ? 'text-[#059669] dark:text-[#34D399]'
                        : 'text-[#E11D48] dark:text-[#FB7185]'
                    }`}
                  >
                    {completedAttempt.integrityStatus} ({completedAttempt.tabSwitchCount}{' '}
                    chuyển tab)
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                {completedServerSessionId && activeNoctoriumReq?.pdfUrl && (
                  <UiverseMagicButton onClick={handleOpenAuthorizedAnswerPdf}>
                    📄 Xem Đáp Án &amp; Lời Giải PDF Chi Tiết
                  </UiverseMagicButton>
                )}
                <UiverseMagicButton
                  onClick={() => {
                    if (activeNoctoriumReq) {
                      startNoctoriumRequest({
                        ...activeNoctoriumReq,
                        requestId: `retry_${Date.now()}`,
                      });
                    } else {
                      clearActiveExamSnapshot(actor.id);
                      setExamPhase('setup');
                    }
                  }}
                >
                  🔄 Thi Lại Đề Đẳng Cấu Mới (Số Liệu Khác)
                </UiverseMagicButton>
                <UiverseNeoBrutalButton
                  accent="indigo"
                  onClick={() => setRoute('exam_hub')}
                >
                  📚 Về Kho Đề Tham Khảo
                </UiverseNeoBrutalButton>
                <UiverseNeoBrutalButton
                  accent="cyan"
                  onClick={() => setRoute('dashboard')}
                >
                  Về Student Dashboard
                </UiverseNeoBrutalButton>
              </div>
            </div>
          </UiverseSpotlightBentoCard>

          {/* GDPT 2018 3-Part Score & AI Gap Analysis by ma_dang */}
          {gdptReport && (
            <UiverseSpotlightBentoCard spotlightColor="rgba(249, 115, 22, 0.12)">
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E6E0D4] dark:border-[#27272A] pb-3">
                  <div>
                    <span className="font-mono text-xs font-bold text-[#F97316] dark:text-[#FB923C]">
                      CHẨN ĐOÁN LỖ HỔNG KIẾN THỨC THEO MÃ DẠNG (<code className="font-mono">ma_dang</code>)
                    </span>
                    <h2 className="text-lg font-extrabold text-[#1C1917] dark:text-[#F4F4F5] mt-0.5">
                      Phân Tích 3 Phần GDPT 2018 & Lộ Trình Khắc Phục Tức Thì
                    </h2>
                  </div>
                  <span className="font-mono text-xs font-bold text-[#F97316] dark:text-[#FB923C]">
                    Điểm gốc cấu trúc: {gdptReport.rawTotalPoints}/{gdptReport.rawMaxPoints}đ
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div className="p-3.5 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A]">
                    <div className="font-mono text-[11px] font-bold text-[#F97316] dark:text-[#FB923C]">
                      PHẦN I · TRẮC NGHIỆM 4 LỰA CHỌN
                    </div>
                    <div className="font-mono text-xl font-black text-[#1C1917] dark:text-[#F4F4F5] mt-1 tabular-nums">
                      {gdptReport.part1Correct}/{gdptReport.part1Total} câu · +{gdptReport.part1Score}đ
                    </div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A]">
                    <div className="font-mono text-[11px] font-bold text-[#F97316] dark:text-[#FB923C]">
                      PHẦN II · ĐÚNG/SAI LŨY TIẾN
                    </div>
                    <div className="font-mono text-xl font-black text-[#1C1917] dark:text-[#F4F4F5] mt-1 tabular-nums">
                      {gdptReport.part2Total} câu · +{gdptReport.part2Score}đ
                    </div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A]">
                    <div className="font-mono text-[11px] font-bold text-[#F97316] dark:text-[#FB923C]">
                      PHẦN III · TRẢ LỜI NGẮN
                    </div>
                    <div className="font-mono text-xl font-black text-[#1C1917] dark:text-[#F4F4F5] mt-1 tabular-nums">
                      {gdptReport.part3Correct}/{gdptReport.part3Total} câu · +{gdptReport.part3Score}đ
                    </div>
                  </div>
                </div>

                {gdptReport.maDangDiagnostics.length > 0 && (
                  <div className="space-y-2.5">
                    <div className="text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                      Bảng chẩn đoán từng dạng bài (<code className="font-mono">ma_dang</code>):
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {gdptReport.maDangDiagnostics.map((diag) => (
                        <div
                          key={diag.maDang}
                          className="p-3.5 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A] flex flex-col justify-between gap-2.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-[#FFF7ED] dark:bg-orange-950/60 border border-[#FED7AA] dark:border-orange-800 text-[#C2410C] dark:text-[#FB923C]">
                                {diag.maDang}
                              </span>
                              <div className="font-bold text-xs text-[#1C1917] dark:text-[#F4F4F5] mt-1 truncate">
                                {diag.tenDang}
                              </div>
                              <div className="text-[11px] text-[#57534E] dark:text-[#A1A1AA] truncate">
                                {diag.baiHoc}
                              </div>
                            </div>
                            <span
                              className={`font-mono text-xs font-black shrink-0 ${
                                diag.accuracyPercent >= 80
                                  ? 'text-[#059669] dark:text-[#34D399]'
                                  : diag.accuracyPercent >= 50
                                  ? 'text-[#D97706] dark:text-[#FBBF24]'
                                  : 'text-[#E11D48] dark:text-[#FB7185]'
                              }`}
                            >
                              {diag.accuracyPercent}%
                            </span>
                          </div>

                          {diag.accuracyPercent < 100 && (
                            <button
                              type="button"
                              onClick={() =>
                                launchNoctoriumExam({
                                  requestId: `remedy_${diag.maDang}_${Date.now()}`,
                                  title: `Khắc Phục Dạng ${diag.maDang}: ${diag.tenDang}`,
                                  gradeCode: activeNoctoriumReq?.gradeCode || 'XFM',
                                  targetMaDang: diag.maDang,
                                  targetBaiHoc: diag.baiHoc,
                                  durationMinutes: 15,
                                  mode: 'MA_DANG_DRILL',
                                  part1Count: 5,
                                  part2Count: 2,
                                  part3Count: 3,
                                })
                              }
                              className="w-full py-1.5 px-3 rounded-lg bg-[#F97316] hover:bg-[#C2410C] text-white text-xs font-bold transition-colors cursor-pointer"
                            >
                              🎯 Luyện 10 Câu Khắc Phục Dạng Bài Này
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </UiverseSpotlightBentoCard>
          )}

          {/* Step-by-step solutions + Socratic Post-Exam Tutor + Fair Appeal Button */}
          <div className="space-y-4">
            <h2 className="text-xl font-bold text-[#1C1917] dark:text-[#F4F4F5]">
              Chi Tiết Đáp Án · Gia Sư Socratic Sau Thi & Quyền Khiếu Nại Minh Bạch
            </h2>

            {completedAttempt.questions.map((q, idx) => {
              const userAns = completedAttempt.answers[q.instanceId];
              const grade = gradeQuestionInstance(q, userAns);
              const isCorrect = grade.isFullyCorrect;
              const mistakeState = mistakeExplanations[q.instanceId];
              const resolvedQ = unsealQuestionInstanceAnswers(q);
              const studentWrongAns =
                userAns === undefined || userAns === null || userAns === ''
                  ? 'Bỏ trống'
                  : typeof userAns === 'object'
                  ? Object.entries(userAns as Record<string, boolean>)
                      .map(([k, v]) => `${k}:${v ? 'Đ' : 'S'}`)
                      .join(', ') || 'Bỏ trống'
                  : String(userAns);
              const correctAnsDisplay =
                resolvedQ.expectedNumericAnswer !== undefined
                  ? String(resolvedQ.expectedNumericAnswer)
                  : resolvedQ.correctOptionLabel ||
                    (resolvedQ.statements
                      ? resolvedQ.statements.map((s) => `${s.id}:${s.isTrue ? 'Đ' : 'S'}`).join(', ')
                      : '') ||
                    resolvedQ.explanationText;

              return (
                <UiverseSpotlightBentoCard key={q.instanceId}>
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-[#F97316] dark:text-[#FB923C]">
                        CÂU {idx + 1} · {q.topicName}
                        {q.maDang ? ` (${q.maDang})` : ''}
                      </span>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span
                          className={`font-mono text-xs font-bold ${
                            isCorrect
                              ? 'text-[#059669] dark:text-[#34D399]'
                              : 'text-[#E11D48] dark:text-[#FB7185]'
                          }`}
                        >
                          {grade.detail}
                        </span>
                        {!isCorrect && (
                          <button
                            type="button"
                            disabled={Boolean(mistakeState?.loading)}
                            onClick={() =>
                              void requestMistakeExplanation(
                                q,
                                studentWrongAns,
                                correctAnsDisplay
                              )
                            }
                            className="px-3 py-1 rounded-lg bg-gradient-to-r from-[#F97316] to-[#EA580C] hover:from-[#EA580C] hover:to-[#C2410C] disabled:opacity-60 disabled:cursor-not-allowed text-white shadow-sm text-xs font-bold transition-all cursor-pointer"
                          >
                            {mistakeState?.loading
                              ? '⏳ Đang phân tích lỗi sai...'
                              : '✨ Giải thích vì sao em chọn sai'}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setPostExamSocraticQ(q)}
                          className="px-2.5 py-1 rounded-lg bg-[#FFF7ED] dark:bg-orange-950/50 hover:bg-[#FFEDD5] dark:hover:bg-orange-900/60 border border-[#F97316]/40 dark:border-orange-700/60 text-xs text-[#C2410C] dark:text-[#FB923C] font-bold cursor-pointer"
                        >
                          🤖 Phân tích Socratic 3 Bước
                        </button>
                        <button
                          type="button"
                          onClick={() => setAppealQuestionId(q.questionId)}
                          className="px-2.5 py-1 rounded-lg bg-[#FFFBEB] dark:bg-amber-950/50 hover:bg-[#FEF3C7] dark:hover:bg-amber-900/60 border border-[#D97706]/40 dark:border-amber-700/60 text-xs font-bold text-[#B45309] dark:text-[#FCD34D] cursor-pointer"
                        >
                          ⚖️ Khiếu nại câu hỏi
                        </button>
                      </div>
                    </div>

                    <p className="text-sm font-medium text-[#1C1917] dark:text-[#F4F4F5]"><RichMathText text={q.renderedContent} /></p>

                    <div className="p-3.5 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A] text-xs text-[#3F3B36] dark:text-[#D4D4D8] space-y-2">
                      <div className="font-bold text-[#F97316] dark:text-[#FB923C]">Lời giải chuẩn:</div>
                      <div><RichMathText text={q.explanationText} /></div>
                      {q.explanationLatex && (
                        <div className="pt-1">
                          <MathFormula latex={q.explanationLatex} />
                        </div>
                      )}
                    </div>

                    {mistakeState?.text && (
                      <div className="p-3.5 rounded-xl bg-gradient-to-br from-[#FFF7ED] via-white to-[#FFFBEB] dark:from-orange-950/40 dark:via-[#18181B] dark:to-amber-950/30 border border-[#F97316]/40 dark:border-orange-700/50 text-xs text-[#3F3B36] dark:text-[#E4E4E7] space-y-2 shadow-sm">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold text-[#C2410C] dark:text-[#FB923C]">
                            {mistakeState.mode === 'live'
                              ? `✨ AI Phân Tích Lỗi Sai Cá Nhân (Chọn: ${studentWrongAns})`
                              : `🧭 Giải thích lỗi sai cục bộ (chưa kết nối Gemini AI) · Chọn: ${studentWrongAns}`}
                          </span>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {mistakeState.mode !== 'live' && (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/50 border border-amber-300 dark:border-amber-700 text-[11px] font-bold text-amber-800 dark:text-amber-300">
                                {mistakeState.rateLimited
                                  ? 'Đã đạt giới hạn lượt AI · Dùng gợi ý cục bộ'
                                  : 'Gợi ý cục bộ (Offline Fallback)'}
                              </span>
                            )}
                            {mistakeState.cached && (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/50 border border-amber-300 dark:border-amber-700 text-[11px] font-bold text-amber-800 dark:text-amber-300">
                                ⚡ Phản hồi tức thì từ Cache trường
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="leading-relaxed">
                          <RichMathText text={mistakeState.text} />
                        </div>
                      </div>
                    )}
                  </div>
                </UiverseSpotlightBentoCard>
              );
            })}
          </div>
        </>
      )}

      {/* Post-Exam Unlocked Socratic AI Drawer */}
      <UiverseSocraticChatDrawer
        isOpen={!!postExamSocraticQ}
        onClose={() => setPostExamSocraticQ(null)}
        question={postExamSocraticQ}
        studentAnswer={
          postExamSocraticQ && completedAttempt
            ? completedAttempt.answers[postExamSocraticQ.instanceId]
            : ''
        }
        isLockedDuringRankedExam={false}
        questionBank={questions}
      />

      {/* Post-Exam Authorized Answer PDF Modal */}
      <UiverseGlassModal
        isOpen={answerPdfModalOpen}
        onClose={() => setAnswerPdfModalOpen(false)}
        title="📄 Đáp Án & Lời Giải PDF Chi Tiết (Đã Mở Khóa Sau Khi Nộp Bài)"
        maxWidthClass="max-w-5xl"
      >
        <div className="space-y-3">
          {isLoadingAnswerPdf && (
            <div className="p-8 text-center text-sm font-semibold text-[#57534E] dark:text-[#A1A1AA]">
              Đang xác thực phiên thi đã nộp và tải PDF đáp án chi tiết...
            </div>
          )}
          {!isLoadingAnswerPdf && answerPdfError && (
            <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-xs font-semibold text-rose-700 dark:text-rose-300">
              {answerPdfError}
            </div>
          )}
          {!isLoadingAnswerPdf && !answerPdfError && answerPdfBlobUrl && (
            <>
              <div className="flex items-center justify-end">
                <a
                  href={answerPdfBlobUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs font-bold text-[#C2410C] dark:text-[#FB923C] hover:underline"
                >
                  Mở PDF đáp án ở tab mới ↗
                </a>
              </div>
              <div className="w-full h-[65vh] min-h-[420px] rounded-2xl overflow-hidden border border-[#E6E0D4] dark:border-[#27272A] bg-white">
                <iframe
                  title="PDF Đáp Án & Lời Giải Chi Tiết"
                  src={answerPdfBlobUrl}
                  className="w-full h-full border-0"
                />
              </div>
            </>
          )}
        </div>
      </UiverseGlassModal>

      {/* Question Appeal Modal */}
      <UiverseGlassModal
        isOpen={!!appealQuestionId}
        onClose={() => setAppealQuestionId(null)}
        title="Báo Cáo Sai Sót / Khiếu Nại Công Bằng Câu Hỏi"
      >
        <div className="space-y-4 text-xs text-[#3F3B36] dark:text-[#D4D4D8]">
          <p>
            Nếu câu hỏi có sai sót số liệu và được Ban Quản trị xác nhận, hệ thống sẽ
            chạy tác vụ <strong>Retroactive Fair Recalculation</strong> hoàn trả điểm và ELO
            cho toàn bộ học sinh đã gặp câu hỏi này.
          </p>
          <UiverseFloatingInput
            label="Mô tả chi tiết nội dung bạn muốn khiếu nại..."
            value={appealText}
            onChange={(e) => setAppealText(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <UiverseMagicButton
              size="sm"
              onClick={() => {
                if (!appealText.trim()) return;
                submitFairnessAppeal({
                  attemptId: completedAttempt?.id,
                  questionId: appealQuestionId || undefined,
                  appealType: 'QUESTION_ERROR',
                  studentReason: appealText,
                });
                setAppealQuestionId(null);
                setAppealText('');
              }}
            >
              Gửi Khiếu Nại Tới Admin
            </UiverseMagicButton>
          </div>
        </div>
      </UiverseGlassModal>
    </div>
  );
};

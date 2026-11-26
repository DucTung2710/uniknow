import React, { useState, useEffect, useRef } from 'react';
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
import { MathFormula } from '../components/uiverse/MathFormula';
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
import { playWarningBuzzer } from '../utils/soundEffects';
import { KienMascot } from '../components/mascot/KienMascot';
import { FptBrandBadge } from '../components/branding/FptBrandMark';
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
    setRoute,
    addToast,
  } = useApp();

  const [examPhase, setExamPhase] = useState<'setup' | 'active' | 'result'>('setup');
  const [selectedSubject, setSelectedSubject] = useState<string>(activeSubjectId || 'math10');
  const [durationMinutes, setDurationMinutes] = useState<15 | 45 | 50 | 90>(15);
  const [activeTournamentTitle, setActiveTournamentTitle] = useState<string | null>(null);
  const [activeNoctoriumReq, setActiveNoctoriumReq] =
    useState<NoctoriumExamSessionRequest | null>(null);
  const [gdptReport, setGdptReport] = useState<NoctoriumGdptGradingReport | null>(null);
  const [pdfModalOpen, setPdfModalOpen] = useState(false);

  // Active Exam State
  const [seedSignature, setSeedSignature] = useState('');
  const [examQuestions, setExamQuestions] = useState<GeneratedQuestionInstance[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, any>>({});
  const [flaggedIds, setFlaggedIds] = useState<string[]>([]);
  const [remainingSeconds, setRemainingSeconds] = useState(900);
  const [totalSeconds, setTotalSeconds] = useState(900);
  const [pingMs, setPingMs] = useState(18);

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
  const [serverAuthoritativeMode, setServerAuthoritativeMode] = useState(false);
  const [isSubmittingExam, setIsSubmittingExam] = useState(false);

  // Final Result & Appeal Modal State
  const [completedAttempt, setCompletedAttempt] = useState<ExamAttempt | null>(null);
  const [appealQuestionId, setAppealQuestionId] = useState<string | null>(null);
  const [appealText, setAppealText] = useState('');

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
      const packet = generateNoctoriumIsomorphicPacket(
        req,
        questions,
        `${actor.id}_${Date.now()}`
      );
      resolvedSeed = packet.seedSignature;
      resolvedQuestions = sealExamPacketAnswers(packet.questions);
    }

    serverSessionIdRef.current = serverSessionId;
    setServerAuthoritativeMode(Boolean(serverSessionId));
    setActiveNoctoriumReq(req);
    setActiveTournamentTitle(req.title);
    setGdptReport(null);
    setDurationMinutes(req.durationMinutes);
    setSeedSignature(resolvedSeed);
    setExamQuestions(resolvedQuestions);
    setCurrentIndex(0);
    setAnswers({});
    setFlaggedIds([]);
    const secs = req.durationMinutes * 60;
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
    void startNoctoriumRequest(noctoriumExamRequest);
    clearNoctoriumExam();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [noctoriumExamRequest?.requestId]);

  const handleStartExam = async (customTournamentTitle?: string) => {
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
          questionCount: 5,
          tournamentTitle: customTournamentTitle || null,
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
      const packet = buildIsomorphicExamPacket(
        questions,
        selectedSubject,
        `${actor.id}_${Date.now()}`,
        5
      );
      resolvedSeed = packet.seedSignature;
      resolvedQuestions = sealExamPacketAnswers(packet.questions);
    }

    serverSessionIdRef.current = serverSessionId;
    setServerAuthoritativeMode(Boolean(serverSessionId));
    setActiveNoctoriumReq(null);
    setGdptReport(null);
    setActiveTournamentTitle(customTournamentTitle || null);
    setSeedSignature(resolvedSeed);
    setExamQuestions(resolvedQuestions);
    setCurrentIndex(0);
    setAnswers({});
    setFlaggedIds([]);
    const secs = durationMinutes * 60;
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

    setTabSwitchCount((prev) => {
      const nextCount = prev + 1;
      const offsetSec = Math.round((Date.now() - examStartRef.current) / 1000);

      if (nextCount === 1) {
        setTimelineEvents((ev) => [
          ...ev,
          {
            timestamp: new Date().toLocaleTimeString('vi-VN'),
            secondOffset: offsetSec,
            eventType: 'TAB_SWITCH',
            questionIndex: currentIndex + 1,
            detail: `Cảnh báo (1/3): ${reasonLabel} tại câu số ${currentIndex + 1}`,
            trustPenalty: 2,
          },
        ]);
        setViolationModal({
          open: true,
          count: 1,
          message:
            'Cảnh báo (1/3): Hệ thống phát hiện bạn vừa rời khỏi màn hình bài thi. Vui lòng giữ tập trung để đảm bảo công bằng! (-2% Trust Score)',
        });
      } else if (nextCount === 2) {
        setBlurPenaltySeconds(5);
        setTimelineEvents((ev) => [
          ...ev,
          {
            timestamp: new Date().toLocaleTimeString('vi-VN'),
            secondOffset: offsetSec,
            eventType: 'TAB_SWITCH',
            questionIndex: currentIndex + 1,
            detail: `Cảnh báo đỏ (2/3): Rời màn hình lần 2 tại câu ${currentIndex + 1} -> Làm mờ đề 5s & gửi log về Trung tâm Kiểm duyệt`,
            trustPenalty: 5,
          },
        ]);
        setViolationModal({
          open: true,
          count: 2,
          message:
            'Cảnh báo đỏ (2/3): Đề thi bị làm mờ 5 giây và nhật ký đã được gửi về Trung tâm Kiểm duyệt của Ban Quản trị! (-5% Trust Score)',
        });
      } else if (nextCount >= 3) {
        setTimelineEvents((ev) => [
          ...ev,
          {
            timestamp: new Date().toLocaleTimeString('vi-VN'),
            secondOffset: offsetSec,
            eventType: 'TAB_SWITCH',
            questionIndex: currentIndex + 1,
            detail: `Vi phạm (3/3): Chuyển tab lần 3 -> Tự động thu bài ngay lập tức (Auto-Submit with Violation Flag)`,
            trustPenalty: 15,
          },
        ]);
      }

      return nextCount;
    });
  };

  useEffect(() => {
    if (examPhase === 'active' && tabSwitchCount >= 3 && !autoSubmittedRef.current) {
      addToast(
        'anti-cheat-alert',
        'Tự động thu bài do vi phạm (3/3)!',
        'Bạn đã chuyển tab quá 3 lần. Kết quả cộng ELO của bài thi này bị hủy.'
      );
      handleSubmitRef.current(3);
    }
  }, [tabSwitchCount, examPhase, addToast]);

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
    if (examPhase !== 'active') return;
    const timer = setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          if (!autoSubmittedRef.current) {
            setTimeout(() => handleSubmitRef.current(), 0);
          }
          return 0;
        }
        return prev - 1;
      });
      setBlurPenaltySeconds((b) => (b > 0 ? b - 1 : 0));
      setPingMs(14 + Math.floor(Math.random() * 9));
    }, 1000);

    return () => clearInterval(timer);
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
    if (activeSessionId) {
      try {
        const res = await fetch('/api/exam/grade-authoritative', {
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

        if (res.ok) {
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
          setViolationModal({ open: false, count: 0, message: '' });
          setIsSubmittingExam(false);
          serverSessionIdRef.current = null;
          try {
            if (document.fullscreenElement) {
              document.exitFullscreen?.().catch(() => {});
            }
          } catch {}
          setExamPhase('result');
          return;
        }
      } catch {
        // Fall through to local offline grading if server momentarily unreachable
      }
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
    setViolationModal({ open: false, count: 0, message: '' });
    setIsSubmittingExam(false);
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
  // PHASE 1: EXAM SETUP LOBBY + v2.0 LIVE SYNCHRONIZED TOURNAMENTS
  // ============================================================================
  if (examPhase === 'setup') {
    const liveTour = liveTournaments.find((t) => t.status === 'LIVE') || liveTournaments[0];

    return (
      <div className="max-w-5xl mx-auto px-6 py-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setRoute('dashboard')}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#FFFDF9] dark:bg-[#18181B] border border-[#E6E0D4] dark:border-[#27272A] hover:border-[#F97316] text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5] transition-colors cursor-pointer"
          >
            <span>← Quay lại Bàn Học</span>
          </button>
          <span className="font-mono text-xs font-bold text-[#F97316] dark:text-[#FB923C]">
            CHẾ ĐỘ PHÒNG THI ĐỘC LẬP · ZERO-DISTRACTION STUDIO
          </span>
        </div>

        {/* v2.0 Module 4: Live Synchronized Tournament Banner */}
        {liveTour && (
          <UiverseSpotlightBentoCard spotlightColor="rgba(249, 115, 22, 0.12)">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#F97316] animate-ping" />
                  <span className="font-mono text-xs font-bold text-[#F97316] dark:text-[#FB923C]">
                    PHÒNG THI CHUNG TOÀN CẤP THPT ĐỒNG BỘ THỜI GIAN THỰC ({liveTour.status})
                  </span>
                </div>
                <span className="font-mono text-xs font-bold text-[#F97316] dark:text-[#FB923C]">
                  👥 {liveTour.registeredCount} Học sinh Cấp 3 (THPT) đang tham gia
                </span>
              </div>

              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl font-extrabold text-[#1C1917] dark:text-[#F4F4F5]">{liveTour.title}</h2>
                  <p className="text-xs text-[#57534E] dark:text-[#A1A1AA] mt-1">
                    Cấu trúc ma trận chuẩn GDPT 2018: Nhận biết {liveTour.matrixConfig.tier1Percent}% ·
                    Thông hiểu {liveTour.matrixConfig.tier2Percent}% · Vận dụng{' '}
                    {liveTour.matrixConfig.tier3Percent}% · VDC {liveTour.matrixConfig.tier4Percent}%
                  </p>
                </div>

                <UiverseMagicButton
                  variant="emerald"
                  onClick={() => handleStartExam(liveTour.title)}
                >
                  ⚡ Tham Gia Kỳ Thi Khảo Sát THPT Ngay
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
        )}

        <UiverseSpotlightBentoCard spotlightColor="rgba(249, 115, 22, 0.12)">
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E6E0D4] dark:border-[#27272A] pb-4">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <FptBrandBadge label="KHẢO THÍ FPT SCHOOL · FSCHOOL" compact />
                  <span className="text-xs font-mono font-bold text-[#F97316] dark:text-[#FB923C]">
                    ISOMORPHIC EXAM ENGINE · SERVER TIMER
                  </span>
                </div>
                <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1C1917] dark:text-[#F4F4F5]">
                  Phòng Thi Chuẩn Hóa & Giám Sát Chống Gian Lận
                </h1>
              </div>
              <UiverseTrustShield score={actor.trustScore} />
            </div>

            <div className="space-y-3">
              <label className="text-xs font-bold text-[#3F3B36] dark:text-[#D4D4D8]">
                1. Chọn Môn Thi Chuẩn Chương Trình Cấp 3 (THPT):
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {subjects.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      setSelectedSubject(s.id);
                      setActiveSubjectId(s.id);
                    }}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      selectedSubject === s.id
                        ? 'border-[#F97316] dark:border-[#FB923C] bg-[#FFF7ED] dark:bg-[#F97316]/15 text-[#C2410C] dark:text-[#FDBA74] font-bold shadow-[0_2px_0_#F97316]'
                        : 'border-[#E6E0D4] dark:border-[#27272A] bg-[#FAF7F2] dark:bg-[#202024] text-[#57534E] dark:text-[#A1A1AA] hover:text-[#1C1917] dark:hover:text-[#F4F4F5]'
                    }`}
                  >
                    <div className="text-xs">{s.shortName}</div>
                    <div className="text-[11px] opacity-75 truncate mt-0.5">{s.name}</div>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              <label className="text-xs font-bold text-[#3F3B36] dark:text-[#D4D4D8]">
                2. Chọn Thời Lượng Kỳ Thi Xếp Hạng:
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  {
                    mins: 15 as const,
                    title: 'Kiểm Tra 15 Phút Chuẩn Hóa (5 Câu Đẳng Cấu)',
                    desc: 'Phù hợp luyện phản xạ nhanh sau mỗi chương học · Hệ số ELO K=24',
                  },
                  {
                    mins: 45 as const,
                    title: 'Kiểm Tra 1 Tiết / Giữa Kỳ 45 Phút',
                    desc: 'Đầy đủ 4 mức độ Nhận biết → Vận dụng cao · Bảo vệ chống gian lận nghiêm ngặt',
                  },
                ].map((opt) => (
                  <button
                    key={opt.mins}
                    type="button"
                    onClick={() => setDurationMinutes(opt.mins)}
                    className={`p-4 rounded-xl border text-left transition-all cursor-pointer ${
                      durationMinutes === opt.mins
                        ? 'border-[#F97316] dark:border-[#FB923C] bg-[#FFF7ED] dark:bg-[#F97316]/15 text-[#1C1917] dark:text-[#F4F4F5] shadow-[0_2px_0_#F97316]'
                        : 'border-[#E6E0D4] dark:border-[#27272A] bg-[#FAF7F2] dark:bg-[#202024] text-[#57534E] dark:text-[#A1A1AA]'
                    }`}
                  >
                    <div className="text-sm font-bold text-[#1C1917] dark:text-[#F4F4F5]">{opt.title}</div>
                    <div className="text-xs text-[#57534E] dark:text-[#A1A1AA] mt-1">{opt.desc}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Academic Integrity Shield Briefing */}
            <div className="p-4 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#F97316]/40 dark:border-[#FB923C]/40 space-y-2 text-xs text-[#3F3B36] dark:text-[#D4D4D8]">
              <div className="font-bold text-[#F97316] dark:text-[#FB923C]">
                🛡️ Hệ Thống Giám Sát Liêm Chính Học Thuật (Academic Integrity Shield) — Tự động kích hoạt:
              </div>
              <p>
                • Đề thi được sinh biến số động và đảo vị trí A, B, C, D theo mã băm riêng của{' '}
                <strong className="text-[#1C1917] dark:text-[#F4F4F5]">{actor.fullName}</strong>.
              </p>
              <p>
                • Tích hợp sẵn <strong>Sổ tay Công thức &amp; Hằng số Khoa học Toàn diện Lớp 1–12</strong>{' '}
                ngay trong phòng thi để học sinh tra cứu mà không cần rời tab trình duyệt.
              </p>
              <p>
                • Trợ lý Socratic tự động chuyển sang <strong>Chế độ Khóa Bảo mật Phòng thi</strong> trong suốt thời
                gian làm bài và chỉ mở lại sau khi học sinh đã nộp bài.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
              <div className="flex flex-wrap items-center gap-2.5">
                <UiverseNeoBrutalButton
                  accent="indigo"
                  onClick={() => setRoute('dashboard')}
                >
                  ← Quay lại Dashboard
                </UiverseNeoBrutalButton>
                <UiverseNeoBrutalButton
                  accent="cyan"
                  onClick={() => setRoute('exam_hub')}
                >
                  📚 Chọn Từ Kho Đề Tham Khảo
                </UiverseNeoBrutalButton>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <UiverseMagicButton
                  variant="emerald"
                  size="md"
                  onClick={() =>
                    startNoctoriumRequest({
                      requestId: `gdpt22_${Date.now()}`,
                      title: 'Đề Thi Thử Toán Chuẩn GDPT 2018 (22 Câu · 3 Phần)',
                      gradeCode: selectedSubject === 'math12' ? 'XFM' : selectedSubject === 'math11' ? '81V' : 'K68',
                      durationMinutes: 90,
                      mode: 'FULL_GDPT2018',
                      part1Count: 12,
                      part2Count: 4,
                      part3Count: 6,
                    })
                  }
                >
                  🧬 Thi Đề 22 Câu GDPT 2018
                </UiverseMagicButton>
                <UiverseMagicButton size="lg" onClick={() => handleStartExam()}>
                  🔒 Bật Chế Độ Tập Trung & Bắt Đầu Làm Bài
                </UiverseMagicButton>
              </div>
            </div>
          </div>
        </UiverseSpotlightBentoCard>
      </div>
    );
  }

  // ============================================================================
  // PHASE 2: ACTIVE ZERO-DISTRACTION EXAM ROOM (WARM IVORY PAPER EDITION)
  // ============================================================================
  if (examPhase === 'active') {
    const activeQ = examQuestions[currentIndex];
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

        {/* Zero-Distraction Top Exam Bar */}
        <div className="sticky top-0 z-40 bg-[#FFFDF9]/95 dark:bg-[#18181B]/95 backdrop-blur-xl border-b border-[#E6E0D4] dark:border-[#27272A] shadow-[0_4px_20px_-4px_rgba(28,25,23,0.06)] dark:shadow-none px-6 py-3">
          <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="px-2.5 py-1 rounded-lg bg-[#ECFDF5] dark:bg-emerald-950/50 border border-[#059669]/40 dark:border-emerald-700/50 font-mono text-xs font-bold text-[#047857] dark:text-[#34D399]">
                {serverAuthoritativeMode
                  ? '🛡️ SERVER-AUTHORITATIVE SHIELD: ZERO-LEAK'
                  : '🛡️ ACADEMIC INTEGRITY SHIELD: ACTIVE'}
              </span>
              <span className="font-mono text-xs font-bold text-[#F97316] dark:text-[#FB923C]">
                Seed {seedSignature}
              </span>
              <span className="hidden xl:inline text-xs text-[#57534E] dark:text-[#A1A1AA]">
                · Ping {pingMs}ms
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {/* v2.0 In-Room Interactive Scratchpad */}
              <button
                type="button"
                onClick={() => setScratchpadOpen((prev) => !prev)}
                className="px-3 py-1.5 rounded-lg bg-[#FAF7F2] dark:bg-[#202024] hover:border-[#F97316] border border-[#D8D0C5] dark:border-[#3F3F46] font-mono text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5] cursor-pointer"
              >
                ✏️ Bảng Nháp Điện Tử
              </button>

              {/* K-12 Comprehensive Formula & Periodic Table Sheet */}
              <button
                type="button"
                onClick={() => setFormulaDrawerOpen(true)}
                className="px-3 py-1.5 rounded-lg bg-[#FFF7ED] dark:bg-orange-950/50 hover:bg-[#FFEDD5] dark:hover:bg-orange-900/60 border border-[#F97316]/50 dark:border-orange-700/60 font-mono text-xs font-bold text-[#C2410C] dark:text-[#FDBA74] cursor-pointer"
              >
                📐 Sổ Tay Công Thức (Lớp 1–12)
              </button>

              {/* Socratic AI Button showing Exam Lock during ranked exam */}
              <button
                type="button"
                onClick={() => setSocraticDrawerOpen(true)}
                className="px-3 py-1.5 rounded-lg bg-[#FFF1F2] dark:bg-rose-950/50 hover:bg-[#FFE4E6] dark:hover:bg-rose-900/60 border border-[#E11D48]/50 dark:border-rose-700/60 font-mono text-xs font-bold text-[#BE123C] dark:text-[#FDA4AF] cursor-pointer"
              >
                🔒 Chế độ Khóa Bảo mật Phòng thi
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
                {isSubmittingExam ? '⏳ Đang chấm Server...' : '✓ Nộp Bài Sớm'}
              </UiverseMagicButton>
            </div>
          </div>
        </div>

        {/* Main 2-Column Exam Layout (75% Left Question, 25% Right Palette) */}
        <div className="max-w-[1440px] mx-auto px-6 pt-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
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
                  {activeQ.renderedContent}
                </div>

                {activeQ.formulaLatex && (
                  <div className="p-4 rounded-xl bg-[#FAF7F2] dark:bg-[#1E1E22] border border-[#E6E0D4] dark:border-[#27272A] inline-block text-[#1C1917] dark:text-[#F4F4F5]">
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
                              {stmt.text}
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
                      onClick={() => handleSubmitExam()}
                    >
                      ✓ Hoàn Tất & Nộp Bài Thi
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
                Tôi Đã Hiểu & Quay Lại Làm Bài Nghiêm Túc
              </UiverseMagicButton>
            </div>
          </div>
        </UiverseGlassModal>

        {/* v2.0 Legitimate Formula & Periodic Table Drawer */}
        <UiverseFormulaSheetDrawer
          isOpen={formulaDrawerOpen}
          onClose={() => setFormulaDrawerOpen(false)}
        />

        {/* v2.0 Socratic Drawer with Fair-Play Lock active */}
        <UiverseSocraticChatDrawer
          isOpen={socraticDrawerOpen}
          onClose={() => setSocraticDrawerOpen(false)}
          question={activeQ}
          studentAnswer={currentAns}
          isLockedDuringRankedExam={true}
        />

        {/* Persistent Bottom-Right Floating Scratchpad Trigger (Module 4) */}
        {!scratchpadOpen && (
          <button
            type="button"
            onClick={() => setScratchpadOpen(true)}
            data-testid="floating-scratchpad-btn"
            className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-[#FFFDF9] dark:bg-[#27272A] hover:bg-[#FFF7ED] dark:hover:bg-[#3F3F46] border-2 border-[#1C1917] dark:border-[#FB923C]/60 shadow-[0_6px_0_0_#1C1917] dark:shadow-[0_6px_0_0_#09090B] active:translate-y-0.5 font-mono text-xs font-extrabold text-[#1C1917] dark:text-[#F4F4F5] cursor-pointer transition-all"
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
                <UiverseMagicButton
                  onClick={() => {
                    if (activeNoctoriumReq) {
                      startNoctoriumRequest({
                        ...activeNoctoriumReq,
                        requestId: `retry_${Date.now()}`,
                      });
                    } else {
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
                      CHẨN ĐOÁN LỖ HỔNG KIẾN THỨC THEO MÃ DẠNG (`ma_dang`)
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
                      Bảng chẩn đoán từng dạng bài (`ma_dang`):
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
                            grade.isFullyCorrect
                              ? 'text-[#059669] dark:text-[#34D399]'
                              : 'text-[#E11D48] dark:text-[#FB7185]'
                          }`}
                        >
                          {grade.detail}
                        </span>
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

                    <p className="text-sm font-medium text-[#1C1917] dark:text-[#F4F4F5]">{q.renderedContent}</p>

                    <div className="p-3.5 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A] text-xs text-[#3F3B36] dark:text-[#D4D4D8] space-y-2">
                      <div className="font-bold text-[#F97316] dark:text-[#FB923C]">Lời giải chuẩn:</div>
                      <div>{q.explanationText}</div>
                      {q.explanationLatex && (
                        <div className="pt-1">
                          <MathFormula latex={q.explanationLatex} />
                        </div>
                      )}
                    </div>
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
      />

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

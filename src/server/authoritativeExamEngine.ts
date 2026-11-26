import crypto from 'crypto';
import {
  buildIsomorphicExamPacket,
  gradeQuestionInstance,
  evaluateAntiCheatTelemetry,
  calculateFairEloDelta,
} from '../utils/fairnessEngine';
import {
  generateNoctoriumIsomorphicPacket,
  gradeNoctoriumGdpt2018Exam,
  type NoctoriumGdptGradingReport,
} from '../utils/noctoriumBankEngine';
import type {
  ExamAttempt,
  GeneratedQuestionInstance,
  NoctoriumExamSessionRequest,
  Question,
  AntiCheatTimelineEvent,
} from '../types';

export interface StartExamSessionPayload {
  userId: string;
  userFullName?: string;
  userEmail?: string;
  userClass?: string;
  userRole?: 'STUDENT' | 'TEACHER' | 'SUPER_ADMIN';
  userElo?: number;
  userTrustScore?: number;
  userCalibrationMatches?: number;
  subjectId: string;
  durationMinutes: number;
  questionCount?: number;
  tournamentTitle?: string | null;
  noctoriumRequest?: NoctoriumExamSessionRequest | null;
}

export interface ServerExamSession {
  sessionId: string;
  seedSignature: string;
  userId: string;
  userFullName: string;
  userEmail: string;
  userClass: string;
  userRole: 'STUDENT' | 'TEACHER' | 'SUPER_ADMIN';
  userElo: number;
  userTrustScore: number;
  userCalibrationMatches: number;
  subjectId: string;
  examTitle: string;
  durationMinutes: number;
  isNoctoriumGdpt: boolean;
  /** Authoritative unstripped questions stored ONLY on server memory */
  authoritativeQuestions: GeneratedQuestionInstance[];
  startedAtMs: number;
  expiresAtMs: number;
  submitted: boolean;
  gradedResponse?: AuthoritativeGradeResponse;
}

export interface ClientSafeExamSessionResponse {
  sessionId: string;
  seedSignature: string;
  startedAt: string;
  expiresAt: string;
  durationMinutes: number;
  examTitle: string;
  questions: GeneratedQuestionInstance[];
}

export interface GradeAuthoritativePayload {
  sessionId: string;
  answers: Record<string, unknown>;
  timeSpentMsByQuestion?: Record<string, number>;
  flaggedQuestions?: string[];
  tabSwitchCount?: number;
  timelineEvents?: AntiCheatTimelineEvent[];
}

export interface PerQuestionGradeOutcome {
  instanceId: string;
  questionId: string;
  isFullyCorrect: boolean;
  earnedPoints: number;
  maxPoints: number;
  correctAnswerDisplay: string;
}

export interface AuthoritativeGradeResponse {
  sessionId: string;
  alreadySubmitted: boolean;
  attempt: ExamAttempt;
  gdptReport: NoctoriumGdptGradingReport;
  gradedQuestions: GeneratedQuestionInstance[];
  perQuestionResults: PerQuestionGradeOutcome[];
}

/**
 * Strips EVERY answer key, sealed hash, boolean correctness flag, trap note,
 * and explanation from a GeneratedQuestionInstance before sending to browser.
 * Ensures zero answer leakage during Ranked Exams.
 */
export function stripQuestionInstanceForClient(
  instance: GeneratedQuestionInstance
): GeneratedQuestionInstance {
  const sanitized: GeneratedQuestionInstance = {
    ...instance,
    generatedParams: { ...instance.generatedParams },
    generatedSigns: instance.generatedSigns ? { ...instance.generatedSigns } : undefined,
    // Expose only public (non-hidden) test cases to client sandbox preview
    testCases: instance.testCases
      ? instance.testCases.filter((tc) => !tc.isHidden)
      : undefined,
    explanationText: '',
  };

  if (instance.shuffledOptions) {
    sanitized.shuffledOptions = instance.shuffledOptions.map((opt) => ({
      label: opt.label,
      optionId: opt.optionId,
      text: opt.text,
      latex: opt.latex,
      // Explicitly omit correctness & trap explanation from client payload
      isCorrect: false,
    }));
  }

  if (instance.statements) {
    sanitized.statements = instance.statements.map((st) => ({
      id: st.id,
      text: st.text,
      latex: st.latex,
      // Explicitly mask truthiness & explanation on client payload
      isTrue: false,
    }));
  }

  // Guarantee stripped sensitive keys do not exist at all
  delete sanitized.correctOptionLabel;
  delete sanitized.expectedNumericAnswer;
  delete sanitized.sealedAnswer;
  delete sanitized.explanationLatex;

  return sanitized;
}

export function stripExamPacketForClient(
  instances: GeneratedQuestionInstance[]
): GeneratedQuestionInstance[] {
  return instances.map(stripQuestionInstanceForClient);
}

/**
 * Server-Authoritative Exam Engine.
 * Holds authoritative question keys exclusively on the server and grades
 * submissions per official GDPT 2018 weights (Phần I: 0.25đ, Phần II: 0.1/0.25/0.5/1.0đ, Phần III: 0.5đ).
 */
export class AuthoritativeExamSessionStore {
  private sessions = new Map<string, ServerExamSession>();
  private readonly sessionTtlMs: number;

  constructor(sessionTtlMs: number = 1000 * 60 * 60 * 3) {
    this.sessionTtlMs = sessionTtlMs;
  }

  private pruneExpired(): void {
    const now = Date.now();
    for (const [id, session] of this.sessions.entries()) {
      if (now - session.startedAtMs > this.sessionTtlMs) {
        this.sessions.delete(id);
      }
    }
  }

  public createSession(
    payload: StartExamSessionPayload,
    questionPool: Question[],
    subjectDisplayName?: string
  ): ClientSafeExamSessionResponse {
    this.pruneExpired();

    const sessionId = `exs_${crypto.randomBytes(8).toString('hex')}`;
    const seedSalt = `${payload.userId}_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    const isNoctoriumGdpt = Boolean(payload.noctoriumRequest);

    const packet = payload.noctoriumRequest
      ? generateNoctoriumIsomorphicPacket(payload.noctoriumRequest, questionPool, seedSalt)
      : buildIsomorphicExamPacket(
          questionPool,
          payload.subjectId,
          seedSalt,
          Math.max(1, Math.min(40, payload.questionCount ?? 5))
        );

    const durationMinutes = payload.noctoriumRequest?.durationMinutes || payload.durationMinutes || 15;
    const startedAtMs = Date.now();
    const expiresAtMs = startedAtMs + durationMinutes * 60 * 1000;
    const examTitle =
      payload.noctoriumRequest?.title ||
      payload.tournamentTitle ||
      `Đề Chuẩn Hóa ${durationMinutes} Phút: ${subjectDisplayName || payload.subjectId}`;

    const session: ServerExamSession = {
      sessionId,
      seedSignature: packet.seedSignature,
      userId: payload.userId,
      userFullName: payload.userFullName || 'Thí Sinh THPT',
      userEmail: payload.userEmail || 'student@deeplearning.edu.vn',
      userClass: payload.userClass || '10A1',
      userRole: payload.userRole || 'STUDENT',
      userElo: payload.userElo ?? 1200,
      userTrustScore: payload.userTrustScore ?? 100,
      userCalibrationMatches: payload.userCalibrationMatches ?? 0,
      subjectId: payload.subjectId,
      examTitle,
      durationMinutes,
      isNoctoriumGdpt,
      authoritativeQuestions: packet.questions,
      startedAtMs,
      expiresAtMs,
      submitted: false,
    };

    this.sessions.set(sessionId, session);

    return {
      sessionId,
      seedSignature: packet.seedSignature,
      startedAt: new Date(startedAtMs).toISOString(),
      expiresAt: new Date(expiresAtMs).toISOString(),
      durationMinutes,
      examTitle,
      questions: stripExamPacketForClient(packet.questions),
    };
  }

  public getSession(sessionId: string): ServerExamSession | undefined {
    return this.sessions.get(sessionId);
  }

  public gradeSessionAuthoritatively(
    payload: GradeAuthoritativePayload
  ): { success: true; data: AuthoritativeGradeResponse } | { success: false; error: string } {
    const session = this.sessions.get(payload.sessionId);
    if (!session) {
      return {
        success: false,
        error: `Phiên thi ${payload.sessionId} không tồn tại hoặc đã hết hạn trên máy chủ.`,
      };
    }

    // Idempotent protection against double-submit race conditions
    if (session.submitted && session.gradedResponse) {
      return {
        success: true,
        data: {
          ...session.gradedResponse,
          alreadySubmitted: true,
        },
      };
    }

    const answers = payload.answers || {};
    const timeSpent = payload.timeSpentMsByQuestion || {};
    const flagged = payload.flaggedQuestions || [];
    const tabSwitches = Math.max(0, Number(payload.tabSwitchCount || 0));

    // Grade every question independently on server using unstripped authoritative keys
    const correctMap: Record<string, boolean> = {};
    const perQuestionResults: PerQuestionGradeOutcome[] = [];

    for (const q of session.authoritativeQuestions) {
      const userAns = answers[q.instanceId];
      const res = gradeQuestionInstance(q, userAns);
      correctMap[q.instanceId] = res.isFullyCorrect;

      let maxPoints = 0.25;
      let earnedPoints = 0;
      if (q.questionType === 'MULTIPLE_CHOICE') {
        maxPoints = 0.25;
        earnedPoints = res.isFullyCorrect ? 0.25 : 0;
      } else if (q.questionType === 'TRUE_FALSE_CLUSTER') {
        maxPoints = 1.0;
        earnedPoints = res.earnedPoints; // 0, 0.1, 0.25, 0.5, 1.0
      } else if (q.questionType === 'SHORT_ANSWER') {
        maxPoints = 0.5;
        earnedPoints = res.isFullyCorrect ? 0.5 : 0;
      } else {
        maxPoints = 1.0;
        earnedPoints = res.earnedPoints;
      }

      const correctAnswerDisplay =
        q.expectedNumericAnswer !== undefined
          ? String(q.expectedNumericAnswer)
          : q.correctOptionLabel ||
            (q.statements
              ? q.statements.map((s) => `${s.id.toUpperCase()}:${s.isTrue ? 'Đ' : 'S'}`).join(' · ')
              : q.explanationText);

      perQuestionResults.push({
        instanceId: q.instanceId,
        questionId: q.questionId,
        isFullyCorrect: res.isFullyCorrect,
        earnedPoints: Number(earnedPoints.toFixed(2)),
        maxPoints,
        correctAnswerDisplay,
      });
    }

    // Official GDPT 2018 scoring breakdown (Phần I: 0.25đ, Phần II: 0.1/0.25/0.5/1.0đ, Phần III: 0.5đ)
    const gdptReport = gradeNoctoriumGdpt2018Exam(session.authoritativeQuestions, answers);
    const scoreScale10 = gdptReport.scoreScale10;

    const telemetry = evaluateAntiCheatTelemetry({
      currentTrustScore: session.userTrustScore,
      tabSwitchCount: tabSwitches,
      questions: session.authoritativeQuestions,
      timeSpentMsByQuestion: timeSpent,
      correctByQuestion: correctMap,
    });

    const isSandbox = session.userRole === 'SUPER_ADMIN';
    const eloOutcome = calculateFairEloDelta({
      playerElo: session.userElo,
      opponentElo: 1350,
      actualOutcome: scoreScale10 / 10,
      calibrationMatchesPlayed: session.userCalibrationMatches,
      integrityStatus: telemetry.integrityStatus,
      isSandbox,
    });

    const submittedAtIso = new Date().toISOString();
    const attempt: ExamAttempt = {
      id: `att_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
      userId: session.userId,
      userFullName: session.userFullName,
      userEmail: session.userEmail,
      userClass: session.userClass,
      subjectId: session.subjectId,
      examTitle: session.examTitle,
      examMode: session.durationMinutes <= 15 ? 'RANKED_15M' : 'RANKED_45M',
      seedSignature: session.seedSignature,
      questions: session.authoritativeQuestions,
      answers,
      timeSpentMsByQuestion: timeSpent,
      flaggedQuestions: flagged,
      startedAt: new Date(session.startedAtMs).toISOString(),
      expiresAt: new Date(session.expiresAtMs).toISOString(),
      submittedAt: submittedAtIso,
      scoreScale10,
      eloDelta: eloOutcome.eloDelta,
      xpEarned: telemetry.integrityStatus === 'INVALIDATED' ? 0 : Math.round(scoreScale10 * 12),
      tabSwitchCount: tabSwitches,
      fullscreenExitCount: tabSwitches > 0 ? 1 : 0,
      suspiciousSpeedCount: telemetry.suspiciousSpeedCount,
      integrityStatus: telemetry.integrityStatus,
      timelineEvents: [
        ...(payload.timelineEvents || []),
        {
          timestamp: new Date().toLocaleTimeString('vi-VN'),
          secondOffset: Math.max(0, Math.round((Date.now() - session.startedAtMs) / 1000)),
          eventType: 'SUBMITTED',
          questionIndex: session.authoritativeQuestions.length,
          detail: `Chấm điểm Server-Authoritative GDPT 2018 — Điểm: ${scoreScale10}/10 · Trạng thái: ${telemetry.integrityStatus}`,
          trustPenalty: 0,
        },
      ],
      isSandbox,
    };

    const response: AuthoritativeGradeResponse = {
      sessionId: session.sessionId,
      alreadySubmitted: false,
      attempt,
      gdptReport,
      gradedQuestions: session.authoritativeQuestions,
      perQuestionResults,
    };

    session.submitted = true;
    session.gradedResponse = response;

    return { success: true, data: response };
  }
}

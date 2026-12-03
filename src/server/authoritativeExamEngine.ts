import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { NextFunction, Request, Response } from 'express';
import {
  buildIsomorphicExamPacket,
  generateIsomorphicQuestion,
  gradeQuestionInstance,
  evaluateAntiCheatTelemetry,
  calculateFairEloDelta,
  registerNodePythonSandboxRunner,
} from '../utils/fairnessEngine';
import { executePythonBodyInNodeVm } from './pythonVmSandbox';

registerNodePythonSandboxRunner(executePythonBodyInNodeVm);
import {
  generateNoctoriumIsomorphicPacket,
  gradeNoctoriumGdpt2018Exam,
  SAMPLE_PDF_CATALOG,
  type NoctoriumGdptGradingReport,
} from '../utils/noctoriumBankEngine';
import type { SignedSessionPayload } from '../utils/securityCrypto';
import type { StorageAdapter } from '../../server/storage/StorageAdapter';
import type { RuntimeCacheAndBus } from '../../server/storage/redisRuntime';
import type {
  ExamAttempt,
  GeneratedQuestionInstance,
  NoctoriumExamSessionRequest,
  Question,
  AntiCheatTimelineEvent,
  SystemSettings,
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
  explicitQuestionIds?: string[];
  customExamTitle?: string;
  classroomId?: string;
  assignmentId?: string;
  examCode?: string;
  /** Grace window (30-60s) allowing delayed submissions on unstable school Wi-Fi */
  gracePeriodSeconds?: number;
  tournamentTitle?: string | null;
  noctoriumRequest?: NoctoriumExamSessionRequest | null;
  matrixConfig?: SystemSettings['matrixConfig'];
  tabSwitchConfig?: SystemSettings['tabSwitchConfig'];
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
  classroomId?: string;
  assignmentId?: string;
  examCode?: string;
  gracePeriodSeconds?: number;
  draftAnswers?: Record<string, unknown>;
  examTitle: string;
  durationMinutes: number;
  isNoctoriumGdpt: boolean;
  pdfUrl?: string;
  tabSwitchConfig?: SystemSettings['tabSwitchConfig'];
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
  submittedWithinGrace?: boolean;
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
  private runtimeBus?: RuntimeCacheAndBus;
  private storageAdapter?: StorageAdapter;

  constructor(sessionTtlMs: number = 1000 * 60 * 60 * 3) {
    this.sessionTtlMs = sessionTtlMs;
  }

  public attachExternalStores(deps: {
    runtimeBus?: RuntimeCacheAndBus;
    storageAdapter?: StorageAdapter;
  }): void {
    this.runtimeBus = deps.runtimeBus;
    this.storageAdapter = deps.storageAdapter;
  }

  private persistExternalSession(session: ServerExamSession): void {
    const ttlSeconds = Math.max(3600, session.durationMinutes * 60 + 7200);
    if (this.runtimeBus) {
      void this.runtimeBus
        .setJson(`exam:session:${session.sessionId}`, session, ttlSeconds)
        .catch(() => {});
    }
    if (this.storageAdapter) {
      const graceMs = session.expiresAtMs + (session.gracePeriodSeconds ?? 0) * 1000;
      void this.storageAdapter
        .saveExamSessionRecord({
          ...session,
          graceExpiresAtMs: graceMs,
        })
        .catch(() => {});
    }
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

    let packet: { seedSignature: string; questions: GeneratedQuestionInstance[] };
    if (payload.noctoriumRequest) {
      packet = generateNoctoriumIsomorphicPacket(payload.noctoriumRequest, questionPool, seedSalt);
    } else if (Array.isArray(payload.explicitQuestionIds) && payload.explicitQuestionIds.length > 0) {
      const byId = new Map(questionPool.map((q) => [q.id, q]));
      const matched = payload.explicitQuestionIds
        .map((qid) => byId.get(qid))
        .filter((q): q is Question => Boolean(q));
      if (matched.length > 0) {
        const instances = matched.map((q, idx) =>
          generateIsomorphicQuestion(q, `${seedSalt}_asg_${idx + 1}`)
        );
        packet = {
          seedSignature: payload.examCode ? `#${payload.examCode}` : `#EX-${seedSalt.slice(-6).toUpperCase()}`,
          questions: instances,
        };
      } else {
        packet = buildIsomorphicExamPacket(
          questionPool,
          payload.subjectId,
          seedSalt,
          Math.max(1, Math.min(40, payload.questionCount ?? 5)),
          payload.matrixConfig
        );
      }
    } else {
      packet = buildIsomorphicExamPacket(
        questionPool,
        payload.subjectId,
        seedSalt,
        Math.max(1, Math.min(40, payload.questionCount ?? 5)),
        payload.matrixConfig
      );
    }

    const rawDuration = payload.noctoriumRequest?.durationMinutes || payload.durationMinutes || 15;
    const durationMinutes = Math.max(1, Math.min(180, Math.round(Number(rawDuration) || 15)));
    const startedAtMs = Date.now();
    const expiresAtMs = startedAtMs + durationMinutes * 60 * 1000;
    const examTitle =
      payload.customExamTitle ||
      payload.noctoriumRequest?.title ||
      payload.tournamentTitle ||
      `Đề Chuẩn Hóa ${durationMinutes} Phút: ${subjectDisplayName || payload.subjectId}`;

    const session: ServerExamSession = {
      sessionId,
      seedSignature: packet.seedSignature,
      userId: payload.userId,
      userFullName: payload.userFullName || 'Thí Sinh THPT',
      userEmail: payload.userEmail || 'student@deeplearning.edu.vn',
      userClass: payload.userClass || 'Chưa vào lớp',
      userRole: payload.userRole || 'STUDENT',
      userElo: payload.userElo ?? 1200,
      userTrustScore: payload.userTrustScore ?? 100,
      userCalibrationMatches: payload.userCalibrationMatches ?? 0,
      subjectId: payload.subjectId,
      classroomId: payload.classroomId,
      assignmentId: payload.assignmentId,
      examCode: payload.examCode,
      gracePeriodSeconds:
        typeof payload.gracePeriodSeconds === 'number' && payload.gracePeriodSeconds > 0
          ? Math.min(120, Math.round(payload.gracePeriodSeconds))
          : 0,
      draftAnswers: {},
      examTitle,
      durationMinutes,
      isNoctoriumGdpt,
      pdfUrl:
        typeof payload.noctoriumRequest?.pdfUrl === 'string'
          ? payload.noctoriumRequest.pdfUrl
          : undefined,
      tabSwitchConfig: payload.tabSwitchConfig,
      authoritativeQuestions: packet.questions,
      startedAtMs,
      expiresAtMs,
      submitted: false,
    };

    this.sessions.set(sessionId, session);
    this.persistExternalSession(session);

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

  public hasActiveSessionForUser(userId: string): boolean {
    const now = Date.now();
    for (const session of this.sessions.values()) {
      if (session.userId !== userId || session.submitted) continue;
      const deadline = session.expiresAtMs + (session.gracePeriodSeconds || 0) * 1000;
      if (now <= deadline) return true;
    }
    return false;
  }

  public async resolveSessionAsync(sessionId: string): Promise<ServerExamSession | undefined> {
    const local = this.sessions.get(sessionId);
    if (local) return local;
    if (this.runtimeBus) {
      const fromCache = await this.runtimeBus.getJson<ServerExamSession>(
        `exam:session:${sessionId}`
      );
      if (fromCache) {
        this.sessions.set(sessionId, fromCache);
        return fromCache;
      }
    }
    if (this.storageAdapter) {
      const fromDb = await this.storageAdapter.getExamSessionRecord(sessionId);
      if (fromDb && typeof fromDb.sessionId === 'string') {
        const hydrated = fromDb as ServerExamSession;
        this.sessions.set(sessionId, hydrated);
        return hydrated;
      }
    }
    return undefined;
  }

  public async saveDraftAnswers(
    sessionId: string,
    answers: Record<string, unknown>
  ): Promise<boolean> {
    const session = await this.resolveSessionAsync(sessionId);
    if (!session || session.submitted) return false;
    session.draftAnswers = { ...(session.draftAnswers || {}), ...answers };
    this.persistExternalSession(session);
    return true;
  }

  public hasSubmittedSessionForPdf(userId: string, pdfBaseName: string): boolean {
    for (const session of this.sessions.values()) {
      if (session.userId === userId && session.submitted && session.pdfUrl) {
        if (path.basename(session.pdfUrl) === pdfBaseName) {
          return true;
        }
      }
    }
    return false;
  }

  public gradeSessionAuthoritatively(
    payload: GradeAuthoritativePayload
  ):
    | { success: true; data: AuthoritativeGradeResponse }
    | { success: false; status?: 400 | 404; error: string } {
    const session = this.sessions.get(payload.sessionId);
    if (!session) {
      return {
        success: false,
        status: 404,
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

    const nowMs = Date.now();
    const graceMs = Math.max(0, Number(session.gracePeriodSeconds ?? 0)) * 1000;
    const hardDeadlineMs = session.expiresAtMs + graceMs;
    if (nowMs > hardDeadlineMs) {
      return {
        success: false,
        status: 400,
        error: `Phiên thi ${payload.sessionId} đã quá hạn thời gian nộp bài trên máy chủ.`,
      };
    }
    const submittedWithinGrace = nowMs > session.expiresAtMs;

    const answers =
      payload.answers && Object.keys(payload.answers).length > 0
        ? payload.answers
        : session.draftAnswers || {};
    const validInstanceIds = new Set(session.authoritativeQuestions.map((q) => q.instanceId));
    const rawTimeSpent =
      payload.timeSpentMsByQuestion && typeof payload.timeSpentMsByQuestion === 'object'
        ? payload.timeSpentMsByQuestion
        : {};
    const timeSpent: Record<string, number> = {};
    let totalReportedTimeMs = 0;
    for (const [qId, rawMs] of Object.entries(rawTimeSpent)) {
      if (!validInstanceIds.has(qId)) continue;
      const ms = Number(rawMs);
      if (Number.isFinite(ms) && ms > 0) {
        const clampedMs = Math.min(session.durationMinutes * 60_000, Math.round(ms));
        timeSpent[qId] = clampedMs;
        totalReportedTimeMs += clampedMs;
      }
    }
    const serverElapsedMs = Math.max(1000, nowMs - session.startedAtMs);
    if (totalReportedTimeMs > serverElapsedMs * 2 + 5000 && totalReportedTimeMs > 0) {
      const scale = serverElapsedMs / totalReportedTimeMs;
      for (const qId of Object.keys(timeSpent)) {
        timeSpent[qId] = Math.max(1, Math.round(timeSpent[qId] * scale));
      }
    }

    const flagged = Array.isArray(payload.flaggedQuestions)
      ? payload.flaggedQuestions.filter((id) => typeof id === 'string' && validInstanceIds.has(id))
      : [];
    const tabSwitches = Math.max(
      0,
      Math.min(100, Math.round(Number(payload.tabSwitchCount || 0) || 0))
    );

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
      tabSwitchConfig: session.tabSwitchConfig,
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
      submittedWithinGrace,
      attempt,
      gdptReport,
      gradedQuestions: session.authoritativeQuestions,
      perQuestionResults,
    };

    session.submitted = true;
    session.gradedResponse = response;
    this.persistExternalSession(session);

    return { success: true, data: response };
  }

  public authorizeAnswerPdfAccess(
    sessionId: string,
    requester: { sub: string; role: string } | null | undefined,
    answerPdfDir: string = DEFAULT_ANSWER_PDF_DIR
  ):
    | { ok: true; status: 200; fileName: string; filePath: string; title: string }
    | { ok: false; status: 403 | 404; error: string } {
    const session = this.sessions.get(sessionId);
    if (!session) {
      return { ok: false, status: 404, error: 'Phiên thi không tồn tại hoặc đã hết hạn.' };
    }
    if (!requester || (session.userId !== requester.sub && requester.role !== 'SUPER_ADMIN')) {
      return { ok: false, status: 403, error: 'Không có quyền truy cập đáp án của phiên thi này.' };
    }
    if (!session.submitted) {
      return {
        ok: false,
        status: 403,
        error: 'Đáp án & lời giải chỉ được mở khóa sau khi bạn hoàn thành và nộp bài thi.',
      };
    }

    const catalogEntry = session.pdfUrl
      ? SAMPLE_PDF_CATALOG.find((entry) => entry.pdfUrl === session.pdfUrl)
      : undefined;
    if (!catalogEntry) {
      return { ok: false, status: 404, error: 'Bài thi này không có tài liệu PDF đáp án chi tiết.' };
    }

    const fileName = path.basename(catalogEntry.pdfUrl);
    const resolvedBase = path.resolve(answerPdfDir);
    const resolvedFile = path.resolve(resolvedBase, fileName);
    if (!resolvedFile.startsWith(resolvedBase + path.sep) || !fs.existsSync(resolvedFile)) {
      return { ok: false, status: 404, error: 'Không tìm thấy tệp PDF đáp án trên máy chủ.' };
    }

    return {
      ok: true,
      status: 200,
      fileName,
      filePath: resolvedFile,
      title: catalogEntry.title,
    };
  }
}

export const DEFAULT_ANSWER_PDF_DIR = path.resolve(process.cwd(), 'data', 'answer-pdfs');

export function blockPrivateDataMiddleware(
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  res.status(403).json({ error: 'Forbidden' });
}

export function createAnswerPdfHandler(
  store: AuthoritativeExamSessionStore,
  answerPdfDir: string = DEFAULT_ANSWER_PDF_DIR
) {
  return (req: Request, res: Response): void => {
    const authPayload = (req as Request & { sessionPayload?: SignedSessionPayload })
      .sessionPayload;
    const outcome = store.authorizeAnswerPdfAccess(
      req.params.sessionId,
      authPayload ? { sub: authPayload.sub, role: authPayload.role } : null,
      answerPdfDir
    );
    if (!outcome.ok) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
    res.setHeader('Content-Disposition', `inline; filename="${outcome.fileName}"`);
    res.sendFile(outcome.filePath);
  };
}

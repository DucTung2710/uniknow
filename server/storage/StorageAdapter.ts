import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { Pool, type PoolClient } from 'pg';
import { runPostgresMigrations } from './migrationRunner';
import type {
  AuditLogEntry,
  ClassroomAssignment,
  ClassroomGrade10,
  ExamAttempt,
  FairnessAppeal,
  FeedbackItem,
  Question,
  StudentHomeworkSubmission,
  Subject,
  SystemSettings,
  User,
} from '../../src/types';

export interface StorageAdapterOptions {
  databaseUrl?: string;
  strictProduction?: boolean;
  dataDir?: string;
}

export interface StorageAdapter {
  init(): Promise<void>;
  ping(): Promise<boolean>;
  getExplanationCache(questionId: string, selectedOption: string): Promise<string | null>;
  setExplanationCache(
    questionId: string,
    selectedOption: string,
    explanationMarkdown: string,
    modelName: string
  ): Promise<void>;
  saveExamSessionRecord(session: Record<string, any>): Promise<void>;
  getExamSessionRecord(sessionId: string): Promise<Record<string, any> | null>;
  persistVaultSnapshot(snapshot: Record<string, any>): Promise<void>;
  loadVaultSnapshot(): Promise<Record<string, any> | null>;
  close(): Promise<void>;
}

const VAULT_SNAPSHOT_KEY = 'server_vault';

function safeIsoTimestamp(value: unknown, fallback?: string): string | null {
  if (typeof value === 'string' && value.trim()) {
    const ms = Date.parse(value);
    if (!Number.isNaN(ms)) return new Date(ms).toISOString();
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    return new Date(value).toISOString();
  }
  return fallback ?? null;
}

function resolveSchemaSqlPath(): string {
  const currentDir = path.dirname(fileURLToPath(import.meta.url));
  const adjacent = path.resolve(currentDir, 'schema.sql');
  if (fs.existsSync(adjacent)) return adjacent;
  return path.resolve(process.cwd(), 'server', 'storage', 'schema.sql');
}

export class PostgresStorageAdapter implements StorageAdapter {
  private readonly pool: Pool;
  private initialized = false;
  private lastCollectionHashes = new Map<string, string>();

  private collectionChanged(key: string, payload: unknown, nextHashes: Map<string, string>): boolean {
    const hash = crypto.createHash('sha256').update(JSON.stringify(payload ?? null)).digest('hex');
    nextHashes.set(key, hash);
    return this.lastCollectionHashes.get(key) !== hash;
  }

  constructor(databaseUrl: string) {
    this.pool = new Pool({
      connectionString: databaseUrl,
    });
  }

  getPool(): Pool {
    return this.pool;
  }

  async init(): Promise<void> {
    if (this.initialized) return;
    await runPostgresMigrations(this.pool);
    this.initialized = true;
  }

  async ping(): Promise<boolean> {
    try {
      await this.pool.query('SELECT 1');
      return true;
    } catch {
      return false;
    }
  }

  async getExplanationCache(questionId: string, selectedOption: string): Promise<string | null> {
    const res = await this.pool.query<{ explanation_markdown: string }>(
      `SELECT explanation_markdown
       FROM ai_explanation_cache
       WHERE question_id = $1 AND selected_option = $2`,
      [questionId, selectedOption]
    );
    return res.rows[0]?.explanation_markdown ?? null;
  }

  async setExplanationCache(
    questionId: string,
    selectedOption: string,
    explanationMarkdown: string,
    modelName: string
  ): Promise<void> {
    await this.pool.query(
      `INSERT INTO ai_explanation_cache (
         question_id, selected_option, explanation_markdown, model_name, created_at, updated_at
       )
       VALUES ($1, $2, $3, $4, NOW(), NOW())
       ON CONFLICT (question_id, selected_option) DO UPDATE SET
         explanation_markdown = EXCLUDED.explanation_markdown,
         model_name = EXCLUDED.model_name,
         updated_at = NOW()`,
      [questionId, selectedOption, explanationMarkdown, modelName]
    );
  }

  async saveExamSessionRecord(session: Record<string, any>): Promise<void> {
    const sessionId = String(session.sessionId ?? session.id ?? '').trim();
    if (!sessionId) {
      throw new Error('saveExamSessionRecord requires session.sessionId or session.id');
    }

    const nowIso = new Date().toISOString();
    await this.pool.query(
      `INSERT INTO exam_sessions (
         session_id, user_id, subject_id, exam_mode, seed_signature, status,
         started_at, expires_at, grace_expires_at, submitted_at, payload, updated_at
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11::jsonb, NOW())
       ON CONFLICT (session_id) DO UPDATE SET
         user_id = EXCLUDED.user_id,
         subject_id = EXCLUDED.subject_id,
         exam_mode = EXCLUDED.exam_mode,
         seed_signature = EXCLUDED.seed_signature,
         status = EXCLUDED.status,
         started_at = EXCLUDED.started_at,
         expires_at = EXCLUDED.expires_at,
         grace_expires_at = EXCLUDED.grace_expires_at,
         submitted_at = EXCLUDED.submitted_at,
         payload = EXCLUDED.payload,
         updated_at = NOW()`,
      [
        sessionId,
        session.userId ?? null,
        session.subjectId ?? null,
        session.examMode ?? null,
        session.seedSignature ?? null,
        String(session.status ?? (session.submitted ? 'SUBMITTED' : 'ACTIVE')),
        safeIsoTimestamp(session.startedAtMs ?? session.startedAt, nowIso),
        safeIsoTimestamp(session.expiresAtMs ?? session.expiresAt),
        safeIsoTimestamp(
          session.graceExpiresAtMs ??
            session.graceExpiresAt ??
            (typeof session.expiresAtMs === 'number' && typeof session.gracePeriodSeconds === 'number'
              ? session.expiresAtMs + session.gracePeriodSeconds * 1000
              : undefined)
        ),
        safeIsoTimestamp(
          session.submittedAtMs ??
            session.submittedAt ??
            session.gradedResponse?.attempt?.submittedAt
        ),
        JSON.stringify(session),
      ]
    );
  }

  async getExamSessionRecord(sessionId: string): Promise<Record<string, any> | null> {
    const res = await this.pool.query<{ payload: Record<string, any> }>(
      `SELECT payload FROM exam_sessions WHERE session_id = $1`,
      [sessionId]
    );
    return res.rows[0]?.payload ?? null;
  }

  async persistVaultSnapshot(snapshot: Record<string, any>): Promise<void> {
    const client = await this.pool.connect();
    const nextHashes = new Map<string, string>();
    try {
      await client.query('BEGIN');
      await this.upsertNormalizedVault(client, snapshot, nextHashes);
      await client.query(
        `INSERT INTO kv_snapshots (key, payload, updated_at)
         VALUES ($1, $2::jsonb, NOW())
         ON CONFLICT (key) DO UPDATE SET
           payload = EXCLUDED.payload,
           updated_at = NOW()`,
        [VAULT_SNAPSHOT_KEY, JSON.stringify(snapshot)]
      );
      await client.query('COMMIT');
      this.lastCollectionHashes = nextHashes;
    } catch (error) {
      this.lastCollectionHashes.clear();
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async loadVaultSnapshot(): Promise<Record<string, any> | null> {
    const kvRes = await this.pool.query<{ payload: Record<string, any> }>(
      `SELECT payload FROM kv_snapshots WHERE key = $1`,
      [VAULT_SNAPSHOT_KEY]
    );
    if (kvRes.rows[0]?.payload) {
      return kvRes.rows[0].payload;
    }

    const [
      usersRes,
      subjectsRes,
      questionsRes,
      classroomsRes,
      membersRes,
      assignmentsRes,
      submissionsRes,
      attemptsRes,
      appealsRes,
      auditRes,
      feedbackRes,
      settingsRes,
    ] = await Promise.all([
      this.pool.query<{ payload: User }>('SELECT payload FROM users'),
      this.pool.query<{ payload: Subject }>('SELECT payload FROM subjects'),
      this.pool.query<{ payload: Question }>('SELECT payload FROM questions'),
      this.pool.query<{ payload: ClassroomGrade10 }>('SELECT payload FROM classrooms'),
      this.pool.query<{ classroom_id: string; payload: any }>(
        'SELECT classroom_id, payload FROM classroom_members'
      ),
      this.pool.query<{ classroom_id: string; payload: ClassroomAssignment }>(
        'SELECT classroom_id, payload FROM assignments'
      ),
      this.pool.query<{ assignment_id: string; payload: StudentHomeworkSubmission }>(
        'SELECT assignment_id, payload FROM submissions'
      ),
      this.pool.query<{ payload: ExamAttempt }>('SELECT payload FROM exam_attempts'),
      this.pool.query<{ payload: FairnessAppeal }>('SELECT payload FROM appeals'),
      this.pool.query<{ payload: AuditLogEntry }>('SELECT payload FROM audit_logs'),
      this.pool.query<{ payload: FeedbackItem }>('SELECT payload FROM feedback_items'),
      this.pool.query<{ payload: SystemSettings }>(
        `SELECT payload FROM system_settings WHERE id = 'default'`
      ),
    ]);

    const hasAnyData =
      usersRes.rows.length > 0 ||
      subjectsRes.rows.length > 0 ||
      questionsRes.rows.length > 0 ||
      classroomsRes.rows.length > 0 ||
      attemptsRes.rows.length > 0;

    if (!hasAnyData) return null;

    const submissionsByAssignment = new Map<string, StudentHomeworkSubmission[]>();
    for (const row of submissionsRes.rows) {
      const list = submissionsByAssignment.get(row.assignment_id) ?? [];
      list.push(row.payload);
      submissionsByAssignment.set(row.assignment_id, list);
    }

    const assignmentsByClassroom = new Map<string, ClassroomAssignment[]>();
    for (const row of assignmentsRes.rows) {
      const assignment = {
        ...row.payload,
        submissions:
          submissionsByAssignment.get(row.payload.id) ?? row.payload.submissions ?? [],
      };
      const list = assignmentsByClassroom.get(row.classroom_id) ?? [];
      list.push(assignment);
      assignmentsByClassroom.set(row.classroom_id, list);
    }

    const membersByClassroom = new Map<string, any[]>();
    for (const row of membersRes.rows) {
      const list = membersByClassroom.get(row.classroom_id) ?? [];
      list.push(row.payload);
      membersByClassroom.set(row.classroom_id, list);
    }

    const classrooms = classroomsRes.rows.map((r) => ({
      ...r.payload,
      students: membersByClassroom.get(r.payload.id) ?? r.payload.students ?? [],
      assignments: assignmentsByClassroom.get(r.payload.id) ?? r.payload.assignments ?? [],
    }));

    return {
      version: 2,
      updatedAt: new Date().toISOString(),
      users: usersRes.rows.map((r) => r.payload),
      classrooms,
      customQuestions: questionsRes.rows.map((r) => r.payload),
      deletedQuestionIds: [],
      subjects: subjectsRes.rows.map((r) => r.payload),
      flashcards: [],
      examAttempts: attemptsRes.rows.map((r) => r.payload),
      appeals: appealsRes.rows.map((r) => r.payload),
      auditLogs: auditRes.rows.map((r) => r.payload),
      liveTournaments: [],
      feedbackItems: feedbackRes.rows.map((r) => r.payload),
      teacherApplications: [],
      systemSettings: settingsRes.rows[0]?.payload,
    };
  }

  async close(): Promise<void> {
    await this.pool.end();
  }

  private async upsertNormalizedVault(
    client: PoolClient,
    snapshot: Record<string, any>,
    nextHashes: Map<string, string>
  ): Promise<void> {
    const nowIso = new Date().toISOString();
    const users = Array.isArray(snapshot.users) ? (snapshot.users as User[]) : [];
    const subjects = Array.isArray(snapshot.subjects) ? (snapshot.subjects as Subject[]) : [];
    const questions = Array.isArray(snapshot.customQuestions)
      ? (snapshot.customQuestions as Question[])
      : [];
    const classrooms = Array.isArray(snapshot.classrooms)
      ? (snapshot.classrooms as ClassroomGrade10[])
      : [];
    const examAttempts = Array.isArray(snapshot.examAttempts)
      ? (snapshot.examAttempts as ExamAttempt[])
      : [];
    const appeals = Array.isArray(snapshot.appeals)
      ? (snapshot.appeals as FairnessAppeal[])
      : [];
    const auditLogs = Array.isArray(snapshot.auditLogs)
      ? (snapshot.auditLogs as AuditLogEntry[])
      : [];
    const feedbackItems = Array.isArray(snapshot.feedbackItems)
      ? (snapshot.feedbackItems as FeedbackItem[])
      : [];

    if (this.collectionChanged('users', users, nextHashes)) for (const user of users) {
      await client.query(
        `INSERT INTO users (
           id, email, username, full_name, password_hash, role, grade, school_name, class_name,
           textbook_set, selected_subjects, elo_rating, xp_points, streak_days, trust_score,
           calibration_matches_played, is_ranked_eligible, is_active, is_banned, ban_reason,
           is_immutable_root, teacher_status, subject_mastery, elo_history, joined_classroom_codes,
           payload, created_at, updated_at
         )
         VALUES (
           $1, $2, $3, $4, $5, $6, $7, $8, $9,
           $10, $11::jsonb, $12, $13, $14, $15,
           $16, $17, $18, $19, $20,
           $21, $22, $23::jsonb, $24::jsonb, $25::jsonb,
           $26::jsonb, $27, NOW()
         )
         ON CONFLICT (id) DO UPDATE SET
           email = EXCLUDED.email,
           username = EXCLUDED.username,
           full_name = EXCLUDED.full_name,
           password_hash = EXCLUDED.password_hash,
           role = EXCLUDED.role,
           grade = EXCLUDED.grade,
           school_name = EXCLUDED.school_name,
           class_name = EXCLUDED.class_name,
           textbook_set = EXCLUDED.textbook_set,
           selected_subjects = EXCLUDED.selected_subjects,
           elo_rating = EXCLUDED.elo_rating,
           xp_points = EXCLUDED.xp_points,
           streak_days = EXCLUDED.streak_days,
           trust_score = EXCLUDED.trust_score,
           calibration_matches_played = EXCLUDED.calibration_matches_played,
           is_ranked_eligible = EXCLUDED.is_ranked_eligible,
           is_active = EXCLUDED.is_active,
           is_banned = EXCLUDED.is_banned,
           ban_reason = EXCLUDED.ban_reason,
           is_immutable_root = EXCLUDED.is_immutable_root,
           teacher_status = EXCLUDED.teacher_status,
           subject_mastery = EXCLUDED.subject_mastery,
           elo_history = EXCLUDED.elo_history,
           joined_classroom_codes = EXCLUDED.joined_classroom_codes,
           payload = EXCLUDED.payload,
           updated_at = NOW()`,
        [
          user.id,
          user.email,
          user.username,
          user.fullName,
          user.password ?? '',
          user.role,
          user.grade ?? 10,
          user.schoolName ?? '',
          user.className ?? '',
          user.textbookSet ?? 'KNTT',
          JSON.stringify(user.selectedSubjects ?? []),
          user.eloRating ?? 1000,
          user.xpPoints ?? 0,
          user.streakDays ?? 0,
          user.trustScore ?? 100,
          user.calibrationMatchesPlayed ?? 0,
          Boolean(user.isRankedEligible),
          user.isActive ?? true,
          Boolean(user.isBanned),
          user.banReason ?? null,
          Boolean(user.isImmutableRoot),
          user.teacherStatus ?? null,
          JSON.stringify(user.subjectMastery ?? {}),
          JSON.stringify(user.eloHistory ?? []),
          JSON.stringify(user.joinedClassroomCodes ?? []),
          JSON.stringify(user),
          safeIsoTimestamp(user.createdAt, nowIso),
        ]
      );
    }

    if (this.collectionChanged('subjects', subjects, nextHashes)) for (const subject of subjects) {
      await client.query(
        `INSERT INTO subjects (
           id, base_code, grade, name, short_name, accent_color, icon_name,
           is_mandatory, is_graduation_exam_subject, description, chapters, payload, updated_at
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11::jsonb, $12::jsonb, NOW())
         ON CONFLICT (id) DO UPDATE SET
           base_code = EXCLUDED.base_code,
           grade = EXCLUDED.grade,
           name = EXCLUDED.name,
           short_name = EXCLUDED.short_name,
           accent_color = EXCLUDED.accent_color,
           icon_name = EXCLUDED.icon_name,
           is_mandatory = EXCLUDED.is_mandatory,
           is_graduation_exam_subject = EXCLUDED.is_graduation_exam_subject,
           description = EXCLUDED.description,
           chapters = EXCLUDED.chapters,
           payload = EXCLUDED.payload,
           updated_at = NOW()`,
        [
          subject.id,
          subject.baseCode ?? null,
          subject.grade ?? null,
          subject.name,
          subject.shortName,
          subject.accentColor ?? '#2563eb',
          subject.iconName ?? 'BookOpen',
          Boolean(subject.isMandatory),
          Boolean(subject.isGraduationExamSubject),
          subject.description ?? '',
          JSON.stringify(subject.chapters ?? []),
          JSON.stringify(subject),
        ]
      );
    }

    if (this.collectionChanged('customQuestions', questions, nextHashes)) for (const q of questions) {
      await client.query(
        `INSERT INTO questions (
           id, subject_id, grade, chapter_number, topic_name, ma_dang, bai_hoc,
           question_type, difficulty_tier, estimated_seconds, textbook_set, is_parameterized,
           content_template, is_verified, created_by_teacher_id, is_system_locked,
           payload, updated_at
         )
         VALUES (
           $1, $2, $3, $4, $5, $6, $7,
           $8, $9, $10, $11, $12,
           $13, $14, $15, $16,
           $17::jsonb, NOW()
         )
         ON CONFLICT (id) DO UPDATE SET
           subject_id = EXCLUDED.subject_id,
           grade = EXCLUDED.grade,
           chapter_number = EXCLUDED.chapter_number,
           topic_name = EXCLUDED.topic_name,
           ma_dang = EXCLUDED.ma_dang,
           bai_hoc = EXCLUDED.bai_hoc,
           question_type = EXCLUDED.question_type,
           difficulty_tier = EXCLUDED.difficulty_tier,
           estimated_seconds = EXCLUDED.estimated_seconds,
           textbook_set = EXCLUDED.textbook_set,
           is_parameterized = EXCLUDED.is_parameterized,
           content_template = EXCLUDED.content_template,
           is_verified = EXCLUDED.is_verified,
           created_by_teacher_id = EXCLUDED.created_by_teacher_id,
           is_system_locked = EXCLUDED.is_system_locked,
           payload = EXCLUDED.payload,
           updated_at = NOW()`,
        [
          q.id,
          q.subjectId,
          q.grade ?? null,
          q.chapterNumber ?? 1,
          q.topicName ?? '',
          q.maDang ?? null,
          q.baiHoc ?? null,
          q.questionType,
          q.difficultyTier ?? 1,
          q.estimatedSeconds ?? 60,
          q.textbookSet ?? 'ALL',
          Boolean(q.isParameterized),
          q.contentTemplate ?? '',
          Boolean(q.isVerified),
          q.createdByTeacherId ?? null,
          Boolean(q.isSystemLocked),
          JSON.stringify(q),
        ]
      );
    }

    const seenExamCodes = new Set<string>();
    if (this.collectionChanged('classrooms', classrooms, nextHashes)) for (const classroom of classrooms) {
      await client.query(
        `INSERT INTO classrooms (
           id, invite_code, grade, class_name, school_name, academic_year, textbook_set,
           primary_subject_id, teacher_id, teacher_full_name, teacher_email,
           auto_approve_join_requests, payload, created_at, updated_at
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13::jsonb, $14, NOW())
         ON CONFLICT (id) DO UPDATE SET
           invite_code = EXCLUDED.invite_code,
           grade = EXCLUDED.grade,
           class_name = EXCLUDED.class_name,
           school_name = EXCLUDED.school_name,
           academic_year = EXCLUDED.academic_year,
           textbook_set = EXCLUDED.textbook_set,
           primary_subject_id = EXCLUDED.primary_subject_id,
           teacher_id = EXCLUDED.teacher_id,
           teacher_full_name = EXCLUDED.teacher_full_name,
           teacher_email = EXCLUDED.teacher_email,
           auto_approve_join_requests = EXCLUDED.auto_approve_join_requests,
           payload = EXCLUDED.payload,
           updated_at = NOW()`,
        [
          classroom.id,
          classroom.inviteCode,
          classroom.grade ?? null,
          classroom.className,
          classroom.schoolName ?? '',
          classroom.academicYear ?? '',
          classroom.textbookSet ?? 'KNTT',
          classroom.primarySubjectId,
          classroom.teacherId,
          classroom.teacherFullName ?? '',
          classroom.teacherEmail ?? '',
          Boolean(classroom.autoApproveJoinRequests),
          JSON.stringify(classroom),
          safeIsoTimestamp(classroom.createdAt, nowIso),
        ]
      );

      for (const member of classroom.students ?? []) {
        await client.query(
          `INSERT INTO classroom_members (
             classroom_id, user_id, username, full_name, email, group_team_name,
             roster_status, retake_tokens_granted, joined_at, payload
           )
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb)
           ON CONFLICT (classroom_id, user_id) DO UPDATE SET
             username = EXCLUDED.username,
             full_name = EXCLUDED.full_name,
             email = EXCLUDED.email,
             group_team_name = EXCLUDED.group_team_name,
             roster_status = EXCLUDED.roster_status,
             retake_tokens_granted = EXCLUDED.retake_tokens_granted,
             payload = EXCLUDED.payload`,
          [
            classroom.id,
            member.userId,
            member.username ?? '',
            member.fullName ?? '',
            member.email ?? '',
            member.groupTeamName ?? '',
            member.rosterStatus ?? 'ACTIVE',
            member.retakeTokensGranted ?? 0,
            safeIsoTimestamp(member.joinedAt, nowIso),
            JSON.stringify(member),
          ]
        );
      }

      for (const assignment of classroom.assignments ?? []) {
        const rawCode = assignment.examCode?.trim() || assignment.id;
        const examCode = seenExamCodes.has(rawCode) ? `${rawCode}-${assignment.id}` : rawCode;
        seenExamCodes.add(examCode);

        await client.query(
          `INSERT INTO assignments (
             id, classroom_id, exam_code, title, subject_id, chapter_number,
             delivery_mode, duration_minutes, due_date, allow_late_submission,
             strict_anti_cheat, is_published, payload, created_at, updated_at
           )
           VALUES (
             $1, $2, $3, $4, $5, $6,
             $7, $8, $9, $10,
             $11, $12, $13::jsonb, $14, NOW()
           )
           ON CONFLICT (id) DO UPDATE SET
             classroom_id = EXCLUDED.classroom_id,
             exam_code = EXCLUDED.exam_code,
             title = EXCLUDED.title,
             subject_id = EXCLUDED.subject_id,
             chapter_number = EXCLUDED.chapter_number,
             delivery_mode = EXCLUDED.delivery_mode,
             duration_minutes = EXCLUDED.duration_minutes,
             due_date = EXCLUDED.due_date,
             allow_late_submission = EXCLUDED.allow_late_submission,
             strict_anti_cheat = EXCLUDED.strict_anti_cheat,
             is_published = EXCLUDED.is_published,
             payload = EXCLUDED.payload,
             updated_at = NOW()`,
          [
            assignment.id,
            assignment.classroomId || classroom.id,
            examCode,
            assignment.title,
            assignment.subjectId,
            assignment.chapterNumber ?? 1,
            assignment.deliveryMode,
            assignment.durationMinutes ?? 0,
            safeIsoTimestamp(assignment.dueDate),
            Boolean(assignment.allowLateSubmission),
            Boolean(assignment.strictAntiCheat),
            Boolean(assignment.isPublished),
            JSON.stringify(assignment),
            safeIsoTimestamp(assignment.createdAt, nowIso),
          ]
        );

        for (const sub of assignment.submissions ?? []) {
          await client.query(
            `INSERT INTO submissions (
               id, assignment_id, classroom_id, student_user_id, student_full_name,
               student_email, submitted_at, is_late, seed_signature_used,
               integrity_status, grading_status, final_score_scale10,
               xp_bonus_awarded, payload
             )
             VALUES (
               $1, $2, $3, $4, $5,
               $6, $7, $8, $9,
               $10, $11, $12,
               $13, $14::jsonb
             )
             ON CONFLICT (id) DO UPDATE SET
               assignment_id = EXCLUDED.assignment_id,
               classroom_id = EXCLUDED.classroom_id,
               student_user_id = EXCLUDED.student_user_id,
               student_full_name = EXCLUDED.student_full_name,
               student_email = EXCLUDED.student_email,
               submitted_at = EXCLUDED.submitted_at,
               is_late = EXCLUDED.is_late,
               seed_signature_used = EXCLUDED.seed_signature_used,
               integrity_status = EXCLUDED.integrity_status,
               grading_status = EXCLUDED.grading_status,
               final_score_scale10 = EXCLUDED.final_score_scale10,
               xp_bonus_awarded = EXCLUDED.xp_bonus_awarded,
               payload = EXCLUDED.payload`,
            [
              sub.id,
              sub.assignmentId || assignment.id,
              sub.classroomId || classroom.id,
              sub.studentUserId,
              sub.studentFullName ?? '',
              sub.studentEmail ?? '',
              safeIsoTimestamp(sub.submittedAt, nowIso),
              Boolean(sub.isLate),
              sub.seedSignatureUsed ?? '',
              sub.integrityStatus ?? 'CLEAN',
              sub.gradingStatus ?? 'AUTO_GRADED',
              sub.finalScoreScale10 ?? 0,
              sub.xpBonusAwarded ?? 0,
              JSON.stringify(sub),
            ]
          );
        }
      }
    }

    if (this.collectionChanged('examAttempts', examAttempts, nextHashes)) for (const attempt of examAttempts) {
      await client.query(
        `INSERT INTO exam_attempts (
           id, user_id, user_email, subject_id, exam_title, exam_mode, seed_signature,
           started_at, expires_at, submitted_at, score_scale10, elo_delta, xp_earned,
           integrity_status, is_sandbox, payload
         )
         VALUES (
           $1, $2, $3, $4, $5, $6, $7,
           $8, $9, $10, $11, $12, $13,
           $14, $15, $16::jsonb
         )
         ON CONFLICT (id) DO UPDATE SET
           user_id = EXCLUDED.user_id,
           user_email = EXCLUDED.user_email,
           subject_id = EXCLUDED.subject_id,
           exam_title = EXCLUDED.exam_title,
           exam_mode = EXCLUDED.exam_mode,
           seed_signature = EXCLUDED.seed_signature,
           started_at = EXCLUDED.started_at,
           expires_at = EXCLUDED.expires_at,
           submitted_at = EXCLUDED.submitted_at,
           score_scale10 = EXCLUDED.score_scale10,
           elo_delta = EXCLUDED.elo_delta,
           xp_earned = EXCLUDED.xp_earned,
           integrity_status = EXCLUDED.integrity_status,
           is_sandbox = EXCLUDED.is_sandbox,
           payload = EXCLUDED.payload`,
        [
          attempt.id,
          attempt.userId,
          attempt.userEmail ?? '',
          attempt.subjectId,
          attempt.examTitle ?? '',
          attempt.examMode,
          attempt.seedSignature ?? '',
          safeIsoTimestamp(attempt.startedAt, nowIso),
          safeIsoTimestamp(attempt.expiresAt, nowIso),
          safeIsoTimestamp(attempt.submittedAt),
          attempt.scoreScale10 ?? 0,
          attempt.eloDelta ?? 0,
          attempt.xpEarned ?? 0,
          attempt.integrityStatus ?? 'CLEAN',
          Boolean(attempt.isSandbox),
          JSON.stringify(attempt),
        ]
      );
    }

    if (this.collectionChanged('appeals', appeals, nextHashes)) for (const appeal of appeals) {
      await client.query(
        `INSERT INTO appeals (
           id, user_id, user_email, attempt_id, question_id, appeal_type,
           student_reason, status, resolved_by, admin_response, elo_restored,
           payload, created_at
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12::jsonb, $13)
         ON CONFLICT (id) DO UPDATE SET
           status = EXCLUDED.status,
           resolved_by = EXCLUDED.resolved_by,
           admin_response = EXCLUDED.admin_response,
           elo_restored = EXCLUDED.elo_restored,
           payload = EXCLUDED.payload`,
        [
          appeal.id,
          appeal.userId,
          appeal.userEmail ?? '',
          appeal.attemptId ?? null,
          appeal.questionId ?? null,
          appeal.appealType,
          appeal.studentReason ?? '',
          appeal.status ?? 'PENDING',
          appeal.resolvedBy ?? null,
          appeal.adminResponse ?? null,
          appeal.eloRestored ?? null,
          JSON.stringify(appeal),
          safeIsoTimestamp(appeal.createdAt, nowIso),
        ]
      );
    }

    if (this.collectionChanged('auditLogs', auditLogs, nextHashes)) for (const log of auditLogs) {
      await client.query(
        `INSERT INTO audit_logs (
           id, actor_email, action_type, target_id, before_value, after_value, timestamp, payload
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb)
         ON CONFLICT (id) DO UPDATE SET
           actor_email = EXCLUDED.actor_email,
           action_type = EXCLUDED.action_type,
           target_id = EXCLUDED.target_id,
           before_value = EXCLUDED.before_value,
           after_value = EXCLUDED.after_value,
           timestamp = EXCLUDED.timestamp,
           payload = EXCLUDED.payload`,
        [
          log.id,
          log.actorEmail,
          log.actionType,
          log.targetId,
          log.beforeValue ?? '',
          log.afterValue ?? '',
          safeIsoTimestamp(log.timestamp, nowIso),
          JSON.stringify(log),
        ]
      );
    }

    if (this.collectionChanged('feedbackItems', feedbackItems, nextHashes)) for (const item of feedbackItems) {
      await client.query(
        `INSERT INTO feedback_items (
           id, author_id, author_name, category, subject_id, rating, mood_tag,
           title, content, status, is_pinned, payload, created_at
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12::jsonb, $13)
         ON CONFLICT (id) DO UPDATE SET
           status = EXCLUDED.status,
           is_pinned = EXCLUDED.is_pinned,
           payload = EXCLUDED.payload`,
        [
          item.id,
          item.authorId,
          item.authorName ?? '',
          item.category,
          item.subjectId ?? null,
          item.rating ?? 5,
          item.moodTag ?? 'NEUTRAL',
          item.title ?? '',
          item.content ?? '',
          item.status ?? 'NEW',
          Boolean(item.isPinned),
          JSON.stringify(item),
          safeIsoTimestamp(item.createdAt, nowIso),
        ]
      );
    }

    if (
      snapshot.systemSettings &&
      typeof snapshot.systemSettings === 'object' &&
      this.collectionChanged('systemSettings', snapshot.systemSettings, nextHashes)
    ) {
      const settings = snapshot.systemSettings as SystemSettings;
      await client.query(
        `INSERT INTO system_settings (
           id, maintenance_mode, default_exam_duration_minutes,
           default_exam_question_count, payload, updated_at, updated_by
         )
         VALUES ('default', $1, $2, $3, $4::jsonb, $5, $6)
         ON CONFLICT (id) DO UPDATE SET
           maintenance_mode = EXCLUDED.maintenance_mode,
           default_exam_duration_minutes = EXCLUDED.default_exam_duration_minutes,
           default_exam_question_count = EXCLUDED.default_exam_question_count,
           payload = EXCLUDED.payload,
           updated_at = EXCLUDED.updated_at,
           updated_by = EXCLUDED.updated_by`,
        [
          Boolean(settings.maintenanceMode),
          settings.defaultExamDurationMinutes ?? 15,
          settings.defaultExamQuestionCount ?? 5,
          JSON.stringify(settings),
          safeIsoTimestamp(settings.updatedAt, nowIso),
          settings.updatedBy ?? null,
        ]
      );
    }
  }
}

interface FileStorageState {
  explanationCache: Record<string, { explanationMarkdown: string; modelName: string }>;
  examSessions: Record<string, Record<string, any>>;
  vaultSnapshot: Record<string, any> | null;
}

export class MemoryOrFileStorageAdapter implements StorageAdapter {
  private readonly explanationCache = new Map<string, string>();
  private readonly examSessions = new Map<string, Record<string, any>>();
  private vaultSnapshot: Record<string, any> | null = null;
  private readonly stateFilePath: string | null;
  private closed = false;

  constructor(dataDir?: string) {
    this.stateFilePath = dataDir
      ? path.resolve(dataDir, 'storage-adapter-state.json')
      : null;
  }

  async init(): Promise<void> {
    if (!this.stateFilePath) return;
    await fs.promises.mkdir(path.dirname(this.stateFilePath), { recursive: true });
    if (!fs.existsSync(this.stateFilePath)) return;

    try {
      const raw = await fs.promises.readFile(this.stateFilePath, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<FileStorageState>;
      if (parsed.explanationCache) {
        for (const [k, v] of Object.entries(parsed.explanationCache)) {
          this.explanationCache.set(k, v.explanationMarkdown);
        }
      }
      if (parsed.examSessions) {
        for (const [k, v] of Object.entries(parsed.examSessions)) {
          this.examSessions.set(k, v);
        }
      }
      if (parsed.vaultSnapshot) {
        this.vaultSnapshot = parsed.vaultSnapshot;
      }
    } catch {
      // Ignore corrupt dev cache file and start clean
    }
  }

  async ping(): Promise<boolean> {
    return true;
  }

  async getExplanationCache(questionId: string, selectedOption: string): Promise<string | null> {
    return this.explanationCache.get(`${questionId}::${selectedOption}`) ?? null;
  }

  async setExplanationCache(
    questionId: string,
    selectedOption: string,
    explanationMarkdown: string,
    _modelName: string
  ): Promise<void> {
    this.explanationCache.set(`${questionId}::${selectedOption}`, explanationMarkdown);
    await this.flush();
  }

  async saveExamSessionRecord(session: Record<string, any>): Promise<void> {
    const sessionId = String(session.sessionId ?? session.id ?? '').trim();
    if (!sessionId) {
      throw new Error('saveExamSessionRecord requires session.sessionId or session.id');
    }
    this.examSessions.set(sessionId, structuredClone(session));
    await this.flush();
  }

  async getExamSessionRecord(sessionId: string): Promise<Record<string, any> | null> {
    const record = this.examSessions.get(sessionId);
    return record ? structuredClone(record) : null;
  }

  async persistVaultSnapshot(snapshot: Record<string, any>): Promise<void> {
    this.vaultSnapshot = structuredClone(snapshot);
    await this.flush();
  }

  async loadVaultSnapshot(): Promise<Record<string, any> | null> {
    return this.vaultSnapshot ? structuredClone(this.vaultSnapshot) : null;
  }

  async close(): Promise<void> {
    if (this.closed) return;
    this.flushSync();
    this.closed = true;
  }

  private async flush(): Promise<void> {
    this.flushSync();
  }

  private flushSync(): void {
    if (!this.stateFilePath || this.closed) return;
    try {
      const payload: FileStorageState = {
        explanationCache: Object.fromEntries(
          Array.from(this.explanationCache.entries()).map(([k, explanationMarkdown]) => [
            k,
            { explanationMarkdown, modelName: 'cached' },
          ])
        ),
        examSessions: Object.fromEntries(this.examSessions.entries()),
        vaultSnapshot: this.vaultSnapshot,
      };
      const dir = path.dirname(this.stateFilePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      const tmpPath = `${this.stateFilePath}.${process.pid}.${Date.now()}.tmp`;
      fs.writeFileSync(tmpPath, JSON.stringify(payload, null, 2), 'utf-8');
      fs.renameSync(tmpPath, this.stateFilePath);
    } catch {
      // Ignore write errors if temp directory was already cleaned up
    }
  }
}

export function createStorageAdapter(options?: StorageAdapterOptions): StorageAdapter {
  const databaseUrl = options?.databaseUrl?.trim();
  if (options?.strictProduction && !databaseUrl) {
    throw new Error(
      'DATABASE_URL is required when strictProduction is enabled on Production VPS.'
    );
  }

  if (databaseUrl) {
    return new PostgresStorageAdapter(databaseUrl);
  }

  return new MemoryOrFileStorageAdapter(options?.dataDir);
}

import { DEVELOPMENT_SEED_PASSWORDS } from './seedCredentials';
import { visibleFlashcards } from './teacherFlashcards';
import { isLabReportVisibleToUser } from './labReports';
import { MULTI_SUBJECT_QUESTIONS } from '../data/multiSubjectQuestions';
import crypto from 'crypto';
import {
  canManageClassroomSubject,
  canTeachClassroom,
  getClassAdmission,
  isActiveSuperAdmin,
  isClassroomHomeroomOwner,
  isVerifiedActiveTeacher,
} from './classAdmission';
import fs from 'fs';
import path from 'path';
import type { SignedSessionPayload } from '../utils/securityCrypto';
import {
  hashPasswordWithSalt,
  isPbkdf2PasswordHash,
  issueStatelessAccessJwt,
  verifyStatelessAccessJwt,
} from '../utils/securityCrypto';
import {
  hashPasswordAsync,
  isModernPasswordHash,
  verifyPasswordAsync,
} from './passwordCrypto';
import type { StorageAdapter } from '../../server/storage/StorageAdapter';
import type { RuntimeCacheAndBus } from '../../server/storage/redisRuntime';
import {
  calculateTabSwitchTrustPenalty,
  isTeacherVerifiedStatus,
  verifyPasswordCredential,
} from '../utils/fairnessEngine';
import { mergeQuestionBank } from '../utils/adminHelpers';
import {
  DEFAULT_SYSTEM_SETTINGS,
  type AuditLogEntry,
  type CanvaTeacherApplication,
  type ClassroomAssignment,
  type ClassroomGrade10,
  type ClientUser,
  type ExamAttempt,
  type FairnessAppeal,
  type FeedbackItem,
  type FlashcardItem,
  type IntegrityStatus,
  type LabCompletionReport,
  type LiveTournament,
  type Question,
  type StudentHomeworkSubmission,
  type Subject,
  type SystemSettings,
  type TeacherVerificationStatus,
  type User,
  type UserRole,
} from '../types';
import {
  SEED_APPEALS,
  SEED_AUDIT_LOGS,
  SEED_CLASSROOMS,
  SEED_EXAM_ATTEMPTS,
  SEED_FEEDBACK_ITEMS,
  SEED_FLASHCARDS,
  SEED_LIVE_TOURNAMENTS,
  SEED_QUESTIONS,
  SEED_SUBJECTS,
  SEED_TEACHER_APPLICATIONS,
  SEED_USERS,
} from '../data/seedData';
import { NOCTORIUM_MATH_QUESTIONS } from '../data/noctoriumMathQuestions';
import { MATH_CORE_PDF_QUESTIONS } from '../data/mathCoreQuestions';
import { GDPT2018_QUESTION_BANK } from '../data/gdpt2018QuestionBank';
import { GDPT2018_FLASHCARDS, upgradePlaceholderSubjects } from '../data/gdpt2018Curriculum';

export interface ServerAuthSessionRecord {
  userId: string;
  expiresAtMs: number;
  createdAt: string;
}

export interface ServerVaultData {
  version: number;
  updatedAt: string;
  users: User[];
  classrooms: ClassroomGrade10[];
  customQuestions: Question[];
  deletedQuestionIds: string[];
  subjects: Subject[];
  flashcards: FlashcardItem[];
  examAttempts: ExamAttempt[];
  appeals: FairnessAppeal[];
  auditLogs: AuditLogEntry[];
  liveTournaments: LiveTournament[];
  feedbackItems: FeedbackItem[];
  teacherApplications: CanvaTeacherApplication[];
  labReports?: LabCompletionReport[];
  systemSettings: SystemSettings;
  authSessions?: Record<string, ServerAuthSessionRecord>;
  revokedAfterSecByUser?: Record<string, number>;
}

export interface SanitizedVaultSnapshot {
  version: number;
  updatedAt: string;
  users: ClientUser[];
  classrooms: ClassroomGrade10[];
  customQuestions: Question[];
  deletedQuestionIds: string[];
  subjects: Subject[];
  flashcards: FlashcardItem[];
  examAttempts: ExamAttempt[];
  appeals: FairnessAppeal[];
  auditLogs: AuditLogEntry[];
  liveTournaments: LiveTournament[];
  feedbackItems: FeedbackItem[];
  teacherApplications: CanvaTeacherApplication[];
  labReports?: LabCompletionReport[];
  systemSettings: SystemSettings;
}

export interface ServerVaultOptions {
  filePath?: string;
}

const DEFAULT_VAULT_PATH = path.resolve(process.cwd(), 'data', 'server-vault.json');

export function stripUserPassword(user: User): ClientUser {
  const { password: _pwd, ...safe } = user;
  return structuredClone(safe);
}

/** Omit admin-only approval queue metadata so non-admin clients never see admin emails or notes. */
export function stripAdminQueueMeta(user: ClientUser): ClientUser {
  const {
    pendingAdminPromotion: _pending,
    adminQueueRequestedAt: _requestedAt,
    adminQueueRequestedBy: _requestedBy,
    adminQueueNote: _note,
    ...clean
  } = user;
  return clean;
}

const BOOTSTRAP_ANSWER_FIELDS = new Set([
  'answerFormula', 'correctShortAnswer', 'expectedNumericAnswer', 'correctOptionLabel',
  'sealedAnswer', 'isCorrect', 'isTrue', 'conditionExpression', 'explanationWhenTrue',
  'explanationWhenFalse', 'trapExplanation', 'explanationTemplate',
  'explanationLatexTemplate', 'testCases', 'testCaseTemplate', 'distractorRules',
]);

function redactBootstrapAnswers<T>(value: T): T {
  if (Array.isArray(value)) return value.map(redactBootstrapAnswers) as T;
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(Object.entries(value).flatMap(([key, item]) => {
    if (BOOTSTRAP_ANSWER_FIELDS.has(key)) return [];
    if (key === 'explanationText' || key === 'explanationLatex' || key === 'explanation') return [[key, '']];
    return [[key, redactBootstrapAnswers(item)]];
  })) as T;
}

function normalizeSystemSettings(raw?: Partial<SystemSettings> | null): SystemSettings {
  const m = raw?.matrixConfig;
  const t = raw?.tabSwitchConfig;
  const dur = raw?.defaultExamDurationMinutes;
  return {
    matrixConfig: {
      tier1Percent: Number.isFinite(Number(m?.tier1Percent))
        ? Math.max(0, Number(m!.tier1Percent))
        : DEFAULT_SYSTEM_SETTINGS.matrixConfig.tier1Percent,
      tier2Percent: Number.isFinite(Number(m?.tier2Percent))
        ? Math.max(0, Number(m!.tier2Percent))
        : DEFAULT_SYSTEM_SETTINGS.matrixConfig.tier2Percent,
      tier3Percent: Number.isFinite(Number(m?.tier3Percent))
        ? Math.max(0, Number(m!.tier3Percent))
        : DEFAULT_SYSTEM_SETTINGS.matrixConfig.tier3Percent,
      tier4Percent: Number.isFinite(Number(m?.tier4Percent))
        ? Math.max(0, Number(m!.tier4Percent))
        : DEFAULT_SYSTEM_SETTINGS.matrixConfig.tier4Percent,
    },
    defaultExamDurationMinutes:
      dur === 15 || dur === 45 || dur === 50 || dur === 90
        ? dur
        : DEFAULT_SYSTEM_SETTINGS.defaultExamDurationMinutes,
    defaultExamQuestionCount: Number.isFinite(Number(raw?.defaultExamQuestionCount))
      ? Math.max(1, Math.min(40, Math.round(Number(raw!.defaultExamQuestionCount))))
      : DEFAULT_SYSTEM_SETTINGS.defaultExamQuestionCount,
    tabSwitchConfig: {
      firstPenalty: Number.isFinite(Number(t?.firstPenalty))
        ? Math.max(0, Number(t!.firstPenalty))
        : DEFAULT_SYSTEM_SETTINGS.tabSwitchConfig.firstPenalty,
      secondPenalty: Number.isFinite(Number(t?.secondPenalty))
        ? Math.max(0, Number(t!.secondPenalty))
        : DEFAULT_SYSTEM_SETTINGS.tabSwitchConfig.secondPenalty,
      thirdPenalty: Number.isFinite(Number(t?.thirdPenalty))
        ? Math.max(0, Number(t!.thirdPenalty))
        : DEFAULT_SYSTEM_SETTINGS.tabSwitchConfig.thirdPenalty,
      autoSubmitThreshold: Number.isFinite(Number(t?.autoSubmitThreshold))
        ? Math.max(1, Math.min(10, Math.round(Number(t!.autoSubmitThreshold))))
        : DEFAULT_SYSTEM_SETTINGS.tabSwitchConfig.autoSubmitThreshold,
    },
    maintenanceMode: Boolean(raw?.maintenanceMode),
    maintenanceMessage:
      typeof raw?.maintenanceMessage === 'string' && raw.maintenanceMessage.trim()
        ? raw.maintenanceMessage.trim()
        : DEFAULT_SYSTEM_SETTINGS.maintenanceMessage,
    updatedAt: raw?.updatedAt,
    updatedBy: raw?.updatedBy,
  };
}

function createInitialVaultData(): ServerVaultData {
  return {
    version: 2,
    updatedAt: new Date().toISOString(),
    users: structuredClone(SEED_USERS).map(user => ({ ...user, password: hashPasswordWithSalt(process.env['SEED_PASSWORD_' + user.id.toUpperCase()] || (process.env.NODE_ENV !== 'production' ? DEVELOPMENT_SEED_PASSWORDS[user.id] : undefined) || crypto.randomUUID()) })),
    classrooms: structuredClone(SEED_CLASSROOMS),
    customQuestions: [],
    deletedQuestionIds: [],
    subjects: structuredClone(SEED_SUBJECTS),
    flashcards: structuredClone(GDPT2018_FLASHCARDS.length > 0 ? GDPT2018_FLASHCARDS : SEED_FLASHCARDS),
    examAttempts: structuredClone(SEED_EXAM_ATTEMPTS),
    appeals: structuredClone(SEED_APPEALS),
    auditLogs: structuredClone(SEED_AUDIT_LOGS),
    liveTournaments: structuredClone(SEED_LIVE_TOURNAMENTS),
    feedbackItems: structuredClone(SEED_FEEDBACK_ITEMS),
    teacherApplications: structuredClone(SEED_TEACHER_APPLICATIONS),
    labReports: [],
    systemSettings: structuredClone(DEFAULT_SYSTEM_SETTINGS),
    authSessions: {},
  };
}

const MAX_TEACHER_PROOF_DATA_URL_LENGTH = 2_500_000;
// Granted SUPER_ADMIN on verified Google sign-in only; password sign-up with these emails is blocked.
function getGoogleAdminEmails(): Set<string> {
  const raw = process.env.GOOGLE_ADMIN_EMAILS;
  const list =
    raw !== undefined
      ? raw
          .split(',')
          .map((e) => e.trim().toLowerCase())
          .filter(Boolean)
      : ['anhdz8741@gmail.com'];
  return new Set(list);
}
export const GOOGLE_ADMIN_EMAILS = getGoogleAdminEmails();
const isReservedAdminEmail = (email: string) =>
  email === 'fptcute@gmail.com' ||
  email === 'quantri.deeplearning@thpt-fpt.edu.vn' ||
  getGoogleAdminEmails().has(email);

function isAllowedProofImageDataUrl(value: string): boolean {
  return (
    value.length <= MAX_TEACHER_PROOF_DATA_URL_LENGTH &&
    /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(value)
  );
}

function inferGradeFromClassName(className: string | undefined, fallback: number = 10): number {
  const match = String(className || '').match(/(?:^|\D)(10|11|12)(?:\D|$)/);
  if (match) return Number(match[1]);
  return fallback === 11 || fallback === 12 ? fallback : 10;
}

/**
 * Atomic File-Backed Server Vault for Production Cross-Device Persistence.
 * Stores Users (with PBKDF2 password hashes), Classrooms, Assignments,
 * Student Submissions, Custom Questions, Subjects, Flashcards, Settings, and Logs.
 */
export class ServerVault {
  private readonly filePath: string;
  private data: ServerVaultData;
  private storageAdapter?: StorageAdapter;
  private runtimeBus?: RuntimeCacheAndBus;
  private isPostgresBacked = false;
  private pgSyncChain: Promise<void> = Promise.resolve();
  private pgPersistInFlight = false;
  private pgPersistDirty = false;
  private revokedAfterSecByUser = new Map<string, number>();
  private revokedSessions = new Map<string, number>();

  constructor(options?: ServerVaultOptions) {
    this.filePath = options?.filePath || DEFAULT_VAULT_PATH;
    this.data = this.loadFromDisk();
  }

  public async attachExternalBackends(deps: {
    storageAdapter?: StorageAdapter;
    runtimeBus?: RuntimeCacheAndBus;
    isPostgresBacked?: boolean;
  }): Promise<void> {
    this.storageAdapter = deps.storageAdapter;
    this.runtimeBus = deps.runtimeBus;
    this.isPostgresBacked = Boolean(deps.isPostgresBacked && deps.storageAdapter);

    if (this.isPostgresBacked && this.storageAdapter) {
      const remoteSnap = await this.storageAdapter.loadVaultSnapshot();
      if (remoteSnap && Array.isArray(remoteSnap.users) && remoteSnap.users.length > 0) {
        const seed = createInitialVaultData();
        const { users } = this.normalizeLoadedUsers(remoteSnap.users, seed.users);
        const rawSubjects =
          Array.isArray(remoteSnap.subjects) && remoteSnap.subjects.length > 0
            ? (remoteSnap.subjects as Subject[])
            : seed.subjects;
        const rawFlashcards =
          Array.isArray(remoteSnap.flashcards) && remoteSnap.flashcards.length > 0
            ? (remoteSnap.flashcards as FlashcardItem[])
            : seed.flashcards;
        this.data = {
          ...seed,
          ...(remoteSnap as Partial<ServerVaultData>),
          users,
          subjects: upgradePlaceholderSubjects(rawSubjects, seed.subjects),
          flashcards: rawFlashcards,
          systemSettings: normalizeSystemSettings(remoteSnap.systemSettings),
        };
        if (this.syncStudentClassProfiles(this.data)) {
          await this.storageAdapter.persistVaultSnapshot(this.data);
        }
      } else {
        await this.storageAdapter.persistVaultSnapshot(this.data);
      }
    }

    if (this.data.revokedAfterSecByUser && typeof this.data.revokedAfterSecByUser === 'object') {
      const minKeepSec = Math.floor(Date.now() / 1000) - 86_400;
      for (const [uid, cutoff] of Object.entries(this.data.revokedAfterSecByUser)) {
        if (typeof cutoff === 'number' && Number.isFinite(cutoff) && cutoff >= minKeepSec) {
          this.revokedAfterSecByUser.set(uid, cutoff);
        }
      }
    }

    if (this.runtimeBus) {
      for (const u of this.data.users) {
        if (u.isBanned) {
          await this.runtimeBus.setUserBanned(u.id, true);
        }
      }
      for (const [uid, cutoff] of this.revokedAfterSecByUser.entries()) {
        await this.runtimeBus.setUserRevokedBefore(uid, cutoff, 43_200);
      }
    }
  }

  private allocateUniqueFriendCode(extraUsed?: Set<string>): string {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const existing = new Set<string>(
      (this.data?.users || []).map((u) => (u.friendCode || '').toUpperCase()).filter(Boolean)
    );
    if (extraUsed) {
      for (const c of extraUsed) existing.add(c.toUpperCase());
    }
    for (let attempt = 0; attempt < 32; attempt++) {
      let suffix = '';
      for (let i = 0; i < 6; i++) {
        suffix += alphabet[crypto.randomInt(0, alphabet.length)];
      }
      const candidate = `UK-${suffix}`;
      if (!existing.has(candidate)) {
        extraUsed?.add(candidate);
        return candidate;
      }
    }
    const fallback = `UK-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    extraUsed?.add(fallback);
    return fallback;
  }

  private normalizeSchoolStudentCode(raw: unknown): string | undefined {
    if (typeof raw !== 'string') return undefined;
    const clean = raw.trim().replace(/\s+/g, '').toUpperCase();
    return clean ? clean.slice(0, 32) : undefined;
  }

  private normalizeLoadedUsers(rawUsers: unknown, seedUsers: User[]): { users: User[]; migrated: boolean } {
    let migrated = false;
    const usersById = new Map<string, User>();
    for (const u of seedUsers) usersById.set(u.id, u);

    if (Array.isArray(rawUsers)) {
      for (const raw of rawUsers) {
        if (!raw || typeof raw !== 'object') continue;
        const u = raw as User;
        if (!u.id || !u.email) continue;
        const normalizedStatus: TeacherVerificationStatus | undefined =
          (u as { teacherStatus?: string }).teacherStatus === 'VERIFIED'
            ? 'VERIFIED_EDUCATOR'
            : u.teacherStatus;
        let pwd = typeof u.password === 'string' ? u.password : '';
        if (pwd && !isPbkdf2PasswordHash(pwd)) {
          pwd = hashPasswordWithSalt(pwd);
          migrated = true;
        } else if (!pwd) {
          const seedMatch = usersById.get(u.id);
          pwd = seedMatch?.password || hashPasswordWithSalt(crypto.randomBytes(16).toString('hex'));
          migrated = true;
        }
        const merged: User = {
          ...u,
          password: pwd,
          teacherStatus: normalizedStatus,
          ...(u.isAlumni ? { isRankedEligible: false } : {}),
          ...(u.isImmutableRoot
            ? { role: 'SUPER_ADMIN', isImmutableRoot: true, isBanned: false, isRankedEligible: false }
            : {}),
        };
        usersById.set(u.id, merged);
      }
    }

    const usedCodes = new Set<string>();
    const allUsers = Array.from(usersById.values()).map((u) => {
      if (u.friendCode && !usedCodes.has(u.friendCode.toUpperCase())) {
        usedCodes.add(u.friendCode.toUpperCase());
        return u;
      }
      migrated = true;
      return { ...u, friendCode: this.allocateUniqueFriendCode(usedCodes) };
    });

    return { users: allUsers, migrated };
  }

  private loadFromDisk(): ServerVaultData {
    try {
      if (fs.existsSync(this.filePath)) {
        const raw = fs.readFileSync(this.filePath, 'utf-8');
        const parsed = JSON.parse(raw) as Partial<ServerVaultData>;
        const seed = createInitialVaultData();

        let { users, migrated } = this.normalizeLoadedUsers(parsed.users, seed.users);

        const classroomsById = new Map<string, ClassroomGrade10>();
        for (const c of seed.classrooms) classroomsById.set(c.id, c);
        if (Array.isArray(parsed.classrooms)) {
          for (const c of parsed.classrooms) {
            if (c && c.id) classroomsById.set(c.id, c);
          }
        }

        const subjectsById = new Map<string, Subject>();
        for (const s of seed.subjects) subjectsById.set(s.id, s);
        if (Array.isArray(parsed.subjects) && parsed.subjects.length > 0) {
          subjectsById.clear();
          for (const s of parsed.subjects) {
            if (s && s.id) subjectsById.set(s.id, s);
          }
        }

        const loaded: ServerVaultData = {
          version: Math.max(2, Number(parsed.version || 2)),
          updatedAt: parsed.updatedAt || new Date().toISOString(),
          users,
          classrooms: Array.from(classroomsById.values()),
          customQuestions: Array.isArray(parsed.customQuestions) ? parsed.customQuestions : [],
          deletedQuestionIds: Array.isArray(parsed.deletedQuestionIds)
            ? parsed.deletedQuestionIds.filter((id): id is string => typeof id === 'string')
            : [],
          subjects: upgradePlaceholderSubjects(Array.from(subjectsById.values()), seed.subjects),
          flashcards:
            Array.isArray(parsed.flashcards) && parsed.flashcards.length > 0
              ? parsed.flashcards
              : seed.flashcards,
          examAttempts: Array.isArray(parsed.examAttempts) ? parsed.examAttempts : seed.examAttempts,
          appeals: Array.isArray(parsed.appeals) ? parsed.appeals : seed.appeals,
          auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : seed.auditLogs,
          liveTournaments: Array.isArray(parsed.liveTournaments)
            ? parsed.liveTournaments
            : seed.liveTournaments,
          feedbackItems:
            Array.isArray(parsed.feedbackItems) && parsed.feedbackItems.length >= 10
              ? parsed.feedbackItems
              : [
                  ...(Array.isArray(parsed.feedbackItems) ? parsed.feedbackItems : []),
                  ...seed.feedbackItems,
                ],
          teacherApplications: Array.isArray(parsed.teacherApplications)
            ? parsed.teacherApplications
            : seed.teacherApplications,
          labReports: Array.isArray(parsed.labReports) ? parsed.labReports : [],
          systemSettings: normalizeSystemSettings(parsed.systemSettings),
          authSessions:
            parsed.authSessions && typeof parsed.authSessions === 'object'
              ? parsed.authSessions
              : {},
          revokedAfterSecByUser:
            parsed.revokedAfterSecByUser && typeof parsed.revokedAfterSecByUser === 'object'
              ? parsed.revokedAfterSecByUser
              : {},
        };
        if (loaded.revokedAfterSecByUser) {
          const minKeepSec = Math.floor(Date.now() / 1000) - 86_400;
          for (const [uid, cutoff] of Object.entries(loaded.revokedAfterSecByUser)) {
            if (typeof cutoff === 'number' && Number.isFinite(cutoff) && cutoff >= minKeepSec) {
              this.revokedAfterSecByUser.set(uid, cutoff);
            } else {
              delete loaded.revokedAfterSecByUser[uid];
              migrated = true;
            }
          }
        }
        if (this.syncStudentClassProfiles(loaded)) {
          migrated = true;
        }
        if (!Array.isArray(parsed.feedbackItems) || parsed.feedbackItems.length < 10) {
          migrated = true;
        }
        if (migrated) {
          this.persistToDisk(loaded);
        }
        return loaded;
      }
    } catch (err) {
      console.warn(
        '[ServerVault] Failed reading vault file, initializing clean seed vault:',
        err instanceof Error ? err.message : String(err)
      );
    }

    const initial = createInitialVaultData();
    this.persistToDisk(initial);
    return initial;
  }

  private syncStudentClassProfiles(target: ServerVaultData = this.data): boolean {
    let changed = false;
    const roomsByStudentId = new Map<string, ClassroomGrade10[]>();
    for (const room of target.classrooms || []) {
      if (!room || room.isArchived) continue;
      for (const stu of room.students || []) {
        if (!stu?.userId) continue;
        const list = roomsByStudentId.get(stu.userId) || [];
        list.push(room);
        roomsByStudentId.set(stu.userId, list);
      }
    }

    for (const u of target.users || []) {
      if (!u || u.role !== 'STUDENT') continue;
      const rooms = roomsByStudentId.get(u.id);
      if (rooms && rooms.length > 0) {
        const currentClass = (u.className || '').trim();
        const primaryRoom =
          rooms.find((r) => (r.className || '').trim() === currentClass) || rooms[0];
        const nextClass = (primaryRoom.className || '').trim();
        const nextGrade =
          primaryRoom.grade === 10 || primaryRoom.grade === 11 || primaryRoom.grade === 12
            ? primaryRoom.grade
            : inferGradeFromClassName(nextClass, u.grade);
        if (nextClass && u.className !== nextClass) {
          u.className = nextClass;
          changed = true;
        }
        if (u.grade !== nextGrade) {
          u.grade = nextGrade;
          changed = true;
        }
        const nextSchool = (primaryRoom.schoolName || '').trim();
        if (
          nextSchool &&
          (!u.schoolName?.trim() || u.schoolName.trim() === 'THPT Chuẩn Quốc Gia') &&
          u.schoolName !== nextSchool
        ) {
          u.schoolName = nextSchool;
          changed = true;
        }
      } else if (u.authProvider === 'GOOGLE' && u.className === '10A1') {
        u.className = 'Chưa vào lớp';
        changed = true;
      }
    }
    return changed;
  }

  private persistToDisk(target: ServerVaultData = this.data): void {
    try {
      const dir = path.dirname(this.filePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      target.updatedAt = new Date().toISOString();
      if (this.isPostgresBacked && this.storageAdapter) {
        const adapter = this.storageAdapter;
        this.pgPersistDirty = true;
        if (this.pgPersistInFlight) {
          return;
        }
        this.pgPersistInFlight = true;
        this.pgSyncChain = (async () => {
          try {
            while (this.pgPersistDirty) {
              this.pgPersistDirty = false;
              const snapClone = structuredClone(this.data);
              try {
                await adapter.persistVaultSnapshot(snapClone);
              } catch (err) {
                console.error(
                  '[ServerVault] PostgreSQL persist failed:',
                  err instanceof Error ? err.message : String(err)
                );
              }
            }
          } finally {
            this.pgPersistInFlight = false;
          }
        })();
        return;
      }
      const tmpPath = `${this.filePath}.${process.pid}.${Date.now()}.tmp`;
      fs.writeFileSync(tmpPath, JSON.stringify(target, null, 2), 'utf-8');
      fs.renameSync(tmpPath, this.filePath);
    } catch (err) {
      console.error(
        '[ServerVault] Atomic disk write failed:',
        err instanceof Error ? err.message : String(err)
      );
    }
  }

  /** Return full sanitized snapshot (never includes password hashes or auth session tokens). */
  public getSnapshot(includeAuditLogs: boolean = true): SanitizedVaultSnapshot {
    return structuredClone({
      version: this.data.version,
      updatedAt: this.data.updatedAt,
      users: this.data.users.map(stripUserPassword),
      classrooms: this.data.classrooms,
      customQuestions: this.data.customQuestions,
      deletedQuestionIds: this.data.deletedQuestionIds,
      subjects: this.data.subjects,
      flashcards: this.data.flashcards,
      examAttempts: this.data.examAttempts,
      appeals: this.data.appeals,
      auditLogs: includeAuditLogs ? this.data.auditLogs : [],
      liveTournaments: this.data.liveTournaments,
      feedbackItems: this.data.feedbackItems,
      teacherApplications: this.data.teacherApplications,
      systemSettings: this.data.systemSettings,
    });
  }

  /** Project bootstrap from the current stored identity, never from token role claims. */
  public getSnapshotForUser(identity: Pick<SignedSessionPayload, 'sub'>): SanitizedVaultSnapshot {
    const actor = this.data.users.find((user) => user.id === identity.sub);
    if (!actor || actor.isBanned || !actor.isActive) {
      throw new Error('Active user required for bootstrap');
    }
    if (actor.role === 'SUPER_ADMIN') return this.getSnapshot(true);

    const snapshot = this.getSnapshot(false);
    snapshot.flashcards = visibleFlashcards(snapshot.flashcards, actor, this.data.classrooms);
    const canTeach = isVerifiedActiveTeacher(actor);
    const homeroomClassrooms = new Set(
      this.data.classrooms.filter((room) => canTeach && isClassroomHomeroomOwner(actor, room)).map((room) => room.id)
    );
    const staffClassrooms = new Set(
      this.data.classrooms
        .filter((room) => canTeach && !homeroomClassrooms.has(room.id) && canTeachClassroom(actor, room))
        .map((room) => room.id)
    );
    const accessibleQuestionIds = new Set(this.getQuestionsForUser(actor).map(question => question.id));
    snapshot.users = snapshot.users
      .filter((user) => user.id === actor.id || !user.isAlumni)
      .map((user) => {
        if (user.id === actor.id) return stripAdminQueueMeta(user);
        // Only the public leaderboard identity and totals are shared across accounts.
        return {
          id: user.id,
          fullName: user.fullName,
          role: user.role,
          grade: user.grade,
          schoolName: user.schoolName,
          className: user.className,
          eloRating: user.eloRating,
          xpPoints: user.xpPoints,
          streakDays: user.streakDays,
        } as ClientUser;
      });
    snapshot.classrooms = snapshot.classrooms
      .filter((room) => homeroomClassrooms.has(room.id) || staffClassrooms.has(room.id) || room.students.some((student) => student.userId === actor.id) || room.pendingJoinStudentIds.includes(actor.id))
      .map((room) => {
        if (homeroomClassrooms.has(room.id)) return room;
        if (staffClassrooms.has(room.id)) {
          return {
            ...room,
            pendingJoinStudentIds: [],
            joinRequestSubmittedAt: {},
            students: room.students.map((student) => ({ ...student, teacherPrivateNote: '' })),
            assignments: room.assignments.filter((assignment) =>
              canManageClassroomSubject(actor, room, assignment.subjectId)
            ),
          };
        }
        const enrolled = !room.isArchived && room.students.some((student) => student.userId === actor.id);
        if (!enrolled) return {
          id: room.id, className: room.className, teacherId: room.teacherId,
          teacherFullName: room.teacherFullName, schoolName: room.schoolName,
          grade: room.grade, academicYear: room.academicYear, textbookSet: room.textbookSet,
          primarySubjectId: '', createdAt: room.createdAt, isArchived: room.isArchived,
          inviteCode: '', teacherEmail: '', announcementBanner: '', autoApproveJoinRequests: false,
          students: [], assignments: [],
          pendingJoinStudentIds: room.pendingJoinStudentIds.filter(id => id === actor.id),
          joinRequestSubmittedAt: room.joinRequestSubmittedAt?.[actor.id] ? { [actor.id]: room.joinRequestSubmittedAt[actor.id] } : {},
        };
        return {
          ...room,
          inviteCode: '',
          teacherEmail: '',
          announcementBanner: enrolled ? room.announcementBanner : '',
          pendingJoinStudentIds: room.pendingJoinStudentIds.filter((id) => id === actor.id),
          joinRequestSubmittedAt: room.joinRequestSubmittedAt?.[actor.id] ? {[actor.id]:room.joinRequestSubmittedAt[actor.id]} : {},
          students: room.students.filter((student) => student.userId === actor.id)
            .map((student) => ({ ...student, teacherPrivateNote: '' })),
          assignments: enrolled ? room.assignments.filter((assignment) => assignment.isPublished).map((assignment) => ({
            ...assignment,
            submissions: assignment.submissions.filter((submission) => submission.studentUserId === actor.id),
          })) : [],
        };
      });
    snapshot.customQuestions = snapshot.customQuestions.filter(question => accessibleQuestionIds.has(question.id)).map((question) =>
      canTeach && question.createdByTeacherId === actor.id ? question : redactBootstrapAnswers(question)
    );
    snapshot.examAttempts = snapshot.examAttempts
      .filter((attempt) => attempt.userId === actor.id)
      .map((attempt) => ({ ...attempt, questions: attempt.questions.map(redactBootstrapAnswers) }));
    snapshot.appeals = snapshot.appeals.filter((appeal) => appeal.userId === actor.id);
    snapshot.teacherApplications = snapshot.teacherApplications.filter((application) => application.teacherUserId === actor.id);
    snapshot.feedbackItems = snapshot.feedbackItems.filter((feedback) => feedback.authorId === actor.id);
    snapshot.liveTournaments = snapshot.liveTournaments.map((tournament) => ({
      ...tournament,
      liveLeaderboard: tournament.liveLeaderboard.filter((entry) => entry.userId === actor.id),
    }));
    if (
      (actor.role === 'STUDENT' && getClassAdmission(actor, this.data.classrooms).class_status !== 'approved') ||
      (actor.role === 'TEACHER' && !canTeach)
    ) {
      snapshot.customQuestions = [];
      snapshot.subjects = [];
      snapshot.flashcards = [];
      snapshot.examAttempts = [];
      snapshot.liveTournaments = [];
    }
    return snapshot;
  }

  public getUsers(): User[] {
    return structuredClone(this.data.users);
  }

  public getClientUsers(): ClientUser[] {
    return this.data.users.map(stripUserPassword);
  }

  public findUserById(userId: string): User | undefined {
    const found = this.data.users.find((u) => u.id === userId);
    return found ? structuredClone(found) : undefined;
  }

  public findUserByEmail(email: string): User | undefined {
    const clean = String(email || '').trim().toLowerCase();
    if (!clean) return undefined;
    const found = this.data.users.find((u) => u.email.toLowerCase() === clean);
    return found ? structuredClone(found) : undefined;
  }

  public getClassrooms(): ClassroomGrade10[] {
    return structuredClone(this.data.classrooms);
  }

  public getCustomQuestions(): Question[] {
    return structuredClone(this.data.customQuestions);
  }

  public getDeletedQuestionIds(): string[] {
    return [...this.data.deletedQuestionIds];
  }

  public getMergedQuestions(): Question[] {
    return mergeQuestionBank(
      [
        ...SEED_QUESTIONS,
        ...MULTI_SUBJECT_QUESTIONS,
        ...NOCTORIUM_MATH_QUESTIONS,
        ...MATH_CORE_PDF_QUESTIONS,
        ...GDPT2018_QUESTION_BANK,
      ],
      this.data.customQuestions,
      this.data.deletedQuestionIds
    );
  }

  public getQuestionsForUser(
    user: Pick<User, 'id' | 'role'> & Partial<Pick<User, 'teacherStatus' | 'isActive' | 'isBanned'>>
  ): Question[] {
    const questions = this.getMergedQuestions();
    if (user.role === 'SUPER_ADMIN') return questions;
    if (user.role === 'TEACHER' && !isVerifiedActiveTeacher(user)) return [];
    const assigned = new Set(this.data.classrooms
      .filter(room => !room.isArchived && (user.role === 'TEACHER' ? canTeachClassroom(user, room) : room.students.some(s => s.userId === user.id)))
      .flatMap(room => room.assignments.filter(a => user.role === 'TEACHER' || a.isPublished).flatMap(a => a.questionIds || [])));
    return questions.filter(question => !question.createdByTeacherId ||
      (user.role === 'TEACHER' && question.createdByTeacherId === user.id) || assigned.has(question.id));
  }

  public bulkImportUsersCsv(
    csvText: string,
    actorEmail: string
  ): {
    importedCount: number;
    skippedCount: number;
    errors: string[];
    users: ClientUser[];
  } {
    const lines = String(csvText || '')
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => Boolean(l));
    if (lines.length === 0) {
      return { importedCount: 0, skippedCount: 0, errors: ['File CSV rỗng.'], users: [] };
    }

    const headerCols = lines[0].split(',').map((h) => h.trim().toLowerCase());
    const hasHeader =
      headerCols.includes('username') ||
      headerCols.includes('email') ||
      headerCols.includes('fullname');
    const dataLines = hasHeader ? lines.slice(1) : lines;
    const colIdx = (name: string, fallbackIdx: number) => {
      const idx = headerCols.indexOf(name);
      return hasHeader && idx >= 0 ? idx : fallbackIdx;
    };

    const existingEmails = new Set(this.data.users.map((u) => u.email.toLowerCase()));
    const existingUsernames = new Set(this.data.users.map((u) => u.username.toLowerCase()));
    let importedCount = 0;
    let skippedCount = 0;
    const errors: string[] = [];
    const importedUsers: ClientUser[] = [];

    dataLines.forEach((rawLine, lineIdx) => {
      const cols = rawLine.split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
      const username = (cols[colIdx('username', 0)] || '').trim();
      const email = (cols[colIdx('email', 1)] || '').trim().toLowerCase();
      const fullName = (cols[colIdx('fullname', 2)] || username).trim();
      const rawRole = (cols[colIdx('role', 3)] || 'STUDENT').toUpperCase();
      const rawClassName = (cols[colIdx('classname', 5)] || '').trim();
      const rawGradeVal = Number(cols[colIdx('grade', 4)] || 0);
      const className =
        rawClassName || (rawRole === 'TEACHER' ? 'GV Bộ Môn' : 'Chưa vào lớp');
      const gradeNum =
        rawGradeVal === 10 || rawGradeVal === 11 || rawGradeVal === 12
          ? rawGradeVal
          : inferGradeFromClassName(rawClassName, 10);
      const schoolName = (cols[colIdx('schoolname', 6)] || 'THPT').trim();
      const rawPassword = (cols[colIdx('password', 7)] || 'Hocsinh123!').trim();
      const inviteCode = (cols[colIdx('invitecode', 8)] || '').trim().toUpperCase();
      const rawSchoolStudentCode =
        cols[colIdx('studentcode', 9)] || cols[colIdx('masohocsinh', 9)] || '';
      const schoolStudentCode = this.normalizeSchoolStudentCode(rawSchoolStudentCode);

      if (!username || !email || !email.includes('@')) {
        skippedCount++;
        errors.push(`Dòng ${lineIdx + 1}: thiếu username hoặc email hợp lệ.`);
        return;
      }
      if (existingEmails.has(email) || existingUsernames.has(username.toLowerCase())) {
        skippedCount++;
        return;
      }
      if (
        schoolStudentCode &&
        this.data.users.some((u) => (u.schoolStudentCode || '').toUpperCase() === schoolStudentCode)
      ) {
        skippedCount++;
        errors.push(`Dòng ${lineIdx + 1}: mã số học sinh ${schoolStudentCode} đã tồn tại.`);
        return;
      }

      const role: UserRole =
        rawRole === 'TEACHER' ? 'TEACHER' : 'STUDENT';
      const grade = gradeNum === 11 || gradeNum === 12 ? gradeNum : 10;
      const newUser: User = {
        id: `u_csv_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
        username,
        email,
        friendCode: this.allocateUniqueFriendCode(),
        ...(schoolStudentCode ? { schoolStudentCode } : {}),
        password: hashPasswordWithSalt(rawPassword),
        fullName,
        role,
        grade,
        schoolName,
        className,
        textbookSet: 'KNTT',
        selectedSubjects: [`math${grade}`],
        teacherStatus: role === 'TEACHER' ? 'VERIFIED_EDUCATOR' : undefined,
        eloRating: 1200,
        xpPoints: 0,
        streakDays: 0,
        trustScore: 100,
        calibrationMatchesPlayed: 0,
        isRankedEligible: role === 'STUDENT',
        isActive: true,
        isImmutableRoot: false,
        authProvider: 'PASSWORD',
        createdAt: new Date().toISOString(),
        subjectMastery: {},
        eloHistory: [{ date: new Date().toISOString().slice(0, 10), elo: 1200, label: 'Khởi tạo CSV' }],
      };

      this.data.users.push(newUser);
      existingEmails.add(email);
      existingUsernames.add(username.toLowerCase());
      importedUsers.push(stripUserPassword(newUser));
      importedCount++;

      if (inviteCode && role === 'STUDENT') {
        const cls = this.data.classrooms.find(
          (c) => (c.inviteCode || '').trim().toUpperCase() === inviteCode
        );
        if (cls && !(cls.students || []).some((s) => s.userId === newUser.id)) {
          cls.students.push({
            userId: newUser.id,
            username: newUser.username,
            fullName: newUser.fullName,
            email: newUser.email,
            groupTeamName: 'Tổ 1',
            eloRating: 1200,
            xpPoints: 0,
            streakDays: 0,
            trustScore: 100,
            rosterStatus: 'ACTIVE',
            assignmentsSubmitted: 0,
            assignmentsTotal: (cls.assignments || []).length,
            averageClassScore10: 0,
            teacherPrivateNote: 'Nhập từ danh sách CSV trường.',
            retakeTokensGranted: 0,
            joinedAt: new Date().toISOString().slice(0, 10),
          });
        }
      }
    });

    if (importedCount > 0) {
      this.syncStudentClassProfiles();
      this.appendAuditLog({
        actorEmail,
        actionType: 'ADMIN_BULK_IMPORT_USERS',
        targetId: 'csv_import',
        beforeValue: '0',
        afterValue: `${importedCount} tài khoản`,
      });
      this.persistToDisk();
    }

    return { importedCount, skippedCount, errors, users: importedUsers };
  }

  public getSubjects(): Subject[] {
    return structuredClone(this.data.subjects);
  }

  public getFlashcards(): FlashcardItem[] {
    return structuredClone(this.data.flashcards);
  }

  public getExamAttempts(): ExamAttempt[] {
    return structuredClone(this.data.examAttempts);
  }

  public getAppeals(): FairnessAppeal[] {
    return structuredClone(this.data.appeals);
  }

  public getAuditLogs(): AuditLogEntry[] {
    return structuredClone(this.data.auditLogs);
  }

  public getLiveTournaments(): LiveTournament[] {
    return structuredClone(this.data.liveTournaments);
  }

  public getFeedbackItems(): FeedbackItem[] {
    return structuredClone(this.data.feedbackItems);
  }

  public getTeacherApplications(): CanvaTeacherApplication[] {
    return structuredClone(this.data.teacherApplications);
  }

  public getSystemSettings(): SystemSettings {
    return structuredClone(this.data.systemSettings);
  }

  public appendAuditLog(entry: {
    actorEmail: string;
    actionType: string;
    targetId: string;
    beforeValue: string;
    afterValue: string;
    id?: string;
    timestamp?: string;
  }): AuditLogEntry {
    const record: AuditLogEntry = {
      id: entry.id || `aud_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
      actorEmail: entry.actorEmail,
      actionType: entry.actionType,
      targetId: entry.targetId,
      beforeValue: entry.beforeValue,
      afterValue: entry.afterValue,
      timestamp: entry.timestamp || new Date().toISOString(),
    };
    this.data.auditLogs.unshift(record);
    if (this.data.auditLogs.length > 1000) {
      this.data.auditLogs = this.data.auditLogs.slice(0, 1000);
    }
    this.persistToDisk();
    return structuredClone(record);
  }

  // ============================================================================
  // SERVER-SIDE OPAQUE AUTH SESSIONS & CREDENTIAL LIFECYCLE
  // ============================================================================
  private pruneExpiredSessions(nowMs: number = Date.now()): void {
    const sessions = this.data.authSessions || {};
    for (const [tok, meta] of Object.entries(sessions)) {
      if (!meta || meta.expiresAtMs < nowMs) {
        delete sessions[tok];
      }
    }
    this.data.authSessions = sessions;
  }

  public createAuthSession(userId: string, ttlSeconds?: number): string {
    const user = this.data.users.find((u) => u.id === userId);
    if (user) {
      // Stateless 8-12h JWT (default 10h) -> zero DB/disk write on 1,500 simultaneous logins
      const effectiveTtl =
        typeof ttlSeconds === 'number' && ttlSeconds > 0 && ttlSeconds <= 12 * 3600
          ? ttlSeconds
          : undefined;
      return issueStatelessAccessJwt(
        { sub: user.id, email: user.email, role: user.role },
        effectiveTtl
      ).token;
    }
    this.pruneExpiredSessions();
    const token = `dl_srv_${crypto.randomBytes(24).toString('hex')}`;
    const sessions = this.data.authSessions || {};
    sessions[token] = {
      userId,
      expiresAtMs: Date.now() + (ttlSeconds || 36000) * 1000,
      createdAt: new Date().toISOString(),
    };
    this.data.authSessions = sessions;
    this.persistToDisk();
    return token;
  }

  public revokeUserAuthSessions(userId: string): void {
    const cutoff = Math.floor(Date.now() / 1000) + 1;
    this.revokedAfterSecByUser.set(userId, cutoff);
    const minKeepSec = cutoff - 86_400;
    const nextMap: Record<string, number> = {};
    for (const [uid, ts] of this.revokedAfterSecByUser.entries()) {
      if (ts >= minKeepSec) nextMap[uid] = ts;
      else this.revokedAfterSecByUser.delete(uid);
    }
    this.data.revokedAfterSecByUser = nextMap;

    const targetUser = this.data.users.find((u) => u.id === userId);
    if (this.runtimeBus) {
      void this.runtimeBus.setUserBanned(userId, Boolean(targetUser?.isBanned));
      void this.runtimeBus.setUserRevokedBefore(userId, cutoff, 43_200);
    }
    const sessions = this.data.authSessions || {};
    for (const [tok, meta] of Object.entries(sessions)) {
      if (meta?.userId === userId) {
        delete sessions[tok];
      }
    }
    this.data.authSessions = sessions;
    this.persistToDisk();
  }

  public verifyOpaqueAuthToken(
    token: string | undefined | null
  ): { valid: boolean; user?: User; reason?: string } {
    if (!token || typeof token !== 'string') {
      return { valid: false, reason: 'MISSING_TOKEN' };
    }
    for (const [key, expires] of this.revokedSessions) if (expires <= Date.now()) this.revokedSessions.delete(key);
    if (this.revokedSessions.has(token)) return { valid: false, reason: 'INVALID_SESSION' };
    if (token.includes('.')) {
      const jwtRes = verifyStatelessAccessJwt(token);
      if (!jwtRes.valid || !jwtRes.payload) {
        return {
          valid: false,
          reason: jwtRes.reason === 'EXPIRED' ? 'SESSION_EXPIRED' : 'INVALID_SESSION',
        };
      }
      const revokedCutoff = this.revokedAfterSecByUser.get(jwtRes.payload.sub);
      if (revokedCutoff !== undefined && jwtRes.payload.iat < revokedCutoff) {
        return { valid: false, reason: 'INVALID_SESSION' };
      }
      const user = this.data.users.find((u) => u.id === jwtRes.payload!.sub);
      if (!user || !user.isActive) {
        return { valid: false, reason: 'USER_NOT_FOUND' };
      }
      if (user.isBanned) {
        return { valid: false, user: structuredClone(user), reason: 'USER_BANNED' };
      }
      return { valid: true, user: structuredClone(user) };
    }
    const sessions = this.data.authSessions || {};
    const record = sessions[token];
    if (!record) {
      return { valid: false, reason: 'INVALID_SESSION' };
    }
    if (record.expiresAtMs < Date.now()) {
      delete sessions[token];
      this.persistToDisk();
      return { valid: false, reason: 'SESSION_EXPIRED' };
    }
    const user = this.data.users.find((u) => u.id === record.userId);
    if (!user || !user.isActive) {
      return { valid: false, reason: 'USER_NOT_FOUND' };
    }
    if (user.isBanned) {
      return { valid: false, user: structuredClone(user), reason: 'USER_BANNED' };
    }
    return { valid: true, user: structuredClone(user) };
  }

  public async verifyAuthTokenAsync(token: string | undefined | null) {
    const result = this.verifyOpaqueAuthToken(token);
    if (!result.valid || !token || !this.runtimeBus) return result;
    const jwt = verifyStatelessAccessJwt(token);
    if (jwt.valid && jwt.payload) {
      const sharedCutoff = await this.runtimeBus.getUserRevokedBefore(jwt.payload.sub);
      if (sharedCutoff !== null && jwt.payload.iat < sharedCutoff) {
        const local = this.revokedAfterSecByUser.get(jwt.payload.sub) ?? 0;
        this.revokedAfterSecByUser.set(jwt.payload.sub, Math.max(local, sharedCutoff));
        return { valid: false, reason: 'INVALID_SESSION' };
      }
      if (await this.runtimeBus.isJtiRevoked(jwt.payload.jti)) {
        return { valid: false, reason: 'INVALID_SESSION' };
      }
    }
    if (result.user && await this.runtimeBus.isUserBanned(result.user.id)) {
      return { valid: false, user: result.user, reason: 'USER_BANNED' };
    }
    return result;
  }

  public async revokeAuthToken(token: string | undefined) {
    if (!token) return;
    const jwt = verifyStatelessAccessJwt(token);
    if (jwt.valid && jwt.payload) {
      this.revokedSessions.set(token, jwt.payload.exp * 1000);
      await this.runtimeBus?.revokeJti(jwt.payload.jti, Math.max(1, jwt.payload.exp - Math.floor(Date.now() / 1000)));
    } else if (this.data.authSessions?.[token]) {
      delete this.data.authSessions[token];
      this.persistToDisk();
    }
  }

  public authenticateWithPassword(
    identifier: string,
    password: string
  ):
    | { ok: true; user: ClientUser; token: string }
    | { ok: false; status: number; error: string; isBanned?: boolean; bannedUser?: ClientUser } {
    const cleanId = identifier.trim().toLowerCase();
    const user = this.data.users.find(
      (u) => u.email.toLowerCase() === cleanId || u.username.toLowerCase() === cleanId
    );
    if (!user || !verifyPasswordCredential(password, user.password)) {
      return {
        ok: false,
        status: 401,
        error: 'Thông tin Email/Username hoặc Mật khẩu không chính xác.',
      };
    }

    if (!isPbkdf2PasswordHash(user.password)) {
      user.password = hashPasswordWithSalt(password);
      this.persistToDisk();
    }

    if (user.isBanned) {
      return {
        ok: false,
        status: 403,
        isBanned: true,
        bannedUser: stripUserPassword(user),
        error: user.banReason || 'Tài khoản đã bị khóa do vi phạm Quy tắc Công bằng.',
      };
    }

    const token = this.createAuthSession(user.id);
    const safeUser = stripUserPassword(user);
    return { ok: true, user: user.role === 'SUPER_ADMIN' ? safeUser : stripAdminQueueMeta(safeUser), token };
  }

  public async flushPersistence(): Promise<void> {
    await this.pgSyncChain;
  }

  public async authenticateWithPasswordAsync(
    identifier: string,
    password: string
  ): Promise<
    | { ok: true; user: ClientUser; token: string }
    | { ok: false; status: number; error: string; isBanned?: boolean; bannedUser?: ClientUser }
  > {
    const cleanId = identifier.trim().toLowerCase();
    const user = this.data.users.find(
      (u) => u.email.toLowerCase() === cleanId || u.username.toLowerCase() === cleanId
    );
    if (!user) {
      return {
        ok: false,
        status: 401,
        error: 'Thông tin Email/Username hoặc Mật khẩu không chính xác.',
      };
    }

    const check = await verifyPasswordAsync(password, user.password);
    if (!check.valid) {
      return {
        ok: false,
        status: 401,
        error: 'Thông tin Email/Username hoặc Mật khẩu không chính xác.',
      };
    }

    if (check.needsRehash && !isModernPasswordHash(user.password)) {
      user.password = await hashPasswordAsync(password);
      this.persistToDisk();
    }

    if (user.isBanned) {
      return {
        ok: false,
        status: 403,
        isBanned: true,
        bannedUser: stripAdminQueueMeta(stripUserPassword(user)),
        error: user.banReason || 'Tài khoản đã bị khóa do vi phạm Quy tắc Công bằng.',
      };
    }

    const token = this.createAuthSession(user.id);
    const safeUser = stripUserPassword(user);
    return {
      ok: true,
      user: user.role === 'SUPER_ADMIN' ? safeUser : stripAdminQueueMeta(safeUser),
      token,
    };
  }

  public ensureJudgeDemoSession(
    role: 'STUDENT' | 'TEACHER'
  ): { ok: true; user: ClientUser; token: string } | { ok: false; status: number; error: string } {
    if (role === 'STUDENT') {
      const student =
        this.data.users.find((u) => u.id === 'u_student_demo' && !u.isBanned && u.isActive) ||
        this.data.users.find((u) => u.role === 'STUDENT' && !u.isBanned && u.isActive);
      if (!student) {
        return { ok: false, status: 404, error: 'Không tìm thấy tài khoản học sinh dùng thử.' };
      }
      const alreadyEnrolled = this.data.classrooms.some(
        (c) => !c.isArchived && c.students.some((s) => s.userId === student.id)
      );
      if (!alreadyEnrolled) {
        const room =
          this.data.classrooms.find((c) => c.id === 'cls_10a1_fpt' && !c.isArchived) ||
          this.data.classrooms.find((c) => !c.isArchived);
        if (room) {
          room.pendingJoinStudentIds = (room.pendingJoinStudentIds || []).filter((id) => id !== student.id);
          room.students.push({
            userId: student.id,
            username: student.username,
            fullName: student.fullName,
            email: student.email,
            groupTeamName: 'Tổ 1',
            eloRating: student.eloRating,
            xpPoints: student.xpPoints,
            streakDays: student.streakDays,
            trustScore: student.trustScore,
            rosterStatus: 'ACTIVE',
            assignmentsSubmitted: 0,
            assignmentsTotal: room.assignments.length,
            averageClassScore10: 0,
            teacherPrivateNote: 'Tài khoản Demo Ban Giám Khảo.',
            retakeTokensGranted: 0,
            joinedAt: new Date().toISOString().slice(0, 10),
          });
          this.persistToDisk();
        }
      }
      const token = this.createAuthSession(student.id);
      return { ok: true, user: stripAdminQueueMeta(stripUserPassword(student)), token };
    }

    const teacher =
      this.data.users.find((u) => u.id === 'u_teacher_demo' && !u.isBanned && u.isActive) ||
      this.data.users.find((u) => u.role === 'TEACHER' && !u.isBanned && u.isActive);
    if (!teacher) {
      return { ok: false, status: 404, error: 'Không tìm thấy tài khoản giáo viên dùng thử.' };
    }
    if (teacher.teacherStatus !== 'VERIFIED_EDUCATOR') {
      teacher.teacherStatus = 'VERIFIED_EDUCATOR';
      this.persistToDisk();
    }
    const token = this.createAuthSession(teacher.id);
    return { ok: true, user: stripAdminQueueMeta(stripUserPassword(teacher)), token };
  }

  public authenticateOrRegisterGoogleUser(profile: {
    email: string;
    fullName?: string;
    emailVerified?: boolean;
    sub?: string;
  }):
    | { ok: true; user: ClientUser; token: string; isNewUser: boolean }
    | { ok: false; status: number; error: string; isBanned?: boolean; bannedUser?: ClientUser } {
    const emailClean = (profile.email || '').trim().toLowerCase();
    if (!emailClean || !emailClean.includes('@')) {
      return { ok: false, status: 400, error: 'Tài khoản Google không cung cấp địa chỉ email hợp lệ.' };
    }
    if (profile.emailVerified === false) {
      return { ok: false, status: 400, error: 'Email Google chưa được xác minh bởi Google.' };
    }

    const existing = this.data.users.find((u) => u.email.toLowerCase() === emailClean);
    if (existing) {
      if (existing.isBanned) {
        return {
          ok: false,
          status: 403,
          isBanned: true,
          bannedUser: stripAdminQueueMeta(stripUserPassword(existing)),
          error: existing.banReason || 'Tài khoản đã bị khóa do vi phạm Quy tắc Công bằng.',
        };
      }
      if (getGoogleAdminEmails().has(emailClean) && existing.role !== 'SUPER_ADMIN') {
        const beforeRole = existing.role;
        existing.role = 'SUPER_ADMIN';
        existing.isRankedEligible = false;
        existing.pendingAdminPromotion = false;
        existing.adminQueueRequestedAt = undefined;
        existing.adminQueueRequestedBy = undefined;
        existing.adminQueueNote = undefined;
        this.appendAuditLog({
          actorEmail: emailClean,
          actionType: 'GRANT_GOOGLE_ADMIN',
          targetId: existing.id,
          beforeValue: beforeRole,
          afterValue: 'SUPER_ADMIN',
        });
      }
      const token = this.createAuthSession(existing.id);
      const safeExisting = stripUserPassword(existing);
      return {
        ok: true,
        user: existing.role === 'SUPER_ADMIN' ? safeExisting : stripAdminQueueMeta(safeExisting),
        token,
        isNewUser: false,
      };
    }

    const localPart = emailClean.split('@')[0]?.replace(/[^a-z0-9_]/g, '_') || 'google_user';
    const baseUsername = localPart.length >= 3 ? localPart.slice(0, 24) : `${localPart}_gg`;
    let username = baseUsername;
    if (this.data.users.some((u) => u.username.toLowerCase() === username.toLowerCase())) {
      username = `${baseUsername.slice(0, 18)}_${crypto.randomBytes(2).toString('hex')}`;
    }

    const randomPassword = crypto.randomBytes(24).toString('hex');
    const isAdmin = getGoogleAdminEmails().has(emailClean);
    const displayName = (profile.fullName || '').trim() || emailClean.split('@')[0] || 'Học sinh Google';

    const newUser: User = {
      id: `usr_google_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
      email: emailClean,
      username,
      fullName: displayName,
      friendCode: this.allocateUniqueFriendCode(),
      password: hashPasswordWithSalt(randomPassword),
      authProvider: 'GOOGLE',
      role: isAdmin ? 'SUPER_ADMIN' : 'STUDENT',
      grade: 10,
      schoolName: 'THPT Chuẩn Quốc Gia',
      className: isAdmin ? 'Admin' : 'Chưa vào lớp',
      textbookSet: 'KNTT',
      selectedSubjects: ['math10', 'phys10', 'chem10', 'cs10'],
      eloRating: 1200,
      xpPoints: 100,
      streakDays: 1,
      trustScore: 100,
      calibrationMatchesPlayed: 0,
      isRankedEligible: !isAdmin,
      isActive: true,
      isImmutableRoot: false,
      createdAt: new Date().toISOString(),
      subjectMastery: { math10: 70, phys10: 70, chem10: 70, cs10: 70 },
      eloHistory: [{ date: 'Hôm nay', elo: 1200, label: 'Đăng nhập Google' }],
    };

    this.data.users.push(newUser);
    this.appendAuditLog({
      actorEmail: newUser.email,
      actionType: isAdmin ? 'REGISTER_GOOGLE_ADMIN' : 'REGISTER_GOOGLE_STUDENT',
      targetId: newUser.id,
      beforeValue: 'NONE',
      afterValue: `${newUser.fullName} (Google sub=${profile.sub || 'oauth'})`,
    });
    const token = this.createAuthSession(newUser.id);
    const safeNewUser = stripUserPassword(newUser);
    return {
      ok: true,
      user: newUser.role === 'SUPER_ADMIN' ? safeNewUser : stripAdminQueueMeta(safeNewUser),
      token,
      isNewUser: true,
    };
  }

  public registerStudentAccount(payload: {
    fullName: string;
    username: string;
    email: string;
    password: string;
    schoolName?: string;
    className?: string;
    grade?: number;
    textbookSet?: User['textbookSet'];
    selectedSubjects?: string[];
    schoolStudentCode?: string;
  }): { ok: true; user: ClientUser; token: string } | { ok: false; status: number; error: string } {
    const emailClean = (payload.email || '').trim().toLowerCase();
    const userClean = (payload.username || '').trim().toLowerCase();
    const schoolStudentCode = this.normalizeSchoolStudentCode(payload.schoolStudentCode);
    if (isReservedAdminEmail(emailClean)) {
      return { ok: false, status: 403, error: 'Email này thuộc quyền sở hữu của Super Admin.' };
    }
    if (!payload.fullName?.trim() || !emailClean || !userClean || !payload.password || payload.password.length < 8) {
      return { ok: false, status: 400, error: 'Thiếu thông tin hoặc mật khẩu chưa đủ 8 ký tự.' };
    }
    if (
      this.data.users.some(
        (u) => u.email.toLowerCase() === emailClean || u.username.toLowerCase() === userClean
      )
    ) {
      return { ok: false, status: 409, error: 'Email hoặc Username đã tồn tại trong hệ thống.' };
    }
    if (
      schoolStudentCode &&
      this.data.users.some((u) => (u.schoolStudentCode || '').toUpperCase() === schoolStudentCode)
    ) {
      return { ok: false, status: 409, error: 'Mã số học sinh này đã được gán cho tài khoản khác.' };
    }

    const resolvedClassName = payload.className?.trim() || 'Chưa vào lớp';
    const newUser: User = {
      id: `usr_student_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
      email: payload.email.trim(),
      username: payload.username.trim(),
      fullName: payload.fullName.trim(),
      friendCode: this.allocateUniqueFriendCode(),
      ...(schoolStudentCode ? { schoolStudentCode } : {}),
      password: hashPasswordWithSalt(payload.password),
      authProvider: 'PASSWORD',
      role: 'STUDENT',
      grade: Number(payload.grade) || inferGradeFromClassName(resolvedClassName, 10),
      schoolName: payload.schoolName?.trim() || 'THPT Chuẩn Quốc Gia',
      className: resolvedClassName,
      textbookSet: payload.textbookSet || 'KNTT',
      selectedSubjects: Array.isArray(payload.selectedSubjects) && payload.selectedSubjects.length > 0
        ? payload.selectedSubjects
        : ['math10', 'phys10', 'chem10', 'cs10'],
      eloRating: 1200,
      xpPoints: 100,
      streakDays: 1,
      trustScore: 100,
      calibrationMatchesPlayed: 0,
      isRankedEligible: true,
      isActive: true,
      isImmutableRoot: false,
      createdAt: new Date().toISOString(),
      subjectMastery: { math10: 70, phys10: 70, chem10: 70, cs10: 70 },
      eloHistory: [{ date: 'Hôm nay', elo: 1200, label: 'Khởi tạo công bằng' }],
    };

    this.data.users.push(newUser);
    this.appendAuditLog({
      actorEmail: newUser.email,
      actionType: 'REGISTER_STUDENT',
      targetId: newUser.id,
      beforeValue: 'NONE',
      afterValue: `${newUser.fullName} (${newUser.className})`,
    });
    const token = this.createAuthSession(newUser.id);
    return { ok: true, user: stripUserPassword(newUser), token };
  }

  public registerTeacherAccount(payload: {
    fullName: string;
    username: string;
    email: string;
    password: string;
    phoneNumber?: string;
    schoolName: string;
    provinceCity?: string;
    primarySubjectId?: string;
    assignedClassNames?: string[];
    yearsOfExperience?: number;
    proofDocType?: CanvaTeacherApplication['proofDocType'];
    proofImageDataUrl?: string;
    portfolioOrNote?: string;
  }):
    | { ok: true; user: ClientUser; token: string; application: CanvaTeacherApplication }
    | { ok: false; status: number; error: string } {
    const cleanEmail = (payload.email || '').trim().toLowerCase();
    const cleanUser = (payload.username || '').trim().toLowerCase();
    if (isReservedAdminEmail(cleanEmail)) {
      return { ok: false, status: 403, error: 'Email này thuộc quyền sở hữu của Super Admin.' };
    }
    if (!payload.fullName?.trim() || !cleanEmail || !cleanUser || !payload.password || payload.password.length < 8) {
      return { ok: false, status: 400, error: 'Thiếu thông tin hoặc mật khẩu chưa đủ 8 ký tự.' };
    }
    const rawProofImage =
      typeof payload.proofImageDataUrl === 'string' ? payload.proofImageDataUrl.trim() : '';
    if (rawProofImage && !isAllowedProofImageDataUrl(rawProofImage)) {
      return {
        ok: false,
        status: 400,
        error: 'Ảnh minh chứng chỉ hỗ trợ định dạng PNG, JPEG hoặc WebP (base64 hợp lệ, tối đa 1.5MB).',
      };
    }
    if (
      this.data.users.some(
        (u) => u.email.toLowerCase() === cleanEmail || u.username.toLowerCase() === cleanUser
      )
    ) {
      return { ok: false, status: 409, error: 'Email hoặc Username này đã được đăng ký.' };
    }

    const isEduDomain =
      cleanEmail.endsWith('.edu.vn') || cleanEmail.endsWith('.edu') || cleanEmail.includes('.edu.');
    const nowUtc = new Date().toISOString().replace('T', ' ').slice(0, 16) + ' UTC';
    const newUserId = `usr_teacher_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`;
    const newAppId = `app_canva_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`;
    const classNames =
      Array.isArray(payload.assignedClassNames) && payload.assignedClassNames.length > 0
        ? payload.assignedClassNames
        : ['10A1'];
    const primarySubjectId = payload.primarySubjectId || 'math10';

    const newTeacherUser: User = {
      id: newUserId,
      email: payload.email.trim(),
      username: payload.username.trim(),
      fullName: payload.fullName.trim(),
      friendCode: this.allocateUniqueFriendCode(),
      password: hashPasswordWithSalt(payload.password),
      authProvider: 'PASSWORD',
      role: 'TEACHER',
      grade: 10,
      schoolName: payload.schoolName?.trim() || 'THPT FPT',
      className: `GV-${classNames[0] || '10A1'}`,
      textbookSet: 'KNTT',
      selectedSubjects: [primarySubjectId],
      eloRating: 1750,
      xpPoints: 500,
      streakDays: 1,
      trustScore: 100,
      calibrationMatchesPlayed: 0,
      isRankedEligible: false,
      isActive: true,
      isImmutableRoot: false,
      createdAt: new Date().toISOString(),
      subjectMastery: { [primarySubjectId]: 90 },
      eloHistory: [{ date: 'Hôm nay', elo: 1750, label: 'Đăng ký Giáo viên' }],
      teacherStatus: 'PENDING_REVIEW',
      teacherApplicationId: newAppId,
      joinedClassroomCodes: [],
    };

    const newApp: CanvaTeacherApplication = {
      id: newAppId,
      teacherUserId: newUserId,
      fullName: payload.fullName.trim(),
      email: payload.email.trim(),
      emailDomainType: isEduDomain ? 'INSTITUTION_DOMAIN' : 'PERSONAL_EMAIL_WITH_PROOF',
      phoneNumber: (payload.phoneNumber || '0900000000').trim(),
      schoolName: newTeacherUser.schoolName,
      provinceCity: (payload.provinceCity || 'Hà Nội').trim(),
      primarySubjectId,
      assignedClassNames: classNames,
      yearsOfExperience: Number(payload.yearsOfExperience) || 1,
      proofDocType: payload.proofDocType || 'TEACHER_ID_CARD',
      proofImageDataUrl: rawProofImage,
      portfolioOrNote: (payload.portfolioOrNote || '').trim(),
      canvaThreePointCheck: {
        fullNameMatched: false,
        schoolNameMatched: false,
        activeAcademicYearVerified: false,
      },
      status: 'PENDING_REVIEW',
      submittedAt: nowUtc,
    };

    this.data.users.push(newTeacherUser);
    this.data.teacherApplications.unshift(newApp);
    this.appendAuditLog({
      actorEmail: newTeacherUser.email,
      actionType: 'REGISTER_TEACHER_PENDING_REVIEW',
      targetId: newAppId,
      beforeValue: 'NONE',
      afterValue: `PENDING_REVIEW (${newTeacherUser.schoolName})`,
    });
    const token = this.createAuthSession(newUserId);
    return { ok: true, user: stripUserPassword(newTeacherUser), token, application: structuredClone(newApp) };
  }

  public resubmitTeacherProof(
    actorUserId: string,
    applicationId: string,
    payload: {
      proofDocType: CanvaTeacherApplication['proofDocType'];
      proofImageDataUrl: string;
      portfolioOrNote?: string;
    }
  ): { ok: true; application: CanvaTeacherApplication } | { ok: false; status: number; error: string } {
    const app = this.data.teacherApplications.find((a) => a.id === applicationId);
    if (!app) return { ok: false, status: 404, error: 'Không tìm thấy hồ sơ giáo viên.' };
    if (app.teacherUserId !== actorUserId) {
      return { ok: false, status: 403, error: 'Không có quyền cập nhật hồ sơ giáo viên khác.' };
    }
    const rawProofImage =
      typeof payload.proofImageDataUrl === 'string' ? payload.proofImageDataUrl.trim() : '';
    if (!rawProofImage || !isAllowedProofImageDataUrl(rawProofImage)) {
      return {
        ok: false,
        status: 400,
        error: 'Ảnh minh chứng không hợp lệ. Vui lòng tải ảnh PNG, JPEG hoặc WebP hợp lệ (tối đa 1.5MB).',
      };
    }
    const nowUtc = new Date().toISOString().replace('T', ' ').slice(0, 16) + ' UTC';
    app.proofDocType = payload.proofDocType;
    app.proofImageDataUrl = rawProofImage;
    if (payload.portfolioOrNote !== undefined) app.portfolioOrNote = payload.portfolioOrNote;
    app.status = 'PENDING_REVIEW';
    app.submittedAt = nowUtc;

    const linkedUser = this.data.users.find((u) => u.id === app.teacherUserId);
    if (linkedUser) linkedUser.teacherStatus = 'PENDING_REVIEW';

    this.persistToDisk();
    return { ok: true, application: structuredClone(app) };
  }

  // ============================================================================
  // ADMIN USER CRUD, ROLE MANAGEMENT, PASSWORD RESET & ROOT PROTECTION
  // ============================================================================
  public adminCreateUser(
    actorEmail: string,
    payload: {
      fullName: string;
      username: string;
      email: string;
      password: string;
      role?: UserRole;
      grade?: number;
      schoolName?: string;
      className?: string;
      schoolStudentCode?: string;
      textbookSet?: User['textbookSet'];
      eloRating?: number;
      xpPoints?: number;
      trustScore?: number;
      teacherStatus?: TeacherVerificationStatus;
    }
  ): { ok: true; user: ClientUser; auditLog: AuditLogEntry } | { ok: false; status: number; error: string } {
    const cleanEmail = (payload.email || '').trim().toLowerCase();
    const cleanUser = (payload.username || '').trim().toLowerCase();
    const schoolStudentCode = this.normalizeSchoolStudentCode(payload.schoolStudentCode);
    if (!payload.fullName?.trim() || !cleanEmail || !cleanUser || !payload.password || payload.password.length < 8) {
      return { ok: false, status: 400, error: 'Họ tên, email, username hợp lệ và mật khẩu tối thiểu 8 ký tự là bắt buộc.' };
    }
    if (this.data.users.some((u) => u.email.toLowerCase() === cleanEmail || u.username.toLowerCase() === cleanUser)) {
      return { ok: false, status: 409, error: 'Email hoặc Username đã tồn tại.' };
    }
    if (
      schoolStudentCode &&
      this.data.users.some((u) => (u.schoolStudentCode || '').toUpperCase() === schoolStudentCode)
    ) {
      return { ok: false, status: 409, error: 'Mã số học sinh này đã được gán cho tài khoản khác.' };
    }
    const role: UserRole =
      payload.role === 'TEACHER' || payload.role === 'SUPER_ADMIN' ? payload.role : 'STUDENT';
    const resolvedClassName =
      payload.className?.trim() ||
      (role === 'TEACHER' ? 'GV Bộ Môn' : role === 'SUPER_ADMIN' ? 'Admin' : 'Chưa vào lớp');
    const created: User = {
      id: `usr_${role.toLowerCase()}_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
      email: payload.email.trim(),
      username: payload.username.trim(),
      fullName: payload.fullName.trim(),
      friendCode: this.allocateUniqueFriendCode(),
      ...(schoolStudentCode ? { schoolStudentCode } : {}),
      password: hashPasswordWithSalt(payload.password),
      authProvider: 'PASSWORD',
      role,
      grade: Number(payload.grade) || inferGradeFromClassName(resolvedClassName, 10),
      schoolName: payload.schoolName?.trim() || 'THPT FPT',
      className: resolvedClassName,
      textbookSet: payload.textbookSet || 'KNTT',
      selectedSubjects: ['math10'],
      eloRating: Math.max(0, Math.round(Number(payload.eloRating ?? (role === 'STUDENT' ? 1200 : 1500)))),
      xpPoints: Math.max(0, Math.round(Number(payload.xpPoints ?? 100))),
      streakDays: 1,
      trustScore: Math.max(0, Math.min(100, Math.round(Number(payload.trustScore ?? 100)))),
      calibrationMatchesPlayed: 0,
      isRankedEligible: role === 'STUDENT',
      isActive: true,
      isBanned: false,
      isImmutableRoot: false,
      createdAt: new Date().toISOString(),
      subjectMastery: { math10: 75 },
      eloHistory: [{ date: 'Hôm nay', elo: Math.max(0, Math.round(Number(payload.eloRating ?? 1200))), label: 'Admin khởi tạo' }],
      ...(role === 'TEACHER' ? { teacherStatus: payload.teacherStatus || 'VERIFIED_EDUCATOR' } : {}),
    };

    this.data.users.unshift(created);
    const auditLog = this.appendAuditLog({
      actorEmail,
      actionType: 'ADMIN_CREATE_USER',
      targetId: created.email,
      beforeValue: 'NONE',
      afterValue: `role=${created.role}, class=${created.className}`,
    });
    return { ok: true, user: stripUserPassword(created), auditLog };
  }

  public adminUpdateUser(
    actorEmail: string,
    actorUserId: string,
    userId: string,
    updates: Partial<
      Pick<
        User,
        | 'fullName'
        | 'username'
        | 'email'
        | 'schoolName'
        | 'className'
        | 'schoolStudentCode'
        | 'grade'
        | 'textbookSet'
        | 'role'
        | 'eloRating'
        | 'xpPoints'
        | 'trustScore'
        | 'isBanned'
        | 'banReason'
        | 'isActive'
        | 'isRankedEligible'
        | 'teacherStatus'
        | 'pendingAdminPromotion'
        | 'adminQueueNote'
      >
    > & { eloDelta?: number; transferToTeacherId?: string }
  ): { ok: true; user: ClientUser; auditLog: AuditLogEntry } | { ok: false; status: number; error: string } {
    const idx = this.data.users.findIndex((u) => u.id === userId);
    if (idx < 0) return { ok: false, status: 404, error: 'Không tìm thấy người dùng.' };
    const target = this.data.users[idx];

    if (target.isImmutableRoot) {
      return {
        ok: false,
        status: 403,
        error: 'Không thể sửa hồ sơ, vai trò, ELO hoặc khóa tài khoản Immutable Root Admin.',
      };
    }
    if (
      updates.role !== undefined &&
      !(['STUDENT', 'TEACHER', 'SUPER_ADMIN'] as UserRole[]).includes(updates.role)
    ) {
      return { ok: false, status: 400, error: 'Vai trò không hợp lệ.' };
    }
    if (userId === actorUserId) {
      if ((updates.role && updates.role !== 'SUPER_ADMIN') || updates.isBanned === true) {
        return { ok: false, status: 400, error: 'Không thể tự hạ vai trò hoặc tự khóa chính tài khoản đang đăng nhập.' };
      }
    }

    const nextRole = updates.role || target.role;
    const nextIsBanned =
      updates.isBanned !== undefined ? Boolean(updates.isBanned) : Boolean(target.isBanned);
    if (
      target.role === 'SUPER_ADMIN' &&
      nextRole !== 'SUPER_ADMIN' &&
      this.data.users.filter((u) => u.role === 'SUPER_ADMIN' && u.id !== userId).length === 0
    ) {
      return { ok: false, status: 400, error: 'Hệ thống phải giữ tối thiểu 1 tài khoản SUPER_ADMIN.' };
    }
    if (target.role === 'TEACHER' && nextRole !== 'TEACHER' && nextRole !== 'SUPER_ADMIN') {
      const activeOwned = this.data.classrooms.filter((c) => !c.isArchived && c.teacherId === target.id);
      if (activeOwned.length > 0) {
        if (updates.transferToTeacherId) {
          const transferRes = this.adminTransferTeacherClassrooms(
            actorEmail,
            target.id,
            updates.transferToTeacherId
          );
          if (!transferRes.ok) return transferRes;
        } else {
          return {
            ok: false,
            status: 409,
            error: `Giáo viên đang phụ trách ${activeOwned.length} lớp hoạt động. Vui lòng bàn giao lớp trước khi hạ quyền.`,
          };
        }
      }
    }
    if (updates.pendingAdminPromotion === true) {
      if (nextRole === 'SUPER_ADMIN') {
        return { ok: false, status: 400, error: 'Tài khoản này đã là SUPER_ADMIN.' };
      }
      if (nextIsBanned) {
        return { ok: false, status: 400, error: 'Không thể đưa tài khoản đang bị khóa vào hàng chờ Admin.' };
      }
    }

    if (updates.email) {
      const cleanEmail = updates.email.trim().toLowerCase();
      if (this.data.users.some((u) => u.id !== userId && u.email.toLowerCase() === cleanEmail)) {
        return { ok: false, status: 409, error: 'Email mới đã thuộc về tài khoản khác.' };
      }
    }
    if (updates.username) {
      const cleanUser = updates.username.trim().toLowerCase();
      if (this.data.users.some((u) => u.id !== userId && u.username.toLowerCase() === cleanUser)) {
        return { ok: false, status: 409, error: 'Username mới đã thuộc về tài khoản khác.' };
      }
    }
    const nextSchoolStudentCode =
      updates.schoolStudentCode !== undefined
        ? this.normalizeSchoolStudentCode(updates.schoolStudentCode)
        : target.schoolStudentCode;
    if (
      nextSchoolStudentCode &&
      this.data.users.some(
        (u) => u.id !== userId && (u.schoolStudentCode || '').toUpperCase() === nextSchoolStudentCode
      )
    ) {
      return { ok: false, status: 409, error: 'Mã số học sinh này đã được gán cho tài khoản khác.' };
    }

    const beforeSummary = `role=${target.role}, Trust=${target.trustScore}%, ELO=${target.eloRating}, XP=${target.xpPoints}, Banned=${!!target.isBanned}, AdminQueue=${Boolean(target.pendingAdminPromotion)}`;
    const nextPendingAdmin =
      nextRole === 'SUPER_ADMIN' || nextIsBanned
        ? false
        : updates.pendingAdminPromotion !== undefined
        ? Boolean(updates.pendingAdminPromotion)
        : Boolean(target.pendingAdminPromotion);
    const nextQueueRequestedAt = nextPendingAdmin
      ? target.pendingAdminPromotion && target.adminQueueRequestedAt
        ? target.adminQueueRequestedAt
        : new Date().toISOString()
      : undefined;
    const nextQueueRequestedBy = nextPendingAdmin
      ? target.pendingAdminPromotion && target.adminQueueRequestedBy
        ? target.adminQueueRequestedBy
        : actorEmail
      : undefined;
    const nextQueueNote = nextPendingAdmin
      ? updates.adminQueueNote !== undefined
        ? String(updates.adminQueueNote).trim().slice(0, 240) || undefined
        : target.adminQueueNote
      : undefined;
    const nextElo =
      updates.eloRating !== undefined
        ? Math.max(0, Math.round(Number(updates.eloRating)))
        : updates.eloDelta !== undefined
        ? Math.max(0, target.eloRating + Math.round(Number(updates.eloDelta)))
        : target.eloRating;

    const updated: User = {
      ...target,
      ...(updates.fullName !== undefined ? { fullName: updates.fullName.trim() } : {}),
      ...(updates.username !== undefined ? { username: updates.username.trim() } : {}),
      ...(updates.email !== undefined ? { email: updates.email.trim() } : {}),
      ...(updates.schoolName !== undefined ? { schoolName: updates.schoolName.trim() } : {}),
      ...(updates.className !== undefined ? { className: updates.className.trim() } : {}),
      ...(updates.schoolStudentCode !== undefined
        ? { schoolStudentCode: nextSchoolStudentCode }
        : {}),
      friendCode: target.friendCode || this.allocateUniqueFriendCode(),
      ...(updates.grade !== undefined ? { grade: Number(updates.grade) || target.grade } : {}),
      ...(updates.textbookSet !== undefined ? { textbookSet: updates.textbookSet } : {}),
      role: nextRole,
      eloRating: nextElo,
      xpPoints:
        updates.xpPoints !== undefined
          ? Math.max(0, Math.round(Number(updates.xpPoints)))
          : target.xpPoints,
      trustScore:
        updates.trustScore !== undefined
          ? Math.max(0, Math.min(100, Math.round(Number(updates.trustScore))))
          : target.trustScore,
      isBanned: nextIsBanned,
      banReason:
        updates.isBanned === false
          ? undefined
          : updates.banReason !== undefined
          ? updates.banReason
          : target.banReason,
      isActive: updates.isActive !== undefined ? Boolean(updates.isActive) : target.isActive,
      isRankedEligible:
        updates.isRankedEligible !== undefined
          ? Boolean(updates.isRankedEligible)
          : updates.role !== undefined
          ? nextRole === 'STUDENT'
          : target.isRankedEligible,
      teacherStatus:
        updates.teacherStatus !== undefined
          ? updates.teacherStatus
          : nextRole === 'TEACHER'
          ? target.teacherStatus || 'VERIFIED_EDUCATOR'
          : undefined,
      pendingAdminPromotion: nextPendingAdmin,
      adminQueueRequestedAt: nextQueueRequestedAt,
      adminQueueRequestedBy: nextQueueRequestedBy,
      adminQueueNote: nextQueueNote,
      isImmutableRoot: false,
    };

    this.data.users[idx] = updated;
    const roleChanged = updates.role !== undefined && updates.role !== target.role;
    const teacherRevoked =
      isTeacherVerifiedStatus(target.teacherStatus) && !isTeacherVerifiedStatus(updated.teacherStatus);
    if (updated.isBanned || updated.isActive === false || roleChanged || teacherRevoked) {
      this.revokeUserAuthSessions(updated.id);
    } else if (updates.isBanned === false && this.runtimeBus) {
      void this.runtimeBus.setUserBanned(updated.id, false);
    }

    const actionType =
      target.pendingAdminPromotion && nextRole === 'SUPER_ADMIN'
        ? 'ADMIN_APPROVE_ADMIN_QUEUE'
        : !target.pendingAdminPromotion && nextPendingAdmin
        ? 'ADMIN_ADD_TO_ADMIN_QUEUE'
        : target.pendingAdminPromotion && !nextPendingAdmin && !roleChanged
        ? 'ADMIN_REMOVE_FROM_ADMIN_QUEUE'
        : 'ADMIN_UPDATE_USER';
    const auditLog = this.appendAuditLog({
      actorEmail,
      actionType,
      targetId: updated.email,
      beforeValue: beforeSummary,
      afterValue: `role=${updated.role}, Trust=${updated.trustScore}%, ELO=${updated.eloRating}, XP=${updated.xpPoints}, Banned=${!!updated.isBanned}, AdminQueue=${Boolean(updated.pendingAdminPromotion)}`,
    });
    return { ok: true, user: stripUserPassword(updated), auditLog };
  }

  public adminDeleteUser(
    actorEmail: string,
    actorUserId: string,
    userId: string
  ): { ok: true; deletedId: string; auditLog: AuditLogEntry } | { ok: false; status: number; error: string } {
    const target = this.data.users.find((u) => u.id === userId);
    if (!target) return { ok: false, status: 404, error: 'Không tìm thấy người dùng cần xóa.' };
    if (target.isImmutableRoot) {
      return { ok: false, status: 403, error: 'Không thể xóa tài khoản Immutable Root Admin.' };
    }
    if (userId === actorUserId) {
      return { ok: false, status: 400, error: 'Không thể tự xóa tài khoản đang đăng nhập.' };
    }
    if (
      target.role === 'SUPER_ADMIN' &&
      this.data.users.filter((u) => u.role === 'SUPER_ADMIN' && u.id !== userId).length === 0
    ) {
      return { ok: false, status: 400, error: 'Hệ thống phải giữ tối thiểu 1 tài khoản SUPER_ADMIN.' };
    }
    const activeOwned = this.data.classrooms.filter((c) => !c.isArchived && c.teacherId === userId);
    if (activeOwned.length > 0) {
      return {
        ok: false,
        status: 409,
        error: `Giáo viên đang phụ trách ${activeOwned.length} lớp hoạt động. Vui lòng bàn giao lớp sang giáo viên khác trước khi xóa tài khoản.`,
      };
    }

    for (const room of this.data.classrooms) {
      if (Array.isArray(room.staffAssignments) && room.staffAssignments.some((s) => s.teacherId === userId)) {
        room.staffAssignments = room.staffAssignments.filter((s) => s.teacherId !== userId);
      }
    }

    this.data.users = this.data.users.filter((u) => u.id !== userId);
    this.revokeUserAuthSessions(userId);
    const auditLog = this.appendAuditLog({
      actorEmail,
      actionType: 'ADMIN_DELETE_USER',
      targetId: target.email,
      beforeValue: `id=${target.id}, role=${target.role}`,
      afterValue: 'DELETED',
    });
    return { ok: true, deletedId: userId, auditLog };
  }

  public adminTransferTeacherClassrooms(
    actorEmail: string,
    fromTeacherId: string,
    toTeacherId: string,
    classroomIds?: string[]
  ):
    | { ok: true; transferredIds: string[]; classrooms: ClassroomGrade10[]; auditLog: AuditLogEntry }
    | { ok: false; status: number; error: string } {
    if (!fromTeacherId || !toTeacherId || fromTeacherId === toTeacherId) {
      return { ok: false, status: 400, error: 'Giáo viên bàn giao và giáo viên nhận phải khác nhau.' };
    }
    const toTeacher = this.data.users.find((u) => u.id === toTeacherId);
    if (!toTeacher || (!isActiveSuperAdmin(toTeacher) && !isVerifiedActiveTeacher(toTeacher))) {
      return { ok: false, status: 400, error: 'Giáo viên nhận bàn giao phải là tài khoản giáo viên đã duyệt hoặc Admin.' };
    }
    const filterSet = Array.isArray(classroomIds) && classroomIds.length > 0 ? new Set(classroomIds) : null;
    const targets = this.data.classrooms.filter(
      (c) => !c.isArchived && c.teacherId === fromTeacherId && (!filterSet || filterSet.has(c.id))
    );
    if (targets.length === 0) {
      return { ok: false, status: 404, error: 'Không có lớp hoạt động nào cần bàn giao.' };
    }

    const transferredIds: string[] = [];
    for (const room of targets) {
      room.teacherId = toTeacher.id;
      room.teacherFullName = toTeacher.fullName;
      room.teacherEmail = toTeacher.email;
      if (Array.isArray(room.staffAssignments)) {
        room.staffAssignments = room.staffAssignments.filter((s) => s.teacherId !== toTeacher.id);
      }
      transferredIds.push(room.id);
    }

    this.persistToDisk();
    const auditLog = this.appendAuditLog({
      actorEmail,
      actionType: 'ADMIN_TRANSFER_CLASSROOMS',
      targetId: `${fromTeacherId}->${toTeacherId}`,
      beforeValue: `count=${transferredIds.length}`,
      afterValue: transferredIds.join(','),
    });
    return {
      ok: true,
      transferredIds,
      classrooms: structuredClone(targets),
      auditLog,
    };
  }

  public adminResetUserPassword(
    actorEmail: string,
    userId: string,
    newPassword: string
  ): { ok: true; user: ClientUser; auditLog: AuditLogEntry } | { ok: false; status: number; error: string } {
    if (!newPassword || newPassword.length < 8) {
      return { ok: false, status: 400, error: 'Mật khẩu đặt lại phải có tối thiểu 8 ký tự.' };
    }
    const target = this.data.users.find((u) => u.id === userId);
    if (!target) return { ok: false, status: 404, error: 'Không tìm thấy người dùng.' };
    if (target.isImmutableRoot) {
      return { ok: false, status: 403, error: 'Tài khoản Immutable Root Admin không thể đặt lại mật khẩu qua API này.' };
    }
    target.password = hashPasswordWithSalt(newPassword);
    target.mustChangePassword = false;
    this.revokeUserAuthSessions(userId);
    const auditLog = this.appendAuditLog({
      actorEmail,
      actionType: 'ADMIN_RESET_PASSWORD',
      targetId: target.email,
      beforeValue: 'HASHED_CREDENTIAL',
      afterValue: 'RESET_PBKDF2_HASH ([REDACTED])',
    });
    return { ok: true, user: stripUserPassword(target), auditLog };
  }

  public resetUserPasswordByEmail(
    email: string,
    newPlainPassword: string
  ): { ok: boolean; error?: string } {
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!cleanEmail) {
      return { ok: false, error: 'Thiếu địa chỉ email.' };
    }
    if (!newPlainPassword || newPlainPassword.length < 6) {
      return { ok: false, error: 'Mật khẩu mới phải có tối thiểu 6 ký tự.' };
    }
    const target = this.data.users.find((u) => u.email.toLowerCase() === cleanEmail);
    if (!target) {
      return { ok: false, error: 'Không tìm thấy tài khoản với email này.' };
    }
    if (target.isImmutableRoot) {
      return {
        ok: false,
        error: 'Tài khoản Immutable Root Admin không thể đặt lại mật khẩu qua OTP.',
      };
    }
    target.password = hashPasswordWithSalt(newPlainPassword);
    target.mustChangePassword = false;
    this.revokeUserAuthSessions(target.id);
    this.appendAuditLog({
      actorEmail: target.email,
      actionType: 'USER_PASSWORD_RESET_OTP',
      targetId: target.email,
      beforeValue: 'HASHED_CREDENTIAL',
      afterValue: 'RESET_PBKDF2_HASH ([REDACTED])',
    });
    return { ok: true };
  }

  public updateUserAvatar(userId: string, avatarUrl?: string | null): User | null {
    const user = this.data.users.find((u) => u.id === userId);
    if (!user || user.isBanned) return null;
    const raw = typeof avatarUrl === 'string' ? avatarUrl.trim() : '';
    if (!raw) {
      user.avatarUrl = undefined;
    } else {
      const isAllowedDataImage = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(raw);
      const isAllowedPreset = /^preset:[a-z0-9_-]{2,24}$/.test(raw);
      if ((!isAllowedDataImage && !isAllowedPreset) || raw.length > 300_000) {
        return null;
      }
      user.avatarUrl = raw;
    }
    this.persistToDisk();
    return structuredClone(user);
  }

  public teacherResetStudentPassword(
    teacherActor: User,
    classroomId: string,
    studentUserId: string,
    tempPassword?: string
  ):
    | { ok: true; temporaryPassword: string; username: string }
    | { ok: false; status: number; error: string } {
    const classroom = this.data.classrooms.find((c) => c.id === classroomId);
    if (!classroom) {
      return { ok: false, status: 404, error: 'Không tìm thấy lớp học.' };
    }
    if (classroom.isArchived) {
      return { ok: false, status: 403, error: 'Lớp học thuộc năm học cũ đã đóng lưu trữ chỉ đọc.' };
    }

    if (!isClassroomHomeroomOwner(teacherActor, classroom)) {
      return {
        ok: false,
        status: 403,
        error: 'Bạn không có quyền cấp lại mật khẩu cho học sinh của lớp học này.',
      };
    }

    const isEnrolled = (classroom.students || []).some((s) => s.userId === studentUserId);
    if (!isEnrolled) {
      return {
        ok: false,
        status: 403,
        error: 'Học sinh không thuộc danh sách lớp học này.',
      };
    }

    const targetUser = this.data.users.find((u) => u.id === studentUserId);
    if (!targetUser) {
      return { ok: false, status: 404, error: 'Không tìm thấy tài khoản học sinh.' };
    }
    if (targetUser.role !== 'STUDENT' || targetUser.isImmutableRoot) {
      return {
        ok: false,
        status: 403,
        error: 'Chỉ được phép cấp lại mật khẩu cho tài khoản Học sinh (STUDENT).',
      };
    }

    let finalTempPassword = typeof tempPassword === 'string' ? tempPassword.trim() : '';
    if (!finalTempPassword) {
      const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
      const bytes = crypto.randomBytes(8);
      finalTempPassword = Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
    } else if (finalTempPassword.length < 6) {
      return {
        ok: false,
        status: 400,
        error: 'Mật khẩu tạm thời phải có tối thiểu 6 ký tự.',
      };
    }

    targetUser.password = hashPasswordWithSalt(finalTempPassword);
    targetUser.mustChangePassword = true;
    this.revokeUserAuthSessions(targetUser.id);

    this.appendAuditLog({
      actorEmail: teacherActor.email,
      actionType: 'TEACHER_RESET_STUDENT_PASSWORD',
      targetId: `${classroom.id}/${targetUser.username}`,
      beforeValue: 'HASHED_CREDENTIAL',
      afterValue: 'TEMP_PASSWORD_ISSUED (mustChangePassword=true)',
    });

    return {
      ok: true,
      temporaryPassword: finalTempPassword,
      username: targetUser.username,
    };
  }

  private allocateUniqueSchoolStudentCode(grade: number): string {
    const yy = String(new Date().getFullYear()).slice(-2);
    const g = grade === 11 || grade === 12 ? grade : 10;
    const used = new Set(
      this.data.users.map((u) => (u.schoolStudentCode || '').toUpperCase()).filter(Boolean)
    );
    for (let i = 0; i < 64; i++) {
      const num = crypto.randomInt(1000, 9999);
      const candidate = `HS${yy}-${g}${num}`;
      if (!used.has(candidate)) return candidate;
    }
    return `HS${yy}-${g}${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  }

  public teacherAssignStudentCode(
    teacherActor: User,
    classroomId: string,
    studentUserId: string,
    rawCode?: string
  ):
    | { ok: true; schoolStudentCode: string; friendCode?: string; studentUserId: string; username: string }
    | { ok: false; status: number; error: string } {
    const classroom = this.data.classrooms.find((c) => c.id === classroomId);
    if (!classroom) {
      return { ok: false, status: 404, error: 'Không tìm thấy lớp học.' };
    }
    if (classroom.isArchived) {
      return { ok: false, status: 403, error: 'Lớp học thuộc năm học cũ đã đóng lưu trữ chỉ đọc.' };
    }

    if (!isClassroomHomeroomOwner(teacherActor, classroom)) {
      return {
        ok: false,
        status: 403,
        error: 'Bạn không có quyền cấp mã số học sinh cho lớp học này.',
      };
    }

    const isEnrolled = (classroom.students || []).some((s) => s.userId === studentUserId);
    if (!isEnrolled) {
      return { ok: false, status: 403, error: 'Học sinh không thuộc danh sách lớp học này.' };
    }

    const targetUser = this.data.users.find((u) => u.id === studentUserId);
    if (!targetUser) {
      return { ok: false, status: 404, error: 'Không tìm thấy tài khoản học sinh.' };
    }
    if (targetUser.role !== 'STUDENT' || targetUser.isImmutableRoot) {
      return { ok: false, status: 403, error: 'Chỉ được phép cấp mã số học sinh cho tài khoản STUDENT.' };
    }

    const normalized =
      rawCode && rawCode.trim().toUpperCase() !== 'AUTO'
        ? this.normalizeSchoolStudentCode(rawCode)
        : undefined;
    const nextCode = normalized || this.allocateUniqueSchoolStudentCode(targetUser.grade);

    if (
      this.data.users.some(
        (u) => u.id !== targetUser.id && (u.schoolStudentCode || '').toUpperCase() === nextCode
      )
    ) {
      return { ok: false, status: 409, error: `Mã số học sinh "${nextCode}" đã thuộc về học sinh khác.` };
    }

    const beforeCode = targetUser.schoolStudentCode || 'NONE';
    targetUser.schoolStudentCode = nextCode;
    if (!targetUser.friendCode) {
      targetUser.friendCode = this.allocateUniqueFriendCode();
    }
    this.appendAuditLog({
      actorEmail: teacherActor.email,
      actionType: 'TEACHER_ASSIGN_STUDENT_CODE',
      targetId: `${classroom.id}/${targetUser.username}`,
      beforeValue: beforeCode,
      afterValue: nextCode,
    });
    return {
      ok: true,
      schoolStudentCode: nextCode,
      friendCode: targetUser.friendCode,
      studentUserId: targetUser.id,
      username: targetUser.username,
    };
  }

  public teacherBulkAssignMissingStudentCodes(
    teacherActor: User,
    classroomId: string
  ):
    | { ok: true; updated: Array<{ studentUserId: string; schoolStudentCode: string }> }
    | { ok: false; status: number; error: string } {
    const classroom = this.data.classrooms.find((c) => c.id === classroomId);
    if (!classroom) {
      return { ok: false, status: 404, error: 'Không tìm thấy lớp học.' };
    }
    if (classroom.isArchived) {
      return { ok: false, status: 403, error: 'Lớp học thuộc năm học cũ đã đóng lưu trữ chỉ đọc.' };
    }
    if (!isClassroomHomeroomOwner(teacherActor, classroom)) {
      return { ok: false, status: 403, error: 'Bạn không có quyền cấp mã số học sinh hàng loạt cho lớp này.' };
    }

    const updated: Array<{ studentUserId: string; schoolStudentCode: string }> = [];
    for (const st of classroom.students || []) {
      const targetUser = this.data.users.find((u) => u.id === st.userId);
      if (!targetUser || targetUser.role !== 'STUDENT' || targetUser.schoolStudentCode) continue;
      const code = this.allocateUniqueSchoolStudentCode(targetUser.grade);
      targetUser.schoolStudentCode = code;
      if (!targetUser.friendCode) targetUser.friendCode = this.allocateUniqueFriendCode();
      updated.push({ studentUserId: targetUser.id, schoolStudentCode: code });
    }
    if (updated.length > 0) {
      this.appendAuditLog({
        actorEmail: teacherActor.email,
        actionType: 'TEACHER_BULK_ASSIGN_STUDENT_CODES',
        targetId: classroom.id,
        beforeValue: 'MISSING_CODES',
        afterValue: `count=${updated.length}`,
      });
    }
    return { ok: true, updated };
  }

  public performAcademicYearRollover(
    newAcademicYear: string,
    actorEmail: string,
    archiveOldClassrooms = true
  ): {
    archivedClassroomsCount: number;
    alumniGraduatedCount: number;
    promotedTo12Count: number;
    promotedTo11Count: number;
  } {
    const nowIso = new Date().toISOString();
    const currentYear = new Date().getFullYear();

    let archivedClassroomsCount = 0;
    if (archiveOldClassrooms) {
      for (const cls of this.data.classrooms) {
        if (!cls.isArchived) {
          cls.isArchived = true;
          cls.archivedAt = nowIso;
          archivedClassroomsCount++;
        }
      }
    }

    let alumniGraduatedCount = 0;
    let promotedTo12Count = 0;
    let promotedTo11Count = 0;

    for (const u of this.data.users) {
      if (u.role !== 'STUDENT' || u.isImmutableRoot || u.isActive === false || u.isAlumni) {
        continue;
      }

      if (u.grade === 12) {
        u.isAlumni = true;
        u.graduationYear = currentYear;
        u.isRankedEligible = false;
        alumniGraduatedCount++;
      } else if (u.grade === 11) {
        u.grade = 12;
        if (typeof u.className === 'string') {
          u.className = u.className.replace(/^11/, '12');
        }
        if (Array.isArray(u.selectedSubjects)) {
          u.selectedSubjects = u.selectedSubjects.map((s) => s.replace(/11$/, '12'));
        }
        promotedTo12Count++;
      } else if (u.grade === 10) {
        u.grade = 11;
        if (typeof u.className === 'string') {
          u.className = u.className.replace(/^10/, '11');
        }
        if (Array.isArray(u.selectedSubjects)) {
          u.selectedSubjects = u.selectedSubjects.map((s) => s.replace(/10$/, '11'));
        }
        promotedTo11Count++;
      }
    }

    this.appendAuditLog({
      actorEmail,
      actionType: 'ADMIN_ACADEMIC_YEAR_ROLLOVER',
      targetId: newAcademicYear.trim() || 'NEW_ACADEMIC_YEAR',
      beforeValue: `archiveOldClassrooms=${archiveOldClassrooms}`,
      afterValue: `archived=${archivedClassroomsCount}, alumni=${alumniGraduatedCount}, to12=${promotedTo12Count}, to11=${promotedTo11Count}`,
    });

    return {
      archivedClassroomsCount,
      alumniGraduatedCount,
      promotedTo12Count,
      promotedTo11Count,
    };
  }

  public upsertUser(user: User): User {
    const idx = this.data.users.findIndex(
      (u) => u.id === user.id || u.email.toLowerCase() === user.email.toLowerCase()
    );
    if (idx >= 0) {
      const existing = this.data.users[idx];
      this.data.users[idx] = existing.isImmutableRoot
        ? {
            ...existing,
            ...user,
            password: existing.password,
            role: 'SUPER_ADMIN',
            isImmutableRoot: true,
            isBanned: false,
            isRankedEligible: false,
          }
        : {
            ...existing,
            ...user,
            password: user.password && isPbkdf2PasswordHash(user.password) ? user.password : existing.password,
          };
    } else {
      const safePwd =
        user.password && isPbkdf2PasswordHash(user.password)
          ? user.password
          : hashPasswordWithSalt(user.password || crypto.randomBytes(12).toString('hex'));
      this.data.users.push({ ...user, password: safePwd });
    }
    this.persistToDisk();
    return structuredClone(this.data.users[idx >= 0 ? idx : this.data.users.length - 1]);
  }

  public syncUsers(incomingUsers: User[]): User[] {
    for (const u of incomingUsers) {
      if (!u || !u.id || !u.email) continue;
      this.upsertUser(u);
    }
    return this.getUsers();
  }

  // ============================================================================
  // TEACHER APPLICATION KYB REVIEW + CLASSROOM CRUD
  // ============================================================================
  public adminReviewTeacherApplication(
    actorEmail: string,
    applicationId: string,
    payload: {
      status: 'VERIFIED_EDUCATOR' | 'NEEDS_MORE_INFO' | 'REJECTED';
      adminReviewFeedback?: string;
      canvaThreePointCheck?: CanvaTeacherApplication['canvaThreePointCheck'];
    }
  ):
    | {
        ok: true;
        application: CanvaTeacherApplication;
        user?: ClientUser;
        createdClassroom?: ClassroomGrade10;
        auditLog: AuditLogEntry;
      }
    | { ok: false; status: number; error: string } {
    const app = this.data.teacherApplications.find((a) => a.id === applicationId);
    if (!app) return { ok: false, status: 404, error: 'Không tìm thấy hồ sơ giáo viên.' };

    const nowUtc = new Date().toISOString().replace('T', ' ').slice(0, 16) + ' UTC';
    const prevStatus = app.status;
    app.status = payload.status;
    app.reviewedByAdminEmail = actorEmail;
    app.reviewedAt = nowUtc;
    if (payload.adminReviewFeedback !== undefined) {
      app.adminReviewFeedback = payload.adminReviewFeedback.trim();
    }
    if (payload.canvaThreePointCheck) {
      app.canvaThreePointCheck = payload.canvaThreePointCheck;
    }

    const user = this.data.users.find((u) => u.id === app.teacherUserId);
    if (user && !user.isImmutableRoot) {
      const wasVerified = isTeacherVerifiedStatus(user.teacherStatus);
      user.teacherStatus = payload.status;
      if (payload.status === 'VERIFIED_EDUCATOR' && prevStatus !== 'VERIFIED_EDUCATOR') {
        user.xpPoints += 200;
      }
      if (wasVerified && !isTeacherVerifiedStatus(payload.status)) {
        this.revokeUserAuthSessions(user.id);
      }
    }

    let createdClassroom: ClassroomGrade10 | undefined;
    if (payload.status === 'VERIFIED_EDUCATOR') {
      const hasClass = this.data.classrooms.some((c) => c.teacherId === app.teacherUserId);
      if (!hasClass) {
        const firstClass = app.assignedClassNames[0] || '10A1';
        const codePrefix = app.schoolName
          .split(/\s+/)
          .map((w) => w[0]?.toUpperCase() || 'T')
          .join('')
          .slice(0, 3);
        const inviteCode = `${codePrefix || 'DL'}-${firstClass.toUpperCase().replace(/\s+/g, '')}-${Math.floor(10 + Math.random() * 89)}`;
        createdClassroom = {
          id: `cls_auto_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
          inviteCode,
          className: `${firstClass} — ${app.schoolName}`,
          schoolName: app.schoolName,
          academicYear: '2026 - 2027',
          textbookSet: 'KNTT',
          primarySubjectId: app.primarySubjectId,
          teacherId: app.teacherUserId,
          teacherFullName: app.fullName,
          teacherEmail: app.email,
          announcementBanner: `Chào mừng các em học sinh Lớp ${firstClass} đến với không gian luyện đề Đẳng cấu công bằng!`,
          autoApproveJoinRequests: true,
          pendingJoinStudentIds: [],
          students: [],
          assignments: [],
          createdAt: nowUtc.slice(0, 10),
        };
        this.data.classrooms.unshift(createdClassroom);
      }
    }

    const auditLog = this.appendAuditLog({
      actorEmail,
      actionType: `CANVA_TEACHER_KYB_${payload.status}`,
      targetId: `${app.fullName} (${app.email})`,
      beforeValue: prevStatus,
      afterValue: `${payload.status} — ${app.adminReviewFeedback || ''}`,
    });

    return {
      ok: true,
      application: structuredClone(app),
      user: user ? stripUserPassword(user) : undefined,
      createdClassroom: createdClassroom ? structuredClone(createdClassroom) : undefined,
      auditLog,
    };
  }

  public adminUpdateAssignment(
    actorEmail: string,
    classroomId: string,
    assignmentId: string,
    updates: Partial<Pick<ClassroomAssignment, 'title' | 'isPublished' | 'description'>>
  ): { ok: true; classroom: ClassroomGrade10; auditLog: AuditLogEntry } | { ok: false; status: number; error: string } {
    const cls = this.data.classrooms.find((c) => c.id === classroomId);
    if (!cls) return { ok: false, status: 404, error: 'Không tìm thấy lớp học.' };
    const asg = (cls.assignments || []).find((a) => a.id === assignmentId);
    if (!asg) return { ok: false, status: 404, error: 'Không tìm thấy bài tập.' };
    const before = `published=${asg.isPublished}, title=${asg.title}`;
    if (updates.title !== undefined) asg.title = updates.title.trim() || asg.title;
    if (updates.description !== undefined) asg.description = updates.description;
    if (updates.isPublished !== undefined) asg.isPublished = Boolean(updates.isPublished);
    const auditLog = this.appendAuditLog({
      actorEmail,
      actionType: 'ADMIN_UPDATE_ASSIGNMENT',
      targetId: `${classroomId}/${assignmentId}`,
      beforeValue: before,
      afterValue: `published=${asg.isPublished}, title=${asg.title}`,
    });
    return { ok: true, classroom: structuredClone(cls), auditLog };
  }

  public adminDeleteAssignment(
    actorEmail: string,
    classroomId: string,
    assignmentId: string
  ): { ok: true; classroom: ClassroomGrade10; auditLog: AuditLogEntry } | { ok: false; status: number; error: string } {
    const cls = this.data.classrooms.find((c) => c.id === classroomId);
    if (!cls) return { ok: false, status: 404, error: 'Không tìm thấy lớp học.' };
    const target = (cls.assignments || []).find((a) => a.id === assignmentId);
    if (!target) return { ok: false, status: 404, error: 'Không tìm thấy bài tập cần xóa.' };
    cls.assignments = cls.assignments.filter((a) => a.id !== assignmentId);
    const auditLog = this.appendAuditLog({
      actorEmail,
      actionType: 'ADMIN_DELETE_ASSIGNMENT',
      targetId: `${classroomId}/${assignmentId}`,
      beforeValue: target.title,
      afterValue: 'DELETED',
    });
    return { ok: true, classroom: structuredClone(cls), auditLog };
  }

  private ensureAssignmentExamCode(
    assignment: ClassroomAssignment,
    usedCodes?: Set<string>
  ): ClassroomAssignment {
    const raw = typeof assignment.examCode === 'string' ? assignment.examCode.trim().toUpperCase() : '';
    if (raw) {
      usedCodes?.add(raw);
      return { ...assignment, examCode: raw };
    }
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let candidate = '';
    for (let attempt = 0; attempt < 16; attempt++) {
      const bytes = crypto.randomBytes(4);
      const codeBody = Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
      candidate = `KT-${codeBody}`;
      if (!usedCodes || !usedCodes.has(candidate)) break;
    }
    usedCodes?.add(candidate);
    return { ...assignment, examCode: candidate };
  }

  public upsertClassroom(
    classroom: ClassroomGrade10,
    options?: { actorRole?: UserRole }
  ): ClassroomGrade10 {
    const usedCodes = new Set<string>();
    for (const c of this.data.classrooms) {
      for (const a of c.assignments || []) {
        if (a.examCode) usedCodes.add(a.examCode.trim().toUpperCase());
      }
    }
    const isTeacherSyncRestricted = options?.actorRole === 'TEACHER';
    const idx = this.data.classrooms.findIndex((c) => c.id === classroom.id);
    if (idx >= 0) {
      const existing = this.data.classrooms[idx];
      const existingById = new Map((existing.assignments || []).map((a) => [a.id, a]));
      const mergedAssignments = (classroom.assignments || []).map((inc) => {
        const prev = existingById.get(inc.id);
        if (!prev) {
          return this.ensureAssignmentExamCode(
            { ...inc, submissions: Array.isArray(inc.submissions) ? inc.submissions : [] },
            usedCodes
          );
        }
        return this.ensureAssignmentExamCode(this.mergeAssignments([prev], [inc])[0], usedCodes);
      });
      const existingStudentIds = new Set((existing.students || []).map((s) => s.userId));
      const nextStudents = Array.isArray(classroom.students)
        ? isTeacherSyncRestricted
          ? classroom.students.filter((s) => s?.userId && existingStudentIds.has(s.userId))
          : classroom.students
        : existing.students;
      this.data.classrooms[idx] = {
        ...existing,
        ...classroom,
        students: nextStudents,
        ...(isTeacherSyncRestricted
          ? {
              pendingJoinStudentIds: existing.pendingJoinStudentIds,
              joinRequestSubmittedAt: existing.joinRequestSubmittedAt,
            }
          : {}),
        assignments: mergedAssignments,
      };
    } else {
      const normalizedClassroom: ClassroomGrade10 = {
        ...classroom,
        students: isTeacherSyncRestricted
          ? []
          : Array.isArray(classroom.students)
          ? classroom.students
          : [],
        ...(isTeacherSyncRestricted ? { pendingJoinStudentIds: [] } : {}),
        assignments: (Array.isArray(classroom.assignments) ? classroom.assignments : []).map((a) =>
          this.ensureAssignmentExamCode(
            { ...a, submissions: Array.isArray(a.submissions) ? a.submissions : [] },
            usedCodes
          )
        ),
      };
      this.data.classrooms.unshift(normalizedClassroom);
    }
    this.syncStudentClassProfiles();
    this.persistToDisk();
    return structuredClone(this.data.classrooms.find((c) => c.id === classroom.id) || classroom);
  }

  private mergeAssignments(
    existingList: ClassroomAssignment[],
    incomingList: ClassroomAssignment[]
  ): ClassroomAssignment[] {
    const byId = new Map<string, ClassroomAssignment>();
    for (const asg of existingList || []) {
      byId.set(asg.id, {
        ...asg,
        submissions: Array.isArray(asg.submissions) ? asg.submissions : [],
      });
    }

    for (const inc of incomingList || []) {
      const incSubs = Array.isArray(inc.submissions) ? inc.submissions : [];
      const prev = byId.get(inc.id);
      if (!prev) {
        byId.set(inc.id, { ...inc, submissions: incSubs });
        continue;
      }
      const subMap = new Map<string, StudentHomeworkSubmission>();
      for (const s of prev.submissions || []) subMap.set(s.id, s);
      for (const s of incSubs) {
        const old = subMap.get(s.id);
        if (!old) {
          subMap.set(s.id, s);
        } else if (
          s.gradingStatus === 'GRADED_BY_TEACHER' ||
          old.gradingStatus !== 'GRADED_BY_TEACHER'
        ) {
          subMap.set(s.id, { ...old, ...s });
        }
      }
      byId.set(inc.id, {
        ...prev,
        ...inc,
        submissions: Array.from(subMap.values()),
      });
    }
    return Array.from(byId.values());
  }

  public syncClassrooms(
    incomingClassrooms: ClassroomGrade10[],
    options?: { actorRole?: UserRole }
  ): ClassroomGrade10[] {
    const effectiveRole: UserRole = options?.actorRole === 'SUPER_ADMIN' ? 'SUPER_ADMIN' : 'TEACHER';
    for (const cls of incomingClassrooms) {
      if (!cls || !cls.id) continue;
      const stored = this.data.classrooms.find(c => c.id === cls.id);
      this.upsertClassroom(
        stored
          ? {
              ...cls,
              pendingJoinStudentIds: stored.pendingJoinStudentIds,
              joinRequestSubmittedAt: stored.joinRequestSubmittedAt,
            }
          : cls,
        { actorRole: effectiveRole }
      );
    }
    return this.getClassrooms();
  }

  public addHomeworkSubmission(
    classroomId: string,
    assignmentId: string,
    submission: StudentHomeworkSubmission
  ): { success: boolean; submission?: StudentHomeworkSubmission; error?: string } {
    const cls = this.data.classrooms.find((c) => c.id === classroomId);
    if (!cls) {
      return { success: false, error: `Không tìm thấy lớp học ${classroomId}.` };
    }
    const assignments = Array.isArray(cls.assignments) ? cls.assignments : [];
    const asg = assignments.find((a) => a.id === assignmentId);
    if (!asg) {
      return { success: false, error: `Không tìm thấy bài tập ${assignmentId}.` };
    }

    const existingSubs = Array.isArray(asg.submissions) ? asg.submissions : [];
    const otherSubs = existingSubs.filter(
      (s) => s.studentUserId !== submission.studentUserId
    );
    asg.submissions = [submission, ...otherSubs];

    const roster = Array.isArray(cls.students) ? cls.students : [];
    const rosterStudent = roster.find((st) => st.userId === submission.studentUserId);
    if (rosterStudent) {
      rosterStudent.assignmentsSubmitted = assignments.reduce(
        (acc, a) =>
          acc + ((a.submissions || []).some((s) => s.studentUserId === rosterStudent.userId) ? 1 : 0),
        0
      );
    }

    this.persistToDisk();
    return { success: true, submission: structuredClone(submission) };
  }

  public gradeHomeworkSubmission(
    submissionId: string,
    payload: {
      classroomId?: string;
      assignmentId?: string;
      finalScoreScale10: number;
      rubricScores?: Record<string, number>;
      teacherFeedbackComment: string;
      xpBonusAwarded: number;
      gradingStatus?: StudentHomeworkSubmission['gradingStatus'];
      integrityStatus?: IntegrityStatus;
    }
  ): { success: boolean; submission?: StudentHomeworkSubmission; error?: string } {
    if (
      !Number.isFinite(payload.finalScoreScale10) ||
      payload.finalScoreScale10 < 0 ||
      payload.finalScoreScale10 > 10 ||
      !Number.isFinite(payload.xpBonusAwarded) ||
      payload.xpBonusAwarded < 0 ||
      (payload.rubricScores !== undefined &&
        (payload.rubricScores === null ||
          typeof payload.rubricScores !== 'object' ||
          Array.isArray(payload.rubricScores) ||
          Object.values(payload.rubricScores).some((score) => !Number.isFinite(score) || score < 0)))
    ) {
      return { success: false, error: 'Điểm phải là số hữu hạn từ 0 đến 10; XP và điểm tiêu chí phải là số hữu hạn không âm.' };
    }
    for (const cls of this.data.classrooms) {
      if (payload.classroomId && cls.id !== payload.classroomId) continue;
      for (const asg of cls.assignments || []) {
        if (payload.assignmentId && asg.id !== payload.assignmentId) continue;
        const subs = Array.isArray(asg.submissions) ? asg.submissions : [];
        const idx = subs.findIndex((s) => s.id === submissionId);
        if (idx >= 0) {
          const updated: StudentHomeworkSubmission = {
            ...subs[idx],
            gradingStatus: payload.gradingStatus ?? 'GRADED_BY_TEACHER',
            integrityStatus: payload.integrityStatus ?? subs[idx].integrityStatus,
            finalScoreScale10: Number(payload.finalScoreScale10),
            rubricScores: payload.rubricScores ?? subs[idx].rubricScores,
            teacherFeedbackComment: payload.teacherFeedbackComment.trim(),
            xpBonusAwarded: Number(payload.xpBonusAwarded || 0),
          };
          const previousBonus = subs[idx].xpBonusAwarded;
          const xpDelta = updated.xpBonusAwarded -
            (Number.isFinite(previousBonus) && previousBonus > 0 ? previousBonus : 0);
          subs[idx] = updated;
          asg.submissions = subs;

          if (xpDelta !== 0) {
            const stu = this.data.users.find((u) => u.id === updated.studentUserId);
            if (stu) {
              stu.xpPoints += xpDelta;
            }
          }

          this.persistToDisk();
          return { success: true, submission: structuredClone(updated) };
        }
      }
    }
    return { success: false, error: `Không tìm thấy bài nộp ${submissionId}.` };
  }

  // ============================================================================
  // QUESTIONS, SUBJECTS & FLASHCARDS CRUD
  // ============================================================================
  public syncCustomQuestions(incoming: Question[]): Question[] {
    const byId = new Map<string, Question>();
    for (const q of this.data.customQuestions) byId.set(q.id, q);
    for (const q of incoming) {
      if (q && q.id) {
        byId.set(q.id, q);
        this.data.deletedQuestionIds = this.data.deletedQuestionIds.filter((id) => id !== q.id);
      }
    }
    this.data.customQuestions = Array.from(byId.values());
    this.persistToDisk();
    return this.getCustomQuestions();
  }

  public deleteCustomQuestion(questionId: string): boolean {
    const before = this.data.customQuestions.length;
    this.data.customQuestions = this.data.customQuestions.filter((q) => q.id !== questionId);
    const isSeeded = [...SEED_QUESTIONS, ...MULTI_SUBJECT_QUESTIONS, ...NOCTORIUM_MATH_QUESTIONS].some((q) => q.id === questionId);
    let tombstoned = false;
    if (isSeeded && !this.data.deletedQuestionIds.includes(questionId)) {
      this.data.deletedQuestionIds.push(questionId);
      tombstoned = true;
    }
    const changed = this.data.customQuestions.length !== before || tombstoned;
    if (changed) this.persistToDisk();
    return changed;
  }

  public adminUpsertSubject(actorEmail: string, subject: Subject): Subject {
    const idx = this.data.subjects.findIndex((s) => s.id === subject.id);
    const prevTitle = idx >= 0 ? this.data.subjects[idx].name : 'NONE';
    if (idx >= 0) this.data.subjects[idx] = structuredClone(subject);
    else this.data.subjects.push(structuredClone(subject));
    this.appendAuditLog({
      actorEmail,
      actionType: idx >= 0 ? 'ADMIN_UPDATE_SUBJECT' : 'ADMIN_CREATE_SUBJECT',
      targetId: subject.id,
      beforeValue: prevTitle,
      afterValue: `${subject.name} (Lớp ${subject.grade || 10}, ${subject.chapters.length} chương)`,
    });
    return structuredClone(subject);
  }

  public adminDeleteSubject(actorEmail: string, subjectId: string): boolean {
    const target = this.data.subjects.find((s) => s.id === subjectId);
    if (!target) return false;
    this.data.subjects = this.data.subjects.filter((s) => s.id !== subjectId);
    this.appendAuditLog({
      actorEmail,
      actionType: 'ADMIN_DELETE_SUBJECT',
      targetId: subjectId,
      beforeValue: target.name,
      afterValue: 'DELETED',
    });
    return true;
  }

  public adminUpsertFlashcard(actorEmail: string, flashcard: FlashcardItem): FlashcardItem {
    const idx = this.data.flashcards.findIndex((f) => f.id === flashcard.id);
    if (idx >= 0) this.data.flashcards[idx] = structuredClone(flashcard);
    else this.data.flashcards.unshift(structuredClone(flashcard));
    this.appendAuditLog({
      actorEmail,
      actionType: idx >= 0 ? 'ADMIN_UPDATE_FLASHCARD' : 'ADMIN_CREATE_FLASHCARD',
      targetId: flashcard.id,
      beforeValue: idx >= 0 ? flashcard.subjectId : 'NONE',
      afterValue: `${flashcard.subjectId} · ${flashcard.frontTitle}`,
    });
    return structuredClone(flashcard);
  }

  public createTeacherFlashcard(actorEmail: string, card: FlashcardItem): void {
    this.data.flashcards.unshift(structuredClone(card));
    this.appendAuditLog({ actorEmail, actionType: 'TEACHER_CREATE_FLASHCARD', targetId: card.id,
      beforeValue: 'NONE', afterValue: `${card.classroomId} · ${card.subjectId} · ${card.frontTitle}` });
  }

  public createLabReport(actorEmail: string, report: LabCompletionReport): LabCompletionReport {
    if (!Array.isArray(this.data.labReports)) this.data.labReports = [];
    this.data.labReports.unshift(structuredClone(report));
    if (this.data.labReports.length > 500) {
      this.data.labReports = this.data.labReports.slice(0, 500);
    }
    this.appendAuditLog({
      actorEmail,
      actionType: 'STUDENT_SUBMIT_LAB_REPORT',
      targetId: report.id,
      beforeValue: 'NONE',
      afterValue: `${report.labKind} · ${report.lessonTitle} · ${report.status}`,
    });
    return structuredClone(report);
  }

  public getLabReportsForTeacher(actor: User): LabCompletionReport[] {
    const list = Array.isArray(this.data.labReports) ? this.data.labReports : [];
    return structuredClone(list.filter((item) => isLabReportVisibleToUser(item, actor)));
  }

  public markLabReportsRead(actor: User, reportIds?: string[]): number {
    const list = Array.isArray(this.data.labReports) ? this.data.labReports : [];
    const filterSet = reportIds && reportIds.length > 0 ? new Set(reportIds) : null;
    let updated = 0;
    for (const item of list) {
      if (!isLabReportVisibleToUser(item, actor)) continue;
      if (filterSet && !filterSet.has(item.id)) continue;
      if (!item.readByTeacherIds.includes(actor.id)) {
        item.readByTeacherIds.push(actor.id);
        updated++;
      }
    }
    if (updated > 0) this.persistToDisk();
    return updated;
  }

  public adminDeleteFlashcard(actorEmail: string, flashcardId: string): boolean {
    const target = this.data.flashcards.find((f) => f.id === flashcardId);
    if (!target) return false;
    this.data.flashcards = this.data.flashcards.filter((f) => f.id !== flashcardId);
    this.appendAuditLog({
      actorEmail,
      actionType: 'ADMIN_DELETE_FLASHCARD',
      targetId: flashcardId,
      beforeValue: target.frontTitle,
      afterValue: 'DELETED',
    });
    return true;
  }

  // ============================================================================
  // EXAM ATTEMPTS, APPEALS, TOURNAMENTS & FEEDBACK
  // ============================================================================
  public recordExamAttempt(attempt: ExamAttempt): ExamAttempt {
    const existingIdx = this.data.examAttempts.findIndex((a) => a.id === attempt.id);
    if (existingIdx >= 0) {
      this.data.examAttempts[existingIdx] = attempt;
    } else {
      this.data.examAttempts.unshift(attempt);
      if (this.data.examAttempts.length > 200) {
        this.data.examAttempts = this.data.examAttempts.slice(0, 200);
      }
    }

    const user = this.data.users.find((u) => u.id === attempt.userId);
    if (user) {
      const penalty = calculateTabSwitchTrustPenalty(
        attempt.tabSwitchCount,
        this.data.systemSettings.tabSwitchConfig
      );
      const nextElo = user.isImmutableRoot
        ? user.eloRating
        : Math.max(800, user.eloRating + attempt.eloDelta);

      user.eloRating = nextElo;
      user.xpPoints += attempt.xpEarned;
      user.trustScore = Math.max(0, user.trustScore - penalty);
      user.calibrationMatchesPlayed += 1;
      user.eloHistory = [
        ...user.eloHistory,
        { date: 'Hôm nay', elo: nextElo, label: attempt.examTitle },
      ].slice(-30);
    }

    this.persistToDisk();
    return structuredClone(attempt);
  }

  public adminResolveAttempt(
    actorEmail: string,
    attemptId: string,
    payload: {
      decision: 'CLEAR_FLAG' | 'CONFIRM_CHEAT' | 'BAN_USER';
      eloDelta?: number;
      trustDelta?: number;
    }
  ): { ok: true; attempt: ExamAttempt; user?: ClientUser; auditLog: AuditLogEntry } | { ok: false; status: number; error: string } {
    const att = this.data.examAttempts.find((a) => a.id === attemptId);
    if (!att) return { ok: false, status: 404, error: 'Không tìm thấy phiên thi.' };

    const beforeStatus = att.integrityStatus;
    const eloAdj =
      payload.eloDelta !== undefined
        ? Math.round(Number(payload.eloDelta))
        : payload.decision === 'CLEAR_FLAG'
        ? 18
        : payload.decision === 'CONFIRM_CHEAT'
        ? -30
        : 0;
    const trustAdj =
      payload.trustDelta !== undefined
        ? Math.round(Number(payload.trustDelta))
        : payload.decision === 'CLEAR_FLAG'
        ? 15
        : payload.decision === 'CONFIRM_CHEAT'
        ? -20
        : 0;

    if (payload.decision === 'CLEAR_FLAG') {
      att.integrityStatus = 'CLEAN';
      att.eloDelta = eloAdj;
    } else if (payload.decision === 'CONFIRM_CHEAT') {
      att.integrityStatus = 'INVALIDATED';
      att.scoreScale10 = 0;
      att.eloDelta = eloAdj;
    } else {
      att.integrityStatus = 'INVALIDATED';
    }

    const user = this.data.users.find((u) => u.id === att.userId);
    if (user && !user.isImmutableRoot) {
      if (payload.decision === 'BAN_USER') {
        user.isBanned = true;
        user.banReason = 'Vi phạm nghiêm trọng quy chế chống gian lận trong phòng thi xếp hạng.';
        user.trustScore = 0;
        this.revokeUserAuthSessions(user.id);
      } else {
        user.trustScore = Math.max(0, Math.min(100, user.trustScore + trustAdj));
        user.eloRating = Math.max(0, user.eloRating + eloAdj);
      }
    }

    const auditLog = this.appendAuditLog({
      actorEmail,
      actionType: `PROCTOR_${payload.decision}`,
      targetId: attemptId,
      beforeValue: `status=${beforeStatus}`,
      afterValue: `decision=${payload.decision}, eloDelta=${eloAdj}, trustDelta=${trustAdj}`,
    });

    return {
      ok: true,
      attempt: structuredClone(att),
      user: user ? stripUserPassword(user) : undefined,
      auditLog,
    };
  }

  public adminDeleteAttempt(actorEmail: string, attemptId: string): boolean {
    const target = this.data.examAttempts.find((a) => a.id === attemptId);
    if (!target) return false;
    this.data.examAttempts = this.data.examAttempts.filter((a) => a.id !== attemptId);
    this.appendAuditLog({
      actorEmail,
      actionType: 'ADMIN_DELETE_ATTEMPT',
      targetId: attemptId,
      beforeValue: `${target.userEmail} · ${target.integrityStatus} (${target.scoreScale10}/10)`,
      afterValue: 'DELETED',
    });
    return true;
  }

  public submitAppeal(appeal: FairnessAppeal): FairnessAppeal {
    this.data.appeals.unshift(appeal);
    this.persistToDisk();
    return structuredClone(appeal);
  }

  public adminResolveAppeal(
    actorEmail: string,
    appealId: string,
    payload: {
      status: 'APPROVED' | 'REJECTED';
      adminResponse: string;
      eloDelta?: number;
      trustDelta?: number;
    }
  ): { ok: true; appeal: FairnessAppeal; user?: ClientUser; auditLog: AuditLogEntry } | { ok: false; status: number; error: string } {
    const target = this.data.appeals.find((a) => a.id === appealId);
    if (!target) return { ok: false, status: 404, error: 'Không tìm thấy đơn kháng cáo.' };
    const eloRestored =
      payload.status === 'APPROVED' ? Math.round(Number(payload.eloDelta ?? 15)) : 0;
    const trustDelta =
      payload.status === 'APPROVED' ? Math.round(Number(payload.trustDelta ?? 10)) : 0;

    target.status = payload.status;
    target.adminResponse = payload.adminResponse;
    target.resolvedBy = actorEmail;
    target.eloRestored = eloRestored;

    const user = this.data.users.find((u) => u.id === target.userId);
    if (user && payload.status === 'APPROVED' && !user.isImmutableRoot) {
      user.eloRating = Math.max(0, user.eloRating + eloRestored);
      user.trustScore = Math.max(0, Math.min(100, user.trustScore + trustDelta));
      user.isBanned = false;
      if (this.runtimeBus) {
        void this.runtimeBus.setUserBanned(user.id, false);
      }
    }

    const auditLog = this.appendAuditLog({
      actorEmail,
      actionType: `APPEAL_${payload.status}`,
      targetId: appealId,
      beforeValue: 'PENDING',
      afterValue: `${payload.status} (+${eloRestored} ELO): ${payload.adminResponse}`,
    });
    return {
      ok: true,
      appeal: structuredClone(target),
      user: user ? stripUserPassword(user) : undefined,
      auditLog,
    };
  }

  public adminUpsertTournament(actorEmail: string, tournament: LiveTournament): LiveTournament {
    const idx = this.data.liveTournaments.findIndex((t) => t.id === tournament.id);
    if (idx >= 0) this.data.liveTournaments[idx] = structuredClone(tournament);
    else this.data.liveTournaments.unshift(structuredClone(tournament));
    this.appendAuditLog({
      actorEmail,
      actionType: idx >= 0 ? 'ADMIN_UPDATE_TOURNAMENT' : 'BROADCAST_LIVE_TOURNAMENT',
      targetId: tournament.id,
      beforeValue: idx >= 0 ? 'EXISTING' : 'NONE',
      afterValue: `${tournament.title} (${tournament.status} · ${tournament.durationMinutes}m)`,
    });
    return structuredClone(tournament);
  }

  public adminUpdateTournament(
    actorEmail: string,
    tournamentId: string,
    updates: Partial<LiveTournament> & { removeLeaderboardUserId?: string }
  ): { ok: true; tournament: LiveTournament; auditLog: AuditLogEntry } | { ok: false; status: number; error: string } {
    const idx = this.data.liveTournaments.findIndex((t) => t.id === tournamentId);
    if (idx < 0) return { ok: false, status: 404, error: 'Không tìm thấy kỳ thi.' };
    const prev = this.data.liveTournaments[idx];
    const nextLeaderboard = updates.removeLeaderboardUserId
      ? prev.liveLeaderboard.filter((r) => r.userId !== updates.removeLeaderboardUserId)
      : updates.liveLeaderboard ?? prev.liveLeaderboard;

    const updated: LiveTournament = {
      ...prev,
      ...(updates.title !== undefined ? { title: updates.title.trim() || prev.title } : {}),
      ...(updates.subjectId !== undefined ? { subjectId: updates.subjectId } : {}),
      ...(updates.durationMinutes !== undefined
        ? { durationMinutes: Math.max(5, Math.round(Number(updates.durationMinutes))) }
        : {}),
      ...(updates.questionCount !== undefined
        ? { questionCount: Math.max(1, Math.min(60, Math.round(Number(updates.questionCount)))) }
        : {}),
      ...(updates.status !== undefined ? { status: updates.status } : {}),
      ...(updates.matrixConfig !== undefined ? { matrixConfig: updates.matrixConfig } : {}),
      liveLeaderboard: nextLeaderboard,
    };
    this.data.liveTournaments[idx] = updated;
    const auditLog = this.appendAuditLog({
      actorEmail,
      actionType: updates.removeLeaderboardUserId
        ? 'ADMIN_TOURNAMENT_KICK_PARTICIPANT'
        : 'UPDATE_TOURNAMENT_STATUS',
      targetId: tournamentId,
      beforeValue: `${prev.status} (${prev.liveLeaderboard.length} thí sinh)`,
      afterValue: updates.removeLeaderboardUserId
        ? `Removed ${updates.removeLeaderboardUserId}`
        : `${updated.status} · ${updated.title}`,
    });
    return { ok: true, tournament: structuredClone(updated), auditLog };
  }

  public adminDeleteTournament(actorEmail: string, tournamentId: string): boolean {
    const target = this.data.liveTournaments.find((t) => t.id === tournamentId);
    if (!target) return false;
    this.data.liveTournaments = this.data.liveTournaments.filter((t) => t.id !== tournamentId);
    this.appendAuditLog({
      actorEmail,
      actionType: 'ADMIN_DELETE_TOURNAMENT',
      targetId: tournamentId,
      beforeValue: target.title,
      afterValue: 'DELETED',
    });
    return true;
  }

  public addFeedbackItem(item: FeedbackItem): FeedbackItem {
    this.data.feedbackItems.unshift(item);
    this.persistToDisk();
    return structuredClone(item);
  }

  public toggleFeedbackUpvote(feedbackId: string, voterId: string): FeedbackItem | null {
    const item = this.data.feedbackItems.find((f) => f.id === feedbackId);
    if (!item) return null;
    const has = item.upvotedByUserIds.includes(voterId);
    item.upvotedByUserIds = has
      ? item.upvotedByUserIds.filter((id) => id !== voterId)
      : [...item.upvotedByUserIds, voterId];
    this.persistToDisk();
    return structuredClone(item);
  }

  public adminUpdateFeedback(
    actorEmail: string,
    feedbackId: string,
    updates: { status?: FeedbackItem['status']; isPinned?: boolean; replyText?: string }
  ): { ok: true; feedback: FeedbackItem; user?: ClientUser; auditLog: AuditLogEntry } | { ok: false; status: number; error: string } {
    const target = this.data.feedbackItems.find((f) => f.id === feedbackId);
    if (!target) return { ok: false, status: 404, error: 'Không tìm thấy góp ý.' };
    const nowUtc = new Date().toISOString().replace('T', ' ').slice(0, 16) + ' UTC';
    const prevStatus = target.status;
    const nextStatus = updates.status ?? target.status;
    const transitioningImplemented = nextStatus === 'IMPLEMENTED' && prevStatus !== 'IMPLEMENTED';

    let updatedAuthor: User | undefined;
    if (transitioningImplemented) {
      updatedAuthor = this.data.users.find((u) => u.id === target.authorId);
      if (updatedAuthor) {
        updatedAuthor.xpPoints += 50;
        updatedAuthor.trustScore = Math.min(100, updatedAuthor.trustScore + 2);
      }
    }

    target.status = nextStatus;
    if (updates.isPinned !== undefined) target.isPinned = updates.isPinned;
    if (updates.replyText !== undefined && updates.replyText.trim().length > 0) {
      target.adminOfficialReply = {
        repliedByEmail: actorEmail,
        repliedAt: nowUtc,
        message: updates.replyText.trim(),
        rewardedXp:
          nextStatus === 'IMPLEMENTED' ? 50 : target.adminOfficialReply?.rewardedXp ?? 0,
      };
    } else if (nextStatus === 'IMPLEMENTED' && !target.adminOfficialReply) {
      target.adminOfficialReply = {
        repliedByEmail: actorEmail,
        repliedAt: nowUtc,
        message:
          'Cảm ơn đóng góp thiết thực của em! Đề xuất đã được triển khai chính thức lên hệ thống Deep Learning.',
        rewardedXp: 50,
      };
    }

    const auditLog = this.appendAuditLog({
      actorEmail,
      actionType: `FEEDBACK_${nextStatus}`,
      targetId: feedbackId,
      beforeValue: `status=${prevStatus}`,
      afterValue: `status=${nextStatus}, pinned=${Boolean(target.isPinned)}`,
    });
    return {
      ok: true,
      feedback: structuredClone(target),
      user: updatedAuthor ? stripUserPassword(updatedAuthor) : undefined,
      auditLog,
    };
  }

  public adminDeleteFeedback(actorEmail: string, feedbackId: string): boolean {
    const target = this.data.feedbackItems.find((f) => f.id === feedbackId);
    if (!target) return false;
    this.data.feedbackItems = this.data.feedbackItems.filter((f) => f.id !== feedbackId);
    this.appendAuditLog({
      actorEmail,
      actionType: 'ADMIN_DELETE_FEEDBACK',
      targetId: feedbackId,
      beforeValue: target.title,
      afterValue: 'DELETED',
    });
    return true;
  }

  // ============================================================================
  // GLOBAL SYSTEM SETTINGS & ATOMIC BACKUP / RESTORE
  // ============================================================================
  public updateSystemSettings(
    actorEmail: string,
    patch: Partial<SystemSettings>
  ): { ok: true; settings: SystemSettings; auditLog: AuditLogEntry } | { ok: false; status: number; error: string } {
    const next = normalizeSystemSettings({
      ...this.data.systemSettings,
      ...patch,
      matrixConfig: {
        ...this.data.systemSettings.matrixConfig,
        ...(patch.matrixConfig || {}),
      },
      tabSwitchConfig: {
        ...this.data.systemSettings.tabSwitchConfig,
        ...(patch.tabSwitchConfig || {}),
      },
      updatedAt: new Date().toISOString(),
      updatedBy: actorEmail,
    });

    const matrixSum =
      next.matrixConfig.tier1Percent +
      next.matrixConfig.tier2Percent +
      next.matrixConfig.tier3Percent +
      next.matrixConfig.tier4Percent;
    if (Math.abs(matrixSum - 100) > 0.01) {
      return {
        ok: false,
        status: 400,
        error: `Tổng tỉ lệ 4 mức độ ma trận đề phải bằng 100% (hiện tại: ${matrixSum}%).`,
      };
    }

    const prevSummary = JSON.stringify({
      matrix: this.data.systemSettings.matrixConfig,
      maint: this.data.systemSettings.maintenanceMode,
      tab: this.data.systemSettings.tabSwitchConfig,
    });
    this.data.systemSettings = next;
    const auditLog = this.appendAuditLog({
      actorEmail,
      actionType: 'ADMIN_UPDATE_SYSTEM_SETTINGS',
      targetId: 'GLOBAL_SYSTEM_SETTINGS',
      beforeValue: prevSummary,
      afterValue: JSON.stringify({
        matrix: next.matrixConfig,
        maint: next.maintenanceMode,
        tab: next.tabSwitchConfig,
      }),
    });
    return { ok: true, settings: structuredClone(next), auditLog };
  }

  public exportSystemBackup(): SanitizedVaultSnapshot & { exportedAt: string } {
    return {
      ...this.getSnapshot(true),
      exportedAt: new Date().toISOString(),
    };
  }

  public restoreSystemBackupAtomic(
    actorEmail: string,
    raw: unknown
  ): { ok: true; summary: Record<string, number>; snapshot: SanitizedVaultSnapshot } | { ok: false; status: number; error: string } {
    if (!raw || typeof raw !== 'object') {
      return { ok: false, status: 400, error: 'Gói sao lưu không phải là đối tượng JSON hợp lệ.' };
    }
    const backup = raw as Partial<ServerVaultData>;
    const arrayFields: (keyof ServerVaultData)[] = [
      'users',
      'classrooms',
      'customQuestions',
      'examAttempts',
    ];
    for (const key of arrayFields) {
      if (backup[key] !== undefined && !Array.isArray(backup[key])) {
        return { ok: false, status: 400, error: `Trường "${String(key)}" trong gói sao lưu không hợp lệ.` };
      }
    }
    if (
      backup.users === undefined &&
      backup.classrooms === undefined &&
      backup.customQuestions === undefined &&
      backup.subjects === undefined &&
      backup.flashcards === undefined &&
      backup.feedbackItems === undefined &&
      backup.auditLogs === undefined &&
      backup.systemSettings === undefined
    ) {
      return { ok: false, status: 400, error: 'Gói sao lưu trống, không chứa dữ liệu hệ thống nào.' };
    }

    // Build candidate state completely BEFORE mutating this.data or disk
    const existingById = new Map(this.data.users.map((u) => [u.id, u]));
    const immutableRoots = this.data.users.filter((u) => u.isImmutableRoot);

    let nextUsers = structuredClone(this.data.users);
    if (Array.isArray(backup.users)) {
      const candidateUsers = new Map<string, User>();
      for (const root of immutableRoots) {
        candidateUsers.set(root.id, structuredClone(root));
      }
      for (const rawUser of backup.users) {
        if (!rawUser || typeof rawUser !== 'object' || !rawUser.id || !rawUser.email) continue;
        const existing = existingById.get(rawUser.id);
        if (existing?.isImmutableRoot || rawUser.isImmutableRoot) {
          if (existing?.isImmutableRoot) {
            candidateUsers.set(existing.id, structuredClone(existing));
          }
          continue;
        }
        const safePwd =
          rawUser.password && isPbkdf2PasswordHash(rawUser.password)
            ? rawUser.password
            : existing?.password || hashPasswordWithSalt(crypto.randomBytes(16).toString('hex'));
        candidateUsers.set(rawUser.id, {
          ...rawUser,
          password: safePwd,
          isImmutableRoot: false,
        });
      }
      if (candidateUsers.size === 0) {
        return { ok: false, status: 400, error: 'Danh sách người dùng sao lưu không hợp lệ.' };
      }
      nextUsers = Array.from(candidateUsers.values());
    }

    const nextSettings = backup.systemSettings
      ? normalizeSystemSettings(backup.systemSettings)
      : structuredClone(this.data.systemSettings);

    const nextData: ServerVaultData = {
      version: Math.max(2, Number(backup.version || this.data.version)),
      updatedAt: new Date().toISOString(),
      users: nextUsers,
      classrooms: Array.isArray(backup.classrooms)
        ? structuredClone(backup.classrooms)
        : structuredClone(this.data.classrooms),
      customQuestions: Array.isArray(backup.customQuestions)
        ? structuredClone(backup.customQuestions)
        : structuredClone(this.data.customQuestions),
      deletedQuestionIds: Array.isArray(backup.deletedQuestionIds)
        ? structuredClone(backup.deletedQuestionIds)
        : structuredClone(this.data.deletedQuestionIds),
      subjects:
        Array.isArray(backup.subjects) && backup.subjects.length > 0
          ? structuredClone(backup.subjects)
          : structuredClone(this.data.subjects),
      flashcards: Array.isArray(backup.flashcards)
        ? structuredClone(backup.flashcards)
        : structuredClone(this.data.flashcards),
      examAttempts: Array.isArray(backup.examAttempts)
        ? structuredClone(backup.examAttempts)
        : structuredClone(this.data.examAttempts),
      appeals: Array.isArray(backup.appeals)
        ? structuredClone(backup.appeals)
        : structuredClone(this.data.appeals),
      auditLogs: Array.isArray(backup.auditLogs)
        ? structuredClone(backup.auditLogs)
        : structuredClone(this.data.auditLogs),
      liveTournaments: Array.isArray(backup.liveTournaments)
        ? structuredClone(backup.liveTournaments)
        : structuredClone(this.data.liveTournaments),
      feedbackItems: Array.isArray(backup.feedbackItems)
        ? structuredClone(backup.feedbackItems)
        : structuredClone(this.data.feedbackItems),
      teacherApplications: Array.isArray(backup.teacherApplications)
        ? structuredClone(backup.teacherApplications)
        : structuredClone(this.data.teacherApplications),
      systemSettings: nextSettings,
      authSessions: this.data.authSessions || {},
    };

    // Atomic commit
    this.data = nextData;
    this.appendAuditLog({
      actorEmail,
      actionType: 'ADMIN_RESTORE_SYSTEM_BACKUP',
      targetId: 'FULL_SERVER_VAULT',
      beforeValue: 'PREVIOUS_VAULT',
      afterValue: `users=${nextData.users.length}, classes=${nextData.classrooms.length}, questions=${nextData.customQuestions.length}`,
    });

    return {
      ok: true,
      summary: {
        users: nextData.users.length,
        classrooms: nextData.classrooms.length,
        customQuestions: nextData.customQuestions.length,
        subjects: nextData.subjects.length,
        flashcards: nextData.flashcards.length,
        feedbackItems: nextData.feedbackItems.length,
        auditLogs: nextData.auditLogs.length,
      },
      snapshot: this.getSnapshot(true),
    };
  }

  public deleteClassroom(classroomId: string): boolean {
    const before = this.data.classrooms.length;
    this.data.classrooms = this.data.classrooms.filter((c) => c.id !== classroomId);
    if (this.data.classrooms.length === before) return false;
    this.persistToDisk();
    return true;
  }
}

/** Verify Bearer session actor has verified educator or Super Admin authority. */
export function isVerifiedTeacherOrAdmin(
  payload: SignedSessionPayload | null | undefined,
  users: User[]
): boolean {
  if (!payload) return false;
  const stored = users.find((u) => u.id === payload.sub);
  if (!stored) return false;
  if (payload.role === 'SUPER_ADMIN') return isActiveSuperAdmin(stored);
  if (payload.role !== 'TEACHER') return false;
  return isVerifiedActiveTeacher(stored);
}

/** Authorize classroom creation or update so teachers only mutate their own classrooms. */
export function authorizeClassroomSync(
  payload: SignedSessionPayload | null | undefined,
  users: User[],
  existingClassrooms: ClassroomGrade10[],
  incomingClassrooms: ClassroomGrade10[]
): { allowed: boolean; error?: string } {
  if (!isVerifiedTeacherOrAdmin(payload, users)) {
    return { allowed: false, error: 'Tài khoản chưa được cấp quyền Giáo viên LMS đã duyệt.' };
  }
  if (payload!.role === 'SUPER_ADMIN') return { allowed: true };
  const storedUser = users.find((u) => u.id === payload!.sub);

  for (const inc of incomingClassrooms) {
    if (!inc || !inc.id) continue;
    const existing = existingClassrooms.find((c) => c.id === inc.id);
    if (existing?.isArchived || Boolean(inc.isArchived) !== Boolean(existing?.isArchived)) {
      return { allowed: false, error: 'Lớp học thuộc năm học cũ đã đóng lưu trữ chỉ đọc.' };
    }
    if (existing && !isClassroomHomeroomOwner(storedUser, existing)) {
      return { allowed: false, error: 'Chỉ giáo viên chủ nhiệm lớp mới được đồng bộ thay đổi lớp này.' };
    }
    if (existing && JSON.stringify(inc.staffAssignments || []) !== JSON.stringify(existing.staffAssignments || [])) {
      return { allowed: false, error: 'Chỉ quản trị viên mới được thay đổi danh sách phân công giảng dạy.' };
    }
    if (!existing && inc.teacherId !== payload!.sub) {
      return { allowed: false, error: 'teacherId lớp học phải khớp tài khoản giáo viên.' };
    }
    if (existing && inc.teacherId !== existing.teacherId) {
      return { allowed: false, error: 'Không thể tự chuyển giáo viên chủ nhiệm qua đồng bộ lớp.' };
    }
    const enrolledStudentIds = new Set((existing?.students || []).map((s) => s.userId));
    const incomingStudents = Array.isArray(inc.students) ? inc.students : [];
    if (incomingStudents.some((s) => !s?.userId || !enrolledStudentIds.has(s.userId))) {
      return {
        allowed: false,
        error: 'Không được tự ý thêm học sinh qua đồng bộ lớp học; học sinh phải gửi yêu cầu và được duyệt vào lớp.',
      };
    }
  }
  return { allowed: true };
}

/** Authorize teacher/admin submission grading by classroom ownership. */
export function authorizeSubmissionGrading(
  payload: SignedSessionPayload | null | undefined,
  users: User[],
  classrooms: ClassroomGrade10[],
  classroomId?: string,
  assignmentId?: string
): { allowed: boolean; error?: string } {
  if (!isVerifiedTeacherOrAdmin(payload, users)) {
    return { allowed: false, error: 'Chỉ giáo viên đã duyệt hoặc Admin mới được chấm bài.' };
  }
  if (payload!.role === 'SUPER_ADMIN') return { allowed: true };
  const storedUser = users.find((u) => u.id === payload!.sub);
  const cls = classrooms.find((c) => c.id === classroomId);
  if (!cls) {
    return { allowed: false, error: 'Không có quyền chấm bài của lớp giáo viên khác.' };
  }
  if (cls.isArchived) {
    return { allowed: false, error: 'Lớp học thuộc năm học cũ đã đóng lưu trữ chỉ đọc.' };
  }
  if (isClassroomHomeroomOwner(storedUser, cls)) return { allowed: true };
  if (assignmentId) {
    const asg = (cls.assignments || []).find((a) => a.id === assignmentId);
    if (asg && canManageClassroomSubject(storedUser, cls, asg.subjectId)) {
      return { allowed: true };
    }
  }
  return { allowed: false, error: 'Không có quyền chấm bài môn/lớp này.' };
}

/** Enforce question bank boundaries: teachers edit/delete only their own unlocked questions. */
export function authorizeQuestionMutation(
  payload: SignedSessionPayload | null | undefined,
  users: User[],
  existingQuestions: Question[],
  incomingQuestions: Question[]
): { allowed: boolean; error?: string } {
  if (!isVerifiedTeacherOrAdmin(payload, users)) {
    return { allowed: false, error: 'Chưa có quyền chỉnh sửa ngân hàng câu hỏi.' };
  }
  if (payload!.role === 'SUPER_ADMIN') return { allowed: true };

  for (const inc of incomingQuestions) {
    if (!inc || !inc.id) continue;
    const existing = existingQuestions.find((q) => q.id === inc.id);
    if (existing) {
      if (
        existing.isSystemLocked ||
        existing.createdByTeacherId !== payload!.sub ||
        inc.createdByTeacherId !== existing.createdByTeacherId ||
        Boolean(inc.isSystemLocked) !== Boolean(existing.isSystemLocked)
      ) {
        return { allowed: false, error: 'Không thể sửa hoặc xóa câu hỏi hệ thống hoặc của người khác.' };
      }
    } else if (inc.createdByTeacherId !== payload!.sub || inc.isSystemLocked) {
      return { allowed: false, error: 'Câu hỏi giáo viên tạo phải gắn đúng chủ sở hữu.' };
    }
  }
  return { allowed: true };
}

import { IS_DEMO_MODE } from '../utils/appMode';
import { clearLegacySessionStorage } from '../utils/securityCrypto';
import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
} from 'react';
import type {
  User,
  ClientUser,
  UserRole,
  Subject,
  Question,
  FlashcardItem,
  ExamAttempt,
  FairnessAppeal,
  AuditLogEntry,
  DailyQuest,
  TextbookSet,
  SrsCardMetadata,
  StudyActivityDay,
  KnowledgeGapItem,
  LiveTournament,
  MistakeEntry,
  FeedbackItem,
  FeedbackCategory,
  FeedbackStatus,
  CanvaTeacherApplication,
  TeacherProofDocumentType,
  TeacherVerificationStatus,
  ClassroomGrade10,
  ClassroomAssignment,
  ClassroomStudentMember,
  StudentRosterStatus,
  AssignmentDeliveryMode,
  UploadedAttachmentFile,
  GradingRubricCriterion,
  StudentHomeworkSubmission,
  GradeLevel,
  DiagnosticCheckResult,
  ThemeMode,
  NoctoriumExamSessionRequest,
  NoctoriumGradeCode,
  SystemSettings,
} from '../types';
import { DEFAULT_SYSTEM_SETTINGS } from '../types';
import { GDPT2018_FLASHCARDS, upgradePlaceholderSubjects } from '../data/gdpt2018Curriculum';
import {
  SEED_USERS,
  SEED_SUBJECTS,
  SEED_QUESTIONS,
  SEED_FLASHCARDS,
  SEED_EXAM_ATTEMPTS,
  SEED_APPEALS,
  SEED_AUDIT_LOGS,
  SEED_DAILY_QUESTS,
  SEED_SRS_METADATA,
  SEED_STUDY_HEATMAP,
  SEED_KNOWLEDGE_GAPS,
  SEED_LIVE_TOURNAMENTS,
  SEED_MISTAKE_NOTEBOOK,
  SEED_FEEDBACK_ITEMS,
  SEED_TEACHER_APPLICATIONS,
  SEED_CLASSROOMS,
} from '../data/seedData';
import {
  applySm2DailyReview,
  applyArenaMatchResultToUser,
  recoverSessionUserFromStoragePayload,
  canExecuteTeacherLmsAction,
  verifyPasswordCredential,
  calculateNextStudyStreak,
  evaluateUnlockedBadges,
  sealExamPacketAnswers,
  gradeQuestionInstance,
  generateIsomorphicQuestion,
  sanitizeSrsMetadataMap,
} from '../utils/fairnessEngine';
import {
  ensureParameterRulesForQuestion,
  mergeHydratedUsers,
  mergeQuestionBank,
  normalizeHydratedUser,
  userMatchesIdentifier,
} from '../utils/adminHelpers';
import {
  hashPasswordWithSalt,
  isPbkdf2PasswordHash,
  encryptVaultState,
  verifyAndDecryptVaultState,
  signSessionToken,
  verifySessionToken,
  sanitizeCodeAndFormulaFirewall,
  setActiveSessionToken,
  getClientAuthHeaders,
} from '../utils/securityCrypto';

export interface AdminDuelRoomSummary {
  pin: string;
  hostUserId: string;
  hostName: string;
  hostElo: number;
  guestUserId: string | null;
  guestName: string | null;
  subjectId: string;
  status: 'WAITING' | 'PLAYING' | 'FINISHED';
  createdAt: number;
  updatedAt: number;
  hostScore: number;
  guestScore: number;
}
import { installSourceGuard, removeSourceGuard } from '../utils/sourceGuard';
import { runSystemSelfDiagnosticsAndAutoFix } from '../utils/selfDiagnosticEngine';
import { soundManager, setSoundEnabled } from '../utils/soundEffects';
import {
  ToastProvider,
  useToast,
  useToastActions,
  type ToastMessage,
} from './ToastContext';
import { AuthProvider, useAuth, type AuthContextValue } from './AuthContext';
import { ExamProvider, useExam, type ExamContextValue } from './ExamContext';
import {
  ClassroomProvider,
  useClassroom,
  type ClassroomContextValue,
} from './ClassroomContext';
import {
  parseRouteFromHash,
  formatRouteHash,
  isProtectedRoute,
  canAccessRouteForRole,
  getDefaultRouteForRole,
} from '../utils/hashRouter';
import { countDistinctSubmittedAssignments } from '../utils/examSessionRecovery';
import { clearChatMediaBlobCache } from '../features/chat/chatApi';

export type AppRoute =
  | 'not-found'
  | 'landing'
  | 'auth'
  | 'join-class'
  | 'waiting-approval'
  | 'dashboard'
  | 'learn'
  | 'phong-lab'
  | 'exam_hub'
  | 'exam'
  | 'arena'
  | 'chat'
  | 'leaderboard'
  | 'feedback'
  | 'teacher'
  | 'admin';

export interface ArenaPresetRequest {
  subjectId: string;
  gradeCode?: NoctoriumGradeCode | 'ALL';
  targetMaDang?: string;
  title?: string;
}

export type { ToastMessage };
export { useToast, useAuth, useExam, useClassroom };

interface AppContextValue {
  route: AppRoute;
  setRoute: (route: AppRoute) => void;
  selectedGrade: GradeLevel | 'ALL';
  setSelectedGrade: (grade: GradeLevel | 'ALL') => void;
  activeSubjectId: string;
  setActiveSubjectId: (id: string) => void;
  noctoriumExamRequest: NoctoriumExamSessionRequest | null;
  launchNoctoriumExam: (req: NoctoriumExamSessionRequest) => void;
  clearNoctoriumExam: () => void;
  arenaPreset: ArenaPresetRequest | null;
  launchNoctoriumArena: (preset: ArenaPresetRequest) => void;
  clearArenaPreset: () => void;
  formulaHandbookOpen: boolean;
  setFormulaHandbookOpen: (open: boolean) => void;
  currentUser: ClientUser | null;
  users: ClientUser[];
  subjects: Subject[];
  questions: Question[];
  flashcards: FlashcardItem[];
  examAttempts: ExamAttempt[];
  appeals: FairnessAppeal[];
  auditLogs: AuditLogEntry[];
  dailyQuests: DailyQuest[];
  // v2.0 Enterprise States
  srsMetadata: Record<string, SrsCardMetadata>;
  studyHeatmap: StudyActivityDay[];
  knowledgeGaps: KnowledgeGapItem[];
  liveTournaments: LiveTournament[];
  mistakeNotebook: MistakeEntry[];
  toasts: ToastMessage[];
  addToast: (type: ToastMessage['type'], title: string, message: string) => void;
  removeToast: (id: string) => void;
  // Module 1 & 2: Global Theme & Sound Controls
  themeMode: ThemeMode;
  resolvedTheme: 'light' | 'dark';
  setThemeMode: (mode: ThemeMode) => void;
  cycleThemeMode: () => void;
  isSoundMuted: boolean;
  toggleSoundMuted: () => void;
  // Auth Actions & Brute-Force Protection
  failedLoginCount: number;
  lockoutUntilMs: number;
  mathChallenge: { prompt: string; expected: number };
  refreshMathChallenge: () => void;
  login: (
    identifier: string,
    password: string,
    rememberDevice?: boolean,
    mathChallengeAnswer?: string,
    turnstileToken?: string
  ) => Promise<{
    success: boolean;
    error?: string;
    isBanned?: boolean;
    bannedUser?: ClientUser;
    user?: ClientUser;
    requiresMathChallenge?: boolean;
    lockedSecondsRemaining?: number;
  }>;
  demoJudgeEnabled: boolean;
  loginAsJudgeDemo: (role: 'STUDENT' | 'TEACHER') => Promise<{ success: boolean; error?: string }>;
  registerStudent: (payload: {
    turnstileToken?: string;
    fullName: string;
    username: string;
    email: string;
    password: string;
    schoolName: string;
    className: string;
    schoolStudentCode?: string;
    textbookSet: TextbookSet;
    selectedSubjects: string[];
  }) => Promise<{ success: boolean; error?: string; user?: ClientUser }>;
  logout: () => void;
  // Learning, Exam & Arena 1v1 Actions
  updateFlashcardStatus: (id: string, status: 'FORGOT' | 'VAGUE' | 'MASTERED') => void;
  rateFlashcardSm2: (flashcardId: string, quality: 1 | 3 | 4 | 5) => void;
  resetFlashcardsSm2: (flashcardIds?: string[]) => void;
  recordExamAttempt: (attempt: ExamAttempt) => void;
  recordArenaMatchResult: (payload: {
    pin?: string;
    opponentName: string;
    opponentElo: number;
    myScore: number;
    oppScore: number;
    subjectId: string;
  }) => { eloDelta: number; xpEarned: number; newElo: number } | null;
  recordMistakeEntry: (payload: {
    questionId: string;
    subjectId: string;
    topicName: string;
    studentWrongAnswer: string;
    correctAnswer: string;
  }) => void;
  recordMistakeRedoSuccess: (mistakeId: string) => void;
  submitFairnessAppeal: (payload: {
    attemptId?: string;
    questionId?: string;
    appealType: FairnessAppeal['appealType'];
    studentReason: string;
  }) => void;
  // Admin Portal Actions (exclusively for SUPER_ADMIN)
  systemSettings: SystemSettings;
  adminDuelRooms: AdminDuelRoomSummary[];
  adminCreateQuestion: (
    newQ: Omit<Question, 'id' | 'isVerified'> & { isVerified?: boolean }
  ) => Promise<Question | null>;
  adminUpdateQuestion: (
    questionId: string,
    updates: Partial<Omit<Question, 'id'>>
  ) => Promise<boolean>;
  adminDeleteQuestion: (questionId: string) => Promise<boolean>;
  adminCloneQuestion: (questionId: string) => Promise<Question | null>;
  adminToggleVerifyQuestion: (questionId: string, isVerified: boolean) => Promise<boolean>;
  adminUpsertSubject: (payload: Partial<Subject> & { name: string }) => Promise<Subject | null>;
  adminDeleteSubject: (subjectId: string) => Promise<boolean>;
  adminUpsertFlashcard: (
    payload: Partial<FlashcardItem> & {
      subjectId: string;
      frontTitle: string;
      backExplanation: string;
    }
  ) => Promise<FlashcardItem | null>;
  adminDeleteFlashcard: (flashcardId: string) => Promise<boolean>;
  adminCreateUser: (payload: {
    fullName: string;
    username: string;
    email: string;
    password: string;
    role: UserRole;
    grade?: GradeLevel;
    className?: string;
    schoolName?: string;
    schoolStudentCode?: string;
    textbookSet?: TextbookSet;
    eloRating?: number;
    xpPoints?: number;
    trustScore?: number;
  }) => Promise<{ success: boolean; error?: string; user?: ClientUser }>;
  adminUpdateUser: (
    userId: string,
    updates: Partial<
      Pick<
        User,
        | 'fullName'
        | 'username'
        | 'email'
        | 'role'
        | 'grade'
        | 'className'
        | 'schoolName'
        | 'schoolStudentCode'
        | 'textbookSet'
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
    > & { eloDelta?: number }
  ) => Promise<{ success: boolean; error?: string }>;
  adminRefreshUsers: () => Promise<boolean>;
  adminDeleteUser: (userId: string) => Promise<{ success: boolean; error?: string }>;
  adminResetUserPassword: (
    userId: string,
    newPassword: string
  ) => Promise<{ success: boolean; error?: string }>;
  adminResolveAttemptFlag: (
    attemptId: string,
    decision: 'CONFIRM_CHEAT' | 'CLEAR_FLAG' | 'BAN_USER',
    options?: { eloDelta?: number; trustDelta?: number }
  ) => Promise<void>;
  adminDeleteAttempt: (attemptId: string) => Promise<boolean>;
  adminResolveAppeal: (
    appealId: string,
    status: 'APPROVED' | 'REJECTED',
    adminResponse: string,
    options?: { eloDelta?: number; trustDelta?: number }
  ) => Promise<void>;
  adminUpdateUserTrustOrBan: (
    userId: string,
    updates: { trustScore?: number; isBanned?: boolean; banReason?: string; eloDelta?: number }
  ) => Promise<void>;
  adminCreateTournament: (payload: {
    title: string;
    subjectId: string;
    durationMinutes: number;
    questionCount: number;
    status?: 'UPCOMING' | 'LIVE' | 'COMPLETED';
    matrixConfig?: LiveTournament['matrixConfig'];
    scheduledStartAt?: string;
    scheduledEndAt?: string;
  }) => Promise<LiveTournament | null>;
  adminUpdateTournament: (
    tournamentId: string,
    updates: Partial<Omit<LiveTournament, 'id'>>
  ) => Promise<boolean>;
  adminToggleTournamentStatus: (
    tournamentId: string,
    status: 'UPCOMING' | 'LIVE' | 'COMPLETED'
  ) => Promise<void>;
  adminDeleteTournament: (tournamentId: string) => Promise<boolean>;
  adminKickTournamentParticipant: (
    tournamentId: string,
    participantUserId: string
  ) => Promise<boolean>;
  adminRefreshDuelRooms: () => Promise<AdminDuelRoomSummary[]>;
  adminCloseDuelRoom: (pin: string) => Promise<boolean>;
  adminImportQuestionsJson: (jsonStr: string) => Promise<{
    success: boolean;
    count: number;
    error?: string;
  }>;
  adminUpdateSystemSettings: (
    updates: Partial<SystemSettings>
  ) => Promise<{ success: boolean; error?: string; settings?: SystemSettings }>;
  adminExportSystemBackup: () => Promise<Record<string, unknown> | null>;
  adminRestoreSystemBackup: (
    backupInput: unknown
  ) => Promise<{ success: boolean; error?: string }>;
  // Feedback & Community Voice Hub State & Actions
  feedbackItems: FeedbackItem[];
  submitFeedback: (payload: {
    category: FeedbackCategory;
    subjectId?: string;
    rating: 1 | 2 | 3 | 4 | 5;
    moodTag: FeedbackItem['moodTag'];
    title: string;
    content: string;
    attachedContext?: FeedbackItem['attachedContext'];
  }) => { success: boolean; error?: string };
  toggleFeedbackUpvote: (feedbackId: string) => void;
  adminManageFeedback: (
    feedbackId: string,
    updates: {
      status?: FeedbackStatus;
      isPinned?: boolean;
      replyText?: string;
    }
  ) => Promise<void>;
  adminDeleteFeedback: (feedbackId: string) => Promise<boolean>;
  // Canva-Style Teacher Verification & LMS Classroom State & Actions
  teacherApplications: CanvaTeacherApplication[];
  classrooms: ClassroomGrade10[];
  refreshClassrooms: () => Promise<void>;
  registerTeacherCanvaFlow: (payload: {
    turnstileToken?: string;
    fullName: string;
    username: string;
    email: string;
    password: string;
    phoneNumber: string;
    schoolName: string;
    provinceCity: string;
    primarySubjectId: string;
    assignedClassNames: string[];
    yearsOfExperience: number;
    proofDocType: TeacherProofDocumentType;
    proofImageDataUrl: string;
    portfolioOrNote: string;
  }) => Promise<{ success: boolean; error?: string; user?: ClientUser }>;
  resubmitTeacherProofImage: (
    applicationId: string,
    newProofDocType: TeacherProofDocumentType,
    newProofImageDataUrl: string,
    note?: string
  ) => Promise<void>;
  adminReviewTeacherApplication: (
    applicationId: string,
    decision: 'VERIFIED_EDUCATOR' | 'NEEDS_MORE_INFO' | 'REJECTED',
    feedbackMessage: string,
    threePointCheck: {
      fullNameMatched: boolean;
      schoolNameMatched: boolean;
      activeAcademicYearVerified: boolean;
    }
  ) => Promise<void>;
  adminCreateClassroom: (payload: {
    className: string;
    schoolName?: string;
    grade?: GradeLevel;
    textbookSet?: TextbookSet;
    primarySubjectId?: string;
    teacherId?: string;
    announcementBanner?: string;
  }) => Promise<ClassroomGrade10 | null>;
  adminUpdateClassroom: (
    classroomId: string,
    updates: Partial<
      Pick<
        ClassroomGrade10,
        | 'className'
        | 'schoolName'
        | 'grade'
        | 'textbookSet'
        | 'primarySubjectId'
        | 'teacherId'
        | 'teacherFullName'
        | 'teacherEmail'
        | 'staffAssignments'
        | 'announcementBanner'
        | 'autoApproveJoinRequests'
      >
    >
  ) => Promise<boolean>;
  adminTransferTeacherClassrooms: (
    fromTeacherId: string,
    toTeacherId: string,
    classroomIds?: string[]
  ) => Promise<{ success: boolean; error?: string; transferredCount?: number }>;
  adminDeleteClassroom: (classroomId: string) => Promise<boolean>;
  adminUpdateAssignment: (
    classroomId: string,
    assignmentId: string,
    updates: Partial<Pick<ClassroomAssignment, 'title' | 'isPublished' | 'dueDate' | 'durationMinutes'>>
  ) => Promise<boolean>;
  adminDeleteAssignment: (classroomId: string, assignmentId: string) => Promise<boolean>;
  teacherCreateClassroom: (payload: {
    className: string;
    schoolName: string;
    textbookSet: TextbookSet;
    primarySubjectId: string;
    announcementBanner: string;
  }) => ClassroomGrade10 | null;
  teacherUpdateClassroom: (
    classroomId: string,
    updates: {
      className?: string;
      schoolName?: string;
      textbookSet?: TextbookSet;
      primarySubjectId?: string;
      announcementBanner?: string;
      autoApproveJoinRequests?: boolean;
      regenerateInviteCode?: boolean;
    }
  ) => void;
  teacherDeleteClassroom: (classroomId: string) => void;
  teacherAddStudentToClass: (
    classroomId: string,
    studentPayload: {
      fullName: string;
      email: string;
      groupTeamName: string;
    }
  ) => void;
  teacherRemoveStudentFromClass: (classroomId: string, studentUserId: string) => void;
  teacherResolveJoinRequest: (
    classroomId: string,
    studentUserId: string,
    decision: 'APPROVE' | 'REJECT'
  ) => void;
  teacherUpdateStudentRoster: (
    classroomId: string,
    studentUserId: string,
    updates: {
      groupTeamName?: string;
      rosterStatus?: StudentRosterStatus;
      teacherPrivateNote?: string;
      xpBonusDelta?: number;
      grantRetakeToken?: boolean;
    }
  ) => void;
  teacherCreateAssignment: (
    classroomId: string,
    payload: {
      title: string;
      description: string;
      subjectId: string;
      chapterNumber: number;
      deliveryMode: AssignmentDeliveryMode;
      durationMinutes: number;
      dueDate: string;
      strictAntiCheat: boolean;
      allowFormulaSheet: boolean;
      questionIds: string[];
      attachments: UploadedAttachmentFile[];
      rubricCriteria: GradingRubricCriterion[];
    }
  ) => void;
  teacherUpdateAssignment: (
    classroomId: string,
    assignmentId: string,
    updates: Partial<
      Pick<
        ClassroomAssignment,
        | 'title'
        | 'description'
        | 'subjectId'
        | 'chapterNumber'
        | 'deliveryMode'
        | 'durationMinutes'
        | 'dueDate'
        | 'strictAntiCheat'
        | 'allowFormulaSheet'
        | 'questionIds'
        | 'attachments'
        | 'rubricCriteria'
        | 'isPublished'
      >
    >
  ) => void;
  teacherDuplicateAssignment: (classroomId: string, assignmentId: string) => void;
  teacherSendAssignmentReminder: (classroomId: string, assignmentId: string) => void;
  teacherDeleteAssignment: (classroomId: string, assignmentId: string) => void;
  teacherCreateQuestion: (newQ: Omit<Question, 'id' | 'isVerified'>) => Question | null;
  teacherCreateFlashcard: (payload: Pick<FlashcardItem, 'classroomId' | 'subjectId' | 'chapterNumber' | 'frontTitle' | 'frontPrompt' | 'backExplanation'>) => Promise<FlashcardItem | null>;
  teacherUpdateQuestion: (questionId: string, updates: Partial<Omit<Question, 'id'>>) => void;
  teacherDeleteQuestion: (questionId: string) => void;
  teacherGradeSubmission: (
    classroomId: string,
    assignmentId: string,
    submissionId: string,
    payload: {
      finalScoreScale10: number;
      rubricScores?: Record<string, number>;
      teacherFeedbackComment: string;
      xpBonusAwarded: number;
      gradingStatus?: StudentHomeworkSubmission['gradingStatus'];
      integrityStatus?: StudentHomeworkSubmission['integrityStatus'];
    }
  ) => void;
  studentJoinClassroom: (inviteCode: string) => Promise<{
    success: boolean;
    error?: string;
    classroom?: ClassroomGrade10;
  }>;
  studentSubmitAssignment: (
    classroomId: string,
    assignmentId: string,
    payload: {
      autoGradedScore10?: number;
      writtenWorkLatexOrText?: string;
      pythonCodeSubmitted?: string;
      tabSwitchCount?: number;
      timeSpentSeconds?: number;
    }
  ) => Promise<boolean>;
  // Autonomous Self-Diagnostics & Security Hardening Center
  diagnosticResults: DiagnosticCheckResult[];
  runSelfDiagnosticsAndAutoFix: () => DiagnosticCheckResult[];
  strictSourceProtection: boolean;
  setStrictSourceProtection: (enabled: boolean) => void;
  runSecurityPenetrationSelfTest: () => {
    passed: boolean;
    timestamp: string;
    checks: {
      id: string;
      title: string;
      status: 'PASSED' | 'FAILED';
      detail: string;
    }[];
  };
}

const AppContext = createContext<AppContextValue | null>(null);

const BASE_QUESTION_BANK: Question[] = [...SEED_QUESTIONS];

let cachedExtraQuestionBank: Question[] | null = null;
let extraQuestionBankPromise: Promise<Question[]> | null = null;

async function loadExtraQuestionBanks(): Promise<Question[]> {
  if (cachedExtraQuestionBank) return cachedExtraQuestionBank;
  if (!extraQuestionBankPromise) {
    extraQuestionBankPromise = Promise.all([
      import('../data/multiSubjectQuestions'),
      import('../data/noctoriumMathQuestions'),
      import('../data/mathCoreQuestions'),
      import('../data/gdpt2018QuestionBank'),
    ])
      .then(([multiMod, nocMod, mathMod, gdptMod]) => {
        const combined: Question[] = [
          ...multiMod.MULTI_SUBJECT_QUESTIONS,
          ...nocMod.NOCTORIUM_MATH_QUESTIONS,
          ...mathMod.MATH_CORE_PDF_QUESTIONS,
          ...gdptMod.GDPT2018_QUESTION_BANK,
        ];
        cachedExtraQuestionBank = combined;
        return combined;
      })
      .catch(() => {
        extraQuestionBankPromise = null;
        return [];
      });
  }
  return extraQuestionBankPromise;
}

const EMPTY_TOASTS: ToastMessage[] = [];

function useStableAction<Args extends unknown[], R>(
  fn: (...args: Args) => R
): (...args: Args) => R {
  const fnRef = useRef(fn);
  fnRef.current = fn;
  return useCallback((...args: Args) => fnRef.current(...args), []);
}

const STORAGE_KEY = 'g10_universe_master_state_v2';
const LEGACY_STORAGE_KEY = 'deep_learning_prod_v1';
const SESSION_KEY = 'g10_universe_active_session';

function generateMathChallengePair(): { prompt: string; expected: number } {
  const a = 3 + Math.floor(Math.random() * 14);
  const b = 2 + Math.floor(Math.random() * 12);
  const c = 1 + Math.floor(Math.random() * 6);
  return {
    prompt: `${a} × ${c} + ${b} = ?`,
    expected: a * c + b,
  };
}

function readEncryptedMasterVault(): {
  parsed: Record<string, unknown> | null;
  tampered: boolean;
} {
  try {
    const raw =
      localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return { parsed: null, tampered: false };
    const result = verifyAndDecryptVaultState<Record<string, unknown>>(raw);
    if (result.valid && result.data) {
      return { parsed: result.data, tampered: false };
    }
    return { parsed: null, tampered: true };
  } catch {
    return { parsed: null, tampered: true };
  }
}

function parseGoogleOAuthFromLocation(): { code: string | null; error: string | null } {
  if (typeof window === 'undefined' || !window.location) {
    return { code: null, error: null };
  }
  const rawHash = typeof window.location.hash === 'string' ? window.location.hash : '';
  const rawSearch = typeof window.location.search === 'string' ? window.location.search : '';

  // Support both `#google_code=...` / `#/landing?google_code=...` and `?google_code=...`.
  const hashQuery = rawHash.includes('?') ? rawHash.slice(rawHash.indexOf('?') + 1) : rawHash.replace(/^#\/?/, '');
  const hashParams = new URLSearchParams(hashQuery);
  const searchParams = new URLSearchParams(rawSearch.replace(/^\?/, ''));

  return {
    code: hashParams.get('google_code') || searchParams.get('google_code'),
    error: hashParams.get('google_error') || searchParams.get('google_error'),
  };
}

const AppProviderInner: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { addToast, removeToast } = useToastActions();
  const [initialVault] = useState(() => readEncryptedMasterVault());
  // Capture Google OAuth callback hash/query synchronously before route normalization rewrites URL hash.
  const initialGoogleOAuthRef = React.useRef<{ code: string | null; error: string | null }>(
    parseGoogleOAuthFromLocation()
  );
  const pendingHashRouteRef = React.useRef<AppRoute | null>(null);
  const [route, setRouteState] = useState<AppRoute>(() => {
    if (typeof window !== 'undefined') {
      const parsed = parseRouteFromHash(window.location.hash);
      if (parsed) return parsed;
    }
    return 'landing';
  });
  const [selectedGrade, setSelectedGradeState] = useState<GradeLevel | 'ALL'>('ALL');
  const [activeSubjectId, setActiveSubjectId] = useState<string>('math10');
  const [noctoriumExamRequest, setNoctoriumExamRequest] =
    useState<NoctoriumExamSessionRequest | null>(null);
  const [arenaPreset, setArenaPreset] = useState<ArenaPresetRequest | null>(null);
  const [formulaHandbookOpen, setFormulaHandbookOpen] = useState<boolean>(false);
  const [failedLoginCount, setFailedLoginCount] = useState<number>(0);
  const [demoJudgeEnabled, setDemoJudgeEnabled] = useState<boolean>(false);
  const [lockoutUntilMs, setLockoutUntilMs] = useState<number>(0);
  const [mathChallenge, setMathChallenge] = useState<{ prompt: string; expected: number }>(() =>
    generateMathChallengePair()
  );
  const [strictSourceProtection, setStrictSourceProtection] = useState<boolean>(false);

  const refreshMathChallenge = useCallback(() => {
    setMathChallenge(generateMathChallengePair());
  }, []);

  const [themeMode, setThemeModeState] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem('g10_theme_mode');
      if (saved === 'light' || saved === 'dark' || saved === 'system') return saved;
    } catch {}
    return 'light';
  });

  const [resolvedTheme, setResolvedTheme] = useState<'light' | 'dark'>('light');
  const [isSoundMuted, setIsSoundMuted] = useState<boolean>(() => soundManager.getMuted());

  const applyResolvedThemeToDom = useCallback((mode: ThemeMode) => {
    if (typeof window === 'undefined') return;
    const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
    const isDark = mode === 'dark' || (mode === 'system' && prefersDark);
    document.documentElement.classList.toggle('dark', isDark);
    setResolvedTheme(isDark ? 'dark' : 'light');
  }, []);

  const setThemeMode = useCallback(
    (mode: ThemeMode) => {
      setThemeModeState(mode);
      try {
        localStorage.setItem('g10_theme_mode', mode);
      } catch {}
      applyResolvedThemeToDom(mode);
    },
    [applyResolvedThemeToDom]
  );

  const cycleThemeMode = useCallback(() => {
    const next: ThemeMode =
      themeMode === 'light' ? 'dark' : themeMode === 'dark' ? 'system' : 'light';
    setThemeMode(next);
  }, [themeMode, setThemeMode]);

  useEffect(() => {
    applyResolvedThemeToDom(themeMode);
    if (themeMode !== 'system' || typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = () => applyResolvedThemeToDom('system');
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, [themeMode, applyResolvedThemeToDom]);

  const toggleSoundMuted = useCallback(() => {
    const nextMuted = !soundManager.getMuted();
    setSoundEnabled(!nextMuted);
    setIsSoundMuted(nextMuted);
  }, []);

  const setSelectedGrade = useCallback((grade: GradeLevel | 'ALL') => {
    setSelectedGradeState(grade);
    if (grade === 10) setActiveSubjectId('math10');
    else if (grade === 11) setActiveSubjectId('math11');
    else if (grade === 12) setActiveSubjectId('math12');
  }, []);

  const [users, setUsers] = useState<User[]>(() => {
    const parsed = initialVault.parsed;
    if (parsed && Array.isArray(parsed.users) && parsed.users.length > 0) {
      const seedById = new Map(SEED_USERS.map((u) => [u.id, u]));
      const rootEmail = 'quantri.deeplearning@thpt-fpt.edu.vn';
      const rootSeed = SEED_USERS.find((u) => userMatchesIdentifier(u, rootEmail));
      const hydrated = (parsed.users as unknown[])
        .map((raw) => {
          const rawId =
            raw && typeof raw === 'object' && typeof (raw as { id?: unknown }).id === 'string'
              ? (raw as { id: string }).id.trim()
              : '';
          return normalizeHydratedUser(raw, seedById.get(rawId));
        })
        .filter((u): u is User => Boolean(u));

      const hasAdmin = hydrated.some(
        (u) => userMatchesIdentifier(u, rootEmail) || (rootSeed ? u.id === rootSeed.id : false)
      );
      if (hasAdmin) {
        return hydrated.map((u) => {
          const normalizedPwd = u.password
            ? isPbkdf2PasswordHash(u.password)
              ? u.password
              : hashPasswordWithSalt(u.password)
            : '';
          if ((userMatchesIdentifier(u, rootEmail) || (rootSeed && u.id === rootSeed.id)) && rootSeed) {
            return {
              ...u,
              email: u.email || rootSeed.email,
              username: u.username || rootSeed.username,
              password: rootSeed.password,
              role: 'SUPER_ADMIN',
              isImmutableRoot: true,
              isRankedEligible: false,
              isBanned: false,
            };
          }
          return { ...u, password: normalizedPwd };
        });
      }
    }
    return SEED_USERS;
  });

  const toClientUser = useCallback((rawUser: User): ClientUser => {
    const { password: _, ...clientUser } = rawUser;
    return clientUser;
  }, []);

  const [currentUser, setCurrentUser] = useState<ClientUser | null>(() => {
    clearLegacySessionStorage();
    setActiveSessionToken(null);
    return null;
  });

  const [subjects, setSubjects] = useState<Subject[]>(() => {
    const parsed = initialVault.parsed;
    if (parsed && Array.isArray(parsed.subjects) && parsed.subjects.length > 0) {
      return upgradePlaceholderSubjects(parsed.subjects as Subject[], SEED_SUBJECTS);
    }
    return SEED_SUBJECTS;
  });
  const [deletedQuestionIds, setDeletedQuestionIds] = useState<string[]>(() => {
    const parsed = initialVault.parsed;
    if (parsed && Array.isArray(parsed.deletedQuestionIds)) {
      return parsed.deletedQuestionIds as string[];
    }
    return [];
  });
  const [extraBaseQuestions, setExtraBaseQuestions] = useState<Question[]>(
    () => cachedExtraQuestionBank ?? []
  );
  const [questions, setQuestions] = useState<Question[]>(() => {
    const baseQuestions = cachedExtraQuestionBank
      ? [...BASE_QUESTION_BANK, ...cachedExtraQuestionBank]
      : BASE_QUESTION_BANK;
    const parsed = initialVault.parsed;
    const deleted =
      parsed && Array.isArray(parsed.deletedQuestionIds)
        ? (parsed.deletedQuestionIds as string[])
        : [];
    const custom =
      parsed && Array.isArray(parsed.customQuestions)
        ? (parsed.customQuestions as Question[])
        : [];
    return mergeQuestionBank(baseQuestions, custom, deleted);
  });
  const [flashcards, setFlashcards] = useState<FlashcardItem[]>(() => {
    const parsed = initialVault.parsed;
    if (parsed && Array.isArray(parsed.flashcards) && parsed.flashcards.length > 0) {
      return parsed.flashcards as FlashcardItem[];
    }
    return GDPT2018_FLASHCARDS.length > 0 ? GDPT2018_FLASHCARDS : SEED_FLASHCARDS;
  });
  const [systemSettings, setSystemSettings] = useState<SystemSettings>(() => {
    const parsed = initialVault.parsed;
    if (parsed && parsed.systemSettings && typeof parsed.systemSettings === 'object') {
      return {
        ...DEFAULT_SYSTEM_SETTINGS,
        ...(parsed.systemSettings as Partial<SystemSettings>),
        matrixConfig: {
          ...DEFAULT_SYSTEM_SETTINGS.matrixConfig,
          ...((parsed.systemSettings as Partial<SystemSettings>).matrixConfig || {}),
        },
        tabSwitchConfig: {
          ...DEFAULT_SYSTEM_SETTINGS.tabSwitchConfig,
          ...((parsed.systemSettings as Partial<SystemSettings>).tabSwitchConfig || {}),
        },
      };
    }
    return DEFAULT_SYSTEM_SETTINGS;
  });
  const [adminDuelRooms, setAdminDuelRooms] = useState<AdminDuelRoomSummary[]>([]);

  const [examAttempts, setExamAttempts] = useState<ExamAttempt[]>(() => {
    const parsed = initialVault.parsed;
    if (parsed && Array.isArray(parsed.examAttempts)) {
      return parsed.examAttempts as ExamAttempt[];
    }
    return SEED_EXAM_ATTEMPTS;
  });

  const [appeals, setAppeals] = useState<FairnessAppeal[]>(() => {
    const parsed = initialVault.parsed;
    if (parsed && Array.isArray(parsed.appeals)) {
      return parsed.appeals as FairnessAppeal[];
    }
    return SEED_APPEALS;
  });

  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>(() => {
    const baseLogs =
      initialVault.parsed && Array.isArray(initialVault.parsed.auditLogs)
        ? (initialVault.parsed.auditLogs as AuditLogEntry[])
        : SEED_AUDIT_LOGS;
    if (initialVault.tampered) {
      const tamperEntry: AuditLogEntry = {
        id: `aud_tamper_${Date.now()}`,
        actorEmail: 'SECURITY_VAULT_GUARD',
        actionType: 'STORAGE_TAMPERING_DETECTED',
        targetId: STORAGE_KEY,
        beforeValue: 'CORRUPTED_OR_FORGED_HMAC',
        afterValue: 'RESTORED_CLEAN_SEED_STATE',
        timestamp: new Date().toISOString(),
      };
      return [tamperEntry, ...baseLogs];
    }
    return baseLogs;
  });

  const [dailyQuests, setDailyQuests] = useState<DailyQuest[]>(() => {
    const todayStr = new Date().toISOString().slice(0, 10);
    let storedDate = '';
    try {
      storedDate = localStorage.getItem('uniknow_daily_quest_date_v1') || '';
      if (storedDate !== todayStr) {
        localStorage.setItem('uniknow_daily_quest_date_v1', todayStr);
      }
    } catch {}
    const parsed = initialVault.parsed;
    if (
      storedDate === todayStr &&
      parsed &&
      Array.isArray(parsed.dailyQuests) &&
      parsed.dailyQuests.length > 0
    ) {
      return parsed.dailyQuests as DailyQuest[];
    }
    return SEED_DAILY_QUESTS;
  });

  // v2.0 Enterprise States
  const [srsMetadata, setSrsMetadata] = useState<Record<string, SrsCardMetadata>>(() => {
    const parsed = initialVault.parsed;
    if (parsed && parsed.srsMetadata && typeof parsed.srsMetadata === 'object') {
      return sanitizeSrsMetadataMap(parsed.srsMetadata as Record<string, SrsCardMetadata>);
    }
    return SEED_SRS_METADATA;
  });

  const [studyHeatmap, setStudyHeatmap] = useState<StudyActivityDay[]>(() => {
    const parsed = initialVault.parsed;
    if (parsed && Array.isArray(parsed.studyHeatmap) && parsed.studyHeatmap.length > 0) {
      return parsed.studyHeatmap as StudyActivityDay[];
    }
    return SEED_STUDY_HEATMAP;
  });

  const [mistakeNotebook, setMistakeNotebook] = useState<MistakeEntry[]>(() => {
    const parsed = initialVault.parsed;
    if (parsed && Array.isArray(parsed.mistakeNotebook)) {
      return parsed.mistakeNotebook as MistakeEntry[];
    }
    return SEED_MISTAKE_NOTEBOOK;
  });

  const knowledgeGaps = useMemo<KnowledgeGapItem[]>(() => {
    if (SEED_KNOWLEDGE_GAPS.length > 0) return SEED_KNOWLEDGE_GAPS;
    const grouped = new Map<string, KnowledgeGapItem>();
    for (const m of mistakeNotebook) {
      if (m.isCleared) continue;
      const key = `${m.subjectId}:${m.topicName}`;
      const existing = grouped.get(key);
      if (existing) {
        const nextAcc = Math.max(15, existing.accuracyPercent - 10);
        existing.accuracyPercent = nextAcc;
        existing.severity = nextAcc < 45 ? 'CRITICAL' : 'MODERATE';
        if (m.questionId && !existing.recommendedQuestionIds.includes(m.questionId)) {
          existing.recommendedQuestionIds.push(m.questionId);
        }
      } else {
        const acc = Math.min(80, Math.max(25, 35 + m.redoSuccessCount * 15));
        grouped.set(key, {
          subjectId: m.subjectId,
          subjectName: subjects.find((s) => s.id === m.subjectId)?.name || m.subjectId.toUpperCase(),
          chapterNumber: 1,
          topicName: m.topicName,
          accuracyPercent: acc,
          avgSolveTimeSeconds: 60,
          standardSolveTimeSeconds: 45,
          severity: acc < 45 ? 'CRITICAL' : 'MODERATE',
          recommendedQuestionIds: m.questionId ? [m.questionId] : [],
        });
      }
    }
    return Array.from(grouped.values()).slice(0, 6);
  }, [mistakeNotebook, subjects]);

  const [liveTournaments, setLiveTournaments] = useState<LiveTournament[]>(() => {
    const parsed = initialVault.parsed;
    if (parsed && Array.isArray(parsed.liveTournaments) && parsed.liveTournaments.length > 0) {
      return parsed.liveTournaments as LiveTournament[];
    }
    return SEED_LIVE_TOURNAMENTS;
  });
  const [feedbackItems, setFeedbackItems] = useState<FeedbackItem[]>(() => {
    const parsed = initialVault.parsed;
    if (parsed && Array.isArray(parsed.feedbackItems) && parsed.feedbackItems.length > 0) {
      return parsed.feedbackItems as FeedbackItem[];
    }
    return SEED_FEEDBACK_ITEMS;
  });
  const [teacherApplications, setTeacherApplications] = useState<
    CanvaTeacherApplication[]
  >(() => {
    const parsed = initialVault.parsed;
    if (
      parsed &&
      Array.isArray(parsed.teacherApplications) &&
      parsed.teacherApplications.length > 0
    ) {
      return parsed.teacherApplications as CanvaTeacherApplication[];
    }
    return SEED_TEACHER_APPLICATIONS;
  });
  const [classrooms, setClassrooms] = useState<ClassroomGrade10[]>(() => {
    const parsed = initialVault.parsed;
    if (parsed && Array.isArray(parsed.classrooms) && parsed.classrooms.length > 0) {
      const loaded = parsed.classrooms as ClassroomGrade10[];
      const existingIds = new Set(loaded.map((c) => c.id));
      const missingSeeds = SEED_CLASSROOMS.filter((c) => !existingIds.has(c.id));
      return [...loaded, ...missingSeeds];
    }
    return SEED_CLASSROOMS;
  });

  const [diagnosticResults, setDiagnosticResults] = useState<DiagnosticCheckResult[]>(() =>
    runSystemSelfDiagnosticsAndAutoFix({
      users: SEED_USERS,
      subjects: SEED_SUBJECTS,
      questions: SEED_QUESTIONS,
      flashcards: SEED_FLASHCARDS,
      classrooms: SEED_CLASSROOMS,
    }).results
  );

  const customQuestions = useMemo(() => {
    const baseMap = new Map(
      [...BASE_QUESTION_BANK, ...extraBaseQuestions].map((q) => [q.id, JSON.stringify(q)])
    );
    return questions.filter((q) => {
      const baseJson = baseMap.get(q.id);
      return !baseJson || JSON.stringify(q) !== baseJson;
    });
  }, [questions, extraBaseQuestions]);

  useEffect(() => {
    if (extraBaseQuestions.length > 0) return;
    const needsFullBank =
      currentUser !== null ||
      route === 'dashboard' ||
      route === 'learn' ||
      route === 'exam_hub' ||
      route === 'exam' ||
      route === 'arena' ||
      route === 'teacher' ||
      route === 'admin';
    if (!needsFullBank) return;

    let cancelled = false;
    void loadExtraQuestionBanks().then((extra) => {
      if (cancelled || extra.length === 0) return;
      setExtraBaseQuestions(extra);
      setQuestions((prev) =>
        mergeQuestionBank([...BASE_QUESTION_BANK, ...extra], prev, deletedQuestionIds)
      );
    });
    return () => {
      cancelled = true;
    };
  }, [route, currentUser, extraBaseQuestions.length, deletedQuestionIds]);

  // Save all persistent state slices inside encrypted & HMAC-signed Vault
  useEffect(() => {
    const payload = {
      users,
      subjects,
      flashcards,
      deletedQuestionIds,
      systemSettings,
      feedbackItems,
      teacherApplications,
      classrooms,
      examAttempts,
      mistakeNotebook,
      srsMetadata,
      studyHeatmap,
      dailyQuests,
      auditLogs,
      customQuestions,
      appeals,
      liveTournaments,
    };
    try {
      const encrypted = encryptVaultState(payload);
      localStorage.setItem(STORAGE_KEY, encrypted);
      if (localStorage.getItem(LEGACY_STORAGE_KEY)) {
        localStorage.removeItem(LEGACY_STORAGE_KEY);
      }
    } catch (err) {
      const isQuotaErr =
        err instanceof DOMException &&
        (err.name === 'QuotaExceededError' ||
          err.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
          err.code === 22 ||
          err.code === 1014);
      if (isQuotaErr) {
        try {
          const trimmedEncrypted = encryptVaultState({
            ...payload,
            examAttempts: examAttempts.slice(0, 20),
            auditLogs: auditLogs.slice(0, 30),
          });
          localStorage.setItem(STORAGE_KEY, trimmedEncrypted);
        } catch {
          // Ignore if storage quota remains full after pruning
        }
      }
    }
  }, [
    users,
    subjects,
    flashcards,
    deletedQuestionIds,
    systemSettings,
    feedbackItems,
    teacherApplications,
    classrooms,
    examAttempts,
    mistakeNotebook,
    srsMetadata,
    studyHeatmap,
    dailyQuests,
    auditLogs,
    customQuestions,
    appeals,
    liveTournaments,
  ]);

  // Notify user immediately if Vault HMAC signature verification rejected forged localStorage
  useEffect(() => {
    if (initialVault.tampered) {
      addToast(
        'anti-cheat-alert',
        'Cảnh báo Bảo mật: Phát hiện chỉnh sửa dữ liệu Vault!',
        'Không thể xác minh dữ liệu đã lưu trên trình duyệt. Đã tải dữ liệu mặc định.'
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Strict global source protection toggle sync
  useEffect(() => {
    if (!strictSourceProtection) {
      removeSourceGuard();
      return;
    }
    const cleanup = installSourceGuard({
      strictGlobal: true,
      onBlockedEvent: (ev) => {
        addToast(
          'warning',
          'Khiên Bảo Vệ Mã Nguồn',
          `Thao tác (${ev}) bị vô hiệu hóa khi bật chế độ bảo vệ nghiêm ngặt.`
        );
      },
    });
    return () => {
      cleanup();
    };
  }, [strictSourceProtection, addToast]);

  // ============================================================================
  // SERVER-SIDE DATABASE VAULT HYDRATION (Cross-Device Sync)
  // ============================================================================
  const syncUsersToServer = useCallback((userList: User[]) => {
    if (typeof window === 'undefined' || typeof fetch === 'undefined') return;
    const authHeaders = getClientAuthHeaders();
    if (!currentUser) return;
    void fetch('/api/db/users/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders },
      body: JSON.stringify({ users: userList }),
    })
      .then((res) => {
        if (!res.ok) addToast('warning', 'Đồng bộ tài khoản chưa hoàn tất', `Máy chủ trả về mã ${res.status}.`);
      })
      .catch(() => {
        addToast('warning', 'Mất kết nối khi đồng bộ tài khoản', 'Thay đổi chưa được lưu lên máy chủ.');
      });
  }, [currentUser, addToast]);

  const refreshClassrooms = useCallback(async () => {
    const res = await fetch('/api/db/bootstrap', {credentials:'same-origin',headers:getClientAuthHeaders()});
    if (!res.ok) throw new Error('Không tải lại được dữ liệu lớp học.');
    const snapshot = await res.json();
    if (Array.isArray(snapshot.users) && snapshot.users.length) {
      setUsers((prev) => mergeHydratedUsers(prev, snapshot.users));
      setCurrentUser((prev) => {
        if (!prev) return prev;
        const freshSelf = snapshot.users.find((u: User) => u.id === prev.id);
        if (!freshSelf) return prev;
        return {
          ...prev,
          className: freshSelf.className || prev.className,
          grade: freshSelf.grade ?? prev.grade,
          schoolName: freshSelf.schoolName || prev.schoolName,
        };
      });
    }
    if (Array.isArray(snapshot.classrooms)) setClassrooms(snapshot.classrooms);
    if (Array.isArray(snapshot.subjects) && snapshot.subjects.length) setSubjects(snapshot.subjects);
    if (Array.isArray(snapshot.flashcards)) setFlashcards(snapshot.flashcards);
    if (Array.isArray(snapshot.examAttempts)) setExamAttempts(snapshot.examAttempts);
    if (Array.isArray(snapshot.customQuestions)) {
      const baseQs = [...BASE_QUESTION_BANK, ...extraBaseQuestions];
      setQuestions(prev => mergeQuestionBank(prev.length ? prev : baseQs,
        snapshot.customQuestions, snapshot.deletedQuestionIds || []));
    }
  }, [extraBaseQuestions]);

  const syncClassroomsToServer = useCallback((classroomList: ClassroomGrade10[]) => {
    if (typeof window === 'undefined' || typeof fetch === 'undefined') return;
    const authHeaders = getClientAuthHeaders();
    if (!currentUser) return;
    void fetch('/api/db/classrooms/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders },
      body: JSON.stringify({ classrooms: classroomList }),
    })
      .then((res) => {
        if (!res.ok) addToast('warning', 'Đồng bộ lớp học chưa hoàn tất', `Máy chủ trả về mã ${res.status}.`);
      })
      .catch(() => {
        addToast('warning', 'Mất kết nối khi đồng bộ lớp học', 'Thay đổi lớp học chưa được lưu lên máy chủ.');
      });
  }, [currentUser, addToast]);

  const syncQuestionsToServer = useCallback((questionList: Question[]) => {
    if (typeof window === 'undefined' || typeof fetch === 'undefined') return;
    const authHeaders = getClientAuthHeaders();
    if (!currentUser) return;
    void fetch('/api/db/questions/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders },
      body: JSON.stringify({ questions: questionList }),
    })
      .then((res) => {
        if (!res.ok) addToast('warning', 'Đồng bộ câu hỏi chưa hoàn tất', `Máy chủ trả về mã ${res.status}.`);
      })
      .catch(() => {
        addToast('warning', 'Mất kết nối khi đồng bộ câu hỏi', 'Thay đổi câu hỏi chưa được lưu lên máy chủ.');
      });
  }, [currentUser, addToast]);

  const currentUserAuthId = currentUser?.id ?? null;

  // Hydrate public system settings (maintenanceMode, matrixConfig, tabSwitchConfig) even before login
  useEffect(() => {
    if (typeof window === 'undefined' || typeof fetch === 'undefined') return;
    let cancelled = false;
    fetch('/api/system/status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: ({ settings?: Partial<SystemSettings> } & Partial<SystemSettings>) | null) => {
        if (cancelled || !data) return;
        const incoming = data.settings ?? data;
        if (
          typeof incoming.maintenanceMode === 'boolean' ||
          typeof incoming.maintenanceMessage === 'string'
        ) {
          setSystemSettings((prev) => ({
            ...prev,
            ...incoming,
            maintenanceMode:
              typeof incoming.maintenanceMode === 'boolean'
                ? incoming.maintenanceMode
                : prev.maintenanceMode,
            maintenanceMessage:
              typeof incoming.maintenanceMessage === 'string'
                ? incoming.maintenanceMessage
                : prev.maintenanceMessage,
          }));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  // ============================================================================
  // URL HASH ROUTING SYNC (#/dashboard, #/exam, #/arena, #/leaderboard)
  // ============================================================================
  const navigateRoute = useCallback((nextRoute: AppRoute, pushHistory: boolean = true) => {
    setRouteState(nextRoute);
    if (typeof window !== 'undefined') {
      const targetHash = formatRouteHash(nextRoute);
      if (window.location.hash !== targetHash) {
        try {
          if (pushHistory) {
            window.history.pushState({ route: nextRoute }, '', targetHash);
          } else {
            window.history.replaceState({ route: nextRoute }, '', targetHash);
          }
        } catch {
          window.location.hash = targetHash;
        }
      }
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof fetch === 'undefined') return;
    // Wait until pending Google OAuth callback exchange completes before validating session.
    if (initialGoogleOAuthRef.current.code || initialGoogleOAuthRef.current.error) return;
    const authHeaders = getClientAuthHeaders();
    const canProbeCookieSession = typeof window.history !== 'undefined';
    if (!canProbeCookieSession) return;
    let cancelled = false;

    const clearStaleSession = () => {
      setActiveSessionToken(null);
      try {
        localStorage.removeItem(SESSION_KEY);
        sessionStorage.removeItem(SESSION_KEY);
        localStorage.removeItem('dl_thpt_v2_session');
        sessionStorage.removeItem('dl_thpt_v2_session');
      } catch {
        // ignore storage quota errors
      }
    };

    const hydrateAuthenticatedSession = async () => {
      if (!currentUserAuthId) {
        try {
          const meRes = await fetch('/api/auth/me', {
            headers: authHeaders,
            credentials: 'same-origin',
          });
          if (meRes.status === 401) {
            clearStaleSession();
            return;
          }
          if (!meRes.ok) return;
          const data = (await meRes.json()) as { user?: User; token?: string } | null;
          if (cancelled || !data?.user) return;
          const hydratedClientUser = toClientUser(data.user);
          clearLegacySessionStorage();
          setCurrentUser(hydratedClientUser);
          setUsers((prev) => mergeHydratedUsers(prev, [data.user!]));
          if (pendingHashRouteRef.current) {
            const pendingTarget = pendingHashRouteRef.current;
            pendingHashRouteRef.current = null;
            const isAllowedTarget = canAccessRouteForRole(
              pendingTarget,
              hydratedClientUser.role
            );
            const fallbackRoute = getDefaultRouteForRole(hydratedClientUser.role);
            navigateRoute(isAllowedTarget ? pendingTarget : fallbackRoute, false);
          } else if (route === 'landing' || route === 'auth') {
            navigateRoute(getDefaultRouteForRole(hydratedClientUser.role), false);
          }
        } catch {
          return;
        }
      }


      fetch('/api/auth/demo-config', { cache: 'no-store' })
        .then((res) => (res.ok ? res.json() : null))
        .then((cfg: { enabled?: boolean } | null) => {
          if (!cancelled && cfg?.enabled) setDemoJudgeEnabled(true);
        })
        .catch(() => {});

      fetch('/api/db/bootstrap', {
        headers: getClientAuthHeaders(),
        credentials: 'same-origin',
      })
        .then((res) => {
          if (res.status === 401) {
            if (!cancelled && currentUserAuthId) {
              clearStaleSession();
              setCurrentUser(null);
              navigateRoute('auth', false);
              addToast(
                'warning',
                'Phiên đăng nhập đã hết hạn',
                'Phiên làm việc đã hết hạn hoặc bị thu hồi. Vui lòng đăng nhập lại.'
              );
            }
            return null;
          }
          if (!res.ok) {
            if (!cancelled && currentUserAuthId) {
              addToast(
                'warning',
                'Không thể tải dữ liệu mới nhất',
                `Máy chủ tạm thời không phản hồi (mã ${res.status}). Đang hiển thị dữ liệu lưu cục bộ.`
              );
            }
            return null;
          }
          return res.json();
        })
      .then(
        (
          snapshot: {
            users?: User[];
            classrooms?: ClassroomGrade10[];
            customQuestions?: Question[];
            deletedQuestionIds?: string[];
            subjects?: Subject[];
            flashcards?: FlashcardItem[];
            examAttempts?: ExamAttempt[];
            appeals?: FairnessAppeal[];
            auditLogs?: AuditLogEntry[];
            liveTournaments?: LiveTournament[];
            feedbackItems?: FeedbackItem[];
            teacherApplications?: CanvaTeacherApplication[];
            systemSettings?: SystemSettings;
          } | null
        ) => {
          if (cancelled || !snapshot) return;
          if (Array.isArray(snapshot.users) && snapshot.users.length > 0) {
            setUsers((prev) => mergeHydratedUsers(prev, snapshot.users!));
          }
          if (Array.isArray(snapshot.subjects) && snapshot.subjects.length > 0) {
            setSubjects(snapshot.subjects);
          }
          if (Array.isArray(snapshot.flashcards)) {
            setFlashcards(snapshot.flashcards);
          }
          if (Array.isArray(snapshot.deletedQuestionIds)) {
            setDeletedQuestionIds(snapshot.deletedQuestionIds);
          }
          if (Array.isArray(snapshot.customQuestions) || Array.isArray(snapshot.deletedQuestionIds)) {
            const baseQs = cachedExtraQuestionBank
              ? [...BASE_QUESTION_BANK, ...cachedExtraQuestionBank]
              : BASE_QUESTION_BANK;
            const deletedIds = Array.isArray(snapshot.deletedQuestionIds)
              ? snapshot.deletedQuestionIds
              : deletedQuestionIds;
            setQuestions((prev) => {
              const customList = Array.isArray(snapshot.customQuestions)
                ? snapshot.customQuestions
                : [];
              const merged = mergeQuestionBank(
                prev.length > 0 ? prev : baseQs,
                customList,
                deletedIds
              );
              return merged;
            });
          }
          if (Array.isArray(snapshot.classrooms)) {
            setClassrooms(snapshot.classrooms);
          }
          if (Array.isArray(snapshot.examAttempts)) {
            setExamAttempts(snapshot.examAttempts);
          }
          if (Array.isArray(snapshot.appeals)) {
            setAppeals(snapshot.appeals);
          }
          if (Array.isArray(snapshot.auditLogs)) {
            setAuditLogs(snapshot.auditLogs);
          }
          if (Array.isArray(snapshot.liveTournaments)) {
            setLiveTournaments(snapshot.liveTournaments);
          }
          if (Array.isArray(snapshot.feedbackItems)) {
            setFeedbackItems(snapshot.feedbackItems);
          }
          if (Array.isArray(snapshot.teacherApplications)) {
            setTeacherApplications(snapshot.teacherApplications);
          }
          if (snapshot.systemSettings) {
            setSystemSettings(snapshot.systemSettings);
          }
        }
      )
        .catch(() => {
          if (!cancelled && currentUserAuthId) {
            addToast(
              'warning',
              'Mất kết nối máy chủ',
              'Không thể đồng bộ dữ liệu trực tuyến lúc này. Kiểm tra lại kết nối mạng của bạn.'
            );
          }
        });
    };

    void hydrateAuthenticatedSession();
    return () => {
      cancelled = true;
    };
  }, [currentUserAuthId, toClientUser, navigateRoute, addToast]);

  useEffect(() => {
    if (!currentUserAuthId || !['learn', 'dashboard', 'teacher'].includes(route)) return;
    const controller = new AbortController();
    const refreshCards = async () => {
      try {
        const response = await fetch('/api/flashcards', { headers: getClientAuthHeaders(), cache: 'no-store', signal: controller.signal });
        if (!response.ok) return;
        const data = await response.json();
        if (!controller.signal.aborted && Array.isArray(data.items)) {
          setFlashcards(previous => data.items.map((card: FlashcardItem) => ({ ...card,
            status: previous.find(existing => existing.id === card.id)?.status || card.status })));
        }
      } catch { /* Keep the current cards available when reconnecting. */ }
    };
    void refreshCards();
    window.addEventListener('focus', refreshCards);
    return () => { controller.abort(); window.removeEventListener('focus', refreshCards); };
  }, [currentUserAuthId, route]);

  // Enforce Auth Gate on protected routes & sync URL hash
  const setRoute = useCallback(
    (nextRoute: AppRoute) => {
      if (!currentUser && isProtectedRoute(nextRoute)) {
        pendingHashRouteRef.current = nextRoute;
        addToast(
          'warning',
          'Yêu cầu đăng nhập',
          'Vui lòng đăng nhập tài khoản để mở khóa không gian học tập và thi đấu Deep Learning.'
        );
        navigateRoute('auth');
        return;
      }
      if (currentUser && !canAccessRouteForRole(nextRoute, currentUser.role)) {
        addToast(
          'warning',
          'Không đủ quyền truy cập',
          'Tài khoản của bạn không có quyền mở trang này.'
        );
        navigateRoute(getDefaultRouteForRole(currentUser.role), false);
        return;
      }
      navigateRoute(nextRoute);
    },
    [currentUser, addToast, navigateRoute]
  );

  // Listen to browser Back/Forward (popstate) and manual hash edits (hashchange)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const syncFromWindowHash = () => {
      const parsed = parseRouteFromHash(window.location.hash);
      if (!parsed) return;
      if (!currentUser && isProtectedRoute(parsed)) {
        pendingHashRouteRef.current = parsed;
        setRouteState('auth');
        return;
      }
      if (currentUser && !canAccessRouteForRole(parsed, currentUser.role)) {
        addToast(
          'warning',
          'Không đủ quyền truy cập',
          'Tài khoản của bạn không có quyền mở trang này.'
        );
        navigateRoute(getDefaultRouteForRole(currentUser.role), false);
        return;
      }
      setRouteState(parsed);
    };

    window.addEventListener('hashchange', syncFromWindowHash);
    window.addEventListener('popstate', syncFromWindowHash);
    return () => {
      window.removeEventListener('hashchange', syncFromWindowHash);
      window.removeEventListener('popstate', syncFromWindowHash);
    };
  }, [currentUser, addToast, navigateRoute]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const currentHash = window.location.hash || '';
      if (currentHash.includes('google_code=') || currentHash.includes('google_error=')) {
        return;
      }
    }
    if (!currentUser && isProtectedRoute(route)) {
      pendingHashRouteRef.current = route;
      navigateRoute('auth', false);
    } else if (currentUser && !canAccessRouteForRole(route, currentUser.role)) {
      navigateRoute(getDefaultRouteForRole(currentUser.role), false);
    } else if (typeof window !== 'undefined') {
      const expectedHash = formatRouteHash(route, window.location.hash);
      if (window.location.hash !== expectedHash) {
        try {
          window.history.replaceState({ route }, '', expectedHash);
        } catch {
          // Ignore restricted history API contexts
        }
      }
    }
  }, [currentUser, route, navigateRoute]);

  const launchNoctoriumExam = useCallback(
    (req: NoctoriumExamSessionRequest) => {
      setNoctoriumExamRequest(req);
      setRoute('exam');
    },
    [setRoute]
  );

  const clearNoctoriumExam = useCallback(() => {
    setNoctoriumExamRequest(null);
  }, []);

  const launchNoctoriumArena = useCallback(
    (preset: ArenaPresetRequest) => {
      setArenaPreset(preset);
      setRoute('arena');
    },
    [setRoute]
  );

  const clearArenaPreset = useCallback(() => {
    setArenaPreset(null);
  }, []);

  // Sync currentUser whenever users list updates (stripped to ClientUser without password)
  const activeCurrentUserId = currentUser?.id ?? null;
  useEffect(() => {
    if (activeCurrentUserId) {
      const updated = users.find((u) => u.id === activeCurrentUserId);
      if (updated) setCurrentUser(toClientUser(updated));
    }
  }, [users, activeCurrentUserId, toClientUser]);

  const verifyActiveAdminSession = useCallback((): boolean => {
    return currentUser?.role === 'SUPER_ADMIN';
  }, [currentUser]);

  const persistSessionToStorage = (userObj: ClientUser, _token?: string, _rememberDevice = true) => {
    clearLegacySessionStorage();
    setActiveSessionToken(null);
    setCurrentUser(userObj);
  };

  const routeAfterAuth = (role: UserRole, fullName: string, className: string, eloRating: number, classStatus?: User['class_status']) => {
    const pendingTarget = pendingHashRouteRef.current;
    pendingHashRouteRef.current = null;

    if (role === 'SUPER_ADMIN') {
      addToast(
        'success',
        'Chào mừng Quản trị viên Hệ thống THPT!',
        'Đang chuyển hướng tới Trung tâm Điều hành Deep Learning...'
      );
      navigateRoute(pendingTarget || 'admin');
    } else if (role === 'TEACHER') {
      addToast(
        'success',
        `Chào mừng ${fullName}!`,
        'Đã kết nối Cổng Giáo viên & Kiểm định Hồ sơ (LMS).'
      );
      navigateRoute(pendingTarget && pendingTarget !== 'admin' ? pendingTarget : 'teacher');
    } else {
      addToast(
        'success',
        `Xin chào ${fullName}!`,
        `Đã đồng bộ hồ sơ Lớp ${className} · ELO ${eloRating}`
      );
      if (classStatus !== 'approved') {
        navigateRoute(classStatus === 'pending' ? 'waiting-approval' : 'join-class');
        return;
      }
      navigateRoute(
        pendingTarget && pendingTarget !== 'admin' && pendingTarget !== 'teacher'
          ? pendingTarget
          : 'dashboard'
      );
    }
  };

  const activateUserSession = (found: User, rememberDevice: boolean = true) => {
    const clientFound = toClientUser(found);
    let token = '';
    try {
      token = signSessionToken({
        sub: found.id,
        email: found.email,
        role: found.role,
      });
    } catch {}
    persistSessionToStorage(clientFound, token, rememberDevice);
    routeAfterAuth(found.role, found.fullName, found.className, found.eloRating);
  };

  const recordFailedLoginAttempt = (actorIdentifier: string) => {
    const nextFails = failedLoginCount + 1;
    setFailedLoginCount(nextFails);
    refreshMathChallenge();

    if (nextFails >= 5) {
      setLockoutUntilMs(Date.now() + 30_000);
      setAuditLogs((prev) => [
        {
          id: `aud_bf_${Date.now()}`,
          actorEmail: actorIdentifier || 'UNKNOWN_ACTOR',
          actionType: 'BRUTE_FORCE_BLOCKED',
          targetId: 'AUTH_LOGIN_GATE',
          beforeValue: `failedAttempts=${nextFails - 1}`,
          afterValue: 'LOCKOUT_30S_TRIGGERED',
          timestamp: new Date().toISOString(),
        },
        ...prev,
      ]);
      addToast(
        'anti-cheat-alert',
        'Chặn Brute-Force (Tạm khóa 30s)!',
        'Phát hiện đăng nhập sai quá 5 lần liên tiếp. Nhật ký an ninh đã được ghi nhận.'
      );
      return {
        success: false as const,
        requiresMathChallenge: true,
        lockedSecondsRemaining: 30,
        error: 'Phát hiện đăng nhập sai quá 5 lần! Tài khoản tạm khóa 30 giây để bảo vệ.',
      };
    }

    return {
      success: false as const,
      requiresMathChallenge: nextFails >= 3,
      error:
        nextFails >= 3
          ? `Thông tin đăng nhập chưa đúng (${nextFails}/5). Vui lòng giải thử thách Toán học để tiếp tục.`
          : 'Thông tin Email/Username hoặc Mật khẩu không chính xác.',
    };
  };

  const login: AppContextValue['login'] = async (
    identifier: string,
    password: string,
    rememberDevice: boolean = true,
    mathChallengeAnswer?: string,
    turnstileToken?: string
  ) => {
    const now = Date.now();
    if (lockoutUntilMs > now) {
      const secs = Math.max(1, Math.ceil((lockoutUntilMs - now) / 1000));
      return {
        success: false,
        requiresMathChallenge: true,
        lockedSecondsRemaining: secs,
        error: `Hệ thống đang tạm khóa đăng nhập thêm ${secs} giây do vượt quá số lần thử sai.`,
      };
    }

    if (failedLoginCount >= 3) {
      const parsedAnswer = Number((mathChallengeAnswer ?? '').trim());
      if (
        mathChallengeAnswer === undefined ||
        mathChallengeAnswer.trim() === '' ||
        !Number.isFinite(parsedAnswer) ||
        parsedAnswer !== mathChallenge.expected
      ) {
        refreshMathChallenge();
        return {
          success: false,
          requiresMathChallenge: true,
          error: 'Vui lòng giải đúng phép tính xác thực bảo mật bên dưới trước khi tiếp tục.',
        };
      }
    }

    const cleanId = identifier.trim().toLowerCase();

    // Try authoritative server authentication first
    if (typeof window !== 'undefined' && typeof fetch !== 'undefined') {
      try {
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...getClientAuthHeaders() },
          body: JSON.stringify({ identifier, password, turnstileToken }),
        });
        const data = (await res.json().catch(() => null)) as {
          success?: boolean;
          error?: string;
          isBanned?: boolean;
          bannedUser?: ClientUser;
          user?: User;
          token?: string;
        } | null;

        if (data) {
          if (res.ok && data.success && data.user) {
            setFailedLoginCount(0);
            setLockoutUntilMs(0);
            const serverUser: User = {
              ...data.user,
              password: hashPasswordWithSalt('server-verified'),
            };
            setUsers((prev) => {
              const exists = prev.some((u) => u.id === serverUser.id);
              return exists
                ? prev.map((u) => (u.id === serverUser.id ? { ...u, ...serverUser, password: u.password } : u))
                : [...prev, serverUser];
            });
            const clientUser = toClientUser(serverUser);
            persistSessionToStorage(clientUser, data.token, rememberDevice);
            routeAfterAuth(clientUser.role, clientUser.fullName, clientUser.className, clientUser.eloRating, clientUser.class_status);
            return { success: true, user: clientUser };
          }
          if (res.status === 403 && data.isBanned) {
            return {
              success: false,
              isBanned: true,
              bannedUser: data.bannedUser,
              error: data.error || 'Tài khoản đã bị khóa do vi phạm Quy tắc Công bằng.',
            };
          }
          if (!res.ok && res.status !== 401 && res.status !== 400) {
            return { success: false, error: data.error || 'Không thể xác thực với máy chủ. Vui lòng thử lại.' };
          }
          if (res.status === 401 || res.status === 400) {
            return recordFailedLoginAttempt(cleanId);
          }
        }
      } catch {
        // Offline / unit-test fallback below
      }
    }

    if (!IS_DEMO_MODE) return { success: false, error: 'Không thể xác thực với máy chủ. Vui lòng thử lại.' };

    const resolvedId =
      cleanId === 'fptcute@gmail.com' ? 'quantri.deeplearning@thpt-fpt.edu.vn' : cleanId;
    const found = users.find((u) => userMatchesIdentifier(u, resolvedId));

    if (!found || !verifyPasswordCredential(password, found.password)) {
      return recordFailedLoginAttempt(cleanId);
    }

    if (found.isBanned) {
      return {
        success: false,
        isBanned: true,
        bannedUser: toClientUser(found),
        error: found.banReason || 'Tài khoản đã bị khóa do vi phạm Quy tắc Công bằng.',
      };
    }

    setFailedLoginCount(0);
    setLockoutUntilMs(0);
    activateUserSession(found, rememberDevice);
    return { success: true, user: toClientUser(found) };
  };

  const loginAsJudgeDemo: AppContextValue['loginAsJudgeDemo'] = async (role) => {
    if (typeof window === 'undefined' || typeof fetch === 'undefined') {
      return { success: false, error: 'Chế độ dùng thử cần kết nối máy chủ.' };
    }
    try {
      const res = await fetch('/api/auth/demo-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getClientAuthHeaders() },
        credentials: 'same-origin',
        body: JSON.stringify({ role }),
      });
      const data = (await res.json().catch(() => null)) as {
        success?: boolean;
        error?: string;
        user?: User;
      } | null;
      if (!res.ok || !data?.success || !data.user) {
        const msg = data?.error || 'Không thể mở phiên dùng thử.';
        addToast('error', 'Không thể mở phiên Demo', msg);
        return { success: false, error: msg };
      }
      const serverUser: User = {
        ...data.user,
        password: hashPasswordWithSalt('server-verified'),
      };
      setUsers((prev) => mergeHydratedUsers(prev, [serverUser]));
      const clientUser = toClientUser(serverUser);
      persistSessionToStorage(clientUser, undefined, true);
      setFailedLoginCount(0);
      setLockoutUntilMs(0);
      routeAfterAuth(clientUser.role, clientUser.fullName, clientUser.className, clientUser.eloRating, clientUser.class_status);
      return { success: true };
    } catch {
      addToast('error', 'Lỗi kết nối', 'Không thể mở phiên dùng thử.');
      return { success: false, error: 'Không thể kết nối máy chủ.' };
    }
  };

  // Complete Google OAuth 2.0 callback handoff (#google_code=... or #google_error=...)
  useEffect(() => {
    if (typeof window === 'undefined' || typeof fetch === 'undefined') return;
    const live = parseGoogleOAuthFromLocation();
    const googleCode = initialGoogleOAuthRef.current.code || live.code;
    const googleError = initialGoogleOAuthRef.current.error || live.error;
    if (!googleCode && !googleError) return;

    initialGoogleOAuthRef.current = { code: null, error: null };

    try {
      const cleanParams = new URLSearchParams(
        typeof window.location.search === 'string' ? window.location.search : ''
      );
      cleanParams.delete('google_code');
      cleanParams.delete('google_error');
      const nextSearch = cleanParams.toString();
      window.history.replaceState(
        null,
        '',
        `${window.location.pathname || '/'}${nextSearch ? `?${nextSearch}` : ''}`
      );
    } catch {}

    if (googleError) {
      console.error('[Google OAuth] Callback returned error:', googleError);
      addToast('error', 'Đăng nhập Google không thành công', googleError);
      navigateRoute('auth', false);
      return;
    }

    if (!googleCode) return;

    let cancelled = false;
    fetch('/api/auth/google/exchange', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getClientAuthHeaders() },
      credentials: 'same-origin',
      body: JSON.stringify({ code: googleCode }),
    })
      .then(async (res) => {
        const data = (await res.json().catch(() => null)) as {
          success?: boolean;
          error?: string;
          user?: User;
          token?: string;
          isNewUser?: boolean;
        } | null;
        if (cancelled) return;
        if (!res.ok || !data?.success || !data.user) {
          console.error('[Google OAuth] Exchange failed:', res.status, data);
          addToast(
            'error',
            'Xác thực Google thất bại',
            data?.error || 'Phiên đăng nhập Google đã hết hạn, vui lòng thử lại.'
          );
          navigateRoute('auth', false);
          return;
        }
        const serverUser: User = {
          ...data.user,
          password: hashPasswordWithSalt('server-verified'),
        };
        setUsers((prev) => {
          const exists = prev.some((u) => u.id === serverUser.id);
          return exists
            ? prev.map((u) => (u.id === serverUser.id ? { ...u, ...serverUser, password: u.password } : u))
            : [...prev, serverUser];
        });
        const clientUser = toClientUser(serverUser);
        persistSessionToStorage(clientUser, data.token, true);
        setFailedLoginCount(0);
        setLockoutUntilMs(0);
        routeAfterAuth(clientUser.role, clientUser.fullName, clientUser.className, clientUser.eloRating, clientUser.class_status);
        if (data.isNewUser) {
          addToast(
            'success',
            'Tạo tài khoản Google thành công!',
            `Chào mừng ${clientUser.fullName} gia nhập UniKnow THPT.`
          );
        }
      })
      .catch((err) => {
        console.error('[Google OAuth] Exchange network error:', err);
        if (!cancelled) {
          addToast('error', 'Lỗi kết nối', 'Không thể hoàn tất đăng nhập bằng Google.');
          navigateRoute('auth', false);
        }
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const registerStudent: AppContextValue['registerStudent'] = async (payload) => {
    if (typeof window !== 'undefined' && typeof fetch !== 'undefined') {
      try {
        const res = await fetch('/api/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...getClientAuthHeaders() },
          body: JSON.stringify(payload),
        });
        const data = (await res.json().catch(() => null)) as {
          success?: boolean;
          error?: string;
          user?: User;
          token?: string;
        } | null;
        if (data) {
          if (!res.ok) {
            return { success: false, error: data.error || 'Không thể đăng ký tài khoản.' };
          }
          if (data.success && data.user) {
            const storedUser: User = {
              ...data.user,
              password: hashPasswordWithSalt('server-verified'),
            };
            const clientNew = toClientUser(storedUser);
            setUsers((prev) => [...prev.filter((u) => u.id !== storedUser.id), storedUser]);
            persistSessionToStorage(clientNew, data.token, true);
            addToast(
              'success',
              'Khởi tạo Hồ sơ Cấp 3 (THPT) thành công!',
              'Tặng +100 XP khởi đầu · ELO 1200 · Trust Score 100%'
            );
            navigateRoute('dashboard');
            return { success: true, user: clientNew };
          }
        }
      } catch {
        // Offline fallback below
      }
    }

    if (!IS_DEMO_MODE) return { success: false, error: 'Không thể đăng ký với máy chủ. Vui lòng thử lại.' };

    const emailClean = payload.email.trim().toLowerCase();
    const userClean = payload.username.trim().toLowerCase();

    if (users.some((u) => userMatchesIdentifier(u, emailClean, userClean))) {
      return {
        success: false,
        error: 'Email hoặc Username đã tồn tại trong hệ thống.',
      };
    }

    const newUser: User = {
      id: `usr_student_${Date.now()}`,
      email: payload.email.trim(),
      username: payload.username.trim(),
      fullName: payload.fullName.trim(),
      friendCode: `UK-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
      ...(payload.schoolStudentCode?.trim()
        ? { schoolStudentCode: payload.schoolStudentCode.trim().toUpperCase() }
        : {}),
      password: hashPasswordWithSalt(payload.password),
      role: 'STUDENT',
      grade: (() => {
        const m = payload.className.trim().match(/(?:^|\D)(10|11|12)(?:\D|$)/);
        return m ? Number(m[1]) : 10;
      })(),
      schoolName: payload.schoolName.trim() || 'THPT Chuẩn Quốc Gia',
      className: payload.className.trim() || 'Chưa vào lớp',
      textbookSet: payload.textbookSet,
      selectedSubjects: payload.selectedSubjects,
      eloRating: 1200,
      xpPoints: 100,
      streakDays: 1,
      trustScore: 100,
      calibrationMatchesPlayed: 0,
      isRankedEligible: true,
      isActive: true,
      isImmutableRoot: false,
      createdAt: new Date().toISOString(),
      subjectMastery: {
        math10: 70,
        phys10: 70,
        chem10: 70,
        bio10: 70,
        cs10: 70,
        lit10: 70,
        eng10: 70,
        hist10: 70,
      },
      eloHistory: [{ date: 'Khởi tạo', elo: 1200, label: 'Calibration 0/5' }],
    };

    const clientNewUser = toClientUser(newUser);
    let token = '';
    try {
      token = signSessionToken({
        sub: newUser.id,
        email: newUser.email,
        role: newUser.role,
      });
    } catch {}
    persistSessionToStorage(clientNewUser, token, true);
    setUsers((prev) => [...prev, newUser]);
    addToast(
      'success',
      'Khởi tạo Hồ sơ Cấp 3 (THPT) thành công!',
      'Tặng +100 XP khởi đầu · ELO 1200 · Trust Score 100%'
    );
    navigateRoute('dashboard');
    return { success: true, user: clientNewUser };
  };

  const logout = () => {
    clearChatMediaBlobCache();
    setActiveSessionToken(null);
    setCurrentUser(null);
    pendingHashRouteRef.current = null;
    if (typeof fetch !== 'undefined') {
      fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin', headers: getClientAuthHeaders() }).catch(() => {});
    }
    if (typeof caches !== 'undefined' && typeof caches.keys === 'function') {
      void caches
        .keys()
        .then((keys) =>
          Promise.all(
            keys.map((key) =>
              caches.open(key).then(async (cache) => {
                const requests = await cache.keys();
                await Promise.all(
                  requests
                    .filter((req) => {
                      try {
                        const pathname = new URL(req.url).pathname;
                        return (
                          pathname.startsWith('/answer-pdfs/') ||
                          pathname.startsWith('/chat-uploads/')
                        );
                      } catch {
                        return (
                          req.url.includes('/answer-pdfs/') ||
                          req.url.includes('/chat-uploads/')
                        );
                      }
                    })
                    .map((req) => cache.delete(req))
                );
              })
            )
          )
        )
        .catch(() => {});
    }
    try {
      localStorage.removeItem(SESSION_KEY);
      sessionStorage.removeItem(SESSION_KEY);
      localStorage.removeItem('dl_thpt_v2_session');
      sessionStorage.removeItem('dl_thpt_v2_session');
    } catch {}
    navigateRoute('landing');
    addToast('warning', 'Đã đăng xuất', 'Hẹn gặp lại bạn trong phiên học tiếp theo.');
  };

  const applyStreakAndBadgesToUser = useCallback(
    (
      user: User,
      opts?: {
        isWin1v1?: boolean;
        isResetWinStreak?: boolean;
        isCleanExam?: boolean;
      }
    ): User => {
      const streakRes = calculateNextStudyStreak(user.lastActiveDate, user.streakDays, {
        availableFreezes: user.streakFreezes ?? 1,
      });
      const nextWinStreak = opts?.isWin1v1
        ? (user.winStreak1v1 ?? 0) + 1
        : opts?.isResetWinStreak
        ? 0
        : user.winStreak1v1 ?? 0;
      const nextCleanExams = opts?.isCleanExam
        ? (user.cleanExamsCount ?? 0) + 1
        : user.cleanExamsCount ?? 0;

      const candidate: User = {
        ...user,
        streakDays: streakRes.nextStreak,
        lastActiveDate: streakRes.nextActiveDate,
        streakFreezes: streakRes.freezeConsumed
          ? Math.max(0, (user.streakFreezes ?? 1) - 1)
          : user.streakFreezes ?? 1,
        winStreak1v1: nextWinStreak,
        cleanExamsCount: nextCleanExams,
      };

      const badgeRes = evaluateUnlockedBadges(candidate);
      const bonusTotalXp = streakRes.milestoneXpBonus + badgeRes.bonusXp;

      if (streakRes.isBonusAwarded) {
        addToast(
          'success',
          `🔥 Cột mốc Streak ${streakRes.nextStreak} ngày liên tiếp!`,
          `Thưởng +${streakRes.milestoneXpBonus} XP Kỷ luật học tập.`
        );
      }
      if (badgeRes.newlyUnlocked.length > 0) {
        const first = badgeRes.newlyUnlocked[0];
        addToast(
          'success',
          `${first.icon} Mở khóa Huy hiệu: ${first.title}`,
          `${first.description} (+${badgeRes.bonusXp} XP)`
        );
      }

      return {
        ...candidate,
        unlockedBadgeIds: badgeRes.totalBadgeIds,
        xpPoints: candidate.xpPoints + bonusTotalXp,
      };
    },
    [addToast]
  );

  const upsertTodayHeatmap = (
    prev: StudyActivityDay[],
    delta: { questionsSolved?: number; flashcardsReviewed?: number; studyMinutes?: number }
  ): StudyActivityDay[] => {
    const today = new Date().toISOString().slice(0, 10);
    const qAdd = delta.questionsSolved ?? 0;
    const fAdd = delta.flashcardsReviewed ?? 0;
    const mAdd = delta.studyMinutes ?? 0;
    const idx = prev.findIndex((d) => d.date === today);
    const next = idx >= 0 ? [...prev] : [...prev, { date: today, questionsSolved: 0, flashcardsReviewed: 0, studyMinutes: 0, intensityLevel: 1 as const }];
    const targetIdx = idx >= 0 ? idx : next.length - 1;
    const cur = next[targetIdx];
    const questionsSolved = cur.questionsSolved + qAdd;
    const flashcardsReviewed = cur.flashcardsReviewed + fAdd;
    const studyMinutes = cur.studyMinutes + mAdd;
    const activityScore = questionsSolved + flashcardsReviewed + Math.floor(studyMinutes / 5);
    const intensityLevel: StudyActivityDay['intensityLevel'] =
      activityScore >= 12 ? 4 : activityScore >= 6 ? 3 : activityScore >= 2 ? 2 : activityScore >= 1 ? 1 : 0;
    next[targetIdx] = { date: cur.date, questionsSolved, flashcardsReviewed, studyMinutes, intensityLevel };
    return next.slice(-84);
  };

  const advanceDailyQuest = (questId: string, delta: number) => {
    let earnedXp = 0;
    let completedTitle = '';
    setDailyQuests((prev) =>
      prev.map((q) => {
        if (q.id !== questId) return q;
        const nextProgress = Math.min(q.target, q.progress + delta);
        const nowCompleted = nextProgress >= q.target;
        if (!q.completed && nowCompleted) {
          earnedXp = q.xpReward;
          completedTitle = q.title;
        }
        return { ...q, progress: nextProgress, completed: nowCompleted };
      })
    );
    if (earnedXp > 0 && currentUser) {
      setUsers((prev) =>
        prev.map((u) => (u.id === currentUser.id ? { ...u, xpPoints: u.xpPoints + earnedXp } : u))
      );
      setCurrentUser((prev) => (prev ? { ...prev, xpPoints: prev.xpPoints + earnedXp } : prev));
      addToast(
        'success',
        `Hoàn thành nhiệm vụ: ${completedTitle}!`,
        `Bạn nhận được +${earnedXp} XP thưởng chuyên cần.`
      );
    }
  };

  const updateFlashcardStatus = (
    id: string,
    status: 'FORGOT' | 'VAGUE' | 'MASTERED'
  ) => {
    const existingCard = flashcards.find((fc) => fc.id === id);
    const wasAlreadyMastered = existingCard?.status === 'MASTERED';
    setFlashcards((prev) =>
      prev.map((fc) => (fc.id === id ? { ...fc, status } : fc))
    );
    if (status === 'MASTERED' && !wasAlreadyMastered && currentUser) {
      setUsers((prev) =>
        prev.map((u) => {
          if (u.id !== currentUser.id) return u;
          const base = { ...u, xpPoints: u.xpPoints + 15 };
          return applyStreakAndBadgesToUser(base);
        })
      );
      advanceDailyQuest('dq_1', 1);
    }
  };

  const rateFlashcardSm2 = (flashcardId: string, quality: 1 | 3 | 4 | 5) => {
    const outcome = applySm2DailyReview(
      srsMetadata[flashcardId],
      flashcardId,
      quality,
      new Date()
    );
    const nextDateLabel = String(outcome.metadata.nextReviewDate || '').slice(0, 10);

    if (outcome.unchangedToday) {
      addToast(
        'warning',
        `Thẻ đã đánh giá hôm nay (+${outcome.metadata.intervalDays} ngày)`,
        `Hệ số nhớ EF = ${outcome.metadata.easinessFactor.toFixed(2)} · Ôn tiếp vào ${nextDateLabel}`
      );
      return;
    }

    setSrsMetadata((prev) => ({ ...prev, [flashcardId]: outcome.metadata }));

    const mappedStatus =
      quality === 1 ? 'FORGOT' : quality === 3 ? 'VAGUE' : 'MASTERED';
    updateFlashcardStatus(flashcardId, mappedStatus);

    if (!outcome.reRatedToday) {
      setStudyHeatmap((prev) =>
        upsertTodayHeatmap(prev, { flashcardsReviewed: 1, studyMinutes: 2 })
      );
    }

    addToast(
      'success',
      outcome.reRatedToday
        ? `Đã cập nhật chu kỳ SM-2 (+${outcome.metadata.intervalDays} ngày)`
        : `Đã lưu chu kỳ SM-2 (+${outcome.metadata.intervalDays} ngày)`,
      `Hệ số nhớ EF = ${outcome.metadata.easinessFactor.toFixed(2)} · Ôn tiếp vào ${nextDateLabel}`
    );
  };

  const resetFlashcardsSm2 = (flashcardIds?: string[]) => {
    const idSet =
      flashcardIds && flashcardIds.length > 0 ? new Set(flashcardIds) : null;
    if (!idSet) {
      setSrsMetadata({});
      setFlashcards((prev) => prev.map((f) => ({ ...f, masteryStatus: 'NEW' })));
    } else {
      setSrsMetadata((prev) => {
        const next = { ...prev };
        for (const id of idSet) delete next[id];
        return next;
      });
      setFlashcards((prev) =>
        prev.map((f) => (idSet.has(f.id) ? { ...f, masteryStatus: 'NEW' } : f))
      );
    }
    addToast(
      'success',
      'Đã đặt lại lịch ôn SM-2',
      'Các thẻ nhớ đã quay về chu kỳ ban đầu (+1 ngày).'
    );
  };

  const recordExamAttempt = (attempt: ExamAttempt) => {
    setExamAttempts((prev) => [attempt, ...prev]);

    if (currentUser) {
      let penalty = 0;
      if (attempt.tabSwitchCount === 1) penalty = 2;
      else if (attempt.tabSwitchCount === 2) penalty = 7;
      else if (attempt.tabSwitchCount >= 3) penalty = 22;

      setUsers((prev) =>
        prev.map((u) => {
          if (u.id !== currentUser.id) return u;
          const nextElo = u.isImmutableRoot
            ? u.eloRating
            : Math.max(800, u.eloRating + attempt.eloDelta);
          const nextTrust = Math.max(0, u.trustScore - penalty);
          const baseUser: User = {
            ...u,
            eloRating: nextElo,
            xpPoints: u.xpPoints + attempt.xpEarned,
            trustScore: nextTrust,
            calibrationMatchesPlayed: u.calibrationMatchesPlayed + 1,
            eloHistory: [
              ...u.eloHistory,
              {
                date: 'Hôm nay',
                elo: nextElo,
                label: attempt.examTitle,
              },
            ],
          };
          return applyStreakAndBadgesToUser(baseUser, {
            isCleanExam: attempt.integrityStatus === 'CLEAN',
          });
        })
      );

      // Update live tournament leaderboard if any tournament is LIVE
      setLiveTournaments((prev) =>
        prev.map((t) => {
          if (t.status !== 'LIVE') return t;
          const existingIdx = t.liveLeaderboard.findIndex(
            (row) => row.userId === currentUser.id
          );
          const entry = {
            userId: currentUser.id,
            fullName: currentUser.fullName,
            className: currentUser.className,
            schoolName: currentUser.schoolName,
            currentScore: attempt.scoreScale10,
            progressCount: t.questionCount,
            trustScore: currentUser.trustScore,
            integrityStatus: attempt.integrityStatus,
          };
          const nextBoard =
            existingIdx >= 0
              ? t.liveLeaderboard.map((r, i) => (i === existingIdx ? entry : r))
              : [entry, ...t.liveLeaderboard];
          return {
            ...t,
            liveLeaderboard: nextBoard.sort((a, b) => b.currentScore - a.currentScore),
          };
        })
      );

      setStudyHeatmap((prev) =>
        upsertTodayHeatmap(prev, {
          questionsSolved: Math.max(1, attempt.questions?.length || 1),
          studyMinutes: 5,
        })
      );

      if (attempt.integrityStatus === 'CLEAN') {
        advanceDailyQuest('dq_2', 1);
      }
    }
  };

  const recordArenaMatchResult: AppContextValue['recordArenaMatchResult'] = (payload) => {
    if (!currentUser) return null;
    const fullCurrentUser = users.find((u) => u.id === currentUser.id);
    if (!fullCurrentUser) return null;

    const { updatedUser: afterEloUser, eloDelta, xpEarned } = applyArenaMatchResultToUser(
      fullCurrentUser,
      {
        playerScore: payload.myScore,
        opponentScore: payload.oppScore,
        opponentName: payload.opponentName,
        opponentElo: payload.opponentElo,
        subjectId: payload.subjectId,
      }
    );

    const isWin = payload.myScore > payload.oppScore;
    const isLoss = payload.myScore < payload.oppScore;
    const finalUser = applyStreakAndBadgesToUser(afterEloUser, {
      isWin1v1: isWin,
      isResetWinStreak: isLoss,
    });

    setUsers((prev) =>
      prev.map((u) => (u.id === currentUser.id ? finalUser : u))
    );
    setCurrentUser(toClientUser(finalUser));

    if (isWin) {
      advanceDailyQuest('dq_3', 1);
    }

    setStudyHeatmap((prev) =>
      upsertTodayHeatmap(prev, { questionsSolved: 5, studyMinutes: 5 })
    );

    const outcomeText =
      payload.myScore > payload.oppScore
        ? 'Chiến thắng'
        : payload.myScore === payload.oppScore
        ? 'Hòa kịch tính'
        : 'Hoàn thành trận đấu';

    addToast(
      'success',
      `${outcomeText} Đấu trí Học thuật 1-1! (${eloDelta >= 0 ? '+' : ''}${eloDelta} ELO)`,
      `Hồ sơ đã cập nhật ELO ${finalUser.eloRating} và cộng +${xpEarned} XP.`
    );

    if (payload.pin && typeof window !== 'undefined' && typeof fetch !== 'undefined') {
      void fetch(`/api/duel/rooms/${encodeURIComponent(payload.pin)}/complete`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: getClientAuthHeaders(),
      })
        .then(async (res) => {
          if (!res.ok) return;
          const data = (await res.json().catch(() => null)) as { user?: User } | null;
          if (data?.user) {
            mergeReturnedUser(data.user);
          }
        })
        .catch(() => {
          addToast('warning', 'Chưa đồng bộ ELO lên máy chủ', 'Kiểm tra kết nối mạng để lưu kết quả trận đấu.');
        });
    }

    return {
      eloDelta,
      xpEarned,
      newElo: finalUser.eloRating,
    };
  };

  const recordMistakeEntry = (payload: {
    questionId: string;
    subjectId: string;
    topicName: string;
    studentWrongAnswer: string;
    correctAnswer: string;
  }) => {
    const uid = currentUser?.id || 'u_guest';
    setMistakeNotebook((prev) => {
      const existing = prev.find(
        (m) => m.userId === uid && m.questionId === payload.questionId
      );
      if (existing) {
        return prev.map((m) =>
          m.id === existing.id
            ? {
                ...m,
                studentWrongAnswer: payload.studentWrongAnswer,
                correctAnswerSummary: payload.correctAnswer,
                failedAt: new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC',
                redoSuccessCount: 0,
                isCleared: false,
              }
            : m
        );
      }
      const created: MistakeEntry = {
        id: `mst_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        userId: uid,
        questionId: payload.questionId,
        subjectId: payload.subjectId,
        topicName: payload.topicName,
        failedAt: new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC',
        studentWrongAnswer: payload.studentWrongAnswer,
        correctAnswerSummary: payload.correctAnswer,
        errorCategory: 'CONCEPT_GAP',
        redoSuccessCount: 0,
        isCleared: false,
      };
      return [created, ...prev];
    });
  };

  const recordMistakeRedoSuccess = (mistakeId: string) => {
    setMistakeNotebook((prev) =>
      prev.map((m) => {
        if (m.id !== mistakeId) return m;
        const nextCount = Math.min(3, m.redoSuccessCount + 1);
        const cleared = nextCount >= 3;
        if (cleared) {
          addToast(
            'success',
            '🎉 Đã xóa lỗ hổng kiến thức thành công (3/3)!',
            `Thưởng +40 XP Chuyên cần vì đã giải đúng 3 biến thể đẳng cấu liên tiếp.`
          );
          if (currentUser) {
            setUsers((uPrev) =>
              uPrev.map((u) =>
                u.id === currentUser.id ? { ...u, xpPoints: u.xpPoints + 40 } : u
              )
            );
          }
        } else {
          addToast(
            'success',
            `Chính xác! Tiến độ sửa sai: ${nextCount}/3`,
            `Hãy giải thêm ${3 - nextCount} biến thể đổi số khác để xóa câu này khỏi sổ tay.`
          );
        }
        return {
          ...m,
          redoSuccessCount: nextCount,
          isCleared: cleared,
        };
      })
    );
  };

  const submitFairnessAppeal = (payload: {
    attemptId?: string;
    questionId?: string;
    appealType: FairnessAppeal['appealType'];
    studentReason: string;
  }) => {
    const actor = currentUser || {
      id: 'usr_guest',
      fullName: 'Học sinh Cấp 3 (THPT)',
      email: 'student@deeplearning.edu.vn',
    };
    const newAppeal: FairnessAppeal = {
      id: `app_${Date.now()}`,
      userId: actor.id,
      userFullName: actor.fullName,
      userEmail: actor.email,
      attemptId: payload.attemptId,
      questionId: payload.questionId,
      appealType: payload.appealType,
      studentReason: payload.studentReason,
      status: 'PENDING',
      createdAt: new Date().toISOString(),
    };
    setAppeals((prev) => [newAppeal, ...prev]);
    if (typeof window !== 'undefined' && typeof fetch !== 'undefined') {
      const authHeaders = getClientAuthHeaders();
      if (currentUser) {
        void fetch('/api/db/appeals', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...authHeaders },
          body: JSON.stringify({ appeal: newAppeal }),
        })
          .then((res) => {
            if (!res.ok) addToast('warning', 'Chưa lưu khiếu nại lên máy chủ', `Mã lỗi ${res.status}.`);
          })
          .catch(() => {
            addToast('warning', 'Mất kết nối khi gửi khiếu nại', 'Khiếu nại chưa được lưu lên máy chủ.');
          });
      }
    }
    addToast(
      'success',
      'Đã gửi Khiếu nại Công bằng',
      'Yêu cầu đã được chuyển tới hàng đợi kiểm duyệt của Super Admin.'
    );
  };

  const adminApiRequest = async <T,>(
    url: string,
    method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
    body?: unknown
  ): Promise<
    | { ok: true; data: T }
    | { ok: false; offline: false; status: number; error: string }
    | { ok: false; offline: true; error: string }
  > => {
    if (typeof window === 'undefined' || typeof fetch === 'undefined') {
      return { ok: false, offline: true, error: 'Offline environment' };
    }
    try {
      const res = await fetch(url, {
        method,
        headers: {
          ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
          ...getClientAuthHeaders(),
        },
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
      const json = (await res.json().catch(() => null)) as (T & { error?: string }) | null;
      if (!res.ok) {
        return {
          ok: false,
          offline: false,
          status: res.status,
          error: json?.error || `Lỗi máy chủ (${res.status})`,
        };
      }
      return { ok: true, data: (json || {}) as T };
    } catch {
      return { ok: false, offline: true, error: 'Không kết nối được máy chủ API' };
    }
  };

  const appendServerAudit = (entry?: AuditLogEntry) => {
    if (!entry) return;
    setAuditLogs((prev) => [entry, ...prev.filter((a) => a.id !== entry.id)]);
  };

  const mergeReturnedUser = (userObj?: User) => {
    if (!userObj) return;
    setUsers((prev) => mergeHydratedUsers(prev, [userObj], hashPasswordWithSalt('server-verified')));
  };

  const adminCreateQuestion: AppContextValue['adminCreateQuestion'] = async (newQ) => {
    if (!verifyActiveAdminSession()) {
      addToast('error', 'Từ chối quyền Admin', 'Phiên Super Admin không hợp lệ.');
      return null;
    }
    const normalizedRules = newQ.isParameterized
      ? ensureParameterRulesForQuestion(newQ.parameterRules, [
          newQ.contentTemplate,
          newQ.formulaLatex,
          newQ.answerFormula,
          newQ.explanationText,
        ])
      : newQ.parameterRules;

    const payload: Question = {
      ...newQ,
      parameterRules: normalizedRules,
      id: `q_custom_${Date.now()}`,
      isVerified: newQ.isVerified ?? true,
    };

    const apiRes = await adminApiRequest<{ item: Question; auditLog?: AuditLogEntry }>(
      '/api/admin/questions',
      'POST',
      payload
    );
    if (!apiRes.ok) {
      addToast('error', 'Không thể tạo câu hỏi', apiRes.error);
      return null;
    }

    const created = apiRes.ok ? apiRes.data.item : payload;
    setDeletedQuestionIds((prev) => prev.filter((id) => id !== created.id));
    setQuestions((prev) => [created, ...prev.filter((q) => q.id !== created.id)]);
    if (apiRes.ok) {
      appendServerAudit(apiRes.data.auditLog);
    } else {
      setAuditLogs((prev) => [
        {
          id: `aud_${Date.now()}`,
          actorEmail: currentUser?.email || 'admin@system.local',
          actionType: 'ADMIN_CREATE_QUESTION',
          targetId: created.id,
          beforeValue: 'NONE',
          afterValue: `${created.subjectId} · ${created.questionType} · ${created.topicName}`,
          timestamp: new Date().toISOString(),
        },
        ...prev,
      ]);
    }
    addToast(
      'success',
      'Đã thêm câu hỏi chuẩn hóa mới!',
      `Câu hỏi "${created.topicName}" đã được lưu đồng bộ.`
    );
    return created;
  };

  const adminUpdateQuestion: AppContextValue['adminUpdateQuestion'] = async (questionId, updates) => {
    if (!verifyActiveAdminSession()) return false;
    const existing = questions.find((q) => q.id === questionId);
    if (!existing) return false;

    const merged: Question = { ...existing, ...updates, id: existing.id };
    if (merged.isParameterized) {
      merged.parameterRules = ensureParameterRulesForQuestion(merged.parameterRules, [
        merged.contentTemplate,
        merged.formulaLatex,
        merged.answerFormula,
        merged.explanationText,
      ]);
    }

    const apiRes = await adminApiRequest<{ item: Question; auditLog?: AuditLogEntry }>(
      `/api/admin/questions/${encodeURIComponent(questionId)}`,
      'PATCH',
      merged
    );
    if (!apiRes.ok) {
      addToast('error', 'Không thể cập nhật câu hỏi', apiRes.error);
      return false;
    }
    const updated = apiRes.ok ? apiRes.data.item : merged;
    setQuestions((prev) => prev.map((q) => (q.id === questionId ? updated : q)));
    if (apiRes.ok) {
      appendServerAudit(apiRes.data.auditLog);
    } else {
      appendServerAudit({
        id: `aud_q_upd_${Date.now()}`,
        actorEmail: currentUser?.email || 'admin',
        actionType: 'ADMIN_UPDATE_QUESTION',
        targetId: questionId,
        beforeValue: `type=${existing.questionType}`,
        afterValue: `verified=${updated.isVerified}, type=${updated.questionType}`,
        timestamp: new Date().toISOString(),
      });
    }
    addToast('success', 'Đã cập nhật câu hỏi', updated.topicName);
    return true;
  };

  const adminDeleteQuestion: AppContextValue['adminDeleteQuestion'] = async (questionId) => {
    if (!verifyActiveAdminSession()) return false;
    const apiRes = await adminApiRequest<{ deletedId: string; auditLog?: AuditLogEntry }>(
      `/api/admin/questions/${encodeURIComponent(questionId)}`,
      'DELETE'
    );
    if (!apiRes.ok) {
      addToast('error', 'Không thể xóa câu hỏi', apiRes.error);
      return false;
    }
    setDeletedQuestionIds((prev) => (prev.includes(questionId) ? prev : [...prev, questionId]));
    setQuestions((prev) => prev.filter((q) => q.id !== questionId));
    if (apiRes.ok) {
      appendServerAudit(apiRes.data.auditLog);
    } else {
      appendServerAudit({
        id: `aud_q_del_${Date.now()}`,
        actorEmail: currentUser?.email || 'admin',
        actionType: 'ADMIN_DELETE_QUESTION',
        targetId: questionId,
        beforeValue: 'ACTIVE',
        afterValue: 'DELETED',
        timestamp: new Date().toISOString(),
      });
    }
    addToast('warning', 'Đã xóa câu hỏi khỏi ngân hàng đề', questionId);
    return true;
  };

  const adminCloneQuestion: AppContextValue['adminCloneQuestion'] = async (questionId) => {
    const source = questions.find((q) => q.id === questionId);
    if (!source) return null;
    const { id: _id, ...rest } = source;
    return adminCreateQuestion({
      ...rest,
      topicName: `${source.topicName} (Bản sao)`,
      isVerified: source.isVerified,
    });
  };

  const adminToggleVerifyQuestion: AppContextValue['adminToggleVerifyQuestion'] = async (
    questionId,
    isVerified
  ) => {
    return adminUpdateQuestion(questionId, { isVerified });
  };

  const adminUpsertSubject: AppContextValue['adminUpsertSubject'] = async (payload) => {
    if (!verifyActiveAdminSession()) return null;
    const isEdit = Boolean(payload.id && subjects.some((s) => s.id === payload.id));
    const apiRes = await adminApiRequest<{ item: Subject }>(
      isEdit ? `/api/admin/subjects/${encodeURIComponent(payload.id!)}` : '/api/admin/subjects',
      isEdit ? 'PATCH' : 'POST',
      payload
    );
    if (!apiRes.ok) {
      addToast('error', 'Lỗi lưu môn học', apiRes.error);
      return null;
    }
    const item: Subject = apiRes.ok
      ? apiRes.data.item
      : {
          id: payload.id || `sub_${Date.now()}`,
          baseCode: payload.baseCode || 'math',
          grade: payload.grade || 10,
          name: payload.name.trim(),
          shortName: payload.shortName?.trim() || payload.name.trim().slice(0, 12),
          accentColor: payload.accentColor || '#2563EB',
          iconName: payload.iconName || 'BookOpen',
          isMandatory: Boolean(payload.isMandatory),
          isGraduationExamSubject: Boolean(payload.isGraduationExamSubject),
          description: payload.description || '',
          chapters: payload.chapters || [],
        };
    setSubjects((prev) =>
      prev.some((s) => s.id === item.id)
        ? prev.map((s) => (s.id === item.id ? item : s))
        : [...prev, item]
    );
    addToast('success', isEdit ? 'Đã cập nhật môn học' : 'Đã tạo môn học mới', item.name);
    return item;
  };

  const adminDeleteSubject: AppContextValue['adminDeleteSubject'] = async (subjectId) => {
    if (!verifyActiveAdminSession()) return false;
    const apiRes = await adminApiRequest<{ deletedId: string }>(
      `/api/admin/subjects/${encodeURIComponent(subjectId)}`,
      'DELETE'
    );
    if (!apiRes.ok) {
      addToast('error', 'Không thể xóa môn học', apiRes.error);
      return false;
    }
    setSubjects((prev) => prev.filter((s) => s.id !== subjectId));
    addToast('warning', 'Đã xóa môn học', subjectId);
    return true;
  };

  const adminUpsertFlashcard: AppContextValue['adminUpsertFlashcard'] = async (payload) => {
    if (!verifyActiveAdminSession()) return null;
    const isEdit = Boolean(payload.id && flashcards.some((f) => f.id === payload.id));
    const apiRes = await adminApiRequest<{ item: FlashcardItem }>(
      isEdit ? `/api/admin/flashcards/${encodeURIComponent(payload.id!)}` : '/api/admin/flashcards',
      isEdit ? 'PATCH' : 'POST',
      payload
    );
    if (!apiRes.ok) {
      addToast('error', 'Lỗi lưu Flashcard', apiRes.error);
      return null;
    }
    const item: FlashcardItem = apiRes.ok
      ? apiRes.data.item
      : {
          id: payload.id || `fc_${Date.now()}`,
          subjectId: payload.subjectId,
          grade: payload.grade || 10,
          chapterNumber: payload.chapterNumber || 1,
          frontTitle: payload.frontTitle,
          frontPrompt: payload.frontPrompt || payload.frontTitle,
          frontLatex: payload.frontLatex,
          backTitle: payload.backTitle || 'Kiến thức trọng tâm',
          backExplanation: payload.backExplanation,
          backLatex: payload.backLatex,
          status: payload.status || 'FORGOT',
        };
    setFlashcards((prev) =>
      prev.some((f) => f.id === item.id)
        ? prev.map((f) => (f.id === item.id ? item : f))
        : [item, ...prev]
    );
    addToast('success', isEdit ? 'Đã cập nhật Flashcard' : 'Đã tạo Flashcard mới', item.frontTitle);
    return item;
  };

  const adminDeleteFlashcard: AppContextValue['adminDeleteFlashcard'] = async (flashcardId) => {
    if (!verifyActiveAdminSession()) return false;
    const apiRes = await adminApiRequest<{ deletedId: string }>(
      `/api/admin/flashcards/${encodeURIComponent(flashcardId)}`,
      'DELETE'
    );
    if (!apiRes.ok) {
      addToast('error', 'Không thể xóa Flashcard', apiRes.error);
      return false;
    }
    setFlashcards((prev) => prev.filter((f) => f.id !== flashcardId));
    addToast('warning', 'Đã xóa Flashcard', flashcardId);
    return true;
  };

  const adminCreateUser: AppContextValue['adminCreateUser'] = async (payload) => {
    if (!verifyActiveAdminSession()) {
      return { success: false, error: 'Phiên Super Admin không hợp lệ.' };
    }
    const apiRes = await adminApiRequest<{ item: User; auditLog?: AuditLogEntry }>(
      '/api/admin/users',
      'POST',
      payload
    );
    if (!apiRes.ok) {
      addToast('error', 'Không thể tạo người dùng', apiRes.error);
      return { success: false, error: apiRes.error };
    }

    if (apiRes.ok) {
      mergeReturnedUser(apiRes.data.item);
      appendServerAudit(apiRes.data.auditLog);
      addToast('success', 'Đã tạo tài khoản mới', `${apiRes.data.item.fullName} (${apiRes.data.item.role})`);
      return { success: true, user: toClientUser(apiRes.data.item) };
    }

    const emailClean = payload.email.trim().toLowerCase();
    const unameClean = payload.username.trim().toLowerCase();
    if (users.some((u) => userMatchesIdentifier(u, emailClean, unameClean))) {
      return { success: false, error: 'Email hoặc Username đã tồn tại.' };
    }
    const created: User = {
      id: `usr_${Date.now()}`,
      email: payload.email.trim(),
      username: payload.username.trim(),
      fullName: payload.fullName.trim(),
      password: hashPasswordWithSalt(payload.password),
      role: payload.role,
      grade: payload.grade || 10,
      schoolName: payload.schoolName?.trim() || 'THPT FPT',
      className: payload.className?.trim() || (payload.role === 'STUDENT' ? 'Chưa vào lớp' : 'GV-THPT'),
      textbookSet: payload.textbookSet || 'KNTT',
      selectedSubjects: ['math10', 'phys10', 'chem10', 'eng10'],
      eloRating: payload.eloRating ?? 1200,
      xpPoints: payload.xpPoints ?? 100,
      streakDays: 0,
      trustScore: payload.trustScore ?? 100,
      calibrationMatchesPlayed: 0,
      isRankedEligible: payload.role === 'STUDENT',
      isActive: true,
      isImmutableRoot: false,
      teacherStatus: payload.role === 'TEACHER' ? 'VERIFIED_EDUCATOR' : undefined,
      createdAt: new Date().toISOString(),
      subjectMastery: { math10: 75 },
      eloHistory: [{ date: 'Khởi tạo', elo: payload.eloRating ?? 1200, label: 'Admin tạo' }],
    };
    setUsers((prev) => [...prev, created]);
    appendServerAudit({
      id: `aud_u_create_${Date.now()}`,
      actorEmail: currentUser?.email || 'admin',
      actionType: 'ADMIN_CREATE_USER',
      targetId: created.email,
      beforeValue: 'NONE',
      afterValue: `role=${created.role}, class=${created.className}`,
      timestamp: new Date().toISOString(),
    });
    addToast('success', 'Đã tạo tài khoản mới', `${created.fullName} (${created.role})`);
    return { success: true, user: toClientUser(created) };
  };

  const adminUpdateUser: AppContextValue['adminUpdateUser'] = async (userId, updates) => {
    if (!verifyActiveAdminSession()) {
      return { success: false, error: 'Phiên Super Admin không hợp lệ.' };
    }
    const targetUser = users.find((u) => u.id === userId);
    if (!targetUser) return { success: false, error: 'Không tìm thấy người dùng.' };
    if (targetUser.isImmutableRoot) {
      addToast('error', 'Từ chối chỉnh sửa', 'Không thể thay đổi tài khoản Root tối cao.');
      return { success: false, error: 'Không thể chỉnh sửa tài khoản Root bất khả xâm phạm.' };
    }

    const apiRes = await adminApiRequest<{ item: User; auditLog?: AuditLogEntry }>(
      `/api/admin/users/${encodeURIComponent(userId)}`,
      'PATCH',
      updates
    );
    if (!apiRes.ok) {
      addToast('error', 'Không thể cập nhật người dùng', apiRes.error);
      return { success: false, error: apiRes.error };
    }

    if (apiRes.ok) {
      mergeReturnedUser(apiRes.data.item);
      appendServerAudit(apiRes.data.auditLog);
      const toastTitle =
        updates.role === 'SUPER_ADMIN'
          ? 'Đã duyệt lên Admin'
          : updates.role === 'TEACHER'
          ? 'Đã nâng lên Giáo viên'
          : updates.role === 'STUDENT'
          ? 'Đã hạ cấp xuống Học sinh'
          : updates.pendingAdminPromotion === true
          ? 'Đã thêm vào hàng chờ Admin'
          : updates.pendingAdminPromotion === false
          ? 'Đã gỡ khỏi hàng chờ Admin'
          : 'Đã cập nhật hồ sơ người dùng';
      addToast('success', toastTitle, apiRes.data.item.fullName);
      return { success: true };
    }

    const nextRole = updates.role ?? targetUser.role;
    const nextPending =
      nextRole === 'SUPER_ADMIN'
        ? false
        : updates.pendingAdminPromotion ?? Boolean(targetUser.pendingAdminPromotion);
    setUsers((prev) =>
      prev.map((u) => {
        if (u.id !== userId) return u;
        const nextElo =
          updates.eloRating !== undefined
            ? Math.max(800, Number(updates.eloRating))
            : updates.eloDelta !== undefined
            ? Math.max(800, u.eloRating + Number(updates.eloDelta))
            : u.eloRating;
        return {
          ...u,
          ...updates,
          role: nextRole,
          teacherStatus:
            updates.teacherStatus ??
            (nextRole === 'TEACHER' ? u.teacherStatus || 'VERIFIED_EDUCATOR' : undefined),
          pendingAdminPromotion: nextPending,
          adminQueueRequestedAt: nextPending
            ? u.adminQueueRequestedAt || new Date().toISOString()
            : undefined,
          adminQueueRequestedBy: nextPending
            ? u.adminQueueRequestedBy || currentUser?.email
            : undefined,
          adminQueueNote: nextPending ? updates.adminQueueNote ?? u.adminQueueNote : undefined,
          isRankedEligible:
            updates.isRankedEligible !== undefined
              ? updates.isRankedEligible
              : updates.role !== undefined
              ? nextRole === 'STUDENT'
              : u.isRankedEligible,
          eloRating: nextElo,
          trustScore:
            updates.trustScore !== undefined
              ? Math.max(0, Math.min(100, Number(updates.trustScore)))
              : u.trustScore,
          xpPoints:
            updates.xpPoints !== undefined ? Math.max(0, Number(updates.xpPoints)) : u.xpPoints,
        };
      })
    );
    appendServerAudit({
      id: `aud_u_upd_${Date.now()}`,
      actorEmail: currentUser?.email || 'admin',
      actionType: 'ADMIN_USER_ADJUSTMENT',
      targetId: targetUser.email,
      beforeValue: `Role=${targetUser.role}, Trust=${targetUser.trustScore}%, ELO=${targetUser.eloRating}`,
      afterValue: JSON.stringify(updates),
      timestamp: new Date().toISOString(),
    });
    addToast('success', 'Đã cập nhật hồ sơ người dùng', `Đã lưu thay đổi cho ${targetUser.fullName}.`);
    return { success: true };
  };

  const adminRefreshUsers: AppContextValue['adminRefreshUsers'] = async () => {
    if (!verifyActiveAdminSession()) return false;
    const apiRes = await adminApiRequest<{ items: User[] }>('/api/admin/users', 'GET');
    if (apiRes.ok && Array.isArray(apiRes.data?.items)) {
      setUsers(mergeHydratedUsers([], apiRes.data.items, hashPasswordWithSalt('server-verified')));
      addToast('success', 'Đã tải lại danh sách tài khoản', `${apiRes.data.items.length} tài khoản.`);
      return true;
    }
    if (!apiRes.ok) {
      addToast('error', 'Không thể tải danh sách tài khoản', apiRes.error);
    }
    return false;
  };

  const adminDeleteUser: AppContextValue['adminDeleteUser'] = async (userId) => {
    if (!verifyActiveAdminSession()) {
      return { success: false, error: 'Phiên Super Admin không hợp lệ.' };
    }
    const targetUser = users.find((u) => u.id === userId);
    if (!targetUser) return { success: false, error: 'Không tìm thấy người dùng.' };
    if (targetUser.id === currentUser?.id) {
      addToast('error', 'Từ chối xóa', 'Không thể tự xóa tài khoản đang đăng nhập.');
      return { success: false, error: 'Không thể tự xóa tài khoản đang đăng nhập.' };
    }
    if (targetUser.isImmutableRoot) {
      addToast('error', 'Từ chối xóa', 'Không thể xóa tài khoản Root tối cao.');
      return { success: false, error: 'Không thể xóa tài khoản Root bất khả xâm phạm.' };
    }

    const apiRes = await adminApiRequest<{ deletedId: string; auditLog?: AuditLogEntry }>(
      `/api/admin/users/${encodeURIComponent(userId)}`,
      'DELETE'
    );
    if (!apiRes.ok) {
      addToast('error', 'Không thể xóa người dùng', apiRes.error);
      return { success: false, error: apiRes.error };
    }
    setUsers((prev) => prev.filter((u) => u.id !== userId));
    if (apiRes.ok) {
      appendServerAudit(apiRes.data.auditLog);
    } else {
      appendServerAudit({
        id: `aud_u_del_${Date.now()}`,
        actorEmail: currentUser?.email || 'admin',
        actionType: 'ADMIN_DELETE_USER',
        targetId: targetUser.email,
        beforeValue: `role=${targetUser.role}`,
        afterValue: 'DELETED',
        timestamp: new Date().toISOString(),
      });
    }
    addToast('warning', 'Đã xóa tài khoản', targetUser.email);
    return { success: true };
  };

  const adminResetUserPassword: AppContextValue['adminResetUserPassword'] = async (
    userId,
    newPassword
  ) => {
    if (!verifyActiveAdminSession()) {
      return { success: false, error: 'Phiên Super Admin không hợp lệ.' };
    }
    if (newPassword.length < 8) {
      return { success: false, error: 'Mật khẩu mới cần tối thiểu 8 ký tự.' };
    }
    const targetUser = users.find((u) => u.id === userId);
    if (!targetUser || targetUser.isImmutableRoot) {
      return { success: false, error: 'Không thể đặt lại mật khẩu tài khoản này.' };
    }
    const apiRes = await adminApiRequest<{ item: User; auditLog?: AuditLogEntry }>(
      `/api/admin/users/${encodeURIComponent(userId)}/reset-password`,
      'POST',
      { password: newPassword }
    );
    if (!apiRes.ok) {
      addToast('error', 'Lỗi đặt lại mật khẩu', apiRes.error);
      return { success: false, error: apiRes.error };
    }
    if (!apiRes.ok) {
      const hashed = hashPasswordWithSalt(newPassword);
      setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, password: hashed } : u)));
      appendServerAudit({
        id: `aud_u_pwd_${Date.now()}`,
        actorEmail: currentUser?.email || 'admin',
        actionType: 'ADMIN_RESET_PASSWORD',
        targetId: targetUser.email,
        beforeValue: 'HASHED_CREDENTIAL',
        afterValue: 'PASSWORD_RESET_BY_ADMIN',
        timestamp: new Date().toISOString(),
      });
    } else {
      appendServerAudit(apiRes.data.auditLog);
    }
    addToast('success', 'Đã đặt lại mật khẩu mới', targetUser.email);
    return { success: true };
  };

  const adminResolveAttemptFlag: AppContextValue['adminResolveAttemptFlag'] = async (
    attemptId,
    decision,
    options
  ) => {
    if (!verifyActiveAdminSession()) return;
    const targetAttempt = examAttempts.find((a) => a.id === attemptId);
    if (!targetAttempt) return;

    const apiRes = await adminApiRequest<{
      item: ExamAttempt;
      user?: User;
      auditLog?: AuditLogEntry;
    }>(`/api/admin/attempts/${encodeURIComponent(attemptId)}`, 'PATCH', {
      decision,
      eloDelta: options?.eloDelta,
      trustDelta: options?.trustDelta,
    });
    if (!apiRes.ok) {
      addToast('error', 'Không thể xử lý phiên thi', apiRes.error);
      return;
    }

    if (apiRes.ok) {
      setExamAttempts((prev) =>
        prev.map((a) => (a.id === attemptId ? apiRes.data.item : a))
      );
      if (apiRes.data.user) mergeReturnedUser(apiRes.data.user);
      appendServerAudit(apiRes.data.auditLog);
      addToast('success', 'Đã xử lý phiên thi', `${decision} — ${targetAttempt.userFullName}`);
      return;
    }

    const customElo = options?.eloDelta;
    const customTrust = options?.trustDelta;

    if (decision === 'CLEAR_FLAG') {
      const eloChange = customElo ?? 18;
      const trustChange = customTrust ?? 15;
      setExamAttempts((prev) =>
        prev.map((a) =>
          a.id === attemptId ? { ...a, integrityStatus: 'CLEAN', eloDelta: eloChange } : a
        )
      );
      setUsers((prev) =>
        prev.map((u) =>
          u.id === targetAttempt.userId
            ? {
                ...u,
                trustScore: Math.min(100, Math.max(0, u.trustScore + trustChange)),
                eloRating: Math.max(800, u.eloRating + eloChange),
              }
            : u
        )
      );
      addToast(
        'success',
        'Đã xóa cờ & Khôi phục công bằng!',
        `Điều chỉnh ${eloChange >= 0 ? `+${eloChange}` : eloChange} ELO cho ${targetAttempt.userFullName}.`
      );
    } else if (decision === 'CONFIRM_CHEAT') {
      const eloChange = customElo !== undefined ? -Math.abs(customElo) : -30;
      const trustChange = customTrust !== undefined ? -Math.abs(customTrust) : -20;
      setExamAttempts((prev) =>
        prev.map((a) =>
          a.id === attemptId
            ? { ...a, integrityStatus: 'INVALIDATED', scoreScale10: 0, eloDelta: eloChange }
            : a
        )
      );
      setUsers((prev) =>
        prev.map((u) =>
          u.id === targetAttempt.userId
            ? {
                ...u,
                trustScore: Math.max(0, Math.min(100, u.trustScore + trustChange)),
                eloRating: Math.max(800, u.eloRating + eloChange),
              }
            : u
        )
      );
      addToast(
        'warning',
        'Đã xác nhận vi phạm quy chế thi',
        `Hủy bài thi và điều chỉnh ${eloChange} ELO đối với ${targetAttempt.userFullName}.`
      );
    } else if (decision === 'BAN_USER') {
      setExamAttempts((prev) =>
        prev.map((a) => (a.id === attemptId ? { ...a, integrityStatus: 'INVALIDATED' } : a))
      );
      setUsers((prev) =>
        prev.map((u) =>
          u.id === targetAttempt.userId && !u.isImmutableRoot
            ? {
                ...u,
                isBanned: true,
                banReason: 'Vi phạm nghiêm trọng quy chế chống gian lận trong phòng thi xếp hạng.',
                trustScore: 0,
              }
            : u
        )
      );
      addToast(
        'error',
        'Đã khóa tài khoản vi phạm',
        `Tài khoản ${targetAttempt.userEmail} đã bị khóa quyền thi đấu.`
      );
    }

    appendServerAudit({
      id: `aud_${Date.now()}`,
      actorEmail: currentUser?.email || 'admin@system.local',
      actionType: `PROCTOR_${decision}`,
      targetId: attemptId,
      beforeValue: `status=${targetAttempt.integrityStatus}`,
      afterValue: `decision=${decision} for ${targetAttempt.userEmail}`,
      timestamp: new Date().toISOString(),
    });
  };

  const adminDeleteAttempt: AppContextValue['adminDeleteAttempt'] = async (attemptId) => {
    if (!verifyActiveAdminSession()) return false;
    const apiRes = await adminApiRequest<{ deletedId: string }>(
      `/api/admin/attempts/${encodeURIComponent(attemptId)}`,
      'DELETE'
    );
    if (!apiRes.ok) {
      addToast('error', 'Không thể xóa phiên thi', apiRes.error);
      return false;
    }
    setExamAttempts((prev) => prev.filter((a) => a.id !== attemptId));
    appendServerAudit({
      id: `aud_att_del_${Date.now()}`,
      actorEmail: currentUser?.email || 'admin',
      actionType: 'ADMIN_DELETE_ATTEMPT',
      targetId: attemptId,
      beforeValue: 'RECORDED',
      afterValue: 'DELETED',
      timestamp: new Date().toISOString(),
    });
    addToast('warning', 'Đã xóa phiên thi khỏi danh sách', attemptId);
    return true;
  };

  const adminResolveAppeal: AppContextValue['adminResolveAppeal'] = async (
    appealId,
    status,
    adminResponse,
    options
  ) => {
    if (!verifyActiveAdminSession()) return;
    const target = appeals.find((a) => a.id === appealId);
    if (!target) return;

    const apiRes = await adminApiRequest<{
      item: FairnessAppeal;
      user?: User;
      auditLog?: AuditLogEntry;
    }>(`/api/admin/appeals/${encodeURIComponent(appealId)}`, 'PATCH', {
      status,
      adminResponse,
      eloDelta: options?.eloDelta,
      trustDelta: options?.trustDelta,
    });
    if (!apiRes.ok) {
      addToast('error', 'Không thể xử lý kháng cáo', apiRes.error);
      return;
    }

    if (apiRes.ok) {
      setAppeals((prev) => prev.map((a) => (a.id === appealId ? apiRes.data.item : a)));
      if (apiRes.data.user) mergeReturnedUser(apiRes.data.user);
      appendServerAudit(apiRes.data.auditLog);
      addToast('success', `Đã xử lý kháng cáo (${status})`, target.userFullName);
      return;
    }

    const eloRestore = status === 'APPROVED' ? options?.eloDelta ?? 15 : 0;
    const trustRestore = status === 'APPROVED' ? options?.trustDelta ?? 10 : 0;

    setAppeals((prev) =>
      prev.map((a) =>
        a.id === appealId
          ? {
              ...a,
              status,
              adminResponse,
              resolvedBy: currentUser?.email || 'admin@system.local',
              eloRestored: eloRestore,
            }
          : a
      )
    );

    if (status === 'APPROVED') {
      setUsers((prev) =>
        prev.map((u) =>
          u.id === target.userId
            ? {
                ...u,
                eloRating: Math.max(800, u.eloRating + eloRestore),
                trustScore: Math.min(100, Math.max(0, u.trustScore + trustRestore)),
                isBanned: false,
              }
            : u
        )
      );
      addToast(
        'success',
        'Đã cập nhật hồ sơ sau khi duyệt kháng cáo!',
        `Đã duyệt kháng cáo và hoàn trả ${eloRestore >= 0 ? `+${eloRestore}` : eloRestore} ELO cho ${target.userFullName}.`
      );
    } else {
      addToast('warning', 'Đã từ chối kháng cáo', `Kháng cáo #${appealId} đã đóng.`);
    }

    appendServerAudit({
      id: `aud_${Date.now()}`,
      actorEmail: currentUser?.email || 'admin@system.local',
      actionType: `APPEAL_${status}`,
      targetId: appealId,
      beforeValue: 'PENDING',
      afterValue: `${status}: ${adminResponse}`,
      timestamp: new Date().toISOString(),
    });
  };

  const adminUpdateUserTrustOrBan: AppContextValue['adminUpdateUserTrustOrBan'] = async (
    userId,
    updates
  ) => {
    await adminUpdateUser(userId, updates);
  };

  const adminCreateTournament: AppContextValue['adminCreateTournament'] = async (payload) => {
    if (!verifyActiveAdminSession()) return null;
    const apiRes = await adminApiRequest<{ item: LiveTournament }>(
      '/api/admin/tournaments',
      'POST',
      payload
    );
    if (!apiRes.ok) {
      addToast('error', 'Không thể tạo kỳ thi', apiRes.error);
      return null;
    }

    const created: LiveTournament = apiRes.ok
      ? apiRes.data.item
      : {
          id: `tour_${Date.now()}`,
          title: payload.title,
          subjectId: payload.subjectId,
          scheduledStartAt:
            payload.scheduledStartAt || new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC',
          scheduledEndAt:
            payload.scheduledEndAt ||
            new Date(Date.now() + 90 * 60 * 1000).toISOString().slice(0, 16).replace('T', ' ') + ' UTC',
          durationMinutes: payload.durationMinutes,
          status: payload.status || 'LIVE',
          registeredCount: 0,
          questionCount: payload.questionCount,
          matrixConfig: payload.matrixConfig || systemSettings.matrixConfig,
          liveLeaderboard: [],
        };
    setLiveTournaments((prev) => [created, ...prev]);
    if (!apiRes.ok) {
      appendServerAudit({
        id: `aud_${Date.now()}`,
        actorEmail: currentUser?.email || 'admin@system.local',
        actionType: 'BROADCAST_LIVE_TOURNAMENT',
        targetId: created.id,
        beforeValue: 'NONE',
        afterValue: `${created.title} (${created.durationMinutes}m · ${created.status})`,
        timestamp: new Date().toISOString(),
      });
    }
    addToast(
      'success',
      'Đã phát sóng Kỳ thi Chung Toàn Khối!',
      `Kỳ thi "${created.title}" đang ở trạng thái ${created.status}.`
    );
    return created;
  };

  const adminUpdateTournament: AppContextValue['adminUpdateTournament'] = async (
    tournamentId,
    updates
  ) => {
    if (!verifyActiveAdminSession()) return false;
    const apiRes = await adminApiRequest<{ item: LiveTournament; auditLog?: AuditLogEntry }>(
      `/api/admin/tournaments/${encodeURIComponent(tournamentId)}`,
      'PATCH',
      updates
    );
    if (!apiRes.ok) {
      addToast('error', 'Không thể cập nhật kỳ thi', apiRes.error);
      return false;
    }
    if (apiRes.ok) {
      setLiveTournaments((prev) =>
        prev.map((t) => (t.id === tournamentId ? apiRes.data.item : t))
      );
      appendServerAudit(apiRes.data.auditLog);
    } else {
      setLiveTournaments((prev) =>
        prev.map((t) => (t.id === tournamentId ? { ...t, ...updates } : t))
      );
      appendServerAudit({
        id: `aud_t_upd_${Date.now()}`,
        actorEmail: currentUser?.email || 'admin',
        actionType: 'ADMIN_UPDATE_TOURNAMENT',
        targetId: tournamentId,
        beforeValue: 'TOURNAMENT',
        afterValue: JSON.stringify(updates),
        timestamp: new Date().toISOString(),
      });
    }
    addToast('success', 'Đã cập nhật kỳ thi', tournamentId);
    return true;
  };

  const adminToggleTournamentStatus: AppContextValue['adminToggleTournamentStatus'] = async (
    tournamentId,
    status
  ) => {
    await adminUpdateTournament(tournamentId, { status });
  };

  const adminDeleteTournament: AppContextValue['adminDeleteTournament'] = async (tournamentId) => {
    if (!verifyActiveAdminSession()) return false;
    const apiRes = await adminApiRequest<{ deletedId: string }>(
      `/api/admin/tournaments/${encodeURIComponent(tournamentId)}`,
      'DELETE'
    );
    if (!apiRes.ok) {
      addToast('error', 'Không thể xóa kỳ thi', apiRes.error);
      return false;
    }
    setLiveTournaments((prev) => prev.filter((t) => t.id !== tournamentId));
    appendServerAudit({
      id: `aud_t_del_${Date.now()}`,
      actorEmail: currentUser?.email || 'admin',
      actionType: 'ADMIN_DELETE_TOURNAMENT',
      targetId: tournamentId,
      beforeValue: 'TOURNAMENT',
      afterValue: 'DELETED',
      timestamp: new Date().toISOString(),
    });
    addToast('warning', 'Đã xóa kỳ thi toàn khối', tournamentId);
    return true;
  };

  const adminKickTournamentParticipant: AppContextValue['adminKickTournamentParticipant'] = async (
    tournamentId,
    participantUserId
  ) => {
    const target = liveTournaments.find((t) => t.id === tournamentId);
    if (!target) return false;
    const nextLeaderboard = target.liveLeaderboard.filter((p) => p.userId !== participantUserId);
    const nextCount = Math.max(0, nextLeaderboard.length);
    return adminUpdateTournament(tournamentId, {
      liveLeaderboard: nextLeaderboard,
      registeredCount: nextCount,
    });
  };

  const adminRefreshDuelRooms: AppContextValue['adminRefreshDuelRooms'] = async () => {
    if (!verifyActiveAdminSession()) return [];
    const apiRes = await adminApiRequest<{ items: AdminDuelRoomSummary[] }>(
      '/api/admin/duel-rooms',
      'GET'
    );
    if (apiRes.ok && Array.isArray(apiRes.data.items)) {
      setAdminDuelRooms(apiRes.data.items);
      return apiRes.data.items;
    }
    return adminDuelRooms;
  };

  const adminCloseDuelRoom: AppContextValue['adminCloseDuelRoom'] = async (pin) => {
    if (!verifyActiveAdminSession()) return false;
    const apiRes = await adminApiRequest<{ removed: boolean }>(
      `/api/admin/duel-rooms/${encodeURIComponent(pin)}`,
      'DELETE'
    );
    if (!apiRes.ok) {
      addToast('error', 'Không thể đóng phòng 1v1', apiRes.error);
      return false;
    }
    setAdminDuelRooms((prev) => prev.filter((r) => r.pin !== pin));
    addToast('warning', `Đã đóng phòng đấu PIN #${pin}`, 'Phòng đã bị giải phóng khỏi máy chủ.');
    return true;
  };

  const adminImportQuestionsJson: AppContextValue['adminImportQuestionsJson'] = async (jsonStr) => {
    if (!verifyActiveAdminSession()) {
      return { success: false, count: 0, error: 'Phiên Super Admin không hợp lệ.' };
    }
    try {
      const parsed = JSON.parse(jsonStr);
      const list = Array.isArray(parsed) ? parsed : parsed.questions;
      if (!Array.isArray(list) || list.length === 0) {
        return {
          success: false,
          count: 0,
          error: 'Dữ liệu JSON không chứa mảng câu hỏi hợp lệ.',
        };
      }
      const validQuestions: Question[] = list
        .filter((item) => item && item.subjectId && (item.contentTemplate || item.promptTemplate))
        .map((item, idx) => ({
          ...item,
          contentTemplate: item.contentTemplate || item.promptTemplate,
          id: item.id || `q_import_${Date.now()}_${idx}`,
          isVerified: true,
        }));

      if (validQuestions.length === 0) {
        return {
          success: false,
          count: 0,
          error: 'Không tìm thấy câu hỏi nào có đủ trường subjectId và contentTemplate.',
        };
      }

      const apiRes = await adminApiRequest<{
        count: number;
        items: Question[];
        auditLog?: AuditLogEntry;
      }>('/api/admin/questions/import', 'POST', { questions: validQuestions });
      if (!apiRes.ok) {
        return { success: false, count: 0, error: apiRes.error };
      }

      const imported = apiRes.ok ? apiRes.data.items : validQuestions;
      const importedIds = new Set(imported.map((q) => q.id));
      setDeletedQuestionIds((prev) => prev.filter((id) => !importedIds.has(id)));
      setQuestions((prev) => {
        const filteredPrev = prev.filter((q) => !importedIds.has(q.id));
        return [...imported, ...filteredPrev];
      });

      if (apiRes.ok) {
        appendServerAudit(apiRes.data.auditLog);
      } else {
        appendServerAudit({
          id: `aud_${Date.now()}`,
          actorEmail: currentUser?.email || 'admin@system.local',
          actionType: 'IMPORT_QUESTION_BANK_JSON',
          targetId: `batch_${imported.length}_items`,
          beforeValue: `${questions.length} questions`,
          afterValue: `Imported ${imported.length} verified questions`,
          timestamp: new Date().toISOString(),
        });
      }

      addToast(
        'success',
        `Đã nạp thành công ${imported.length} câu hỏi!`,
        'Ngân hàng câu hỏi đã đồng bộ và ghi Nhật ký Kiểm toán.'
      );
      return { success: true, count: imported.length };
    } catch {
      return {
        success: false,
        count: 0,
        error: 'Cú pháp JSON không hợp lệ. Vui lòng kiểm tra lại định dạng.',
      };
    }
  };

  const adminUpdateSystemSettings: AppContextValue['adminUpdateSystemSettings'] = async (
    updates
  ) => {
    if (!verifyActiveAdminSession()) {
      return { success: false, error: 'Phiên Super Admin không hợp lệ.' };
    }
    const apiRes = await adminApiRequest<{ settings: SystemSettings; auditLog?: AuditLogEntry }>(
      '/api/admin/settings',
      'PATCH',
      updates
    );
    if (!apiRes.ok) {
      addToast('error', 'Cấu hình không hợp lệ', apiRes.error);
      return { success: false, error: apiRes.error };
    }
    const nextSettings: SystemSettings = apiRes.ok
      ? apiRes.data.settings
      : {
          ...systemSettings,
          ...updates,
          matrixConfig: {
            ...systemSettings.matrixConfig,
            ...(updates.matrixConfig || {}),
          },
          tabSwitchConfig: {
            ...systemSettings.tabSwitchConfig,
            ...(updates.tabSwitchConfig || {}),
          },
          updatedAt: new Date().toISOString(),
        };
    setSystemSettings(nextSettings);
    if (apiRes.ok) {
      appendServerAudit(apiRes.data.auditLog);
    } else {
      appendServerAudit({
        id: `aud_cfg_${Date.now()}`,
        actorEmail: currentUser?.email || 'admin',
        actionType: 'ADMIN_UPDATE_SYSTEM_SETTINGS',
        targetId: 'SYSTEM_SETTINGS',
        beforeValue: `maintenance=${systemSettings.maintenanceMode}`,
        afterValue: `maintenance=${nextSettings.maintenanceMode}`,
        timestamp: new Date().toISOString(),
      });
    }
    addToast('success', 'Đã lưu Cấu hình Hệ thống', 'Thông số ma trận & phòng thi đã có hiệu lực.');
    return { success: true, settings: nextSettings };
  };

  const adminExportSystemBackup: AppContextValue['adminExportSystemBackup'] = async () => {
    if (!verifyActiveAdminSession()) return null;
    const apiRes = await adminApiRequest<Record<string, unknown>>('/api/admin/backup', 'GET');
    if (apiRes.ok) {
      return apiRes.data;
    }
    return {
      version: 2,
      exportedAt: new Date().toISOString(),
      users: clientUsers,
      subjects,
      flashcards,
      customQuestions,
      deletedQuestionIds,
      classrooms,
      examAttempts,
      appeals,
      auditLogs,
      liveTournaments,
      feedbackItems,
      teacherApplications,
      systemSettings,
    };
  };

  const adminRestoreSystemBackup: AppContextValue['adminRestoreSystemBackup'] = async (
    backupInput
  ) => {
    if (!verifyActiveAdminSession()) {
      return { success: false, error: 'Phiên Super Admin không hợp lệ.' };
    }
    let parsedObj = backupInput;
    if (typeof backupInput === 'string') {
      try {
        parsedObj = JSON.parse(backupInput);
      } catch {
        return { success: false, error: 'Tệp JSON sao lưu không đúng cú pháp.' };
      }
    }
    if (!parsedObj || typeof parsedObj !== 'object') {
      return { success: false, error: 'Payload sao lưu không hợp lệ.' };
    }

    const apiRes = await adminApiRequest<{
      success: boolean;
      snapshot: {
        users?: User[];
        classrooms?: ClassroomGrade10[];
        customQuestions?: Question[];
        deletedQuestionIds?: string[];
        subjects?: Subject[];
        flashcards?: FlashcardItem[];
        examAttempts?: ExamAttempt[];
        appeals?: FairnessAppeal[];
        auditLogs?: AuditLogEntry[];
        liveTournaments?: LiveTournament[];
        feedbackItems?: FeedbackItem[];
        teacherApplications?: CanvaTeacherApplication[];
        systemSettings?: SystemSettings;
      };
    }>('/api/admin/backup', 'POST', { backup: parsedObj });

    if (!apiRes.ok) {
      addToast('error', 'Khôi phục thất bại', apiRes.error);
      return { success: false, error: apiRes.error };
    }

    if (apiRes.ok && apiRes.data.snapshot) {
      const snap = apiRes.data.snapshot;
      if (Array.isArray(snap.users)) {
        setUsers(mergeHydratedUsers([], snap.users, hashPasswordWithSalt('server-verified')));
      }
      if (Array.isArray(snap.subjects)) setSubjects(snap.subjects);
      if (Array.isArray(snap.flashcards)) setFlashcards(snap.flashcards);
      if (Array.isArray(snap.deletedQuestionIds)) setDeletedQuestionIds(snap.deletedQuestionIds);
      const baseQs = [...BASE_QUESTION_BANK, ...extraBaseQuestions];
      setQuestions(mergeQuestionBank(baseQs, snap.customQuestions || [], snap.deletedQuestionIds || []));
      if (Array.isArray(snap.classrooms)) setClassrooms(snap.classrooms);
      if (Array.isArray(snap.examAttempts)) setExamAttempts(snap.examAttempts);
      if (Array.isArray(snap.appeals)) setAppeals(snap.appeals);
      if (Array.isArray(snap.auditLogs)) setAuditLogs(snap.auditLogs);
      if (Array.isArray(snap.liveTournaments)) setLiveTournaments(snap.liveTournaments);
      if (Array.isArray(snap.feedbackItems)) setFeedbackItems(snap.feedbackItems);
      if (Array.isArray(snap.teacherApplications)) setTeacherApplications(snap.teacherApplications);
      if (snap.systemSettings) setSystemSettings(snap.systemSettings);
      addToast('success', 'Đã khôi phục toàn bộ dữ liệu hệ thống!', 'Tài khoản Root được giữ nguyên an toàn.');
      return { success: true };
    }

    const raw = parsedObj as Record<string, unknown>;
    if (Array.isArray(raw.subjects)) setSubjects(raw.subjects as Subject[]);
    if (Array.isArray(raw.flashcards)) setFlashcards(raw.flashcards as FlashcardItem[]);
    const delIds = Array.isArray(raw.deletedQuestionIds) ? (raw.deletedQuestionIds as string[]) : [];
    setDeletedQuestionIds(delIds);
    if (Array.isArray(raw.customQuestions)) {
      setQuestions(mergeQuestionBank([...BASE_QUESTION_BANK, ...extraBaseQuestions], raw.customQuestions as Question[], delIds));
    }
    if (Array.isArray(raw.classrooms)) setClassrooms(raw.classrooms as ClassroomGrade10[]);
    if (Array.isArray(raw.examAttempts)) setExamAttempts(raw.examAttempts as ExamAttempt[]);
    if (Array.isArray(raw.appeals)) setAppeals(raw.appeals as FairnessAppeal[]);
    if (Array.isArray(raw.liveTournaments)) setLiveTournaments(raw.liveTournaments as LiveTournament[]);
    if (Array.isArray(raw.feedbackItems)) setFeedbackItems(raw.feedbackItems as FeedbackItem[]);
    if (Array.isArray(raw.teacherApplications)) setTeacherApplications(raw.teacherApplications as CanvaTeacherApplication[]);
    if (raw.systemSettings) setSystemSettings(raw.systemSettings as SystemSettings);
    addToast('success', 'Đã khôi phục bản sao lưu cục bộ!', 'Các phân vùng dữ liệu đã được cập nhật.');
    return { success: true };
  };

  // ============================================================================
  // FEEDBACK & COMMUNITY VOICE HUB ACTIONS
  // ============================================================================
  const submitFeedback: AppContextValue['submitFeedback'] = (payload) => {
    if (!currentUser) {
      addToast(
        'warning',
        'Vui lòng đăng nhập tài khoản',
        'Bạn cần đăng nhập để gửi góp ý xác thực và nhận thưởng +50 XP khi đề xuất được triển khai.'
      );
      return { success: false, error: 'Chưa đăng nhập tài khoản.' };
    }

    if (currentUser.isBanned) {
      addToast(
        'error',
        'Tài khoản đang bị hạn chế',
        'Tài khoản vi phạm quy tắc công bằng không thể đăng góp ý công khai.'
      );
      return { success: false, error: 'Tài khoản đang bị khóa.' };
    }

    const cleanTitle = payload.title.trim();
    const cleanContent = payload.content.trim();

    if (cleanTitle.length < 8) {
      return {
        success: false,
        error: 'Tiêu đề góp ý cần tối thiểu 8 ký tự để diễn đạt rõ vấn đề.',
      };
    }

    if (cleanContent.length < 15) {
      return {
        success: false,
        error: 'Nội dung chi tiết cần tối thiểu 15 ký tự để Ban Quản Trị thẩm định.',
      };
    }

    const todayPrefix = new Date().toISOString().slice(0, 10);
    const submittedTodayCount = feedbackItems.filter(
      (f) => f.authorId === currentUser.id && f.createdAt.startsWith(todayPrefix)
    ).length;

    if (submittedTodayCount >= 3 && currentUser.role !== 'SUPER_ADMIN') {
      return {
        success: false,
        error: 'Cơ chế chống Spam: Mỗi học sinh chỉ gửi tối đa 3 góp ý trong 1 ngày.',
      };
    }

    const hasAttemptedExam = examAttempts.some((a) => a.userId === currentUser.id);
    const reviewedCardsCount = flashcards.filter(
      (fc) => fc.status === 'MASTERED' || fc.status === 'VAGUE'
    ).length;
    const isVerifiedLearner =
      currentUser.role === 'SUPER_ADMIN' || hasAttemptedExam || reviewedCardsCount >= 5;

    const nowUtc = new Date().toISOString().replace('T', ' ').slice(0, 16) + ' UTC';
    const newItem: FeedbackItem = {
      id: `fb_${Date.now()}`,
      authorId: currentUser.id,
      authorName: currentUser.fullName,
      authorEmail: currentUser.email,
      authorClass: currentUser.className,
      authorSchool: currentUser.schoolName,
      authorElo: currentUser.eloRating,
      authorTrustScore: currentUser.trustScore,
      isVerifiedLearner,
      category: payload.category,
      subjectId: payload.subjectId || 'all',
      rating: payload.rating,
      moodTag: payload.moodTag,
      title: cleanTitle,
      content: cleanContent,
      attachedContext: payload.attachedContext,
      upvotedByUserIds: [currentUser.id],
      status: 'OPEN',
      isPinned: false,
      createdAt: nowUtc,
    };

    setFeedbackItems((prev) => [newItem, ...prev]);
    if (typeof window !== 'undefined' && typeof fetch !== 'undefined') {
      const authHeaders = getClientAuthHeaders();
      if (currentUser) {
        void fetch('/api/db/feedback', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...authHeaders },
          body: JSON.stringify({ item: newItem }),
        })
          .then((res) => {
            if (!res.ok) addToast('warning', 'Chưa lưu góp ý lên máy chủ', `Mã lỗi ${res.status}.`);
          })
          .catch(() => {
            addToast('warning', 'Mất kết nối khi gửi góp ý', 'Góp ý chưa được lưu lên máy chủ.');
          });
      }
    }
    addToast(
      'success',
      'Đã gửi góp ý lên Bảng Tiếng Nói Cộng Đồng!',
      'Cảm ơn đóng góp của bạn. Nếu được duyệt triển khai (IMPLEMENTED), bạn sẽ nhận ngay +50 XP Chăm chỉ!'
    );

    return { success: true };
  };

  const toggleFeedbackUpvote = (feedbackId: string) => {
    const voterId = currentUser?.id || 'guest_browser_voter';
    setFeedbackItems((prev) =>
      prev.map((item) => {
        if (item.id !== feedbackId) return item;
        const alreadyUpvoted = item.upvotedByUserIds.includes(voterId);
        const updatedVoters = alreadyUpvoted
          ? item.upvotedByUserIds.filter((id) => id !== voterId)
          : [...item.upvotedByUserIds, voterId];
        return {
          ...item,
          upvotedByUserIds: updatedVoters,
        };
      })
    );
    if (typeof window !== 'undefined' && typeof fetch !== 'undefined') {
      const authHeaders = getClientAuthHeaders();
      if (currentUser) {
        void fetch(`/api/db/feedback/${encodeURIComponent(feedbackId)}/upvote`, {
          method: 'POST',
          headers: authHeaders,
        })
          .then((res) => {
            if (!res.ok) addToast('warning', 'Chưa đồng bộ bình chọn', `Mã lỗi ${res.status}.`);
          })
          .catch(() => {
            addToast('warning', 'Mất kết nối khi bình chọn', 'Lượt bình chọn chưa được lưu lên máy chủ.');
          });
      }
    }
  };

  const adminManageFeedback: AppContextValue['adminManageFeedback'] = async (
    feedbackId,
    updates
  ) => {
    if (!verifyActiveAdminSession() || !currentUser) return;
    const target = feedbackItems.find((f) => f.id === feedbackId);
    if (!target) return;

    const apiRes = await adminApiRequest<{
      item: FeedbackItem;
      user?: User;
      auditLog?: AuditLogEntry;
    }>(`/api/admin/feedback/${encodeURIComponent(feedbackId)}`, 'PATCH', updates);
    if (!apiRes.ok) {
      addToast('error', 'Không thể cập nhật góp ý', apiRes.error);
      return;
    }

    if (apiRes.ok) {
      setFeedbackItems((prev) =>
        prev.map((item) => (item.id === feedbackId ? apiRes.data.item : item))
      );
      if (apiRes.data.user) mergeReturnedUser(apiRes.data.user);
      appendServerAudit(apiRes.data.auditLog);
      addToast('success', 'Đã cập nhật Góp ý Cộng đồng', `#${feedbackId}`);
      return;
    }

    const nowUtc = new Date().toISOString().replace('T', ' ').slice(0, 16) + ' UTC';
    const nextStatus = updates.status ?? target.status;
    const isTransitioningToImplemented =
      nextStatus === 'IMPLEMENTED' && target.status !== 'IMPLEMENTED';

    if (isTransitioningToImplemented) {
      setUsers((prevUsers) =>
        prevUsers.map((u) =>
          u.id === target.authorId
            ? {
                ...u,
                xpPoints: u.xpPoints + 50,
                trustScore: Math.min(100, u.trustScore + 2),
              }
            : u
        )
      );
    }

    setFeedbackItems((prev) =>
      prev.map((item) => {
        if (item.id !== feedbackId) return item;
        const nextReply =
          updates.replyText !== undefined && updates.replyText.trim().length > 0
            ? {
                repliedByEmail: currentUser.email,
                repliedAt: nowUtc,
                message: updates.replyText.trim(),
                rewardedXp:
                  nextStatus === 'IMPLEMENTED'
                    ? 50
                    : item.adminOfficialReply?.rewardedXp ?? 0,
              }
            : nextStatus === 'IMPLEMENTED' && !item.adminOfficialReply
            ? {
                repliedByEmail: currentUser.email,
                repliedAt: nowUtc,
                message:
                  'Cảm ơn đóng góp thiết thực của em! Đề xuất đã được triển khai chính thức lên hệ thống Deep Learning.',
                rewardedXp: 50,
              }
            : item.adminOfficialReply;

        return {
          ...item,
          status: nextStatus,
          isPinned: updates.isPinned !== undefined ? updates.isPinned : item.isPinned,
          adminOfficialReply: nextReply,
        };
      })
    );

    appendServerAudit({
      id: `audit_fb_${Date.now()}`,
      timestamp: nowUtc,
      actorEmail: currentUser.email,
      actionType: `FEEDBACK_${nextStatus}`,
      targetId: feedbackId,
      beforeValue: `status=${target.status}, pinned=${Boolean(target.isPinned)}`,
      afterValue: `status=${nextStatus}, pinned=${Boolean(
        updates.isPinned ?? target.isPinned
      )}${isTransitioningToImplemented ? ' (+50 XP & +2% Trust cho tác giả)' : ''}`,
    });

    addToast(
      'success',
      'Đã cập nhật Góp ý Cộng đồng',
      isTransitioningToImplemented
        ? `Đã duyệt IMPLEMENTED và tự động cộng +50 XP Chăm chỉ cho học sinh ${target.authorName}!`
        : `Đã cập nhật trạng thái góp ý #${feedbackId} thành ${nextStatus}.`
    );
  };

  const adminDeleteFeedback: AppContextValue['adminDeleteFeedback'] = async (feedbackId) => {
    if (!verifyActiveAdminSession()) return false;
    const apiRes = await adminApiRequest<{ deletedId: string }>(
      `/api/admin/feedback/${encodeURIComponent(feedbackId)}`,
      'DELETE'
    );
    if (!apiRes.ok) {
      addToast('error', 'Không thể xóa góp ý', apiRes.error);
      return false;
    }
    setFeedbackItems((prev) => prev.filter((f) => f.id !== feedbackId));
    appendServerAudit({
      id: `aud_fb_del_${Date.now()}`,
      actorEmail: currentUser?.email || 'admin',
      actionType: 'ADMIN_DELETE_FEEDBACK',
      targetId: feedbackId,
      beforeValue: 'FEEDBACK',
      afterValue: 'DELETED',
      timestamp: new Date().toISOString(),
    });
    addToast('warning', 'Đã xóa góp ý vi phạm/spam', feedbackId);
    return true;
  };

  // ============================================================================
  // CANVA-STYLE TEACHER VERIFICATION & FULL LMS CLASSROOM ACTIONS
  // ============================================================================
  const registerTeacherCanvaFlow: AppContextValue['registerTeacherCanvaFlow'] = async (
    payload
  ) => {
    if (typeof window !== 'undefined' && typeof fetch !== 'undefined') {
      try {
        const res = await fetch('/api/auth/register-teacher', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...getClientAuthHeaders() },
          body: JSON.stringify(payload),
        });
        const data = (await res.json().catch(() => null)) as {
          success?: boolean;
          error?: string;
          user?: User;
          token?: string;
          application?: CanvaTeacherApplication;
        } | null;

        if (data) {
          if (!res.ok) {
            return { success: false, error: data.error || 'Không thể đăng ký hồ sơ Giáo viên.' };
          }
          if (data.success && data.user && data.application) {
            const storedTeacher: User = {
              ...data.user,
              password: hashPasswordWithSalt('server-verified'),
            };
            const clientTeacher = toClientUser(storedTeacher);
            setUsers((prev) => [...prev.filter((u) => u.id !== storedTeacher.id), storedTeacher]);
            setTeacherApplications((prev) => [
              data.application!,
              ...prev.filter((a) => a.id !== data.application!.id),
            ]);
            persistSessionToStorage(clientTeacher, data.token, true);
            navigateRoute('teacher');
            addToast(
              'success',
              'Đã tiếp nhận Hồ sơ Giáo viên (PENDING_REVIEW)',
              'Hồ sơ của thầy/cô đã gửi tới Admin phê duyệt trước khi mở khóa tính năng LMS.'
            );
            return { success: true, user: clientTeacher };
          }
        }
      } catch {
        // Offline fallback below
      }
    }

    if (!IS_DEMO_MODE) return { success: false, error: 'Không thể đăng ký với máy chủ. Vui lòng thử lại.' };

    const cleanEmail = payload.email.trim().toLowerCase();
    const cleanUsername = payload.username.trim().toLowerCase();

    if (cleanEmail === 'fptcute@gmail.com' || cleanEmail === 'quantri.deeplearning@thpt-fpt.edu.vn') {
      return {
        success: false,
        error: 'Email này thuộc quyền sở hữu của Super Admin tối cao.',
      };
    }

    if (users.some((u) => userMatchesIdentifier(u, cleanEmail, cleanUsername))) {
      return {
        success: false,
        error: 'Email hoặc Username này đã được đăng ký trên hệ thống.',
      };
    }

    const isEduDomain =
      cleanEmail.endsWith('.edu.vn') ||
      cleanEmail.endsWith('.edu') ||
      cleanEmail.includes('.edu.');
    const nowUtc = new Date().toISOString().replace('T', ' ').slice(0, 16) + ' UTC';
    const newUserId = `usr_teacher_${Date.now()}`;
    const newAppId = `app_canva_${Date.now()}`;

    const newTeacherUser: User = {
      id: newUserId,
      email: payload.email.trim(),
      username: payload.username.trim(),
      fullName: payload.fullName.trim(),
      password: hashPasswordWithSalt(payload.password),
      role: 'TEACHER',
      grade: 10,
      schoolName: payload.schoolName.trim(),
      className: `GV-${payload.assignedClassNames[0] || '10A1'}`,
      textbookSet: 'KNTT',
      selectedSubjects: [payload.primarySubjectId],
      eloRating: 1750,
      xpPoints: 500,
      streakDays: 1,
      trustScore: 100,
      calibrationMatchesPlayed: 0,
      isRankedEligible: false,
      isActive: true,
      isImmutableRoot: false,
      createdAt: new Date().toISOString(),
      subjectMastery: {
        math10: 90,
      },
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
      emailDomainType: isEduDomain
        ? 'INSTITUTION_DOMAIN'
        : 'PERSONAL_EMAIL_WITH_PROOF',
      phoneNumber: payload.phoneNumber.trim(),
      schoolName: payload.schoolName.trim(),
      provinceCity: payload.provinceCity.trim(),
      primarySubjectId: payload.primarySubjectId,
      assignedClassNames:
        payload.assignedClassNames.length > 0 ? payload.assignedClassNames : ['10A1'],
      yearsOfExperience: payload.yearsOfExperience,
      proofDocType: payload.proofDocType,
      proofImageDataUrl: payload.proofImageDataUrl,
      portfolioOrNote: payload.portfolioOrNote.trim(),
      canvaThreePointCheck: {
        fullNameMatched: false,
        schoolNameMatched: false,
        activeAcademicYearVerified: false,
      },
      status: 'PENDING_REVIEW',
      submittedAt: nowUtc,
    };

    const clientTeacherUser = toClientUser(newTeacherUser);
    let token = '';
    try {
      token = signSessionToken({
        sub: newTeacherUser.id,
        email: newTeacherUser.email,
        role: newTeacherUser.role,
      });
    } catch {}
    persistSessionToStorage(clientTeacherUser, token, true);
    setUsers((prev) => [...prev, newTeacherUser]);
    setTeacherApplications((prev) => [newApp, ...prev]);
    navigateRoute('teacher');

    appendServerAudit({
      id: `aud_t_reg_${Date.now()}`,
      actorEmail: newTeacherUser.email,
      actionType: 'REGISTER_TEACHER_PENDING_REVIEW',
      targetId: newAppId,
      beforeValue: 'NONE',
      afterValue: `PENDING_REVIEW (${newTeacherUser.schoolName})`,
      timestamp: nowUtc,
    });

    addToast(
      'success',
      'Đã tiếp nhận Hồ sơ Giáo viên (PENDING_REVIEW)',
      'Hồ sơ của thầy/cô đã gửi tới Admin phê duyệt trước khi kích hoạt Lớp học.'
    );

    return { success: true, user: clientTeacherUser };
  };

  const resubmitTeacherProofImage: AppContextValue['resubmitTeacherProofImage'] = async (
    applicationId,
    newProofDocType,
    newProofImageDataUrl,
    note
  ) => {
    const apiRes = await adminApiRequest<{ application: CanvaTeacherApplication }>(
      '/api/auth/teacher-resubmit',
      'POST',
      {
        applicationId,
        proofDocType: newProofDocType,
        proofImageDataUrl: newProofImageDataUrl,
        portfolioOrNote: note,
      }
    );
    if (!apiRes.ok) {
      addToast('error', 'Không thể gửi lại minh chứng', apiRes.error);
      return;
    }

    const nowUtc = new Date().toISOString().replace('T', ' ').slice(0, 16) + ' UTC';
    let targetTeacherUserId = currentUser?.id || '';

    if (apiRes.ok && apiRes.data.application) {
      targetTeacherUserId = apiRes.data.application.teacherUserId;
      setTeacherApplications((prev) =>
        prev.map((app) => (app.id === applicationId ? apiRes.data.application : app))
      );
    } else {
      setTeacherApplications((prev) =>
        prev.map((app) => {
          if (app.id !== applicationId) return app;
          targetTeacherUserId = app.teacherUserId;
          return {
            ...app,
            proofDocType: newProofDocType,
            proofImageDataUrl: newProofImageDataUrl,
            portfolioOrNote: note !== undefined ? note : app.portfolioOrNote,
            status: 'PENDING_REVIEW',
            submittedAt: nowUtc,
          };
        })
      );
    }

    if (targetTeacherUserId) {
      setUsers((prev) =>
        prev.map((u) =>
          u.id === targetTeacherUserId ? { ...u, teacherStatus: 'PENDING_REVIEW' } : u
        )
      );
    }

    addToast(
      'success',
      'Đã cập nhật ảnh minh chứng mới!',
      'Hồ sơ đã chuyển lại trạng thái PENDING_REVIEW chờ Super Admin duyệt.'
    );
  };

  const adminReviewTeacherApplication: AppContextValue['adminReviewTeacherApplication'] = async (
    applicationId,
    decision,
    feedbackMessage,
    threePointCheck
  ) => {
    if (!verifyActiveAdminSession() || !currentUser) return;
    const targetApp = teacherApplications.find((a) => a.id === applicationId);
    if (!targetApp) return;

    const apiRes = await adminApiRequest<{
      item: CanvaTeacherApplication;
      user?: User;
      createdClassroom?: ClassroomGrade10 | null;
      auditLog?: AuditLogEntry;
    }>(`/api/admin/teacher-applications/${encodeURIComponent(applicationId)}`, 'PATCH', {
      status: decision,
      adminReviewFeedback: feedbackMessage.trim(),
      canvaThreePointCheck: threePointCheck,
    });
    if (!apiRes.ok) {
      addToast('error', 'Không thể duyệt hồ sơ giáo viên', apiRes.error);
      return;
    }

    if (apiRes.ok) {
      setTeacherApplications((prev) =>
        prev.map((app) => (app.id === applicationId ? apiRes.data.item : app))
      );
      if (apiRes.data.user) mergeReturnedUser(apiRes.data.user);
      if (apiRes.data.createdClassroom) {
        setClassrooms((prev) => [
          apiRes.data.createdClassroom!,
          ...prev.filter((c) => c.id !== apiRes.data.createdClassroom!.id),
        ]);
      }
      appendServerAudit(apiRes.data.auditLog);
      addToast(
        decision === 'VERIFIED_EDUCATOR' ? 'success' : 'warning',
        decision === 'VERIFIED_EDUCATOR'
          ? `Đã phê duyệt Giáo viên ${targetApp.fullName}!`
          : `Đã cập nhật trạng thái hồ sơ: ${decision}`,
        feedbackMessage
      );
      return;
    }

    const nowUtc = new Date().toISOString().replace('T', ' ').slice(0, 16) + ' UTC';
    setTeacherApplications((prev) =>
      prev.map((app) =>
        app.id === applicationId
          ? {
              ...app,
              status: decision,
              canvaThreePointCheck: threePointCheck,
              reviewedByAdminEmail: currentUser.email,
              reviewedAt: nowUtc,
              adminReviewFeedback: feedbackMessage.trim(),
            }
          : app
      )
    );

    setUsers((prev) =>
      prev.map((u) =>
        u.id === targetApp.teacherUserId
          ? {
              ...u,
              teacherStatus: decision,
              xpPoints: decision === 'VERIFIED_EDUCATOR' ? u.xpPoints + 200 : u.xpPoints,
            }
          : u
      )
    );

    if (decision === 'VERIFIED_EDUCATOR') {
      const hasClass = classrooms.some((c) => c.teacherId === targetApp.teacherUserId);
      if (!hasClass) {
        const firstClass = targetApp.assignedClassNames[0] || '10A1';
        const codePrefix = targetApp.schoolName
          .split(/\s+/)
          .map((w) => w[0]?.toUpperCase() || 'T')
          .join('')
          .slice(0, 3);
        const inviteCode = `${codePrefix}-${firstClass.toUpperCase().replace(/\s+/g, '')}`;
        const newCls: ClassroomGrade10 = {
          id: `cls_auto_${Date.now()}`,
          inviteCode,
          className: `${firstClass} — ${targetApp.schoolName}`,
          schoolName: targetApp.schoolName,
          academicYear: '2026 - 2027',
          textbookSet: 'KNTT',
          primarySubjectId: targetApp.primarySubjectId,
          teacherId: targetApp.teacherUserId,
          teacherFullName: targetApp.fullName,
          teacherEmail: targetApp.email,
          announcementBanner: `Chào mừng các em học sinh Lớp ${firstClass} đến với không gian luyện đề Đẳng cấu công bằng!`,
          autoApproveJoinRequests: true,
          pendingJoinStudentIds: [],
          students: [],
          assignments: [],
          createdAt: nowUtc.slice(0, 10),
        };
        setClassrooms((prev) => [newCls, ...prev]);
      }
    }

    appendServerAudit({
      id: `aud_kyb_${Date.now()}`,
      actorEmail: currentUser.email,
      actionType: `CANVA_TEACHER_KYB_${decision}`,
      targetId: `${targetApp.fullName} (${targetApp.email})`,
      beforeValue: targetApp.status,
      afterValue: `${decision} — ${feedbackMessage.trim()}`,
      timestamp: nowUtc,
    });

    addToast(
      decision === 'VERIFIED_EDUCATOR' ? 'success' : 'warning',
      decision === 'VERIFIED_EDUCATOR'
        ? `Đã phê duyệt Giáo viên ${targetApp.fullName}!`
        : `Đã cập nhật trạng thái hồ sơ: ${decision}`,
      feedbackMessage
    );
  };

  const adminCreateClassroom: AppContextValue['adminCreateClassroom'] = async (payload) => {
    if (!verifyActiveAdminSession()) return null;
    const assignedTeacher =
      users.find((u) => u.id === payload.teacherId) ||
      users.find((u) => u.id === currentUser?.id);
    const apiRes = await adminApiRequest<{ item: ClassroomGrade10; auditLog?: AuditLogEntry }>(
      '/api/admin/classrooms',
      'POST',
      payload
    );
    if (!apiRes.ok) {
      addToast('error', 'Không thể tạo lớp học', apiRes.error);
      return null;
    }
    const created: ClassroomGrade10 = apiRes.ok
      ? apiRes.data.item
      : {
          id: `cls_${Date.now()}`,
          inviteCode: `DL-THPT-${Math.floor(100 + Math.random() * 899)}`,
          grade: payload.grade || 10,
          className: payload.className.trim(),
          schoolName: payload.schoolName?.trim() || assignedTeacher?.schoolName || 'THPT FPT',
          academicYear: '2026 - 2027',
          textbookSet: payload.textbookSet || 'KNTT',
          primarySubjectId: payload.primarySubjectId || 'math10',
          teacherId: assignedTeacher?.id || currentUser?.id || 'u_admin_root',
          teacherFullName: assignedTeacher?.fullName || currentUser?.fullName || 'Super Admin',
          teacherEmail: assignedTeacher?.email || currentUser?.email || 'admin',
          announcementBanner:
            payload.announcementBanner || 'Lớp học khởi tạo từ Trung tâm Quản trị.',
          autoApproveJoinRequests: true,
          pendingJoinStudentIds: [],
          students: [],
          assignments: [],
          createdAt: new Date().toISOString().slice(0, 10),
        };
    setClassrooms((prev) => [created, ...prev]);
    if (apiRes.ok) appendServerAudit(apiRes.data.auditLog);
    addToast('success', 'Đã tạo lớp học mới', created.className);
    return created;
  };

  const adminUpdateClassroom: AppContextValue['adminUpdateClassroom'] = async (
    classroomId,
    updates
  ) => {
    if (!verifyActiveAdminSession()) return false;
    const apiRes = await adminApiRequest<{ item: ClassroomGrade10; auditLog?: AuditLogEntry }>(
      `/api/admin/classrooms/${encodeURIComponent(classroomId)}`,
      'PATCH',
      updates
    );
    if (!apiRes.ok) {
      addToast('error', 'Không thể cập nhật lớp học', apiRes.error);
      return false;
    }
    if (apiRes.ok) {
      setClassrooms((prev) => prev.map((c) => (c.id === classroomId ? apiRes.data.item : c)));
      appendServerAudit(apiRes.data.auditLog);
    } else {
      const nextTeacher = updates.teacherId
        ? users.find((u) => u.id === updates.teacherId)
        : undefined;
      setClassrooms((prev) =>
        prev.map((c) =>
          c.id === classroomId
            ? {
                ...c,
                ...updates,
                ...(nextTeacher
                  ? {
                      teacherId: nextTeacher.id,
                      teacherFullName: nextTeacher.fullName,
                      teacherEmail: nextTeacher.email,
                    }
                  : {}),
              }
            : c
        )
      );
    }
    addToast('success', 'Đã cập nhật thông tin lớp học', classroomId);
    return true;
  };

  const adminTransferTeacherClassrooms: AppContextValue['adminTransferTeacherClassrooms'] = async (
    fromTeacherId,
    toTeacherId,
    classroomIds
  ) => {
    if (!verifyActiveAdminSession()) {
      return { success: false, error: 'Cần quyền Quản trị viên.' };
    }
    const apiRes = await adminApiRequest<{
      success: boolean;
      transferredIds: string[];
      classrooms: ClassroomGrade10[];
      auditLog?: AuditLogEntry;
    }>(`/api/admin/teachers/${encodeURIComponent(fromTeacherId)}/transfer-classrooms`, 'POST', {
      toTeacherId,
      ...(classroomIds && classroomIds.length > 0 ? { classroomIds } : {}),
    });
    if (!apiRes.ok) {
      addToast('error', 'Không thể bàn giao lớp học', apiRes.error);
      return { success: false, error: apiRes.error };
    }
    const updatedById = new Map(apiRes.data.classrooms.map((c) => [c.id, c]));
    setClassrooms((prev) => prev.map((c) => updatedById.get(c.id) || c));
    appendServerAudit(apiRes.data.auditLog);
    addToast(
      'success',
      `Đã bàn giao ${apiRes.data.transferredIds.length} lớp học`,
      'Quyền chủ nhiệm và phòng chat lớp đã chuyển sang giáo viên mới.'
    );
    return { success: true, transferredCount: apiRes.data.transferredIds.length };
  };

  const adminDeleteClassroom: AppContextValue['adminDeleteClassroom'] = async (classroomId) => {
    if (!verifyActiveAdminSession()) return false;
    const apiRes = await adminApiRequest<{ deletedId: string; auditLog?: AuditLogEntry }>(
      `/api/admin/classrooms/${encodeURIComponent(classroomId)}`,
      'DELETE'
    );
    if (!apiRes.ok) {
      addToast('error', 'Không thể xóa lớp học', apiRes.error);
      return false;
    }
    setClassrooms((prev) => prev.filter((c) => c.id !== classroomId));
    if (apiRes.ok) appendServerAudit(apiRes.data.auditLog);
    addToast('warning', 'Đã xóa lớp học', classroomId);
    return true;
  };

  const adminUpdateAssignment: AppContextValue['adminUpdateAssignment'] = async (
    classroomId,
    assignmentId,
    updates
  ) => {
    if (!verifyActiveAdminSession()) return false;
    const apiRes = await adminApiRequest<{ item: ClassroomGrade10; auditLog?: AuditLogEntry }>(
      `/api/admin/classrooms/${encodeURIComponent(classroomId)}/assignments/${encodeURIComponent(assignmentId)}`,
      'PATCH',
      updates
    );
    if (!apiRes.ok) {
      addToast('error', 'Không thể cập nhật bài tập', apiRes.error);
      return false;
    }
    if (apiRes.ok) {
      setClassrooms((prev) => prev.map((c) => (c.id === classroomId ? apiRes.data.item : c)));
      appendServerAudit(apiRes.data.auditLog);
    } else {
      setClassrooms((prev) =>
        prev.map((c) =>
          c.id === classroomId
            ? {
                ...c,
                assignments: c.assignments.map((a) =>
                  a.id === assignmentId ? { ...a, ...updates } : a
                ),
              }
            : c
        )
      );
    }
    addToast('success', 'Đã cập nhật bài tập LMS', assignmentId);
    return true;
  };

  const adminDeleteAssignment: AppContextValue['adminDeleteAssignment'] = async (
    classroomId,
    assignmentId
  ) => {
    if (!verifyActiveAdminSession()) return false;
    const apiRes = await adminApiRequest<{ item: ClassroomGrade10; auditLog?: AuditLogEntry }>(
      `/api/admin/classrooms/${encodeURIComponent(classroomId)}/assignments/${encodeURIComponent(assignmentId)}`,
      'DELETE'
    );
    if (!apiRes.ok) {
      addToast('error', 'Không thể xóa bài tập', apiRes.error);
      return false;
    }
    if (apiRes.ok) {
      setClassrooms((prev) => prev.map((c) => (c.id === classroomId ? apiRes.data.item : c)));
      appendServerAudit(apiRes.data.auditLog);
    } else {
      setClassrooms((prev) =>
        prev.map((c) =>
          c.id === classroomId
            ? { ...c, assignments: c.assignments.filter((a) => a.id !== assignmentId) }
            : c
        )
      );
    }
    addToast('warning', 'Đã xóa bài tập khỏi lớp', assignmentId);
    return true;
  };

  const getOwnedClassroomOrWarn = (classroomId: string): ClassroomGrade10 | null => {
    const guard = canExecuteTeacherLmsAction(currentUser);
    if (!guard.allowed) {
      addToast(
        'error',
        'Từ chối truy cập (RBAC Guard)',
        guard.reason || 'Tài khoản chưa đủ quyền Giáo viên LMS.'
      );
      return null;
    }
    const cls = classrooms.find((c) => c.id === classroomId);
    if (!cls) return null;
    if (currentUser?.role !== 'SUPER_ADMIN' && cls.teacherId !== currentUser?.id) {
      addToast(
        'error',
        'Không có quyền sở hữu lớp',
        'Giáo viên chỉ được thao tác trên lớp học do mình trực tiếp phụ trách.'
      );
      return null;
    }
    return cls;
  };

  const teacherCreateClassroom: AppContextValue['teacherCreateClassroom'] = (
    payload
  ) => {
    const guard = canExecuteTeacherLmsAction(currentUser);
    if (!currentUser || !guard.allowed) {
      addToast(
        'error',
        'Từ chối truy cập (RBAC Guard)',
        guard.reason || 'Chỉ tài khoản Giáo viên đã duyệt mới có quyền khởi tạo lớp học.'
      );
      return null;
    }
    const cleanClass = payload.className.trim();
    if (!cleanClass) return null;

    const randSuffix = Math.floor(10 + Math.random() * 89);
    const shortCode = cleanClass
      .split(/\s+/)[0]
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '');
    const inviteCode = `DL-${shortCode || '10A'}-${randSuffix}`;

    const newClass: ClassroomGrade10 = {
      id: `cls_${Date.now()}`,
      inviteCode,
      className: cleanClass,
      schoolName: payload.schoolName.trim() || currentUser.schoolName,
      academicYear: '2026 - 2027',
      textbookSet: payload.textbookSet,
      primarySubjectId: payload.primarySubjectId,
      teacherId: currentUser.id,
      teacherFullName: currentUser.fullName,
      teacherEmail: currentUser.email,
      announcementBanner:
        payload.announcementBanner.trim() ||
        `Chào mừng học sinh lớp ${cleanClass}! Hãy hoàn thành bài tập đẳng cấu đúng hạn nhé.`,
      autoApproveJoinRequests: true,
      pendingJoinStudentIds: [],
      students: [],
      assignments: [],
      createdAt: new Date().toISOString().slice(0, 10),
    };

    setClassrooms((prev) => {
      syncClassroomsToServer([newClass]);
      return [newClass, ...prev];
    });
    addToast(
      'success',
      `Đã khởi tạo Lớp học ${cleanClass}!`,
      `Mã mời vào lớp của học sinh là: ${inviteCode}`
    );
    return newClass;
  };

  const teacherUpdateClassroom: AppContextValue['teacherUpdateClassroom'] = (
    classroomId,
    updates
  ) => {
    const owned = getOwnedClassroomOrWarn(classroomId);
    if (!owned) return;
    const nextCode = updates.regenerateInviteCode
      ? `DL-${(updates.className || owned.className)
          .split(/\s+/)[0]
          .toUpperCase()
          .replace(/[^A-Z0-9]/g, '') || 'THPT'}-${Math.floor(100 + Math.random() * 899)}`
      : owned.inviteCode;
    const updatedCls: ClassroomGrade10 = {
      ...owned,
      className: updates.className !== undefined ? updates.className.trim() || owned.className : owned.className,
      schoolName: updates.schoolName !== undefined ? updates.schoolName.trim() || owned.schoolName : owned.schoolName,
      textbookSet: updates.textbookSet ?? owned.textbookSet,
      primarySubjectId: updates.primarySubjectId ?? owned.primarySubjectId,
      announcementBanner:
        updates.announcementBanner !== undefined
          ? updates.announcementBanner.trim()
          : owned.announcementBanner,
      autoApproveJoinRequests:
        updates.autoApproveJoinRequests !== undefined
          ? updates.autoApproveJoinRequests
          : owned.autoApproveJoinRequests,
      inviteCode: nextCode,
    };
    setClassrooms((prev) => prev.map((c) => (c.id === classroomId ? updatedCls : c)));
    syncClassroomsToServer([updatedCls]);
    addToast(
      'success',
      updates.regenerateInviteCode ? `Đã cấp mã mời mới: ${nextCode}` : 'Đã cập nhật thông tin lớp học',
      updatedCls.className
    );
  };

  const teacherDeleteClassroom: AppContextValue['teacherDeleteClassroom'] = (classroomId) => {
    const owned = getOwnedClassroomOrWarn(classroomId);
    if (!owned) return;
    setClassrooms((prev) => prev.filter((c) => c.id !== classroomId));
    if (typeof window !== 'undefined' && typeof fetch !== 'undefined') {
      const authHeaders = getClientAuthHeaders();
      if (currentUser) {
        void fetch(`/api/db/classrooms/${encodeURIComponent(classroomId)}`, {
          method: 'DELETE',
          headers: authHeaders,
        })
          .then((res) => {
            if (!res.ok) addToast('warning', 'Chưa xóa lớp trên máy chủ', `Mã lỗi ${res.status}.`);
          })
          .catch(() => {
            addToast('warning', 'Mất kết nối khi xóa lớp', 'Thao tác xóa lớp chưa được lưu lên máy chủ.');
          });
      }
    }
    addToast('success', `Đã xóa lớp học ${owned.className}`, 'Lớp học đã được gỡ khỏi danh sách quản lý.');
  };

  const teacherAddStudentToClass: AppContextValue['teacherAddStudentToClass'] = (
    classroomId,
    studentPayload
  ) => {
    const owned = getOwnedClassroomOrWarn(classroomId);
    if (!owned) return;
    const cleanEmail = studentPayload.email.trim().toLowerCase();
    const cleanName = studentPayload.fullName.trim();
    if (!cleanEmail || !cleanName) return;
    if (owned.students.some((s) => s.email.toLowerCase() === cleanEmail)) {
      addToast('warning', 'Học sinh đã có trong lớp', cleanEmail);
      return;
    }

    const matchedUser = users.find((u) => userMatchesIdentifier(u, cleanEmail, ''));
    const newMember: ClassroomStudentMember = {
      userId: matchedUser?.id || `stu_${Date.now()}`,
      username:
        matchedUser?.username ||
        cleanEmail.split('@')[0].replace(/[^a-z0-9_]/g, '_'),
      fullName: matchedUser?.fullName || cleanName,
      email: studentPayload.email.trim(),
      groupTeamName: studentPayload.groupTeamName || 'Tổ 1',
      eloRating: matchedUser?.eloRating ?? 1200,
      xpPoints: matchedUser?.xpPoints ?? 100,
      streakDays: matchedUser?.streakDays ?? 1,
      trustScore: matchedUser?.trustScore ?? 100,
      rosterStatus: 'ACTIVE',
      assignmentsSubmitted: 0,
      assignmentsTotal: owned.assignments.length,
      averageClassScore10: 0,
      teacherPrivateNote: 'Mới tham gia lớp học.',
      retakeTokensGranted: 0,
      joinedAt: new Date().toISOString().slice(0, 10),
    };
    const updatedCls: ClassroomGrade10 = {
      ...owned,
      students: [...owned.students, newMember],
    };
    setClassrooms((prev) => prev.map((c) => (c.id === classroomId ? updatedCls : c)));
    syncClassroomsToServer([updatedCls]);

    addToast(
      'success',
      `Đã thêm học sinh ${cleanName} vào lớp!`,
      `Nhóm học tập: ${studentPayload.groupTeamName || 'Tổ 1'}`
    );
  };

  const teacherRemoveStudentFromClass: AppContextValue['teacherRemoveStudentFromClass'] = (
    classroomId,
    studentUserId
  ) => {
    const owned = getOwnedClassroomOrWarn(classroomId);
    if (!owned) return;
    const targetStu = owned.students.find((s) => s.userId === studentUserId);
    const updatedCls: ClassroomGrade10 = {
      ...owned,
      students: owned.students.filter((s) => s.userId !== studentUserId),
      pendingJoinStudentIds: owned.pendingJoinStudentIds.filter((id) => id !== studentUserId),
    };
    setClassrooms((prev) => prev.map((c) => (c.id === classroomId ? updatedCls : c)));
    syncClassroomsToServer([updatedCls]);
    addToast('success', 'Đã xóa học sinh khỏi lớp', targetStu?.fullName || studentUserId);
  };

  const teacherResolveJoinRequest: AppContextValue['teacherResolveJoinRequest'] = async (
    classroomId, studentUserId, decision
  ) => {
    if (!getOwnedClassroomOrWarn(classroomId)) return;
    if (decision === 'REJECT' && !window.confirm('Từ chối yêu cầu vào lớp của học sinh này?')) return;
    try {
      const res = await fetch(`/api/classes/${encodeURIComponent(classroomId)}/requests/${encodeURIComponent(studentUserId)}/${decision === 'APPROVE' ? 'approve' : 'reject'}`, {
        method:'POST', credentials:'same-origin', headers:getClientAuthHeaders(),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Không thể cập nhật yêu cầu.');
      setClassrooms(prev => prev.map(c => c.id === classroomId ? data.classroom : c));
      addToast('success', decision === 'APPROVE' ? 'Đã duyệt học sinh vào lớp' : 'Đã từ chối yêu cầu vào lớp', 'Đã đồng bộ máy chủ.');
    } catch(e) {addToast('error','Cập nhật thất bại',e instanceof Error ? e.message : 'Vui lòng thử lại.');}
  };

  const teacherUpdateStudentRoster: AppContextValue['teacherUpdateStudentRoster'] = (
    classroomId,
    studentUserId,
    updates
  ) => {
    const owned = getOwnedClassroomOrWarn(classroomId);
    if (!owned) return;
    const updatedCls: ClassroomGrade10 = {
      ...owned,
      students: owned.students.map((st) => {
        if (st.userId !== studentUserId) return st;
        return {
          ...st,
          groupTeamName: updates.groupTeamName ?? st.groupTeamName,
          rosterStatus: updates.rosterStatus ?? st.rosterStatus,
          teacherPrivateNote:
            updates.teacherPrivateNote !== undefined
              ? updates.teacherPrivateNote
              : st.teacherPrivateNote,
          xpPoints: st.xpPoints + (updates.xpBonusDelta ?? 0),
          retakeTokensGranted: updates.grantRetakeToken
            ? st.retakeTokensGranted + 1
            : st.retakeTokensGranted,
        };
      }),
    };
    setClassrooms((prev) => prev.map((c) => (c.id === classroomId ? updatedCls : c)));
    syncClassroomsToServer([updatedCls]);

    if (updates.xpBonusDelta && updates.xpBonusDelta > 0) {
      setUsers((prev) =>
        prev.map((u) =>
          u.id === studentUserId
            ? { ...u, xpPoints: u.xpPoints + (updates.xpBonusDelta || 0) }
            : u
        )
      );
      addToast(
        'success',
        `Đã trao thưởng +${updates.xpBonusDelta} XP Động viên!`,
        'Điểm XP Chăm chỉ đã được cộng vào hồ sơ học sinh (Không làm lệch điểm ELO).'
      );
    } else if (updates.grantRetakeToken) {
      addToast(
        'success',
        'Đã cấp +1 Lượt Thi Lại Đề Đẳng Cấu Mới (Fair Retake)!',
        'Học sinh sẽ nhận bộ số liệu mới hoàn toàn khi làm lại bài.'
      );
    } else {
      addToast(
        'success',
        'Đã lưu cập nhật học sinh!',
        'Nhóm, trạng thái và ghi chú sư phạm đã được đồng bộ.'
      );
    }
  };

  const teacherCreateAssignment: AppContextValue['teacherCreateAssignment'] = (
    classroomId,
    payload
  ) => {
    const targetClass = getOwnedClassroomOrWarn(classroomId);
    if (!targetClass) return;
    const nowUtc = new Date().toISOString().replace('T', ' ').slice(0, 16) + ' UTC';
    const duplicateRecent = targetClass.assignments.some(
      (a) =>
        a.title === payload.title.trim() &&
        a.questionIds.join(',') === payload.questionIds.join(',') &&
        a.createdAt === nowUtc
    );
    if (duplicateRecent) {
      return;
    }
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const generateCode = () =>
      `KT-${Array.from({ length: 4 }, () => alphabet[Math.floor(Math.random() * alphabet.length)]).join('')}`;
    const generatedExamCode = generateCode();
    const newAsg: ClassroomAssignment = {
      id: `asg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      classroomId,
      examCode: generatedExamCode,
      title: payload.title.trim(),
      description: payload.description.trim(),
      subjectId: payload.subjectId,
      chapterNumber: payload.chapterNumber,
      deliveryMode: payload.deliveryMode,
      durationMinutes: payload.durationMinutes,
      dueDate: payload.dueDate,
      allowLateSubmission: true,
      strictAntiCheat: payload.strictAntiCheat,
      allowFormulaSheet: payload.allowFormulaSheet,
      matrixConfig: {
        tier1Percent: 30,
        tier2Percent: 30,
        tier3Percent: 25,
        tier4Percent: 15,
      },
      questionIds: payload.questionIds,
      attachments: payload.attachments,
      rubricCriteria: payload.rubricCriteria,
      submissions: [],
      isPublished: true,
      createdAt: nowUtc,
    };

    const updatedCls: ClassroomGrade10 = {
      ...targetClass,
      assignments: [newAsg, ...targetClass.assignments],
      students: targetClass.students.map((s) => ({
        ...s,
        assignmentsTotal: s.assignmentsTotal + 1,
      })),
    };
    setClassrooms((prev) => prev.map((cls) => (cls.id === classroomId ? updatedCls : cls)));
    if (typeof window !== 'undefined' && typeof fetch !== 'undefined') {
      const authHeaders = getClientAuthHeaders();
      if (currentUser) {
        void fetch(`/api/db/classrooms/${encodeURIComponent(classroomId)}/assignments`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...authHeaders },
          body: JSON.stringify({ assignment: newAsg }),
        })
          .then((res) => {
            if (!res.ok) {
              syncClassroomsToServer([updatedCls]);
            }
          })
          .catch(() => {
            syncClassroomsToServer([updatedCls]);
          });
      }
    }

    addToast(
      'success',
      'Đã phát hành Bài tập / Đề kiểm tra mới!',
      `Bài tập "${newAsg.title}" (Mã vào thi: ${generatedExamCode}) đã sẵn sàng cho toàn bộ học sinh.`
    );
  };

  const teacherUpdateAssignment: AppContextValue['teacherUpdateAssignment'] = (
    classroomId,
    assignmentId,
    updates
  ) => {
    const owned = getOwnedClassroomOrWarn(classroomId);
    if (!owned) return;
    const existingAsg = owned.assignments.find((asg) => asg.id === assignmentId);
    const normalizedUpdates = {
      ...updates,
      ...(updates.title !== undefined
        ? { title: updates.title.trim() || existingAsg?.title || updates.title }
        : {}),
      ...(updates.description !== undefined
        ? { description: updates.description.trim() }
        : {}),
    };
    const updatedCls: ClassroomGrade10 = {
      ...owned,
      assignments: owned.assignments.map((asg) =>
        asg.id === assignmentId
          ? {
              ...asg,
              ...normalizedUpdates,
            }
          : asg
      ),
    };
    setClassrooms((prev) => prev.map((c) => (c.id === classroomId ? updatedCls : c)));
    if (typeof window !== 'undefined' && typeof fetch !== 'undefined') {
      const authHeaders = getClientAuthHeaders();
      if (currentUser) {
        void fetch(
          `/api/db/classrooms/${encodeURIComponent(classroomId)}/assignments/${encodeURIComponent(assignmentId)}`,
          {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json', ...authHeaders },
            body: JSON.stringify({ updates: normalizedUpdates }),
          }
        )
          .then((res) => {
            if (!res.ok) {
              syncClassroomsToServer([updatedCls]);
            }
          })
          .catch(() => {
            syncClassroomsToServer([updatedCls]);
          });
      }
    }
    addToast('success', 'Đã cập nhật bài tập', normalizedUpdates.title || 'Thay đổi bài tập đã được lưu.');
  };

  const teacherDuplicateAssignment: AppContextValue['teacherDuplicateAssignment'] = (
    classroomId,
    assignmentId
  ) => {
    const owned = getOwnedClassroomOrWarn(classroomId);
    if (!owned) return;
    const src = owned.assignments.find((a) => a.id === assignmentId);
    if (!src) return;
    const nowUtc = new Date().toISOString().replace('T', ' ').slice(0, 16) + ' UTC';
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const dupCode = `KT-${Array.from({ length: 4 }, () => alphabet[Math.floor(Math.random() * alphabet.length)]).join('')}`;
    const cloned: ClassroomAssignment = {
      ...src,
      id: `asg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      examCode: dupCode,
      title: `${src.title} (Bản sao)`,
      submissions: [],
      isPublished: true,
      createdAt: nowUtc,
    };
    const updatedCls: ClassroomGrade10 = {
      ...owned,
      assignments: [cloned, ...owned.assignments],
      students: owned.students.map((s) => ({
        ...s,
        assignmentsTotal: s.assignmentsTotal + 1,
      })),
    };
    setClassrooms((prev) => prev.map((c) => (c.id === classroomId ? updatedCls : c)));
    syncClassroomsToServer([updatedCls]);
    addToast('success', 'Đã nhân bản bài tập', cloned.title);
  };

  const teacherSendAssignmentReminder: AppContextValue['teacherSendAssignmentReminder'] = (
    classroomId,
    assignmentId
  ) => {
    const owned = getOwnedClassroomOrWarn(classroomId);
    if (!owned) return;
    const targetAsg = owned.assignments.find((a) => a.id === assignmentId);
    if (!targetAsg) return;
    const submittedIds = new Set(targetAsg.submissions.map((s) => s.studentUserId));
    const pendingStudents = owned.students.filter((st) => !submittedIds.has(st.userId));
    const nowUtc = new Date().toISOString().replace('T', ' ').slice(0, 16) + ' UTC';
    const updatedCls: ClassroomGrade10 = {
      ...owned,
      announcementBanner: `🔔 Nhắc hạn nộp "${targetAsg.title}" (Hạn: ${targetAsg.dueDate}) — còn ${pendingStudents.length} học sinh chưa nộp.`,
      assignments: owned.assignments.map((a) =>
        a.id === assignmentId ? { ...a, lastReminderSentAt: nowUtc } : a
      ),
    };
    setClassrooms((prev) => prev.map((c) => (c.id === classroomId ? updatedCls : c)));
    syncClassroomsToServer([updatedCls]);
    addToast(
      'success',
      `Đã gửi nhắc hạn tới ${pendingStudents.length} học sinh chưa nộp`,
      `Thông báo bài "${targetAsg.title}" đã cập nhật trên bảng tin lớp.`
    );
  };

  const teacherDeleteAssignment: AppContextValue['teacherDeleteAssignment'] = (
    classroomId,
    assignmentId
  ) => {
    const owned = getOwnedClassroomOrWarn(classroomId);
    if (!owned) return;
    const updatedCls: ClassroomGrade10 = {
      ...owned,
      assignments: owned.assignments.filter((a) => a.id !== assignmentId),
    };
    setClassrooms((prev) => prev.map((cls) => (cls.id === classroomId ? updatedCls : cls)));
    syncClassroomsToServer([updatedCls]);
    addToast('success', 'Đã xóa bài tập', 'Bài tập đã được gỡ khỏi danh sách lớp.');
  };

  const teacherCreateFlashcard: AppContextValue['teacherCreateFlashcard'] = async (payload) => {
    const guard = canExecuteTeacherLmsAction(currentUser);
    if (!guard.allowed) { addToast('error', 'Không đủ quyền', guard.reason || 'Giáo viên cần được duyệt.'); return null; }
    const result = await adminApiRequest<{ item: FlashcardItem }>('/api/teacher/flashcards', 'POST', payload);
    if (!result.ok) { addToast('error', 'Chưa lưu được thẻ ghi nhớ', result.error); return null; }
    setFlashcards(previous => [result.data.item, ...previous.filter(card => card.id !== result.data.item.id)]);
    addToast('success', 'Đã thêm thẻ ghi nhớ cho lớp', result.data.item.frontTitle);
    return result.data.item;
  };

  const teacherCreateQuestion: AppContextValue['teacherCreateQuestion'] = (newQ) => {
    const guard = canExecuteTeacherLmsAction(currentUser);
    if (!currentUser || !guard.allowed) {
      addToast('error', 'Từ chối truy cập (RBAC Guard)', guard.reason || 'Chỉ giáo viên đã duyệt mới được tạo câu hỏi.');
      return null;
    }
    const created: Question = {
      ...newQ,
      id: `q_teacher_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      isVerified: true,
      createdByTeacherId: currentUser.id,
      isSystemLocked: false,
    };
    setQuestions((prev) => [created, ...prev]);
    syncQuestionsToServer([created]);
    addToast('success', 'Đã thêm câu hỏi vào bài tập', created.topicName);
    return created;
  };

  const teacherUpdateQuestion: AppContextValue['teacherUpdateQuestion'] = (questionId, updates) => {
    const guard = canExecuteTeacherLmsAction(currentUser);
    if (!currentUser || !guard.allowed) {
      addToast('error', 'Từ chối truy cập (RBAC Guard)', guard.reason || 'Chỉ giáo viên đã duyệt mới được sửa câu hỏi.');
      return;
    }
    const existing = questions.find((q) => q.id === questionId);
    if (!existing) return;
    if (
      currentUser.role !== 'SUPER_ADMIN' &&
      (existing.isSystemLocked || existing.createdByTeacherId !== currentUser.id)
    ) {
      addToast(
        'error',
        'Câu hỏi hệ thống chỉ đọc',
        'Giáo viên chỉ được sửa câu hỏi do chính mình tạo. Hãy nhân bản nếu muốn chỉnh sửa.'
      );
      return;
    }
    const updatedQuestion: Question = { ...existing, ...updates };
    setQuestions((prev) => prev.map((q) => (q.id === questionId ? updatedQuestion : q)));
    syncQuestionsToServer([updatedQuestion]);
    addToast('success', 'Đã cập nhật câu hỏi', 'Nội dung và đáp án mới đã được lưu.');
  };

  const teacherDeleteQuestion: AppContextValue['teacherDeleteQuestion'] = (questionId) => {
    const guard = canExecuteTeacherLmsAction(currentUser);
    if (!currentUser || !guard.allowed) {
      addToast('error', 'Từ chối truy cập (RBAC Guard)', guard.reason || 'Không đủ quyền xóa câu hỏi.');
      return;
    }
    const existing = questions.find((q) => q.id === questionId);
    if (!existing) return;
    if (
      currentUser.role !== 'SUPER_ADMIN' &&
      (existing.isSystemLocked || existing.createdByTeacherId !== currentUser.id)
    ) {
      addToast('error', 'Không thể xóa câu hỏi chung', 'Chỉ xóa được câu hỏi do chính giáo viên tạo.');
      return;
    }
    setQuestions((prev) => prev.filter((q) => q.id !== questionId));
    if (typeof window !== 'undefined' && typeof fetch !== 'undefined') {
      const authHeaders = getClientAuthHeaders();
      if (currentUser) {
        void fetch(`/api/db/questions/${encodeURIComponent(questionId)}`, {
          method: 'DELETE',
          headers: authHeaders,
        })
          .then((res) => {
            if (!res.ok) addToast('warning', 'Chưa xóa câu hỏi trên máy chủ', `Mã lỗi ${res.status}.`);
          })
          .catch(() => {
            addToast('warning', 'Mất kết nối khi xóa câu hỏi', 'Thao tác xóa chưa được lưu lên máy chủ.');
          });
      }
    }
    addToast('success', 'Đã xóa câu hỏi riêng', existing.topicName);
  };

  const teacherGradeSubmission: AppContextValue['teacherGradeSubmission'] = (
    classroomId,
    assignmentId,
    submissionId,
    payload
  ) => {
    const owned = getOwnedClassroomOrWarn(classroomId);
    if (!owned) return;
    const nextGradingStatus = payload.gradingStatus ?? 'GRADED_BY_TEACHER';
    const nextAssignments = owned.assignments.map((asg) => {
      if (asg.id !== assignmentId) return asg;
      return {
        ...asg,
        submissions: asg.submissions.map((sub) => {
          if (sub.id !== submissionId) return sub;
          return {
            ...sub,
            gradingStatus: nextGradingStatus,
            integrityStatus: payload.integrityStatus ?? sub.integrityStatus,
            finalScoreScale10: payload.finalScoreScale10,
            rubricScores: payload.rubricScores ?? sub.rubricScores,
            teacherFeedbackComment: payload.teacherFeedbackComment.trim(),
            xpBonusAwarded: payload.xpBonusAwarded,
          };
        }),
      };
    });

    const nextStudents = owned.students.map((st) => {
      const subsForStudent = nextAssignments.flatMap((a) =>
        a.submissions.filter(
          (s) =>
            (s.studentUserId === st.userId || s.studentEmail.toLowerCase() === st.email.toLowerCase()) &&
            s.gradingStatus !== 'RETAKE_GRANTED'
        )
      );
      if (subsForStudent.length === 0) return st;
      const avg = Number(
        (subsForStudent.reduce((acc, s) => acc + s.finalScoreScale10, 0) / subsForStudent.length).toFixed(1)
      );
      return {
        ...st,
        assignmentsSubmitted: subsForStudent.length,
        averageClassScore10: avg,
        retakeTokensGranted:
          nextGradingStatus === 'RETAKE_GRANTED' ? st.retakeTokensGranted + 1 : st.retakeTokensGranted,
      };
    });

    const updatedCls: ClassroomGrade10 = {
      ...owned,
      assignments: nextAssignments,
      students: nextStudents,
    };
    setClassrooms((prev) => prev.map((cls) => (cls.id === classroomId ? updatedCls : cls)));
    syncClassroomsToServer([updatedCls]);

    if (typeof window !== 'undefined' && typeof fetch !== 'undefined') {
      void fetch(`/api/db/submissions/${encodeURIComponent(submissionId)}/grade`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...getClientAuthHeaders() },
        body: JSON.stringify({
          classroomId,
          assignmentId,
          finalScoreScale10: payload.finalScoreScale10,
          rubricScores: payload.rubricScores,
          teacherFeedbackComment: payload.teacherFeedbackComment.trim(),
          xpBonusAwarded: payload.xpBonusAwarded,
          gradingStatus: nextGradingStatus,
          integrityStatus: payload.integrityStatus,
        }),
      })
        .then((res) => {
          if (!res.ok) addToast('warning', 'Chưa lưu điểm chấm lên máy chủ', `Mã lỗi ${res.status}.`);
        })
        .catch(() => {
          addToast('warning', 'Mất kết nối khi chấm bài', 'Điểm chấm chưa được lưu lên máy chủ.');
        });
    }

    addToast(
      nextGradingStatus === 'RETAKE_GRANTED'
        ? 'warning'
        : payload.integrityStatus === 'INVALIDATED'
        ? 'error'
        : 'success',
      nextGradingStatus === 'RETAKE_GRANTED'
        ? 'Đã mở lại quyền làm bài'
        : payload.integrityStatus === 'INVALIDATED'
        ? 'Đã hủy bài vi phạm (0/10)'
        : `Đã lưu điểm (${payload.finalScoreScale10}/10) & Trả bài!`,
      'Kết quả và trạng thái bài làm đã đồng bộ về máy chủ lớp học.'
    );
  };

  const studentJoinClassroom: AppContextValue['studentJoinClassroom'] = async (inviteCode) => {
    if (!currentUser || currentUser.role !== 'STUDENT') {
      return {success:false,error:'Vui lòng đăng nhập tài khoản học sinh.'};
    }
    try {
      const res = await fetch('/api/classes/join', {
        method:'POST', credentials:'same-origin',
        headers:{'Content-Type':'application/json',...getClientAuthHeaders()},
        body:JSON.stringify({inviteCode:inviteCode.trim()}),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Không gửi được yêu cầu vào lớp.');
      await refreshClassrooms();
      addToast('success','Đã gửi yêu cầu vào lớp','Vui lòng chờ giáo viên duyệt. Không tự động thêm vào danh sách thành viên.');
      return {success:true};
    } catch(e) {
      return {success:false,error:e instanceof Error ? e.message : 'Không kết nối được máy chủ.'};
    }
  };

  const studentSubmitAssignment: AppContextValue['studentSubmitAssignment'] = async (
    classroomId,
    assignmentId,
    payload
  ) => {
    if (!currentUser) return false;
    const nowUtc = new Date().toISOString().replace('T', ' ').slice(0, 16) + ' UTC';
    const seedSig = `SEED-CLS-${currentUser.id.slice(-4).toUpperCase()}-${Date.now()
      .toString(36)
      .slice(-4)
      .toUpperCase()}`;

    const targetCls = classrooms.find((c) => c.id === classroomId);
    const targetAsg = targetCls?.assignments.find((a) => a.id === assignmentId);
    const hasAuthoritativeAutoScore =
      targetAsg?.deliveryMode === 'ISOMORPHIC_AUTO_EXAM' &&
      !payload.writtenWorkLatexOrText?.trim() &&
      !payload.pythonCodeSubmitted?.trim() &&
      typeof payload.autoGradedScore10 === 'number' &&
      Number.isFinite(payload.autoGradedScore10);

    const newSub: StudentHomeworkSubmission = {
      id: `sub_${Date.now()}`,
      assignmentId,
      classroomId,
      studentUserId: currentUser.id,
      studentFullName: currentUser.fullName,
      studentEmail: currentUser.email,
      submittedAt: nowUtc,
      isLate: false,
      seedSignatureUsed: seedSig,
      ...(hasAuthoritativeAutoScore ? { autoGradedScore10: payload.autoGradedScore10 } : {}),
      writtenWorkLatexOrText: payload.writtenWorkLatexOrText,
      pythonCodeSubmitted: payload.pythonCodeSubmitted,
      tabSwitchCount: payload.tabSwitchCount ?? 0,
      timeSpentSeconds: payload.timeSpentSeconds ?? 420,
      integrityStatus: (payload.tabSwitchCount ?? 0) >= 3 ? 'FLAGGED' : 'CLEAN',
      gradingStatus: hasAuthoritativeAutoScore ? 'AUTO_GRADED' : 'PENDING_TEACHER_REVIEW',
      finalScoreScale10: hasAuthoritativeAutoScore ? Number(payload.autoGradedScore10) : 0,
      xpBonusAwarded: hasAuthoritativeAutoScore ? 40 : 0,
    };

    let savedSub = newSub;
    // Sync student homework submission to server vault so Teacher on Device A can view & grade it
    if (typeof window !== 'undefined' && typeof fetch !== 'undefined') {
      try {
        const res = await fetch('/api/db/submissions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...getClientAuthHeaders() },
          credentials: 'same-origin',
          body: JSON.stringify({
            classroomId,
            assignmentId,
            submission: newSub,
          }),
        });
        if (res.status === 401) {
          addToast(
            'warning',
            'Phiên đăng nhập đã hết hạn',
            'Vui lòng đăng nhập lại để nộp bài tập. Bản nháp đã được giữ trên thiết bị.'
          );
          return false;
        }
        if (!res.ok) {
          const errData = (await res.json().catch(() => ({}))) as { error?: string };
          addToast(
            'error',
            'Không thể nộp bài tập',
            errData?.error || 'Máy chủ từ chối bài nộp. Vui lòng thử lại.'
          );
          return false;
        }
        const data = (await res.json().catch(() => ({}))) as {
          submission?: StudentHomeworkSubmission;
        };
        if (data?.submission) {
          savedSub = data.submission;
        }
      } catch {
        addToast(
          'error',
          'Không thể nộp bài (mất kết nối)',
          'Bản nháp của bạn vẫn được giữ an toàn trên thiết bị. Hãy kiểm tra mạng và nộp lại.'
        );
        return false;
      }
    }

    setClassrooms((prev) =>
      prev.map((cls) => {
        if (cls.id !== classroomId) return cls;
        const nextAssignments = cls.assignments.map((asg) => {
          if (asg.id !== assignmentId) return asg;
          const otherSubs = asg.submissions.filter(
            (s) => s.studentUserId !== currentUser.id
          );
          return {
            ...asg,
            submissions: [savedSub, ...otherSubs],
          };
        });
        const submittedCount = countDistinctSubmittedAssignments(nextAssignments, currentUser.id);
        return {
          ...cls,
          assignments: nextAssignments,
          students: cls.students.map((st) =>
            st.userId === currentUser.id
              ? { ...st, assignmentsSubmitted: submittedCount }
              : st
          ),
        };
      })
    );

    addToast(
      'success',
      'Đã nộp bài tập thành công!',
      `Mã định danh bài làm của bạn: ${savedSub.seedSignatureUsed || seedSig}.`
    );
    return true;
  };

  const runSelfDiagnosticsAndAutoFix = useCallback((): DiagnosticCheckResult[] => {
    const out = runSystemSelfDiagnosticsAndAutoFix({
      users,
      subjects,
      questions,
      flashcards,
      classrooms,
    });
    setDiagnosticResults(out.results);
    if (out.totalAutoFixed > 0) {
      setUsers(out.healedUsers);
      setQuestions(out.healedQuestions);
      setFlashcards(out.healedFlashcards);
      setClassrooms(out.healedClassrooms);
    }

    const nowUtc = new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC';
    const passedCount = out.results.filter(
      (r) => r.status === 'PASSED' || r.status === 'AUTO_FIXED'
    ).length;
    const totalCount = out.results.length;
    const diagEntry: AuditLogEntry = {
      id: `aud_diag_${Date.now()}`,
      actorEmail: currentUser?.email || 'admin@system.local',
      actionType: 'RUN_AUTONOMOUS_SELF_DIAGNOSTICS',
      targetId: `${totalCount}_SYSTEM_INVARIANT_CHECKS`,
      beforeValue: 'RUNTIME_STATE',
      afterValue: `PASSED ${passedCount}/${totalCount} Checks (Auto-Fixed: ${out.totalAutoFixed})`,
      timestamp: nowUtc,
    };
    setAuditLogs((prev) => [diagEntry, ...prev]);
    void adminApiRequest('/api/admin/audit', 'POST', diagEntry);

    addToast(
      passedCount === totalCount ? 'success' : 'warning',
      'Hoàn tất Chẩn đoán & Tự sửa lỗi Hệ thống!',
      `Đạt ${passedCount}/${totalCount} hạng mục kiểm định (Đã tự sửa: ${out.totalAutoFixed}).`
    );

    return out.results;
  }, [users, subjects, questions, flashcards, classrooms, currentUser, addToast]);

  const runSecurityPenetrationSelfTest = useCallback(() => {
    const checks: {
      id: string;
      title: string;
      status: 'PASSED' | 'FAILED';
      detail: string;
    }[] = [];

    // 1. Zero plaintext password storage
    const allHashed =
      SEED_USERS.every((u) => !u.password || isPbkdf2PasswordHash(u.password)) &&
      users.every((u) => !u.password || isPbkdf2PasswordHash(u.password));
    checks.push({
      id: 'SEC_01_PBKDF2',
      title: 'Zero-Plaintext PBKDF2-HMAC-SHA256 Password Storage',
      status: allHashed ? 'PASSED' : 'FAILED',
      detail: allHashed
        ? `${users.length}/${users.length} tài khoản không lộ mật khẩu plaintext ở client (server băm PBKDF2 $thpt-v2$10000).`
        : 'Phát hiện mật khẩu chưa được băm hoặc bị lộ ở client.',
    });

    // 2. Encrypted Vault + HMAC Tamper Detection
    let vaultOk = false;
    try {
      const sealed = encryptVaultState({ probe: 'VAULT_CHECK', elo: 1200 });
      const mutated = sealed.slice(0, -4) + 'ffff';
      const validVerify = verifyAndDecryptVaultState<{ probe: string }>(sealed);
      const tamperVerify = verifyAndDecryptVaultState(mutated);
      vaultOk = validVerify.valid && validVerify.data?.probe === 'VAULT_CHECK' && !tamperVerify.valid && tamperVerify.tampered;
    } catch {
      vaultOk = false;
    }
    checks.push({
      id: 'SEC_02_HMAC_VAULT',
      title: 'AES-CTR + HMAC-SHA256 LocalStorage Tamper Rejection',
      status: vaultOk ? 'PASSED' : 'FAILED',
      detail: vaultOk
        ? 'Từ chối thành công 100% gói Vault bị sửa đổi HMAC ở tầng trình duyệt.'
        : 'Kiểm tra chữ ký Vault thất bại.',
    });

    // 3. AST Sandbox Security Firewall
    let firewallOk = false;
    try {
      sanitizeCodeAndFormulaFirewall('window.localStorage.getItem("secret")');
      firewallOk = false;
    } catch {
      try {
        sanitizeCodeAndFormulaFirewall('x.__proto__.polluted = true');
        firewallOk = false;
      } catch {
        firewallOk = true;
      }
    }
    checks.push({
      id: 'SEC_03_AST_FIREWALL',
      title: 'AST Sandbox Firewall (Chặn window / localStorage / __proto__)',
      status: firewallOk ? 'PASSED' : 'FAILED',
      detail: firewallOk
        ? 'Đã chặn đứng vector tấn công Injection và Prototype Pollution.'
        : 'Tường lửa biểu thức chưa chặn payload thử nghiệm.',
    });

    // 4. Zero-Knowledge Exam Sealing
    let zkOk = false;
    try {
      const sample = generateIsomorphicQuestion(questions[0], 'pentest_zk_seed');
      const [sealedQ] = sealExamPacketAnswers([sample]);
      const hiddenKeys = sealedQ.correctOptionLabel === undefined && Boolean(sealedQ.sealedAnswer);
      const gradeRes = gradeQuestionInstance(sealedQ, sample.correctOptionLabel);
      zkOk = hiddenKeys && gradeRes.isFullyCorrect;
    } catch {
      zkOk = false;
    }
    checks.push({
      id: 'SEC_04_ZK_EXAM',
      title: 'Zero-Knowledge Exam Payload & Sealed Grading',
      status: zkOk ? 'PASSED' : 'FAILED',
      detail: zkOk
        ? 'Đáp án bị ẩn hoàn toàn trong phiên thi và vẫn chấm chính xác 100% khi nộp bài.'
        : 'Kiểm thử niêm phong đáp án phòng thi thất bại.',
    });

    // 5. Signed Session Token Anti-Forgery
    let jwtOk = false;
    try {
      const tok = signSessionToken({ sub: 'pentest', email: 'test@thpt.vn', role: 'STUDENT' });
      const parts = tok.split('.');
      const forgedPayload = btoa(
        JSON.stringify({ sub: 'pentest', email: 'test@thpt.vn', role: 'SUPER_ADMIN', exp: 9999999999 })
      )
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/g, '');
      const forgedToken = `${parts[0]}.${forgedPayload}.${parts[2]}`;
      const validCheck = verifySessionToken(tok);
      const forgedCheck = verifySessionToken(forgedToken);
      jwtOk = validCheck.valid && !forgedCheck.valid;
    } catch {
      jwtOk = false;
    }
    checks.push({
      id: 'SEC_05_SESSION_SIG',
      title: 'Signed Session Token Role Tamper Protection',
      status: jwtOk ? 'PASSED' : 'FAILED',
      detail: jwtOk
        ? 'Chữ ký DL-HS256 từ chối chính xác token bị nâng khống quyền SUPER_ADMIN.'
        : 'Kiểm thử xác thực token phiên thất bại.',
    });

    const allPassed = checks.every((c) => c.status === 'PASSED');
    const nowUtc = new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC';

    setAuditLogs((prev) => [
      {
        id: `aud_pentest_${Date.now()}`,
        actorEmail: currentUser?.email || 'admin@system.local',
        actionType: 'SECURITY_PENETRATION_TEST',
        targetId: '5_SECURITY_PILLARS',
        beforeValue: 'RUNTIME_SECURITY_POSTURE',
        afterValue: `${checks.filter((c) => c.status === 'PASSED').length}/${checks.length} PASSED`,
        timestamp: nowUtc,
      },
      ...prev,
    ]);

    addToast(
      allPassed ? 'success' : 'warning',
      allPassed
        ? 'Kiểm thử Xâm nhập Đạt Chuẩn 5/5 (100%)!'
        : 'Phát hiện lỗ hổng cần rà soát!',
      'Tóm tắt kết quả đã được ghi vào Nhật ký Kiểm toán Bảo mật.'
    );

    return { passed: allPassed, timestamp: nowUtc, checks };
  }, [users, questions, currentUser, addToast]);

  const clientUsers = useMemo<ClientUser[]>(
    () => users.map(toClientUser),
    [users, toClientUser]
  );

  const stableLogin = useStableAction(login);
  const stableLogout = useStableAction(logout);
  const stableRegisterStudent = useStableAction(registerStudent);
  const stableRegisterTeacherCanvaFlow = useStableAction(registerTeacherCanvaFlow);
  const stableRecordExamAttempt = useStableAction(recordExamAttempt);
  const stableTeacherCreateClassroom = useStableAction(teacherCreateClassroom);
  const stableTeacherCreateAssignment = useStableAction(teacherCreateAssignment);
  const stableTeacherUpdateAssignment = useStableAction(teacherUpdateAssignment);
  const stableTeacherDeleteAssignment = useStableAction(teacherDeleteAssignment);
  const stableStudentJoinClassroom = useStableAction(studentJoinClassroom);
  const stableStudentSubmitAssignment = useStableAction(studentSubmitAssignment);

  const authContextValue = useMemo<AuthContextValue>(
    () => ({
      currentUser,
      login: stableLogin,
      logout: stableLogout,
      registerStudent: stableRegisterStudent,
      registerTeacherCanvaFlow: stableRegisterTeacherCanvaFlow,
    }),
    [
      currentUser,
      stableLogin,
      stableLogout,
      stableRegisterStudent,
      stableRegisterTeacherCanvaFlow,
    ]
  );

  const examContextValue = useMemo<ExamContextValue>(
    () => ({
      questions,
      examAttempts,
      recordExamAttempt: stableRecordExamAttempt,
      liveTournaments,
      noctoriumExamRequest,
      launchNoctoriumExam,
      clearNoctoriumExam,
    }),
    [
      questions,
      examAttempts,
      stableRecordExamAttempt,
      liveTournaments,
      noctoriumExamRequest,
      launchNoctoriumExam,
      clearNoctoriumExam,
    ]
  );

  const classroomContextValue = useMemo<ClassroomContextValue>(
    () => ({
      classrooms,
      teacherCreateClassroom: stableTeacherCreateClassroom,
      teacherCreateAssignment: stableTeacherCreateAssignment,
      teacherUpdateAssignment: stableTeacherUpdateAssignment,
      teacherDeleteAssignment: stableTeacherDeleteAssignment,
      studentJoinClassroom: stableStudentJoinClassroom,
      studentSubmitAssignment: stableStudentSubmitAssignment,
    }),
    [
      classrooms,
      stableTeacherCreateClassroom,
      stableTeacherCreateAssignment,
      stableTeacherUpdateAssignment,
      stableTeacherDeleteAssignment,
      stableStudentJoinClassroom,
      stableStudentSubmitAssignment,
    ]
  );

  return (
    <AuthProvider value={authContextValue}>
      <ExamProvider value={examContextValue}>
        <ClassroomProvider value={classroomContextValue}>
          <AppContext.Provider
            value={{
              route,
              setRoute,
              selectedGrade,
              setSelectedGrade,
              activeSubjectId,
              setActiveSubjectId,
              noctoriumExamRequest,
              launchNoctoriumExam,
              clearNoctoriumExam,
              arenaPreset,
              launchNoctoriumArena,
              clearArenaPreset,
              currentUser,
              users: clientUsers,
              subjects,
              questions,
              flashcards,
              examAttempts,
              appeals,
              auditLogs,
              dailyQuests,
              srsMetadata,
              studyHeatmap,
              knowledgeGaps,
              liveTournaments,
              mistakeNotebook,
              toasts: EMPTY_TOASTS,
              addToast,
              removeToast,
              themeMode,
              resolvedTheme,
              setThemeMode,
              cycleThemeMode,
              isSoundMuted,
              toggleSoundMuted,
              failedLoginCount,
              lockoutUntilMs,
              mathChallenge,
              refreshMathChallenge,
              login: stableLogin,
              demoJudgeEnabled,
              loginAsJudgeDemo,
              registerStudent: stableRegisterStudent,
              logout: stableLogout,
              updateFlashcardStatus,
              rateFlashcardSm2,
              resetFlashcardsSm2,
              recordExamAttempt: stableRecordExamAttempt,
              recordArenaMatchResult,
              recordMistakeEntry,
              recordMistakeRedoSuccess,
              submitFairnessAppeal,
              adminCreateQuestion,
              adminUpdateQuestion,
              adminDeleteQuestion,
              adminCloneQuestion,
              adminToggleVerifyQuestion,
              adminUpsertSubject,
              adminDeleteSubject,
              adminUpsertFlashcard,
              adminDeleteFlashcard,
              adminCreateUser,
              adminUpdateUser,
              adminRefreshUsers,
              adminDeleteUser,
              adminResetUserPassword,
              adminResolveAttemptFlag,
              adminDeleteAttempt,
              adminResolveAppeal,
              adminUpdateUserTrustOrBan,
              adminCreateTournament,
              adminUpdateTournament,
              adminToggleTournamentStatus,
              adminDeleteTournament,
              adminKickTournamentParticipant,
              adminRefreshDuelRooms,
              adminCloseDuelRoom,
              adminImportQuestionsJson,
              systemSettings,
              adminDuelRooms,
              adminUpdateSystemSettings,
              adminExportSystemBackup,
              adminRestoreSystemBackup,
              feedbackItems,
              submitFeedback,
              toggleFeedbackUpvote,
              adminManageFeedback,
              adminDeleteFeedback,
              teacherApplications,
              classrooms,
              refreshClassrooms,
              registerTeacherCanvaFlow: stableRegisterTeacherCanvaFlow,
              resubmitTeacherProofImage,
              adminReviewTeacherApplication,
              adminCreateClassroom,
              adminUpdateClassroom,
              adminTransferTeacherClassrooms,
              adminDeleteClassroom,
              adminUpdateAssignment,
              adminDeleteAssignment,
              teacherCreateClassroom: stableTeacherCreateClassroom,
              teacherUpdateClassroom,
              teacherDeleteClassroom,
              teacherAddStudentToClass,
              teacherRemoveStudentFromClass,
              teacherResolveJoinRequest,
              teacherUpdateStudentRoster,
              teacherCreateAssignment: stableTeacherCreateAssignment,
              teacherUpdateAssignment: stableTeacherUpdateAssignment,
              teacherDuplicateAssignment,
              teacherSendAssignmentReminder,
              teacherDeleteAssignment: stableTeacherDeleteAssignment,
              teacherCreateQuestion,
              teacherCreateFlashcard,
              teacherUpdateQuestion,
              teacherDeleteQuestion,
              teacherGradeSubmission,
              studentJoinClassroom: stableStudentJoinClassroom,
              studentSubmitAssignment: stableStudentSubmitAssignment,
              diagnosticResults,
              runSelfDiagnosticsAndAutoFix,
              strictSourceProtection,
              setStrictSourceProtection,
              runSecurityPenetrationSelfTest,
              formulaHandbookOpen,
              setFormulaHandbookOpen,
            }}
          >
            {children}
          </AppContext.Provider>
        </ClassroomProvider>
      </ExamProvider>
    </AuthProvider>
  );
};

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <ToastProvider>
    <AppProviderInner>{children}</AppProviderInner>
  </ToastProvider>
);

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}


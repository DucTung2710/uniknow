export type GradeLevel = 10 | 11 | 12;
export type UserRole = 'STUDENT' | 'TEACHER' | 'SUPER_ADMIN';
export type TextbookSet = 'KNTT' | 'CTST' | 'CD';
export type QuestionType = 'MULTIPLE_CHOICE' | 'TRUE_FALSE_CLUSTER' | 'SHORT_ANSWER' | 'PYTHON_CODING';
export type ExamMode = 'PRACTICE' | 'RANKED_15M' | 'RANKED_45M' | 'GRADUATION_MOCK_50M' | 'ARENA_1V1';
export type IntegrityStatus = 'CLEAN' | 'WARNING' | 'FLAGGED' | 'INVALIDATED';
export type ThemeMode = 'light' | 'dark' | 'system';

export interface HonorBadge {
  id: string;
  icon: string;
  title: string;
  description: string;
  xpBonus: number;
  tier: 'BRONZE' | 'SILVER' | 'GOLD' | 'PLATINUM';
  requirementLabel: string;
}

export interface ClassAdmission {
  class_status: 'none' | 'pending' | 'approved';
  pendingClass: { id: string; className: string; teacherFullName: string; requestedAt: string } | null;
}
export interface ClassJoinRequest {
  id: string;
  studentId: string;
  fullName: string;
  email: string;
  avatarUrl?: string;
  classId: string;
  className: string;
  requestedAt: string;
}
export interface User {
  class_status?: ClassAdmission['class_status'];
  pendingClass?: ClassAdmission['pendingClass'];
  id: string;
  email: string;
  username: string;
  fullName: string;
  avatarUrl?: string;
  /** Unique immutable 1-per-account friend code allocated at account creation time. */
  friendCode?: string;
  /** School-issued student ID (Mã số học sinh của nhà trường cấp). */
  schoolStudentCode?: string;
  password: string;
  role: UserRole;
  grade: number;
  schoolName: string;
  className: string;
  textbookSet: TextbookSet;
  selectedSubjects: string[];
  eloRating: number;
  xpPoints: number;
  streakDays: number;
  lastActiveDate?: string;
  streakFreezes?: number;
  unlockedBadgeIds?: string[];
  winStreak1v1?: number;
  cleanExamsCount?: number;
  trustScore: number; // 0 to 100
  calibrationMatchesPlayed: number;
  isRankedEligible: boolean;
  isActive: boolean;
  isBanned?: boolean;
  banReason?: string;
  isImmutableRoot: boolean;
  createdAt: string;
  subjectMastery: Record<string, number>; // e.g., { math10: 85, phys10: 78, ... }
  eloHistory: { date: string; elo: number; label: string }[];
  teacherStatus?: TeacherVerificationStatus;
  teacherApplicationId?: string;
  joinedClassroomCodes?: string[];
  isAlumni?: boolean;
  graduationYear?: number;
  mustChangePassword?: boolean;
  authProvider?: 'GOOGLE' | 'PASSWORD';
  /** Admin-only: account is waiting in the "Hàng chờ tài khoản Admin" queue. */
  pendingAdminPromotion?: boolean;
  adminQueueRequestedAt?: string;
  adminQueueRequestedBy?: string;
  adminQueueNote?: string;
}

export type ClientUser = Omit<User, 'password'>;

export interface Subject {
  id: string;
  baseCode?: 'math' | 'phys' | 'chem' | 'bio' | 'cs' | 'lit' | 'eng' | 'hist';
  grade?: GradeLevel;
  name: string;
  shortName: string;
  accentColor: string;
  iconName: string;
  isMandatory: boolean;
  isGraduationExamSubject?: boolean;
  description: string;
  chapters: {
    number: number;
    title: string;
    progress: number;
    formulas: { title: string; latex: string; note: string }[];
  }[];
}

export interface FlashcardItem {
  id: string;
  classroomId?: string;
  createdByTeacherId?: string;
  createdAt?: string;
  subjectId: string;
  grade?: GradeLevel;
  chapterNumber: number;
  frontTitle: string;
  frontPrompt: string;
  frontLatex?: string;
  backTitle: string;
  backExplanation: string;
  backLatex?: string;
  status?: 'FORGOT' | 'VAGUE' | 'MASTERED';
}

export type DifficultyTier = 1 | 2 | 3 | 4; // 1: Nhận biết, 2: Thông hiểu, 3: Vận dụng, 4: Vận dụng cao
export type SignOption = 'POSITIVE' | 'NEGATIVE' | 'BOTH';
export type InequalityDirection = '>' | '<' | '>=' | '<=';

export interface TrueFalseClusterStatement {
  id: 'a' | 'b' | 'c' | 'd';
  text: string;
  latex?: string;
  isTrue: boolean;
  explanation?: string;
}

export interface PythonTestCase {
  id: string;
  input: string;
  expectedOutput: string;
  isHidden?: boolean;
  description: string;
}

export interface ParameterNumericRule {
  varName: string;            // Ví dụ: 'a', 'b', 'c', 'm', 'v0'
  min?: number;               // Giá trị nhỏ nhất (tùy chọn nếu dùng allowedValues)
  max?: number;               // Giá trị lớn nhất (tùy chọn nếu dùng allowedValues)
  step?: number;              // Bước nhảy (1, 0.5, 2, 5...)
  allowedValues?: number[];   // Danh sách các số cụ thể được phép chọn (ví dụ [30, 45, 60] cho góc)
  excludeValues?: number[];   // Các giá trị cấm (ví dụ 0, hoặc giá trị làm mẫu số = 0)
  mustBeInteger?: boolean;    // Bắt buộc là số nguyên
}

export type ParameterRule = ParameterNumericRule;

export interface SignPermutationRule {
  varName: string;            // Biến số được phép đổi dấu (+ / -)
  mode: SignOption;           // Chỉ dương, chỉ âm hoặc đổi ngẫu nhiên
  displayFormat?: 'SHOW_SIGN_EXPLICIT' | 'STANDARD_ALGEBRA'; // Ví dụ "+ 5x" hoặc "- 5x"
}

export interface DistractorMathRule {
  errorType:
    | 'SIGN_ERROR'
    | 'UNIT_SCALE_10'
    | 'UNIT_SCALE_1000'
    | 'RECIPROCAL'
    | 'SQRT_SQUARE_CONFUSION'
    | 'CUSTOM_OFFSET';
  formulaModifier?: string;   // Ví dụ: "-result" hoặc "result * 3.6" hoặc "result / 10"
  trapExplanation: string;    // Lời giải thích ngắn gọn tại sao học sinh hay chọn nhầm
}

export interface TrueFalseStatementRule {
  id: 'a' | 'b' | 'c' | 'd';
  statementTemplate: string;  // Ví dụ: "Đồ thị hàm số có bề lõm quay lên trên"
  statementLatex?: string;
  // Biểu thức logic toán học tự đánh giá dựa trên các biến đã sinh (trả về true / false)
  conditionExpression: string;// Ví dụ: "a > 0" hoặc "delta >= 0" hoặc "x_dinh < 0"
  explanationWhenTrue: string;
  explanationWhenFalse: string;
}

export interface SanityCheckResult {
  passed: boolean;
  scoreScale10: number;
  unrealisticDataWarning?: string;
  wordingSuggestion?: string;
  quickSummary: string;
}

export interface Question {
  id: string;
  subjectId: string;
  grade?: GradeLevel;
  chapterNumber: number;
  topicName: string;
  maDang?: string;
  baiHoc?: string;
  sourceExamName?: string;
  examSection?: 'PHAN_I' | 'PHAN_II' | 'PHAN_III';
  questionType: QuestionType;
  difficultyTier: DifficultyTier; // 1: Nhận biết, 2: Thông hiểu, 3: Vận dụng, 4: VDC
  estimatedSeconds: number;
  textbookSet: TextbookSet | 'ALL';
  // Cờ kích hoạt động cơ sinh thuần thuật toán
  isParameterized: boolean;
  contentTemplate: string;     // Chứa placeholder {{a}}, {{b}}, {{sign_b}}, {{direction}}
  formulaLatex?: string;

  // Bộ quy tắc sinh đại số thuần
  numericRules?: ParameterNumericRule[];
  parameterRules?: ParameterNumericRule[];
  signRules?: SignPermutationRule[];
  directionRules?: {
    placeholderName: string;   // Ví dụ: 'ineq_sym'
    allowedDirections: InequalityDirection[];
  };

  // Công thức JavaScript tính đáp án đúng từ các biến số (chạy qua Math Parser an toàn)
  answerFormula?: string; // e.g. "m * a" or "(-b) / (2 * a)"
  unitSuffix?: string;
  numericTolerance?: number;

  // For MULTIPLE_CHOICE
  distractorRules?: DistractorMathRule[];
  staticOptions?: { id: string; text: string; latex?: string; isCorrect: boolean }[];
  optionsPayload?: { id: string; text: string; latex?: string; isCorrect: boolean }[];

  // For TRUE_FALSE_CLUSTER
  statementsRules?: TrueFalseStatementRule[];
  statementsPayload?: TrueFalseClusterStatement[];

  // For SHORT_ANSWER
  correctShortAnswer?: number;
  shortAnswerTolerance?: number;

  // For PYTHON_CODING
  starterCode?: string;
  functionName?: string;
  testCases?: PythonTestCase[];
  testCaseTemplate?: {
    inputGeneratorFormula: string;
    expectedOutputFormula: string;
    description: string;
  }[];

  // Lời giải sư phạm
  explanationText: string;
  explanationTemplate?: string;
  explanationLatex?: string;
  explanationLatexTemplate?: string;
  isVerified: boolean;
  createdByTeacherId?: string;
  isSystemLocked?: boolean;
  lastSanityCheck?: {
    checkedAt: string;
    passed: boolean;
    note: string;
  };
}

export interface GeneratedQuestionInstance {
  instanceId: string;
  questionId: string;
  subjectId: string;
  chapterNumber: number;
  topicName: string;
  maDang?: string;
  baiHoc?: string;
  sourceExamName?: string;
  examSection?: 'PHAN_I' | 'PHAN_II' | 'PHAN_III';
  questionType: QuestionType;
  difficultyTier: DifficultyTier;
  estimatedSeconds: number;
  renderedContent: string;
  formulaLatex?: string;
  generatedParams: Record<string, number>;
  generatedSigns?: Record<string, string>;
  // Shuffled options for MULTIPLE_CHOICE (with A, B, C, D labels)
  shuffledOptions?: {
    label: 'A' | 'B' | 'C' | 'D';
    optionId: string;
    text: string;
    latex?: string;
    isCorrect?: boolean;
    trapExplanation?: string;
  }[];
  // Server-authoritative truth (used during grading or sealed during active exam)
  correctOptionLabel?: 'A' | 'B' | 'C' | 'D';
  statements?: TrueFalseClusterStatement[];
  expectedNumericAnswer?: number;
  numericTolerance?: number;
  sealedAnswer?: string;
  starterCode?: string;
  functionName?: string;
  testCases?: PythonTestCase[];
  explanationText: string;
  explanationLatex?: string;
}

export interface AntiCheatTimelineEvent {
  timestamp: string;
  secondOffset: number;
  eventType: 'EXAM_STARTED' | 'TAB_SWITCH' | 'WINDOW_BLUR' | 'FULLSCREEN_EXIT' | 'SPEED_ANOMALY' | 'COPY_BLOCKED' | 'SUBMITTED';
  questionIndex: number;
  detail: string;
  trustPenalty: number;
}

export interface ExamAttempt {
  id: string;
  userId: string;
  userFullName: string;
  userEmail: string;
  userClass: string;
  subjectId: string;
  examTitle: string;
  examMode: ExamMode;
  seedSignature: string;
  questions: GeneratedQuestionInstance[];
  answers: Record<string, any>; // instanceId -> answer value
  timeSpentMsByQuestion: Record<string, number>;
  flaggedQuestions: string[];
  startedAt: string;
  expiresAt: string;
  submittedAt?: string;
  scoreScale10: number;
  eloDelta: number;
  xpEarned: number;
  tabSwitchCount: number;
  fullscreenExitCount: number;
  suspiciousSpeedCount: number;
  integrityStatus: IntegrityStatus;
  timelineEvents: AntiCheatTimelineEvent[];
  isSandbox: boolean; // True for Super Admin fptcute@gmail.com
}

export interface FairnessAppeal {
  id: string;
  userId: string;
  userFullName: string;
  userEmail: string;
  attemptId?: string;
  questionId?: string;
  appealType: 'QUESTION_ERROR' | 'FALSE_POSITIVE_ANTICHEAT' | 'NETWORK_DISCONNECT';
  studentReason: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  resolvedBy?: string;
  adminResponse?: string;
  eloRestored?: number;
  createdAt: string;
}

export interface AuditLogEntry {
  id: string;
  actorEmail: string;
  actionType: string;
  targetId: string;
  beforeValue: string;
  afterValue: string;
  timestamp: string;
}

export interface DailyQuest {
  id: string;
  title: string;
  description: string;
  xpReward: number;
  progress: number;
  target: number;
  completed: boolean;
  actionRoute: string;
}

// ============================================================================
// G10-UNIVERSE v2.0 ENTERPRISE EXPANSION INTERFACES
// ============================================================================

// 1. Hệ thống AI Gia sư Socratic (G10-Mentor AI)
export interface SocraticMessage {
  id: string;
  sender: 'STUDENT' | 'AI_MENTOR';
  timestamp: string;
  content: string;
  formulaLatex?: string;
  hintStep: 1 | 2 | 3;
  isLockedDuringRankedExam: boolean;
}

export interface SocraticSession {
  questionInstanceId: string;
  subjectId: string;
  topicName: string;
  messages: SocraticMessage[];
  hintsUsedCount: number;
  resolvedByStudent: boolean;
}

// 2. Thuật toán Spaced Repetition SM-2 (Anki-Style SRS cho Flashcard 3D)
export interface SrsCardMetadata {
  flashcardId: string;
  easinessFactor: number; // Mặc định 2.5, tối thiểu 1.3
  intervalDays: number;   // Khoảng cách ngày ôn tiếp theo (1 -> 3 -> 7 -> 16 -> 35...)
  repetitions: number;    // Số lần nhớ liên tiếp
  nextReviewDate: string; // ISO Date String
  lastQuality: 0 | 1 | 2 | 3 | 4 | 5; // 0: Quên hoàn toàn -> 5: Nhớ tức thì
  lastReviewedDate?: string; // YYYY-MM-DD (UTC) of the most recent review
  preReviewSnapshot?: {
    easinessFactor: number;
    intervalDays: number;
    repetitions: number;
  };
}

// 3. Phân tích Chiều sâu Năng lực & Heatmap 365 ngày (Analytics Hub)
export interface StudyActivityDay {
  date: string;           // YYYY-MM-DD
  questionsSolved: number;
  flashcardsReviewed: number;
  studyMinutes: number;
  intensityLevel: 0 | 1 | 2 | 3 | 4; // Dùng để tô màu Neon Heatmap
}

export interface KnowledgeGapItem {
  subjectId: string;
  subjectName: string;
  chapterNumber: number;
  topicName: string;
  accuracyPercent: number;
  avgSolveTimeSeconds: number;
  standardSolveTimeSeconds: number;
  severity: 'CRITICAL' | 'MODERATE' | 'STABLE' | 'MASTERED';
  recommendedQuestionIds: string[];
}

// 4. Phòng Thi Chung Toàn Khối Thời Gian Thực (Live Synchronized Tournament)
export interface LiveTournament {
  id: string;
  title: string;
  subjectId: string;
  scheduledStartAt: string;
  scheduledEndAt: string;
  durationMinutes: number;
  status: 'UPCOMING' | 'LIVE' | 'COMPLETED';
  registeredCount: number;
  questionCount: number;
  matrixConfig: {
    tier1Percent: number;
    tier2Percent: number;
    tier3Percent: number;
    tier4Percent: number;
  };
  liveLeaderboard: {
    userId: string;
    fullName: string;
    className: string;
    schoolName: string;
    currentScore: number;
    progressCount: number;
    trustScore: number;
    integrityStatus: IntegrityStatus;
  }[];
}

// 5. Hệ thống AI Code Reviewer & AST Linter cho Tin học 10 (Python 3)
export interface PythonDiagnosticItem {
  lineNumber: number;
  severity: 'ERROR' | 'WARNING' | 'OPTIMIZATION' | 'FAIRNESS_GUARD';
  codeSnippet: string;
  vietnameseMessage: string;
  suggestedFix: string;
}

export interface PythonComplexityReport {
  estimatedTimeComplexity: 'O(1)' | 'O(N)' | 'O(N log N)' | 'O(N^2)';
  usesHardcodedPrint: boolean;
  usesForbiddenEval: boolean;
  diagnostics: PythonDiagnosticItem[];
}

// 6. Đấu Trường Tổ Hợp Lớp (Class Clan War & Co-op Boss Raid)
export interface ClassSquad {
  id: string;
  className: string;      // VD: '10A5', '10A1'
  schoolName: string;
  memberCount: number;
  normalizedSquadElo: number; // Điểm trung bình chuẩn hóa theo đầu người
  weeklyNormalizedXp: number;
  fairPlayRate: number;   // % thành viên giữ Trust Score >= 95%
}

// 7. Sổ Tay Lỗi Sai Tự Động (Mistake Notebook & Redo Engine)
export interface MistakeEntry {
  id: string;
  userId: string;
  questionId: string;
  subjectId: string;
  topicName: string;
  failedAt: string;
  studentWrongAnswer: any;
  correctAnswerSummary: string;
  errorCategory: 'CONCEPT_GAP' | 'CALCULATION_SLIP' | 'TIME_PRESSURE' | 'UNREAD_CAREFULLY';
  redoSuccessCount: number; // Cần làm đúng lại 3 lần với bộ số đẳng cấu mới để xóa khỏi Sổ tay lỗi sai
  isCleared: boolean;
}

export type FeedbackCategory =
  | 'CURRICULUM_CONTENT'   // Góp ý nội dung câu hỏi / Công thức SGK Lớp 10
  | 'FAIRPLAY_ANTICHEAT'   // Đánh giá độ công bằng / Phản ánh Anti-Cheat
  | 'UI_UX_UIVERSE'        // Trải nghiệm giao diện Trắng Ngà / Hiệu ứng 3D
  | 'FEATURE_REQUEST'      // Đề xuất tính năng mới cho khối 10
  | 'BUG_REPORT';          // Báo lỗi kỹ thuật (KaTeX, Python Sandbox, Timer)

export type FeedbackStatus =
  | 'OPEN'                 // Mới gửi - Đang mở bình chọn cộng đồng
  | 'UNDER_REVIEW'         // Ban quản trị (fptcute@gmail.com) đang thẩm định
  | 'PLANNED'              // Đã đưa vào lộ trình nâng cấp
  | 'IMPLEMENTED'          // Đã triển khai hoàn tất (+50 XP thưởng cho tác giả)
  | 'CLOSED';              // Đã đóng / Giải đáp xong

export interface FeedbackItem {
  id: string;
  authorId: string;
  authorName: string;
  authorEmail?: string;
  authorClass: string;
  authorSchool: string;
  authorElo: number;
  authorTrustScore: number;
  isVerifiedLearner: boolean; // True nếu học sinh đã làm ít nhất 1 đề thi hoặc 5 Flashcard
  category: FeedbackCategory;
  subjectId?: string;         // 'all' | 'math10' | 'phys10' | 'chem10' | 'cs10' ...
  rating: 1 | 2 | 3 | 4 | 5;  // Điểm đánh giá trải nghiệm (1-5 sao)
  moodTag: 'MIND_BLOWN' | 'HAPPY' | 'NEUTRAL' | 'CONFUSED' | 'FRUSTRATED';
  title: string;
  content: string;
  attachedContext?: {
    route: string;
    seedSignature?: string;
    questionId?: string;
  };
  upvotedByUserIds: string[]; // Chống spam: Mỗi userId chỉ xuất hiện tối đa 1 lần
  status: FeedbackStatus;
  isPinned?: boolean;         // Được Super Admin ghim lên đầu bảng
  adminOfficialReply?: {
    repliedByEmail: string;   // Mặc định: fptcute@gmail.com
    repliedAt: string;
    message: string;
    rewardedXp: number;       // VD: +50 XP Chăm chỉ (0 ELO)
  };
  createdAt: string;
}

// ============================================================================
// 8. CANVA-STYLE TEACHER VERIFICATION INTERFACES
// ============================================================================
export type TeacherVerificationStatus =
  | 'NONE'
  | 'PENDING_REVIEW'           // Đang chờ Super Admin fptcute@gmail.com xét duyệt
  | 'NEEDS_MORE_INFO'          // Admin yêu cầu chụp lại minh chứng rõ hơn
  | 'VERIFIED_EDUCATOR'        // Đã xác thực thành công — Mở khóa toàn bộ LMS
  | 'REJECTED';                // Từ chối cấp quyền

export type TeacherProofDocumentType =
  | 'TEACHER_ID_CARD'          // Thẻ Giáo viên / Thẻ Viên chức nhà trường
  | 'VNEDU_SMAS_SCREENSHOT'    // Ảnh chụp màn hình Sổ điểm điện tử vnEdu / SMAS / CSDL Ngành
  | 'ASSIGNMENT_DECISION_DOC'  // Quyết định phân công giảng dạy có dấu đỏ của trường
  | 'PEDAGOGY_DEGREE_CONTRACT';// Bằng Đại học Sư phạm / Hợp đồng giảng dạy THPT

export interface CanvaTeacherApplication {
  id: string;
  teacherUserId: string;
  fullName: string;
  email: string;               // Chấp nhận mọi email (@gmail.com, @outlook.com, @...edu...)
  emailDomainType: 'INSTITUTION_DOMAIN' | 'PERSONAL_EMAIL_WITH_PROOF';
  phoneNumber: string;
  schoolName: string;
  provinceCity: string;
  primarySubjectId: string;    // math10, phys10, chem10, bio10, cs10, lit10, eng10, hist10
  assignedClassNames: string[];// VD: ['10A1', '10A5']
  yearsOfExperience: number;
  proofDocType: TeacherProofDocumentType;
  proofImageDataUrl: string;   // Ảnh minh chứng tải lên từ máy hoặc mẫu SVG
  portfolioOrNote: string;
  canvaThreePointCheck: {
    fullNameMatched: boolean;
    schoolNameMatched: boolean;
    activeAcademicYearVerified: boolean;
  };
  status: TeacherVerificationStatus;
  submittedAt: string;
  reviewedByAdminEmail?: string; // fptcute@gmail.com
  reviewedAt?: string;
  adminReviewFeedback?: string;
}

// ============================================================================
// 9. CLASSROOM & STUDENT ROSTER MANAGEMENT INTERFACES
// ============================================================================
export type StudentRosterStatus =
  | 'ACTIVE'                   // Đang học bình thường trong lớp
  | 'AT_RISK'                  // Cảnh báo học lực giảm hoặc trễ hạn >= 2 bài tập
  | 'EXCELLENT'                // Top đầu lớp & hoàn thành 100% bài tập
  | 'RESTRICTED';              // Đang bị nhắc nhở quy chế công bằng

export interface ClassroomStudentMember {
  userId: string;
  username: string;
  fullName: string;
  email: string;
  groupTeamName: string;       // VD: 'Tổ 1', 'Tổ 2', 'Đội tuyển HSG'
  eloRating: number;
  xpPoints: number;
  streakDays: number;
  trustScore: number;
  rosterStatus: StudentRosterStatus;
  assignmentsSubmitted: number;
  assignmentsTotal: number;
  averageClassScore10: number;
  teacherPrivateNote: string;  // Ghi chú sư phạm riêng của GV về học sinh này
  retakeTokensGranted: number; // Số lượt cho phép thi lại đề đẳng cấu mới khi gặp sự cố mạng
  joinedAt: string;
}

// ============================================================================
// 10. HOMEWORK UPLOAD, ASSIGNMENT & SUBMISSION GRADING INTERFACES
// ============================================================================
export type AssignmentDeliveryMode =
  | 'ISOMORPHIC_AUTO_EXAM'     // Đề trắc nghiệm/code đẳng cấu tự chấm 100%
  | 'HYBRID_WORKSHEET_UPLOAD'  // Upload đề PDF/Ảnh/LaTeX + Học sinh nộp bài tự luận/ảnh/code
  | 'CODING_LAB_PYTHON10';     // Bài tập thực hành lập trình Python 10 có Test Cases

export interface UploadedAttachmentFile {
  id: string;
  fileName: string;            // VD: 'Phieu_Bai_Tap_Ham_So_Bac_2_10A5.pdf'
  fileType: 'PDF_WORKSHEET' | 'IMAGE_PROBLEM' | 'PYTHON_STARTER' | 'LATEX_HANDOUT';
  fileSizeKb: number;
  previewContentOrDataUrl: string;
  uploadedAt: string;
}

export interface GradingRubricCriterion {
  id: string;
  criterionTitle: string;      // VD: 'Tìm đúng tập xác định & tọa độ đỉnh Parabol'
  maxPoints: number;           // VD: 3.0 điểm
}

export interface StudentHomeworkSubmission {
  id: string;
  assignmentId: string;
  classroomId: string;
  studentUserId: string;
  studentFullName: string;
  studentEmail: string;
  submittedAt: string;
  isLate: boolean;
  seedSignatureUsed: string;   // Mã đề riêng của học sinh đó (#F10-...)
  autoGradedScore10?: number;
  answersPayload?: Record<string, any>;
  writtenWorkLatexOrText?: string;
  uploadedWorkImageUrl?: string;
  pythonCodeSubmitted?: string;
  tabSwitchCount: number;
  timeSpentSeconds: number;
  integrityStatus: IntegrityStatus;
  gradingStatus: 'AUTO_GRADED' | 'PENDING_TEACHER_REVIEW' | 'GRADED_BY_TEACHER' | 'RETAKE_GRANTED';
  finalScoreScale10: number;
  rubricScores?: Record<string, number>;
  teacherFeedbackComment?: string;
  xpBonusAwarded: number;
}

export interface ClassroomAssignment {
  id: string;
  classroomId: string;
  /** Mã vào phòng thi ngắn gọn do giáo viên cấp hoặc tự sinh (VD: KT-8F2A) */
  examCode?: string;
  title: string;
  description: string;
  subjectId: string;
  chapterNumber: number;
  deliveryMode: AssignmentDeliveryMode;
  durationMinutes: number;     // 0 nếu là bài tập về nhà không giới hạn giờ, 15/45 nếu là kiểm tra
  dueDate: string;             // Hạn chót nộp bài
  allowLateSubmission: boolean;
  strictAntiCheat: boolean;    // Bắt buộc Fullscreen & khóa chuyển tab
  allowFormulaSheet: boolean;  // Cho phép mở Bảng tuần hoàn / Công thức trong lúc làm
  matrixConfig: {
    tier1Percent: number;      // Nhận biết
    tier2Percent: number;      // Thông hiểu
    tier3Percent: number;      // Vận dụng
    tier4Percent: number;      // Vận dụng cao
  };
  questionIds: string[];       // Danh sách câu hỏi gắn vào bài tập
  attachments: UploadedAttachmentFile[]; // File phiếu bài tập Giáo viên đã upload
  rubricCriteria: GradingRubricCriterion[];
  submissions: StudentHomeworkSubmission[];
  isPublished: boolean;
  lastReminderSentAt?: string;
  createdAt: string;
}

export type ClassroomStaffRole = 'HOMEROOM' | 'SUBJECT_TEACHER' | 'CO_TEACHER';

export interface ClassroomStaffAssignment {
  teacherId: string;
  teacherFullName: string;
  teacherEmail: string;
  role: ClassroomStaffRole;
  subjectId?: string;
  assignedAt: string;
  effectiveUntil?: string;
}

export interface ClassroomGrade10 {
  id: string;
  inviteCode: string;          // VD: 'FPT-10A5', 'AMS-11A1', 'QG-12A1'
  grade?: GradeLevel;          // 10 | 11 | 12
  className: string;           // VD: '10A1 — Khối A (Tự nhiên)' hoặc '10B1 — Khối B (Xã hội)'
  schoolName: string;
  academicYear: string;        // '2026 - 2027'
  textbookSet: TextbookSet;    // 'KNTT' | 'CTST' | 'CD'
  primarySubjectId: string;
  teacherId: string;
  teacherFullName: string;
  teacherEmail: string;
  staffAssignments?: ClassroomStaffAssignment[];
  announcementBanner: string;
  autoApproveJoinRequests: boolean;
  pendingJoinStudentIds: string[];
  joinRequestSubmittedAt?: Record<string, string>;
  students: ClassroomStudentMember[];
  assignments: ClassroomAssignment[];
  isArchived?: boolean;
  archivedAt?: string;
  createdAt: string;
}

export type ClassroomTHPT = ClassroomGrade10;

// ============================================================================
// 11. AUTONOMOUS SELF-DIAGNOSTIC & AUTO-FIX REPORT INTERFACES
// ============================================================================
export interface DiagnosticCheckResult {
  checkId: string;
  category:
    | 'ADMIN_INTEGRITY'
    | 'ISOMORPHIC_MATH_SOLVER'
    | 'KA_TEX_SYNTAX'
    | 'GDPT2018_GRADING'
    | 'PYTHON_SANDBOX'
    | 'CLASSROOM_SYNC'
    | 'FAIR_LEADERBOARD'
    | 'UI_CONTRAST';
  title: string;
  status: 'PASSED' | 'AUTO_FIXED' | 'FAILED';
  detailMessage: string;
  autoFixApplied?: string;
  executionMs: number;
}

// ============================================================================
// 12. NOCTORIUM 1,642 EXAMS · 415 PATTERNS · 33,694 QUESTIONS · 30 PDF BANK
// ============================================================================
export type NoctoriumGradeCode =
  | 'XFM'
  | '81V'
  | 'K68'
  | 'THCS9'
  | 'THCS8'
  | 'THCS7'
  | 'THCS6';

export type NoctoriumExamSource = 'truong' | 'so' | 'cum';

export interface NoctoriumExamRawEntry {
  id: string;
  ten: string;
  lop: NoctoriumGradeCode;
  nienKhoa: string;
  soCau: number;
  nguonDeCo: string[];
  maBoDe: string;
  duDieuKienTronDe: boolean;
}

export interface NoctoriumExamCatalogEntry extends NoctoriumExamRawEntry {
  gradeLabel: string;
  gradeStage: 'THPT' | 'THCS';
  sourceType: NoctoriumExamSource;
  matchedSamplePdfUrl?: string;
  matchedSamplePdfTitle?: string;
}

export interface NoctoriumPatternRawEntry {
  ma_dang: string;
  ten_dang: string;
  bai_hoc: string;
  so_cau_hoi: number;
  thong_ke_nam: string;
}

export interface NoctoriumPatternEntry extends NoctoriumPatternRawEntry {
  gradeCode: NoctoriumGradeCode;
  gradeLabel: string;
  yearStats: {
    y2024_2025: number;
    y2025_2026: number;
    soCount: number;
    truongCount: number;
  };
}

export interface NoctoriumSamplePdfEntry {
  slug: string;
  title: string;
  source: string;
  structure: string;
  pdfUrl: string;
  fileSizeKb: number;
  gradeCode: NoctoriumGradeCode;
  gradeLabel: string;
  termLabel: string;
  yearLabel: string;
}

export interface NoctoriumExamSessionRequest {
  requestId: string;
  title: string;
  sourceExamId?: string;
  gradeCode: NoctoriumGradeCode | 'ALL';
  targetMaDang?: string;
  targetBaiHoc?: string;
  durationMinutes: 15 | 45 | 50 | 90;
  mode: 'FULL_GDPT2018' | 'COMPACT_12' | 'MA_DANG_DRILL';
  part1Count: number;
  part2Count: number;
  part3Count: number;
  pdfUrl?: string;
}

export interface MaDangGapDiagnosis {
  maDang: string;
  baiHoc: string;
  tenDang: string;
  wrongOrPartialCount: number;
  totalCount: number;
  accuracyPercent: number;
  earnedPoints: number;
  maxPoints: number;
}

// ============================================================================
// 13. GLOBAL ADMIN SYSTEM SETTINGS & FULL BACKUP SCHEMA
// ============================================================================
export interface SystemSettings {
  matrixConfig: {
    tier1Percent: number;
    tier2Percent: number;
    tier3Percent: number;
    tier4Percent: number;
  };
  defaultExamDurationMinutes: 15 | 45 | 50 | 90;
  defaultExamQuestionCount: number;
  tabSwitchConfig: {
    firstPenalty: number;
    secondPenalty: number;
    thirdPenalty: number;
    autoSubmitThreshold: number;
  };
  maintenanceMode: boolean;
  maintenanceMessage: string;
  updatedAt?: string;
  updatedBy?: string;
}

export const DEFAULT_SYSTEM_SETTINGS: SystemSettings = {
  matrixConfig: {
    tier1Percent: 30,
    tier2Percent: 30,
    tier3Percent: 25,
    tier4Percent: 15,
  },
  defaultExamDurationMinutes: 15,
  defaultExamQuestionCount: 5,
  tabSwitchConfig: {
    firstPenalty: 2,
    secondPenalty: 5,
    thirdPenalty: 15,
    autoSubmitThreshold: 3,
  },
  maintenanceMode: false,
  maintenanceMessage:
    'Hệ thống đang bảo trì nâng cấp ngân hàng đề GDPT 2018. Vui lòng quay lại sau ít phút.',
};

export type LabKind = 'jetbot' | 'python' | 'logic3d';

export interface LabCompletionReport {
  id: string;
  labKind: LabKind;
  studentId: string;
  studentName: string;
  studentEmail?: string;
  classroomIds: string[];
  classroomNames: string[];
  subjectLabel: string;
  targetTeacherIds: string[];
  lessonId: string;
  lessonTitle: string;
  status: string;
  scoreLabel?: string;
  durationSec?: number;
  runCount?: number;
  code?: string;
  submittedAt: string;
  readByTeacherIds: string[];
}



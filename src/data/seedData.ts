import { GDPT2018_SUBJECT_CURRICULUM } from './gdpt2018Curriculum';
import { SEED_FEEDBACK_REVIEWS } from './seedFeedbackReviews';
import type {
  ClassroomGrade10,
  DailyQuest,
  ExamAttempt,
  FlashcardItem,
  KnowledgeGapItem,
  LiveTournament,
  MistakeEntry,
  Question,
  FairnessAppeal,
  AuditLogEntry,
  SrsCardMetadata,
  StudyActivityDay,
  Subject,
  CanvaTeacherApplication,
  User,
  FeedbackItem,
} from '../types';


// Demo fixtures only: not a complete question bank or production user directory.
// Hash at initialization so demo login uses the deployment's configured pepper.

export const SEED_USERS: User[] = [
  {
    id: 'u_student_demo',
    email: 'hocsinh@thpt-fpt.edu.vn',
    username: 'hocsinh_thpt',
    fullName: 'Nguyễn Minh An (Demo)',
    friendCode: 'UK-HS1001',
    schoolStudentCode: 'HS20260001',
    password: '',
    role: 'STUDENT',
    grade: 10,
    schoolName: 'THPT FPT',
    className: '10A1',
    textbookSet: 'KNTT',
    selectedSubjects: ['math10', 'phys10', 'chem10', 'cs10'],
    eloRating: 1240,
    xpPoints: 420,
    streakDays: 3,
    trustScore: 95,
    calibrationMatchesPlayed: 3,
    isRankedEligible: true,
    isActive: true,
    isImmutableRoot: false,
    createdAt: '2026-01-01T00:00:00Z',
    subjectMastery: { math10: 78, phys10: 72, chem10: 68, cs10: 81 },
    eloHistory: [{ date: '2026-01-01', elo: 1240, label: 'Khởi tạo' }],
  },
  {
    id: 'u_teacher_demo',
    email: 'thayhung@thpt-fpt.edu.vn',
    username: 'thayhung_fpt',
    fullName: 'Thầy Hùng (Demo)',
    friendCode: 'UK-GV1001',
    password: '',
    role: 'TEACHER',
    grade: 10,
    schoolName: 'THPT FPT',
    className: 'GV Toán',
    textbookSet: 'KNTT',
    selectedSubjects: ['math10'],
    eloRating: 1500,
    xpPoints: 900,
    streakDays: 5,
    trustScore: 100,
    calibrationMatchesPlayed: 5,
    isRankedEligible: true,
    isActive: true,
    isImmutableRoot: false,
    createdAt: '2026-01-01T00:00:00Z',
    subjectMastery: { math10: 95 },
    eloHistory: [{ date: '2026-01-01', elo: 1500, label: 'Khởi tạo' }],
    teacherStatus: 'VERIFIED_EDUCATOR',
  },
  {
    id: 'u_admin_root',
    email: 'quantri.deeplearning@thpt-fpt.edu.vn',
    username: 'fpt_admin',
    fullName: 'Quản trị viên (Demo)',
    friendCode: 'UK-AD1001',
    password: '',
    role: 'SUPER_ADMIN',
    grade: 12,
    schoolName: 'THPT FPT',
    className: 'Admin',
    textbookSet: 'KNTT',
    selectedSubjects: ['math10'],
    eloRating: 1600,
    xpPoints: 1200,
    streakDays: 10,
    trustScore: 100,
    calibrationMatchesPlayed: 10,
    isRankedEligible: true,
    isActive: true,
    isImmutableRoot: true,
    createdAt: '2026-01-01T00:00:00Z',
    subjectMastery: { math10: 99 },
    eloHistory: [{ date: '2026-01-01', elo: 1600, label: 'Khởi tạo' }],
  },
];

const mkSub = (
  id: string,
  baseCode: Subject['baseCode'],
  name: string,
  shortName: string,
  accentColor: string,
  grade: 10 | 11 | 12 = 10
): Subject => {
  const curriculum = GDPT2018_SUBJECT_CURRICULUM[id];
  return {
    id,
    baseCode,
    grade,
    name,
    shortName,
    accentColor,
    iconName: 'BookOpen',
    isMandatory: true,
    description: curriculum?.description || `Học liệu chuẩn GDPT 2018 cho ${name}.`,
    chapters: curriculum ? structuredClone(curriculum.chapters) : [{ number: 1, title: 'Chương 1 (Mẫu)', progress: 40, formulas: [] }],
  };
};

export const SEED_SUBJECTS: Subject[] = [
  mkSub('math10', 'math', 'Toán 10', 'Toán', '#2563EB', 10),
  mkSub('phys10', 'phys', 'Vật Lí 10', 'Lí', '#D97706', 10),
  mkSub('chem10', 'chem', 'Hóa Học 10', 'Hóa', '#7C3AED', 10),
  mkSub('bio10', 'bio', 'Sinh Học 10', 'Sinh', '#059669', 10),
  mkSub('cs10', 'cs', 'Tin Học 10', 'Tin', '#4F46E5', 10),
  mkSub('lit10', 'lit', 'Ngữ Văn 10', 'Văn', '#E11D48', 10),
  mkSub('eng10', 'eng', 'Tiếng Anh 10', 'Anh', '#DB2777', 10),
  mkSub('hist10', 'hist', 'Lịch Sử 10', 'Sử', '#B45309', 10),
  mkSub('math11', 'math', 'Toán 11', 'Toán 11', '#2563EB', 11),
  mkSub('phys11', 'phys', 'Vật Lí 11', 'Lí 11', '#D97706', 11),
  mkSub('chem11', 'chem', 'Hóa Học 11', 'Hóa 11', '#7C3AED', 11),
  mkSub('bio11', 'bio', 'Sinh Học 11', 'Sinh 11', '#059669', 11),
  mkSub('cs11', 'cs', 'Tin Học 11', 'Tin 11', '#4F46E5', 11),
  mkSub('lit11', 'lit', 'Ngữ Văn 11', 'Văn 11', '#E11D48', 11),
  mkSub('eng11', 'eng', 'Tiếng Anh 11', 'Anh 11', '#DB2777', 11),
  mkSub('hist11', 'hist', 'Lịch Sử 11', 'Sử 11', '#B45309', 11),
  mkSub('math12', 'math', 'Toán 12', 'Toán 12', '#2563EB', 12),
  mkSub('phys12', 'phys', 'Vật Lí 12', 'Lí 12', '#D97706', 12),
  mkSub('chem12', 'chem', 'Hóa Học 12', 'Hóa 12', '#7C3AED', 12),
  mkSub('bio12', 'bio', 'Sinh Học 12', 'Sinh 12', '#059669', 12),
  mkSub('cs12', 'cs', 'Tin Học 12', 'Tin 12', '#4F46E5', 12),
  mkSub('lit12', 'lit', 'Ngữ Văn 12', 'Văn 12', '#E11D48', 12),
  mkSub('eng12', 'eng', 'Tiếng Anh 12', 'Anh 12', '#DB2777', 12),
  mkSub('hist12', 'hist', 'Lịch Sử 12', 'Sử 12', '#B45309', 12),
];

export const SEED_QUESTIONS: Question[] = [
  {
    id: 'q_seed_math10_01',
    subjectId: 'math10',
    grade: 10,
    chapterNumber: 6,
    topicName: 'Hàm số bậc hai',
    questionType: 'MULTIPLE_CHOICE',
    difficultyTier: 1,
    estimatedSeconds: 45,
    textbookSet: 'KNTT',
    isParameterized: false,
    contentTemplate: 'Cho hàm số $y = 2x^2 - 8x + 5$. Hoành độ đỉnh của parabol là bao nhiêu?',
    formulaLatex: 'y = 2x^2 - 8x + 5',
    staticOptions: [
      { id: 'a', text: '$x = 2$', isCorrect: true },
      { id: 'b', text: '$x = -2$', isCorrect: false },
      { id: 'c', text: '$x = 4$', isCorrect: false },
      { id: 'd', text: '$x = -4$', isCorrect: false },
    ],
    explanationText: 'Áp dụng công thức $x_I = -\\frac{b}{2a} = \\frac{8}{2 \\cdot 2} = 2$.',
    explanationLatex: 'x_I = -\\frac{b}{2a} = \\frac{8}{2 \\cdot 2} = 2',
    isVerified: true,
  },
];

export const SEED_FLASHCARDS: FlashcardItem[] = [];
export const SEED_EXAM_ATTEMPTS: ExamAttempt[] = [];
export const SEED_APPEALS: FairnessAppeal[] = [];
export const SEED_AUDIT_LOGS: AuditLogEntry[] = [];
export const SEED_DAILY_QUESTS: DailyQuest[] = [
  { id: 'dq_1', title: 'Ôn thẻ ghi nhớ', description: 'Đánh dấu thành thạo 5 thẻ ghi nhớ.', xpReward: 50, progress: 0, target: 5, completed: false, actionRoute: 'learn' },
  { id: 'dq_2', title: 'Hoàn thành bài kiểm tra', description: 'Nộp bài kiểm tra đầu tiên của bạn.', xpReward: 50, progress: 0, target: 1, completed: false, actionRoute: 'exam' },
  { id: 'dq_3', title: 'Thử sức đấu trí', description: 'Hoàn thành một trận đấu trí học thuật.', xpReward: 50, progress: 0, target: 1, completed: false, actionRoute: 'arena' },
];
export const SEED_SRS_METADATA: Record<string, SrsCardMetadata> = {};
export const SEED_STUDY_HEATMAP: StudyActivityDay[] = [];
export const SEED_KNOWLEDGE_GAPS: KnowledgeGapItem[] = [];
export const SEED_LIVE_TOURNAMENTS: LiveTournament[] = [];
export const SEED_MISTAKE_NOTEBOOK: MistakeEntry[] = [];
export const SEED_FEEDBACK_ITEMS: FeedbackItem[] = SEED_FEEDBACK_REVIEWS;
export const SEED_TEACHER_APPLICATIONS: CanvaTeacherApplication[] = [];
export const SEED_CLASSROOMS: ClassroomGrade10[] = [];

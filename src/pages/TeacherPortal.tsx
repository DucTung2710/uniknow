import { JoinRequestsPanel } from '../components/teacher/JoinRequestsPanel';
import { LabReportsPanel } from '../components/teacher/LabReportsPanel';
import { TeacherFlashcardsPanel } from '../components/teacher/TeacherFlashcardsPanel';
import React, { useState, useMemo, useRef } from 'react';
import {
  Atom,
  BookMarked,
  BookOpen,
  Calculator,
  Code2,
  Dna,
  Feather,
  FlaskConical,
  Landmark,
  Languages,
} from 'lucide-react';
import './teacher.css';
import { useApp } from '../context/AppContext';
import {
  UiverseMagicButton,
  UiverseNeoBrutalButton,
  UiverseSpotlightBentoCard,
  UiverseFloatingInput,
  UiverseArmorToggle,
  UiverseTrustShield,
  UiverseEloBadge,
  UiverseGlassModal,
  UiverseEmptyState,
  UiverseCustomDropdown,
} from '../components/uiverse';
import { MathFormula, RichMathText } from '../components/uiverse/MathFormula';
import { FptBrandBadge } from '../components/branding/FptBrandMark';
import {
  WaygroundAssignmentStudio,
  type WaygroundStudioStage,
} from '../components/teacher/WaygroundAssignmentStudio';
import { WaygroundAssignmentReport } from '../components/teacher/WaygroundAssignmentReport';
import { PendingTeacherVerificationCard } from '../components/teacher/PendingTeacherVerificationCard';
import {
  generateFourExamPackets,
  generateAlgorithmicIsomorphicQuestion,
  isTeacherVerifiedStatus,
} from '../utils/fairnessEngine';
import {
  buildA4ExamPrintHtml,
  printExamPaperHtml,
} from '../utils/examPrintEngine';
import { getClientAuthHeaders } from '../utils/securityCrypto';
import { formatCsvCell } from '../utils/adminHelpers';
import { ensureUtf8Bom } from '../components/teacher/waygroundHelpers';
import {
  quickSanityCheckQuestionWithGemini,
  type SanityCheckResult,
} from '../services/geminiSanityChecker';
import type {
  AssignmentDeliveryMode,
  ClassroomAssignment,
  GeneratedQuestionInstance,
  GradingRubricCriterion,
  Question,
  StudentHomeworkSubmission,
  StudentRosterStatus,
  TextbookSet,
  UploadedAttachmentFile,
} from '../types';

function formatClassroomLabel(name?: string, fallback = 'THPT'): string {
  const trimmed = (name || fallback).trim();
  return /^lớp\b/i.test(trimmed) ? trimmed : `Lớp ${trimmed}`;
}

function getSubjectDropdownIcon(baseCode?: string): React.ReactNode {
  const iconCls = 'w-4 h-4';
  switch (baseCode) {
    case 'math':
      return <Calculator className={iconCls} />;
    case 'phys':
      return <Atom className={iconCls} />;
    case 'chem':
      return <FlaskConical className={iconCls} />;
    case 'bio':
      return <Dna className={iconCls} />;
    case 'cs':
      return <Code2 className={iconCls} />;
    case 'lit':
      return <Feather className={iconCls} />;
    case 'eng':
      return <Languages className={iconCls} />;
    case 'hist':
      return <Landmark className={iconCls} />;
    default:
      return <BookOpen className={iconCls} />;
  }
}

export type TeacherTab = 'requests' | 'classrooms' | 'roster' | 'assignments' | 'gradebook' | 'analytics';

export const TeacherPortal: React.FC<{
  activeTab: TeacherTab;
  setActiveTab: (tab: TeacherTab) => void;
}> = ({ activeTab, setActiveTab }) => {
  const {
    currentUser,
    users,
    subjects,
    questions,
    classrooms,
    teacherApplications,
    resubmitTeacherProofImage,
    teacherCreateClassroom,
    teacherUpdateClassroom,
    teacherDeleteClassroom,
    teacherRemoveStudentFromClass,
    teacherResolveJoinRequest,
    teacherUpdateStudentRoster,
    teacherCreateAssignment,
    teacherUpdateAssignment,
    teacherDuplicateAssignment,
    teacherSendAssignmentReminder,
    teacherDeleteAssignment,
    teacherCreateQuestion,
    teacherUpdateQuestion,
    teacherDeleteQuestion,
    teacherGradeSubmission,
    setRoute,
    addToast,
  } = useApp();

  // Strictly scope classrooms to the signed-in teacher (homeroom or assigned staff; SUPER_ADMIN views all)
  const myClassrooms = useMemo(() => {
    if (!currentUser) return [];
    if (currentUser.role === 'SUPER_ADMIN') return classrooms;
    return classrooms.filter(
      (c) =>
        c.teacherId === currentUser.id ||
        c.staffAssignments?.some((s) => s.teacherId === currentUser.id)
    );
  }, [classrooms, currentUser]);

  const isHomeroomOwnerFor = (cls: (typeof myClassrooms)[number] | null | undefined) =>
    Boolean(
      cls &&
        currentUser &&
        (currentUser.role === 'SUPER_ADMIN' ||
          cls.teacherId === currentUser.id ||
          cls.staffAssignments?.some((s) => s.teacherId === currentUser.id && s.role === 'HOMEROOM'))
    );

  const [selectedClassId, setSelectedClassId] = useState<string>(
    myClassrooms[0]?.id || ''
  );

  const activeClassroom = useMemo(
    () =>
      myClassrooms.find((c) => c.id === selectedClassId) ||
      myClassrooms[0] ||
      null,
    [myClassrooms, selectedClassId]
  );

  const isHomeroomOwner = isHomeroomOwnerFor(activeClassroom);
  const isArchivedReadOnly = Boolean(
    activeClassroom?.isArchived && currentUser?.role !== 'SUPER_ADMIN'
  );

  const handleCopyInviteCode = async () => {
    if (!activeClassroom) return;
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(activeClassroom.inviteCode);
      addToast('success', 'Đã sao chép mã lớp', activeClassroom.inviteCode);
    } catch {
      addToast('warning', 'Chưa sao chép được', 'Vui lòng chọn và sao chép mã lớp hiển thị.');
    }
  };

  // Tab 1: Create New Classroom Form State
  const [newClassTrack, setNewClassTrack] = useState<'A' | 'B'>('A');
  const [newClassName, setNewClassName] = useState('10A1 — Khối A (Tự nhiên)');
  const [newSchoolName, setNewSchoolName] = useState(
    currentUser?.schoolName || 'THPT FPT Hòa Lạc'
  );
  const [newTextbook, setNewTextbook] = useState<TextbookSet>('KNTT');
  const [newPrimarySubject, setNewPrimarySubject] = useState('math10');
  const [newAnnouncement, setNewAnnouncement] = useState(
    '📢 Lịch kiểm tra định kỳ 15 phút đề Đẳng cấu vào tối Thứ Năm hàng tuần.'
  );

  // Tab 1: Edit Existing Classroom Form State
  const [editingClassId, setEditingClassId] = useState<string | null>(null);
  const [editClassName, setEditClassName] = useState('');
  const [editSchoolName, setEditSchoolName] = useState('');
  const [editTextbook, setEditTextbook] = useState<TextbookSet>('KNTT');
  const [editPrimarySubject, setEditPrimarySubject] = useState('math10');
  const [editAnnouncement, setEditAnnouncement] = useState('');


  // Tab 2: Student Roster CRM Filter State
  const [rosterFilter, setRosterFilter] = useState<
    'ALL' | 'EXCELLENT' | 'AT_RISK' | 'UNSUBMITTED'
  >('ALL');
  const [rosterSearch, setRosterSearch] = useState('');
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [reminderAssignmentId, setReminderAssignmentId] = useState<string>('');
  const [resettingStudentId, setResettingStudentId] = useState<string | null>(null);
  const [tempPassModalData, setTempPassModalData] = useState<{
    studentFullName: string;
    username: string;
    temporaryPassword: string;
  } | null>(null);
  const [copiedTempPass, setCopiedTempPass] = useState(false);
  const [studentCodeDrafts, setStudentCodeDrafts] = useState<Record<string, string>>({});
  const [assignedStudentCodes, setAssignedStudentCodes] = useState<Record<string, string>>({});
  const [assigningCodeStudentId, setAssigningCodeStudentId] = useState<string | null>(null);
  const [bulkAssigningCodes, setBulkAssigningCodes] = useState(false);

  const userByIdMap = useMemo(() => {
    const map = new Map<string, (typeof users)[number]>();
    for (const u of users) map.set(u.id, u);
    return map;
  }, [users]);

  const handleAssignStudentCode = async (
    studentUserId: string,
    studentFullName: string,
    mode: 'manual' | 'auto'
  ) => {
    if (!activeClassroom || assigningCodeStudentId) return;
    const manualValue = (studentCodeDrafts[studentUserId] || '').trim().toUpperCase();
    if (mode === 'manual' && !manualValue) {
      addToast('warning', 'Chưa nhập mã số HS', 'Vui lòng nhập MSHS muốn cấp hoặc bấm "Cấp tự động".');
      return;
    }
    setAssigningCodeStudentId(studentUserId);
    try {
      const resp = await fetch(
        `/api/db/classrooms/${encodeURIComponent(activeClassroom.id)}/students/${encodeURIComponent(studentUserId)}/student-code`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...getClientAuthHeaders(),
          },
          body: JSON.stringify({
            schoolStudentCode: mode === 'auto' ? 'AUTO' : manualValue,
          }),
        }
      );
      const data = (await resp.json().catch(() => ({}))) as {
        success?: boolean;
        schoolStudentCode?: string;
        error?: string;
      };
      if (!resp.ok || !data.schoolStudentCode) {
        addToast('error', 'Không thể cấp MSHS', data.error || 'Vui lòng thử lại.');
        return;
      }
      setAssignedStudentCodes((prev) => ({
        ...prev,
        [studentUserId]: data.schoolStudentCode!,
      }));
      setStudentCodeDrafts((prev) => ({
        ...prev,
        [studentUserId]: data.schoolStudentCode!,
      }));
      addToast(
        'success',
        'Đã cấp mã số học sinh',
        `${studentFullName} → MSHS: ${data.schoolStudentCode}`
      );
    } catch {
      addToast('error', 'Lỗi kết nối', 'Không thể kết nối máy chủ để cấp MSHS.');
    } finally {
      setAssigningCodeStudentId(null);
    }
  };

  const handleBulkAssignStudentCodes = async () => {
    if (!activeClassroom || bulkAssigningCodes) return;
    setBulkAssigningCodes(true);
    try {
      const resp = await fetch(
        `/api/db/classrooms/${encodeURIComponent(activeClassroom.id)}/students/bulk-student-codes`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...getClientAuthHeaders(),
          },
        }
      );
      const data = (await resp.json().catch(() => ({}))) as {
        success?: boolean;
        updated?: Array<{ studentUserId: string; schoolStudentCode: string }>;
        error?: string;
      };
      if (!resp.ok || !Array.isArray(data.updated)) {
        addToast('error', 'Không thể cấp mã hàng loạt', data.error || 'Vui lòng thử lại.');
        return;
      }
      if (data.updated.length === 0) {
        addToast('success', 'Cả lớp đã có MSHS', 'Tất cả học sinh trong lớp này đều đã có mã số học sinh.');
        return;
      }
      setAssignedStudentCodes((prev) => {
        const next = { ...prev };
        for (const row of data.updated!) next[row.studentUserId] = row.schoolStudentCode;
        return next;
      });
      addToast(
        'success',
        `Đã cấp MSHS cho ${data.updated.length} học sinh`,
        'Học sinh có thể dùng mã này để kết bạn và tra cứu hồ sơ ngay.'
      );
    } catch {
      addToast('error', 'Lỗi kết nối', 'Không thể cấp mã số học sinh hàng loạt.');
    } finally {
      setBulkAssigningCodes(false);
    }
  };

  const handleResetStudentPassword = async (studentUserId: string, studentFullName: string) => {
    if (!activeClassroom || resettingStudentId) return;
    setResettingStudentId(studentUserId);
    try {
      const resp = await fetch(
        `/api/db/classrooms/${encodeURIComponent(activeClassroom.id)}/students/${encodeURIComponent(studentUserId)}/reset-password`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...getClientAuthHeaders(),
          },
        }
      );
      const data = (await resp.json().catch(() => ({}))) as {
        success?: boolean;
        username?: string;
        temporaryPassword?: string;
        error?: string;
      };
      if (!resp.ok || !data.temporaryPassword) {
        addToast(
          'error',
          'Không thể cấp lại mật khẩu',
          data.error || 'Vui lòng kiểm tra quyền phụ trách lớp hoặc kết nối máy chủ.'
        );
        return;
      }
      setCopiedTempPass(false);
      setTempPassModalData({
        studentFullName,
        username: data.username || studentUserId,
        temporaryPassword: data.temporaryPassword,
      });
      addToast(
        'success',
        'Đã cấp mật khẩu tạm thời mới',
        `Tài khoản ${data.username || studentFullName} đã sẵn sàng bàn giao cho học sinh.`
      );
    } catch {
      addToast(
        'error',
        'Lỗi kết nối máy chủ',
        'Không thể kết nối tới máy chủ để cấp lại mật khẩu học sinh.'
      );
    } finally {
      setResettingStudentId(null);
    }
  };

  const handleCopyTempCredentials = async (textToCopy: string) => {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(textToCopy);
      setCopiedTempPass(true);
      addToast('success', 'Đã sao chép vào bộ nhớ tạm', 'Thầy/Cô có thể gửi trực tiếp cho học sinh.');
    } catch {
      addToast('warning', 'Chưa sao chép tự động được', 'Vui lòng chọn và sao chép mật khẩu trên hộp thoại.');
    }
  };

  // Tab 3: Wayground-style Homework & Isomorphic Assignment Studio State
  const [creatorStage, setCreatorStage] = useState<WaygroundStudioStage | null>(null);
  const [editingAssignmentId, setEditingAssignmentId] = useState<string | null>(null);
  const [showIsomorphicLab, setShowIsomorphicLab] = useState(false);

  // Tab 4 & 5: Gradebook & Analytics Filters
  const [gradebookFilter, setGradebookFilter] = useState<
    'ALL' | 'PENDING' | 'GRADED' | 'FLAGGED'
  >('ALL');
  const [analyticsAssignmentFilter, setAnalyticsAssignmentFilter] = useState<string>('ALL');
  const [asgTitle, setAsgTitle] = useState('');
  const [asgDesc, setAsgDesc] = useState('');
  const [asgSubjectId, setAsgSubjectId] = useState('math10');
  const [asgMode, setAsgMode] = useState<AssignmentDeliveryMode>(
    'ISOMORPHIC_AUTO_EXAM'
  );
  const [asgDuration, setAsgDuration] = useState(45);
  const [asgDueDate, setAsgDueDate] = useState(
    () => new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 16).replace('T', ' ') + ' UTC'
  );
  const [pendingDeleteClassroom, setPendingDeleteClassroom] = useState<{
    id: string;
    className: string;
  } | null>(null);
  const [asgStrictAntiCheat, setAsgStrictAntiCheat] = useState(true);
  const [asgAllowFormula, setAsgAllowFormula] = useState(true);
  const [selectedQuestionIds, setSelectedQuestionIds] = useState<string[]>([]);
  const [uploadedFiles, setUploadedFiles] = useState<UploadedAttachmentFile[]>([]);
  const [rubricList, setRubricList] = useState<GradingRubricCriterion[]>([]);

  // Tab 4: Rubric Grader Drawer State
  const [gradingContext, setGradingContext] = useState<{
    assignmentId: string;
    submission: StudentHomeworkSubmission;
    rubricCriteria: GradingRubricCriterion[];
  } | null>(null);
  const [graderRubricScores, setGraderRubricScores] = useState<Record<string, number>>(
    {}
  );
  const [graderDirectScore, setGraderDirectScore] = useState<number>(8);
  const [graderComment, setGraderComment] = useState('');
  const [graderXpBonus, setGraderXpBonus] = useState(30);

  // Module 6 & 8: 0ms 4-Code Exam Packet Generator (101, 102, 103, 104) & Seed Tester Lab
  const parameterizedQuestions = useMemo(
    () => questions.filter((q) => q.isParameterized),
    [questions]
  );
  const [labQuestionId, setLabQuestionId] = useState<string>(
    parameterizedQuestions[0]?.id || 'q_math10_01'
  );
  const [labSeedSlider, setLabSeedSlider] = useState<number>(1);
  const [fourPackets, setFourPackets] = useState<
    Record<'101' | '102' | '103' | '104', GeneratedQuestionInstance[]> | null
  >(null);
  const [activePacketCode, setActivePacketCode] = useState<'101' | '102' | '103' | '104'>(
    '101'
  );
  const [packetGenMs, setPacketGenMs] = useState<number>(0);
  const [sanityResult, setSanityResult] = useState<SanityCheckResult | null>(null);
  const [sanityBusy, setSanityBusy] = useState<boolean>(false);
  const [printPreviewHtml, setPrintPreviewHtml] = useState<string | null>(null);
  const [printPreviewCode, setPrintPreviewCode] = useState<string>('101');
  const [includePrintAnswerKey, setIncludePrintAnswerKey] = useState<boolean>(true);

  const activeLabQuestion: Question | undefined = useMemo(
    () =>
      parameterizedQuestions.find((q) => q.id === labQuestionId) ||
      parameterizedQuestions[0],
    [parameterizedQuestions, labQuestionId]
  );

  const liveLabInstance: GeneratedQuestionInstance | null = useMemo(() => {
    if (!activeLabQuestion) return null;
    return generateAlgorithmicIsomorphicQuestion(
      activeLabQuestion,
      `TEACHER_LAB_SEED_${labSeedSlider}`
    );
  }, [activeLabQuestion, labSeedSlider]);

  const handleGenerateFourExamCodes = () => {
    const t0 = performance.now();
    const targetPool = parameterizedQuestions.slice(0, 5);
    const packets = generateFourExamPackets(
      targetPool.length > 0 ? targetPool : questions.slice(0, 5),
      `${activeClassroom?.className || 'THPT'}_${Date.now()}`
    );
    const elapsed = Number((performance.now() - t0).toFixed(2));
    setFourPackets(packets);
    setPacketGenMs(elapsed);
    addToast(
      'success',
      '⚡ Đã xuất Bộ 4 Mã Đề (101, 102, 103, 104)!',
      `Hoàn tất nhân bản thuật toán đại số cho 4 mã đề trong ${elapsed}ms.`
    );
  };

  const getExamPacketForPrint = (
    code: '101' | '102' | '103' | '104' = activePacketCode
  ) => {
    if (fourPackets) return fourPackets[code];
    const targetPool = parameterizedQuestions.slice(0, 5);
    const packets = generateFourExamPackets(
      targetPool.length > 0 ? targetPool : questions.slice(0, 5),
      `${activeClassroom?.className || 'THPT'}_${Date.now()}`
    );
    setFourPackets(packets);
    return packets[code];
  };

  const handleOpenA4Preview = (
    code: '101' | '102' | '103' | '104' = activePacketCode,
    withKey: boolean = includePrintAnswerKey
  ) => {
    const packetQuestions = getExamPacketForPrint(code);
    const subjName =
      subjects.find((s) => s.id === activeClassroom?.primarySubjectId)?.name ||
      'Tổng Hợp THPT';
    const html = buildA4ExamPrintHtml({
      schoolName: activeClassroom?.schoolName || 'TRƯỜNG THPT CHUYÊN DEEP LEARNING',
      examTitle: `Đề Kiểm Tra Định Kỳ ${formatClassroomLabel(activeClassroom?.className)}`,
      subjectName: subjName,
      durationMinutes: 45,
      examCode: code,
      includeAnswerKey: withKey,
      questions: packetQuestions,
    });
    setPrintPreviewCode(code);
    setPrintPreviewHtml(html);
  };

  const handlePrintExamA4Now = (
    code: '101' | '102' | '103' | '104' = activePacketCode
  ) => {
    const packetQuestions = getExamPacketForPrint(code);
    const subjName =
      subjects.find((s) => s.id === activeClassroom?.primarySubjectId)?.name ||
      'Tổng Hợp THPT';
    const res = printExamPaperHtml({
      schoolName: activeClassroom?.schoolName || 'TRƯỜNG THPT CHUYÊN DEEP LEARNING',
      examTitle: `Đề Kiểm Tra Định Kỳ ${formatClassroomLabel(activeClassroom?.className)}`,
      subjectName: subjName,
      durationMinutes: 45,
      examCode: code,
      includeAnswerKey: includePrintAnswerKey,
      questions: packetQuestions,
    });
    if (res.success) {
      addToast(
        'success',
        `🖨️ Đang mở trình in A4 Chuẩn GD&ĐT (Mã đề ${code})`,
        'Đề thi đã định dạng sẵn khung điểm, Số báo danh và Phiếu tô trắc nghiệm OMR.'
      );
    } else {
      handleOpenA4Preview(code, includePrintAnswerKey);
    }
  };

  const handleTeacherSanityCheck = async () => {
    if (!activeLabQuestion || !liveLabInstance) return;
    setSanityBusy(true);
    const ans =
      liveLabInstance.expectedNumericAnswer ??
      liveLabInstance.correctOptionLabel ??
      'Đúng/Sai';
    const subjName =
      subjects.find((s) => s.id === activeLabQuestion.subjectId)?.name || 'THPT';
    const res = await quickSanityCheckQuestionWithGemini(
      liveLabInstance.renderedContent,
      ans,
      subjName
    );
    setSanityResult(res);
    setSanityBusy(false);
    addToast(
      res.passed ? 'success' : 'warning',
      `🔍 Kết quả soi đề: ${res.scoreScale10}/10`,
      res.quickSummary
    );
  };

  // Guard if not logged in
  if (!currentUser) {
    return (
      <div className="max-w-3xl mx-auto px-6 py-16">
        <UiverseSpotlightBentoCard spotlightColor="rgba(249, 115, 22, 0.14)">
          <div className="text-center space-y-5 py-6">
            <span className="font-mono text-xs font-bold text-[#F97316] dark:text-[#FB923C]">
              CỔNG GIÁO VIÊN & QUẢN LÝ LỚP HỌC (TEACHER LMS)
            </span>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1C1917] dark:text-[#F4F4F5]">
              Đăng Nhập Hoặc Đăng Ký Tài Khoản Giáo Viên THPT
            </h1>
            <p className="text-xs sm:text-sm text-[#57534E] dark:text-[#A1A1AA] max-w-xl mx-auto leading-relaxed">
              Không gian dành cho Giáo viên khởi tạo Lớp học Cấp 3 (THPT), cấp mã mời học sinh,
              upload phiếu bài tập, giao Đề Đẳng cấu (hệ thống khảo thí đồng cấu triệt tiêu hành vi sao chép kết quả thông qua tham số hóa cá nhân) và chấm điểm theo thang Rubric.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
              <UiverseMagicButton size="lg" onClick={() => setRoute('auth')}>
                👩‍🏫 Đăng Nhập / Đăng Ký Giáo Viên Ngay
              </UiverseMagicButton>
            </div>
          </div>
        </UiverseSpotlightBentoCard>
      </div>
    );
  }

  // Strict RBAC Guard: Students cannot view or execute Teacher LMS management controls
  if (currentUser.role === 'STUDENT') {
    return (
      <div className="max-w-3xl mx-auto px-6 py-16">
        <UiverseSpotlightBentoCard spotlightColor="rgba(225, 29, 72, 0.12)">
          <div className="text-center space-y-5 py-8">
            <span className="px-3 py-1 rounded-lg bg-[#FFF1F2] dark:bg-rose-950/50 border border-[#FECDD3] dark:border-rose-800 text-xs font-mono font-bold text-[#BE123C] dark:text-[#FDA4AF]">
              🛡️ HẠN CHẾ QUYỀN TRUY CẬP (ROLE-BASED ACCESS CONTROL)
            </span>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1C1917] dark:text-[#F4F4F5]">
              Khu vực giáo viên
            </h1>
            <p className="text-xs sm:text-sm text-[#57534E] dark:text-[#A1A1AA] max-w-xl mx-auto leading-relaxed">
              Tài khoản của bạn đang định danh là{' '}
              <strong className="text-[#1C1917] dark:text-[#F4F4F5]">
                Học Sinh ({currentUser.className})
              </strong>
              . Để tham gia lớp học bằng Mã mời (Invite Code) và nộp bài tập về nhà, vui lòng
              truy cập khu vực <strong>Không Gian Học (Dashboard)</strong>.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <UiverseMagicButton onClick={() => setRoute('dashboard')}>
                ← Về Bàn Học Của Tôi
              </UiverseMagicButton>
              <UiverseNeoBrutalButton
                accent="indigo"
                onClick={() => setRoute('auth')}
              >
                Nộp Hồ Sơ Giáo Viên
              </UiverseNeoBrutalButton>
            </div>
          </div>
        </UiverseSpotlightBentoCard>
      </div>
    );
  }

  // Strict Verification Guard: Unverified Teacher accounts cannot execute LMS controls
  if (currentUser.role === 'TEACHER' && !isTeacherVerifiedStatus(currentUser.teacherStatus)) {
    const myApplication = teacherApplications.find(
      (a) =>
        a.teacherUserId === currentUser.id ||
        a.email.toLowerCase() === currentUser.email.toLowerCase()
    );
    return (
      <PendingTeacherVerificationCard
        currentUser={currentUser}
        application={myApplication}
        onResubmit={resubmitTeacherProofImage}
        onNavigateLearn={() => setRoute('learn')}
        onNavigateFeedback={() => setRoute('feedback')}
      />
    );
  }

  // ============================================================================
  // TEACHER LMS SUITE — 5 TABS
  // ============================================================================
  const filteredRoster = (activeClassroom?.students || []).filter((st) => {
    const linkedUser = userByIdMap.get(st.userId);
    const effectiveStudentCode = assignedStudentCodes[st.userId] || linkedUser?.schoolStudentCode || '';
    const effectiveFriendCode = linkedUser?.friendCode || '';
    if (
      rosterSearch.trim() &&
      !st.fullName.toLowerCase().includes(rosterSearch.toLowerCase()) &&
      !st.email.toLowerCase().includes(rosterSearch.toLowerCase()) &&
      !effectiveStudentCode.toLowerCase().includes(rosterSearch.toLowerCase()) &&
      !effectiveFriendCode.toLowerCase().includes(rosterSearch.toLowerCase())
    ) {
      return false;
    }
    if (rosterFilter === 'EXCELLENT') return st.rosterStatus === 'EXCELLENT';
    if (rosterFilter === 'AT_RISK') return st.rosterStatus === 'AT_RISK';
    if (rosterFilter === 'UNSUBMITTED')
      return st.assignmentsSubmitted < st.assignmentsTotal;
    return true;
  });

  const formatClassroomNameForTrack = (currentName: string, track: 'A' | 'B'): string => {
    const trackLabel = track === 'A' ? 'Khối A (Tự nhiên)' : 'Khối B (Xã hội)';
    const trimmed = currentName.trim();
    if (!trimmed || trimmed === 'THPT-A2 — Tổ hợp Toán - Hóa - Sinh') {
      return track === 'A' ? '10A1 — Khối A (Tự nhiên)' : '10B1 — Khối B (Xã hội)';
    }
    let prefix = trimmed.split(/\s+—\s+/)[0].trim();
    if (prefix === '10A1' && track === 'B') prefix = '10B1';
    else if (prefix === '10B1' && track === 'A') prefix = '10A1';
    return `${prefix} — ${trackLabel}`;
  };

  const handleSelectNewClassTrack = (track: 'A' | 'B') => {
    setNewClassTrack(track);
    setNewClassName((prev) => formatClassroomNameForTrack(prev, track));
    if (track === 'B' && newPrimarySubject === 'math10') {
      setNewPrimarySubject('lit10');
    } else if (track === 'A' && newPrimarySubject === 'lit10') {
      setNewPrimarySubject('math10');
    }
  };

  const handleCreateClassroomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newClassName.trim()) return;
    const created = teacherCreateClassroom({
      className: newClassName,
      schoolName: newSchoolName,
      textbookSet: newTextbook,
      primarySubjectId: newPrimarySubject,
      announcementBanner: newAnnouncement,
    });
    if (created) {
      setSelectedClassId(created.id);
    }
  };

  const publishingRef = useRef(false);

  const openWaygroundStudio = (initialStage: WaygroundStudioStage = 'start') => {
    publishingRef.current = false;
    setEditingAssignmentId(null);
    setAsgTitle('');
    setAsgDesc('');
    setSelectedQuestionIds([]);
    setUploadedFiles([]);
    setRubricList([]);
    setAsgDuration(45);
    setActiveTab('assignments');
    setCreatorStage(initialStage);
  };

  const openEditAssignmentInStudio = (asg: ClassroomAssignment) => {
    publishingRef.current = false;
    setEditingAssignmentId(asg.id);
    setAsgTitle(asg.title);
    setAsgDesc(asg.description);
    setAsgSubjectId(asg.subjectId);
    setAsgMode(asg.deliveryMode);
    setAsgDuration(asg.durationMinutes);
    setAsgDueDate(asg.dueDate);
    setAsgStrictAntiCheat(asg.strictAntiCheat);
    setAsgAllowFormula(asg.allowFormulaSheet);
    setSelectedQuestionIds(asg.questionIds);
    setUploadedFiles(asg.attachments);
    setRubricList(asg.rubricCriteria);
    setActiveTab('assignments');
    setCreatorStage('editor');
  };

  const handlePublishAssignment = () => {
    if (!activeClassroom || publishingRef.current) return;
    if (!asgTitle.trim()) {
      addToast('warning', 'Thiếu tên bài tập', 'Vui lòng nhập tiêu đề bài tập trước khi xuất bản.');
      return;
    }
    publishingRef.current = true;
    const payload = {
      title: asgTitle,
      description: asgDesc,
      subjectId: asgSubjectId,
      chapterNumber: 1,
      deliveryMode: asgMode,
      durationMinutes: asgDuration,
      dueDate: asgDueDate,
      strictAntiCheat: asgStrictAntiCheat,
      allowFormulaSheet: asgAllowFormula,
      questionIds: selectedQuestionIds,
      attachments: uploadedFiles,
      rubricCriteria: rubricList,
    };
    if (editingAssignmentId) {
      teacherUpdateAssignment(activeClassroom.id, editingAssignmentId, payload);
      setEditingAssignmentId(null);
    } else {
      teacherCreateAssignment(activeClassroom.id, payload);
    }
    setCreatorStage(null);
  };

  const openGraderDrawer = (
    assignmentId: string,
    submission: StudentHomeworkSubmission,
    rubricCriteria: GradingRubricCriterion[]
  ) => {
    const initialScores: Record<string, number> = {};
    rubricCriteria.forEach((r) => {
      initialScores[r.id] =
        submission.rubricScores?.[r.id] ?? Number((r.maxPoints * 0.9).toFixed(1));
    });
    setGraderRubricScores(initialScores);
    const fallbackDirect =
      submission.finalScoreScale10 ?? submission.autoGradedScore10 ?? 9;
    setGraderDirectScore(
      Math.max(0, Math.min(10, Number(Number(fallbackDirect).toFixed(2))))
    );
    setGraderComment(
      submission.teacherFeedbackComment ||
        'Lời giải trình bày rõ ràng, biến đổi công thức đúng chuẩn SGK Cấp THPT.'
    );
    setGraderXpBonus(submission.xpBonusAwarded || 40);
    setGradingContext({ assignmentId, submission, rubricCriteria });
  };

  const totalRubricCalculatedScore = useMemo(() => {
    if (!gradingContext) return 9.0;
    if (gradingContext.rubricCriteria.length === 0) {
      return Math.max(0, Math.min(10, Number(Number(graderDirectScore || 0).toFixed(2))));
    }
    const sum = Object.values(graderRubricScores).reduce((a, b) => a + b, 0);
    return Math.min(10, Number(sum.toFixed(1)));
  }, [gradingContext, graderRubricScores, graderDirectScore]);

  const isActiveClassroomArchived = Boolean(
    (activeClassroom as { isArchived?: boolean } | null)?.isArchived
  );

  return (
    <div className="teacher-workspace max-w-[1440px] mx-auto px-4 sm:px-6 py-5 space-y-5">
      {isActiveClassroomArchived && (
        <div
          role="status"
          className="p-3.5 sm:p-4 rounded-2xl bg-[#FFFBEB] dark:bg-amber-950/45 border border-[#FDE68A] dark:border-amber-700/60 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm font-bold text-[#B45309] dark:text-[#FBBF24] shadow-xs"
        >
          <span>📦 Lớp học này thuộc năm học cũ (Chế độ Lưu trữ Chỉ đọc).</span>
          <span className="text-[11px] font-normal text-[#92400E] dark:text-[#FDE68A]">
            Sổ điểm và lịch sử bài nộp vẫn được giữ nguyên để tra cứu &amp; xuất CSV.
          </span>
        </div>
      )}

      {/* Top Educator Header */}
      <UiverseSpotlightBentoCard className="teacher-header" spotlightColor="rgba(5, 150, 105, 0.1)">
        <div className="teacher-heading-row">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <FptBrandBadge label="GIÁO VIÊN" compact />
              <span className="text-xs text-[#57534E] dark:text-[#A1A1AA]">{currentUser.fullName}</span>
            </div>
            <h1 className="font-display text-xl font-extrabold text-[#1C1917] dark:text-[#F4F4F5]">
              {{
                requests: 'Yêu cầu vào lớp',
                classrooms: 'Quản lý lớp học',
                roster: 'Quản lý học sinh',
                assignments: 'Quản lý bài tập',
                gradebook: 'Chấm bài & Rubric',
                analytics: 'Thống kê điểm số',
              }[activeTab]}
            </h1>
          </div>
          <UiverseMagicButton variant="emerald" size="sm" onClick={() => openWaygroundStudio('start')}>
            + Giao bài
          </UiverseMagicButton>
        </div>

        {/* Class Selector Strip */}
        <div className="teacher-class-strip">
          <label htmlFor="teacher-class" className="text-xs font-bold text-[#57534E] dark:text-[#A1A1AA]">Lớp</label>
          <select
            id="teacher-class"
            aria-label="Chọn lớp học đang phụ trách"
            value={activeClassroom?.id || ''}
            onChange={(e) => setSelectedClassId(e.target.value)}
            className="teacher-class-select rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#D8D0C5] dark:border-[#3F3F46] px-3 py-2.5 text-sm font-semibold text-[#1C1917] dark:text-[#F4F4F5]"
          >
            {myClassrooms.map((cls) => <option key={cls.id} value={cls.id}>{cls.className}</option>)}
          </select>
          {activeClassroom && (
            <div className="teacher-invite text-xs text-[#57534E] dark:text-[#A1A1AA]">
              <span>Mã mời <strong className="font-mono text-[#C2410C] dark:text-[#FDBA74] select-all">{activeClassroom.inviteCode}</strong></span>
              <button type="button" onClick={handleCopyInviteCode} aria-label="Sao chép mã mời lớp" className="teacher-copy rounded-lg border border-[#D8D0C5] dark:border-[#3F3F46] font-semibold text-[#1C1917] dark:text-[#F4F4F5] hover:bg-[#FFEDD5] dark:hover:bg-[#3F3F46]">Sao chép</button>
            </div>
          )}
        </div>

        {/* In-page sub-navigation for mobile/tablet teachers and Super Admin preview */}
        <nav
          aria-label="Khu vực làm việc giáo viên"
          className={currentUser.role === 'SUPER_ADMIN' ? 'teacher-tabs' : 'teacher-tabs lg:hidden'}
        >
          <div className="flex items-center gap-2 pb-1">
            {(
              [
                ['requests', 'Yêu cầu vào lớp'],
                ['classrooms', 'Quản lý lớp học'],
                ['roster', 'Quản lý học sinh'],
                ['assignments', 'Quản lý bài tập'],
                ['gradebook', 'Chấm bài & Rubric'],
                ['analytics', 'Thống kê điểm số'],
              ] as const
            ).map(([tabKey, label]) => {
              const isCurrent = activeTab === tabKey;
              return (
                <button
                  key={tabKey}
                  type="button"
                  onClick={() => setActiveTab(tabKey)}
                  aria-current={isCurrent ? 'page' : undefined}
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                    isCurrent
                      ? 'bg-[#059669] text-white border-[#059669] shadow-sm'
                      : 'bg-[#FAF7F2] dark:bg-[#202024] text-[#57534E] dark:text-[#D4D4D8] border-[#E6E0D4] dark:border-[#3F3F46] hover:bg-[#ECFDF5] dark:hover:bg-[#059669]/15'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </nav>

      </UiverseSpotlightBentoCard>

      <JoinRequestsPanel active={activeTab === 'requests'} onOpen={() => setActiveTab('requests')} />
      <LabReportsPanel />
      {activeTab === 'classrooms' && activeClassroom && <TeacherFlashcardsPanel key={activeClassroom.id} classroom={activeClassroom} />}

      {/* Active Classroom Invite Ticket */}
      {activeClassroom && (
        <>
          {/* Teacher Operations Summary Strip */}
          {activeTab === 'classrooms' && (() => {
            const pendingReviewCount = activeClassroom.assignments.reduce(
              (acc, asg) =>
                acc +
                asg.submissions.filter(
                  (sub) => sub.gradingStatus === 'PENDING_TEACHER_REVIEW'
                ).length,
              0
            );
            const atRiskCount = activeClassroom.students.filter(
              (stu) => stu.rosterStatus === 'AT_RISK'
            ).length;
            const totalAssignments = activeClassroom.assignments.length;

            return (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h2 className="font-mono text-xs font-extrabold uppercase tracking-wider text-[#57534E] dark:text-[#A1A1AA]">
                    Cần chú ý
                  </h2>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <button
                    type="button"
                    onClick={() => setActiveTab('gradebook')}
                    className="text-left p-4 rounded-2xl bg-[#FFFDF9] dark:bg-[#18181B] border border-[#E6E0D4] dark:border-[#27272A] hover:border-[#F97316] dark:hover:border-[#FB923C] transition-all cursor-pointer group"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[11px] font-bold text-[#F97316] dark:text-[#FB923C]">
                        CHỜ CHẤM RUBRIC
                      </span>
                      <span className="text-xs font-semibold text-[#57534E] dark:text-[#A1A1AA] group-hover:text-[#F97316] dark:group-hover:text-[#FB923C]">
                        Mở sổ chấm →
                      </span>
                    </div>
                    <div className="font-mono text-2xl font-extrabold text-[#1C1917] dark:text-[#F4F4F5] mt-1.5 tabular-nums">
                      {pendingReviewCount} bài nộp
                    </div>
                    <p className="text-xs text-[#57534E] dark:text-[#A1A1AA] mt-0.5">
                      Bài tập tự luận & ảnh chụp cần duyệt điểm
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setRosterFilter('AT_RISK');
                      setActiveTab('roster');
                    }}
                    className="text-left p-4 rounded-2xl bg-[#FFFDF9] dark:bg-[#18181B] border border-[#E6E0D4] dark:border-[#27272A] hover:border-[#D97706] dark:hover:border-[#FBBF24] transition-all cursor-pointer group"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[11px] font-bold text-[#B45309] dark:text-[#FBBF24]">
                        HỌC SINH CẦN KÈM CẶP
                      </span>
                      <span className="text-xs font-semibold text-[#57534E] dark:text-[#A1A1AA] group-hover:text-[#B45309] dark:group-hover:text-[#FBBF24]">
                        Lọc danh sách →
                      </span>
                    </div>
                    <div className="font-mono text-2xl font-extrabold text-[#1C1917] dark:text-[#F4F4F5] mt-1.5 tabular-nums">
                      {atRiskCount} học sinh
                    </div>
                    <p className="text-xs text-[#57534E] dark:text-[#A1A1AA] mt-0.5">
                      Cảnh báo học lực / Trust Score cần hỗ trợ sớm
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab('assignments')}
                    className="text-left p-4 rounded-2xl bg-[#FFFDF9] dark:bg-[#18181B] border border-[#E6E0D4] dark:border-[#27272A] hover:border-[#059669] dark:hover:border-[#34D399] transition-all cursor-pointer group"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[11px] font-bold text-[#059669] dark:text-[#34D399]">
                        ĐỀ & BÀI TẬP ĐÃ GIAO
                      </span>
                      <span className="text-xs font-semibold text-[#57534E] dark:text-[#A1A1AA] group-hover:text-[#059669] dark:group-hover:text-[#34D399]">
                        Quản lý đề →
                      </span>
                    </div>
                    <div className="font-mono text-2xl font-extrabold text-[#1C1917] dark:text-[#F4F4F5] mt-1.5 tabular-nums">
                      {totalAssignments} chuyên đề
                    </div>
                    <p className="text-xs text-[#57534E] dark:text-[#A1A1AA] mt-0.5">
                      Bộ đề đẳng cấu & phiếu bài tập đang phát hành
                    </p>
                  </button>
                </div>
              </div>
            );
          })()}
        </>
      )}

      {/* ============================================================================
          TAB 1: CLASSROOMS OVERVIEW & CREATE NEW CLASSROOM
          ============================================================================ */}
      {activeTab === 'classrooms' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left 7 Columns: List of Classrooms */}
          <div className="lg:col-span-7 space-y-4">
            <h2 className="font-display text-lg font-extrabold text-[#1C1917] dark:text-[#F4F4F5]">
              Lớp phụ trách ({myClassrooms.length})
            </h2>
            {myClassrooms.length === 0 ? (
              <UiverseEmptyState
                compact
                emoji="🏫"
                title="Bạn chưa phụ trách lớp học nào"
                description="Hãy dùng biểu mẫu Tạo Lớp Học Mới bên cạnh để khởi tạo lớp học và phát hành mã mời cho học sinh."
              />
            ) : (
              myClassrooms.map((cls) => {
                const isSelected = cls.id === activeClassroom?.id;
                const isEditingCls = editingClassId === cls.id;
                return (
                  <div
                    key={cls.id}
                    className={`p-5 rounded-2xl border transition-all space-y-3 ${
                      isSelected
                        ? 'bg-[#FFFDF9] dark:bg-[#18181B] border-2 border-[#F97316] dark:border-[#FB923C] shadow-md'
                        : 'bg-[#FFFDF9] dark:bg-[#18181B] border border-[#E6E0D4] dark:border-[#27272A]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <span className="font-mono text-xs font-extrabold text-[#F97316] dark:text-[#FB923C]">
                          MÃ LỚP: {cls.inviteCode} · BỘ SÁCH: {cls.textbookSet} ·{' '}
                          Chờ giáo viên duyệt · Chờ duyệt ({cls.pendingJoinStudentIds?.length || 0})
                        </span>
                        <h3 className="font-display text-lg font-extrabold text-[#1C1917] dark:text-[#F4F4F5] flex flex-wrap items-center gap-2">
                          <span>{cls.className}</span>
                          {cls.isArchived && (
                            <span className="px-2 py-0.5 rounded-md bg-slate-200 dark:bg-slate-800 text-[10px] font-mono font-bold text-slate-700 dark:text-slate-300">
                              Chỉ đọc · Lớp lưu trữ
                            </span>
                          )}
                          {!isHomeroomOwnerFor(cls) && (
                            <span className="px-2 py-0.5 rounded-md bg-sky-100 dark:bg-sky-950/50 text-[10px] font-mono font-bold text-sky-800 dark:text-sky-300">
                              Giáo viên bộ môn
                            </span>
                          )}
                        </h3>
                        <p className="text-xs text-[#57534E] dark:text-[#A1A1AA]">{cls.schoolName}</p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <UiverseNeoBrutalButton
                          accent="cyan"
                          size="sm"
                          onClick={() => {
                            setSelectedClassId(cls.id);
                            setActiveTab('roster');
                          }}
                        >
                          👥 Quản Lý {cls.students.length} Học Sinh
                        </UiverseNeoBrutalButton>
                        <UiverseMagicButton
                          variant="emerald"
                          size="sm"
                          onClick={() => {
                            setSelectedClassId(cls.id);
                            openWaygroundStudio('start');
                          }}
                        >
                          📤 Giao Bài Tập
                        </UiverseMagicButton>
                      </div>
                    </div>

                    <div className="p-3 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A] text-xs text-[#3F3B36] dark:text-[#D4D4D8]">
                      {cls.announcementBanner}
                    </div>

                    {isHomeroomOwnerFor(cls) && (!cls.isArchived || currentUser?.role === 'SUPER_ADMIN') && (
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            if (isEditingCls) {
                              setEditingClassId(null);
                              return;
                            }
                            setEditingClassId(cls.id);
                            setEditClassName(cls.className);
                            setEditSchoolName(cls.schoolName);
                            setEditTextbook(cls.textbookSet);
                            setEditPrimarySubject(cls.primarySubjectId);
                            setEditAnnouncement(cls.announcementBanner);

                          }}
                          className="px-3 py-1.5 rounded-lg border border-[#D8D0C5] dark:border-[#3F3F46] bg-[#FAF7F2] dark:bg-[#202024] text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5] hover:border-[#F97316] cursor-pointer"
                        >
                          {isEditingCls ? 'Đóng form sửa' : '✏️ Sửa lớp'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            teacherUpdateClassroom(cls.id, { regenerateInviteCode: true })
                          }
                          className="px-3 py-1.5 rounded-lg border border-[#D8D0C5] dark:border-[#3F3F46] bg-[#FAF7F2] dark:bg-[#202024] text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5] hover:border-[#F97316] cursor-pointer"
                        >
                          🔄 Đổi mã mời
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setPendingDeleteClassroom({ id: cls.id, className: cls.className })
                          }
                          className="px-3 py-1.5 rounded-lg border border-[#FECDD3] dark:border-rose-800 bg-[#FFF1F2] dark:bg-rose-950/40 text-xs font-bold text-[#BE123C] dark:text-[#FB7185] cursor-pointer"
                        >
                          🗑️ Xóa lớp
                        </button>
                      </div>
                    )}

                    {isEditingCls && (
                      <div className="p-4 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#F97316]/40 space-y-3">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div className="space-y-1.5">
                            <UiverseFloatingInput
                              label="Tên lớp"
                              value={editClassName}
                              onChange={(e) => setEditClassName(e.target.value)}
                            />
                            <div className="flex flex-wrap gap-1.5">
                              <button
                                type="button"
                                onClick={() => setEditClassName((prev) => formatClassroomNameForTrack(prev, 'A'))}
                                className="rounded-lg border border-emerald-300 dark:border-emerald-800 px-2 py-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 cursor-pointer"
                              >
                                Gắn Khối A (Tự nhiên)
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditClassName((prev) => formatClassroomNameForTrack(prev, 'B'))}
                                className="rounded-lg border border-amber-300 dark:border-amber-800 px-2 py-1 text-[11px] font-semibold text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/30 cursor-pointer"
                              >
                                Gắn Khối B (Xã hội)
                              </button>
                            </div>
                          </div>
                          <UiverseFloatingInput
                            label="Tên trường"
                            value={editSchoolName}
                            onChange={(e) => setEditSchoolName(e.target.value)}
                          />
                          <select
                            aria-label="Sửa bộ sách giáo khoa"
                            value={editTextbook}
                            onChange={(e) => setEditTextbook(e.target.value as TextbookSet)}
                            className="rounded-xl bg-[#FFFDF9] dark:bg-[#18181B] border border-[#D8D0C5] dark:border-[#3F3F46] px-3 py-2 text-xs font-semibold"
                          >
                            <option value="KNTT">Kết nối tri thức (KNTT)</option>
                          </select>
                          <select
                            aria-label="Sửa môn học trọng tâm"
                            value={editPrimarySubject}
                            onChange={(e) => setEditPrimarySubject(e.target.value)}
                            className="rounded-xl bg-[#FFFDF9] dark:bg-[#18181B] border border-[#D8D0C5] dark:border-[#3F3F46] px-3 py-2 text-xs font-semibold"
                          >
                            {subjects.map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.name}
                              </option>
                            ))}
                          </select>
                        </div>
                        <UiverseFloatingInput
                          label="Thông báo bảng tin lớp"
                          value={editAnnouncement}
                          onChange={(e) => setEditAnnouncement(e.target.value)}
                        />
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingClassId(null)}
                            className="px-3 py-1.5 rounded-lg border border-[#D8D0C5] dark:border-[#3F3F46] text-xs font-semibold cursor-pointer"
                          >
                            Hủy
                          </button>
                          <UiverseMagicButton
                            variant="emerald"
                            size="sm"
                            onClick={() => {
                              teacherUpdateClassroom(cls.id, {
                                className: editClassName,
                                schoolName: editSchoolName,
                                textbookSet: editTextbook,
                                primarySubjectId: editPrimarySubject,
                                announcementBanner: editAnnouncement,
                                autoApproveJoinRequests: false,
                              });
                              setEditingClassId(null);
                            }}
                          >
                            Lưu thay đổi lớp
                          </UiverseMagicButton>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Right 5 Columns: Create New Classroom Form */}
          <UiverseSpotlightBentoCard className="lg:col-span-5 space-y-4">
            <span className="font-mono text-xs font-bold text-[#059669] dark:text-[#34D399]">
              CREATE NEW HIGH SCHOOL (THPT) CLASSROOM
            </span>
            <h2 className="font-display text-xl font-extrabold text-[#1C1917] dark:text-[#F4F4F5]">
              ➕ Tạo Lớp Học Mới & Phát Hành Mã Mời
            </h2>

            <form onSubmit={handleCreateClassroomSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <span className="text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5] block">
                  Phân khối / Ban học
                </span>
                <div className="grid grid-cols-2 gap-2" role="group" aria-label="Chọn khối lớp">
                  <button
                    type="button"
                    aria-pressed={newClassTrack === 'A'}
                    onClick={() => handleSelectNewClassTrack('A')}
                    className={`rounded-xl border px-3 py-2 text-xs font-bold transition-colors cursor-pointer ${
                      newClassTrack === 'A'
                        ? 'border-emerald-600 bg-emerald-600 text-white'
                        : 'border-[#D8D0C5] dark:border-[#3F3F46] bg-[#FAF7F2] dark:bg-[#202024] text-[#1C1917] dark:text-[#F4F4F5]'
                    }`}
                  >
                    Khối A — Tự nhiên
                  </button>
                  <button
                    type="button"
                    aria-pressed={newClassTrack === 'B'}
                    onClick={() => handleSelectNewClassTrack('B')}
                    className={`rounded-xl border px-3 py-2 text-xs font-bold transition-colors cursor-pointer ${
                      newClassTrack === 'B'
                        ? 'border-amber-600 bg-amber-600 text-white'
                        : 'border-[#D8D0C5] dark:border-[#3F3F46] bg-[#FAF7F2] dark:bg-[#202024] text-[#1C1917] dark:text-[#F4F4F5]'
                    }`}
                  >
                    Khối B — Xã hội
                  </button>
                </div>
              </div>
              <UiverseFloatingInput
                label="Tên Lớp Học (VD: 10A1 — Khối A (Tự nhiên), 10B1 — Khối B (Xã hội))"
                value={newClassName}
                onChange={(e) => setNewClassName(e.target.value)}
              />
              <UiverseFloatingInput
                label="Tên Trường THPT"
                value={newSchoolName}
                onChange={(e) => setNewSchoolName(e.target.value)}
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="min-w-0">
                  <label
                    id="new-classroom-textbook-label"
                    htmlFor="new-classroom-textbook"
                    className="text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5] block mb-1.5"
                  >
                    Bộ Sách Giáo Khoa
                  </label>
                  <UiverseCustomDropdown
                    id="new-classroom-textbook"
                    ariaLabel="Chọn bộ sách giáo khoa cho lớp mới"
                    ariaLabelledBy="new-classroom-textbook-label"
                    value={newTextbook}
                    onChange={(val) => setNewTextbook(val as TextbookSet)}
                    options={[
                      {
                        value: 'KNTT',
                        label: 'Kết nối tri thức (KNTT)',
                        icon: <BookMarked className="w-4 h-4" />,
                      },
                    ]}
                  />
                </div>
                <div className="min-w-0">
                  <label
                    id="new-classroom-subject-label"
                    htmlFor="new-classroom-subject"
                    className="text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5] block mb-1.5"
                  >
                    Môn Học Trọng Tâm
                  </label>
                  <UiverseCustomDropdown
                    id="new-classroom-subject"
                    ariaLabel="Chọn môn học trọng tâm cho lớp mới"
                    ariaLabelledBy="new-classroom-subject-label"
                    value={newPrimarySubject}
                    onChange={setNewPrimarySubject}
                    options={subjects.map((s) => ({
                      value: s.id,
                      label: s.name,
                      icon: getSubjectDropdownIcon(s.baseCode),
                    }))}
                  />
                </div>
              </div>
              <UiverseFloatingInput
                label="Thông báo Bảng tin Lớp học"
                value={newAnnouncement}
                onChange={(e) => setNewAnnouncement(e.target.value)}
              />
              <UiverseMagicButton type="submit" variant="emerald" className="w-full">
                🚀 Khởi Tạo Lớp Học & Sinh Mã Mời Tự Động
              </UiverseMagicButton>
            </form>
          </UiverseSpotlightBentoCard>
        </div>
      )}

      {activeTab !== 'classrooms' && !activeClassroom && (
        <UiverseEmptyState
          emoji="🏫"
          title="Chưa có lớp học nào được chọn"
          description="Thầy/Cô hãy tạo lớp học đầu tiên tại tab Quản lý lớp để quản lý học sinh, giao bài tập và chấm điểm."
          actionLabel="➕ Về Tab Quản lý lớp"
          onAction={() => setActiveTab('classrooms')}
        />
      )}

      {/* ============================================================================
          TAB 2: STUDENT ROSTER CRM & PEDAGOGICAL ACTIONS
          ============================================================================ */}
      {activeTab === 'roster' && activeClassroom && (
        <div className="teacher-roster space-y-4">
          {/* Pending Join Requests Approval Card */}
          {(activeClassroom.pendingJoinStudentIds?.length || 0) > 0 && (
            <UiverseSpotlightBentoCard className="space-y-3" spotlightColor="rgba(217, 119, 6, 0.14)">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-sm font-extrabold text-[#B45309] dark:text-[#FBBF24]">
                  ⏳ Học sinh đang chờ duyệt vào lớp ({activeClassroom.pendingJoinStudentIds.length})
                </h3>
              </div>
              <div className="space-y-2">
                {activeClassroom.pendingJoinStudentIds.map((studentId) => {
                  const candidate = users.find((u) => u.id === studentId);
                  return (
                    <div
                      key={studentId}
                      className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#FDE68A] dark:border-amber-700/50"
                    >
                      <div className="text-xs">
                        <strong className="text-[#1C1917] dark:text-[#F4F4F5]">
                          {candidate?.fullName || studentId}
                        </strong>{' '}
                        <span className="font-mono text-[#57534E] dark:text-[#A1A1AA]">
                          ({candidate?.email || 'Học sinh đã nhập mã mời'})
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <UiverseMagicButton
                          variant="emerald"
                          size="sm"
                          onClick={() =>
                            teacherResolveJoinRequest(activeClassroom.id, studentId, 'APPROVE')
                          }
                        >
                          ✅ Duyệt vào lớp
                        </UiverseMagicButton>
                        <button
                          type="button"
                          onClick={() =>
                            teacherResolveJoinRequest(activeClassroom.id, studentId, 'REJECT')
                          }
                          className="px-3 py-1.5 rounded-lg border border-[#FECDD3] dark:border-rose-800 bg-[#FFF1F2] dark:bg-rose-950/40 text-xs font-bold text-[#BE123C] dark:text-[#FB7185] cursor-pointer"
                        >
                          Từ chối
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </UiverseSpotlightBentoCard>
          )}

          {/* Add Student + Filter Bar */}
          <UiverseSpotlightBentoCard className="teacher-roster-toolbar space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-extrabold text-[#1C1917] dark:text-[#F4F4F5]">
                  Học sinh <span className="text-sm font-medium text-[#57534E] dark:text-[#A1A1AA]">({filteredRoster.length})</span>
                </h2>
                <p className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
                  Theo dõi tiến độ, điểm và hỗ trợ học sinh.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {(['ALL', 'EXCELLENT', 'AT_RISK', 'UNSUBMITTED'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setRosterFilter(f)}
                    className={`px-3 py-1.5 rounded-xl font-mono text-xs font-bold border cursor-pointer ${
                      rosterFilter === f
                        ? 'bg-[#F97316] text-white border-[#F97316]'
                        : 'bg-[#FAF7F2] dark:bg-[#202024] text-[#57534E] dark:text-[#A1A1AA] border-[#D8D0C5] dark:border-[#3F3F46]'
                    }`}
                  >
                    {f === 'ALL'
                      ? 'Tất cả'
                      : f === 'EXCELLENT'
                      ? 'Xuất sắc'
                      : f === 'AT_RISK'
                      ? 'Cần hỗ trợ'
                      : 'Chưa nộp đủ'}
                  </button>
                ))}
              </div>
            </div>

            {/* Invite Code & Admission Info Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#E6E0D4] dark:border-[#27272A]">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-mono font-bold text-[#047857] dark:text-[#34D399]">
                  Mã mời lớp: {activeClassroom.inviteCode}
                </span>
                <button
                  type="button"
                  onClick={() => void handleCopyInviteCode()}
                  className="px-2.5 py-1 rounded-lg border border-[#D8D0C5] dark:border-[#3F3F46] bg-[#FAF7F2] dark:bg-[#202024] font-semibold cursor-pointer"
                >
                  📋 Sao chép mã
                </button>
                <span className="text-[#57534E] dark:text-[#A1A1AA]">
                  · Yêu cầu chờ duyệt: <strong>{activeClassroom.pendingJoinStudentIds?.length || 0}</strong>
                </span>
                {isArchivedReadOnly && (
                  <span className="px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-[10px] font-mono font-bold">
                    Chỉ đọc · Lớp lưu trữ
                  </span>
                )}
                {!isHomeroomOwner && (
                  <span className="px-2 py-0.5 rounded bg-sky-100 dark:bg-sky-950/50 text-[10px] font-mono font-bold text-sky-800 dark:text-sky-300">
                    Giáo viên bộ môn
                  </span>
                )}
              </div>
              <span className="text-[11px] text-[#78716C] dark:text-[#A1A1AA]">
                Học sinh gửi yêu cầu bằng mã mời để GVCN duyệt vào lớp.
              </span>
            </div>

            {/* Search & Unsubmitted Reminder Strip */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#E6E0D4] dark:border-[#27272A]">
              <input
                type="search"
                aria-label="Tìm học sinh theo tên hoặc email"
                value={rosterSearch}
                onChange={(e) => setRosterSearch(e.target.value)}
                placeholder="Tìm nhanh học sinh theo tên, email hoặc MSHS..."
                className="w-full sm:w-80 max-w-full rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#D8D0C5] dark:border-[#3F3F46] px-3 py-2 text-xs text-[#1C1917] dark:text-[#F4F4F5]"
              />
              {isHomeroomOwner && !isArchivedReadOnly && (
                <button
                  type="button"
                  disabled={bulkAssigningCodes}
                  onClick={() => void handleBulkAssignStudentCodes()}
                  className="px-3 py-2 rounded-xl border border-blue-300 dark:border-blue-700/60 bg-blue-50 dark:bg-blue-950/30 text-xs font-bold text-blue-700 dark:text-blue-300 hover:border-blue-500 cursor-pointer disabled:opacity-50"
                >
                  {bulkAssigningCodes ? '⏳ Đang cấp MSHS...' : '🎓 Cấp MSHS cả lớp'}
                </button>
              )}
              {activeClassroom.assignments.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label="Chọn bài tập để nhắc hạn nộp"
                    value={reminderAssignmentId || activeClassroom.assignments[0]?.id || ''}
                    onChange={(e) => setReminderAssignmentId(e.target.value)}
                    className="rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#D8D0C5] dark:border-[#3F3F46] px-3 py-2 text-xs font-semibold max-w-[240px]"
                  >
                    {activeClassroom.assignments.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.title}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      const targetAsgId = reminderAssignmentId || activeClassroom.assignments[0]?.id;
                      if (!targetAsgId) return;
                      teacherSendAssignmentReminder(activeClassroom.id, targetAsgId);
                    }}
                    className="px-3 py-2 rounded-xl border border-[#FDBA74] dark:border-orange-700/60 bg-[#FFF7ED] dark:bg-orange-950/30 text-xs font-bold text-[#C2410C] dark:text-[#FB923C] cursor-pointer"
                  >
                    🔔 Nhắc học sinh chưa nộp
                  </button>
                </div>
              )}
            </div>
          </UiverseSpotlightBentoCard>

          {/* Student Roster Cards */}
          <div className="space-y-4">
            {filteredRoster.length === 0 ? (
              <UiverseEmptyState
                compact
                emoji="👩‍🎓"
                title={
                  rosterFilter !== 'ALL'
                    ? 'Không có học sinh phù hợp'
                    : 'Chưa có học sinh'
                }
                description={
                  rosterFilter !== 'ALL'
                    ? 'Chọn Tất cả để xem danh sách.'
                    : 'Chia sẻ mã mời hoặc thêm học sinh ở trên.'
                }
                actionLabel={rosterFilter !== 'ALL' ? 'Xem tất cả' : undefined}
                onAction={rosterFilter !== 'ALL' ? () => setRosterFilter('ALL') : undefined}
              />
            ) : (
              filteredRoster.map((st) => (
              <div
                key={st.userId}
                className="teacher-student-card p-4 rounded-2xl bg-[#FFFDF9] dark:bg-[#18181B] border border-[#E6E0D4] dark:border-[#27272A] shadow-sm space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display text-base font-extrabold text-[#1C1917] dark:text-[#F4F4F5]">
                        {st.fullName}
                      </span>
                      <span className="font-mono text-xs text-[#F97316] dark:text-[#FB923C] font-bold">
                        ({st.email})
                      </span>
                      {userByIdMap.get(st.userId)?.friendCode && (
                        <span className="px-2 py-0.5 rounded-md bg-[#FFF7ED] dark:bg-[#F97316]/15 border border-[#FED7AA] dark:border-[#F97316]/35 font-mono text-[11px] font-bold text-[#C2410C] dark:text-[#FB923C]">
                          Mã TK: {userByIdMap.get(st.userId)?.friendCode}
                        </span>
                      )}
                      <span className="px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 font-mono text-[11px] font-bold text-blue-700 dark:text-blue-300">
                        MSHS: {assignedStudentCodes[st.userId] || userByIdMap.get(st.userId)?.schoolStudentCode || 'Chưa cấp'}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-md bg-[#F3EFE6] dark:bg-[#27272A] border border-[#D8D0C5] dark:border-[#3F3F46] font-mono text-xs font-bold text-[#3F3B36] dark:text-[#D4D4D8]">
                        {st.groupTeamName}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-md font-mono text-[11px] font-bold ${
                          st.rosterStatus === 'EXCELLENT'
                            ? 'bg-[#ECFDF5] dark:bg-emerald-950/50 text-[#047857] dark:text-[#34D399]'
                            : st.rosterStatus === 'AT_RISK'
                            ? 'bg-[#FFF1F2] dark:bg-rose-950/50 text-[#BE123C] dark:text-[#FB7185]'
                            : 'bg-[#FFF7ED] dark:bg-orange-950/50 text-[#C2410C] dark:text-[#FB923C]'
                        }`}
                      >
                        {st.rosterStatus === 'EXCELLENT' ? 'Xuất sắc' : st.rosterStatus === 'AT_RISK' ? 'Cần hỗ trợ' : st.rosterStatus === 'RESTRICTED' ? 'Nhắc nhở quy chế' : 'Đang học'}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs text-[#57534E] dark:text-[#A1A1AA] pt-1">
                      <UiverseEloBadge elo={st.eloRating} />
                      <UiverseTrustShield score={st.trustScore} />
                      <span className="font-mono font-bold text-[#7C3AED] dark:text-[#C4B5FD]">
                        ⚡ {st.xpPoints} XP
                      </span>
                      <span>·</span>
                      <span>
                        Đã nộp:{' '}
                        <strong className="text-[#1C1917] dark:text-[#F4F4F5]">
                          {st.assignmentsSubmitted}/{st.assignmentsTotal} bài
                        </strong>
                      </span>
                      <span>·</span>
                      <span>
                        Điểm TB:{' '}
                        <strong className="text-[#059669] dark:text-[#34D399]">
                          {st.averageClassScore10}/10
                        </strong>
                      </span>
                      <span>·</span>
                      <span>
                        Thi lại:{' '}
                        <strong className="text-[#B45309] dark:text-[#FBBF24]">
                          {st.retakeTokensGranted} lượt
                        </strong>
                      </span>
                    </div>
                  </div>

                  {/* Quick Pedagogical Buttons */}
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label={`Đổi tổ nhóm cho ${st.fullName}`}
                      value={st.groupTeamName}
                      onChange={(e) =>
                        teacherUpdateStudentRoster(activeClassroom.id, st.userId, {
                          groupTeamName: e.target.value,
                        })
                      }
                      className="rounded-lg bg-[#FAF7F2] dark:bg-[#202024] border border-[#D8D0C5] dark:border-[#3F3F46] px-2.5 py-1.5 text-xs font-bold"
                    >
                      <option value="Tổ 1">Tổ 1</option>
                      <option value="Tổ 2">Tổ 2</option>
                      <option value="Tổ 3">Tổ 3</option>
                      <option value="Đội tuyển HSG">Đội tuyển HSG</option>
                    </select>

                    <select
                      aria-label={`Đổi trạng thái học tập cho ${st.fullName}`}
                      value={st.rosterStatus}
                      onChange={(e) =>
                        teacherUpdateStudentRoster(activeClassroom.id, st.userId, {
                          rosterStatus: e.target.value as StudentRosterStatus,
                        })
                      }
                      className="rounded-lg bg-[#FAF7F2] dark:bg-[#202024] border border-[#D8D0C5] dark:border-[#3F3F46] px-2.5 py-1.5 text-xs font-bold"
                    >
                      <option value="ACTIVE">Đang học</option>
                      <option value="EXCELLENT">Xuất sắc</option>
                      <option value="AT_RISK">Cần hỗ trợ</option>
                      <option value="RESTRICTED">Nhắc nhở quy chế</option>
                    </select>

                    <UiverseMagicButton
                      variant="emerald"
                      size="sm"
                      onClick={() =>
                        teacherUpdateStudentRoster(activeClassroom.id, st.userId, {
                          xpBonusDelta: 30,
                        })
                      }
                    >
                      +30 XP
                    </UiverseMagicButton>

                    <UiverseNeoBrutalButton
                      accent="amber"
                      size="sm"
                      onClick={() =>
                        teacherUpdateStudentRoster(activeClassroom.id, st.userId, {
                          grantRetakeToken: true,
                        })
                      }
                    >
                      Cấp lượt thi lại
                    </UiverseNeoBrutalButton>

                    {isHomeroomOwner && !isArchivedReadOnly && (
                      <>
                        <button
                          type="button"
                          disabled={resettingStudentId === st.userId}
                          onClick={() => handleResetStudentPassword(st.userId, st.fullName)}
                          className="px-2.5 py-1.5 rounded-lg border border-[#FDE68A] dark:border-amber-700/60 bg-[#FFFBEB] dark:bg-amber-950/40 text-xs font-bold text-[#B45309] dark:text-[#FBBF24] hover:border-[#F97316] disabled:opacity-50 cursor-pointer"
                        >
                          {resettingStudentId === st.userId ? '⏳ Đang cấp...' : '🔑 Cấp lại MK'}
                        </button>

                        <button
                          type="button"
                          onClick={() => teacherRemoveStudentFromClass(activeClassroom.id, st.userId)}
                          className="px-2.5 py-1.5 rounded-lg border border-[#FECDD3] dark:border-rose-800 bg-[#FFF1F2] dark:bg-rose-950/40 text-xs font-bold text-[#BE123C] dark:text-[#FB7185] cursor-pointer"
                        >
                          Xóa khỏi lớp
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Teacher Private Note Input */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-2 border-t border-[#E6E0D4] dark:border-[#27272A]">
                  <div className="flex-1">
                    <UiverseFloatingInput
                      label="Ghi chú riêng"
                      value={noteDrafts[st.userId] ?? st.teacherPrivateNote}
                      onChange={(e) =>
                        setNoteDrafts((prev) => ({
                          ...prev,
                          [st.userId]: e.target.value,
                        }))
                      }
                    />
                  </div>
                  <UiverseNeoBrutalButton
                    accent="cyan"
                    size="sm"
                    onClick={() =>
                      teacherUpdateStudentRoster(activeClassroom.id, st.userId, {
                        teacherPrivateNote:
                          noteDrafts[st.userId] ?? st.teacherPrivateNote,
                      })
                    }
                  >
                    Lưu ghi chú
                  </UiverseNeoBrutalButton>
                </div>

                {/* Teacher Issue / Edit School Student Code (MSHS) */}
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E6E0D4]/60 dark:border-[#27272A]/60 text-xs">
                  <span className="font-bold text-[#57534E] dark:text-[#A1A1AA] shrink-0">
                    🎓 Mã số HS trường cấp:
                  </span>
                  <input
                    type="text"
                    aria-label={`Mã số học sinh của ${st.fullName}`}
                    value={
                      studentCodeDrafts[st.userId] ??
                      assignedStudentCodes[st.userId] ??
                      userByIdMap.get(st.userId)?.schoolStudentCode ??
                      ''
                    }
                    onChange={(e) =>
                      setStudentCodeDrafts((prev) => ({
                        ...prev,
                        [st.userId]: e.target.value.toUpperCase(),
                      }))
                    }
                    placeholder="VD: HS26-10001"
                    className="w-40 h-9 px-2.5 rounded-lg bg-[#FAF7F2] dark:bg-[#202024] border border-[#D8D0C5] dark:border-[#3F3F46] font-mono text-xs uppercase text-[#1C1917] dark:text-[#F4F4F5]"
                  />
                  <button
                    type="button"
                    disabled={assigningCodeStudentId === st.userId}
                    onClick={() => void handleAssignStudentCode(st.userId, st.fullName, 'manual')}
                    className="px-3 py-1.5 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white font-bold cursor-pointer disabled:opacity-50"
                  >
                    Lưu MSHS
                  </button>
                  <button
                    type="button"
                    disabled={assigningCodeStudentId === st.userId}
                    onClick={() => void handleAssignStudentCode(st.userId, st.fullName, 'auto')}
                    className="px-3 py-1.5 rounded-lg border border-blue-300 dark:border-blue-700/60 bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300 font-bold hover:border-blue-500 cursor-pointer disabled:opacity-50"
                  >
                    Cấp tự động
                  </button>
                </div>
              </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* ============================================================================
          TAB 3: HOMEWORK UPLOAD & ISOMORPHIC EXAM PUBLISHER
          ============================================================================ */}
      {activeTab === 'assignments' && activeClassroom && (
        creatorStage ? (
          <WaygroundAssignmentStudio
            classroomName={formatClassroomLabel(activeClassroom.className)}
            subjects={subjects}
            questions={questions}
            asgTitle={asgTitle}
            setAsgTitle={setAsgTitle}
            asgDesc={asgDesc}
            setAsgDesc={setAsgDesc}
            asgSubjectId={asgSubjectId}
            setAsgSubjectId={setAsgSubjectId}
            asgMode={asgMode}
            setAsgMode={setAsgMode}
            asgDuration={asgDuration}
            setAsgDuration={setAsgDuration}
            asgDueDate={asgDueDate}
            setAsgDueDate={setAsgDueDate}
            asgStrictAntiCheat={asgStrictAntiCheat}
            setAsgStrictAntiCheat={setAsgStrictAntiCheat}
            asgAllowFormula={asgAllowFormula}
            setAsgAllowFormula={setAsgAllowFormula}
            selectedQuestionIds={selectedQuestionIds}
            setSelectedQuestionIds={setSelectedQuestionIds}
            uploadedFiles={uploadedFiles}
            setUploadedFiles={setUploadedFiles}
            rubricList={rubricList}
            setRubricList={setRubricList}
            stage={creatorStage}
            setStage={setCreatorStage}
            onCloseStudio={() => {
              setEditingAssignmentId(null);
              setCreatorStage(null);
            }}
            onPublish={handlePublishAssignment}
            onCreateQuestion={teacherCreateQuestion}
            onUpdateQuestion={teacherUpdateQuestion}
            onDeleteQuestion={teacherDeleteQuestion}
            onGenerateFourCodes={handleGenerateFourExamCodes}
            currentUserId={currentUser.id}
            isAdmin={currentUser.role === 'SUPER_ADMIN'}
            isEditingAssignment={Boolean(editingAssignmentId)}
            addToast={addToast}
          />
        ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-xl font-extrabold text-[#1C1917] dark:text-[#F4F4F5]">
                Kho Bài Tập & Đề Kiểm Tra Đẳng Cấu Đã Giao ({activeClassroom.assignments.length}{' '}
                bài)
              </h2>
              <p className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
                Soạn bài kiểu Wayground hoặc giao đề đẳng cấu tự sinh số liệu riêng cho từng học sinh.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => setShowIsomorphicLab((v) => !v)}
                className={`px-3 py-2 rounded-xl border text-xs font-bold cursor-pointer ${
                  showIsomorphicLab
                    ? 'bg-[#FFEDD5] dark:bg-[#F97316]/20 border-[#F97316] text-[#C2410C] dark:text-[#FB923C]'
                    : 'bg-[#FFFDF9] dark:bg-[#202024] border-[#D8D0C5] dark:border-[#3F3F46] text-[#1C1917] dark:text-[#F4F4F5]'
                }`}
              >
                {showIsomorphicLab ? 'Ẩn phòng thử nghiệm 4 mã đề' : '⚡ Bộ 4 mã đề & Lab'}
              </button>
              <UiverseNeoBrutalButton
                accent="cyan"
                size="sm"
                onClick={() => handleOpenA4Preview(activePacketCode)}
              >
                🖨️ In A4
              </UiverseNeoBrutalButton>
              <UiverseMagicButton
                variant="emerald"
                size="sm"
                onClick={() => openWaygroundStudio('start')}
              >
                + Tạo bài tập mới
              </UiverseMagicButton>
            </div>
          </div>

          {/* Compact Toggleable Algorithmic Lab & 4 Exam Code Generator */}
          {showIsomorphicLab && (
          <UiverseSpotlightBentoCard spotlightColor="rgba(249, 115, 22, 0.14)">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <UiverseNeoBrutalButton
                  accent="amber"
                  size="sm"
                  onClick={handleGenerateFourExamCodes}
                >
                  ⚡ Tạo Bộ 4 Mã Đề Kiểm Tra (Mã 101, 102, 103, 104)
                </UiverseNeoBrutalButton>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="font-mono text-xs font-bold text-[#F97316] dark:text-[#FB923C]">
                    PHÒNG THÍ NGHIỆM ĐỀ TOÁN THUẦN THUẬT TOÁN (0MS NO-AI ENGINE)
                  </span>
                  <h3 className="font-display text-lg font-extrabold text-[#1C1917] dark:text-[#F4F4F5]">
                    Thanh Trượt Đổi Số Tức Thì & Kiểm Tra Sơ Bộ Bằng Gemini
                  </h3>
                </div>

                <div className="flex flex-wrap items-center gap-2 max-w-full min-w-0">
                  <select
                    aria-label="Chọn câu hỏi mẫu trong phòng thí nghiệm giáo viên"
                    value={activeLabQuestion?.id || ''}
                    disabled={parameterizedQuestions.length === 0}
                    onChange={(e) => {
                      setLabQuestionId(e.target.value);
                      setSanityResult(null);
                    }}
                    className="max-w-full sm:max-w-[340px] rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#D8D0C5] dark:border-[#3F3F46] px-3 py-2 text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5] disabled:opacity-60"
                  >
                    {parameterizedQuestions.length === 0 ? (
                      <option value="">Chưa có câu hỏi tham số hóa {'{{a}}, {{b}}'}</option>
                    ) : (
                      parameterizedQuestions.map((q) => (
                        <option key={q.id} value={q.id}>
                          [{q.subjectId.toUpperCase()}] {q.topicName}
                        </option>
                      ))
                    )}
                  </select>

                  <button
                    type="button"
                    onClick={handleTeacherSanityCheck}
                    disabled={sanityBusy || !liveLabInstance}
                    className="px-3 py-2 rounded-xl bg-[#FFFDF9] dark:bg-[#202024] hover:bg-[#FFF7ED] dark:hover:bg-orange-950/50 border border-[#F97316]/40 dark:border-orange-700/60 font-mono text-xs font-bold text-[#C2410C] dark:text-[#FB923C] cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
                  >
                    {sanityBusy ? '⏳ Đang soi...' : '🔍 Soi Nhanh Bằng Gemini'}
                  </button>
                </div>
              </div>

              {!liveLabInstance && (
                <div className="p-3.5 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-dashed border-[#D8D0C5] dark:border-[#3F3F46] text-xs text-[#57534E] dark:text-[#A1A1AA]">
                  Hiện chưa có câu hỏi chứa biến số động <code className="font-mono font-bold text-[#F97316]">{'{{a}}, {{b}}'}</code> trong kho. Khi giáo viên soạn câu hỏi có biến số động ở trình tạo bài, phần thử Seed #1–#50 sẽ tự động hiển thị tại đây.
                </div>
              )}

              {liveLabInstance && (
                <div className="p-4 rounded-2xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {[1, 2, 3, 4, 5].map((sNum) => (
                        <button
                          key={sNum}
                          type="button"
                          onClick={() => setLabSeedSlider(sNum)}
                          className={`px-2.5 py-1 rounded-lg font-mono text-xs font-bold cursor-pointer ${
                            labSeedSlider === sNum
                              ? 'bg-[#F97316] text-white'
                              : 'bg-[#FFFDF9] dark:bg-[#18181B] text-[#3F3B36] dark:text-[#D4D4D8] border border-[#D8D0C5] dark:border-[#3F3F46]'
                          }`}
                        >
                          Seed #{sNum}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-3 flex-1 min-w-[220px] max-w-sm">
                      <input
                        type="range"
                        aria-label="Thanh trượt đổi số trực quan của giáo viên"
                        min={1}
                        max={50}
                        value={labSeedSlider}
                        onChange={(e) => setLabSeedSlider(Number(e.target.value))}
                        className="w-full accent-[#F97316] cursor-pointer"
                      />
                      <span className="font-mono text-xs font-bold text-[#F97316] dark:text-[#FB923C] whitespace-nowrap">
                        Seed #{labSeedSlider}
                      </span>
                    </div>
                  </div>

                  <div className="text-xs sm:text-sm font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                    <RichMathText text={liveLabInstance.renderedContent} />
                  </div>

                  {liveLabInstance.formulaLatex && (
                    <div className="p-2.5 rounded-xl bg-[#FFFDF9] dark:bg-[#18181B] border border-[#E6E0D4] dark:border-[#27272A] text-[#1C1917] dark:text-[#F4F4F5]">
                      <MathFormula latex={liveLabInstance.formulaLatex} />
                    </div>
                  )}

                  {liveLabInstance.shuffledOptions && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                      {liveLabInstance.shuffledOptions.map((opt) => (
                        <div
                          key={opt.optionId}
                          className={`p-2 rounded-lg border text-xs font-mono ${
                            opt.label === liveLabInstance.correctOptionLabel
                              ? 'bg-[#ECFDF5] dark:bg-emerald-950/50 border-[#059669] dark:border-emerald-700/60 text-[#047857] dark:text-[#34D399] font-bold'
                              : 'bg-[#FFFDF9] dark:bg-[#18181B] border-[#E6E0D4] dark:border-[#27272A] text-[#3F3B36] dark:text-[#D4D4D8]'
                          }`}
                        >
                          {opt.label}. <RichMathText text={opt.text} />{' '}
                          {opt.label === liveLabInstance.correctOptionLabel ? '✓' : ''}
                        </div>
                      ))}
                    </div>
                  )}

                  {sanityResult && (
                    <div
                      className={`p-2.5 rounded-xl border text-xs font-mono ${
                        sanityResult.passed
                          ? 'bg-[#ECFDF5] dark:bg-emerald-950/50 border-[#059669]/40 dark:border-emerald-700/50 text-[#047857] dark:text-[#34D399]'
                          : 'bg-[#FFF1F2] dark:bg-rose-950/50 border-[#E11D48]/40 dark:border-rose-700/50 text-[#BE123C] dark:text-[#FB7185]'
                      }`}
                    >
                      ✅ Đề chuẩn: {sanityResult.quickSummary} (Điểm kiểm định:{' '}
                      {sanityResult.scoreScale10}/10)
                    </div>
                  )}
                </div>
              )}

              {fourPackets && (
                <div className="p-4 rounded-2xl bg-[#FFFDF9] dark:bg-[#18181B] border-2 border-[#D97706]/40 dark:border-amber-700/50 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-mono text-xs font-extrabold text-[#B45309] dark:text-[#FBBF24]">
                      ⚡ BỘ 4 MÃ ĐỀ ĐẲNG CẤU ĐÃ SINH TỨC THÌ ({packetGenMs} ms · 4 Dãy Bàn{' '}
                      {formatClassroomLabel(activeClassroom.className)}):
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {(['101', '102', '103', '104'] as const).map((code) => (
                        <button
                          key={code}
                          type="button"
                          onClick={() => setActivePacketCode(code)}
                          className={`px-3 py-1 rounded-lg font-mono text-xs font-extrabold cursor-pointer ${
                            activePacketCode === code
                              ? 'bg-[#D97706] text-white'
                              : 'bg-[#FAF7F2] dark:bg-[#202024] text-[#3F3B36] dark:text-[#D4D4D8] border border-[#D8D0C5] dark:border-[#3F3F46]'
                          }`}
                        >
                          Mã Đề {code}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => handleOpenA4Preview(activePacketCode)}
                        className="px-3 py-1 rounded-lg bg-[#FFEDD5] dark:bg-orange-950/60 hover:bg-[#FED7AA] dark:hover:bg-orange-900/60 text-[#C2410C] dark:text-[#FB923C] border border-[#F97316]/40 dark:border-orange-700/60 font-mono text-xs font-extrabold cursor-pointer"
                      >
                        👁️ Xem Bản In A4
                      </button>
                      <button
                        type="button"
                        onClick={() => handlePrintExamA4Now(activePacketCode)}
                        className="px-3 py-1 rounded-lg bg-[#ECFDF5] dark:bg-emerald-950/60 hover:bg-[#D1FAE5] dark:hover:bg-emerald-900/60 text-[#047857] dark:text-[#34D399] border border-[#059669]/40 dark:border-emerald-700/60 font-mono text-xs font-extrabold cursor-pointer"
                      >
                        🖨️ In PDF ({activePacketCode})
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {fourPackets[activePacketCode].map((inst, qIdx) => (
                      <div
                        key={inst.instanceId}
                        className="p-3 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A] space-y-1.5 text-xs"
                      >
                        <div className="flex items-center justify-between font-mono font-bold text-[#F97316] dark:text-[#FB923C]">
                          <span>
                            Câu {qIdx + 1} (Mã {activePacketCode}) · {inst.topicName}
                          </span>
                          <span className="text-[#059669] dark:text-[#34D399]">
                            Đáp án:{' '}
                            {inst.correctOptionLabel ??
                              inst.expectedNumericAnswer ??
                              'Đ/S'}
                          </span>
                        </div>
                        <p className="text-[#1C1917] dark:text-[#F4F4F5] font-medium">{inst.renderedContent}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </UiverseSpotlightBentoCard>
          )}

          <WaygroundAssignmentReport
            classroomId={activeClassroom.id}
            classroomName={formatClassroomLabel(activeClassroom.className)}
            assignments={activeClassroom.assignments}
            students={activeClassroom.students}
            questions={questions}
            onCreateNew={() => openWaygroundStudio('start')}
            onEditAssignment={openEditAssignmentInStudio}
            onDeleteAssignment={teacherDeleteAssignment}
            onDuplicateAssignment={teacherDuplicateAssignment}
            onTogglePublishAssignment={(cid, aid, isPublished) =>
              teacherUpdateAssignment(cid, aid, { isPublished })
            }
            onExtendDueDate={(cid, aid, dueDate) =>
              teacherUpdateAssignment(cid, aid, { dueDate })
            }
            onSendReminder={teacherSendAssignmentReminder}
            onPrintA4={() => handleOpenA4Preview(activePacketCode)}
            onOpenGrader={openGraderDrawer}
          />
        </div>
        )
      )}

      {/* ============================================================================
          TAB 4: SUBMISSIONS & RUBRIC GRADEBOOK WITH ANTI-CHEAT TELEMETRY
          ============================================================================ */}
      {activeTab === 'gradebook' && activeClassroom && (
        <div className="space-y-6">
          {activeClassroom.assignments.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { id: 'ALL', label: 'Tất cả bài nộp' },
                  { id: 'PENDING', label: 'Chờ chấm' },
                  { id: 'GRADED', label: 'Đã chấm' },
                  { id: 'FLAGGED', label: 'Cảnh báo gian lận' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setGradebookFilter(f.id)}
                  className={`px-3 py-1.5 rounded-xl font-mono text-xs font-bold border cursor-pointer ${
                    gradebookFilter === f.id
                      ? 'bg-[#F97316] text-white border-[#F97316]'
                      : 'bg-[#FFFDF9] dark:bg-[#202024] text-[#57534E] dark:text-[#A1A1AA] border-[#D8D0C5] dark:border-[#3F3F46]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          )}

          {activeClassroom.assignments.length === 0 ? (
            <UiverseEmptyState
              emoji="📊"
              title="Chưa có bài tập nào để chấm điểm trong sổ điểm"
              description="Hãy giao ít nhất một bài tập hoặc đề kiểm tra đẳng cấu ở tab Kho Bài Tập trước khi theo dõi bài nộp."
              actionLabel="➕ Tạo Bài Tập / Đề Kiểm Tra Mới"
              onAction={() => openWaygroundStudio('start')}
            />
          ) : (
            activeClassroom.assignments.map((asg) => {
              const visibleSubmissions = asg.submissions.filter((sub) => {
                if (gradebookFilter === 'PENDING') {
                  return sub.gradingStatus === 'PENDING_TEACHER_REVIEW';
                }
                if (gradebookFilter === 'GRADED') {
                  return (
                    sub.gradingStatus === 'GRADED_BY_TEACHER' ||
                    sub.gradingStatus === 'AUTO_GRADED'
                  );
                }
                if (gradebookFilter === 'FLAGGED') {
                  return sub.integrityStatus !== 'CLEAN' || sub.tabSwitchCount > 0;
                }
                return true;
              });

              return (
            <UiverseSpotlightBentoCard key={asg.id} className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-mono text-xs font-bold text-[#F97316] dark:text-[#FB923C]">
                    BÀI TẬP: {asg.deliveryMode} · HẠN NỘP: {asg.dueDate}
                  </span>
                  <h3 className="font-display text-lg font-extrabold text-[#1C1917] dark:text-[#F4F4F5]">
                    {asg.title} ({visibleSubmissions.length}/{asg.submissions.length} bài nộp)
                  </h3>
                </div>
              </div>

              {visibleSubmissions.length === 0 ? (
                <UiverseEmptyState
                  compact
                  emoji="⏳"
                  title={
                    asg.submissions.length === 0
                      ? 'Chưa có học sinh nào nộp bài cho nhiệm vụ này'
                      : 'Không có bài nộp khớp bộ lọc hiện tại'
                  }
                  description="Khi học sinh hoàn thành bài làm trong lớp, hệ thống sẽ tự động đồng bộ bài nộp và chỉ số chống gian lận về đây."
                />
              ) : (
                <div className="space-y-3">
                  {visibleSubmissions.map((sub) => (
                    <div
                      key={sub.id}
                      className="p-4 rounded-2xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A] space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-display text-sm font-extrabold text-[#1C1917] dark:text-[#F4F4F5]">
                              {sub.studentFullName} ({sub.studentEmail})
                            </span>
                            <span className="px-2 py-0.5 rounded bg-[#FFEDD5] dark:bg-orange-950/60 text-[#C2410C] dark:text-[#FB923C] font-mono text-[11px] font-bold">
                              Mã đề: {sub.seedSignatureUsed}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded font-mono text-[11px] font-bold ${
                                sub.integrityStatus === 'INVALIDATED'
                                  ? 'bg-[#FFF1F2] dark:bg-rose-950/60 text-[#BE123C] dark:text-[#FB7185] border border-[#FECDD3] dark:border-rose-800'
                                  : sub.gradingStatus === 'PENDING_TEACHER_REVIEW'
                                  ? 'bg-[#FFFBEB] dark:bg-amber-950/50 text-[#B45309] dark:text-[#FBBF24] border border-[#FDE68A] dark:border-amber-700/50'
                                  : 'bg-[#ECFDF5] dark:bg-emerald-950/50 text-[#047857] dark:text-[#34D399]'
                              }`}
                            >
                              {sub.gradingStatus}
                            </span>
                          </div>
                          <div className="font-mono text-[11px] text-[#57534E] dark:text-[#A1A1AA] mt-1">
                            Nộp lúc: {sub.submittedAt} · Thời gian làm:{' '}
                            {Math.round(sub.timeSpentSeconds / 60)} phút · Chuyển tab:{' '}
                            <strong
                              className={
                                sub.tabSwitchCount === 0
                                  ? 'text-[#059669] dark:text-[#34D399]'
                                  : 'text-[#E11D48] dark:text-[#FB7185]'
                              }
                            >
                              {sub.tabSwitchCount}/3 lần ({sub.integrityStatus})
                            </strong>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <div className="text-right mr-1">
                            <div className="text-[10px] font-mono text-[#57534E] dark:text-[#A1A1AA]">
                              ĐIỂM SỐ (THANG 10)
                            </div>
                            <div className="font-mono text-xl font-extrabold text-[#059669] dark:text-[#34D399]">
                              {sub.finalScoreScale10}/10
                            </div>
                          </div>

                          <UiverseMagicButton
                            variant="amber"
                            size="sm"
                            onClick={() =>
                              openGraderDrawer(asg.id, sub, asg.rubricCriteria)
                            }
                          >
                            {sub.gradingStatus === 'PENDING_TEACHER_REVIEW'
                              ? '✍️ Chấm Rubric & Sửa Bài'
                              : '✏️ Sửa / Chấm lại điểm'}
                          </UiverseMagicButton>

                          <button
                            type="button"
                            onClick={() =>
                              teacherGradeSubmission(activeClassroom.id, asg.id, sub.id, {
                                finalScoreScale10: sub.finalScoreScale10,
                                rubricScores: sub.rubricScores,
                                teacherFeedbackComment:
                                  sub.teacherFeedbackComment || 'Giáo viên đã mở lại quyền làm bài.',
                                xpBonusAwarded: 0,
                                gradingStatus: 'RETAKE_GRANTED',
                              })
                            }
                            className="px-2.5 py-1.5 rounded-xl border border-[#D8D0C5] dark:border-[#3F3F46] bg-[#FFFDF9] dark:bg-[#18181B] text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5] hover:border-[#F97316] cursor-pointer"
                          >
                            🔄 Mở lại làm bài
                          </button>

                          {(sub.integrityStatus !== 'CLEAN' || sub.tabSwitchCount > 0) &&
                            sub.integrityStatus !== 'INVALIDATED' && (
                              <button
                                type="button"
                                onClick={() =>
                                  teacherGradeSubmission(activeClassroom.id, asg.id, sub.id, {
                                    finalScoreScale10: 0,
                                    rubricScores: {},
                                    teacherFeedbackComment:
                                      'Hủy kết quả bài nộp trong lớp do vi phạm quy chế làm bài.',
                                    xpBonusAwarded: 0,
                                    gradingStatus: 'GRADED_BY_TEACHER',
                                    integrityStatus: 'INVALIDATED',
                                  })
                                }
                                className="px-2.5 py-1.5 rounded-xl border border-[#FECDD3] dark:border-rose-800 bg-[#FFF1F2] dark:bg-rose-950/40 text-xs font-bold text-[#BE123C] dark:text-[#FB7185] cursor-pointer"
                              >
                                🚫 Hủy bài vi phạm
                              </button>
                            )}
                        </div>
                      </div>

                      {sub.writtenWorkLatexOrText && (
                        <div className="p-3 rounded-xl bg-[#FFFDF9] dark:bg-[#18181B] border border-[#D8D0C5] dark:border-[#3F3F46] space-y-1">
                          <div className="font-mono text-[11px] font-bold text-[#F97316] dark:text-[#FB923C]">
                            BÀI LÀM TỰ LUẬN CỦA HỌC SINH:
                          </div>
                          <pre className="text-xs font-mono text-[#1C1917] dark:text-[#F4F4F5] whitespace-pre-wrap">
                            {sub.writtenWorkLatexOrText}
                          </pre>
                        </div>
                      )}

                      {sub.pythonCodeSubmitted && (
                        <div className="p-3 rounded-xl bg-[#18181B] border border-[#3F3F46] space-y-1">
                          <div className="font-mono text-[11px] font-bold text-[#34D399]">
                            MÃ NGUỒN PYTHON HỌC SINH NỘP:
                          </div>
                          <pre className="text-xs font-mono text-[#E4E4E7] whitespace-pre-wrap overflow-x-auto">
                            {sub.pythonCodeSubmitted}
                          </pre>
                        </div>
                      )}

                      {sub.uploadedWorkImageUrl && (
                        <div className="p-3 rounded-xl bg-[#FFFDF9] dark:bg-[#18181B] border border-[#D8D0C5] dark:border-[#3F3F46] space-y-2">
                          <div className="font-mono text-[11px] font-bold text-[#0284C7] dark:text-[#38BDF8]">
                            TỆP / ẢNH BÀI LÀM ĐÍNH KÈM:
                          </div>
                          {sub.uploadedWorkImageUrl.startsWith('data:image') ? (
                            <img
                              src={sub.uploadedWorkImageUrl}
                              alt={`Bài làm của ${sub.studentFullName}`}
                              className="max-h-56 rounded-lg border border-[#E6E0D4] dark:border-[#27272A]"
                            />
                          ) : (
                            <a
                              href={sub.uploadedWorkImageUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="text-xs font-mono underline text-[#F97316]"
                            >
                              {sub.uploadedWorkImageUrl}
                            </a>
                          )}
                        </div>
                      )}

                      {sub.teacherFeedbackComment && (
                        <div className="p-3 rounded-xl bg-[#ECFDF5] dark:bg-emerald-950/50 border border-[#A7F3D0] dark:border-emerald-700/50 text-xs text-[#065F46] dark:text-[#A7F3D0]">
                          <strong>Lời phê của Giáo viên:</strong>{' '}
                          {sub.teacherFeedbackComment}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </UiverseSpotlightBentoCard>
              );
            })
          )}
        </div>
      )}

      {/* ============================================================================
          TAB 5: CLASS ANALYTICS & EXPORT CSV / JSON GRADEBOOK
          ============================================================================ */}
      {activeTab === 'analytics' && activeClassroom && (() => {
        const selectedAnalyticsAsg =
          analyticsAssignmentFilter === 'ALL'
            ? null
            : activeClassroom.assignments.find((a) => a.id === analyticsAssignmentFilter) || null;
        return (
        <UiverseSpotlightBentoCard className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-xl font-extrabold text-[#1C1917] dark:text-[#F4F4F5]">
                Thống Kê Sổ Điểm &amp; Xuất Báo Cáo {formatClassroomLabel(activeClassroom.className)}
              </h2>
              <p className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
                {selectedAnalyticsAsg
                  ? `Đang lọc theo bài tập: ${selectedAnalyticsAsg.title} (Hạn: ${selectedAnalyticsAsg.dueDate})`
                  : 'Tổng hợp điểm trung bình thang 10 và tiến độ học tập trong phạm vi lớp học.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Lọc bảng điểm theo bài tập"
                value={selectedAnalyticsAsg ? selectedAnalyticsAsg.id : 'ALL'}
                onChange={(e) => setAnalyticsAssignmentFilter(e.target.value)}
                className="rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#D8D0C5] dark:border-[#3F3F46] px-3 py-2 text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5]"
              >
                <option value="ALL">Toàn bộ bài tập trong lớp</option>
                {activeClassroom.assignments.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.title}
                  </option>
                ))}
              </select>
              <UiverseNeoBrutalButton
                accent="amber"
                size="sm"
                onClick={() => {
                  const csvHeaders = selectedAnalyticsAsg
                    ? ['Họ và tên', 'Email', 'Tổ nhóm', 'Trạng thái bài nộp', 'Điểm thang 10', 'Trạng thái liêm chính']
                    : ['Họ và tên', 'Email', 'Tổ nhóm', 'Số bài đã nộp', 'Điểm TB thang 10', 'XP trong lớp'];
                  const csvLines = [
                    csvHeaders.map(formatCsvCell).join(','),
                    ...activeClassroom.students.map((s) => {
                      if (selectedAnalyticsAsg) {
                        const sub = selectedAnalyticsAsg.submissions.find(
                          (sb) => sb.studentUserId === s.userId
                        );
                        return [
                          s.fullName,
                          s.email,
                          s.groupTeamName,
                          sub ? sub.gradingStatus : 'CHƯA NỘP',
                          sub ? sub.finalScoreScale10 : '',
                          sub ? sub.integrityStatus : '',
                        ]
                          .map(formatCsvCell)
                          .join(',');
                      }
                      return [
                        s.fullName,
                        s.email,
                        s.groupTeamName,
                        `${s.assignmentsSubmitted}/${s.assignmentsTotal}`,
                        s.averageClassScore10,
                        s.xpPoints,
                      ]
                        .map(formatCsvCell)
                        .join(',');
                    }),
                  ];
                  const bomCsv = ensureUtf8Bom(csvLines.join('\r\n'));
                  try {
                    navigator.clipboard?.writeText(csvLines.join('\n'));
                  } catch {}
                  try {
                    const blob = new Blob([bomCsv], { type: 'text/csv;charset=utf-8;' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `${activeClassroom.className.replace(/[^\w\-]+/g, '_')}_bangdiem.csv`;
                    a.click();
                    URL.revokeObjectURL(url);
                  } catch {}
                  addToast(
                    'success',
                    'Đã tải xuống & sao chép Bảng điểm CSV (chuẩn UTF-8 Excel)!',
                    'Thầy/Cô có thể mở trực tiếp bằng Microsoft Excel hoặc Google Sheets không lỗi dấu.'
                  );
                }}
              >
                📥 Xuất &amp; Sao Chép Bảng Điểm (CSV / Excel)
              </UiverseNeoBrutalButton>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs font-mono">
              <thead>
                <tr className="border-b border-[#E6E0D4] dark:border-[#27272A] bg-[#F3EFE6]/60 dark:bg-[#202024] text-[#57534E] dark:text-[#A1A1AA] font-bold">
                  <th className="py-3 px-3">HỌ VÀ TÊN</th>
                  <th className="py-3 px-3">TỔ / NHÓM</th>
                  <th className="py-3 px-3">
                    {selectedAnalyticsAsg ? 'TRẠNG THÁI NỘP' : 'TIẾN ĐỘ BÀI TẬP'}
                  </th>
                  <th className="py-3 px-3">
                    {selectedAnalyticsAsg ? 'ĐIỂM BÀI NÀY (10)' : 'ĐIỂM TB LỚP (10)'}
                  </th>
                  <th className="py-3 px-3">XP HỌC TẬP</th>
                  <th className="py-3 px-3">CHỈ SỐ LIÊM CHÍNH</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6E0D4] dark:divide-[#27272A]">
                {activeClassroom.students.map((st) => {
                  const sub = selectedAnalyticsAsg
                    ? selectedAnalyticsAsg.submissions.find((sb) => sb.studentUserId === st.userId)
                    : undefined;
                  return (
                  <tr key={st.userId} className="hover:bg-[#FAF7F2] dark:hover:bg-[#202024]/70">
                    <td className="py-3 px-3 font-sans font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                      {st.fullName}
                    </td>
                    <td className="py-3 px-3 text-[#57534E] dark:text-[#A1A1AA]">{st.groupTeamName}</td>
                    <td className="py-3 px-3 font-bold text-[#F97316] dark:text-[#FB923C]">
                      {selectedAnalyticsAsg
                        ? sub
                          ? sub.gradingStatus
                          : 'Chưa nộp'
                        : `${st.assignmentsSubmitted}/${st.assignmentsTotal} bài`}
                    </td>
                    <td className="py-3 px-3 font-extrabold text-[#059669] dark:text-[#34D399]">
                      {selectedAnalyticsAsg
                        ? sub
                          ? `${sub.finalScoreScale10} / 10`
                          : '—'
                        : `${st.averageClassScore10} / 10`}
                    </td>
                    <td className="py-3 px-3 text-[#B45309] dark:text-[#FBBF24]">
                      {st.xpPoints} XP
                    </td>
                    <td className="py-3 px-3 font-bold text-[#059669] dark:text-[#34D399]">
                      {selectedAnalyticsAsg ? (sub ? sub.integrityStatus : '—') : `${st.trustScore}%`}
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </UiverseSpotlightBentoCard>
        );
      })()}

      {/* ============================================================================
          MODAL 2: RUBRIC SUBMISSION GRADER DRAWER
          ============================================================================ */}
      <UiverseGlassModal
        isOpen={!!gradingContext}
        onClose={() => setGradingContext(null)}
        title="✍️ Chấm Bài Theo Thang Điểm Rubric & Viết Lời Phê KaTeX"
        maxWidthClass="max-w-2xl"
      >
        {gradingContext && (
          <div className="space-y-4">
            <div className="p-3 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A] flex flex-wrap items-center justify-between gap-2 text-xs text-[#1C1917] dark:text-[#F4F4F5]">
              <span>
                Học sinh: <strong>{gradingContext.submission.studentFullName}</strong> ·
                Mã đề: <code className="font-mono font-bold text-[#F97316] dark:text-[#FB923C]">{gradingContext.submission.seedSignatureUsed}</code>
              </span>
              <span className="font-mono font-extrabold text-[#059669] dark:text-[#34D399] text-base">
                Tổng điểm Rubric: {totalRubricCalculatedScore} / 10
              </span>
            </div>

            {gradingContext.submission.writtenWorkLatexOrText && (
              <div className="p-3.5 rounded-xl bg-[#FFFDF9] dark:bg-[#18181B] border border-[#D8D0C5] dark:border-[#3F3F46] space-y-1.5">
                <div className="font-mono text-xs font-bold text-[#F97316] dark:text-[#FB923C]">
                  BÀI GIẢI TỰ LUẬN HỌC SINH ĐÃ NỘP:
                </div>
                <pre className="text-xs font-mono text-[#1C1917] dark:text-[#F4F4F5] whitespace-pre-wrap">
                  {gradingContext.submission.writtenWorkLatexOrText}
                </pre>
              </div>
            )}

            {/* Rubric Sliders or Direct Numeric Score Input */}
            {gradingContext.rubricCriteria.length === 0 ? (
              <div className="p-3.5 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A] space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="teacher-direct-score-input"
                    className="text-xs font-extrabold text-[#1C1917] dark:text-[#F4F4F5]"
                  >
                    Bài tập chưa có tiêu chí Rubric — Nhập điểm trực tiếp (0–10):
                  </label>
                  <span className="font-mono text-xs font-bold text-[#F97316] dark:text-[#FB923C]">
                    {totalRubricCalculatedScore} / 10
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <input
                    type="range"
                    min={0}
                    max={10}
                    step={0.25}
                    aria-label="Thanh trượt điểm trực tiếp"
                    value={graderDirectScore}
                    onChange={(e) => setGraderDirectScore(Number(e.target.value))}
                    className="flex-1 min-w-0 accent-[#F97316] cursor-pointer"
                  />
                  <input
                    id="teacher-direct-score-input"
                    type="number"
                    min={0}
                    max={10}
                    step={0.25}
                    aria-label="Điểm số trực tiếp thang 10"
                    value={graderDirectScore}
                    onChange={(e) => {
                      const parsed = Number(e.target.value);
                      if (Number.isFinite(parsed)) {
                        setGraderDirectScore(Math.max(0, Math.min(10, parsed)));
                      }
                    }}
                    className="w-24 rounded-lg bg-[#FFFDF9] dark:bg-[#18181B] border border-[#D8D0C5] dark:border-[#3F3F46] px-2.5 py-1.5 text-sm font-mono font-bold text-[#1C1917] dark:text-[#F4F4F5] focus:border-[#F97316] outline-none"
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="text-xs font-extrabold text-[#1C1917] dark:text-[#F4F4F5]">
                  Chấm điểm chi tiết theo từng tiêu chí Rubric:
                </div>
                {gradingContext.rubricCriteria.map((rc) => {
                  const val = graderRubricScores[rc.id] ?? rc.maxPoints;
                  return (
                    <div
                      key={rc.id}
                      className="p-3 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A] space-y-1.5"
                    >
                      <div className="flex justify-between text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                        <span>{rc.criterionTitle}</span>
                        <span className="font-mono text-[#F97316] dark:text-[#FB923C]">
                          {val} / {rc.maxPoints} điểm
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={rc.maxPoints}
                        step={0.25}
                        value={val}
                        onChange={(e) =>
                          setGraderRubricScores((prev) => ({
                            ...prev,
                            [rc.id]: Number(e.target.value),
                          }))
                        }
                        className="w-full accent-[#F97316] cursor-pointer"
                      />
                    </div>
                  );
                })}
              </div>
            )}

            <div className="space-y-1.5">
              <label
                htmlFor="teacher-grader-comment"
                className="block text-xs font-bold text-[#57534E] dark:text-[#A1A1AA]"
              >
                Lời phê &amp; hướng dẫn sửa bài của Giáo viên (hỗ trợ công thức)
              </label>
              <textarea
                id="teacher-grader-comment"
                rows={3}
                value={graderComment}
                onChange={(e) => setGraderComment(e.target.value)}
                placeholder="Nhập nhận xét chi tiết và gợi ý sửa bài cho học sinh..."
                className="w-full rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#D8D0C5] dark:border-[#3F3F46] px-3.5 py-2.5 text-xs sm:text-sm leading-relaxed text-[#1C1917] dark:text-[#F4F4F5] focus:border-[#F97316] dark:focus:border-[#FB923C] outline-none resize-y"
              />
            </div>

            <div className="p-3 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A] space-y-1 text-[#1C1917] dark:text-[#F4F4F5]">
              <div className="text-[11px] font-mono text-[#F97316] dark:text-[#FB923C] font-bold">
                MINH HỌA CÔNG THỨC CHUẨN ĐÍNH KÈM TRONG LỜI PHÊ:
              </div>
              <MathFormula latex="I\left(-\frac{b}{2a}; -\frac{\Delta}{4a}\right)" />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <div className="flex items-center gap-2 text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                <span>Thưởng XP khích lệ:</span>
                <select
                  aria-label="Chọn mức thưởng XP khích lệ"
                  value={graderXpBonus}
                  onChange={(e) => setGraderXpBonus(Number(e.target.value))}
                  className="rounded-lg bg-[#FAF7F2] dark:bg-[#202024] border border-[#D8D0C5] dark:border-[#3F3F46] px-2.5 py-1.5 font-mono text-xs text-[#1C1917] dark:text-[#F4F4F5]"
                >
                  <option value={0}>0 XP</option>
                  <option value={30}>+30 XP</option>
                  <option value={50}>+50 XP Xuất sắc</option>
                </select>
              </div>

              <UiverseMagicButton
                variant="emerald"
                className="w-full sm:w-auto"
                onClick={() => {
                  if (!activeClassroom) return;
                  teacherGradeSubmission(
                    activeClassroom.id,
                    gradingContext.assignmentId,
                    gradingContext.submission.id,
                    {
                      finalScoreScale10: totalRubricCalculatedScore,
                      rubricScores: graderRubricScores,
                      teacherFeedbackComment: graderComment,
                      xpBonusAwarded: graderXpBonus,
                    }
                  );
                  setGradingContext(null);
                }}
              >
                ✓ Lưu Điểm ({totalRubricCalculatedScore}/10) &amp; Trả Bài Cho Học Sinh
              </UiverseMagicButton>
            </div>
          </div>
        )}
      </UiverseGlassModal>

      {/* ============================================================================
          MODAL 3: A4 GD&ĐT EXAM PRINT & OMR SHEET PREVIEW (NO window.open)
          ============================================================================ */}
      <UiverseGlassModal
        isOpen={!!printPreviewHtml}
        onClose={() => setPrintPreviewHtml(null)}
        title={`🖨️ Xem Trước Bản In Đề Thi Chuẩn A4 Bộ GD&ĐT — Mã Đề ${printPreviewCode}`}
        maxWidthClass="max-w-4xl"
      >
        {printPreviewHtml && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A]">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#1C1917] dark:text-[#F4F4F5] cursor-pointer">
                <input
                  type="checkbox"
                  checked={includePrintAnswerKey}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setIncludePrintAnswerKey(checked);
                    handleOpenA4Preview(
                      printPreviewCode as '101' | '102' | '103' | '104',
                      checked
                    );
                  }}
                  className="accent-[#F97316]"
                />
                <span>Kèm Bảng Đáp Án Chấm Nhanh Ở Cuối Đề</span>
              </label>

              <div className="flex items-center gap-2">
                {(['101', '102', '103', '104'] as const).map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => handleOpenA4Preview(code, includePrintAnswerKey)}
                    className={`px-2.5 py-1 rounded-lg font-mono text-xs font-bold cursor-pointer ${
                      printPreviewCode === code
                        ? 'bg-[#F97316] text-white'
                        : 'bg-[#FFFDF9] dark:bg-[#18181B] text-[#57534E] dark:text-[#A1A1AA] border border-[#D8D0C5] dark:border-[#3F3F46]'
                    }`}
                  >
                    Mã {code}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-[#D8D0C5] dark:border-[#3F3F46] overflow-hidden bg-white h-[440px]">
              <iframe
                title={`A4 Exam Preview ${printPreviewCode}`}
                srcDoc={printPreviewHtml}
                className="w-full h-full border-0"
              />
            </div>

            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setPrintPreviewHtml(null)}
                className="px-4 py-2 rounded-xl border border-[#E6E0D4] dark:border-[#3F3F46] text-xs font-semibold text-[#57534E] dark:text-[#A1A1AA] cursor-pointer"
              >
                Đóng
              </button>
              <UiverseMagicButton
                variant="emerald"
                onClick={() =>
                  handlePrintExamA4Now(
                    printPreviewCode as '101' | '102' | '103' | '104'
                  )
                }
              >
                🖨️ In / Lưu File PDF Ngay (A4)
              </UiverseMagicButton>
            </div>
          </div>
        )}
      </UiverseGlassModal>

      {/* ============================================================================
          MODAL 4: STUDENT TEMPORARY PASSWORD CREDENTIALS HANDOFF
          ============================================================================ */}
      <UiverseGlassModal
        isOpen={!!tempPassModalData}
        onClose={() => setTempPassModalData(null)}
        title="🔑 Cấp Lại Mật Khẩu Tạm Thời Cho Học Sinh Trong Lớp"
        tone="warning"
      >
        {tempPassModalData && (
          <div className="space-y-4 text-xs sm:text-sm text-[#3F3B36] dark:text-[#D4D4D8]">
            <p className="text-xs text-[#57534E] dark:text-[#A1A1AA] leading-relaxed">
              Mật khẩu cũ và các phiên đăng nhập trước đó của học sinh{' '}
              <strong className="text-[#1C1917] dark:text-[#F4F4F5]">
                {tempPassModalData.studentFullName}
              </strong>{' '}
              đã được thu hồi an toàn. Thầy/Cô hãy trao thông tin đăng nhập tạm thời dưới đây trực tiếp cho học sinh tại lớp:
            </p>

            <div className="p-4 rounded-2xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#FDE68A] dark:border-amber-700/60 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#57534E] dark:text-[#A1A1AA]">
                  Tên đăng nhập (Username):
                </span>
                <code className="font-mono text-sm font-extrabold text-[#1C1917] dark:text-[#F4F4F5] select-all">
                  {tempPassModalData.username}
                </code>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-[#E6E0D4] dark:border-[#27272A]">
                <span className="text-xs font-semibold text-[#57534E] dark:text-[#A1A1AA]">
                  Mật khẩu tạm thời:
                </span>
                <div className="flex items-center gap-2">
                  <code className="px-3 py-1.5 rounded-xl bg-[#FFFBEB] dark:bg-amber-950/60 border border-[#F97316]/50 font-mono text-base font-black tracking-wider text-[#C2410C] dark:text-[#FDBA74] select-all">
                    {tempPassModalData.temporaryPassword}
                  </code>
                  <button
                    type="button"
                    onClick={() => handleCopyTempCredentials(tempPassModalData.temporaryPassword)}
                    className="px-3 py-1.5 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-white font-mono text-xs font-bold cursor-pointer transition-colors"
                  >
                    {copiedTempPass ? '✓ Đã chép' : '📋 Sao chép'}
                  </button>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={() =>
                  handleCopyTempCredentials(
                    `Tài khoản Deep Learning THPT — Username: ${tempPassModalData.username} | Mật khẩu tạm: ${tempPassModalData.temporaryPassword}`
                  )
                }
                className="text-xs font-bold text-[#059669] dark:text-[#34D399] hover:underline cursor-pointer"
              >
                📋 Sao chép cả Username &amp; Mật khẩu
              </button>
              <UiverseMagicButton size="sm" onClick={() => setTempPassModalData(null)}>
                Đóng cửa sổ
              </UiverseMagicButton>
            </div>
          </div>
        )}
      </UiverseGlassModal>

      <UiverseGlassModal
        isOpen={!!pendingDeleteClassroom}
        onClose={() => setPendingDeleteClassroom(null)}
        title="Xác nhận xóa lớp học"
        maxWidthClass="max-w-md"
      >
        {pendingDeleteClassroom && (
          <div className="space-y-4">
            <p className="text-xs sm:text-sm text-[#57534E] dark:text-[#D4D4D8] leading-relaxed">
              Bạn có chắc chắn muốn xóa lớp{' '}
              <strong className="text-[#1C1917] dark:text-[#F4F4F5]">
                {pendingDeleteClassroom.className}
              </strong>
              ? Toàn bộ danh sách học sinh, bài tập và điểm số trong lớp sẽ bị gỡ bỏ.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingDeleteClassroom(null)}
                className="px-4 py-2 rounded-xl border border-[#DFD7C8] dark:border-[#3F3F46] text-xs font-semibold cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={() => {
                  const id = pendingDeleteClassroom.id;
                  setPendingDeleteClassroom(null);
                  teacherDeleteClassroom(id);
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
              >
                Xác nhận xóa lớp
              </button>
            </div>
          </div>
        )}
      </UiverseGlassModal>
    </div>
  );
};

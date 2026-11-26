import React, { useState, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import {
  UiverseMagicButton,
  UiverseNeoBrutalButton,
  UiverseSpotlightBentoCard,
  UiverseSegmentedTabs,
  UiverseFloatingInput,
  UiverseArmorToggle,
  UiverseTrustShield,
  UiverseEloBadge,
  UiverseGlassModal,
  UiverseClassroomInviteTicket,
  UiverseEmptyState,
} from '../components/uiverse';
import { MathFormula } from '../components/uiverse/MathFormula';
import { FptBrandBadge } from '../components/branding/FptBrandMark';
import {
  generateFourExamPackets,
  generateAlgorithmicIsomorphicQuestion,
} from '../utils/fairnessEngine';
import {
  buildA4ExamPrintHtml,
  printExamPaperHtml,
} from '../utils/examPrintEngine';
import {
  quickSanityCheckQuestionWithGemini,
  type SanityCheckResult,
} from '../services/geminiSanityChecker';
import type {
  AssignmentDeliveryMode,
  GeneratedQuestionInstance,
  GradingRubricCriterion,
  Question,
  StudentHomeworkSubmission,
  TextbookSet,
  UploadedAttachmentFile,
} from '../types';

function formatClassroomLabel(name?: string, fallback = 'THPT'): string {
  const trimmed = (name || fallback).trim();
  return /^lớp\b/i.test(trimmed) ? trimmed : `Lớp ${trimmed}`;
}

export const TeacherPortal: React.FC = () => {
  const {
    currentUser,
    subjects,
    questions,
    classrooms,
    teacherCreateClassroom,
    teacherAddStudentToClass,
    teacherUpdateStudentRoster,
    teacherCreateAssignment,
    teacherGradeSubmission,
    adminCreateQuestion,
    setRoute,
    addToast,
  } = useApp();

  // Active LMS Tab when VERIFIED_EDUCATOR
  const [activeTab, setActiveTab] = useState<
    'classrooms' | 'roster' | 'assignments' | 'gradebook' | 'analytics'
  >('classrooms');

  // Selected Classroom
  const myClassrooms = useMemo(() => {
    if (!currentUser) return classrooms;
    if (currentUser.role === 'SUPER_ADMIN') return classrooms;
    const owned = classrooms.filter((c) => c.teacherId === currentUser.id);
    return owned.length > 0 ? owned : classrooms;
  }, [classrooms, currentUser]);

  const [selectedClassId, setSelectedClassId] = useState<string>(
    myClassrooms[0]?.id || 'cls_fpt_10a5'
  );

  const activeClassroom = useMemo(
    () =>
      myClassrooms.find((c) => c.id === selectedClassId) ||
      myClassrooms[0] ||
      classrooms[0],
    [myClassrooms, classrooms, selectedClassId]
  );

  // Tab 1: Create New Classroom Form State
  const [newClassName, setNewClassName] = useState('THPT-A2 — Tổ hợp Toán - Hóa - Sinh');
  const [newSchoolName, setNewSchoolName] = useState(
    currentUser?.schoolName || 'THPT FPT Hòa Lạc'
  );
  const [newTextbook, setNewTextbook] = useState<TextbookSet>('KNTT');
  const [newPrimarySubject, setNewPrimarySubject] = useState('math10');
  const [newAnnouncement, setNewAnnouncement] = useState(
    '📢 Lịch kiểm tra định kỳ 15 phút đề Đẳng cấu vào tối Thứ Năm hàng tuần.'
  );

  // Tab 2: Student Roster CRM Filter & Add Student State
  const [rosterFilter, setRosterFilter] = useState<
    'ALL' | 'EXCELLENT' | 'AT_RISK' | 'UNSUBMITTED'
  >('ALL');
  const [rosterSearch, setRosterSearch] = useState('');
  const [addStuName, setAddStuName] = useState('');
  const [addStuEmail, setAddStuEmail] = useState('');
  const [addStuGroup, setAddStuGroup] = useState('Tổ 1');
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});

  // Tab 3: Homework & Isomorphic Assignment Publisher Modal State
  const [createAsgModalOpen, setCreateAsgModalOpen] = useState(false);
  const [asgBuilderTab, setAsgBuilderTab] = useState<'questions' | 'upload' | 'settings'>(
    'questions'
  );
  const [asgTitle, setAsgTitle] = useState(
    'Bài tập Chuyên đề: Hệ thức lượng trong tam giác & Định luật Newton'
  );
  const [asgDesc, setAsgDesc] = useState(
    'Học sinh hoàn thành các câu hỏi biến số động đẳng cấu và trình bày lời giải tự luận.'
  );
  const [asgSubjectId, setAsgSubjectId] = useState('math10');
  const [asgMode, setAsgMode] = useState<AssignmentDeliveryMode>(
    'HYBRID_WORKSHEET_UPLOAD'
  );
  const [asgDuration, setAsgDuration] = useState(30);
  const [asgDueDate, setAsgDueDate] = useState('2026-11-28 21:00 UTC');
  const [asgStrictAntiCheat, setAsgStrictAntiCheat] = useState(true);
  const [asgAllowFormula, setAsgAllowFormula] = useState(true);
  const [selectedQuestionIds, setSelectedQuestionIds] = useState<string[]>([
    'q_math_1',
    'q_phys_1',
  ]);
  const [uploadedFiles, setUploadedFiles] = useState<UploadedAttachmentFile[]>([
    {
      id: 'att_init_1',
      fileName: 'Phieu_Bai_Tap_He_Thuc_Luong_THPT.pdf',
      fileType: 'PDF_WORKSHEET',
      fileSizeKb: 380,
      previewContentOrDataUrl:
        'Câu 1 (5.0đ): Cho tam giác ABC có cạnh b, c và góc A biến thiên theo mã đề. Tính cạnh a và bán kính R.\nCâu 2 (5.0đ): Giải bài toán thực tế đo chiều cao tháp truyền hình.',
      uploadedAt: 'Hôm nay',
    },
  ]);
  const [rubricList, setRubricList] = useState<GradingRubricCriterion[]>([
    {
      id: 'rub_1',
      criterionTitle: 'Áp dụng đúng công thức Định lý Cosin & Định lý Sin',
      maxPoints: 5.0,
    },
    {
      id: 'rub_2',
      criterionTitle: 'Biến đổi số liệu chính xác & kết luận đầy đủ đơn vị',
      maxPoints: 5.0,
    },
  ]);
  const [newRubricTitle, setNewRubricTitle] = useState('');
  const [newRubricMax, setNewRubricMax] = useState(2.5);

  // Quick Inline Question Creation inside Assignment Modal
  const [quickQPrompt, setQuickQPrompt] = useState('');
  const [quickQLatex, setQuickQLatex] = useState('a^2 = b^2 + c^2 - 2bc\\cos A');

  // Tab 4: Rubric Grader Drawer State
  const [gradingContext, setGradingContext] = useState<{
    assignmentId: string;
    submission: StudentHomeworkSubmission;
    rubricCriteria: GradingRubricCriterion[];
  } | null>(null);
  const [graderRubricScores, setGraderRubricScores] = useState<Record<string, number>>(
    {}
  );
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
      questions.find((q) => q.id === labQuestionId) ||
      parameterizedQuestions[0] ||
      questions[0],
    [questions, parameterizedQuestions, labQuestionId]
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
              Khu Vực Dành Riêng Cho Giáo Viên Đã Xác Thực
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

  // ============================================================================
  // TEACHER LMS SUITE — 5 TABS
  // ============================================================================
  const filteredRoster = (activeClassroom?.students || []).filter((st) => {
    if (
      rosterSearch.trim() &&
      !st.fullName.toLowerCase().includes(rosterSearch.toLowerCase()) &&
      !st.email.toLowerCase().includes(rosterSearch.toLowerCase())
    ) {
      return false;
    }
    if (rosterFilter === 'EXCELLENT') return st.rosterStatus === 'EXCELLENT';
    if (rosterFilter === 'AT_RISK') return st.rosterStatus === 'AT_RISK';
    if (rosterFilter === 'UNSUBMITTED')
      return st.assignmentsSubmitted < st.assignmentsTotal;
    return true;
  });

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

  const handlePublishAssignment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeClassroom || !asgTitle.trim()) return;
    teacherCreateAssignment(activeClassroom.id, {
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
    });
    setCreateAsgModalOpen(false);
  };

  const handleAttachmentFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const newAtt: UploadedAttachmentFile = {
      id: `att_${Date.now()}`,
      fileName: file.name,
      fileType: file.name.endsWith('.py')
        ? 'PYTHON_STARTER'
        : file.name.endsWith('.pdf')
        ? 'PDF_WORKSHEET'
        : 'IMAGE_PROBLEM',
      fileSizeKb: Math.max(12, Math.round(file.size / 1024)),
      previewContentOrDataUrl: `Đã đính kèm tệp bài tập "${file.name}" (${Math.max(
        12,
        Math.round(file.size / 1024)
      )} KB).`,
      uploadedAt: 'Vừa tải lên',
    };
    setUploadedFiles((prev) => [...prev, newAtt]);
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
    setGraderComment(
      submission.teacherFeedbackComment ||
        'Lời giải trình bày rõ ràng, biến đổi công thức đúng chuẩn SGK Cấp THPT.'
    );
    setGraderXpBonus(submission.xpBonusAwarded || 40);
    setGradingContext({ assignmentId, submission, rubricCriteria });
  };

  const totalRubricCalculatedScore = useMemo(() => {
    if (!gradingContext) return 9.0;
    const sum = Object.values(graderRubricScores).reduce((a, b) => a + b, 0);
    return Math.min(10, Number(sum.toFixed(1)));
  }, [gradingContext, graderRubricScores]);

  return (
    <div className="max-w-[1440px] mx-auto px-6 py-8 space-y-8">
      {/* Top Educator Header */}
      <UiverseSpotlightBentoCard spotlightColor="rgba(5, 150, 105, 0.14)">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 font-mono text-xs font-extrabold text-[#059669] dark:text-[#34D399]">
              <FptBrandBadge label="FPT SCHOOL TEACHER LMS" compact />
              <span>👩‍🏫 TEACHER LMS CLASSROOM & HOMEWORK SUITE</span>
              <span>·</span>
              <span>Giáo viên: {currentUser.fullName}</span>
              <span>·</span>
              <span>Trường: {currentUser.schoolName}</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1C1917] dark:text-[#F4F4F5]">
              Không Gian Quản Lý Lớp Học, Giao Bài Tập Đẳng Cấu & Sổ Điểm Rubric
            </h1>
          </div>

          {/* Class Selector Strip */}
          <div className="flex flex-wrap items-center gap-3">
            <label className="text-xs font-bold text-[#57534E] dark:text-[#A1A1AA]">Lớp đang chọn:</label>
            <select
              aria-label="Chọn lớp học đang phụ trách"
              value={activeClassroom?.id || ''}
              onChange={(e) => setSelectedClassId(e.target.value)}
              className="rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border-2 border-[#F97316] dark:border-[#FB923C] px-3.5 py-2 text-xs font-extrabold text-[#1C1917] dark:text-[#F4F4F5] outline-none"
            >
              {myClassrooms.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  {cls.className} (Mã: {cls.inviteCode})
                </option>
              ))}
            </select>

            <UiverseMagicButton
              variant="emerald"
              size="sm"
              onClick={() => setCreateAsgModalOpen(true)}
            >
              ➕ Upload Bài Tập / Tạo Đề Kiểm Tra Mới
            </UiverseMagicButton>
          </div>
        </div>

        {/* 5 LMS Navigation Tabs */}
        <div className="pt-6 mt-6 border-t border-[#E6E0D4] dark:border-[#27272A]">
          <UiverseSegmentedTabs
            tabs={[
              {
                id: 'classrooms',
                label: '1. Tổng Quan Lớp Học & Mã Mời',
                count: myClassrooms.length,
              },
              {
                id: 'roster',
                label: '2. Quản Lý Học Sinh (Student Roster)',
                count: activeClassroom?.students.length || 0,
              },
              {
                id: 'assignments',
                label: '3. Upload Bài Tập & Đề Đẳng Cấu',
                count: activeClassroom?.assignments.length || 0,
              },
              {
                id: 'gradebook',
                label: '4. Chấm Bài Rubric & Thẩm Định Bất Thường',
                count:
                  activeClassroom?.assignments.reduce(
                    (acc, a) => acc + a.submissions.length,
                    0
                  ) || 0,
              },
              {
                id: 'analytics',
                label: '5. Phổ Điểm Lớp & Xuất Sổ Điểm',
              },
            ]}
            activeId={activeTab}
            onChange={(id) => setActiveTab(id as any)}
          />
        </div>
      </UiverseSpotlightBentoCard>

      {/* Active Classroom Invite Ticket */}
      {activeClassroom && (
        <>
          <UiverseClassroomInviteTicket
            inviteCode={activeClassroom.inviteCode}
            className={activeClassroom.className}
            schoolName={activeClassroom.schoolName}
            teacherFullName={activeClassroom.teacherFullName}
            studentCount={activeClassroom.students.length}
          />

          {/* Teacher Operations Summary Strip */}
          {(() => {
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
                    Việc cần xử lý hôm nay · {activeClassroom.className}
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
              Danh Sách Các Lớp Học Cấp 3 (THPT) Đang Phụ Trách ({myClassrooms.length} lớp)
            </h2>
            {myClassrooms.map((cls) => {
              const isSelected = cls.id === activeClassroom?.id;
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
                        MÃ LỚP: {cls.inviteCode} · BỘ SÁCH: {cls.textbookSet}
                      </span>
                      <h3 className="font-display text-lg font-extrabold text-[#1C1917] dark:text-[#F4F4F5]">
                        {cls.className}
                      </h3>
                      <p className="text-xs text-[#57534E] dark:text-[#A1A1AA]">{cls.schoolName}</p>
                    </div>
                    <div className="flex items-center gap-2">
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
                          setCreateAsgModalOpen(true);
                        }}
                      >
                        📤 Giao Bài Tập
                      </UiverseMagicButton>
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A] text-xs text-[#3F3B36] dark:text-[#D4D4D8]">
                    {cls.announcementBanner}
                  </div>
                </div>
              );
            })}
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
              <UiverseFloatingInput
                label="Tên Lớp Học (VD: THPT-A2 — Tổ hợp Toán - Hóa - Sinh)"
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
                  <label className="text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5] block mb-1">
                    Bộ Sách Giáo Khoa
                  </label>
                  <select
                    aria-label="Chọn bộ sách giáo khoa cho lớp mới"
                    value={newTextbook}
                    onChange={(e) => setNewTextbook(e.target.value as TextbookSet)}
                    className="w-full min-w-0 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#D8D0C5] dark:border-[#3F3F46] px-3 py-2.5 text-xs font-semibold text-[#1C1917] dark:text-[#F4F4F5]"
                  >
                    <option value="KNTT">Kết nối tri thức (KNTT)</option>
                    <option value="CTST">Chân trời sáng tạo (CTST)</option>
                    <option value="CD">Cánh diều (CD)</option>
                  </select>
                </div>
                <div className="min-w-0">
                  <label className="text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5] block mb-1">
                    Môn Học Trọng Tâm
                  </label>
                  <select
                    aria-label="Chọn môn học trọng tâm cho lớp mới"
                    value={newPrimarySubject}
                    onChange={(e) => setNewPrimarySubject(e.target.value)}
                    className="w-full min-w-0 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#D8D0C5] dark:border-[#3F3F46] px-3 py-2.5 text-xs font-semibold text-[#1C1917] dark:text-[#F4F4F5]"
                  >
                    {subjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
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

      {/* ============================================================================
          TAB 2: STUDENT ROSTER CRM & PEDAGOGICAL ACTIONS
          ============================================================================ */}
      {activeTab === 'roster' && activeClassroom && (
        <div className="space-y-6">
          {/* Add Student + Filter Bar */}
          <UiverseSpotlightBentoCard className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-xl font-extrabold text-[#1C1917] dark:text-[#F4F4F5]">
                  Danh Sách Học Sinh {formatClassroomLabel(activeClassroom.className)} (
                  {filteredRoster.length} học sinh)
                </h2>
                <p className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
                  Theo dõi tiến độ làm bài tập, điểm trung bình, chỉ số công bằng Trust Score và
                  cấp lượt thi lại đề đẳng cấu mới khi học sinh gặp sự cố mạng.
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
                      ? '🌟 Xuất sắc'
                      : f === 'AT_RISK'
                      ? '⚠️ Cần kèm cặp (At-Risk)'
                      : '⏳ Chưa nộp đủ bài'}
                  </button>
                ))}
              </div>
            </div>

            {/* Quick Add Student to Class */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 pt-2 border-t border-[#E6E0D4] dark:border-[#27272A] items-end">
              <div className="md:col-span-4">
                <UiverseFloatingInput
                  label="Họ và tên Học sinh mới..."
                  value={addStuName}
                  onChange={(e) => setAddStuName(e.target.value)}
                />
              </div>
              <div className="md:col-span-4">
                <UiverseFloatingInput
                  label="Email Học sinh (VD: hocsinh10a5@gmail.com)"
                  value={addStuEmail}
                  onChange={(e) => setAddStuEmail(e.target.value)}
                />
              </div>
              <div className="md:col-span-2">
                <select
                  aria-label="Chọn tổ nhóm cho học sinh mới"
                  value={addStuGroup}
                  onChange={(e) => setAddStuGroup(e.target.value)}
                  className="w-full rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#D8D0C5] dark:border-[#3F3F46] px-3 py-3 text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5]"
                >
                  <option value="Tổ 1">Tổ 1</option>
                  <option value="Tổ 2">Tổ 2</option>
                  <option value="Tổ 3">Tổ 3</option>
                  <option value="Đội tuyển HSG">Đội tuyển HSG</option>
                </select>
              </div>
              <div className="md:col-span-2">
                <UiverseMagicButton
                  variant="emerald"
                  className="w-full"
                  onClick={() => {
                    if (!addStuName.trim() || !addStuEmail.trim()) return;
                    teacherAddStudentToClass(activeClassroom.id, {
                      fullName: addStuName,
                      email: addStuEmail,
                      groupTeamName: addStuGroup,
                    });
                    setAddStuName('');
                    setAddStuEmail('');
                  }}
                >
                  ➕ Thêm Vào Lớp
                </UiverseMagicButton>
              </div>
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
                    ? 'Không có học sinh nào khớp bộ lọc trạng thái này'
                    : 'Lớp học chưa có học sinh nào trong danh sách'
                }
                description={
                  rosterFilter !== 'ALL'
                    ? 'Thử chuyển về "Tất cả" để xem toàn bộ sĩ số lớp học hiện tại.'
                    : 'Chia sẻ mã mời lớp ở trên hoặc thêm nhanh học sinh vào lớp bằng biểu mẫu phía trên.'
                }
                actionLabel={rosterFilter !== 'ALL' ? 'Hiển thị tất cả học sinh' : undefined}
                onAction={rosterFilter !== 'ALL' ? () => setRosterFilter('ALL') : undefined}
              />
            ) : (
              filteredRoster.map((st) => (
              <div
                key={st.userId}
                className="p-5 rounded-2xl bg-[#FFFDF9] dark:bg-[#18181B] border border-[#E6E0D4] dark:border-[#27272A] shadow-sm space-y-4"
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
                        {st.rosterStatus}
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
                        Tiến độ bài tập:{' '}
                        <strong className="text-[#1C1917] dark:text-[#F4F4F5]">
                          {st.assignmentsSubmitted}/{st.assignmentsTotal} bài
                        </strong>
                      </span>
                      <span>·</span>
                      <span>
                        Điểm TB Lớp:{' '}
                        <strong className="text-[#059669] dark:text-[#34D399]">
                          {st.averageClassScore10}/10
                        </strong>
                      </span>
                      <span>·</span>
                      <span>
                        Lượt thi lại (Fair Retake):{' '}
                        <strong className="text-[#B45309] dark:text-[#FBBF24]">
                          {st.retakeTokensGranted} lượt
                        </strong>
                      </span>
                    </div>
                  </div>

                  {/* Quick Pedagogical Buttons */}
                  <div className="flex flex-wrap items-center gap-2">
                    <UiverseMagicButton
                      variant="emerald"
                      size="sm"
                      onClick={() =>
                        teacherUpdateStudentRoster(activeClassroom.id, st.userId, {
                          xpBonusDelta: 30,
                        })
                      }
                    >
                      🎁 Thưởng +30 XP Động Viên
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
                      🔄 Cấp Lượt Làm Lại Đề Mới (Fair Retake)
                    </UiverseNeoBrutalButton>
                  </div>
                </div>

                {/* Teacher Private Note Input */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-2 border-t border-[#E6E0D4] dark:border-[#27272A]">
                  <div className="flex-1">
                    <UiverseFloatingInput
                      label="Ghi chú sư phạm riêng của Giáo viên về học sinh này..."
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
                    💾 Lưu Ghi Chú
                  </UiverseNeoBrutalButton>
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
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-xl font-extrabold text-[#1C1917] dark:text-[#F4F4F5]">
                Kho Bài Tập & Đề Kiểm Tra Đẳng Cấu Đã Giao ({activeClassroom.assignments.length}{' '}
                bài)
              </h2>
              <p className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
                Hỗ trợ giao đề đẳng cấu tự sinh số liệu riêng cho từng học sinh hoặc đính kèm
                phiếu bài tập PDF / LaTeX / Python kèm thang điểm Rubric.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <UiverseNeoBrutalButton
                accent="amber"
                onClick={handleGenerateFourExamCodes}
              >
                ⚡ Tạo Bộ 4 Mã Đề Kiểm Tra (Mã 101, 102, 103, 104)
              </UiverseNeoBrutalButton>
              <UiverseNeoBrutalButton
                accent="cyan"
                onClick={() => handleOpenA4Preview(activePacketCode)}
              >
                🖨️ Xuất Đề In Giấy A4 (GD&ĐT)
              </UiverseNeoBrutalButton>
              <UiverseMagicButton
                variant="emerald"
                onClick={() => setCreateAsgModalOpen(true)}
              >
                ➕ Upload Bài Tập / Tạo Đề Kiểm Tra Mới
              </UiverseMagicButton>
            </div>
          </div>

          {/* MODULE 6 & MODULE 8: PHÒNG THÍ NGHIỆM ĐỀ TOÁN & TRÌNH XUẤT 4 MÃ ĐỀ TỨC THÌ (0MS) */}
          <UiverseSpotlightBentoCard spotlightColor="rgba(249, 115, 22, 0.14)">
            <div className="space-y-4">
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
                    value={labQuestionId}
                    onChange={(e) => {
                      setLabQuestionId(e.target.value);
                      setSanityResult(null);
                    }}
                    className="max-w-full sm:max-w-[340px] rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#D8D0C5] dark:border-[#3F3F46] px-3 py-2 text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5]"
                  >
                    {parameterizedQuestions.map((q) => (
                      <option key={q.id} value={q.id}>
                        [{q.subjectId.toUpperCase()}] {q.topicName}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={handleTeacherSanityCheck}
                    disabled={sanityBusy}
                    className="px-3 py-2 rounded-xl bg-[#FFFDF9] dark:bg-[#202024] hover:bg-[#FFF7ED] dark:hover:bg-orange-950/50 border border-[#F97316]/40 dark:border-orange-700/60 font-mono text-xs font-bold text-[#C2410C] dark:text-[#FB923C] cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {sanityBusy ? '⏳ Đang soi...' : '🔍 Soi Nhanh Bằng Gemini'}
                  </button>
                </div>
              </div>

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
                    {liveLabInstance.renderedContent}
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
                          {opt.label}. {opt.text}{' '}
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

          <div className="space-y-4">
            {activeClassroom.assignments.length === 0 ? (
              <UiverseEmptyState
                emoji="📝"
                title="Lớp học chưa có bài tập hoặc đề kiểm tra nào"
                description="Tạo đề đẳng cấu tự sinh tham số riêng cho từng học sinh hoặc tải lên phiếu bài tập PDF / Python kèm Rubric."
                actionLabel="➕ Tạo Bài Tập / Đề Kiểm Tra Mới"
                onAction={() => setCreateAsgModalOpen(true)}
              />
            ) : (
              activeClassroom.assignments.map((asg) => (
              <UiverseSpotlightBentoCard key={asg.id} className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 font-mono text-xs font-bold">
                      <span className="px-2.5 py-0.5 rounded bg-[#FFEDD5] dark:bg-orange-950/60 text-[#C2410C] dark:text-[#FB923C]">
                        {asg.deliveryMode}
                      </span>
                      <span className="text-[#059669] dark:text-[#34D399]">
                        ⏱️ {asg.durationMinutes} phút
                      </span>
                      <span className="text-[#B45309] dark:text-[#FBBF24]">📅 Hạn nộp: {asg.dueDate}</span>
                      {asg.strictAntiCheat && (
                        <span className="px-2 py-0.5 rounded bg-[#FFF1F2] dark:bg-rose-950/60 text-[#BE123C] dark:text-[#FB7185]">
                          🛡️ Giám Sát Liêm Chính Bật
                        </span>
                      )}
                    </div>
                    <h3 className="font-display text-lg font-extrabold text-[#1C1917] dark:text-[#F4F4F5]">
                      {asg.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-[#3F3B36] dark:text-[#D4D4D8]">{asg.description}</p>
                  </div>

                  <UiverseNeoBrutalButton
                    accent="indigo"
                    size="sm"
                    onClick={() => setActiveTab('gradebook')}
                  >
                    📝 Xem & Chấm {asg.submissions.length} Bài Nộp →
                  </UiverseNeoBrutalButton>
                </div>

                {/* Attachments & Rubric Preview */}
                {asg.attachments.length > 0 && (
                  <div className="p-3.5 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A] space-y-2">
                    <div className="font-mono text-xs font-bold text-[#F97316] dark:text-[#FB923C]">
                      📎 TỆP PHIẾU BÀI TẬP ĐÍNH KÈM ({asg.attachments.length} tệp):
                    </div>
                    {asg.attachments.map((att) => (
                      <div key={att.id} className="space-y-1">
                        <div className="text-xs font-extrabold text-[#1C1917] dark:text-[#F4F4F5]">
                          📄 {att.fileName} ({att.fileSizeKb} KB · {att.fileType})
                        </div>
                        <pre className="text-xs font-mono text-[#3F3B36] dark:text-[#D4D4D8] whitespace-pre-wrap bg-[#FFFDF9] dark:bg-[#18181B] p-2.5 rounded-lg border border-[#E6E0D4] dark:border-[#27272A]">
                          {att.previewContentOrDataUrl}
                        </pre>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-bold text-[#57534E] dark:text-[#A1A1AA]">Thang điểm Rubric:</span>
                  {asg.rubricCriteria.map((rc) => (
                    <span
                      key={rc.id}
                      className="px-2.5 py-1 rounded-lg bg-[#FFFBEB] dark:bg-amber-950/40 border border-[#FDE68A] dark:border-amber-700/50 font-mono text-[11px] font-bold text-[#B45309] dark:text-[#FBBF24]"
                    >
                      {rc.criterionTitle} ({rc.maxPoints}đ)
                    </span>
                  ))}
                </div>
              </UiverseSpotlightBentoCard>
              ))
            )}
          </div>
        </div>
      )}

      {/* ============================================================================
          TAB 4: SUBMISSIONS & RUBRIC GRADEBOOK WITH ANTI-CHEAT TELEMETRY
          ============================================================================ */}
      {activeTab === 'gradebook' && activeClassroom && (
        <div className="space-y-6">
          {activeClassroom.assignments.length === 0 ? (
            <UiverseEmptyState
              emoji="📊"
              title="Chưa có bài tập nào để chấm điểm trong sổ điểm"
              description="Hãy giao ít nhất một bài tập hoặc đề kiểm tra đẳng cấu ở tab Kho Bài Tập trước khi theo dõi bài nộp."
              actionLabel="➕ Tạo Bài Tập / Đề Kiểm Tra Mới"
              onAction={() => setCreateAsgModalOpen(true)}
            />
          ) : (
            activeClassroom.assignments.map((asg) => (
            <UiverseSpotlightBentoCard key={asg.id} className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-mono text-xs font-bold text-[#F97316] dark:text-[#FB923C]">
                    BÀI TẬP: {asg.deliveryMode} · HẠN NỘP: {asg.dueDate}
                  </span>
                  <h3 className="font-display text-lg font-extrabold text-[#1C1917] dark:text-[#F4F4F5]">
                    {asg.title} ({asg.submissions.length} bài nộp)
                  </h3>
                </div>
              </div>

              {asg.submissions.length === 0 ? (
                <UiverseEmptyState
                  compact
                  emoji="⏳"
                  title="Chưa có học sinh nào nộp bài cho nhiệm vụ này"
                  description="Khi học sinh hoàn thành bài làm trong lớp, hệ thống sẽ tự động đồng bộ bài nộp và chỉ số chống gian lận về đây."
                />
              ) : (
                <div className="space-y-3">
                  {asg.submissions.map((sub) => (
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
                                sub.gradingStatus === 'PENDING_TEACHER_REVIEW'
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

                        <div className="flex items-center gap-3">
                          <div className="text-right">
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
                            ✍️ Chấm Rubric & Sửa Bài
                          </UiverseMagicButton>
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
            ))
          )}
        </div>
      )}

      {/* ============================================================================
          TAB 5: CLASS ANALYTICS & EXPORT CSV / JSON GRADEBOOK
          ============================================================================ */}
      {activeTab === 'analytics' && activeClassroom && (
        <UiverseSpotlightBentoCard className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-xl font-extrabold text-[#1C1917] dark:text-[#F4F4F5]">
                Thống Kê Sổ Điểm & Xuất Báo Cáo {formatClassroomLabel(activeClassroom.className)}
              </h2>
              <p className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
                Tổng hợp điểm trung bình thang 10, tiến độ bài tập và chỉ số công bằng của toàn
                bộ học sinh trong lớp.
              </p>
            </div>
            <UiverseNeoBrutalButton
              accent="amber"
              size="sm"
              onClick={() => {
                const csvHeader =
                  'HoTen,Email,ToNhom,SoBaiDaNop,DiemTBThang10,ELO,TrustScore\n';
                const csvRows = activeClassroom.students
                  .map(
                    (s) =>
                      `"${s.fullName}",${s.email},"${s.groupTeamName}",${s.assignmentsSubmitted}/${s.assignmentsTotal},${s.averageClassScore10},${s.eloRating},${s.trustScore}%`
                  )
                  .join('\n');
                try {
                  navigator.clipboard?.writeText(csvHeader + csvRows);
                } catch {}
                addToast(
                  'success',
                  'Đã sao chép Bảng điểm CSV vào bộ nhớ tạm!',
                  'Thầy/Cô có thể dán trực tiếp vào Excel hoặc Google Sheets.'
                );
              }}
            >
              📥 Xuất & Sao Chép Bảng Điểm Cả Lớp (CSV / Excel)
            </UiverseNeoBrutalButton>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs font-mono">
              <thead>
                <tr className="border-b border-[#E6E0D4] dark:border-[#27272A] bg-[#F3EFE6]/60 dark:bg-[#202024] text-[#57534E] dark:text-[#A1A1AA] font-bold">
                  <th className="py-3 px-3">HỌ VÀ TÊN</th>
                  <th className="py-3 px-3">TỔ / NHÓM</th>
                  <th className="py-3 px-3">TIẾN ĐỘ BÀI TẬP</th>
                  <th className="py-3 px-3">ĐIỂM TB LỚP (10)</th>
                  <th className="py-3 px-3">ELO / XP</th>
                  <th className="py-3 px-3">TRUST SCORE</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6E0D4] dark:divide-[#27272A]">
                {activeClassroom.students.map((st) => (
                  <tr key={st.userId} className="hover:bg-[#FAF7F2] dark:hover:bg-[#202024]/70">
                    <td className="py-3 px-3 font-sans font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                      {st.fullName}
                    </td>
                    <td className="py-3 px-3 text-[#57534E] dark:text-[#A1A1AA]">{st.groupTeamName}</td>
                    <td className="py-3 px-3 font-bold text-[#F97316] dark:text-[#FB923C]">
                      {st.assignmentsSubmitted}/{st.assignmentsTotal} bài
                    </td>
                    <td className="py-3 px-3 font-extrabold text-[#059669] dark:text-[#34D399]">
                      {st.averageClassScore10} / 10
                    </td>
                    <td className="py-3 px-3 text-[#B45309] dark:text-[#FBBF24]">
                      {st.eloRating} ELO · {st.xpPoints} XP
                    </td>
                    <td className="py-3 px-3 font-bold text-[#059669] dark:text-[#34D399]">
                      {st.trustScore}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </UiverseSpotlightBentoCard>
      )}

      {/* ============================================================================
          MODAL 1: HOMEWORK UPLOAD & ISOMORPHIC ASSIGNMENT BUILDER
          ============================================================================ */}
      <UiverseGlassModal
        isOpen={createAsgModalOpen}
        onClose={() => setCreateAsgModalOpen(false)}
        title="📤 Upload Bài Tập & Tạo Đề Kiểm Tra Đẳng Cấu Cho Lớp"
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handlePublishAssignment} className="space-y-4 min-w-0">
          <UiverseSegmentedTabs
            tabs={[
              { id: 'questions', label: '1. Câu Hỏi Đẳng Cấu' },
              { id: 'upload', label: '2. File Đề & Rubric' },
              { id: 'settings', label: '3. Giám Sát & Hạn Nộp' },
            ]}
            activeId={asgBuilderTab}
            onChange={(id) => setAsgBuilderTab(id as any)}
          />

          <UiverseFloatingInput
            label="Tiêu đề Bài tập / Đề kiểm tra"
            value={asgTitle}
            onChange={(e) => setAsgTitle(e.target.value)}
          />

          {asgBuilderTab === 'questions' && (
            <div className="space-y-3 min-w-0">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <select
                  aria-label="Chọn môn học cho bài tập"
                  value={asgSubjectId}
                  onChange={(e) => setAsgSubjectId(e.target.value)}
                  className="w-full min-w-0 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#D8D0C5] dark:border-[#3F3F46] px-3 py-2.5 text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5]"
                >
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Chọn chế độ giao bài"
                  value={asgMode}
                  onChange={(e) => setAsgMode(e.target.value as AssignmentDeliveryMode)}
                  className="w-full min-w-0 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#D8D0C5] dark:border-[#3F3F46] px-3 py-2.5 text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5]"
                >
                  <option value="ISOMORPHIC_AUTO_EXAM">
                    🎲 Đề Đẳng Cấu Tự Chấm 100%
                  </option>
                  <option value="HYBRID_WORKSHEET_UPLOAD">
                    📄 Upload Phiếu Bài Tập + Chấm Rubric
                  </option>
                  <option value="CODING_LAB_PYTHON10">
                    🐍 Thực Hành Code Python THPT
                  </option>
                </select>
              </div>

              <div className="max-h-40 overflow-y-auto space-y-1.5 p-2.5 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A]">
                <div className="text-[11px] font-mono font-bold text-[#F97316] dark:text-[#FB923C]">
                  TÍCH CHỌN CÂU HỎI TỪ NGÂN HÀNG ĐỀ CẤP THPT ({selectedQuestionIds.length}{' '}
                  câu đã chọn):
                </div>
                {questions.slice(0, 12).map((q) => {
                  const checked = selectedQuestionIds.includes(q.id);
                  return (
                    <label
                      key={q.id}
                      className="flex items-start gap-2 p-2 rounded-lg bg-[#FFFDF9] dark:bg-[#18181B] border border-[#E6E0D4] dark:border-[#27272A] text-xs text-[#1C1917] dark:text-[#F4F4F5] cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setSelectedQuestionIds((prev) =>
                            checked
                              ? prev.filter((id) => id !== q.id)
                              : [...prev, q.id]
                          )
                        }
                        className="mt-0.5 shrink-0 accent-[#F97316]"
                      />
                      <span className="min-w-0 break-words leading-snug">
                        <strong>[{q.subjectId.toUpperCase()}]</strong> {q.topicName} —{' '}
                        {q.contentTemplate.slice(0, 75)}...
                      </span>
                    </label>
                  );
                })}
              </div>

              {/* Quick Inline Question Add */}
              <div className="p-3 rounded-xl bg-[#FFF7ED] dark:bg-orange-950/40 border border-[#FED7AA] dark:border-orange-700/50 space-y-2.5 min-w-0">
                <label
                  htmlFor="quick-question-prompt"
                  className="block text-[11px] font-mono font-bold text-[#C2410C] dark:text-[#FB923C] leading-snug"
                >
                  ➕ SOẠN NHANH CÂU HỎI MỚI CÓ BIẾN SỐ ĐỘNG {'{{a}}, {{b}}'}:
                </label>
                <textarea
                  id="quick-question-prompt"
                  rows={2}
                  value={quickQPrompt}
                  onChange={(e) => setQuickQPrompt(e.target.value)}
                  placeholder="Nhập nội dung câu hỏi mới (VD: Cho hàm số y = {{a}}x + {{b}}...)"
                  className="w-full min-w-0 rounded-xl bg-[#FFFDF9] dark:bg-[#18181B] border border-[#D8D0C5] dark:border-[#3F3F46] px-3 py-2 text-xs sm:text-sm text-[#1C1917] dark:text-[#F4F4F5] placeholder:text-[#78716C] dark:placeholder:text-[#71717A] outline-none focus:border-[#F97316] resize-y"
                />
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 min-w-0">
                  <input
                    type="text"
                    aria-label="Công thức LaTeX câu hỏi nhanh"
                    value={quickQLatex}
                    onChange={(e) => setQuickQLatex(e.target.value)}
                    placeholder="Công thức LaTeX (VD: a^2 = b^2 + c^2 - 2bc\cos A)"
                    className="w-full min-w-0 sm:flex-1 rounded-lg bg-[#FFFDF9] dark:bg-[#18181B] border border-[#D8D0C5] dark:border-[#3F3F46] px-3 py-2 text-xs font-mono text-[#1C1917] dark:text-[#F4F4F5] outline-none focus:border-[#F97316]"
                  />
                  <UiverseNeoBrutalButton
                    accent="cyan"
                    size="sm"
                    className="w-full sm:w-auto shrink-0"
                    onClick={() => {
                      if (!quickQPrompt.trim()) return;
                      adminCreateQuestion({
                        subjectId: asgSubjectId,
                        chapterNumber: 1,
                        topicName: 'Câu hỏi Giáo viên tạo cho lớp',
                        questionType: 'SHORT_ANSWER',
                        difficultyTier: 3,
                        estimatedSeconds: 60,
                        textbookSet: 'ALL',
                        isParameterized: true,
                        contentTemplate: quickQPrompt.trim(),
                        formulaLatex: quickQLatex.trim(),
                        parameterRules: [
                          { varName: 'a', min: 2, max: 9, step: 1 },
                          { varName: 'b', min: 3, max: 12, step: 1 },
                        ],
                        answerFormula: 'a + b',
                        explanationText: 'Giải theo công thức chuẩn của giáo viên.',
                      });
                      setQuickQPrompt('');
                    }}
                  >
                    + Lưu Vào Kho Đề
                  </UiverseNeoBrutalButton>
                </div>
              </div>
            </div>
          )}

          {asgBuilderTab === 'upload' && (
            <div className="space-y-3 min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <label className="inline-flex items-center gap-2 max-w-full px-3.5 py-2 rounded-xl bg-[#FFFDF9] dark:bg-[#202024] border border-[#DFD7C8] dark:border-[#3F3F46] shadow-xs hover:border-[#F97316] dark:hover:border-[#FB923C] text-xs font-extrabold text-[#1C1917] dark:text-[#F4F4F5] transition-colors cursor-pointer">
                  <span className="break-words leading-snug">📎 Chọn File Đề Bài (PDF / Ảnh / .py / LaTeX)</span>
                  <input
                    type="file"
                    onChange={handleAttachmentFileSelect}
                    className="hidden"
                  />
                </label>
                <span className="font-mono text-xs text-[#059669] dark:text-[#34D399] font-bold shrink-0 whitespace-nowrap">
                  Đã đính kèm: {uploadedFiles.length} tệp
                </span>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                  Thiết lập Thang điểm Rubric chấm bài:
                </div>
                {rubricList.map((r) => (
                  <div
                    key={r.id}
                    className="flex items-start sm:items-center justify-between gap-2 p-2.5 rounded-lg bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A] text-xs text-[#1C1917] dark:text-[#F4F4F5]"
                  >
                    <span className="min-w-0 flex-1 break-words leading-snug">{r.criterionTitle}</span>
                    <span className="font-mono font-bold text-[#B45309] dark:text-[#FBBF24] shrink-0 whitespace-nowrap">
                      {r.maxPoints} điểm
                    </span>
                  </div>
                ))}
                <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 min-w-0">
                  <input
                    type="text"
                    value={newRubricTitle}
                    onChange={(e) => setNewRubricTitle(e.target.value)}
                    placeholder="Tên tiêu chí Rubric mới..."
                    className="min-w-0 flex-1 basis-40 rounded-lg bg-[#FAF7F2] dark:bg-[#202024] border border-[#D8D0C5] dark:border-[#3F3F46] px-3 py-2 text-xs text-[#1C1917] dark:text-[#F4F4F5] outline-none focus:border-[#F97316]"
                  />
                  <input
                    type="number"
                    aria-label="Điểm tối đa của tiêu chí Rubric"
                    step="0.5"
                    value={newRubricMax}
                    onChange={(e) => setNewRubricMax(Number(e.target.value))}
                    className="w-20 shrink-0 rounded-lg bg-[#FAF7F2] dark:bg-[#202024] border border-[#D8D0C5] dark:border-[#3F3F46] px-2.5 py-2 text-xs font-mono text-[#1C1917] dark:text-[#F4F4F5] outline-none focus:border-[#F97316]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newRubricTitle.trim()) return;
                      setRubricList((prev) => [
                        ...prev,
                        {
                          id: `rub_${Date.now()}`,
                          criterionTitle: newRubricTitle.trim(),
                          maxPoints: newRubricMax,
                        },
                      ]);
                      setNewRubricTitle('');
                    }}
                    className="shrink-0 whitespace-nowrap px-3.5 py-2 rounded-lg bg-[#F97316] hover:bg-[#EA580C] text-white text-xs font-bold cursor-pointer transition-colors"
                  >
                    + Thêm
                  </button>
                </div>
              </div>
            </div>
          )}

          {asgBuilderTab === 'settings' && (
            <div className="space-y-3 min-w-0">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <UiverseFloatingInput
                  label="Thời gian làm bài (Phút)"
                  type="number"
                  value={String(asgDuration)}
                  onChange={(e) => setAsgDuration(Number(e.target.value) || 15)}
                />
                <UiverseFloatingInput
                  label="Hạn chót nộp bài (Due Date)"
                  value={asgDueDate}
                  onChange={(e) => setAsgDueDate(e.target.value)}
                />
              </div>
              <UiverseArmorToggle
                checked={asgStrictAntiCheat}
                onChange={setAsgStrictAntiCheat}
                label="Kích hoạt Hệ thống Giám sát Liêm chính Học thuật (Cảnh báo chuyển tab 3 lần)"
              />
              <UiverseArmorToggle
                checked={asgAllowFormula}
                onChange={setAsgAllowFormula}
                label="Cho phép học sinh mở Bảng Công Thức & Bảng Tuần Hoàn Hóa THPT"
              />
            </div>
          )}

          <div className="flex justify-end gap-2 pt-3 border-t border-[#E6E0D4] dark:border-[#27272A]">
            <UiverseMagicButton type="submit" variant="emerald" className="w-full sm:w-auto">
              🚀 Phát Hành Bài Tập ({formatClassroomLabel(activeClassroom?.className)})
            </UiverseMagicButton>
          </div>
        </form>
      </UiverseGlassModal>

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

            {/* Rubric Sliders */}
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
    </div>
  );
};

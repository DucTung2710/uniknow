import React, { useEffect, useRef, useState } from 'react';

function getHomeworkDraftKey(userId: string, classroomId: string, assignmentId: string): string {
  return `uniknow_hw_draft_${userId}_${classroomId}_${assignmentId}`;
}
import { getStudentClassrooms, getStudentSubmission, getSubmissionLabel } from './studentAssignments';
import './student.css';
import { useApp, type AppRoute } from '../context/AppContext';
import {
  UiverseMagicButton,
  UiverseNeoBrutalButton,
  UiverseSpotlightBentoCard,
  UiverseEloBadge,
  UiverseTrustShield,
  UiverseRadarChartCard,
  UiverseActivityHeatmap,
  UiverseIntegrityCertificate,
  UiverseGlassModal,
  UiverseFloatingInput,
  UiverseHexagonRadio,
  UiverseEmptyState,
} from '../components/uiverse';
import {
  generateIsomorphicQuestion,
  gradeQuestionInstance,
  HONOR_BADGES,
  evaluateUnlockedBadges,
  isStudentRankingEligible,
} from '../utils/fairnessEngine';
import { KienMascot, AchievementBadgeSvg } from '../components/mascot/KienMascot';
import { FptBrandBadge } from '../components/branding/FptBrandMark';
import { getKienRankInfo, mapHonorBadgeToDeepTrack } from '../utils/kienRanks';
import type { MistakeEntry, GeneratedQuestionInstance } from '../types';

export const StudentDashboard: React.FC = () => {
  const {
    currentUser,
    users,
    subjects,
    questions,
    dailyQuests,
    studyHeatmap,
    knowledgeGaps,
    mistakeNotebook,
    recordMistakeRedoSuccess,
    classrooms,
    studentJoinClassroom,
    studentSubmitAssignment,
    setRoute,
    selectedGrade,
    setActiveSubjectId,
    launchNoctoriumExam,
    addToast,
  } = useApp();

  // 3-Strike Isomorphic Redo Modal State
  const [activeMistake, setActiveMistake] = useState<MistakeEntry | null>(null);
  const [redoInstance, setRedoInstance] = useState<GeneratedQuestionInstance | null>(null);
  const [redoAnswer, setRedoAnswer] = useState<any>('');
  const [redoFeedback, setRedoFeedback] = useState<string | null>(null);

  // Classroom Invite Code & Homework Submission Modal State
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [joinError, setJoinError] = useState('');
  const [activeHomeworkModal, setActiveHomeworkModal] = useState<{
    classroomId: string;
    assignmentId: string;
    title: string;
    description: string;
    deliveryMode: string;
    attachmentPreview?: string;
  } | null>(null);
  const [homeworkWrittenText, setHomeworkWrittenText] = useState('');
  const [homeworkPythonCode, setHomeworkPythonCode] = useState('');
  const [isSubmittingHomework, setIsSubmittingHomework] = useState(false);
  const submittingHomeworkRef = useRef(false);
  const homeworkOpenedAtRef = useRef<number>(Date.now());

  useEffect(() => {
    if (!currentUser || !activeHomeworkModal) return;
    try {
      localStorage.setItem(
        getHomeworkDraftKey(
          currentUser.id,
          activeHomeworkModal.classroomId,
          activeHomeworkModal.assignmentId
        ),
        JSON.stringify({
          written: homeworkWrittenText,
          python: homeworkPythonCode,
          updatedAt: Date.now(),
        })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [currentUser, activeHomeworkModal, homeworkWrittenText, homeworkPythonCode]);

  if (!currentUser) {
    return (
      <div className="max-w-3xl mx-auto px-6 py-16">
        <UiverseSpotlightBentoCard spotlightColor="rgba(249, 115, 22, 0.12)">
          <div className="text-center space-y-5 py-6">
            <span className="font-mono text-xs font-bold text-[#C2410C] dark:text-[#FB923C]">
              KHÔNG GIAN HỌC TẬP CÁ NHÂN · DEEP LEARNING
            </span>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1C1917] dark:text-[#F4F4F5]">
              Không gian học tập của bạn
            </h1>
            <p className="text-xs sm:text-sm text-[#57534E] dark:text-[#A1A1AA] max-w-xl mx-auto leading-relaxed">
              Đăng nhập để lưu tiến độ, ôn lại câu sai và theo dõi quá trình học tập. Bạn vẫn có thể khám phá nội dung trước khi tạo tài khoản.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
              <UiverseMagicButton size="lg" onClick={() => setRoute('auth')}>
                Đăng nhập hoặc tạo tài khoản
              </UiverseMagicButton>
              <UiverseNeoBrutalButton
                accent="cyan"
                size="lg"
                onClick={() => setRoute('learn')}
              >
                Khám phá bài học
              </UiverseNeoBrutalButton>
            </div>
          </div>
        </UiverseSpotlightBentoCard>
      </div>
    );
  }

  const activeProfile = currentUser;
  const gradeFilteredSubjects =
    selectedGrade === 'ALL'
      ? subjects
      : subjects.filter((s) => (s.grade ?? 10) === selectedGrade);
  const myClassrooms = getStudentClassrooms(classrooms, activeProfile);
  const assignedCount = myClassrooms.reduce((count, classroom) => count + classroom.assignments.length, 0);

  const rankedStudents = users
    .filter(isStudentRankingEligible)
    .sort((a, b) => b.eloRating - a.eloRating);

  const myRankIndex = rankedStudents.findIndex((u) => u.id === activeProfile.id);

  const openMistakeRedoModal = (mst: MistakeEntry) => {
    const baseQ =
      questions.find((q) => q.id === mst.questionId) ||
      questions.find((q) => q.subjectId === mst.subjectId) ||
      questions[0];
    const freshInst = generateIsomorphicQuestion(
      baseQ,
      `redo_${mst.id}_${Date.now()}_${mst.redoSuccessCount}`
    );
    setActiveMistake(mst);
    setRedoInstance(freshInst);
    setRedoAnswer('');
    setRedoFeedback(null);
  };

  const handleVerifyRedo = () => {
    if (!activeMistake || !redoInstance) return;
    const res = gradeQuestionInstance(redoInstance, redoAnswer);
    if (res.isFullyCorrect) {
      recordMistakeRedoSuccess(activeMistake.id);
      setActiveMistake(null);
      setRedoInstance(null);
    } else {
      setRedoFeedback(
        `Chưa chính xác (${res.detail}). Hãy kiểm tra lại công thức và từng bước làm rồi thử lại!`
      );
      addToast(
        'warning',
        'Đáp án chưa chính xác',
        'Hệ thống giữ nguyên tiến độ sửa sai. Hãy kiểm tra lại từng bước!'
      );
    }
  };

  // Predicted Semester GPA on 10-point scale from mastery & ELO
  const avgMastery =
    Object.values(activeProfile.subjectMastery).reduce((a, b) => a + b, 0) /
    Math.max(1, Object.values(activeProfile.subjectMastery).length);
  const predictedGpa10 = Math.min(
    9.9,
    Number(((avgMastery / 10) * 0.7 + (activeProfile.eloRating / 1600) * 3.0).toFixed(1))
  );

  const rankInfo = getKienRankInfo(activeProfile.xpPoints, activeProfile.role);

  return (
    <div className="student-workspace max-w-[1440px] mx-auto px-4 sm:px-6 py-5 space-y-5">
      {/* Top Student Profile DeepTrack Welcome Banner */}
      <UiverseSpotlightBentoCard spotlightColor="rgba(249, 115, 22, 0.12)">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-5">
          <div className="flex items-start sm:items-center gap-4 sm:gap-5 min-w-0 flex-1">
            <div className="hidden sm:flex shrink-0 p-2 rounded-2xl bg-[#FFFDF9] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A]">
              <KienMascot
                expression={activeProfile.streakDays >= 7 ? 'celebrate' : 'wave'}
                size={48}
                interactive
              />
            </div>

            <div className="space-y-2 min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#57534E] dark:text-[#A1A1AA]">
                <FptBrandBadge label="FPT SCHOOL THPT" compact />
                <span className={`title-user-comment ${rankInfo.cls}`}>{rankInfo.title}</span>
                <span>·</span>
                <span>Bộ sách {activeProfile.textbookSet}</span>
                <span>·</span>
                <span>{activeProfile.schoolName}</span>
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1C1917] dark:text-[#F4F4F5] leading-tight">
                {activeProfile.fullName}{' '}
                <span className="text-base font-mono font-semibold text-[#C2410C] dark:text-[#FB923C] whitespace-nowrap">
                  ({activeProfile.className})
                </span>
              </h1>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <UiverseEloBadge
                  elo={activeProfile.eloRating}
                  isSandbox={activeProfile.role === 'SUPER_ADMIN'}
                />
                <span className="text-[#D5CBB8] dark:text-[#3F3F46]">·</span>
                <UiverseTrustShield score={activeProfile.trustScore} />
                <span className="text-[#D5CBB8] dark:text-[#3F3F46]">·</span>
                <span className="text-xs font-mono font-semibold text-[#B45309] dark:text-[#FBBF24] tabular-nums">
                  🔥 Chuỗi {activeProfile.streakDays} ngày
                  {(activeProfile.streakFreezes ?? 1) > 0
                    ? ` · ❄️ ${activeProfile.streakFreezes ?? 1} Khiên`
                    : ''}
                </span>
                <span className="text-[#D5CBB8] dark:text-[#3F3F46]">·</span>
                <span className="text-xs font-mono font-semibold text-[#C2410C] dark:text-[#FB923C] tabular-nums">
                  ⚡ {activeProfile.xpPoints.toLocaleString()} XP
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 xl:justify-end xl:max-w-[540px]">
            {activeProfile.role === 'SUPER_ADMIN' && (
              <UiverseMagicButton
                variant="amber"
                onClick={() => setRoute('admin')}
              >
                ⚡ Trung Tâm Admin
              </UiverseMagicButton>
            )}
            <UiverseMagicButton onClick={() => setRoute('exam')}>
              Luyện thi
            </UiverseMagicButton>
            <UiverseNeoBrutalButton accent="emerald" onClick={() => setRoute('exam_hub')}>
              Kho đề
            </UiverseNeoBrutalButton>
            <UiverseNeoBrutalButton accent="cyan" onClick={() => setRoute('arena')}>
              Đấu trí 1–1
            </UiverseNeoBrutalButton>
          </div>
        </div>
      </UiverseSpotlightBentoCard>

      {/* ============================================================================
          MY CLASSROOMS & TEACHER HOMEWORK SECTION (TWO-WAY LMS SYNC)
          ============================================================================ */}
      <section className="student-assignments" aria-labelledby="student-assignments-title">
        <div className="student-section-heading">
          <div>
            <h2 id="student-assignments-title">Bài tập giáo viên giao</h2>
            <p>{assignedCount} bài · {myClassrooms.length} lớp đang tham gia</p>
          </div>
          <details className="student-join">
            <summary>Tham gia lớp</summary>
            <div className="student-join-form">
              <label htmlFor="student-class-code">Mã mời từ giáo viên</label>
              <input id="student-class-code" value={joinCodeInput} onChange={(event) => setJoinCodeInput(event.target.value)} placeholder="Mã lớp" />
              <button type="button" onClick={async () => {
                setJoinError('');
                if (!joinCodeInput.trim()) { setJoinError('Nhập mã mời lớp.'); return; }
                const result = await studentJoinClassroom(joinCodeInput);
                if (!result.success) setJoinError(result.error || 'Chưa thể tham gia lớp.');
                else setJoinCodeInput('');
              }}>Tham gia</button>
              {joinError && <p role="alert">{joinError}</p>}
            </div>
          </details>
        </div>
        {myClassrooms.length === 0 ? (
          <p className="student-empty">Bạn chưa tham gia lớp. Nhập mã mời giáo viên để nhận bài tập.</p>
        ) : myClassrooms.map((cls) => (
          <div key={cls.id} className="student-classroom">
            <div className="student-class-heading">
              <h3>{cls.className}</h3>
              <span>{cls.teacherFullName}</span>
            </div>
            <details className="student-class-info">
              <summary>Thông tin lớp</summary>
              <p>{cls.schoolName} · Mã lớp: {cls.inviteCode}</p>
              {cls.announcementBanner && <p>{cls.announcementBanner}</p>}
            </details>
            {cls.assignments.length === 0 && <p className="student-empty">Giáo viên chưa giao bài nào trong lớp này.</p>}
            {cls.assignments.map((asg) => {
              const mySub = getStudentSubmission(asg.submissions || [], activeProfile);
              return (
                <article key={asg.id} className="student-assignment">
                  <div className="student-assignment-main">
                    <h4>{asg.title}</h4>
                    <div className="student-assignment-meta">
                      <span>{subjects.find((subject) => subject.id === asg.subjectId)?.name || asg.subjectId}</span>
                      <span>Hạn: {asg.dueDate || 'Chưa đặt hạn'}</span>
                      {asg.deliveryMode === 'ISOMORPHIC_AUTO_EXAM' && asg.examCode && (
                        <span className="font-mono font-bold text-[#C2410C] dark:text-[#FB923C]">
                          Mã thi: {asg.examCode}
                        </span>
                      )}
                      <span className="student-status">{getSubmissionLabel(mySub)}</span>
                    </div>
                    <details className="student-task-details">
                      <summary>Chi tiết{mySub ? ' & kết quả' : ''}</summary>
                      <p>{asg.description || 'Không có mô tả thêm.'}</p>
                      {asg.durationMinutes > 0 && <p>Thời gian: {asg.durationMinutes} phút</p>}
                      {mySub && <>
                        <p>Đã nộp: {mySub.submittedAt}{mySub.isLate ? ' · Nộp muộn' : ''} · Mã đề: {mySub.seedSignatureUsed}</p>
                        {(mySub.gradingStatus === 'GRADED_BY_TEACHER' || mySub.gradingStatus === 'AUTO_GRADED') && <p>Điểm: {mySub.finalScoreScale10}/10</p>}
                        {mySub.teacherFeedbackComment && <p>Nhận xét: {mySub.teacherFeedbackComment}</p>}
                      </>}
                      {asg.deliveryMode === 'ISOMORPHIC_AUTO_EXAM' && (
                        <p>
                          {asg.examCode
                            ? `Mã phòng thi: ${asg.examCode} · Nhấn "Mở phòng thi" để điền sẵn mã và đồng bộ kết quả về sổ điểm lớp.`
                            : `Mã lớp vào phòng thi: ${cls.inviteCode} · Nhấn "Mở phòng thi" để vào đúng bài kiểm tra của lớp.`}
                        </p>
                      )}
                    </details>
                  </div>
                  {(!mySub || mySub.gradingStatus === 'RETAKE_GRANTED') && (asg.deliveryMode === 'ISOMORPHIC_AUTO_EXAM' ? (
                    <button
                      type="button"
                      className="student-task-action"
                      onClick={() => {
                        const pendingCode = (asg.examCode || cls.inviteCode || '').trim().toUpperCase();
                        try {
                          if (pendingCode) {
                            sessionStorage.setItem('uniknow_pending_exam_code', pendingCode);
                          } else {
                            sessionStorage.removeItem('uniknow_pending_exam_code');
                          }
                          sessionStorage.setItem('uniknow_pending_assignment_id', asg.id);
                        } catch {}
                        setActiveSubjectId(asg.subjectId);
                        setRoute('exam');
                      }}
                    >Mở phòng thi</button>
                  ) : (
                    <button type="button" className="student-task-action" onClick={() => {
                      let draftWritten = '';
                      let draftPython = '';
                      try {
                        const raw = localStorage.getItem(
                          getHomeworkDraftKey(activeProfile.id, cls.id, asg.id)
                        );
                        if (raw) {
                          const parsed = JSON.parse(raw) as { written?: string; python?: string };
                          if (typeof parsed?.written === 'string') draftWritten = parsed.written;
                          if (typeof parsed?.python === 'string') draftPython = parsed.python;
                        }
                      } catch {}
                      setHomeworkWrittenText(draftWritten);
                      setHomeworkPythonCode(draftPython);
                      setIsSubmittingHomework(false);
                      submittingHomeworkRef.current = false;
                      homeworkOpenedAtRef.current = Date.now();
                      setActiveHomeworkModal({ classroomId: cls.id, assignmentId: asg.id, title: asg.title, description: asg.description, deliveryMode: asg.deliveryMode, attachmentPreview: asg.attachments[0]?.previewContentOrDataUrl });
                    }}>Xem đề & nộp bài</button>
                  ))}
                </article>
              );
            })}
          </div>
        ))}
      </section>

      <section className="student-self-study" aria-labelledby="student-self-study-title">
        <h2 id="student-self-study-title">Tự học</h2>
        <div className="student-subject-links">
          {gradeFilteredSubjects.map((subject) => <button key={subject.id} type="button" onClick={() => { setActiveSubjectId(subject.id); setRoute('learn'); }}>{subject.shortName}</button>)}
        </div>
      </section>

      <details className="student-more">
        <summary>Tự luyện, tiến độ & thành tích</summary>
      {/* Main 12-Column Ivory Command Center Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left 8 Columns: National Exam Hub Strip + Daily Quests + Heatmap + Mistake Notebook + 8 Subjects */}
        <div className="lg:col-span-8 space-y-6">
          {/* National GDPT 2018 Math Exam & Pattern Hub Entry Card */}
          <UiverseSpotlightBentoCard spotlightColor="rgba(249, 115, 22, 0.12)">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-[#FFF7ED] dark:bg-orange-950/60 border border-[#FED7AA] dark:border-orange-800 font-mono text-[11px] font-bold text-[#C2410C] dark:text-[#FB923C]">
                    KHO ĐỀ THAM KHẢO QUỐC GIA GDPT 2018
                  </span>
                  <span className="font-mono text-[11px] font-bold text-[#57534E] dark:text-[#A1A1AA]">
                    Đề tham khảo · Dạng bài · Luyện tập
                  </span>
                </div>
                <h2 className="font-display text-lg font-extrabold text-[#1C1917] dark:text-[#F4F4F5]">
                  Luyện Đề Đẳng Cấu 3 Phần (Trắc Nghiệm · Đúng/Sai · Trả Lời Ngắn)
                </h2>
                <p className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
                  Chọn đề Sở GD&ĐT / Trường Chuyên từ Lớp 6 đến Lớp 12 hoặc bốc ngay bộ 22 câu đẳng cấu chuẩn Bộ GD&ĐT.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <UiverseNeoBrutalButton
                  accent="indigo"
                  size="sm"
                  onClick={() => setRoute('exam_hub')}
                >
                  📚 Mở Kho Đề Tham Khảo
                </UiverseNeoBrutalButton>
                <UiverseMagicButton
                  size="sm"
                  onClick={() => {
                    launchNoctoriumExam({
                      requestId: `dash_gdpt2018_${Date.now()}`,
                      mode: 'FULL_GDPT2018',
                      title: 'Đề Thi Thử Toán 12 Chuẩn GDPT 2018 (22 Câu Đẳng Cấu)',
                      gradeCode: 'XFM',
                      part1Count: 12,
                      part2Count: 4,
                      part3Count: 6,
                      durationMinutes: 90,
                    });
                    setRoute('exam');
                  }}
                >
                  🧬 Thi Đề 22 Câu Ngay
                </UiverseMagicButton>
              </div>
            </div>
          </UiverseSpotlightBentoCard>

          {/* Daily Fair Quests */}
          <UiverseSpotlightBentoCard>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                    Hôm nay học gì?
                  </h2>
                  <p className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
                    Mỗi hoạt động nhỏ đều giúp bạn duy trì thói quen học tập.
                  </p>
                </div>
                <span className="text-xs font-mono font-semibold text-[#059669] dark:text-[#34D399]">
                  Hoàn thành {dailyQuests.filter((q) => q.completed).length}/
                  {dailyQuests.length}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {dailyQuests.map((quest) => {
                  const pct = Math.round((quest.progress / quest.target) * 100);
                  return (
                    <div
                      key={quest.id}
                      className="p-4 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A] flex flex-col justify-between space-y-3"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs font-mono font-semibold">
                          <span className="text-[#D97706] dark:text-[#FBBF24]">+{quest.xpReward} XP</span>
                          <span
                            className={
                              quest.completed
                                ? 'text-[#059669] dark:text-[#34D399]'
                                : 'text-[#57534E] dark:text-[#A1A1AA]'
                            }
                          >
                            {quest.progress}/{quest.target}
                          </span>
                        </div>
                        <div className="text-sm font-bold text-[#1C1917] dark:text-[#F4F4F5] leading-snug">
                          {quest.title}
                        </div>
                        <p className="text-xs text-[#57534E] dark:text-[#A1A1AA] leading-relaxed">
                          {quest.description}
                        </p>
                      </div>

                      <div className="space-y-2">
                        <div className="w-full h-1.5 rounded-full bg-[#E6E0D4] dark:bg-[#27272A] overflow-hidden">
                          <div
                            className="h-full bg-[#F97316] dark:bg-[#FB923C]"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => setRoute(quest.actionRoute as AppRoute)}
                          className="w-full py-1.5 rounded-lg bg-[#FFFDF9] dark:bg-[#18181B] hover:bg-[#FFF7ED] dark:hover:bg-[#F97316]/15 border border-[#DFD7C8] dark:border-[#3F3F46] hover:border-[#F97316] dark:hover:border-[#FB923C] text-xs font-semibold text-[#C2410C] dark:text-[#FB923C] transition-colors cursor-pointer"
                        >
                          Thực hiện ngay →
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </UiverseSpotlightBentoCard>

          {/* v2.0 Module 3: Study Activity Heatmap */}
          <UiverseSpotlightBentoCard spotlightColor="rgba(249, 115, 22, 0.08)">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-mono text-xs font-semibold text-[#C2410C] dark:text-[#FB923C]">
                    ANALYTICS HUB v2.0 · BIỂU ĐỒ NHIỆT CHUYÊN CẦN
                  </span>
                  <h2 className="text-lg font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                    Mật Độ Giải Bài & Ôn Thẻ SM-2 Trong Học Kỳ (Contribution Graph)
                  </h2>
                </div>
                <span className="px-3 py-1 rounded-xl bg-[#FFF7ED] dark:bg-orange-950/50 border border-[#FED7AA] dark:border-orange-800 font-mono text-xs font-bold text-[#C2410C] dark:text-[#FB923C]">
                  Ước tính tham khảo: {predictedGpa10} / 10.0
                </span>
              </div>
              {studyHeatmap.length === 0 && <p className="text-sm text-stone-600 dark:text-stone-300">Chưa có hoạt động. Hoàn thành bài luyện tập đầu tiên để bắt đầu bản đồ học tập của bạn.</p>}
              <UiverseActivityHeatmap days={studyHeatmap} />
            </div>
          </UiverseSpotlightBentoCard>

          {/* Quy trình Khắc phục Lỗ hổng Kiến thức 3 Lần */}
          <UiverseSpotlightBentoCard spotlightColor="rgba(225, 29, 72, 0.08)">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-mono text-xs font-semibold text-[#E11D48] dark:text-[#FB7185]">
                    PHƯƠNG PHÁP TỰ SỬA SAI ĐỒNG CẤU 3 BƯỚC · CHỐNG HỌC VẸT ĐÁP ÁN CŨ
                  </span>
                  <h2 className="text-lg font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                    Sổ tay sửa sai
                  </h2>
                </div>
                <span className="font-mono text-xs text-[#57534E] dark:text-[#A1A1AA]">
                  Cần giải đúng 3 biến thể đổi số liên tiếp để xóa lỗ hổng (+40 XP)
                </span>
              </div>

              <div className="space-y-3">
                {mistakeNotebook.length > 0 ? (
                  mistakeNotebook.map((mst) => (
                    <div
                      key={mst.id}
                      className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                        mst.isCleared
                          ? 'bg-[#ECFDF5] dark:bg-emerald-950/30 border-[#059669]/35 dark:border-emerald-700/50'
                          : 'bg-[#FAF7F2] dark:bg-[#202024] border-[#E6E0D4] dark:border-[#27272A]'
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                          <span className="text-[#C2410C] dark:text-[#FB923C] font-bold">
                            [{mst.subjectId.toUpperCase()}] {mst.topicName}
                          </span>
                          <span className="text-[#57534E] dark:text-[#A1A1AA]">· {mst.failedAt}</span>
                          <span className="px-2 py-0.5 rounded bg-[#FFFBEB] dark:bg-amber-950/50 border border-[#F59E0B]/30 dark:border-amber-700/50 text-[#B45309] dark:text-[#FBBF24] font-semibold">
                            {mst.errorCategory}
                          </span>
                        </div>
                        <div className="text-xs text-[#3F3B36] dark:text-[#D4D4D8]">
                          Đáp án từng chọn sai:{' '}
                          <span className="font-mono text-[#E11D48] dark:text-[#FB7185] font-bold">
                            {String(mst.studentWrongAnswer)}
                          </span>{' '}
                          · Đáp án chuẩn:{' '}
                          <span className="font-mono text-[#047857] dark:text-[#34D399] font-semibold">
                            {mst.correctAnswerSummary}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <div className="text-right font-mono text-xs">
                          <div
                            className={
                              mst.isCleared
                                ? 'text-[#059669] dark:text-[#34D399] font-bold'
                                : 'text-[#B45309] dark:text-[#FBBF24] font-semibold'
                            }
                          >
                            Tiến độ: {mst.redoSuccessCount}/3 lần đúng
                          </div>
                          <div className="w-24 h-1.5 rounded-full bg-[#E6E0D4] dark:bg-[#27272A] overflow-hidden mt-1">
                            <div
                              className="h-full bg-[#059669]"
                              style={{ width: `${(mst.redoSuccessCount / 3) * 100}%` }}
                            />
                          </div>
                        </div>

                        {!mst.isCleared ? (
                          <button
                            type="button"
                            onClick={() => openMistakeRedoModal(mst)}
                            className="px-3.5 py-2 rounded-xl bg-[#F97316] hover:bg-[#C2410C] text-white text-xs font-bold transition-colors cursor-pointer shadow-sm"
                          >
                            🔄 Làm Lại Đổi Số
                          </button>
                        ) : (
                          <span className="px-3 py-1.5 rounded-xl bg-[#FFFDF9] dark:bg-[#18181B] border border-[#059669]/40 dark:border-emerald-700/50 font-mono text-xs font-semibold text-[#047857] dark:text-[#34D399]">
                            ✓ Đã Khắc Phục
                          </span>
                        )}
                      </div>
                    </div>
                  ))
                ) : (
                  <UiverseEmptyState
                    compact
                    emoji="🎯"
                    title="Chưa có câu sai nào cần ôn lại"
                    description="Sổ tay sửa sai đang sạch bóng! Hãy thử sức ở Phòng Thi Chuẩn Hóa để kiểm tra năng lực thực tế."
                    actionLabel="🛡️ Vào Phòng Thi Chuẩn Hóa"
                    onAction={() => setRoute('exam')}
                  />
                )}
              </div>
            </div>
          </UiverseSpotlightBentoCard>

          {/* Lộ Trình Môn học Cấp 3 - THPT */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xl font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                Chọn môn để bắt đầu
              </h2>
              <span className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
                Chọn môn học để mở Sổ tay Công thức, Flashcard 3D hoặc Thi chuẩn hóa
              </span>
            </div>

            {/* Quick Subject Jump Strip */}
            <div className="flex flex-wrap gap-2">
              {gradeFilteredSubjects.map((subj) => (
                <button
                  key={`jump_${subj.id}`}
                  type="button"
                  onClick={() => {
                    setActiveSubjectId(subj.id);
                    setRoute('learn');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FFFDF9] dark:bg-[#18181B] border border-[#E6E0D4] dark:border-[#27272A] hover:border-[#F97316] text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5] transition-all cursor-pointer whitespace-nowrap"
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: subj.accentColor }}
                  />
                  <span>{subj.shortName}</span>
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {gradeFilteredSubjects.map((subj) => {
                const masteryScore = activeProfile.subjectMastery[subj.id] ?? 75;
                return (
                  <UiverseSpotlightBentoCard
                    key={subj.id}
                    spotlightColor={`${subj.accentColor}15`}
                    className="flex flex-col justify-between overflow-hidden"
                  >
                    <div
                      className="h-1 -mx-6 -mt-6 mb-4"
                      style={{ backgroundColor: subj.accentColor }}
                    />
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <span
                            className="text-xs font-mono font-bold"
                            style={{ color: subj.accentColor }}
                          >
                            {subj.isMandatory ? 'MÔN BẮT BUỘC' : 'TỔ HỢP TỰ CHỌN'}
                          </span>
                          <h3 className="text-lg font-bold text-[#1C1917] dark:text-[#F4F4F5] mt-0.5">
                            {subj.name}
                          </h3>
                        </div>

                        {/* Progress Ring */}
                        <div className="relative w-12 h-12 flex items-center justify-center shrink-0">
                          <svg className="w-12 h-12 -rotate-90" viewBox="0 0 36 36">
                            <circle
                              cx="18"
                              cy="18"
                              r="15"
                              fill="none"
                              className="stroke-[#E6E0D4] dark:stroke-[#27272A]"
                              strokeWidth="3"
                            />
                            <circle
                              cx="18"
                              cy="18"
                              r="15"
                              fill="none"
                              stroke={subj.accentColor}
                              strokeWidth="3"
                              strokeDasharray={`${(masteryScore * 94.2) / 100} 100`}
                              strokeLinecap="round"
                            />
                          </svg>
                          <span className="absolute font-mono text-[11px] font-bold text-[#1C1917] dark:text-[#F4F4F5] tabular-nums">
                            {masteryScore}%
                          </span>
                        </div>
                      </div>

                      <p className="text-xs text-[#57534E] dark:text-[#A1A1AA] leading-relaxed">
                        {subj.description}
                      </p>

                      <div className="space-y-1.5 pt-1">
                        {subj.chapters.slice(0, 2).map((ch) => (
                          <div
                            key={ch.number}
                            className="flex items-center justify-between text-xs text-[#3F3B36] dark:text-[#D4D4D8] bg-[#FAF7F2] dark:bg-[#202024] px-3 py-1.5 rounded-lg border border-[#E6E0D4] dark:border-[#27272A]"
                          >
                            <span className="truncate pr-2">{ch.title}</span>
                            <span className="font-mono text-[11px] font-semibold text-[#C2410C] dark:text-[#FB923C] shrink-0">
                              {ch.progress}%
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-4 mt-4 border-t border-[#E6E0D4] dark:border-[#27272A]">
                      <button
                        type="button"
                        onClick={() => {
                          setActiveSubjectId(subj.id);
                          setRoute('learn');
                        }}
                        className="flex-1 py-2 rounded-lg bg-[#FAF7F2] dark:bg-[#202024] hover:bg-[#F3EFE6] dark:hover:bg-[#27272A] border border-[#DFD7C8] dark:border-[#3F3F46] text-xs font-semibold text-[#1C1917] dark:text-[#F4F4F5] transition-colors cursor-pointer"
                      >
                        📖 Học Lý thuyết & 3D Card
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveSubjectId(subj.id);
                          setRoute('exam');
                        }}
                        className="flex-1 py-2 rounded-lg bg-[#FFF7ED] dark:bg-orange-950/40 hover:bg-[#FFEDD5] dark:hover:bg-orange-900/50 border border-[#F97316]/40 dark:border-orange-700/60 text-xs font-semibold text-[#C2410C] dark:text-[#FDBA74] transition-colors cursor-pointer"
                      >
                        ⚡ Thi Đề Đẳng Cấu
                      </button>
                    </div>
                  </UiverseSpotlightBentoCard>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right 4 Columns: Radar Chart + Knowledge Gaps + ELO History + Certificate */}
        <div className="lg:col-span-4 space-y-6">
          <UiverseSpotlightBentoCard>
            <div className="space-y-3">
              <h2 className="text-base font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                Biểu Đồ Năng Lực 8 Trục Cấp THPT
              </h2>
              <p className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
                Điểm làm chủ kiến thức theo từng môn học của {activeProfile.fullName}
              </p>
              <UiverseRadarChartCard mastery={activeProfile.subjectMastery} />
            </div>
          </UiverseSpotlightBentoCard>

          {/* v2.0 Knowledge Gap Detector */}
          <UiverseSpotlightBentoCard>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                  Chẩn Đoán Lỗ Hổng Kiến Thức (AI Gap Radar)
                </h2>
                <span className="font-mono text-[11px] font-semibold text-[#C2410C] dark:text-[#FB923C]">GDPT 2018</span>
              </div>

              <div className="space-y-2.5">
                {knowledgeGaps.length > 0 ? (
                  knowledgeGaps.map((gap, i) => {
                    const badgeTone =
                      gap.severity === 'CRITICAL'
                        ? 'text-[#BE123C] dark:text-[#FDA4AF] bg-[#FFF1F2] dark:bg-rose-950/50 border-[#FDA4AF] dark:border-rose-800'
                        : gap.severity === 'MODERATE'
                        ? 'text-[#B45309] dark:text-[#FCD34D] bg-[#FFFBEB] dark:bg-amber-950/50 border-[#FCD34D] dark:border-amber-800'
                        : 'text-[#047857] dark:text-[#34D399] bg-[#ECFDF5] dark:bg-emerald-950/50 border-[#6EE7B7] dark:border-emerald-800';
                    return (
                      <div
                        key={i}
                        className="p-3 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A] space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                            {gap.subjectName} · Chương {gap.chapterNumber}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded border font-mono text-[10px] font-bold ${badgeTone}`}
                          >
                            {gap.severity} ({gap.accuracyPercent}%)
                          </span>
                        </div>
                        <p className="text-xs text-[#57534E] dark:text-[#A1A1AA]">{gap.topicName}</p>
                        <div className="flex items-center justify-between text-[11px] font-mono text-[#686259] dark:text-[#A1A1AA]">
                          <span>
                            Tốc độ giải: {gap.avgSolveTimeSeconds}s (Chuẩn:{' '}
                            {gap.standardSolveTimeSeconds}s)
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setActiveSubjectId(gap.subjectId);
                              setRoute('learn');
                            }}
                            className="text-[#C2410C] dark:text-[#FB923C] font-semibold hover:underline cursor-pointer"
                          >
                            Ôn bù ngay →
                          </button>
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <UiverseEmptyState
                    compact
                    emoji="📡"
                    title="Chưa phát hiện lỗ hổng kiến thức"
                    description="Hoàn thành bài kiểm tra đầu tiên để AI Gap Radar phân tích tốc độ và chuyên đề cần ôn bù."
                    actionLabel="⚡ Thi Đề Đẳng Cấu"
                    onAction={() => setRoute('exam')}
                  />
                )}
              </div>
            </div>
          </UiverseSpotlightBentoCard>

          {/* ELO History Line Chart */}
          <UiverseSpotlightBentoCard>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                  Lịch Sử Biến Động Điểm Thực Lực (ELO)
                </h2>
                <span className="font-mono text-xs text-[#C2410C] dark:text-[#FB923C] font-bold">
                  {activeProfile.eloRating} ELO
                </span>
              </div>

              <div className="space-y-2">
                {activeProfile.eloHistory.map((item, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between p-2.5 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A] text-xs"
                  >
                    <div>
                      <div className="font-semibold text-[#1C1917] dark:text-[#F4F4F5]">{item.label}</div>
                      <div className="text-[11px] text-[#686259] dark:text-[#A1A1AA]">{item.date}</div>
                    </div>
                    <span className="font-mono font-bold text-[#C2410C] dark:text-[#FB923C] tabular-nums">
                      {item.elo} ELO
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </UiverseSpotlightBentoCard>

          {/* Mini Leaderboard */}
          <UiverseSpotlightBentoCard>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                  Vị Trí Trên Bảng Xếp Hạng
                </h2>
                <button
                  type="button"
                  onClick={() => setRoute('leaderboard')}
                  className="text-xs font-semibold text-[#C2410C] dark:text-[#FB923C] hover:underline cursor-pointer"
                >
                  Chi tiết →
                </button>
              </div>

              <p className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
                {activeProfile.role === 'SUPER_ADMIN'
                  ? 'Tài khoản Super Admin ở chế độ Sandbox nên không chiếm vị trí của học sinh.'
                  : `Bạn đang xếp hạng ${myRankIndex === -1 ? '—' : `#${myRankIndex + 1}`} toàn cấp THPT.`}
              </p>

              <div className="space-y-2">
                {rankedStudents.slice(0, 4).map((stu, idx) => {
                  const isMe = stu.id === activeProfile.id;
                  return (
                    <div
                      key={stu.id}
                      className={`p-2.5 rounded-xl border flex items-center justify-between text-xs ${
                        isMe
                          ? 'bg-[#FFF7ED] dark:bg-[#F97316]/15 border-[#F97316] dark:border-[#FB923C]'
                          : 'bg-[#FAF7F2] dark:bg-[#202024] border-[#E6E0D4] dark:border-[#27272A]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 truncate">
                        <span className="font-mono font-bold text-[#57534E] dark:text-[#A1A1AA]">
                          #{idx + 1}
                        </span>
                        <span className="font-semibold text-[#1C1917] dark:text-[#F4F4F5] truncate">
                          {stu.fullName}
                        </span>
                      </div>
                      <span className="font-mono font-bold text-[#C2410C] dark:text-[#FB923C] shrink-0 tabular-nums">
                        {stu.eloRating}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </UiverseSpotlightBentoCard>

          {/* Module 7: Study Streak Milestones & Honor Badges */}
          <UiverseSpotlightBentoCard spotlightColor="rgba(249, 115, 22, 0.12)">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="font-mono text-[11px] font-bold text-[#C2410C] dark:text-[#FB923C]">
                    STREAK ENGINE &amp; HONOR BADGES
                  </span>
                  <h2 className="text-base font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                    🔥 Chuỗi Ngày Học &amp; Huy Hiệu Danh Dự
                  </h2>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-[#FAF7F2] dark:bg-[#27272A] border border-[#E6E0D4] dark:border-[#3F3F46] font-mono text-xs font-extrabold text-[#1C1917] dark:text-[#F4F4F5] tabular-nums">
                  {activeProfile.streakDays} ngày · ❄️ {activeProfile.streakFreezes ?? 1}
                </span>
              </div>

              {(() => {
                const milestones = [3, 7, 14, 30, 60, 100];
                const nextMilestone =
                  milestones.find((m) => m > activeProfile.streakDays) ?? 100;
                const pct = Math.min(
                  100,
                  Math.round((activeProfile.streakDays / nextMilestone) * 100)
                );
                const badgeEval = evaluateUnlockedBadges(activeProfile);
                const unlockedSet = new Set(badgeEval.totalBadgeIds);

                return (
                  <div className="space-y-3">
                    <div className="p-3 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A] space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] font-mono">
                        <span className="font-semibold text-[#57534E] dark:text-[#A1A1AA]">
                          Mục tiêu kế tiếp: Mốc {nextMilestone} ngày
                        </span>
                        <span className="font-bold text-[#C2410C] dark:text-[#FB923C]">
                          {activeProfile.streakDays}/{nextMilestone} ngày
                        </span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-[#EFECE4] dark:bg-[#27272A] overflow-hidden">
                        <div
                          className="h-full bg-[#F97316] dark:bg-[#FB923C] rounded-full transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5">
                      {HONOR_BADGES.map((badge) => {
                        const isUnlocked = unlockedSet.has(badge.id);
                        const mapped = mapHonorBadgeToDeepTrack(badge.id);
                        return (
                          <div
                            key={badge.id}
                            className={`p-2.5 rounded-xl border flex items-center justify-between gap-2.5 text-xs transition-all ${
                              isUnlocked
                                ? 'bg-[#FFFBEB] dark:bg-amber-950/30 border-[#FDE68A] dark:border-amber-700/60'
                                : 'bg-[#FAF7F2] dark:bg-[#202024] border-[#E6E0D4] dark:border-[#27272A] opacity-75'
                            }`}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <AchievementBadgeSvg
                                code={mapped.code}
                                group={mapped.group}
                                earned={isUnlocked}
                                size={42}
                              />
                              <div className="min-w-0">
                                <div className="font-bold text-[#1C1917] dark:text-[#F4F4F5] truncate">
                                  {badge.title}
                                </div>
                                <div className="text-[11px] text-[#57534E] dark:text-[#A1A1AA] truncate">
                                  {badge.requirementLabel} · +{badge.xpBonus} XP
                                </div>
                              </div>
                            </div>
                            <span
                              className={`font-mono text-[10px] font-bold px-2 py-0.5 rounded shrink-0 ${
                                isUnlocked
                                  ? 'bg-[#ECFDF5] dark:bg-emerald-950/60 text-[#047857] dark:text-[#34D399]'
                                  : 'bg-[#F3EFE6] dark:bg-[#27272A] text-[#78716C] dark:text-[#A1A1AA]'
                              }`}
                            >
                              {isUnlocked ? 'ĐÃ MỞ ✓' : 'CHƯA MỞ'}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}
            </div>
          </UiverseSpotlightBentoCard>

          {/* v2.0 Hologram Academic Integrity Certificate */}
          <UiverseIntegrityCertificate
            fullName={activeProfile.fullName}
            className={activeProfile.className}
            schoolName={activeProfile.schoolName}
            eloRating={activeProfile.eloRating}
            trustScore={activeProfile.trustScore}
            userId={activeProfile.id}
          />
        </div>
      </div>

      </details>

      {/* Homework Submission Modal */}
      <UiverseGlassModal
        isOpen={!!activeHomeworkModal}
        onClose={() => setActiveHomeworkModal(null)}
        title={`📤 Nộp Bài Tập Lớp Học: ${activeHomeworkModal?.title || ''}`}
        maxWidthClass="max-w-2xl"
      >
        {activeHomeworkModal && (
          <div className="space-y-4">
            <p className="text-xs text-[#57534E] dark:text-[#A1A1AA]">{activeHomeworkModal.description}</p>
            {activeHomeworkModal.attachmentPreview && (
              <div className="p-3 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A] space-y-1">
                <div className="font-mono text-xs font-bold text-[#C2410C] dark:text-[#FB923C]">
                  📄 NỘI DUNG PHIẾU BÀI TẬP GIÁO VIÊN ĐÍNH KÈM:
                </div>
                <pre className="text-xs font-mono text-[#1C1917] dark:text-[#F4F4F5] whitespace-pre-wrap">
                  {activeHomeworkModal.attachmentPreview}
                </pre>
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5] block">
                Trình bày lời giải Tự luận / Công thức LaTeX của em:
              </label>
              <textarea
                rows={4}
                value={homeworkWrittenText}
                onChange={(e) => setHomeworkWrittenText(e.target.value)}
                placeholder="Nhập lời giải chi tiết hoặc công thức của bạn..."
                className="w-full rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#D8D0C5] dark:border-[#3F3F46] p-3 text-xs font-mono text-[#1C1917] dark:text-[#F4F4F5]"
              />
            </div>

            {activeHomeworkModal.deliveryMode === 'CODING_LAB_PYTHON10' && (
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5] block">
                  Mã nguồn Python 3 nộp chấm:
                </label>
                <textarea
                  rows={4}
                  value={homeworkPythonCode}
                  onChange={(e) => setHomeworkPythonCode(e.target.value)}
                  placeholder="def solve(...):"
                  className="w-full rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#D8D0C5] dark:border-[#3F3F46] p-3 text-xs font-mono text-[#1C1917] dark:text-[#F4F4F5]"
                />
              </div>
            )}

            <div className="flex justify-end gap-2">
              <UiverseMagicButton
                variant="emerald"
                disabled={isSubmittingHomework}
                onClick={() => {
                  if (submittingHomeworkRef.current) return;
                  if (!homeworkWrittenText.trim() && !(activeHomeworkModal.deliveryMode === 'CODING_LAB_PYTHON10' && homeworkPythonCode.trim())) {
                    addToast('warning', 'Chưa có bài làm', 'Nhập lời giải hoặc mã Python trước khi nộp.');
                    return;
                  }
                  studentSubmitAssignment(
                    activeHomeworkModal.classroomId,
                    activeHomeworkModal.assignmentId,
                    {
                      writtenWorkLatexOrText: homeworkWrittenText,
                      pythonCodeSubmitted: homeworkPythonCode,
                      tabSwitchCount: 0,
                      timeSpentSeconds: Math.max(1, Math.round((Date.now() - homeworkOpenedAtRef.current) / 1000)),
                    }
                  ).then((ok) => {
                    submittingHomeworkRef.current = false;
                    setIsSubmittingHomework(false);
                    if (ok) {
                      try {
                        localStorage.removeItem(
                          getHomeworkDraftKey(
                            activeProfile.id,
                            activeHomeworkModal.classroomId,
                            activeHomeworkModal.assignmentId
                          )
                        );
                      } catch {}
                      setActiveHomeworkModal(null);
                    }
                  });
                  submittingHomeworkRef.current = true;
                  setIsSubmittingHomework(true);
                }}
              >
                {isSubmittingHomework ? 'Đang nộp bài...' : 'Nộp bài cho giáo viên'}
              </UiverseMagicButton>
            </div>
          </div>
        )}
      </UiverseGlassModal>

      {/* 3-Strike Isomorphic Mistake Redo Modal */}
      <UiverseGlassModal
        isOpen={!!activeMistake && !!redoInstance}
        onClose={() => {
          setActiveMistake(null);
          setRedoInstance(null);
        }}
        title={`🔄 Làm Lại Câu Sai Với Bộ Số Đẳng Cấu Mới (${
          activeMistake?.redoSuccessCount ?? 0
        }/3)`}
        maxWidthClass="max-w-2xl"
      >
        {activeMistake && redoInstance && (
          <div className="space-y-4 text-xs sm:text-sm text-[#3F3B36] dark:text-[#D4D4D8]">
            <div className="p-3 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A] font-mono text-xs font-semibold text-[#C2410C] dark:text-[#FB923C]">
              Chuyên đề: {redoInstance.topicName} · Biến thể #{activeMistake.redoSuccessCount + 1}
            </div>

            <p className="text-base font-semibold text-[#1C1917] dark:text-[#F4F4F5] leading-relaxed">
              {redoInstance.renderedContent}
            </p>

            {redoInstance.questionType === 'MULTIPLE_CHOICE' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {redoInstance.shuffledOptions?.map((opt) => (
                  <UiverseHexagonRadio
                    key={opt.label}
                    label={opt.label}
                    text={opt.text}
                    latex={opt.latex}
                    selected={redoAnswer === opt.label}
                    onSelect={() => setRedoAnswer(opt.label)}
                  />
                ))}
              </div>
            )}

            {redoInstance.questionType !== 'MULTIPLE_CHOICE' && (
              <UiverseFloatingInput
                label="Nhập đáp số của biến thể mới này..."
                value={String(redoAnswer)}
                onChange={(e) => setRedoAnswer(e.target.value)}
              />
            )}

            {redoFeedback && (
              <div className="p-3 rounded-xl bg-[#FFF1F2] dark:bg-rose-950/40 border border-[#E11D48]/40 dark:border-rose-700/60 text-xs font-mono text-[#9F1239] dark:text-[#FDA4AF]">
                {redoFeedback}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <UiverseMagicButton size="sm" onClick={handleVerifyRedo}>
                ✓ Kiểm Tra Đáp Án (Tăng Tiến Độ Khi Trả Lời Đúng)
              </UiverseMagicButton>
            </div>
          </div>
        )}
      </UiverseGlassModal>
    </div>
  );
};

import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';

const source = fs.readFileSync(new URL('./TeacherPortal.tsx', import.meta.url), 'utf8');

test('teacher workspace keeps five tab views and overview-only task cards', () => {
  for (const tab of ['classrooms', 'requests', 'roster', 'assignments', 'gradebook', 'analytics']) {
    assert.ok(source.includes(`activeTab === '${tab}'`), `Missing tab panel: ${tab}`);
  }
  assert.match(source, /activeTab === 'classrooms' && \(\(\) => \{/);
  assert.ok(!source.includes('<UiverseClassroomInviteTicket'));
  assert.ok(source.includes('id="new-classroom-textbook"'));
  assert.ok(source.includes('id="new-classroom-subject"'));
  assert.ok(source.includes('<UiverseCustomDropdown'));
  for (const action of ["setActiveTab('gradebook')", "setRosterFilter('AT_RISK')", "setActiveTab('assignments')", 'teacherAddStudentToClass(activeClassroom.id', 'grantRetakeToken: true', 'xpBonusDelta: 30', 'teacherPrivateNote:']) {
    assert.ok(source.includes(action), `Missing existing action: ${action}`);
  }
});

test('invitation copy reports only successful clipboard writes as copied', async () => {
  const body = source.split('  const handleCopyInviteCode = async () => {')[1]?.split('\n  };')[0];
  assert.ok(body, 'Invitation copy handler exists');
  const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
  const run = new AsyncFunction('activeClassroom', 'navigator', 'addToast', body);
  for (const [navigator, expected] of [
    [{}, 'warning'],
    [{ clipboard: { writeText: async () => { throw Error('denied'); } } }, 'warning'],
    [{ clipboard: { writeText: async (value) => assert.equal(value, 'CLASS01') } }, 'success'],
  ]) {
    const toasts = [];
    await run({ inviteCode: 'CLASS01' }, navigator, (...args) => toasts.push(args));
    assert.equal(toasts.length, 1);
    assert.equal(toasts[0][0], expected);
  }
  const toasts = [];
  await run(undefined, {}, (...args) => toasts.push(args));
  assert.equal(toasts.length, 0);
});


test('teacher navigation replaces study and competition menus and shares the active tab', () => {
  const shell = fs.readFileSync(new URL('../components/layout/AppShell.tsx', import.meta.url), 'utf8');
  const router = fs.readFileSync(new URL('../App.tsx', import.meta.url), 'utf8');
  const menu = shell.split('const teacherNavItems: NavItemConfig[] = [')[1].split('];')[0];
  for (const tab of ['classrooms', 'roster', 'assignments', 'gradebook', 'analytics']) {
    assert.ok(menu.includes("teacherTab: '" + tab + "'"));
  }
  assert.equal((menu.match(/id: 'teacher'/g) || []).length, 6);
  assert.ok(shell.includes("currentUser?.role === 'TEACHER'\n    ? teacherNavItems"));
  assert.equal(shell.split('handleNavClick(item.id, item.teacherTab)').length - 1, 2);
  assert.equal(shell.split('key={item.teacherTab ?? item.id}').length - 1, 2);
  assert.equal(shell.split('(!item.teacherTab || teacherTab === item.teacherTab)').length - 1, 2);
  assert.ok(router.includes('<AppShell teacherTab={teacherTab} onTeacherTabChange={setTeacherTab}>'));
  assert.ok(router.includes('<TeacherPortal activeTab={teacherTab} setActiveTab={setTeacherTab} />'));
  assert.ok(!source.includes('const [activeTab, setActiveTab]'));
});

test('teacher assignment studio mirrors Wayground start & 2-pane editor and imports MCQ blocks cleanly', async () => {
  const studioSource = fs.readFileSync(new URL('../components/teacher/WaygroundAssignmentStudio.tsx', import.meta.url), 'utf8');
  const appCtxSource = fs.readFileSync(new URL('../context/AppContext.tsx', import.meta.url), 'utf8');
  const mod = await import('../components/teacher/waygroundHelpers.ts');

  for (const marker of [
    'Bạn muốn bắt đầu như thế nào?',
    'Tạo bằng lời nhắc hoặc văn bản',
    'Tạo theo Chương trình giảng dạy',
    'Bắt đầu từ đầu',
    'Sử dụng mẫu',
    'Tìm câu hỏi',
    'Hành động AI',
    'Xem trước Quiz',
    'Xuất bản',
    'Cài đặt',
  ]) {
    assert.ok(studioSource.includes(marker), `Missing Wayground marker: ${marker}`);
  }

  assert.ok(source.includes('<WaygroundAssignmentStudio'));
  assert.ok(source.includes('<WaygroundAssignmentReport'));
  assert.ok(!source.includes('adminCreateQuestion'));
  assert.ok(!source.includes('Phieu_Bai_Tap_He_Thuc_Luong_THPT.pdf'));
  assert.ok(!source.includes('parameterizedQuestions[0] ||\n      questions[0]'));
  assert.ok(source.includes('onDeleteAssignment={teacherDeleteAssignment}'));
  assert.ok(appCtxSource.includes('const teacherCreateQuestion:'));
  assert.ok(appCtxSource.includes('const teacherUpdateQuestion:'));
  assert.ok(appCtxSource.includes('const teacherDeleteAssignment:'));

  const parsed = mod.parseImportedQuestionsText(
    'Câu 1: Thủ đô Việt Nam là?\n*A. Hà Nội\nB. Huế\nC. Đà Nẵng\nD. Cần Thơ\n\nCâu 2: 2 + 2 = ?\nA. 3\nB. 4\nĐáp án: B',
    'hist10'
  );
  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].questionType, 'MULTIPLE_CHOICE');
  assert.equal(parsed[0].staticOptions?.find((o) => o.isCorrect)?.text, 'Hà Nội');
  assert.equal(parsed[1].staticOptions?.find((o) => o.isCorrect)?.text, '4');

  const samples = mod.buildSampleStarterQuestions('math10', 'Toán 10');
  assert.equal(samples.length, 2);
  assert.equal(samples[0].subjectId, 'math10');

  const csvTemplate = mod.buildWaygroundSampleCsv('Vật Lí 10');
  assert.ok(csvTemplate.includes('Question Text,Question Type,Option 1,Option 2,Option 3,Option 4,Option 5,Correct Answer,Time in seconds,Image Link,Answer explanation'));
  assert.ok(!csvTemplate.includes('\n\n'));
  const roundTrip = mod.parseImportedQuestionsText(csvTemplate, 'phys10');
  assert.equal(roundTrip.length, 2);
  assert.equal(roundTrip[0].questionType, 'MULTIPLE_CHOICE');
  assert.equal(roundTrip[0].staticOptions?.[3]?.isCorrect, true);
  assert.equal(roundTrip[1].questionType, 'SHORT_ANSWER');

  const semicolonCsv = csvTemplate.replace(/,/g, ';');
  assert.equal(mod.parseImportedQuestionsText(semicolonCsv, 'phys10').length, 2);

  const userExactCsv = `Question Text,Question Type,Option 1,Option 2,Option 3,Option 4,Option 5,Correct Answer,Time in seconds,Image Link,Answer explanation
"Text of the question

(required)


","Question Type

(default is Multiple Choice)

","Text for option 1

(required in all cases except open-ended & draw questions)","Text for option 2

(required in all cases except open-ended & draw questions)","Text for option 3

(optional)


","Text for option 4

(optional)


","Text for option 5

(optional)


","The correct option choice (between 1-5).

Leave blank for ""Open-Ended"", ""Poll"", ""Draw"" and ""Fill-in-the-Blank"".","Time in seconds

(optional, default value is 30 seconds)
","Link of the image

(optional)


","Explanation for the answer
(optional)


"
Which of these is the largest planet in the Solar System?,Multiple Choice,Earth,Mars,Mercury,Jupiter,Pluto,4,20,https://cdn.pixabay.com/photo/2014/09/08/09/24/solar-system-439046_1280.jpg,"Jupiter is a gas giant."
Which of these celestial bodies are planets?,Checkbox,Venus,Neptune,Uranus,Pluto,,"1,2,3",45,,
Name any one of the two moons of Mars,Fill-in-the-Blank,Phobos,Deimos,,,,,60,,`;
  const waygroundParsed = mod.parseImportedQuestionsText(userExactCsv, 'phys10');
  assert.equal(waygroundParsed.length, 3);
  assert.equal(waygroundParsed[0].staticOptions?.length, 5);
  assert.equal(waygroundParsed[0].staticOptions?.[3]?.text, 'Jupiter');
  assert.equal(waygroundParsed[0].staticOptions?.[3]?.isCorrect, true);
  assert.equal(waygroundParsed[0].estimatedSeconds, 20);
  assert.equal(waygroundParsed[1].staticOptions?.filter((o) => o.isCorrect).length, 3);
  assert.equal(waygroundParsed[2].questionType, 'SHORT_ANSWER');
  assert.ok(waygroundParsed[2].explanationText.includes('Phobos'));

  const reportSource = fs.readFileSync(new URL('../components/teacher/WaygroundAssignmentReport.tsx', import.meta.url), 'utf8');
  assert.ok(reportSource.includes('useState<string | null>(null)'));
  assert.ok(reportSource.includes('{!selectedAssignment && ('));
  for (const label of ['Đánh giá', 'Được giao quiz', 'Câu đúng', 'Tỷ lệ hoàn thành', 'Tổng số học sinh', 'Người tham gia', 'Người chơi', 'Chống gian lận']) {
    assert.ok(reportSource.includes(label), `Missing Wayground report label: ${label}`);
  }

  const summary = mod.buildAssignmentReportSummary(
    {
      id: 'a1',
      classroomId: 'c1',
      title: 'VatLi10_CuoiHK1_Wayground',
      description: '',
      subjectId: 'phys10',
      chapterNumber: 1,
      deliveryMode: 'ISOMORPHIC_AUTO_EXAM',
      durationMinutes: 45,
      dueDate: '2026-11-28',
      allowLateSubmission: true,
      strictAntiCheat: true,
      allowFormulaSheet: true,
      matrixConfig: { tier1Percent: 30, tier2Percent: 30, tier3Percent: 25, tier4Percent: 15 },
      questionIds: ['q1', 'q2'],
      attachments: [],
      rubricCriteria: [],
      isPublished: true,
      createdAt: 'today',
      submissions: [
        {
          id: 's1',
          assignmentId: 'a1',
          classroomId: 'c1',
          studentUserId: 'u1',
          studentFullName: 'Than Ngoc Son',
          studentEmail: 'son@fpt.edu.vn',
          submittedAt: 'now',
          isLate: false,
          seedSignatureUsed: '#1',
          answersPayload: { q1: { isCorrect: true }, q2: { isCorrect: false } },
          tabSwitchCount: 0,
          timeSpentSeconds: 120,
          integrityStatus: 'CLEAN',
          gradingStatus: 'AUTO_GRADED',
          finalScoreScale10: 5,
          xpBonusAwarded: 0,
        },
      ],
    },
    [
      { userId: 'u1', username: 'son', fullName: 'Than Ngoc Son', email: 'son@fpt.edu.vn', groupTeamName: '1', eloRating: 1000, xpPoints: 10, streakDays: 1, trustScore: 100, rosterStatus: 'EXCELLENT', assignmentsSubmitted: 1, assignmentsTotal: 1, averageClassScore10: 5, teacherPrivateNote: '', retakeTokensGranted: 0, joinedAt: 'today' },
      { userId: 'u2', username: 'hang', fullName: 'Minh Hang', email: 'hang@fpt.edu.vn', groupTeamName: '1', eloRating: 1000, xpPoints: 10, streakDays: 1, trustScore: 100, rosterStatus: 'ON_TRACK', assignmentsSubmitted: 0, assignmentsTotal: 1, averageClassScore10: 0, teacherPrivateNote: '', retakeTokensGranted: 0, joinedAt: 'today' },
    ],
    []
  );
  assert.equal(summary.totalStudents, 2);
  assert.equal(summary.totalQuestions, 2);
  assert.equal(summary.completionPercent, 50);
  assert.equal(summary.accuracyPercent, 50);
  assert.deepEqual(summary.questionPassRates, [100, 0]);
  assert.deepEqual(summary.rows[0].cells, ['correct', 'wrong']);
  assert.deepEqual(summary.rows[1].cells, ['unsubmitted', 'unsubmitted']);
});

test('teacher RBAC boundaries, ownership checks, 4 question formats, and Grade 11-12 subjects', async () => {
  const { SEED_SUBJECTS } = await import('../data/seedData.ts');
  const grades = new Set(SEED_SUBJECTS.map((s) => s.grade));
  assert.equal(grades.has(10), true);
  assert.equal(grades.has(11), true);
  assert.equal(grades.has(12), true);

  const {
    authorizeClassroomSync,
    authorizeSubmissionGrading,
    authorizeQuestionMutation,
  } = await import('../server/serverVault.ts');

  const users = [
    {
      id: 't_verified',
      username: 't1',
      email: 't1@fpt.edu.vn',
      fullName: 'Verified Teacher',
      role: 'TEACHER',
      teacherStatus: 'VERIFIED_EDUCATOR',
      schoolName: 'THPT FPT',
      className: 'GV',
      textbookSet: 'KNTT',
      selectedSubjects: ['math10'],
      isBanned: false,
      eloRating: 1200,
      xpPoints: 0,
      streakDays: 0,
      trustScore: 100,
      joinedAt: '2026-01-01',
    },
    {
      id: 't_pending',
      username: 't2',
      email: 't2@fpt.edu.vn',
      fullName: 'Pending Teacher',
      role: 'TEACHER',
      teacherStatus: 'PENDING_REVIEW',
      schoolName: 'THPT FPT',
      className: 'GV',
      textbookSet: 'KNTT',
      selectedSubjects: ['math10'],
      isBanned: false,
      eloRating: 1200,
      xpPoints: 0,
      streakDays: 0,
      trustScore: 100,
      joinedAt: '2026-01-01',
    },
  ];
  const verifiedPayload = {
    sub: 't_verified',
    email: 't1@fpt.edu.vn',
    role: 'TEACHER',
    deviceHash: 'd1',
    iat: 1,
    exp: 999999999999,
  };
  const pendingPayload = { ...verifiedPayload, sub: 't_pending', email: 't2@fpt.edu.vn' };

  const clsOwn = {
    id: 'cls_own',
    teacherId: 't_verified',
    teacherName: 'Verified Teacher',
    className: '11A1',
    schoolName: 'THPT FPT',
    inviteCode: 'OWN001',
    textbookSet: 'KNTT',
    primarySubjectId: 'math11',
    announcementBanner: 'Hi',
    autoApproveJoinRequests: true,
    students: [],
    pendingJoinStudentIds: [],
    assignments: [],
    createdAt: '2026-01-01',
  };
  const clsOther = { ...clsOwn, id: 'cls_other', teacherId: 't_someone_else' };

  assert.equal(authorizeClassroomSync(pendingPayload, users, [clsOwn], [clsOwn]).allowed, false);
  assert.equal(authorizeClassroomSync(verifiedPayload, users, [clsOwn, clsOther], [clsOwn]).allowed, true);
  assert.equal(authorizeClassroomSync(verifiedPayload, users, [clsOwn, clsOther], [clsOther]).allowed, false);

  assert.equal(authorizeSubmissionGrading(verifiedPayload, users, [clsOwn, clsOther], 'cls_own').allowed, true);
  assert.equal(authorizeSubmissionGrading(verifiedPayload, users, [clsOwn, clsOther], 'cls_other').allowed, false);

  const lockedQ = {
    id: 'q_sys',
    subjectId: 'math11',
    chapterNumber: 1,
    topicName: 'System',
    questionType: 'MULTIPLE_CHOICE',
    difficultyTier: 2,
    estimatedSeconds: 60,
    textbookSet: 'ALL',
    isParameterized: false,
    contentTemplate: 'Sys?',
    explanationText: 'Exp',
    isVerified: true,
    isSystemLocked: true,
  };
  const ownQ = {
    ...lockedQ,
    id: 'q_own',
    createdByTeacherId: 't_verified',
    isSystemLocked: false,
  };

  assert.equal(authorizeQuestionMutation(verifiedPayload, users, [lockedQ, ownQ], [lockedQ]).allowed, false);
  assert.equal(authorizeQuestionMutation(verifiedPayload, users, [lockedQ, ownQ], [ownQ]).allowed, true);

  const portalSource = fs.readFileSync(new URL('./TeacherPortal.tsx', import.meta.url), 'utf8');
  assert.ok(portalSource.includes('isTeacherVerifiedStatus(currentUser.teacherStatus)'));
  assert.ok(portalSource.includes('teacherUpdateAssignment('));
  assert.ok(!portalSource.includes('owned.length > 0 ? owned : classrooms'));
  assert.ok(!portalSource.includes('auditLogs'));
  assert.ok(!portalSource.includes('liveTournaments'));

  const studioSource = fs.readFileSync(
    new URL('../components/teacher/WaygroundAssignmentStudio.tsx', import.meta.url),
    'utf8'
  );
  for (const qt of ['MULTIPLE_CHOICE', 'TRUE_FALSE_CLUSTER', 'SHORT_ANSWER', 'PYTHON_CODING']) {
    assert.ok(studioSource.includes(qt), `Missing question type option in studio: ${qt}`);
  }
  assert.ok(studioSource.includes('Đang sửa đề'));
  assert.ok(studioSource.includes('Lưu cập nhật'));

  const reportSource = fs.readFileSync(
    new URL('../components/teacher/WaygroundAssignmentReport.tsx', import.meta.url),
    'utf8'
  );
  assert.ok(reportSource.includes('Sửa đề'));
  assert.ok(reportSource.includes('onEditAssignment(asg)'));
  assert.ok(reportSource.includes('onEditAssignment(selectedAssignment)'));

  const appShellSource = fs.readFileSync(
    new URL('../components/layout/AppShell.tsx', import.meta.url),
    'utf8'
  );
  for (const routeId of ["id: 'learn'", "id: 'exam_hub'", "id: 'feedback'"]) {
    assert.ok(appShellSource.includes(routeId), `Missing teacher reference nav route: ${routeId}`);
  }
});

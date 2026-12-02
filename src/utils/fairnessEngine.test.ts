import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  scoreTrueFalseCluster,
  calculateArenaQuestionScore,
  calculateFairEloDelta,
  evaluateAntiCheatTelemetry,
  generateIsomorphicQuestion,
  evaluatePythonCodeSubmission,
  calculateSm2SrsMetadata,
  inspectPythonCodeQuality,
  generateSocraticTutorResponse,
  isStudentRankingEligible,
  calculateNormalizedClassClanStandings,
  applyArenaMatchResultToUser,
  recoverSessionUserFromStoragePayload,
  canExecuteTeacherLmsAction,
  transpilePythonFunctionToJs,
  evaluateSafeMath,
  evaluateSafeCondition,
  sealExamPacketAnswers,
  unsealQuestionInstanceAnswers,
  gradeQuestionInstance,
  buildIsomorphicExamPacket,
} from './fairnessEngine';
import { executeCodeInWorker } from './pythonWorkerSandbox';
import {
  SecurityViolationError,
  encryptVaultState,
  verifyAndDecryptVaultState,
  verifyPasswordConstantTime,
  isPbkdf2PasswordHash,
  signSessionToken,
  verifySessionToken,
} from './securityCrypto';
import { SEED_USERS } from '../data/seedData';
import {
  arithmeticSequenceFixture,
  cubicFixture,
  decayFixture,
  parabolFixture,
  cosineFixture,
} from './mathEngine.testFixtures';
import type { Question, TrueFalseClusterStatement, User } from '../types';

test('GDPT 2018 True/False 4-Statement Cluster scoring follows exact 0.1 / 0.25 / 0.5 / 1.0 rule', () => {
  const statements: TrueFalseClusterStatement[] = [
    { id: 'a', text: 'Mệnh đề a', isTrue: true },
    { id: 'b', text: 'Mệnh đề b', isTrue: false },
    { id: 'c', text: 'Mệnh đề c', isTrue: true },
    { id: 'd', text: 'Mệnh đề d', isTrue: false },
  ];

  // 1 correct ('a' is true, others wrong)
  const r1 = scoreTrueFalseCluster(statements, { a: true, b: true, c: false, d: true });
  assert.equal(r1.correctCount, 1);
  assert.equal(r1.points, 0.1);

  // 2 correct ('a' and 'b' correct)
  const r2 = scoreTrueFalseCluster(statements, { a: true, b: false, c: false, d: true });
  assert.equal(r2.correctCount, 2);
  assert.equal(r2.points, 0.25);

  // 3 correct ('a', 'b', 'c' correct)
  const r3 = scoreTrueFalseCluster(statements, { a: true, b: false, c: true, d: true });
  assert.equal(r3.correctCount, 3);
  assert.equal(r3.points, 0.5);

  // 4 correct (all 4 correct)
  const r4 = scoreTrueFalseCluster(statements, { a: true, b: false, c: true, d: false });
  assert.equal(r4.correctCount, 4);
  assert.equal(r4.points, 1.0);
});

test('Isomorphic Question Engine generates distinct parameter values per student seed with exact answers', () => {
  const sampleQuestion: Question = {
    id: 'phys10_newton_2',
    subjectId: 'phys10',
    chapterNumber: 2,
    topicName: 'Định luật II Newton',
    questionType: 'MULTIPLE_CHOICE',
    difficultyTier: 2,
    estimatedSeconds: 45,
    textbookSet: 'KNTT',
    isParameterized: true,
    contentTemplate:
      'Một vật có khối lượng m = {{m}} kg chuyển động với gia tốc a = {{a}} m/s². Hợp lực tác dụng lên vật có độ lớn là:',
    parameterRules: [
      { varName: 'm', min: 2, max: 12, step: 1 },
      { varName: 'a', min: 2, max: 8, step: 1 },
    ],
    answerFormula: 'm * a',
    unitSuffix: 'N',
    explanationText: 'Áp dụng Định luật II Newton: F = m.a',
    isVerified: true,
  };

  const instStudentA = generateIsomorphicQuestion(sampleQuestion, 'student_minhanh_attempt1');
  const instStudentB = generateIsomorphicQuestion(sampleQuestion, 'student_hoangnam_attempt2');

  assert.equal(instStudentA.difficultyTier, instStudentB.difficultyTier);
  assert.equal(instStudentA.estimatedSeconds, instStudentB.estimatedSeconds);

  const expectedForceA = instStudentA.generatedParams.m * instStudentA.generatedParams.a;
  const correctOptA = instStudentA.shuffledOptions?.find(
    (o) => o.label === instStudentA.correctOptionLabel
  );
  assert.equal(correctOptA?.text, `${expectedForceA} N`);
});

test('Arena 1v1 score calculation rewards speed and penalizes spam guessing under 3 seconds', () => {
  const fastCorrect = calculateArenaQuestionScore({
    isCorrect: true,
    difficultyTier: 3,
    timeUsedSeconds: 5,
    maxTimeSeconds: 30,
  });
  assert.ok(fastCorrect.score > 250);
  assert.equal(fastCorrect.isSpamGuessPenalty, false);

  const spamWrong = calculateArenaQuestionScore({
    isCorrect: false,
    difficultyTier: 3,
    timeUsedSeconds: 1.2,
    maxTimeSeconds: 30,
  });
  assert.equal(spamWrong.score, 0);
  assert.equal(spamWrong.isSpamGuessPenalty, true);
  assert.equal(spamWrong.lockoutSeconds, 3);
});

test('Fair ELO Calculator blocks Super Admin sandbox and invalidated attempts from affecting ELO', () => {
  const adminSandbox = calculateFairEloDelta({
    playerElo: 1500,
    opponentElo: 1500,
    actualOutcome: 1,
    calibrationMatchesPlayed: 2,
    integrityStatus: 'CLEAN',
    isSandbox: true,
  });
  assert.equal(adminSandbox.eloDelta, 0);
  assert.equal(adminSandbox.newElo, 1500);

  const cheaterAttempt = calculateFairEloDelta({
    playerElo: 1400,
    opponentElo: 1500,
    actualOutcome: 1,
    calibrationMatchesPlayed: 5,
    integrityStatus: 'INVALIDATED',
    isSandbox: false,
  });
  assert.equal(cheaterAttempt.eloDelta, 0);

  const cleanStudentWin = calculateFairEloDelta({
    playerElo: 1400,
    opponentElo: 1500,
    actualOutcome: 1,
    calibrationMatchesPlayed: 5,
    integrityStatus: 'CLEAN',
    isSandbox: false,
  });
  assert.ok(cleanStudentWin.eloDelta > 12);
});

test('Anti-Cheat Telemetry enforces 1/3, 2/3, 3/3 tab switch penalties and speed anomaly detection', () => {
  const mockQuestions: any[] = [
    { instanceId: 'q1', estimatedSeconds: 60 },
    { instanceId: 'q2', estimatedSeconds: 60 },
    { instanceId: 'q3', estimatedSeconds: 60 },
  ];

  const speedCheck = evaluateAntiCheatTelemetry({
    currentTrustScore: 100,
    tabSwitchCount: 0,
    questions: mockQuestions,
    timeSpentMsByQuestion: { q1: 1200, q2: 1400, q3: 1800 },
    correctByQuestion: { q1: true, q2: true, q3: true },
  });
  assert.equal(speedCheck.suspiciousSpeedCount, 3);
  assert.equal(speedCheck.integrityStatus, 'FLAGGED');

  const tabViolation = evaluateAntiCheatTelemetry({
    currentTrustScore: 100,
    tabSwitchCount: 3,
    questions: mockQuestions,
    timeSpentMsByQuestion: { q1: 25000, q2: 30000, q3: 35000 },
    correctByQuestion: { q1: true, q2: true, q3: true },
  });
  assert.equal(tabViolation.integrityStatus, 'INVALIDATED');
  assert.equal(tabViolation.autoSubmittedByViolation, true);
  assert.equal(tabViolation.newTrustScore, 78);
});

test('Python 3 Grade 10 code sandbox evaluates test cases accurately', () => {
  const code = `def tong_chan(nums):
    s = 0
    for x in nums:
        if x % 2 == 0:
            s = s + x
    return s`;

  const result = evaluatePythonCodeSubmission(code, 'tong_chan', [
    { id: 'tc1', description: 'Mảng cơ bản', input: '[1, 2, 3, 4, 6]', expectedOutput: '12' },
    { id: 'tc2', description: 'Toàn số lẻ', input: '[1, 3, 5]', expectedOutput: '0' },
  ]);

  assert.equal(result.passedCount, 2);
  assert.equal(result.totalCount, 2);
});

test('v2.0 SM-2 Spaced Repetition increases intervalDays on quality 5 and resets to 1 day on quality 1', () => {
  const initial = {
    flashcardId: 'fc_math_01',
    easinessFactor: 2.5,
    intervalDays: 1,
    repetitions: 0,
    nextReviewDate: '2026-11-12T00:00:00Z',
    lastQuality: 4 as const,
  };

  const step1 = calculateSm2SrsMetadata(initial, 5);
  assert.equal(step1.repetitions, 1);
  assert.equal(step1.intervalDays, 1);
  assert.ok(step1.easinessFactor >= 2.5);

  const step2 = calculateSm2SrsMetadata(step1, 5);
  assert.equal(step2.repetitions, 2);
  assert.equal(step2.intervalDays, 3);

  const step3 = calculateSm2SrsMetadata(step2, 5);
  assert.equal(step3.repetitions, 3);
  assert.ok(step3.intervalDays >= 7);

  // Forgotten (q = 1) resets intervalDays to 1 and repetitions to 0
  const forgotten = calculateSm2SrsMetadata(step3, 1);
  assert.equal(forgotten.repetitions, 0);
  assert.equal(forgotten.intervalDays, 1);
});

test('v2.0 Python AST/Code Linter detects missing colons, assignment in if, and hardcoded test cases', () => {
  const cleanCode = `def tong_so_chan(nums):
    s = 0
    for x in nums:
        if x % 2 == 0:
            s = s + x
    return s`;
  const cleanReport = inspectPythonCodeQuality(cleanCode, [
    { id: 'tc1', description: 'Test 1', input: '[2, 5, 8, 11, 4]', expectedOutput: '14' },
  ]);
  assert.equal(cleanReport.estimatedTimeComplexity, 'O(N)');
  assert.equal(cleanReport.diagnostics.length, 0);

  const buggyHardcodedCode = `def tong_so_chan(nums)
    if nums == [2, 5, 8, 11, 4]:
        return 14`;
  const badReport = inspectPythonCodeQuality(buggyHardcodedCode, [
    { id: 'tc1', description: 'Test 1', input: '[2, 5, 8, 11, 4]', expectedOutput: '14' },
  ]);
  assert.ok(badReport.diagnostics.some((d) => d.severity === 'ERROR'));
  assert.ok(badReport.diagnostics.some((d) => d.severity === 'FAIRNESS_GUARD'));
});

test('v2.0 Socratic Mistake Analyzer blocks hints during ranked exam and diagnoses calculation traps', () => {
  const mockInstance: any = {
    instanceId: 'inst_1',
    questionId: 'q_math10_01',
    subjectId: 'math10',
    topicName: 'Hàm số bậc hai',
    generatedParams: { a: 2, b: 16 },
    formulaLatex: 'x_I = -\\frac{B}{2A}',
    explanationText: 'x_I = 16 / (2 * 2) = 4',
  };

  // Locked during active ranked exam
  const lockedMsg = generateSocraticTutorResponse({
    instance: mockInstance,
    studentAnswer: '8',
    hintStep: 1,
    isLockedDuringRankedExam: true,
  });
  assert.equal(lockedMsg.isLockedDuringRankedExam, true);
  assert.ok(lockedMsg.content.includes('vô hiệu hóa trong phòng thi xếp hạng'));

  // Unlocked in practice/review: detects student forgot dividing by 2*a (16/2 = 8 instead of 4)
  const step1Msg = generateSocraticTutorResponse({
    instance: mockInstance,
    studentAnswer: '8',
    hintStep: 1,
    isLockedDuringRankedExam: false,
  });
  assert.equal(step1Msg.isLockedDuringRankedExam, false);
  assert.ok(step1Msg.content.includes('quên nhân 2 ở dưới mẫu số'));
});

test('v2.0 Normalized Class Clan Score ranks high-ELO/high-trust small class above low-trust large class', () => {
  const mockUsers: User[] = [
    // Class 10A1 (2 students, ELO 1540, Trust 100%)
    {
      id: 'u1',
      email: 'a@g.com',
      username: 'a',
      fullName: 'A',
      password: '1',
      role: 'STUDENT',
      grade: 10,
      schoolName: 'THPT Ams',
      className: '10A1',
      textbookSet: 'KNTT',
      selectedSubjects: [],
      eloRating: 1540,
      xpPoints: 4000,
      streakDays: 20,
      trustScore: 100,
      calibrationMatchesPlayed: 10,
      isRankedEligible: true,
      isActive: true,
      isImmutableRoot: false,
      createdAt: '',
      subjectMastery: {},
      eloHistory: [],
    },
    // Class 10A2 (3 students, ELO 1350, low Trust 75%)
    {
      id: 'u2',
      email: 'b@g.com',
      username: 'b',
      fullName: 'B',
      password: '1',
      role: 'STUDENT',
      grade: 10,
      schoolName: 'THPT LQD',
      className: '10A2',
      textbookSet: 'CTST',
      selectedSubjects: [],
      eloRating: 1350,
      xpPoints: 2000,
      streakDays: 5,
      trustScore: 75,
      calibrationMatchesPlayed: 5,
      isRankedEligible: true,
      isActive: true,
      isImmutableRoot: false,
      createdAt: '',
      subjectMastery: {},
      eloHistory: [],
    },
    {
      id: 'u3',
      email: 'c@g.com',
      username: 'c',
      fullName: 'C',
      password: '1',
      role: 'STUDENT',
      grade: 10,
      schoolName: 'THPT LQD',
      className: '10A2',
      textbookSet: 'CTST',
      selectedSubjects: [],
      eloRating: 1350,
      xpPoints: 2000,
      streakDays: 5,
      trustScore: 75,
      calibrationMatchesPlayed: 5,
      isRankedEligible: true,
      isActive: true,
      isImmutableRoot: false,
      createdAt: '',
      subjectMastery: {},
      eloHistory: [],
    },
  ];

  const standings = calculateNormalizedClassClanStandings(mockUsers);
  assert.equal(standings[0].className, '10A1');
  assert.equal(standings[0].normalizedSquadElo, 1540);
  assert.ok(standings[1].normalizedSquadElo < 1350);
});

test('Multi-Grade (Grade 11 & Grade 12) Isomorphic Questions generate exact answers and distinct options', async () => {
  const math11Q = arithmeticSequenceFixture;
  const math12Q = cubicFixture;
  const phys12Q = decayFixture;

  const inst11 = generateIsomorphicQuestion(math11Q!, 'student_grade11_seed');
  const expected11 =
    inst11.generatedParams.u1 +
    (inst11.generatedParams.n - 1) * inst11.generatedParams.d;
  const correctOpt11 = inst11.shuffledOptions?.find(
    (o) => o.label === inst11.correctOptionLabel
  );
  assert.equal(correctOpt11?.text, String(expected11));

  const inst12 = generateIsomorphicQuestion(math12Q!, 'student_grade12_seed');
  const b = inst12.generatedParams.b;
  const k = inst12.generatedParams.k;
  const expected12 = b * b * b + k * b;
  const correctOpt12 = inst12.shuffledOptions?.find(
    (o) => o.label === inst12.correctOptionLabel
  );
  assert.equal(correctOpt12?.text, String(expected12));

  const instPhys12 = generateIsomorphicQuestion(phys12Q!, 'student_phys12_seed');
  assert.equal(instPhys12.expectedNumericAnswer, instPhys12.generatedParams.m0 / 8);
});

test('Autonomous Self-Diagnostics & Auto-Fix Engine passes all 8 checks and auto-heals tampered state', async () => {
  const {
    SEED_USERS,
    SEED_SUBJECTS,
    SEED_QUESTIONS,
    SEED_FLASHCARDS,
    SEED_CLASSROOMS,
  } = await import('../data/seedData');
  const { runSystemSelfDiagnosticsAndAutoFix } = await import('./selfDiagnosticEngine');

  // 1. Clean state check
  const cleanReport = runSystemSelfDiagnosticsAndAutoFix({
    users: SEED_USERS,
    subjects: SEED_SUBJECTS,
    questions: SEED_QUESTIONS,
    flashcards: SEED_FLASHCARDS,
    classrooms: SEED_CLASSROOMS,
  });

  assert.equal(cleanReport.results.length, 8);
  assert.equal(cleanReport.allPassed, true);

  // 2. Tampered state (missing root admin + teacher wrongly marked ranked eligible)
  const tamperedUsers = SEED_USERS.filter(
    (u) => u.email !== 'quantri.deeplearning@thpt-fpt.edu.vn'
  ).map((u) => (u.role === 'TEACHER' ? { ...u, isRankedEligible: true } : u));

  const healedReport = runSystemSelfDiagnosticsAndAutoFix({
    users: tamperedUsers,
    subjects: SEED_SUBJECTS,
    questions: SEED_QUESTIONS,
    flashcards: SEED_FLASHCARDS,
    classrooms: SEED_CLASSROOMS,
  });

  assert.equal(healedReport.allPassed, true);
  assert.ok(healedReport.totalAutoFixed >= 2);
  assert.ok(
    healedReport.healedUsers.some(
      (u) => u.email === 'quantri.deeplearning@thpt-fpt.edu.vn' && u.role === 'SUPER_ADMIN'
    )
  );
  assert.ok(
    healedReport.healedUsers
      .filter((u) => u.role !== 'STUDENT')
      .every((u) => u.isRankedEligible === false)
  );
});

test('Arena 1v1 ELO changes are correctly computed and applied to player history', () => {
  const sampleStudent: User = {
    id: 'usr_stu_arena_test',
    email: 'arena@thpt.edu.vn',
    username: 'arena_hero',
    fullName: 'Nguyễn Minh Quân',
    password: 'password123',
    role: 'STUDENT',
    grade: 10,
    schoolName: 'THPT Chuyên FPT',
    className: 'THPT-A1',
    textbookSet: 'KNTT',
    selectedSubjects: ['math10'],
    eloRating: 1300,
    xpPoints: 500,
    streakDays: 5,
    trustScore: 100,
    calibrationMatchesPlayed: 5,
    isRankedEligible: true,
    isActive: true,
    isImmutableRoot: false,
    createdAt: '2026-11-01T00:00:00Z',
    subjectMastery: { math10: 80 },
    eloHistory: [{ date: 'Khởi tạo', elo: 1300, label: 'Start' }],
  };

  const winResult = applyArenaMatchResultToUser(sampleStudent, {
    opponentName: 'AI Pacemaker',
    opponentElo: 1350,
    playerScore: 420,
    opponentScore: 270,
    subjectId: 'math10',
  });

  assert.ok(winResult.eloDelta > 0);
  assert.equal(winResult.xpEarned, 45);
  assert.equal(winResult.updatedUser.eloRating, 1300 + winResult.eloDelta);
  assert.equal(winResult.updatedUser.xpPoints, 545);
  assert.equal(winResult.updatedUser.eloHistory.length, 2);
  assert.ok(
    winResult.updatedUser.eloHistory[1].label?.includes('1v1 vs AI Pacemaker')
  );
});

test('Web Worker Python sandbox enforces 2-second timeout on infinite loops', async () => {
  const infinitePythonCode = `def loop_forever(n):
    while True:
        pass
    return n`;

  const transpiled = transpilePythonFunctionToJs(infinitePythonCode, 'loop_forever');
  assert.ok(transpiled.jsBody);

  const workerResult = await executeCodeInWorker(
    infinitePythonCode,
    'loop_forever',
    '10',
    250
  );

  assert.equal(workerResult.success, false);
  assert.equal(workerResult.isTimeout, true);
  assert.ok(workerResult.error?.includes('TimeLimitExceeded'));
});

test('Session storage recovery maintains user identity across simulated reloads', () => {
  const mockUsers: User[] = [
    {
      id: 'usr_persisted_1',
      email: 'persisted@fpt.edu.vn',
      username: 'persisted_student',
      fullName: 'Lê Hoàng Bảo',
      password: 'password123',
      role: 'STUDENT',
      grade: 11,
      schoolName: 'THPT FPT',
      className: 'THPT-11A1',
      textbookSet: 'KNTT',
      selectedSubjects: ['math11'],
      eloRating: 1465,
      xpPoints: 1250,
      streakDays: 9,
      trustScore: 100,
      calibrationMatchesPlayed: 6,
      isRankedEligible: true,
      isActive: true,
      isImmutableRoot: false,
      createdAt: '2026-11-10T00:00:00Z',
      subjectMastery: { math11: 88 },
      eloHistory: [],
    },
  ];

  const sessionPayload = JSON.stringify({
    userId: 'usr_persisted_1',
    loggedAt: '2026-11-13T12:00:00Z',
  });
  const masterPayload = JSON.stringify({
    users: mockUsers,
  });

  const recovered = recoverSessionUserFromStoragePayload(
    sessionPayload,
    masterPayload,
    []
  );

  assert.ok(recovered);
  assert.equal(recovered?.id, 'usr_persisted_1');
  assert.equal(recovered?.eloRating, 1465);
  assert.equal(recovered?.fullName, 'Lê Hoàng Bảo');
});

test('RBAC guard rejects student attempts and unverified teachers from modifying classroom rosters', () => {
  const studentActor = {
    role: 'STUDENT' as const,
    isBanned: false,
  };
  const pendingTeacherActor = {
    role: 'TEACHER' as const,
    isBanned: false,
    teacherStatus: 'PENDING_REVIEW' as const,
  };
  const teacherActor = {
    role: 'TEACHER' as const,
    isBanned: false,
    teacherStatus: 'VERIFIED_EDUCATOR' as const,
  };
  const superAdminActor = {
    role: 'SUPER_ADMIN' as const,
    isBanned: false,
  };

  assert.equal(canExecuteTeacherLmsAction(null).allowed, false);
  assert.equal(canExecuteTeacherLmsAction(studentActor).allowed, false);
  assert.equal(canExecuteTeacherLmsAction(pendingTeacherActor).allowed, false);
  assert.equal(canExecuteTeacherLmsAction(teacherActor).allowed, true);
  assert.equal(canExecuteTeacherLmsAction(superAdminActor).allowed, true);
});

test('Security 1: public user fixtures contain no passwords or hashes', () => {
  assert.ok(SEED_USERS.length >= 3);
  for (const user of SEED_USERS) assert.equal(user.password, '');
});

test('Security 2: Encrypted HMAC Vault detects single-character DevTools tampering', () => {
  const vaultPayload = {
    users: SEED_USERS,
    eloOverrideAttempt: 1200,
  };
  const encrypted = encryptVaultState(vaultPayload);
  assert.ok(encrypted.includes('"v":"2.0-SECURE"'));
  assert.equal(encrypted.includes('quantri.deeplearning@thpt-fpt.edu.vn'), false);

  const validCheck = verifyAndDecryptVaultState<typeof vaultPayload>(encrypted);
  assert.equal(validCheck.valid, true);
  assert.equal(validCheck.tampered, false);
  assert.equal(validCheck.data?.eloOverrideAttempt, 1200);

  // Mutate 1 character in HMAC or payload
  const parsed = JSON.parse(encrypted) as { v: string; iv: string; payload: string; hmac: string };
  const mutatedHmac =
    (parsed.hmac[0] === 'a' ? 'b' : 'a') + parsed.hmac.slice(1);
  const tamperedRaw = JSON.stringify({ ...parsed, hmac: mutatedHmac });

  const tamperedCheck = verifyAndDecryptVaultState(tamperedRaw);
  assert.equal(tamperedCheck.valid, false);
  assert.equal(tamperedCheck.tampered, true);
  assert.equal(tamperedCheck.data, null);
});

test('Security 3: AST Sandbox Firewall blocks dangerous identifiers in math, conditions, Python eval, and Worker', async () => {
  const attacks = [
    'window.location',
    'localStorage.getItem("x")',
    'eval("1+1")',
    'a.__proto__',
    'process.exit(1)',
  ];

  for (const atk of attacks) {
    assert.throws(() => evaluateSafeMath(atk, { a: 2 }), SecurityViolationError);
    assert.throws(() => evaluateSafeCondition(atk, { a: 2 }), SecurityViolationError);
    assert.throws(
      () =>
        evaluatePythonCodeSubmission(
          `def f(x):\n    return ${atk}`,
          'f',
          [{ id: '1', description: 't', input: '1', expectedOutput: '1', isHidden: false }]
        ),
      SecurityViolationError
    );

    const workerRes = await executeCodeInWorker(`def f(x):\n    return ${atk}`, 'f', '1', 300);
    assert.equal(workerRes.success, false);
    assert.ok(workerRes.error?.includes('SECURITY_FIREWALL'));
  }
});

test('Security 4: Zero-Knowledge Exam sealing strips plaintext answers while grading and unsealing still succeed', () => {
  const packet = buildIsomorphicExamPacket([parabolFixture, cosineFixture], 'math10', 'zk_seed_2026', 2);
  assert.ok(packet.questions.length > 0);
  const originalFirst = packet.questions[0];
  const expectedCorrectLabel = originalFirst.correctOptionLabel;
  assert.ok(expectedCorrectLabel);

  const sealed = sealExamPacketAnswers(packet.questions);
  const sealedFirst = sealed[0];
  assert.equal(sealedFirst.correctOptionLabel, undefined);
  assert.equal(sealedFirst.expectedNumericAnswer, undefined);
  assert.ok(sealedFirst.sealedAnswer?.startsWith('zk1.'));
  assert.ok(
    sealedFirst.shuffledOptions?.every((o) => o.isCorrect === undefined),
    'Sealed options must strip isCorrect flag completely'
  );

  // Grading against sealed payload still works
  const gradeCorrect = gradeQuestionInstance(sealedFirst, expectedCorrectLabel);
  assert.equal(gradeCorrect.isFullyCorrect, true);
  assert.equal(gradeCorrect.earnedPoints, 1.0);

  // Unsealing restores full explanation and correctOptionLabel
  const unsealed = unsealQuestionInstanceAnswers(sealedFirst);
  assert.equal(unsealed.correctOptionLabel, expectedCorrectLabel);
  assert.equal(unsealed.explanationText, originalFirst.explanationText);
});

test('Security 5: Signed Session Tokens reject forged SUPER_ADMIN privilege escalation payloads', () => {
  const studentToken = signSessionToken({
    sub: 'usr_student_minhanh',
    email: 'minhanh.thpt@fpt.edu.vn',
    role: 'STUDENT',
  });
  const ok = verifySessionToken(studentToken);
  assert.equal(ok.valid, true);
  assert.equal(ok.payload?.role, 'STUDENT');

  // Attempt role escalation by replacing JWT payload segment without valid signature
  const [header, , sig] = studentToken.split('.');
  const forgedPayload = Buffer.from(
    JSON.stringify({
      sub: 'usr_admin_root',
      email: 'quantri.deeplearning@thpt-fpt.edu.vn',
      role: 'SUPER_ADMIN',
      deviceHash: ok.payload?.deviceHash,
      iat: ok.payload?.iat,
      exp: (ok.payload?.exp ?? 0) + 3600,
    })
  )
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');

  const forgedToken = `${header}.${forgedPayload}.${sig}`;
  const forgedCheck = verifySessionToken(forgedToken);
  assert.equal(forgedCheck.valid, false);
  assert.equal(forgedCheck.reason, 'INVALID_SIGNATURE');
});






test('only eligible students enter individual and class rankings, even with incorrect staff flags', () => {
  const student = {
    ...SEED_USERS.find((user) => user.role === 'STUDENT')!,
    role: 'STUDENT' as const,
    isRankedEligible: true,
    isImmutableRoot: false,
    className: '10A1',
    schoolName: 'Ranking test school',
  };
  const excluded: User[] = [
    { ...student, id: 'teacher', role: 'TEACHER', eloRating: 9999 },
    { ...student, id: 'admin', role: 'SUPER_ADMIN', eloRating: 9999 },
    { ...student, id: 'root', isImmutableRoot: true },
    { ...student, id: 'unranked', isRankedEligible: false },
  ];
  assert.equal(isStudentRankingEligible(student), true);
  for (const user of excluded) assert.equal(isStudentRankingEligible(user), false);
  assert.deepEqual(
    calculateNormalizedClassClanStandings([student, ...excluded]),
    calculateNormalizedClassClanStandings([student])
  );
  assert.deepEqual(calculateNormalizedClassClanStandings(excluded), []);
});

test('Security 6: Node VM Python sandbox blocks global/this escapes and terminates infinite loops within timeout', () => {
  const startMs = Date.now();
  const loopRes = evaluatePythonCodeSubmission(
    'def loop_forever(n):\n    while True:\n        pass\n    return n',
    'loop_forever',
    [{ id: 'tc1', description: 'infinite loop', input: '5', expectedOutput: '5' }]
  );
  const elapsedMs = Date.now() - startMs;
  assert.equal(loopRes.passedCount, 0);
  assert.ok(loopRes.caseResults[0].actualOutput.includes('RuntimeError'));
  assert.ok(elapsedMs < 1500, `Expected VM timeout well under 1.5s, took ${elapsedMs}ms`);

  for (const dangerous of ['global', 'this', 'self']) {
    assert.throws(
      () =>
        evaluatePythonCodeSubmission(
          `def f(x):\n    return ${dangerous}`,
          'f',
          [{ id: '1', description: 'escape', input: '1', expectedOutput: '1' }]
        ),
      SecurityViolationError
    );
  }
});


test('Security 7: evaluateSafeMath and evaluateSafeCondition run strictly zero-eval (CSP-safe without unsafe-eval)', () => {
  const originalFunction = globalThis.Function;
  (globalThis as unknown as { Function: FunctionConstructor }).Function = function blockedCspEval() {
    throw new Error('CSP blocked unsafe-eval');
  } as unknown as FunctionConstructor;

  try {
    assert.equal(evaluateSafeMath('a', { a: 5 }), 5);
    assert.equal(evaluateSafeMath('a^2 + 2*b - 1', { a: -3, b: 4 }), 16);
    assert.equal(evaluateSafeMath('sin_deg(30) + Math.max(1, 2, 3) + round(PI)', {}), 6.5);
    assert.equal(evaluateSafeMath('-2^2', {}), -4);
    assert.equal(evaluateSafeMath('(-2)^2', {}), 4);
    assert.throws(() => evaluateSafeMath('1 / 0', {}));
    assert.throws(() => evaluateSafeMath('1 + * 2', {}));
    assert.equal(evaluateSafeCondition('delta >= 0 && a > 0', { a: 1, b: -4, c: 3 }), true);
    assert.equal(evaluateSafeCondition('a === 2 || b !== 3', { a: 1, b: 3 }), false);
    assert.equal(evaluateSafeCondition('!(a < 0)', { a: 2 }), true);
    assert.equal(evaluateSafeMath('1.5e2 + 5e-1', {}), 150.5);
    assert.equal(evaluateSafeMath('2e3 / 1e2', {}), 20);
    assert.equal(evaluateSafeCondition('1e-3 < 1e-2', {}), true);
    assert.throws(() => evaluateSafeMath('1e', {}));
  } finally {
    globalThis.Function = originalFunction;
  }

  const workerSource = fs.readFileSync(
    path.join(process.cwd(), 'src', 'utils', 'pythonWorkerSandbox.ts'),
    'utf8'
  );
  assert.equal(workerSource.includes('new Function'), false);
});

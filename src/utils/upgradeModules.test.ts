import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateNextStudyStreak,
  evaluateUnlockedBadges,
  HONOR_BADGES,
  buildIsomorphicExamPacket,
  verifyPasswordCredential,
} from './fairnessEngine.ts';
import {
  encryptVaultState,
  verifyAndDecryptVaultState,
} from './securityCrypto.ts';
import {
  sanitizeDuelPin,
  isValidDuelPin,
  isRoomExpired,
  type DuelRoomData,
} from './duelNetworkEngine.ts';
import { buildA4ExamPrintHtml, renderRichLatexToHtml } from './examPrintEngine.ts';
import { SEED_QUESTIONS, SEED_FLASHCARDS, SEED_SUBJECTS, SEED_USERS } from '../data/seedData.ts';
import {
  ANT_RANKS,
  getKienRankInfo,
  mapHonorBadgeToDeepTrack,
} from './kienRanks.ts';

describe('Module 7: Study Streak & Honor Badges Pure Logic', () => {
  it('maintains current streak when already active today', () => {
    const res = calculateNextStudyStreak('2026-11-14', 6, { todayDateStr: '2026-11-14' });
    assert.equal(res.nextStreak, 6);
    assert.equal(res.isMaintained, true);
    assert.equal(res.isBonusAwarded, false);
  });

  it('increments streak on consecutive day and awards milestone XP at day 3, 7, 30', () => {
    const day3 = calculateNextStudyStreak('2026-11-13', 2, { todayDateStr: '2026-11-14' });
    assert.equal(day3.nextStreak, 3);
    assert.equal(day3.isBonusAwarded, true);
    assert.equal(day3.milestoneXpBonus, 50);

    const day7 = calculateNextStudyStreak('2026-11-13', 6, { todayDateStr: '2026-11-14' });
    assert.equal(day7.nextStreak, 7);
    assert.equal(day7.milestoneXpBonus, 150);

    const day30 = calculateNextStudyStreak('2026-11-13', 29, { todayDateStr: '2026-11-14' });
    assert.equal(day30.nextStreak, 30);
    assert.equal(day30.milestoneXpBonus, 500);
  });

  it('uses streak freeze token across a 1-day gap when available', () => {
    const frozen = calculateNextStudyStreak('2026-11-12', 11, {
      todayDateStr: '2026-11-14',
      availableFreezes: 1,
    });
    assert.equal(frozen.nextStreak, 12);
    assert.equal(frozen.freezeConsumed, true);
    assert.equal(frozen.isMaintained, true);

    const broken = calculateNextStudyStreak('2026-11-12', 11, {
      todayDateStr: '2026-11-14',
      availableFreezes: 0,
    });
    assert.equal(broken.nextStreak, 1);
    assert.equal(broken.isMaintained, false);
  });

  it('unlocks appropriate Honor Badges without duplicating already unlocked badges', () => {
    assert.equal(HONOR_BADGES.length, 5);
    const out = evaluateUnlockedBadges({
      streakDays: 8,
      trustScore: 100,
      calibrationMatchesPlayed: 12,
      winStreak1v1: 5,
      cleanExamsCount: 10,
      unlockedBadgeIds: ['badge_streak_3'],
    });
    assert.equal(out.totalBadgeIds.includes('badge_streak_3'), true);
    assert.equal(out.totalBadgeIds.includes('badge_streak_7'), true);
    assert.equal(out.totalBadgeIds.includes('badge_arena_5'), true);
    assert.equal(out.totalBadgeIds.includes('badge_trust_gold'), true);
    // badge_streak_3 already existed so bonusXp excludes its 50 XP
    assert.equal(out.bonusXp, 150 + 200 + 300);
  });
});

describe('Module 6: Duel Network Engine Pure Helpers', () => {
  it('sanitizes and validates 6-digit PINs', () => {
    assert.equal(sanitizeDuelPin('84a92-0199'), '849201');
    assert.equal(isValidDuelPin('849201'), true);
    assert.equal(isValidDuelPin('84920'), false);
    assert.equal(isValidDuelPin('84920a'), false);
  });

  it('expires rooms after 1 hour TTL', () => {
    const sampleRoom: DuelRoomData = {
      pin: '123456',
      hostUserId: 'u1',
      hostName: 'An',
      hostElo: 1200,
      subjectId: 'math10',
      questionSeed: 'seed1',
      hostScore: 0,
      guestScore: 0,
      hostQuestionIndex: 0,
      guestQuestionIndex: 0,
      hostLockedRound: -1,
      guestLockedRound: -1,
      status: 'WAITING',
      createdAt: 1000,
      updatedAt: 1000,
    };
    assert.equal(isRoomExpired(sampleRoom, 1000 + 5 * 60 * 1000), false);
    assert.equal(isRoomExpired(sampleRoom, 1000 + 61 * 60 * 1000), true);
  });
});

describe('Module 9: A4 GD&DT Exam Paper HTML Generator', () => {
  it('generates properly escaped A4 GD&DT HTML with OMR answer bubble grid', () => {
    const packet = buildIsomorphicExamPacket(SEED_QUESTIONS, 'math10', 'test_print_101', 4);
    const html = buildA4ExamPrintHtml({
      schoolName: 'THPT <FPT> Hà Nội',
      examTitle: 'Kiểm Tra Giữa Kỳ 1',
      durationMinutes: 45,
      examCode: '101',
      includeAnswerKey: true,
      questions: packet.questions,
    });

    assert.ok(html.includes('THPT &lt;FPT&gt; HÀ NỘI'));
    assert.ok(html.includes('MÃ ĐỀ THI: 101'));
    assert.ok(html.includes('PHIẾU TÔ ĐÁP ÁN TRẮC NGHIỆM'));
    assert.ok(html.includes('ĐÁP ÁN CHẤM NHANH'));
    assert.ok(html.includes('Câu 1:'));
    assert.ok(html.includes('Ⓐ Ⓑ Ⓒ Ⓓ'));
    if (packet.questions.some((q) => Boolean(q.formulaLatex))) {
      assert.ok(html.includes('class="katex-eq"'));
      assert.ok(html.includes('class="katex"'));
      assert.ok(!html.includes('Biểu thức tham chiếu: <code>'));
    }
  });
});

describe('Module 10: Demo Subject Data Isolation', () => {
  it('keeps the demo inventory minimal with valid subject references', () => {
    const subjectIds = new Set(SEED_SUBJECTS.map((subject) => subject.id));
    assert.equal(subjectIds.size, SEED_SUBJECTS.length);
    assert.ok(subjectIds.has('math10'));
    assert.equal(SEED_QUESTIONS.length, 1);
    assert.equal(SEED_QUESTIONS[0].subjectId, 'math10');
    assert.equal(SEED_FLASHCARDS.length, 0);
    for (const question of SEED_QUESTIONS) {
      assert.ok(subjectIds.has(question.subjectId));
    }
  });
});

describe('DeepTrack Kiến Rank & Badge Mapper', () => {
  it('computes 10 quadratic student rank tiers accurately across boundaries', () => {
    assert.equal(ANT_RANKS.length, 10);

    const lv1 = getKienRankInfo(0, 'STUDENT');
    assert.equal(lv1.level, 1);
    assert.equal(lv1.cls, 'level_1');
    assert.equal(lv1.nextXp, 50);
    assert.equal(lv1.progressPercent, 0);
    assert.equal(lv1.xpRemaining, 50);

    const lv2 = getKienRankInfo(50, 'STUDENT');
    assert.equal(lv2.level, 2);
    assert.equal(lv2.cls, 'level_2');
    assert.equal(lv2.nextXp, 200);
    assert.equal(lv2.xpRemaining, 150);

    const lv3 = getKienRankInfo(200, 'STUDENT');
    assert.equal(lv3.level, 3);
    assert.equal(lv3.cls, 'level_3');

    const lv10Exact = getKienRankInfo(4050, 'STUDENT');
    assert.equal(lv10Exact.level, 10);
    assert.equal(lv10Exact.cls, 'level_10');
    assert.equal(lv10Exact.nextXp, null);
    assert.equal(lv10Exact.progressPercent, 100);
    assert.equal(lv10Exact.xpRemaining, 0);

    const lv10High = getKienRankInfo(10000, 'STUDENT');
    assert.equal(lv10High.level, 10);
    assert.equal(lv10High.cls, 'level_10');
    assert.equal(lv10High.nextXp, null);
  });

  it('returns dedicated role badges for TEACHER and SUPER_ADMIN', () => {
    const teacherRank = getKienRankInfo(100, 'TEACHER');
    assert.equal(teacherRank.title, 'Giáo viên');
    assert.equal(teacherRank.cls, 'level_teacher');
    assert.equal(teacherRank.nextXp, null);

    const adminRank = getKienRankInfo(0, 'SUPER_ADMIN');
    assert.equal(adminRank.cls, 'level_admin');
    assert.equal(adminRank.nextXp, null);
  });

  it('maps honor badge IDs into valid DeepTrack badge groups', () => {
    assert.deepEqual(mapHonorBadgeToDeepTrack('badge_streak_7'), {
      code: 'steady-four-weeks',
      group: 'consistency',
    });
    assert.deepEqual(mapHonorBadgeToDeepTrack('badge_trust_gold'), {
      code: 'first-pass',
      group: 'practice',
    });
    assert.deepEqual(mapHonorBadgeToDeepTrack('badge_arena_5'), {
      code: 'perfect-practice',
      group: 'practice',
    });
    assert.deepEqual(mapHonorBadgeToDeepTrack('community_helper'), {
      code: 'helpful-five',
      group: 'community',
    });
  });
});

describe('Module 9 Extension: KaTeX Rich Tokenizer & Demo/Vault Integrity', () => {
  it('renders inline/display KaTeX in renderRichLatexToHtml while safely escaping HTML', () => {
    const out = renderRichLatexToHtml('Cho $x < 5$ và $$\\frac{a}{b}$$ với y > 0 & z < 1');
    assert.ok(out.includes('class="katex"'));
    assert.ok(out.includes('class="katex-display"'));
    assert.ok(out.includes('y &gt; 0 &amp; z &lt; 1'));
    assert.ok(!out.includes('<script>'));

    const legacy1 = renderRichLatexToHtml('Áp dụng công thức x = -b/(2a) = 8/(2*2) = 2.');
    assert.ok(legacy1.includes('class="katex"'));
    assert.ok(legacy1.includes('mfrac'));

    const legacy2 = renderRichLatexToHtml('Hoành độ đỉnh I là x = -b / (2a) = 4 / 2 = 2.');
    assert.ok(legacy2.includes('class="katex"'));
    assert.ok(legacy2.includes('mfrac'));

    const legacyPrompt = renderRichLatexToHtml('Cho hàm số y = 2x^2 - 8x + 5. (ví dụ x = 2)');
    assert.ok(legacyPrompt.includes('class="katex"'));
    assert.ok(legacyPrompt.endsWith(')'));

    assert.equal(renderRichLatexToHtml('BƯỚC 1/3 · Trust=100%'), 'BƯỚC 1/3 · Trust=100%');
  });

  it('prioritizes opt.latex and st.latex in buildA4ExamPrintHtml', () => {
    const html = buildA4ExamPrintHtml({
      schoolName: 'THPT FPT',
      examTitle: 'Đề Kiểm Tra KaTeX',
      durationMinutes: 45,
      examCode: '202',
      questions: [
        {
          instanceId: 'inst_mc_katex',
          questionId: 'q_mc_katex',
          subjectId: 'math10',
          chapterNumber: 1,
          topicName: 'Hàm số',
          questionType: 'MULTIPLE_CHOICE',
          difficultyTier: 2,
          estimatedSeconds: 45,
          renderedContent: 'Tính tích phân $\\int_0^1 x^2 dx$:',
          generatedParams: {},
          shuffledOptions: [
            { label: 'A', optionId: 'o1', text: '1/3', latex: '\\frac{1}{3}', isCorrect: true },
            { label: 'B', optionId: 'o2', text: '$\\frac{1}{2}$', isCorrect: false },
          ],
          correctOptionLabel: 'A',
          explanationText: 'OK',
        },
        {
          instanceId: 'inst_tf_katex',
          questionId: 'q_tf_katex',
          subjectId: 'math10',
          chapterNumber: 1,
          topicName: 'Mệnh đề',
          questionType: 'TRUE_FALSE_CLUSTER',
          difficultyTier: 2,
          estimatedSeconds: 60,
          renderedContent: 'Xét tính đúng sai của $\\Delta = b^2 - 4ac$:',
          generatedParams: {},
          statements: [
            { id: 'a', text: 'x^2 >= 0', latex: 'x^2 \\ge 0', isTrue: true },
            { id: 'b', text: 'Nếu $a > 0$ thì bề lõm hướng lên', isTrue: true },
          ],
          explanationText: 'OK',
        },
      ],
    });
    assert.ok(html.includes('class="katex"'));
    assert.ok(html.includes('mfrac'));
    assert.ok(!html.includes('$\\frac{1}{2}$'));
    assert.ok(!html.includes('$\\Delta'));
  });

  it('verifies all 3 demo seed accounts (student, teacher, admin) against PBKDF2 hashes', () => {
    const student = SEED_USERS.find((u) => u.username === 'hocsinh_thpt');
    const teacher = SEED_USERS.find((u) => u.username === 'thayhung_fpt');
    const admin = SEED_USERS.find((u) => u.username === 'fpt_admin');
    assert.ok(student && teacher && admin);
    assert.equal(verifyPasswordCredential('Hocsinh123!', student.password), true);
    assert.equal(verifyPasswordCredential('Giaovien123!', teacher.password), true);
    assert.equal(verifyPasswordCredential('fptttttttttt1', admin.password), true);
    assert.equal(verifyPasswordCredential('WrongPass', student.password), false);
  });

  it('persists customQuestions, appeals, and liveTournaments in encrypted HMAC Vault', () => {
    const encrypted = encryptVaultState({
      customQuestions: [{ id: 'custom_q_1', subjectId: 'math10' }],
      appeals: [{ id: 'appeal_1', status: 'PENDING' }],
      liveTournaments: [{ id: 'tour_1', title: 'Giải Mùa Thu' }],
    });
    const decrypted = verifyAndDecryptVaultState<{
      customQuestions: { id: string }[];
      appeals: { id: string }[];
      liveTournaments: { id: string }[];
    }>(encrypted);
    assert.equal(decrypted.valid, true);
    assert.equal(decrypted.data?.customQuestions[0].id, 'custom_q_1');
    assert.equal(decrypted.data?.appeals[0].id, 'appeal_1');
    assert.equal(decrypted.data?.liveTournaments[0].id, 'tour_1');
  });
});


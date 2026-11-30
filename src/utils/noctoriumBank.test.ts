import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { NOCTORIUM_MATH_QUESTIONS } from '../data/noctoriumMathQuestions';
import { createGdpt2018QuestionFixtures } from './noctoriumBank.testFixtures';
import {
  generateAlgorithmicIsomorphicQuestion,
  parseNumericOrFractionAnswer,
  sealExamPacketAnswers,
  unsealQuestionInstanceAnswers,
} from './fairnessEngine';
import {
  SAMPLE_PDF_CATALOG,
  filterNoctoriumExams,
  filterNoctoriumPatterns,
  generateNoctoriumIsomorphicPacket,
  gradeNoctoriumGdpt2018Exam,
  normalizeNoctoriumExamEntry,
  normalizeNoctoriumPatternEntry,
} from './noctoriumBankEngine';

test('Demo Noctorium inventory remains one grade-10 multiple-choice template', () => {
  assert.equal(NOCTORIUM_MATH_QUESTIONS.length, 1);
  assert.equal(NOCTORIUM_MATH_QUESTIONS[0].grade, 10);
  assert.equal(NOCTORIUM_MATH_QUESTIONS[0].questionType, 'MULTIPLE_CHOICE');
});

test('Synthetic GDPT templates generate valid variants across 20 seeds', () => {
  const templates = createGdpt2018QuestionFixtures();
  assert.equal(templates.length, 22);
  for (const q of templates) {
    assert.ok(q.maDang && q.maDang.length > 4, `Missing maDang on ${q.id}`);
    assert.ok(q.baiHoc && q.baiHoc.length > 4, `Missing baiHoc on ${q.id}`);
    for (let s = 1; s <= 20; s++) {
      const inst = generateAlgorithmicIsomorphicQuestion(q, `stress_seed_${s}_${q.id}`);
      assert.ok(inst.renderedContent.length > 10, `Empty prompt on ${q.id}`);
      assert.ok(!inst.renderedContent.includes('{{'), `Unresolved placeholder on ${q.id}`);

      if (inst.questionType === 'MULTIPLE_CHOICE') {
        assert.equal(inst.shuffledOptions?.length, 4, `Expected 4 options on ${q.id}`);
        const texts = new Set(inst.shuffledOptions?.map((o) => o.text));
        assert.equal(texts.size, 4, `Duplicate option text on ${q.id} seed ${s}`);
        const correctOpts = inst.shuffledOptions?.filter((o) => o.isCorrect) ?? [];
        assert.equal(correctOpts.length, 1, `Expected 1 correct option on ${q.id}`);
      } else if (inst.questionType === 'TRUE_FALSE_CLUSTER') {
        assert.equal(inst.statements?.length, 4, `Expected 4 statements on ${q.id}`);
      } else if (inst.questionType === 'SHORT_ANSWER') {
        assert.ok(
          Number.isFinite(inst.expectedNumericAnswer),
          `Non-finite expected answer on ${q.id}`
        );
      }
    }
  }
});

test('parseNumericOrFractionAnswer supports decimals, commas, and fractions', () => {
  assert.equal(parseNumericOrFractionAnswer('3/4'), 0.75);
  assert.equal(parseNumericOrFractionAnswer('-5/2'), -2.5);
  assert.equal(parseNumericOrFractionAnswer(' -2,5 '), -2.5);
  assert.equal(parseNumericOrFractionAnswer('0.8'), 0.8);
  assert.ok(Number.isNaN(parseNumericOrFractionAnswer('1/0')));
  assert.ok(Number.isNaN(parseNumericOrFractionAnswer('abc')));
});

test('All 30 SAMPLE_PDF_CATALOG files exist in public/assets/aistudio and match DANH_SACH_BO_DE', () => {
  assert.equal(SAMPLE_PDF_CATALOG.length, 30);
  const rawList = JSON.parse(
    fs.readFileSync(path.resolve('public/assets/aistudio/DANH_SACH_BO_DE_4b1359c1.json'), 'utf8')
  ) as Array<{ slug: string }>;
  assert.equal(rawList.length, 30);

  const rawSlugs = new Set(rawList.map((r) => r.slug));
  for (const item of SAMPLE_PDF_CATALOG) {
    assert.ok(rawSlugs.has(item.slug), `Unexpected slug ${item.slug}`);
    const diskPath = path.resolve(`public${item.pdfUrl}`);
    assert.ok(fs.existsSync(diskPath), `Missing PDF on disk: ${diskPath}`);
  }
});

test('1,642 exams & 415 patterns JSON normalize cleanly and filter accurately', () => {
  const examsJson = JSON.parse(
    fs.readFileSync(
      path.resolve('public/assets/aistudio/DANH_SACH_TOAN_BO_1642_DE_GOC_5c06a89b.json'),
      'utf8'
    )
  ) as { de: any[] };
  assert.equal(examsJson.de.length, 1642);

  const normalizedExams = examsJson.de.map(normalizeNoctoriumExamEntry);
  assert.equal(filterNoctoriumExams(normalizedExams, { gradeFilter: 'XFM' }).length, 688);
  assert.equal(filterNoctoriumExams(normalizedExams, { gradeFilter: '81V' }).length, 379);
  assert.equal(filterNoctoriumExams(normalizedExams, { gradeFilter: 'K68' }).length, 335);
  assert.equal(filterNoctoriumExams(normalizedExams, { gradeFilter: 'THCS_ALL' }).length, 240);

  const searchRes = filterNoctoriumExams(normalizedExams, { searchQuery: 'Phan Huy Chú' });
  assert.ok(searchRes.length > 0, 'Expected matches for Phan Huy Chú');

  const patternsJson = JSON.parse(
    fs.readFileSync(
      path.resolve('public/assets/aistudio/NGAN_HANG_PHAN_DANG_33694_CAU_1ffbd463.json'),
      'utf8'
    )
  ) as { tong_so_dang_bai: number; tong_so_cau_hoi: number; danh_sach_phan_dang: any[] };
  assert.equal(patternsJson.tong_so_dang_bai, 415);
  assert.equal(patternsJson.tong_so_cau_hoi, 33693);
  assert.equal(patternsJson.danh_sach_phan_dang.length, 415);

  const normalizedPatterns = patternsJson.danh_sach_phan_dang.map(normalizeNoctoriumPatternEntry);
  const xfmPatterns = filterNoctoriumPatterns(normalizedPatterns, { gradeFilter: 'XFM' });
  assert.equal(xfmPatterns.length, 151);
});

test('generateNoctoriumIsomorphicPacket builds 22-question GDPT 2018 packet & grades 10.0 scale + maDang gaps', () => {
  const packet = generateNoctoriumIsomorphicPacket(
    {
      requestId: 'test_xfm_22',
      title: 'Đề thi thử THPT 2026 chuẩn 22 câu',
      gradeCode: 'XFM',
      durationMinutes: 90,
      mode: 'FULL_GDPT2018',
      part1Count: 12,
      part2Count: 4,
      part3Count: 6,
    },
    createGdpt2018QuestionFixtures(),
    'unit_test_seed_2026'
  );

  assert.equal(packet.questions.length, 22);
  assert.equal(
    packet.questions.filter((q) => q.examSection === 'PHAN_I').length,
    12
  );
  assert.equal(
    packet.questions.filter((q) => q.examSection === 'PHAN_II').length,
    4
  );
  assert.equal(
    packet.questions.filter((q) => q.examSection === 'PHAN_III').length,
    6
  );

  const uniqueIds = new Set(packet.questions.map((q) => q.instanceId));
  assert.equal(uniqueIds.size, 22);

  // Seal & test perfect submission
  const sealed = sealExamPacketAnswers(packet.questions);
  const perfectAnswers: Record<string, any> = {};
  for (const sq of sealed) {
    const raw = unsealQuestionInstanceAnswers(sq);
    if (raw.questionType === 'MULTIPLE_CHOICE') {
      perfectAnswers[raw.instanceId] = raw.correctOptionLabel;
    } else if (raw.questionType === 'TRUE_FALSE_CLUSTER' && raw.statements) {
      const map: Record<string, boolean> = {};
      for (const st of raw.statements) map[st.id] = st.isTrue;
      perfectAnswers[raw.instanceId] = map;
    } else if (raw.questionType === 'SHORT_ANSWER') {
      perfectAnswers[raw.instanceId] = String(raw.expectedNumericAnswer);
    }
  }

  const perfectReport = gradeNoctoriumGdpt2018Exam(sealed, perfectAnswers);
  assert.equal(perfectReport.part1Score, 3.0);
  assert.equal(perfectReport.part2Score, 4.0);
  assert.equal(perfectReport.part3Score, 3.0);
  assert.equal(perfectReport.scoreScale10, 10.0);
  assert.ok(perfectReport.maDangDiagnostics.length > 0);
  assert.equal(perfectReport.maDangDiagnostics[0].accuracyPercent, 100);

  // Partial submission triggers maDangDiagnostics sorted lowest accuracy first
  const emptyReport = gradeNoctoriumGdpt2018Exam(sealed, {});
  assert.equal(emptyReport.scoreScale10, 0);
  assert.ok(emptyReport.maDangDiagnostics.every((d) => d.accuracyPercent === 0));
});

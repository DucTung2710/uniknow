import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateSafeMath,
  evaluateSafeCondition,
  generateSmartDistractors,
  generateAlgorithmicIsomorphicQuestion,
  generateFourExamPackets,
} from './fairnessEngine';
import { SEED_QUESTIONS } from '../data/seedData';
import type { Question } from '../types';

describe('Pure Algorithmic Isomorphic Math Engine (Module 9 Verification)', () => {
  test('Safe Math Evaluator tính đúng biểu thức phức tạp chứa căn thức và lượng giác', () => {
    // 1. Law of Cosines: a = sqrt(b^2 + c^2 - 2*b*c*cos_deg(A)) for b=5, c=8, A=60 => sqrt(25 + 64 - 40) = 7
    const cosineSide = evaluateSafeMath('sqrt(b^2 + c^2 - 2 * b * c * cos_deg(A))', {
      b: 5,
      c: 8,
      A: 60,
    });
    assert.equal(cosineSide, 7);

    // 2. Kinematics v = sqrt(v0^2 + 2*a*s) for v0=6, a=4, s=8 => sqrt(36 + 64) = 10
    const velocity = evaluateSafeMath('sqrt(v0^2 + 2 * a * s)', {
      v0: 6,
      a: 4,
      s: 8,
    });
    assert.equal(velocity, 10);

    // 3. Trigonometry & abs/round
    const trigVal = evaluateSafeMath('round(100 * sin_deg(30) + abs(-15))', {});
    assert.equal(trigVal, 65);

    // 4. Rejects division by zero and unsafe characters
    assert.throws(() => evaluateSafeMath('10 / 0', {}), /không hữu hạn/);
    assert.throws(
      () => evaluateSafeMath('process.exit(1)', {}),
      /không hợp lệ hoặc không an toàn/
    );
  });

  test('Sinh 50 biến thể Parabol không bao giờ bị mẫu số = 0', () => {
    const parabolQuestion = SEED_QUESTIONS.find((q) => q.id === 'q_math10_01');
    assert.ok(parabolQuestion, 'Must find q_math10_01 Parabol template');

    for (let seedIdx = 1; seedIdx <= 50; seedIdx++) {
      const instance = generateAlgorithmicIsomorphicQuestion(
        parabolQuestion,
        `PARABOL_STRESS_SEED_${seedIdx}`
      );
      assert.notEqual(
        instance.generatedParams.a,
        0,
        `Seed #${seedIdx} generated a = 0 which would cause ZeroDivisionError`
      );
      assert.ok(
        Number.isFinite(instance.expectedNumericAnswer),
        `Seed #${seedIdx} must produce a finite vertex x_I`
      );
    }
  });

  test('Các phương án bẫy nhiễu luôn khác biệt nhau và khác đáp án đúng', () => {
    const testCases: { expected: number; params: Record<string, number>; unit?: string }[] = [
      { expected: 4, params: { a: 2, b: 16 }, unit: undefined },
      { expected: 0, params: { a: 1, b: 0 }, unit: 'm/s' },
      { expected: -3.5, params: { a: -2, b: -14 }, unit: 'N' },
      { expected: 12, params: { a: 2, s: 36 }, unit: 'm/s' },
    ];

    for (const tc of testCases) {
      const options = generateSmartDistractors(tc.expected, tc.params, tc.unit);
      assert.equal(options.length, 4, 'Must always produce 4 options A, B, C, D');

      const correctCount = options.filter((o) => o.isCorrect).length;
      assert.equal(correctCount, 1, 'Exactly 1 option must be marked correct');

      const uniqueNumeric = new Set(options.map((o) => o.numericValue));
      assert.equal(
        uniqueNumeric.size,
        4,
        `All 4 options must have distinct numeric values, got: ${options
          .map((o) => o.numericValue)
          .join(', ')}`
      );

      const uniqueText = new Set(options.map((o) => o.text));
      assert.equal(uniqueText.size, 4, 'All 4 option texts must be distinct');
    }
  });

  test('Đúng/Sai 4 mệnh đề tự động thay đổi kết quả logic chính xác theo biến số a, b, c', () => {
    // Test direct condition evaluation
    assert.equal(evaluateSafeCondition('a > 0', { a: 2, b: -4, c: 1 }), true);
    assert.equal(evaluateSafeCondition('a > 0', { a: -2, b: -4, c: 1 }), false);
    assert.equal(evaluateSafeCondition('delta > 0', { a: 1, b: -5, c: 4 }), true); // 25 - 16 = 9 > 0
    assert.equal(evaluateSafeCondition('delta > 0', { a: 2, b: 2, c: 5 }), false); // 4 - 40 = -36 < 0

    // Test dynamic 4-statement Parabol question q_math10_07 across multiple seeds
    const tfParabol = SEED_QUESTIONS.find((q) => q.id === 'q_math10_07') as Question;
    assert.ok(tfParabol, 'Must find q_math10_07 dynamic True/False Parabol question');

    let sawPositiveA = false;
    let sawNegativeA = false;

    for (let i = 1; i <= 30; i++) {
      const inst = generateAlgorithmicIsomorphicQuestion(tfParabol, `TF_SEED_${i}`);
      assert.ok(inst.statements && inst.statements.length === 4);

      const { a, b, c } = inst.generatedParams;
      if (a > 0) sawPositiveA = true;
      if (a < 0) sawNegativeA = true;

      const stmtA = inst.statements.find((s) => s.id === 'a')!;
      const stmtB = inst.statements.find((s) => s.id === 'b')!;
      const stmtC = inst.statements.find((s) => s.id === 'c')!;
      const stmtD = inst.statements.find((s) => s.id === 'd')!;

      assert.equal(stmtA.isTrue, a > 0, 'Statement a must match (a > 0)');
      assert.equal(stmtB.isTrue, -b / (2 * a) > 0, 'Statement b must match (-b/(2a) > 0)');
      assert.equal(stmtC.isTrue, b * b - 4 * a * c > 0, 'Statement c must match (delta > 0)');
      assert.equal(stmtD.isTrue, c > 0, 'Statement d must match (c > 0)');
    }

    assert.ok(sawPositiveA && sawNegativeA, 'Seeds must exercise both a > 0 and a < 0');
  });

  test('Bộ 4 mã đề (101, 102, 103, 104) sinh ra tức thì (< 50ms)', () => {
    const selected = SEED_QUESTIONS.filter((q) => q.isParameterized).slice(0, 10);
    assert.ok(selected.length >= 8, 'Should have at least 8 parameterized questions');

    // Warm up JIT before measuring execution latency
    generateFourExamPackets(selected, 'WARMUP_SEED');

    const start = performance.now();
    const packets = generateFourExamPackets(selected, 'KIEM_TRA_GIUA_KY_THPT');
    const elapsedMs = performance.now() - start;

    assert.ok(
      elapsedMs < 50,
      `4 exam packets must generate in under 50ms, took ${elapsedMs.toFixed(2)}ms`
    );
    assert.equal(Object.keys(packets).length, 4);
    assert.equal(packets['101'].length, selected.length);
    assert.equal(packets['102'].length, selected.length);
    assert.equal(packets['103'].length, selected.length);
    assert.equal(packets['104'].length, selected.length);

    // Verify that different codes produce distinct instances
    assert.notEqual(
      packets['101'][0].instanceId,
      packets['102'][0].instanceId,
      'Exam codes 101 and 102 must have distinct instance IDs'
    );
  });
});

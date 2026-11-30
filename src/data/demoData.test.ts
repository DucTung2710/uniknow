import assert from 'node:assert/strict';
import { test } from 'node:test';
import katex from 'katex';
import { SEED_QUESTIONS, SEED_SUBJECTS, SEED_USERS } from './seedData';
import { NOCTORIUM_MATH_QUESTIONS } from './noctoriumMathQuestions';
import {
  K12_FORMULAS,
  PERIODIC_ELEMENTS_K12,
  PHYSICS_CONSTANTS_K12,
  filterK12Formulas,
  filterPeriodicElements,
  filterPhysicsConstants,
} from './k12FormulaCatalog';
import { isPbkdf2PasswordHash, verifyPasswordConstantTime } from '../utils/securityCrypto';
import { renderRichLatexToHtml } from '../utils/examPrintEngine';

// These are intentionally public demo credentials, never production accounts.
const demoPasswords: Record<string, string> = {
  hocsinh_thpt: 'Hocsinh123!',
  thayhung_fpt: 'Giaovien123!',
  fpt_admin: 'fptttttttttt1',
};

test('demo users store PBKDF2 credentials and authenticate with the normal verifier', () => {
  for (const user of SEED_USERS) {
    assert.match(user.fullName, /Demo/);
    assert.ok(isPbkdf2PasswordHash(user.password), user.username);
    assert.ok(verifyPasswordConstantTime(demoPasswords[user.username], user.password));
    assert.equal(verifyPasswordConstantTime('incorrect-demo-password', user.password), false);
  }
  assert.equal(SEED_USERS.find((user) => user.role === 'TEACHER')?.teacherStatus, 'VERIFIED_EDUCATOR');
});

test('demo subject references, question IDs, and static options are valid', () => {
  const subjectIds = new Set(SEED_SUBJECTS.map((subject) => subject.id));
  for (const user of SEED_USERS) {
    for (const subjectId of user.selectedSubjects) assert.ok(subjectIds.has(subjectId));
  }
  const questions = [...SEED_QUESTIONS, ...NOCTORIUM_MATH_QUESTIONS];
  assert.equal(new Set(questions.map((question) => question.id)).size, questions.length);
  for (const question of questions) {
    assert.ok(subjectIds.has(question.subjectId));
    assert.equal(question.staticOptions?.length, 4);
    assert.equal(question.staticOptions?.filter((option) => option.isCorrect).length, 1);
  }
});

test('sample catalog exports agree with filters and all sample formulas render', () => {
  assert.ok(K12_FORMULAS.length > 0);
  assert.deepEqual(filterPeriodicElements(''), PERIODIC_ELEMENTS_K12);
  assert.deepEqual(filterPhysicsConstants({ level: 'ALL', query: '' }), PHYSICS_CONSTANTS_K12);
  assert.deepEqual(filterPeriodicElements('  hIĐrO  ').map((element) => element.sym), ['H']);
  assert.equal(filterPeriodicElements('not-an-element').length, 0);
  for (const formula of K12_FORMULAS) {
    assert.ok(filterK12Formulas({ level: formula.level, subject: formula.subject, query: formula.title }).includes(formula));
    assert.equal(formula.tex.includes(String.fromCharCode(92).repeat(2)), false);
    assert.doesNotThrow(() => katex.renderToString(formula.tex, { throwOnError: true }));
  }
  for (const constant of PHYSICS_CONSTANTS_K12) {
    assert.ok(constant.symbol);
    assert.doesNotThrow(() => katex.renderToString(constant.tex, { throwOnError: true }));
  }
});

test('demo questions render inline formulas and explanations into KaTeX without raw delimiters', () => {
  for (const q of [...SEED_QUESTIONS, ...NOCTORIUM_MATH_QUESTIONS]) {
    const promptHtml = renderRichLatexToHtml(q.contentTemplate);
    const explanationHtml = renderRichLatexToHtml(q.explanationText);
    assert.ok(promptHtml.includes('class="katex"'), q.id);
    assert.ok(explanationHtml.includes('class="katex"'), q.id);
    assert.ok(explanationHtml.includes('mfrac'), q.id);
    assert.equal(explanationHtml.includes('$'), false, q.id);
    assert.ok(q.explanationLatex, q.id);
    assert.doesNotThrow(() => katex.renderToString(q.explanationLatex!, { throwOnError: true }));
    for (const opt of q.staticOptions ?? []) {
      const optHtml = renderRichLatexToHtml(opt.text);
      assert.ok(optHtml.includes('class="katex"'), `${q.id}:${opt.id}`);
      assert.equal(optHtml.includes('$'), false, `${q.id}:${opt.id}`);
    }
  }
});

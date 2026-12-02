import assert from 'node:assert/strict';
import { test } from 'node:test';
import katex from 'katex';
import { GDPT2018_FLASHCARDS, upgradePlaceholderSubjects } from './gdpt2018Curriculum';
import { GDPT2018_QUESTION_BANK } from './gdpt2018QuestionBank';
import { K12_FORMULAS } from './k12FormulaCatalog';
import { KHO_DE_PDF_CATALOG } from './khoDeCatalog';
import { MATH_CORE_PDF_QUESTIONS } from './mathCoreQuestions';
import { MULTI_SUBJECT_QUESTIONS } from './multiSubjectQuestions';
import { NOCTORIUM_MATH_QUESTIONS } from './noctoriumMathQuestions';
import { SEED_QUESTIONS, SEED_SUBJECTS } from './seedData';

test('all 24 subjects have GDPT 2018 chapters (no placeholder) and valid KaTeX formulas', () => {
  assert.equal(SEED_SUBJECTS.length, 24);
  for (const subj of SEED_SUBJECTS) {
    assert.ok(subj.chapters.length >= 4, `${subj.id} should have >= 4 chapters`);
    for (const ch of subj.chapters) {
      assert.notEqual(ch.title, 'Chương 1 (Mẫu)', `${subj.id} still has placeholder chapter`);
      assert.ok(ch.formulas.length >= 1, `${subj.id} ch ${ch.number} missing formula`);
      for (const f of ch.formulas) {
        assert.equal(f.latex.includes('\\\\'), false, `${subj.id} ${f.title} has double backslash`);
        assert.doesNotThrow(
          () => katex.renderToString(f.latex, { throwOnError: true }),
          `KaTeX error in ${subj.id} -> ${f.title}`
        );
      }
    }
  }

  // Verify upgradePlaceholderSubjects upgrades legacy placeholder but preserves custom chapters
  const legacyPlaceholder = {
    ...SEED_SUBJECTS[0],
    chapters: [{ number: 1, title: 'Chương 1 (Mẫu)', progress: 40, formulas: [] }],
  };
  const customSubject = {
    ...SEED_SUBJECTS[1],
    chapters: [{ number: 1, title: 'Custom Teacher Chapter', progress: 80, formulas: [] }],
  };
  const upgraded = upgradePlaceholderSubjects([legacyPlaceholder, customSubject], SEED_SUBJECTS);
  assert.ok(upgraded[0].chapters.length >= 6);
  assert.equal(upgraded[1].chapters[0].title, 'Custom Teacher Chapter');
});

test('GDPT2018_FLASHCARDS covers all 24 subjects with unique IDs and valid KaTeX', () => {
  const ids = new Set(GDPT2018_FLASHCARDS.map((f) => f.id));
  assert.equal(ids.size, GDPT2018_FLASHCARDS.length);
  for (const subj of SEED_SUBJECTS) {
    assert.ok(
      GDPT2018_FLASHCARDS.some((f) => f.subjectId === subj.id),
      `Missing flashcards for ${subj.id}`
    );
  }
  for (const fc of GDPT2018_FLASHCARDS) {
    if (fc.backLatex) {
      assert.doesNotThrow(
        () => katex.renderToString(fc.backLatex!, { throwOnError: true }),
        `KaTeX error in flashcard ${fc.id}`
      );
    }
  }
});

test('merged question bank covers all 24 subjects in 3 formats without GDPT 2018 regressions', () => {
  const all = [
    ...SEED_QUESTIONS,
    ...MULTI_SUBJECT_QUESTIONS,
    ...NOCTORIUM_MATH_QUESTIONS,
    ...MATH_CORE_PDF_QUESTIONS,
    ...GDPT2018_QUESTION_BANK,
  ];
  assert.equal(new Set(all.map((q) => q.id)).size, all.length, 'Duplicate question IDs found');

  for (const subj of SEED_SUBJECTS) {
    const qs = all.filter((q) => q.subjectId === subj.id);
    assert.ok(
      qs.some((q) => q.questionType === 'MULTIPLE_CHOICE'),
      `Missing MULTIPLE_CHOICE for ${subj.id}`
    );
    assert.ok(
      qs.some(
        (q) => q.questionType === 'TRUE_FALSE_CLUSTER' && q.statementsPayload?.length === 4
      ),
      `Missing 4-statement TRUE_FALSE_CLUSTER for ${subj.id}`
    );
  }

  // English questions must not contain Vietnamese distractor placeholders
  for (const q of all.filter((item) => item.subjectId.startsWith('eng'))) {
    for (const opt of q.staticOptions || []) {
      assert.equal(opt.text.includes('Không cần kiểm tra thông tin'), false, q.id);
      assert.equal(opt.text.includes('Một ý kiến không dẫn chứng'), false, q.id);
    }
  }

  // Physics 12 must not contain Grade 11 Simple Harmonic Motion
  for (const q of all.filter((item) => item.subjectId === 'phys12')) {
    assert.equal(q.topicName.includes('Dao động điều hòa'), false, q.id);
  }

  for (const f of K12_FORMULAS) {
    assert.equal(f.tex.includes('\\\\'), false, f.id);
    assert.doesNotThrow(() => katex.renderToString(f.tex, { throwOnError: true }), f.id);
  }
});

test('KHO_DE_PDF_CATALOG excludes misclassified PDFs and tags legacy 2006 exams', () => {
  assert.equal(KHO_DE_PDF_CATALOG.length, 221);
  for (const item of KHO_DE_PDF_CATALOG) {
    const fn = item.fileName.toLowerCase();
    if (item.subjectKey === 'Tin_Hoc' && item.category === 'Sưu tầm') {
      assert.ok(fn.includes('tin'), `Misclassified Tin_Hoc PDF: ${item.fileName}`);
    }
    if (item.subjectKey === 'Sinh_Hoc' && item.category === 'Sưu tầm') {
      assert.equal(fn.includes('_toan_') || fn.includes('_vat_li_'), false, `Misclassified Sinh_Hoc PDF: ${item.fileName}`);
    }
    if (
      item.grade === 12 &&
      item.category === 'Sưu tầm' &&
      (fn.includes('2021_2022') || fn.includes('2022_2023'))
    ) {
      assert.equal(item.curriculumTag, 'LEGACY_2006', item.fileName);
    }
  }
});

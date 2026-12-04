import type { FlashcardItem, GradeLevel, Question, Subject } from '../types';
import { K12_FORMULAS } from '../data/k12FormulaCatalog';

export function getSelfStudyGrade(selected: GradeLevel | 'ALL', profileGrade?: number, className = ''): GradeLevel {
  if (selected !== 'ALL') return selected;
  if (profileGrade === 10 || profileGrade === 11 || profileGrade === 12) return profileGrade;
  const grade = className.match(/(?:^|\D)(10|11|12)/)?.[1];
  return grade ? Number(grade) as GradeLevel : 10;
}

export function getStudyFallbackFormulas(subject: Subject) {
  const subjectMap: Record<string, 'math' | 'physics' | 'chemistry'> = { math: 'math', phys: 'physics', chem: 'chemistry' };
  const mapped = subjectMap[subject.baseCode ?? ''];
  if (!mapped) return [];
  const all = K12_FORMULAS.filter((formula) => formula.subject === mapped && formula.level === 'THPT');
  const matching = all.filter((formula) => formula.gradeRange.includes(`Lớp ${subject.grade ?? 10}`));
  return (matching.length > 0 ? matching : all).slice(0, 8);
}

export function getSelfStudyResources(subject: Subject, questions: Question[], flashcards: FlashcardItem[]) {
  const chapterFormulas = subject.chapters.flatMap((chapter) => chapter.formulas.map((formula) => ({ ...formula, chapter: chapter.title })));
  const fallback = getStudyFallbackFormulas(subject);
  const formulas = chapterFormulas.length ? chapterFormulas : fallback.map((formula) => ({ title: formula.title, latex: formula.tex, note: formula.note, chapter: formula.topic }));
  const cards = flashcards.filter((card) => card.subjectId === subject.id);
  return {
    formulas,
    cardCount: cards.length || fallback.length,
    cards,
    questionCount: questions.filter((question) => question.subjectId === subject.id).length,
  };
}

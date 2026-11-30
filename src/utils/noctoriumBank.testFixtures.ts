import type { Question } from '../types';

// Synthetic grade-12 coverage; production demo content is intentionally minimal.
export function createGdpt2018QuestionFixtures(): Question[] {
  const common = {
    subjectId: 'math12',
    grade: 12,
    chapterNumber: 1,
    topicName: 'Synthetic arithmetic coverage',
    baiHoc: 'Synthetic arithmetic lesson',
    difficultyTier: 1,
    estimatedSeconds: 60,
    textbookSet: 'KNTT',
    isParameterized: false,
    isVerified: true,
    explanationText: 'The answer follows by adding the two integers.',
    explanationLatex: '2 + 3 = 5',
  } satisfies Partial<Question>;

  return [
    ...Array.from({ length: 12 }, (_, index): Question => ({
      ...common,
      id: `fixture_g12_mc_${index}`,
      maDang: 'FIXTURE_MC',
      examSection: 'PHAN_I',
      questionType: 'MULTIPLE_CHOICE',
      contentTemplate: `Synthetic question ${index + 1}: What is 2 + 3?`,
      staticOptions: [
        { id: 'a', text: '5', isCorrect: true },
        { id: 'b', text: '4', isCorrect: false },
        { id: 'c', text: '6', isCorrect: false },
        { id: 'd', text: '7', isCorrect: false },
      ],
    })),
    ...Array.from({ length: 4 }, (_, index): Question => ({
      ...common,
      id: `fixture_g12_tf_${index}`,
      maDang: 'FIXTURE_TF',
      examSection: 'PHAN_II',
      questionType: 'TRUE_FALSE_CLUSTER',
      contentTemplate: `Synthetic cluster ${index + 1}: Evaluate these integer sums.`,
      statementsPayload: [
        { id: 'a', text: '2 + 3 = 5', isTrue: true, explanation: 'The sum is five.' },
        { id: 'b', text: '2 + 3 = 4', isTrue: false, explanation: 'The sum is not four.' },
        { id: 'c', text: '3 + 2 = 5', isTrue: true, explanation: 'Addition is commutative.' },
        { id: 'd', text: '3 + 2 = 6', isTrue: false, explanation: 'The sum is not six.' },
      ],
    })),
    ...Array.from({ length: 6 }, (_, index): Question => ({
      ...common,
      id: `fixture_g12_sa_${index}`,
      maDang: 'FIXTURE_SA',
      examSection: 'PHAN_III',
      questionType: 'SHORT_ANSWER',
      contentTemplate: `Synthetic short answer ${index + 1}: Compute 2 + ${index + 3}.`,
      correctShortAnswer: index + 5,
      shortAnswerTolerance: 0.001,
    })),
  ];
}

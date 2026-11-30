// Synthetic demo question, not an imported or complete Noctorium academic bank.
import type { NoctoriumGradeCode, Question } from '../types';

export interface NoctoriumQuestionItem extends Question {
  noctoriumGradeCode?: NoctoriumGradeCode;
}

export const NOCTORIUM_MATH_QUESTIONS: NoctoriumQuestionItem[] = [
  {
    id: 'noc_math10_01',
    subjectId: 'math10',
    grade: 10,
    chapterNumber: 1,
    topicName: 'Hàm số bậc hai',
    maDang: 'K68-HS2-01',
    baiHoc: 'Đỉnh Parabol',
    sourceExamName: 'Dữ liệu mẫu tạm thời',
    examSection: 'PHAN_I',
    questionType: 'MULTIPLE_CHOICE',
    difficultyTier: 1,
    estimatedSeconds: 45,
    textbookSet: 'KNTT',
    isParameterized: false,
    contentTemplate: 'Tìm hoành độ đỉnh của parabol $y = x^2 - 4x + 3$.',
    formulaLatex: 'y = x^2 - 4x + 3',
    staticOptions: [
      { id: 'a', text: '$x = 2$', isCorrect: true },
      { id: 'b', text: '$x = -2$', isCorrect: false },
      { id: 'c', text: '$x = 4$', isCorrect: false },
      { id: 'd', text: '$x = -4$', isCorrect: false },
    ],
    explanationText: 'Hoành độ đỉnh $I$ là $x_I = -\\frac{b}{2a} = \\frac{4}{2} = 2$.',
    explanationLatex: 'x_I = -\\frac{b}{2a} = \\frac{4}{2} = 2',
    isVerified: true,
    noctoriumGradeCode: 'K68',
  },
];

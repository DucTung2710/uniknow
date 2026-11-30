import type { Question } from '../types';

// Synthetic evaluator contracts, deliberately independent of the published question bank.
const base: Question = {
  id: 'test_math_base',
  subjectId: 'math10',
  grade: 10,
  chapterNumber: 1,
  topicName: 'Synthetic math engine fixture',
  questionType: 'MULTIPLE_CHOICE',
  difficultyTier: 2,
  estimatedSeconds: 60,
  textbookSet: 'ALL',
  isParameterized: true,
  contentTemplate: 'Evaluate the expression.',
  explanationText: 'Substitute the generated parameters into the formula.',
  isVerified: true,
};

export const parabolFixture: Question = {
  ...base,
  id: 'test_parabol_vertex',
  contentTemplate: 'Find the vertex abscissa of y = {{a}}x² + {{b}}x + {{c}}.',
  numericRules: [
    { varName: 'a', min: -5, max: 5, excludeValues: [0] },
    { varName: 'b', min: -10, max: 10 },
    { varName: 'c', min: -10, max: 10 },
  ],
  answerFormula: '-b / (2 * a)',
};

export const cosineFixture: Question = {
  ...base,
  id: 'test_cosine_side',
  contentTemplate: 'Find a when b = {{b}}, c = {{c}}, and A = {{A}} degrees.',
  numericRules: [
    { varName: 'b', min: 3, max: 12 },
    { varName: 'c', min: 3, max: 12 },
    { varName: 'A', allowedValues: [30, 45, 60, 90, 120] },
  ],
  answerFormula: 'sqrt(b^2 + c^2 - 2 * b * c * cos_deg(A))',
};

export const chemistryFixture: Question = {
  ...base,
  id: 'test_molar_mass',
  subjectId: 'chem10',
  contentTemplate: 'Find mass for {{n}} mol with molar mass {{M}}.',
  numericRules: [
    { varName: 'n', min: 1, max: 10 },
    { varName: 'M', allowedValues: [18, 28, 44, 58] },
  ],
  answerFormula: 'n * M',
};

export const trueFalseParabolFixture: Question = {
  ...parabolFixture,
  id: 'test_parabol_statements',
  questionType: 'TRUE_FALSE_CLUSTER',
  statementsRules: [
    { id: 'a', statementTemplate: 'The parabola opens upward.', conditionExpression: 'a > 0', explanationWhenTrue: 'a is positive.', explanationWhenFalse: 'a is negative.' },
    { id: 'b', statementTemplate: 'The vertex lies right of the y axis.', conditionExpression: '-b / (2 * a) > 0', explanationWhenTrue: 'The vertex abscissa is positive.', explanationWhenFalse: 'The vertex abscissa is nonpositive.' },
    { id: 'c', statementTemplate: 'The discriminant is positive.', conditionExpression: 'delta > 0', explanationWhenTrue: 'There are two real roots.', explanationWhenFalse: 'There are fewer than two real roots.' },
    { id: 'd', statementTemplate: 'The y intercept is positive.', conditionExpression: 'c > 0', explanationWhenTrue: 'c is positive.', explanationWhenFalse: 'c is nonpositive.' },
  ],
};

export const arithmeticSequenceFixture: Question = {
  ...base,
  id: 'test_arithmetic_sequence',
  subjectId: 'math11',
  grade: 11,
  contentTemplate: 'Find term {{n}} with first term {{u1}} and difference {{d}}.',
  numericRules: [
    { varName: 'u1', min: 1, max: 10 },
    { varName: 'n', min: 2, max: 20 },
    { varName: 'd', min: 1, max: 5 },
  ],
  answerFormula: 'u1 + (n - 1) * d',
};

export const cubicFixture: Question = {
  ...base,
  id: 'test_cubic_value',
  subjectId: 'math12',
  grade: 12,
  contentTemplate: 'Evaluate x³ + {{k}}x at x = {{b}}.',
  numericRules: [
    { varName: 'b', min: 1, max: 5 },
    { varName: 'k', min: 1, max: 10 },
  ],
  answerFormula: 'b^3 + k * b',
};

export const decayFixture: Question = {
  ...base,
  id: 'test_half_life',
  subjectId: 'phys12',
  grade: 12,
  questionType: 'SHORT_ANSWER',
  contentTemplate: 'Find the remaining mass after three half-lives from {{m0}} g.',
  numericRules: [{ varName: 'm0', min: 8, max: 800, step: 8 }],
  answerFormula: 'm0 / 8',
};

export const velocityFixture: Question = {
  ...base,
  id: 'test_velocity',
  subjectId: 'phys10',
  contentTemplate: 'Find speed for v0 = {{v0}}, a = {{a}}, s = {{s}}.',
  numericRules: [
    { varName: 'v0', min: 1, max: 10 },
    { varName: 'a', min: 1, max: 5 },
    { varName: 's', min: 1, max: 20 },
  ],
  answerFormula: 'sqrt(v0^2 + 2 * a * s)',
};

export const mathEngineFixtures: Question[] = [
  parabolFixture, cosineFixture, chemistryFixture, trueFalseParabolFixture,
  arithmeticSequenceFixture, cubicFixture, decayFixture, velocityFixture,
];

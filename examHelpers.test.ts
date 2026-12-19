import assert from 'node:assert/strict';
import { DEFAULT_EXAM_PATTERNS } from '../src/data/examCatalog';
import type {
  ExamQuestion,
  TestPaper,
  TextbookChapter,
  TextbookReadingState,
  TutorConversation,
} from '../src/types/study';
import {
  buildPersonalizedRecommendations,
  computeExamAnalytics,
  evaluateTestAttempt,
  isQuestionAttempted,
  normalizeGeneratedQuestions,
} from '../src/utils/examHelpers';

// 1. Strict Exam Separation & Normalization — JEE Main
const rawJeeMainLeak = [
  {
    subject: 'Biology', // Not allowed in JEE Main!
    chapter: 'Laws of Motion',
    topic: 'Friction',
    type: 'multiple_correct', // Not allowed in JEE Main!
    questionText: 'A block of mass 2 kg rests on a rough incline.',
    options: ['10 N', '5 N', '2 N', '0 N'],
    correctOptionIndex: 0,
    correctOptionIndices: [0, 1],
    solution: {
      correctAnswerSummary: 'Option A',
      detailedExplanation: 'Static friction balances component of gravity.',
    },
  },
  {
    subject: 'Biology',
    chapter: 'Laws of Motion',
    topic: 'Friction',
    type: 'single_mcq',
    questionText: 'A block of mass 2 kg rests on a rough incline.', // Duplicate stem!
    options: ['10 N', '5 N', '2 N', '0 N'],
    correctOptionIndex: 0,
  },
  {
    subject: 'Mathematics',
    chapter: 'Quadratic Equations',
    topic: 'Roots',
    type: 'numerical',
    questionText: 'Find the sum of roots of $x^2 - 7x + 12 = 0$.',
    expectedNumericalAnswer: '7',
    unit: '',
    solution: {
      correctAnswerSummary: '7',
      detailedExplanation: 'Sum of roots = -b/a = 7.',
      numericalSteps: ['Compare with ax^2 + bx + c = 0', '-(-7)/1 = 7'],
      importantFormulas: ['\\alpha + \\beta = -b/a'],
    },
  },
  {
    subject: 'Physics',
    chapter: 'Kinematics',
    topic: 'Incomplete Key',
    type: 'single_mcq',
    questionText: 'Question with missing valid answer index',
    options: ['A', 'B', 'C', 'D'],
    correctOptionIndex: 99, // Invalid index -> flagged answerKeyUncertain
  },
];

const jeeMainNormalized = normalizeGeneratedQuestions(rawJeeMainLeak, {
  examId: 'jee_main',
  allowedSubjects: DEFAULT_EXAM_PATTERNS.jee_main.subjects,
  allowedQuestionTypes: ['single_mcq', 'numerical', 'assertion_reason'],
  positiveMarksDefault: 4,
  negativeMarksMcq: 1,
  negativeMarksNumerical: 1,
  defaultDifficulty: 'Exam-level',
  existingStems: [],
});

assert.equal(jeeMainNormalized.length, 3, 'Duplicate stem must be removed');
assert.ok(
  jeeMainNormalized.every((q) =>
    ['Physics', 'Chemistry', 'Mathematics'].includes(q.subject)
  ),
  'JEE Main must never emit Biology/Botany/Zoology'
);
assert.ok(
  jeeMainNormalized.every((q) => q.type !== 'multiple_correct'),
  'JEE Main must never emit multiple_correct'
);
assert.equal(
  jeeMainNormalized[2].answerKeyUncertain,
  true,
  'Out-of-range answer index must trigger answerKeyUncertain'
);

// 2. Strict Exam Separation — NEET-UG
const rawNeetLeak = [
  {
    subject: 'Mathematics', // Not allowed in NEET-UG!
    chapter: 'Cell Biology',
    topic: 'Mitosis',
    type: 'multiple_correct', // Not allowed in NEET-UG!
    questionText: 'During which phase do sister chromatids separate?',
    options: ['Prophase', 'Metaphase', 'Anaphase', 'Telophase'],
    correctOptionIndex: 2,
  },
  {
    subject: 'Biology', // Alias should map cleanly to Botany or Zoology
    chapter: 'Photosynthesis',
    topic: 'C4 Cycle',
    type: 'statement_based',
    statementA: 'RuBisCO shows oxygenation activity at high O2.',
    statementB: 'C4 plants minimize photorespiration via Kranz anatomy.',
    questionText: 'Evaluate Statements I and II carefully.',
    options: [
      'Both Statement I and II are correct',
      'Only Statement I is correct',
      'Only Statement II is correct',
      'Both statements are incorrect',
    ],
    correctOptionIndex: 0,
  },
];

const neetNormalized = normalizeGeneratedQuestions(rawNeetLeak, {
  examId: 'neet_ug',
  allowedSubjects: DEFAULT_EXAM_PATTERNS.neet_ug.subjects,
  allowedQuestionTypes: DEFAULT_EXAM_PATTERNS.neet_ug.supportedQuestionTypes,
  positiveMarksDefault: 4,
  negativeMarksMcq: 1,
  negativeMarksNumerical: 0,
  defaultDifficulty: 'Exam-level',
});

assert.equal(neetNormalized.length, 2);
assert.ok(
  neetNormalized.every((q) =>
    ['Physics', 'Chemistry', 'Botany', 'Zoology'].includes(q.subject)
  ),
  'NEET-UG must never allow Mathematics'
);
assert.equal(neetNormalized[1].subject, 'Botany');
assert.ok(neetNormalized.every((q) => q.type !== 'multiple_correct'));

// 3. Evaluation & JEE Advanced Partial Marking + Uncertain Key Zero Penalty
const advQuestions: ExamQuestion[] = [
  {
    id: 'q1',
    questionNumber: 1,
    subject: 'Physics',
    chapter: 'Electrostatics',
    topic: 'Gauss Law',
    type: 'multiple_correct',
    difficulty: 'Difficult',
    isMultiConcept: true,
    questionText: 'Select all true statements about electric flux.',
    options: ['Flux depends on enclosed charge', 'Gauss surface can be irregular', 'Zero charge implies zero E everywhere', 'Flux is scalar'],
    correctOptionIndices: [0, 1, 3],
    marks: 4,
    negativeMarks: 2,
    solution: {
      correctAnswerSummary: 'A, B, D',
      detailedExplanation: 'Flux depends only on net enclosed charge.',
      numericalSteps: [],
      importantFormulas: [],
      conceptualBackground: '',
      incorrectOptionReasons: [],
    },
  },
  {
    id: 'q2',
    questionNumber: 2,
    subject: 'Chemistry',
    chapter: 'Electrochemistry',
    topic: 'Nernst Equation',
    type: 'numerical',
    difficulty: 'Moderate',
    isMultiConcept: true,
    questionText: 'Compute EMF in Volts.',
    expectedNumericalAnswer: '1.10',
    numericalTolerance: 0.02,
    unit: 'V',
    marks: 4,
    negativeMarks: 0,
    solution: {
      correctAnswerSummary: '1.10 V',
      detailedExplanation: 'Standard Daniell cell potential.',
      numericalSteps: [],
      importantFormulas: [],
      conceptualBackground: '',
      incorrectOptionReasons: [],
    },
  },
  {
    id: 'q3',
    questionNumber: 3,
    subject: 'Mathematics',
    chapter: 'Calculus',
    topic: 'Integration',
    type: 'single_mcq',
    difficulty: 'Difficult',
    isMultiConcept: true,
    questionText: 'Evaluate definite integral.',
    options: ['0', '1', '2', '4'],
    correctOptionIndex: 1,
    marks: 4,
    negativeMarks: 1,
    answerKeyUncertain: true,
    solution: {
      correctAnswerSummary: 'Unverified',
      detailedExplanation: 'Needs check.',
      numericalSteps: [],
      importantFormulas: [],
      conceptualBackground: '',
      incorrectOptionReasons: [],
    },
  },
  {
    id: 'q4',
    questionNumber: 4,
    subject: 'Physics',
    chapter: 'Rotational Motion',
    topic: 'Torque',
    type: 'single_mcq',
    difficulty: 'Difficult',
    isMultiConcept: false,
    questionText: 'Find angular acceleration.',
    options: ['2', '4', '6', '8'],
    correctOptionIndex: 2,
    marks: 4,
    negativeMarks: 1,
    solution: {
      correctAnswerSummary: 'C',
      detailedExplanation: 'tau = I alpha.',
      numericalSteps: [],
      importantFormulas: [],
      conceptualBackground: '',
      incorrectOptionReasons: [],
    },
  },
];

const advPaper: TestPaper = {
  id: 'paper_adv_1',
  examId: 'jee_advanced',
  title: 'JEE Adv Sample',
  mode: 'custom_practice',
  category: 'mixed_practice',
  classScope: 'Class 11 & 12',
  subjects: ['Physics', 'Chemistry', 'Mathematics'],
  chapters: ['Electrostatics', 'Electrochemistry', 'Calculus', 'Rotational Motion'],
  difficulty: 'Difficult',
  examYear: '2025',
  patternLabel: '2025 Verified Structure',
  isCustomPattern: false,
  totalQuestions: 4,
  totalMarks: 16,
  durationMinutes: 20,
  markingSummary: '+4 / -1 MCQ · Partial Multiple-Correct',
  questions: advQuestions,
  createdAt: 1000,
  updatedAt: 1000,
};

assert.equal(
  isQuestionAttempted(advQuestions[0], { selectedIndices: [0, 1] }),
  true
);
assert.equal(isQuestionAttempted(advQuestions[1], { numericalValue: '  ' }), false);

const attemptResult = evaluateTestAttempt({
  paper: advPaper,
  pattern: DEFAULT_EXAM_PATTERNS.jee_advanced,
  answers: {
    q1: { selectedIndices: [0, 1] }, // 2 out of 3 correct, 0 wrong -> +2 partial!
    q2: { numericalValue: '1.11' }, // within 0.02 tolerance of 1.10 -> +4!
    q3: { selectedIndex: 3 }, // wrong option, BUT answerKeyUncertain -> 0 penalty!
    q4: { selectedIndex: 0 }, // wrong -> -1!
  },
  startedAt: 1_000,
  submittedAt: 121_000, // 120s
  autoSubmitted: false,
});

assert.equal(attemptResult.partialCount, 1);
assert.equal(attemptResult.correctCount, 1);
assert.equal(attemptResult.incorrectCount, 1);
assert.equal(attemptResult.uncertainCount, 1);
assert.equal(attemptResult.marksObtained, 2 + 4 + 0 - 1); // = 5
assert.equal(attemptResult.positiveMarksEarned, 6);
assert.equal(attemptResult.negativeMarksDeducted, 1);
assert.equal(attemptResult.timeTakenSeconds, 120);

// 4. Separate Exam Analytics Isolation
const jeeMainAnalytics = computeExamAnalytics(
  'jee_main',
  [attemptResult],
  [advPaper],
  DEFAULT_EXAM_PATTERNS.jee_main.subjects
);
assert.equal(
  jeeMainAnalytics.attemptCount,
  0,
  'JEE Advanced attempts must never pollute JEE Main analytics'
);

const advAnalytics = computeExamAnalytics(
  'jee_advanced',
  [attemptResult],
  [advPaper],
  DEFAULT_EXAM_PATTERNS.jee_advanced.subjects
);
assert.equal(advAnalytics.attemptCount, 1);
assert.equal(advAnalytics.averageSecondsPerQuestion, 30);
assert.equal(advAnalytics.weakestChapters[0].chapter, 'Rotational Motion');

// 5. Personalized Recommendations (Mistake Revision + Weak Chapter + Textbook + Tutor)
const mockTextbook: TextbookChapter = {
  id: 'tb_1',
  classLevel: 'Class 12',
  subject: 'Physics',
  curriculum: 'JEE Advanced',
  chapterTitle: 'Ray Optics',
  learningLevel: 'JEE Advanced',
  disclaimer: 'Study aid',
  introduction: 'Intro',
  learningObjectives: [],
  prerequisites: [],
  topics: [],
  chapterSummary: '',
  revisionNotes: {
    keyConcepts: [],
    importantDefinitions: [],
    importantFormulas: [],
    frequentlyConfused: [],
    keyDerivations: [],
    quickBullets: [],
  },
  createdAt: 1000,
  updatedAt: 1000,
};
const mockReading: Record<string, TextbookReadingState> = {
  tb_1: {
    chapterId: 'tb_1',
    lastTopicIndex: 0,
    completedTopicIds: [],
    bookmarkedTopicIds: [],
    highlightedConcepts: [],
    savedFormulas: [],
    quizScores: { t1: { score: 1, total: 3, attempts: 1 } },
    lastOpenedAt: 1000,
  },
};
const mockTutor: TutorConversation[] = [
  {
    id: 'conv_1',
    title: 'Torque and Angular Momentum',
    subject: 'Physics',
    mode: 'step_by_step',
    messages: [],
    createdAt: 1000,
    updatedAt: 1000,
  },
];

const recs = buildPersonalizedRecommendations({
  selectedExamId: 'jee_advanced',
  textbookChapters: [mockTextbook],
  textbookReadingStates: mockReading,
  tutorConversations: mockTutor,
  attempts: [attemptResult],
  papers: [advPaper],
});

assert.ok(recs.some((r) => r.kind === 'mistake_revision'));
assert.ok(recs.some((r) => r.kind === 'weak_chapter'));
assert.ok(recs.some((r) => r.kind === 'textbook_chapter'));
assert.ok(recs.some((r) => r.kind === 'tutor_topic'));

console.log('All examHelpers tests passed.');

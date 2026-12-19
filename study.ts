export type ConfidenceRating = 1 | 2 | 3 | 4 | 5;

export type AppSection =
  | 'dashboard'
  | 'log'
  | 'history'
  | 'goals'
  | 'analytics'
  | 'tutor'
  | 'textbook'
  | 'test_series'
  | 'focus_room'
  | 'flashcards';

export type TutorLearningMode = 'simple' | 'detailed' | 'exam' | 'step_by_step';

export type TutorAction =
  | 'explain_concept'
  | 'give_example'
  | 'test_understanding'
  | 'give_hint'
  | 'simplify_answer'
  | 'explain_mistake';

export interface TutorMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
  subject?: string;
  mode?: TutorLearningMode;
  actionLabel?: string;
}

export interface TutorConversation {
  id: string;
  title: string;
  subject: string;
  mode: TutorLearningMode;
  messages: TutorMessage[];
  createdAt: number;
  updatedAt: number;
}

export interface StudySession {
  id: string;
  date: string; // YYYY-MM-DD in local calendar
  subject: string;
  minutes: number; // positive integer
  confidence: ConfidenceRating;
  isSample?: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface ValidationErrors {
  date?: string;
  subject?: string;
  minutes?: string;
  confidence?: string;
}

export interface HistoryFilters {
  subject: string; // 'ALL' or subject name
  dateFrom: string; // '' or YYYY-MM-DD
  dateTo: string; // '' or YYYY-MM-DD
  search: string;
}

export interface SubjectSummary {
  subject: string;
  totalMinutes: number;
  totalHours: number;
  last7DaysMinutes: number;
  last7DaysHours: number;
  sessionCount: number;
  averageConfidence: number;
  lastStudiedDate: string;
  daysSinceLastSession: number;
}

export interface DailyStudyPoint {
  date: string;
  shortLabel: string;
  minutes: number;
  hours: number;
  sessions: number;
}

export interface NeglectedSubjectAlert {
  subject: string;
  lastStudiedDate: string;
  daysSince: number;
}

export interface WeeklyGoalAlert {
  weeklyGoalHours: number;
  completedHours: number;
  remainingHours: number;
}

export interface DashboardMetrics {
  todayISO: string;
  windowStartISO: string;
  totalAllTimeMinutes: number;
  totalAllTimeHours: number;
  totalSessionsCount: number;
  last7DaysMinutes: number;
  last7DaysHours: number;
  last7DaysSessionsCount: number;
  weeklyGoalHours: number | null;
  goalProgressPercent: number;
  rawGoalPercent: number;
  remainingGoalHours: number;
  isGoalReached: boolean;
  weakestSubject: SubjectSummary | null;
  weakestSubjectTies: SubjectSummary[];
  subjectSummaries: SubjectSummary[];
  dailyLast7Days: DailyStudyPoint[];
  neglectedSubjects: NeglectedSubjectAlert[];
  weeklyGoalAlert: WeeklyGoalAlert | null;
}

export type TextbookLearningLevel =
  | 'Beginner'
  | 'Intermediate'
  | 'Advanced'
  | 'JEE Main'
  | 'JEE Advanced';

export type TextbookExplainStyle =
  | 'simpler'
  | 'example'
  | 'step_by_step'
  | 'analogy'
  | 'jee_prep'
  | 'derivation';

export type TextbookDiagramType =
  | 'coordinate_plot'
  | 'flow_diagram'
  | 'labeled_schematic';

export interface DiagramPoint {
  x: number;
  y: number;
}

export interface DiagramSeries {
  label: string;
  colorRole?: 'primary' | 'secondary';
  points: DiagramPoint[];
}

export interface DiagramAnnotation {
  x: number;
  y: number;
  text: string;
}

export interface DiagramFlowNode {
  id: string;
  label: string;
  detail?: string;
}

export interface DiagramFlowEdge {
  from: string;
  to: string;
  label?: string;
}

export interface DiagramSchematicElement {
  kind: 'line' | 'arrow' | 'rect' | 'circle' | 'text';
  x1?: number;
  y1?: number;
  x2?: number;
  y2?: number;
  x?: number;
  y?: number;
  r?: number;
  width?: number;
  height?: number;
  label?: string;
  style?: 'solid' | 'dashed' | 'accent';
}

export interface TextbookDiagram {
  type: TextbookDiagramType;
  title: string;
  caption: string;
  xLabel?: string;
  yLabel?: string;
  xMin?: number;
  xMax?: number;
  yMin?: number;
  yMax?: number;
  series?: DiagramSeries[];
  annotations?: DiagramAnnotation[];
  nodes?: DiagramFlowNode[];
  edges?: DiagramFlowEdge[];
  elements?: DiagramSchematicElement[];
}

export interface TextbookWorkedExample {
  title: string;
  problem: string;
  given?: string;
  solutionSteps: string[];
  finalAnswer: string;
  alternativeMethod?: string;
}

export type TextbookQuestionType =
  | 'mcq'
  | 'conceptual'
  | 'numerical'
  | 'assertion_reason'
  | 'jee_main'
  | 'jee_advanced';

export interface TextbookPracticeQuestion {
  id: string;
  type: TextbookQuestionType;
  question: string;
  options?: string[];
  correctIndex?: number;
  expectedAnswer?: string;
  unit?: string;
  explanation: string;
}

export interface TextbookFormula {
  name: string;
  expression: string;
  variables?: string;
  unitsAndDimensions?: string;
}

export interface TextbookTopic {
  id: string;
  title: string;
  summary: string;
  explanation: string;
  definitions: Array<{ term: string; definition: string }>;
  principles: string[];
  derivations: Array<{ title: string; steps: string[] }>;
  formulas: TextbookFormula[];
  workedExamples: TextbookWorkedExample[];
  applications: string[];
  commonMistakes: string[];
  examPoints: string[];
  diagram?: TextbookDiagram;
  practiceQuestions: TextbookPracticeQuestion[];
}

export interface TextbookRevisionNotes {
  keyConcepts: string[];
  importantDefinitions: Array<{ term: string; definition: string }>;
  importantFormulas: Array<{ name: string; expression: string }>;
  frequentlyConfused: Array<{ pair: string; distinction: string }>;
  keyDerivations: Array<{ title: string; summary: string }>;
  quickBullets: string[];
}

export interface TextbookChapter {
  id: string;
  classLevel: string;
  subject: string;
  curriculum: string;
  chapterTitle: string;
  learningLevel: TextbookLearningLevel;
  disclaimer: string;
  introduction: string;
  learningObjectives: string[];
  prerequisites: string[];
  topics: TextbookTopic[];
  chapterSummary: string;
  revisionNotes: TextbookRevisionNotes;
  createdAt: number;
  updatedAt: number;
}

export interface HighlightedConcept {
  id: string;
  topicId: string;
  topicTitle: string;
  text: string;
}

export interface SavedFormulaItem {
  id: string;
  topicId: string;
  name: string;
  expression: string;
}

export interface TopicQuizScore {
  score: number;
  total: number;
  attempts: number;
}

export interface TextbookReadingState {
  chapterId: string;
  lastTopicIndex: number;
  completedTopicIds: string[];
  bookmarkedTopicIds: string[];
  highlightedConcepts: HighlightedConcept[];
  savedFormulas: SavedFormulaItem[];
  quizScores: Record<string, TopicQuizScore>;
  lastOpenedAt: number;
}

export type ExamId = 'jee_main' | 'jee_advanced' | 'neet_ug';

export type ExamQuestionType =
  | 'single_mcq'
  | 'multiple_correct'
  | 'numerical'
  | 'assertion_reason'
  | 'statement_based'
  | 'matching'
  | 'passage_based';

export type ExamDifficulty =
  | 'Easy'
  | 'Moderate'
  | 'Difficult'
  | 'Mixed'
  | 'Exam-level';

export type TestGenerationMode = 'full_mock' | 'custom_practice';

export type ExamClassScope = 'Class 11' | 'Class 12' | 'Class 11 & 12';

export type TestLibraryCategory =
  | 'full_mock'
  | 'chapter_wise'
  | 'subject_wise'
  | 'mixed_practice'
  | 'textbook_linked'
  | 'weak_area_targeted'
  | 'mistake_revision';

export interface ExamSubjectDistribution {
  subject: string;
  questionCount: number;
  sectionRule: string;
}

export interface ExamPatternConfig {
  examId: ExamId;
  name: string;
  shortName: string;
  subtitle: string;
  description: string;
  examYear: string;
  isVerifiedPattern: boolean;
  verificationNote: string;
  subjects: string[];
  totalQuestions: number;
  totalMarks: number;
  durationMinutes: number;
  positiveMarksDefault: number;
  negativeMarksMcq: number;
  negativeMarksNumerical: number;
  partialMarkingMultipleCorrect: boolean;
  supportedQuestionTypes: ExamQuestionType[];
  subjectDistribution: ExamSubjectDistribution[];
  sectionRules: string[];
}

export interface ExamMatchingRow {
  left: string;
  right: string;
}

export interface ExamQuestionSolution {
  correctAnswerSummary: string;
  detailedExplanation: string;
  numericalSteps: string[];
  importantFormulas: string[];
  conceptualBackground: string;
  incorrectOptionReasons: string[];
  alternativeApproaches?: string;
}

export interface ExamQuestion {
  id: string;
  questionNumber: number;
  subject: string;
  chapter: string;
  topic: string;
  type: ExamQuestionType;
  difficulty: Exclude<ExamDifficulty, 'Mixed'> | 'Moderate';
  isMultiConcept?: boolean;
  questionText: string;
  passageText?: string;
  statementA?: string;
  statementB?: string;
  matchingPairs?: ExamMatchingRow[];
  options?: string[];
  correctOptionIndex?: number;
  correctOptionIndices?: number[];
  expectedNumericalAnswer?: string;
  numericalTolerance?: number;
  unit?: string;
  marks: number;
  negativeMarks: number;
  diagram?: TextbookDiagram;
  answerKeyUncertain?: boolean;
  solution: ExamQuestionSolution;
}

export interface TestPaper {
  id: string;
  examId: ExamId;
  title: string;
  mode: TestGenerationMode;
  category: TestLibraryCategory;
  classScope: ExamClassScope;
  subjects: string[];
  chapters: string[];
  topicFocus?: string;
  difficulty: ExamDifficulty;
  examYear: string;
  patternLabel: string;
  isCustomPattern: boolean;
  totalQuestions: number;
  totalMarks: number;
  durationMinutes: number;
  markingSummary: string;
  questions: ExamQuestion[];
  createdAt: number;
  updatedAt: number;
}

export interface ExamUserAnswer {
  selectedIndex?: number;
  selectedIndices?: number[];
  numericalValue?: string;
}

export interface ActiveExamSession {
  testId: string;
  startedAt: number;
  endsAt: number;
  currentQuestionIndex: number;
  activeSubjectFilter: string;
  answers: Record<string, ExamUserAnswer>;
  markedForReview: string[];
  visitedQuestionIds: string[];
  submitted: boolean;
}

export interface SubjectAttemptMetric {
  subject: string;
  totalQuestions: number;
  attempted: number;
  correct: number;
  partial: number;
  incorrect: number;
  unattempted: number;
  marksObtained: number;
  maxMarks: number;
  accuracyPercent: number;
}

export interface ChapterAttemptMetric {
  chapter: string;
  subject: string;
  totalQuestions: number;
  correct: number;
  incorrect: number;
  accuracyPercent: number;
}

export interface QuestionTypeMetric {
  type: ExamQuestionType;
  total: number;
  correct: number;
  partial: number;
  incorrect: number;
  accuracyPercent: number;
}

export interface EvaluatedQuestionResult {
  questionId: string;
  status: 'correct' | 'partial' | 'incorrect' | 'unattempted' | 'uncertain';
  marksAwarded: number;
  userAnswerDisplay: string;
  correctAnswerDisplay: string;
}

export interface ExamAttemptResult {
  id: string;
  testId: string;
  testTitle: string;
  examId: ExamId;
  mode: TestGenerationMode;
  category: TestLibraryCategory;
  examYear: string;
  startedAt: number;
  submittedAt: number;
  timeTakenSeconds: number;
  durationSecondsAllocated: number;
  autoSubmitted: boolean;
  totalMarks: number;
  marksObtained: number;
  positiveMarksEarned: number;
  negativeMarksDeducted: number;
  correctCount: number;
  partialCount: number;
  incorrectCount: number;
  unattemptedCount: number;
  uncertainCount: number;
  accuracyPercent: number;
  subjectBreakdown: SubjectAttemptMetric[];
  chapterBreakdown: ChapterAttemptMetric[];
  questionTypeBreakdown: QuestionTypeMetric[];
  questionResults: EvaluatedQuestionResult[];
  answers: Record<string, ExamUserAnswer>;
}

// Focus Room Types
export type FocusPhase = 'focus' | 'break';

export type FocusAmbienceId = 'rain' | 'library' | 'white_noise';

export interface FocusSessionRecord {
  id: string;
  date: string; // YYYY-MM-DD local calendar
  minutes: number;
  phase: 'focus';
  completedAt: number;
  ambienceUsed?: FocusAmbienceId | 'silence';
}

export interface FocusWeeklyPoint {
  date: string;
  shortLabel: string;
  minutes: number;
  sessions: number;
}

export interface FocusDailyMetrics {
  todayISO: string;
  todayMinutes: number;
  todaySessions: number;
  dailyGoalMinutes: number;
  progressPercent: number;
  remainingMinutes: number;
  isGoalReached: boolean;
  totalAllTimeMinutes: number;
  totalAllTimeSessions: number;
  weeklyHistory: FocusWeeklyPoint[];
}

// Flashcards & Smart Revision Types
export type FlashcardExamCategory = 'JEE Main' | 'JEE Advanced' | 'NEET UG';

export type FlashcardSubject =
  | 'Physics'
  | 'Chemistry'
  | 'Mathematics'
  | 'Biology';

export type FlashcardSourceType = 'ai_chapter' | 'ai_notes' | 'manual';

export type FlashcardStatus =
  | 'new'
  | 'learning'
  | 'needs_revision'
  | 'mastered';

export type FlashcardCardType =
  | 'Concept'
  | 'Formula'
  | 'Reaction'
  | 'Fact'
  | 'Problem';

export interface FlashcardItem {
  id: string;
  deckId: string;
  front: string;
  back: string;
  cardType: FlashcardCardType;
  status: FlashcardStatus;
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  lapses: number;
  lastReviewedAt?: number;
  nextReviewDate: string; // YYYY-MM-DD local calendar
  createdAt: number;
  updatedAt: number;
}

export interface FlashcardDeck {
  id: string;
  title: string;
  exam: FlashcardExamCategory;
  subject: FlashcardSubject;
  chapter: string;
  sourceType: FlashcardSourceType;
  cards: FlashcardItem[];
  createdAt: number;
  updatedAt: number;
}

export interface FlashcardReviewEvent {
  id: string;
  date: string; // YYYY-MM-DD local calendar
  deckId: string;
  cardId: string;
  outcome: 'known' | 'needs_revision';
  timestamp: number;
}

export interface FlashcardWeakChapter {
  deckId: string;
  exam: FlashcardExamCategory;
  subject: FlashcardSubject;
  chapter: string;
  totalCards: number;
  needsRevisionCount: number;
  totalLapses: number;
}

export interface FlashcardUpcomingTask {
  label: string;
  dateISO: string;
  count: number;
}

export interface FlashcardRecommendation {
  id: string;
  title: string;
  subtitle: string;
  actionLabel: string;
  deckId?: string;
  mode: 'smart_due' | 'needs_revision' | 'deck';
}

export interface FlashcardWeeklyActivityPoint {
  date: string;
  shortLabel: string;
  reviewed: number;
  known: number;
  needsRevision: number;
}

export interface FlashcardDashboardStats {
  totalCards: number;
  masteredCards: number;
  needsRevisionCards: number;
  learningCards: number;
  newCards: number;
  dueTodayCards: number;
  completionPercent: number;
  todayReviewed: number;
  weakChapters: FlashcardWeakChapter[];
  upcomingSchedule: FlashcardUpcomingTask[];
  dailyRecommendations: FlashcardRecommendation[];
  weeklyActivity: FlashcardWeeklyActivityPoint[];
}




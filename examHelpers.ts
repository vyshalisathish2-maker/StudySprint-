import type {
  ExamAttemptResult,
  ExamDifficulty,
  ExamId,
  ExamPatternConfig,
  ExamQuestion,
  ExamQuestionType,
  ExamUserAnswer,
  EvaluatedQuestionResult,
  SubjectAttemptMetric,
  ChapterAttemptMetric,
  QuestionTypeMetric,
  TestPaper,
  TextbookChapter,
  TextbookDiagram,
  TextbookReadingState,
  TutorConversation,
} from '../types/study';

function createUniqueId(): string {
  if (
    typeof globalThis.crypto !== 'undefined' &&
    typeof globalThis.crypto.randomUUID === 'function'
  ) {
    return globalThis.crypto.randomUUID();
  }
  return `id_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
    .map((v) => v.trim());
}

function normalizeExamDiagram(raw: unknown): TextbookDiagram | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const d = raw as Record<string, unknown>;
  const title = typeof d.title === 'string' ? d.title.trim() : '';
  const caption = typeof d.caption === 'string' ? d.caption.trim() : '';
  const type = d.type;
  if (!title) return undefined;

  if (type === 'coordinate_plot' && Array.isArray(d.series) && d.series.length > 0) {
    const validSeries = d.series
      .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === 'object'))
      .map((s) => ({
        label: typeof s.label === 'string' ? s.label : 'Curve',
        colorRole:
          s.colorRole === 'secondary' ? ('secondary' as const) : ('primary' as const),
        points: Array.isArray(s.points)
          ? s.points.filter(
              (p): p is { x: number; y: number } =>
                Boolean(
                  p &&
                    typeof p === 'object' &&
                    typeof (p as Record<string, unknown>).x === 'number' &&
                    Number.isFinite((p as Record<string, unknown>).x) &&
                    typeof (p as Record<string, unknown>).y === 'number' &&
                    Number.isFinite((p as Record<string, unknown>).y)
                )
            )
          : [],
      }))
      .filter((s) => s.points.length >= 2);
    if (validSeries.length === 0) return undefined;
    return {
      type: 'coordinate_plot',
      title,
      caption,
      xLabel: typeof d.xLabel === 'string' ? d.xLabel : 'x',
      yLabel: typeof d.yLabel === 'string' ? d.yLabel : 'y',
      xMin: typeof d.xMin === 'number' ? d.xMin : undefined,
      xMax: typeof d.xMax === 'number' ? d.xMax : undefined,
      yMin: typeof d.yMin === 'number' ? d.yMin : undefined,
      yMax: typeof d.yMax === 'number' ? d.yMax : undefined,
      series: validSeries,
      annotations: Array.isArray(d.annotations)
        ? d.annotations.filter(
            (a): a is { x: number; y: number; text: string } =>
              Boolean(
                a &&
                  typeof a === 'object' &&
                  typeof (a as Record<string, unknown>).x === 'number' &&
                  typeof (a as Record<string, unknown>).y === 'number' &&
                  typeof (a as Record<string, unknown>).text === 'string'
              )
          )
        : [],
    };
  }

  if (type === 'flow_diagram' && Array.isArray(d.nodes) && d.nodes.length >= 2) {
    const nodes = d.nodes
      .filter((n): n is Record<string, unknown> => Boolean(n && typeof n === 'object'))
      .map((n, idx) => ({
        id: typeof n.id === 'string' && n.id.trim() ? n.id.trim() : `n_${idx + 1}`,
        label: typeof n.label === 'string' ? n.label.trim() : `Step ${idx + 1}`,
        detail: typeof n.detail === 'string' ? n.detail.trim() : undefined,
      }))
      .filter((n) => n.label.length > 0);
    if (nodes.length < 2) return undefined;
    const edges = Array.isArray(d.edges)
      ? d.edges
          .filter((e): e is Record<string, unknown> => Boolean(e && typeof e === 'object'))
          .map((e) => ({
            from: typeof e.from === 'string' ? e.from.trim() : '',
            to: typeof e.to === 'string' ? e.to.trim() : '',
            label: typeof e.label === 'string' ? e.label.trim() : undefined,
          }))
          .filter((e) => e.from && e.to)
      : [];
    return { type: 'flow_diagram', title, caption, nodes, edges };
  }

  if (type === 'labeled_schematic' && Array.isArray(d.elements) && d.elements.length >= 2) {
    const validKinds = new Set(['line', 'arrow', 'rect', 'circle', 'text']);
    const elements = d.elements
      .filter((el): el is Record<string, unknown> => Boolean(el && typeof el === 'object'))
      .filter((el) => typeof el.kind === 'string' && validKinds.has(el.kind))
      .map((el) => ({
        kind: el.kind as 'line' | 'arrow' | 'rect' | 'circle' | 'text',
        x1: typeof el.x1 === 'number' ? el.x1 : undefined,
        y1: typeof el.y1 === 'number' ? el.y1 : undefined,
        x2: typeof el.x2 === 'number' ? el.x2 : undefined,
        y2: typeof el.y2 === 'number' ? el.y2 : undefined,
        x: typeof el.x === 'number' ? el.x : undefined,
        y: typeof el.y === 'number' ? el.y : undefined,
        r: typeof el.r === 'number' ? el.r : undefined,
        width: typeof el.width === 'number' ? el.width : undefined,
        height: typeof el.height === 'number' ? el.height : undefined,
        label: typeof el.label === 'string' ? el.label : undefined,
        style:
          el.style === 'dashed' || el.style === 'accent'
            ? (el.style as 'dashed' | 'accent')
            : ('solid' as const),
      }));
    if (elements.length < 2) return undefined;
    return { type: 'labeled_schematic', title, caption, elements };
  }

  return undefined;
}

export function normalizeGeneratedQuestions(
  rawQuestions: unknown,
  config: {
    examId: ExamId;
    allowedSubjects: string[];
    allowedQuestionTypes: ExamQuestionType[];
    positiveMarksDefault: number;
    negativeMarksMcq: number;
    negativeMarksNumerical: number;
    defaultDifficulty: ExamDifficulty;
    existingStems?: string[];
  }
): ExamQuestion[] {
  if (!Array.isArray(rawQuestions)) return [];

  const seenStems = new Set<string>(
    (config.existingStems ?? []).map((s) => s.trim().toLowerCase())
  );

  const allowedTypeSet = new Set<ExamQuestionType>(config.allowedQuestionTypes);
  const fallbackType: ExamQuestionType = config.allowedQuestionTypes[0] ?? 'single_mcq';
  const allowedSubjectMap = new Map<string, string>(
    config.allowedSubjects.map((s) => [s.toLowerCase(), s])
  );

  const normalized: ExamQuestion[] = [];

  for (const rawItem of rawQuestions) {
    if (!rawItem || typeof rawItem !== 'object') continue;
    const q = rawItem as Record<string, unknown>;

    const questionText =
      typeof q.questionText === 'string' ? q.questionText.trim() : '';
    if (!questionText) continue;

    const stemKey = questionText.toLowerCase().replace(/\s+/g, ' ');
    if (seenStems.has(stemKey)) continue;
    seenStems.add(stemKey);

    // Enforce exam-specific subjects strictly
    const rawSubject = typeof q.subject === 'string' ? q.subject.trim() : '';
    let matchedSubject = allowedSubjectMap.get(rawSubject.toLowerCase());
    if (!matchedSubject && config.examId === 'neet_ug' && rawSubject.toLowerCase() === 'biology') {
      matchedSubject = allowedSubjectMap.get('botany') ?? allowedSubjectMap.get('zoology');
    }
    if (!matchedSubject) {
      matchedSubject = config.allowedSubjects[normalized.length % config.allowedSubjects.length] ?? 'Physics';
    }

    // Enforce exam-specific question formats strictly
    const rawType = typeof q.type === 'string' ? (q.type.trim() as ExamQuestionType) : fallbackType;
    const qType: ExamQuestionType = allowedTypeSet.has(rawType) ? rawType : fallbackType;

    const options = asStringArray(q.options);
    const isNumerical = qType === 'numerical';
    const isMultipleCorrect = qType === 'multiple_correct';

    let correctOptionIndex: number | undefined;
    let correctOptionIndices: number[] | undefined;
    let expectedNumericalAnswer: string | undefined;
    let answerKeyUncertain = Boolean(q.answerKeyUncertain);

    if (isNumerical) {
      const rawAns =
        typeof q.expectedNumericalAnswer === 'string'
          ? q.expectedNumericalAnswer.trim()
          : typeof q.expectedNumericalAnswer === 'number' &&
            Number.isFinite(q.expectedNumericalAnswer)
          ? String(q.expectedNumericalAnswer)
          : '';
      if (!rawAns) {
        answerKeyUncertain = true;
      } else {
        expectedNumericalAnswer = rawAns;
      }
    } else if (isMultipleCorrect) {
      const rawIndices = Array.isArray(q.correctOptionIndices)
        ? q.correctOptionIndices.filter(
            (idx): idx is number =>
              typeof idx === 'number' &&
              Number.isInteger(idx) &&
              idx >= 0 &&
              idx < options.length
          )
        : [];
      const uniqueSorted = Array.from(new Set(rawIndices)).sort((a, b) => a - b);
      if (options.length < 2 || uniqueSorted.length === 0) {
        answerKeyUncertain = true;
      } else {
        correctOptionIndices = uniqueSorted;
      }
    } else {
      const idx =
        typeof q.correctOptionIndex === 'number' &&
        Number.isInteger(q.correctOptionIndex) &&
        q.correctOptionIndex >= 0 &&
        q.correctOptionIndex < options.length
          ? q.correctOptionIndex
          : undefined;
      if (options.length < 2 || idx === undefined) {
        answerKeyUncertain = true;
      } else {
        correctOptionIndex = idx;
      }
    }

    const rawDifficulty = typeof q.difficulty === 'string' ? q.difficulty.trim() : '';
    const validDiffs = new Set(['Easy', 'Moderate', 'Difficult', 'Exam-level']);
    const difficulty = (
      validDiffs.has(rawDifficulty)
        ? rawDifficulty
        : config.defaultDifficulty === 'Mixed'
        ? 'Moderate'
        : config.defaultDifficulty
    ) as ExamQuestion['difficulty'];

    const marks =
      typeof q.marks === 'number' && Number.isFinite(q.marks) && q.marks > 0
        ? q.marks
        : config.positiveMarksDefault;

    const defaultNeg = isNumerical
      ? config.negativeMarksNumerical
      : isMultipleCorrect
      ? Math.max(config.negativeMarksMcq, 2)
      : config.negativeMarksMcq;

    const negativeMarks =
      typeof q.negativeMarks === 'number' &&
      Number.isFinite(q.negativeMarks) &&
      q.negativeMarks >= 0
        ? q.negativeMarks
        : defaultNeg;

    const rawSol =
      q.solution && typeof q.solution === 'object'
        ? (q.solution as Record<string, unknown>)
        : {};

    const matchingPairs = Array.isArray(q.matchingPairs)
      ? q.matchingPairs
          .filter((row): row is Record<string, unknown> => Boolean(row && typeof row === 'object'))
          .map((row) => ({
            left: typeof row.left === 'string' ? row.left.trim() : '',
            right: typeof row.right === 'string' ? row.right.trim() : '',
          }))
          .filter((row) => row.left && row.right)
      : undefined;

    normalized.push({
      id: createUniqueId(),
      questionNumber: normalized.length + 1,
      subject: matchedSubject,
      chapter:
        typeof q.chapter === 'string' && q.chapter.trim()
          ? q.chapter.trim()
          : 'Core Syllabus',
      topic:
        typeof q.topic === 'string' && q.topic.trim()
          ? q.topic.trim()
          : 'Concept Application',
      type: qType,
      difficulty,
      isMultiConcept:
        typeof q.isMultiConcept === 'boolean'
          ? q.isMultiConcept
          : config.examId === 'jee_advanced',
      questionText,
      passageText:
        typeof q.passageText === 'string' && q.passageText.trim()
          ? q.passageText.trim()
          : undefined,
      statementA:
        typeof q.statementA === 'string' && q.statementA.trim()
          ? q.statementA.trim()
          : undefined,
      statementB:
        typeof q.statementB === 'string' && q.statementB.trim()
          ? q.statementB.trim()
          : undefined,
      matchingPairs:
        matchingPairs && matchingPairs.length > 0 ? matchingPairs : undefined,
      options: !isNumerical && options.length >= 2 ? options : undefined,
      correctOptionIndex,
      correctOptionIndices,
      expectedNumericalAnswer,
      numericalTolerance:
        typeof q.numericalTolerance === 'number' &&
        Number.isFinite(q.numericalTolerance) &&
        q.numericalTolerance >= 0
          ? q.numericalTolerance
          : undefined,
      unit: typeof q.unit === 'string' && q.unit.trim() ? q.unit.trim() : undefined,
      marks,
      negativeMarks,
      diagram: normalizeExamDiagram(q.diagram),
      answerKeyUncertain,
      solution: {
        correctAnswerSummary:
          typeof rawSol.correctAnswerSummary === 'string' &&
          rawSol.correctAnswerSummary.trim()
            ? rawSol.correctAnswerSummary.trim()
            : answerKeyUncertain
            ? 'Answer key could not be verified automatically.'
            : isNumerical
            ? `${expectedNumericalAnswer ?? ''}${q.unit ? ` ${String(q.unit)}` : ''}`.trim()
            : isMultipleCorrect && correctOptionIndices
            ? correctOptionIndices.map((i) => String.fromCharCode(65 + i)).join(', ')
            : correctOptionIndex !== undefined
            ? String.fromCharCode(65 + correctOptionIndex)
            : 'See explanation',
        detailedExplanation:
          typeof rawSol.detailedExplanation === 'string' &&
          rawSol.detailedExplanation.trim()
            ? rawSol.detailedExplanation.trim()
            : 'Review the conceptual principles and step-by-step reasoning below.',
        numericalSteps: asStringArray(rawSol.numericalSteps),
        importantFormulas: asStringArray(rawSol.importantFormulas),
        conceptualBackground:
          typeof rawSol.conceptualBackground === 'string'
            ? rawSol.conceptualBackground.trim()
            : '',
        incorrectOptionReasons: asStringArray(rawSol.incorrectOptionReasons),
        alternativeApproaches:
          typeof rawSol.alternativeApproaches === 'string' &&
          rawSol.alternativeApproaches.trim()
            ? rawSol.alternativeApproaches.trim()
            : undefined,
      },
    });
  }

  return normalized;
}

export function isQuestionAttempted(
  question: ExamQuestion,
  answer?: ExamUserAnswer
): boolean {
  if (!answer) return false;
  if (question.type === 'numerical') {
    return (answer.numericalValue ?? '').trim().length > 0;
  }
  if (question.type === 'multiple_correct') {
    return Array.isArray(answer.selectedIndices) && answer.selectedIndices.length > 0;
  }
  return (
    typeof answer.selectedIndex === 'number' &&
    Number.isInteger(answer.selectedIndex) &&
    answer.selectedIndex >= 0
  );
}

function formatOptionLetters(indices: number[]): string {
  return indices
    .slice()
    .sort((a, b) => a - b)
    .map((i) => String.fromCharCode(65 + i))
    .join(', ');
}

function isNumericalMatch(
  userRaw: string,
  expectedRaw: string,
  customTolerance?: number
): boolean {
  const cleanUser = userRaw.trim().toLowerCase().replace(/\s+/g, '');
  const cleanExp = expectedRaw.trim().toLowerCase().replace(/\s+/g, '');
  if (!cleanUser || !cleanExp) return false;
  if (cleanUser === cleanExp) return true;

  const userNum = Number(cleanUser);
  const expNum = Number(cleanExp);
  if (Number.isFinite(userNum) && Number.isFinite(expNum)) {
    const tol =
      customTolerance !== undefined
        ? customTolerance
        : Math.max(0.02, Math.abs(expNum) * 0.01);
    return Math.abs(userNum - expNum) <= tol;
  }
  return false;
}

export function evaluateTestAttempt(params: {
  paper: TestPaper;
  answers: Record<string, ExamUserAnswer>;
  pattern: ExamPatternConfig;
  startedAt: number;
  submittedAt: number;
  autoSubmitted: boolean;
}): ExamAttemptResult {
  const { paper, answers, pattern, startedAt, submittedAt, autoSubmitted } = params;
  const elapsedSeconds = Math.max(
    1,
    Math.min(
      paper.durationMinutes * 60,
      Math.round((submittedAt - startedAt) / 1000)
    )
  );

  let marksObtained = 0;
  let positiveMarksEarned = 0;
  let negativeMarksDeducted = 0;
  let correctCount = 0;
  let partialCount = 0;
  let incorrectCount = 0;
  let unattemptedCount = 0;
  let uncertainCount = 0;

  const subjectMap = new Map<string, SubjectAttemptMetric>();
  for (const subj of paper.subjects) {
    subjectMap.set(subj, {
      subject: subj,
      totalQuestions: 0,
      attempted: 0,
      correct: 0,
      partial: 0,
      incorrect: 0,
      unattempted: 0,
      marksObtained: 0,
      maxMarks: 0,
      accuracyPercent: 0,
    });
  }

  const chapterMap = new Map<string, ChapterAttemptMetric>();
  const qTypeMap = new Map<ExamQuestionType, QuestionTypeMetric>();
  const questionResults: EvaluatedQuestionResult[] = [];

  for (const q of paper.questions) {
    if (!subjectMap.has(q.subject)) {
      subjectMap.set(q.subject, {
        subject: q.subject,
        totalQuestions: 0,
        attempted: 0,
        correct: 0,
        partial: 0,
        incorrect: 0,
        unattempted: 0,
        marksObtained: 0,
        maxMarks: 0,
        accuracyPercent: 0,
      });
    }
    const subjStat = subjectMap.get(q.subject)!;
    subjStat.totalQuestions += 1;
    subjStat.maxMarks += q.marks;

    const chKey = `${q.subject}::${q.chapter}`;
    if (!chapterMap.has(chKey)) {
      chapterMap.set(chKey, {
        chapter: q.chapter,
        subject: q.subject,
        totalQuestions: 0,
        correct: 0,
        incorrect: 0,
        accuracyPercent: 0,
      });
    }
    const chStat = chapterMap.get(chKey)!;
    chStat.totalQuestions += 1;

    if (!qTypeMap.has(q.type)) {
      qTypeMap.set(q.type, {
        type: q.type,
        total: 0,
        correct: 0,
        partial: 0,
        incorrect: 0,
        accuracyPercent: 0,
      });
    }
    const qtStat = qTypeMap.get(q.type)!;
    qtStat.total += 1;

    const userAns = answers[q.id];
    const attempted = isQuestionAttempted(q, userAns);

    let userAnswerDisplay = 'Not Attempted';
    let correctAnswerDisplay = q.solution.correctAnswerSummary;

    if (q.type === 'numerical') {
      if (attempted && userAns?.numericalValue !== undefined) {
        userAnswerDisplay = `${userAns.numericalValue.trim()}${q.unit ? ` ${q.unit}` : ''}`;
      }
      if (q.expectedNumericalAnswer) {
        correctAnswerDisplay = `${q.expectedNumericalAnswer}${q.unit ? ` ${q.unit}` : ''}`;
      }
    } else if (q.type === 'multiple_correct') {
      if (attempted && userAns?.selectedIndices) {
        userAnswerDisplay = formatOptionLetters(userAns.selectedIndices);
      }
      if (q.correctOptionIndices) {
        correctAnswerDisplay = formatOptionLetters(q.correctOptionIndices);
      }
    } else {
      if (attempted && userAns?.selectedIndex !== undefined) {
        userAnswerDisplay = String.fromCharCode(65 + userAns.selectedIndex);
      }
      if (q.correctOptionIndex !== undefined) {
        correctAnswerDisplay = String.fromCharCode(65 + q.correctOptionIndex);
      }
    }

    if (q.answerKeyUncertain) {
      uncertainCount += 1;
      if (attempted) subjStat.attempted += 1;
      else subjStat.unattempted += 1;
      questionResults.push({
        questionId: q.id,
        status: 'uncertain',
        marksAwarded: 0,
        userAnswerDisplay,
        correctAnswerDisplay: 'Answer key unverified (excluded from penalty)',
      });
      continue;
    }

    if (!attempted) {
      unattemptedCount += 1;
      subjStat.unattempted += 1;
      questionResults.push({
        questionId: q.id,
        status: 'unattempted',
        marksAwarded: 0,
        userAnswerDisplay,
        correctAnswerDisplay,
      });
      continue;
    }

    subjStat.attempted += 1;
    let status: EvaluatedQuestionResult['status'] = 'incorrect';
    let awarded = 0;

    if (q.type === 'numerical') {
      const ok =
        q.expectedNumericalAnswer !== undefined &&
        isNumericalMatch(
          userAns?.numericalValue ?? '',
          q.expectedNumericalAnswer,
          q.numericalTolerance
        );
      if (ok) {
        status = 'correct';
        awarded = q.marks;
      } else {
        status = 'incorrect';
        awarded = -q.negativeMarks;
      }
    } else if (q.type === 'multiple_correct') {
      const chosen = Array.from(new Set(userAns?.selectedIndices ?? [])).sort(
        (a, b) => a - b
      );
      const expected = q.correctOptionIndices ?? [];
      const expectedSet = new Set(expected);
      const allChosenAreCorrect = chosen.every((idx) => expectedSet.has(idx));

      if (allChosenAreCorrect && chosen.length === expected.length) {
        status = 'correct';
        awarded = q.marks;
      } else if (
        allChosenAreCorrect &&
        chosen.length > 0 &&
        pattern.partialMarkingMultipleCorrect
      ) {
        status = 'partial';
        awarded = Math.min(q.marks, chosen.length);
      } else {
        status = 'incorrect';
        awarded = -q.negativeMarks;
      }
    } else {
      const ok = userAns?.selectedIndex === q.correctOptionIndex;
      if (ok) {
        status = 'correct';
        awarded = q.marks;
      } else {
        status = 'incorrect';
        awarded = -q.negativeMarks;
      }
    }

    marksObtained += awarded;
    subjStat.marksObtained += awarded;

    if (awarded > 0) positiveMarksEarned += awarded;
    if (awarded < 0) negativeMarksDeducted += Math.abs(awarded);

    if (status === 'correct') {
      correctCount += 1;
      subjStat.correct += 1;
      chStat.correct += 1;
      qtStat.correct += 1;
    } else if (status === 'partial') {
      partialCount += 1;
      subjStat.partial += 1;
      qtStat.partial += 1;
    } else {
      incorrectCount += 1;
      subjStat.incorrect += 1;
      chStat.incorrect += 1;
      qtStat.incorrect += 1;
    }

    questionResults.push({
      questionId: q.id,
      status,
      marksAwarded: awarded,
      userAnswerDisplay,
      correctAnswerDisplay,
    });
  }

  const subjectBreakdown = Array.from(subjectMap.values()).map((s) => {
    const scorableAttempted = s.correct + s.partial + s.incorrect;
    return {
      ...s,
      accuracyPercent:
        scorableAttempted > 0
          ? Math.round(((s.correct + s.partial * 0.5) / scorableAttempted) * 100)
          : 0,
    };
  });

  const chapterBreakdown = Array.from(chapterMap.values()).map((c) => {
    const tried = c.correct + c.incorrect;
    return {
      ...c,
      accuracyPercent: tried > 0 ? Math.round((c.correct / tried) * 100) : 0,
    };
  });

  const questionTypeBreakdown = Array.from(qTypeMap.values()).map((qt) => {
    const tried = qt.correct + qt.partial + qt.incorrect;
    return {
      ...qt,
      accuracyPercent:
        tried > 0
          ? Math.round(((qt.correct + qt.partial * 0.5) / tried) * 100)
          : 0,
    };
  });

  const totalScorableAttempted = correctCount + partialCount + incorrectCount;
  const accuracyPercent =
    totalScorableAttempted > 0
      ? Math.round(
          ((correctCount + partialCount * 0.5) / totalScorableAttempted) * 100
        )
      : 0;

  return {
    id: createUniqueId(),
    testId: paper.id,
    testTitle: paper.title,
    examId: paper.examId,
    mode: paper.mode,
    category: paper.category,
    examYear: paper.examYear,
    startedAt,
    submittedAt,
    timeTakenSeconds: elapsedSeconds,
    durationSecondsAllocated: paper.durationMinutes * 60,
    autoSubmitted,
    totalMarks: paper.totalMarks,
    marksObtained: Math.round(marksObtained * 100) / 100,
    positiveMarksEarned: Math.round(positiveMarksEarned * 100) / 100,
    negativeMarksDeducted: Math.round(negativeMarksDeducted * 100) / 100,
    correctCount,
    partialCount,
    incorrectCount,
    unattemptedCount,
    uncertainCount,
    accuracyPercent,
    subjectBreakdown,
    chapterBreakdown,
    questionTypeBreakdown,
    questionResults,
    answers,
  };
}

export interface ExamAnalyticsSummary {
  examId: ExamId;
  attemptCount: number;
  averageScorePercent: number;
  bestScorePercent: number;
  averageAccuracyPercent: number;
  averageSecondsPerQuestion: number;
  scoreTrends: Array<{
    label: string;
    dateLabel: string;
    scorePercent: number;
    accuracyPercent: number;
    marksObtained: number;
    totalMarks: number;
  }>;
  subjectPerformance: Array<{
    subject: string;
    attempted: number;
    correct: number;
    incorrect: number;
    marksObtained: number;
    maxMarks: number;
    accuracyPercent: number;
    scorePercent: number;
  }>;
  questionTypePerformance: Array<{
    type: ExamQuestionType;
    total: number;
    correct: number;
    partial: number;
    incorrect: number;
    accuracyPercent: number;
  }>;
  multiConceptAccuracy: number | null;
  strongestChapters: ChapterAttemptMetric[];
  weakestChapters: ChapterAttemptMetric[];
  frequentlyIncorrectTopics: Array<{
    topic: string;
    chapter: string;
    subject: string;
    wrongCount: number;
  }>;
}

export function computeExamAnalytics(
  examId: ExamId,
  attempts: ExamAttemptResult[],
  papers: TestPaper[],
  expectedSubjects: string[]
): ExamAnalyticsSummary {
  const examAttempts = attempts
    .filter((a) => a.examId === examId)
    .sort((a, b) => a.submittedAt - b.submittedAt);

  if (examAttempts.length === 0) {
    return {
      examId,
      attemptCount: 0,
      averageScorePercent: 0,
      bestScorePercent: 0,
      averageAccuracyPercent: 0,
      averageSecondsPerQuestion: 0,
      scoreTrends: [],
      subjectPerformance: expectedSubjects.map((s) => ({
        subject: s,
        attempted: 0,
        correct: 0,
        incorrect: 0,
        marksObtained: 0,
        maxMarks: 0,
        accuracyPercent: 0,
        scorePercent: 0,
      })),
      questionTypePerformance: [],
      multiConceptAccuracy: null,
      strongestChapters: [],
      weakestChapters: [],
      frequentlyIncorrectTopics: [],
    };
  }

  const paperMap = new Map(papers.map((p) => [p.id, p]));
  const subjectAgg = new Map<
    string,
    {
      subject: string;
      attempted: number;
      correct: number;
      incorrect: number;
      marksObtained: number;
      maxMarks: number;
    }
  >();

  for (const s of expectedSubjects) {
    subjectAgg.set(s, {
      subject: s,
      attempted: 0,
      correct: 0,
      incorrect: 0,
      marksObtained: 0,
      maxMarks: 0,
    });
  }

  const chapterAgg = new Map<
    string,
    { chapter: string; subject: string; totalQuestions: number; correct: number; incorrect: number }
  >();
  const qtAgg = new Map<
    ExamQuestionType,
    { type: ExamQuestionType; total: number; correct: number; partial: number; incorrect: number }
  >();
  const wrongTopicAgg = new Map<
    string,
    { topic: string; chapter: string; subject: string; wrongCount: number }
  >();

  let multiConceptCorrect = 0;
  let multiConceptTried = 0;
  let totalQuestionsAttemptedOrTotal = 0;
  let totalSecondsSpent = 0;

  const scoreTrends = examAttempts.map((att, idx) => {
    const scorePct =
      att.totalMarks > 0
        ? Math.max(0, Math.round((att.marksObtained / att.totalMarks) * 100))
        : 0;

    for (const s of att.subjectBreakdown) {
      if (!subjectAgg.has(s.subject)) {
        subjectAgg.set(s.subject, {
          subject: s.subject,
          attempted: 0,
          correct: 0,
          incorrect: 0,
          marksObtained: 0,
          maxMarks: 0,
        });
      }
      const cur = subjectAgg.get(s.subject)!;
      cur.attempted += s.attempted;
      cur.correct += s.correct;
      cur.incorrect += s.incorrect;
      cur.marksObtained += s.marksObtained;
      cur.maxMarks += s.maxMarks;
    }

    for (const ch of att.chapterBreakdown) {
      const k = `${ch.subject}::${ch.chapter}`;
      if (!chapterAgg.has(k)) {
        chapterAgg.set(k, {
          chapter: ch.chapter,
          subject: ch.subject,
          totalQuestions: 0,
          correct: 0,
          incorrect: 0,
        });
      }
      const c = chapterAgg.get(k)!;
      c.totalQuestions += ch.totalQuestions;
      c.correct += ch.correct;
      c.incorrect += ch.incorrect;
    }

    for (const qt of att.questionTypeBreakdown) {
      if (!qtAgg.has(qt.type)) {
        qtAgg.set(qt.type, {
          type: qt.type,
          total: 0,
          correct: 0,
          partial: 0,
          incorrect: 0,
        });
      }
      const qCur = qtAgg.get(qt.type)!;
      qCur.total += qt.total;
      qCur.correct += qt.correct;
      qCur.partial += qt.partial;
      qCur.incorrect += qt.incorrect;
    }

    const paper = paperMap.get(att.testId);
    const totalQsInAttempt =
      att.correctCount +
      att.partialCount +
      att.incorrectCount +
      att.unattemptedCount +
      att.uncertainCount;
    totalQuestionsAttemptedOrTotal += Math.max(1, totalQsInAttempt);
    totalSecondsSpent += att.timeTakenSeconds;

    if (paper) {
      const qLookup = new Map(paper.questions.map((q) => [q.id, q]));
      for (const qr of att.questionResults) {
        const qObj = qLookup.get(qr.questionId);
        if (!qObj) continue;
        if (qObj.isMultiConcept && (qr.status === 'correct' || qr.status === 'partial' || qr.status === 'incorrect')) {
          multiConceptTried += 1;
          if (qr.status === 'correct') multiConceptCorrect += 1;
        }
        if (qr.status === 'incorrect') {
          const tKey = `${qObj.subject}::${qObj.chapter}::${qObj.topic}`;
          const prev = wrongTopicAgg.get(tKey);
          if (prev) {
            prev.wrongCount += 1;
          } else {
            wrongTopicAgg.set(tKey, {
              topic: qObj.topic,
              chapter: qObj.chapter,
              subject: qObj.subject,
              wrongCount: 1,
            });
          }
        }
      }
    }

    return {
      label: `Attempt ${idx + 1}`,
      dateLabel: new Date(att.submittedAt).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
      }),
      scorePercent: scorePct,
      accuracyPercent: att.accuracyPercent,
      marksObtained: att.marksObtained,
      totalMarks: att.totalMarks,
    };
  });

  const averageScorePercent = Math.round(
    scoreTrends.reduce((sum, item) => sum + item.scorePercent, 0) /
      scoreTrends.length
  );
  const bestScorePercent = Math.max(
    ...scoreTrends.map((item) => item.scorePercent)
  );
  const averageAccuracyPercent = Math.round(
    examAttempts.reduce((sum, a) => sum + a.accuracyPercent, 0) /
      examAttempts.length
  );

  const subjectPerformance = Array.from(subjectAgg.values()).map((s) => {
    const tried = s.correct + s.incorrect;
    return {
      ...s,
      marksObtained: Math.round(s.marksObtained * 100) / 100,
      accuracyPercent: tried > 0 ? Math.round((s.correct / tried) * 100) : 0,
      scorePercent:
        s.maxMarks > 0
          ? Math.max(0, Math.round((s.marksObtained / s.maxMarks) * 100))
          : 0,
    };
  });

  const chapterMetrics: ChapterAttemptMetric[] = Array.from(chapterAgg.values())
    .filter((c) => c.correct + c.incorrect > 0)
    .map((c) => ({
      ...c,
      accuracyPercent: Math.round((c.correct / (c.correct + c.incorrect)) * 100),
    }));

  const strongestChapters = [...chapterMetrics]
    .sort((a, b) => b.accuracyPercent - a.accuracyPercent || b.correct - a.correct)
    .slice(0, 4);

  const weakestChapters = [...chapterMetrics]
    .sort((a, b) => a.accuracyPercent - b.accuracyPercent || b.incorrect - a.incorrect)
    .slice(0, 4);

  const questionTypePerformance = Array.from(qtAgg.values()).map((qt) => {
    const tried = qt.correct + qt.partial + qt.incorrect;
    return {
      ...qt,
      accuracyPercent:
        tried > 0
          ? Math.round(((qt.correct + qt.partial * 0.5) / tried) * 100)
          : 0,
    };
  });

  const frequentlyIncorrectTopics = Array.from(wrongTopicAgg.values())
    .sort((a, b) => b.wrongCount - a.wrongCount)
    .slice(0, 5);

  return {
    examId,
    attemptCount: examAttempts.length,
    averageScorePercent,
    bestScorePercent,
    averageAccuracyPercent,
    averageSecondsPerQuestion:
      totalQuestionsAttemptedOrTotal > 0
        ? Math.round(totalSecondsSpent / totalQuestionsAttemptedOrTotal)
        : 0,
    scoreTrends,
    subjectPerformance,
    questionTypePerformance,
    multiConceptAccuracy:
      multiConceptTried > 0
        ? Math.round((multiConceptCorrect / multiConceptTried) * 100)
        : null,
    strongestChapters,
    weakestChapters,
    frequentlyIncorrectTopics,
  };
}

export interface PersonalizedRecommendation {
  id: string;
  kind: 'textbook_chapter' | 'weak_chapter' | 'mistake_revision' | 'tutor_topic';
  title: string;
  reason: string;
  examId: ExamId;
  subject: string;
  chapters: string[];
  topicFocus?: string;
  difficulty: ExamDifficulty;
  questionIdsToRevise?: Array<{ paperId: string; questionId: string }>;
}

export function inferExamForSubject(
  subject: string,
  curriculum?: string
): ExamId {
  const cur = (curriculum ?? '').toLowerCase();
  const subj = subject.toLowerCase();
  if (subj === 'biology' || subj === 'botany' || subj === 'zoology' || cur.includes('neet')) {
    return 'neet_ug';
  }
  if (cur.includes('advanced')) return 'jee_advanced';
  return 'jee_main';
}

export function buildPersonalizedRecommendations(params: {
  selectedExamId: ExamId;
  textbookChapters: TextbookChapter[];
  textbookReadingStates: Record<string, TextbookReadingState>;
  tutorConversations: TutorConversation[];
  attempts: ExamAttemptResult[];
  papers: TestPaper[];
}): PersonalizedRecommendation[] {
  const {
    selectedExamId,
    textbookChapters,
    textbookReadingStates,
    tutorConversations,
    attempts,
    papers,
  } = params;

  const recs: PersonalizedRecommendation[] = [];

  // 1. Incorrect questions from recent attempts for this exam -> Mistake Revision Set
  const paperMap = new Map(papers.map((p) => [p.id, p]));
  const examAttempts = attempts
    .filter((a) => a.examId === selectedExamId)
    .sort((a, b) => b.submittedAt - a.submittedAt);

  const wrongRefs: Array<{ paperId: string; questionId: string; subject: string; chapter: string }> = [];
  for (const att of examAttempts.slice(0, 4)) {
    const p = paperMap.get(att.testId);
    if (!p) continue;
    for (const qr of att.questionResults) {
      if (qr.status === 'incorrect') {
        const q = p.questions.find((item) => item.id === qr.questionId);
        if (q) {
          wrongRefs.push({
            paperId: p.id,
            questionId: q.id,
            subject: q.subject,
            chapter: q.chapter,
          });
        }
      }
    }
  }

  if (wrongRefs.length > 0) {
    const subjects = Array.from(new Set(wrongRefs.map((w) => w.subject)));
    const chapters = Array.from(new Set(wrongRefs.map((w) => w.chapter)));
    recs.push({
      id: 'rec_mistake_revision',
      kind: 'mistake_revision',
      title: `Revise ${wrongRefs.length} Incorrectly Answered Question${wrongRefs.length === 1 ? '' : 's'}`,
      reason: `Compiled directly from your recent ${selectedExamId.replace('_', ' ').toUpperCase()} attempts across ${subjects.join(', ')}.`,
      examId: selectedExamId,
      subject: subjects[0],
      chapters,
      difficulty: 'Exam-level',
      questionIdsToRevise: wrongRefs.slice(0, 15).map((w) => ({
        paperId: w.paperId,
        questionId: w.questionId,
      })),
    });
  }

  // 2. Weakest chapter from exam analytics -> Targeted drill
  const analytics = computeExamAnalytics(
    selectedExamId,
    attempts,
    papers,
    selectedExamId === 'neet_ug'
      ? ['Physics', 'Chemistry', 'Botany', 'Zoology']
      : ['Physics', 'Chemistry', 'Mathematics']
  );

  if (analytics.weakestChapters.length > 0) {
    const weakest = analytics.weakestChapters[0];
    if (weakest.accuracyPercent < 75) {
      recs.push({
        id: `rec_weak_${weakest.chapter}`,
        kind: 'weak_chapter',
        title: `Strengthen ${weakest.chapter}`,
        reason: `Current accuracy in ${weakest.subject} (${weakest.chapter}) is ${weakest.accuracyPercent}%. Generate a targeted concept-repair quiz.`,
        examId: selectedExamId,
        subject: weakest.subject,
        chapters: [weakest.chapter],
        difficulty: 'Moderate',
      });
    }
  }

  // 3. Saved AI Textbook chapters compatible with selected exam (or matching subject)
  for (const ch of textbookChapters.slice(0, 4)) {
    const mappedSubj =
      selectedExamId === 'neet_ug' && ch.subject === 'Biology'
        ? 'Botany'
        : ch.subject;
    const validForExam =
      selectedExamId === 'neet_ug'
        ? ['Physics', 'Chemistry', 'Biology', 'Botany', 'Zoology'].includes(ch.subject)
        : ['Physics', 'Chemistry', 'Mathematics'].includes(ch.subject);

    if (!validForExam) continue;

    const rState = textbookReadingStates[ch.id];
    const quizEntries = Object.values(rState?.quizScores ?? {});
    const lowQuiz = quizEntries.some((q) => q.total > 0 && q.score / q.total < 0.7);

    recs.push({
      id: `rec_tb_${ch.id}`,
      kind: 'textbook_chapter',
      title: `Test from Textbook: ${ch.chapterTitle}`,
      reason: lowQuiz
        ? `Based on your saved ${ch.classLevel} ${ch.subject} chapter and recent topic quiz scores.`
        : `Generate exam-grade practice questions aligned to your saved ${ch.classLevel} ${ch.subject} chapter.`,
      examId: selectedExamId,
      subject: mappedSubj,
      chapters: [ch.chapterTitle],
      difficulty:
        selectedExamId === 'jee_advanced'
          ? 'Difficult'
          : 'Exam-level',
    });
  }

  // 4. Recent AI Tutor study conversations
  for (const conv of tutorConversations.slice(0, 2)) {
    const subj = conv.subject;
    const validForExam =
      selectedExamId === 'neet_ug'
        ? ['Physics', 'Chemistry', 'Biology', 'Botany', 'Zoology'].includes(subj)
        : ['Physics', 'Chemistry', 'Mathematics'].includes(subj);

    if (!validForExam) continue;

    recs.push({
      id: `rec_tutor_${conv.id}`,
      kind: 'tutor_topic',
      title: `Practice AI Tutor Topic: ${conv.title}`,
      reason: `Turn your recent ${subj} AI Tutor session into timed exam questions.`,
      examId: selectedExamId,
      subject: subj === 'Biology' && selectedExamId === 'neet_ug' ? 'Zoology' : subj,
      chapters: [],
      topicFocus: conv.title,
      difficulty: 'Moderate',
    });
  }

  return recs;
}

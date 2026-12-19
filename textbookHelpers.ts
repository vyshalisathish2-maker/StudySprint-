import type {
  TextbookChapter,
  TextbookDiagram,
  TextbookLearningLevel,
  TextbookPracticeQuestion,
  TextbookQuestionType,
  TextbookReadingState,
  TextbookTopic,
} from '../types/study';

function createUniqueId(): string {
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  return `id_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

export function createInitialReadingState(chapterId: string): TextbookReadingState {
  return {
    chapterId,
    lastTopicIndex: 0,
    completedTopicIds: [],
    bookmarkedTopicIds: [],
    highlightedConcepts: [],
    savedFormulas: [],
    quizScores: {},
    lastOpenedAt: Date.now(),
  };
}

export function getChapterCompletionPercent(
  chapter: TextbookChapter,
  readingState?: TextbookReadingState
): number {
  if (!chapter.topics.length || !readingState) return 0;
  const completedCount = chapter.topics.filter((t) =>
    readingState.completedTopicIds.includes(t.id)
  ).length;
  return Math.round((completedCount / chapter.topics.length) * 100);
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
    .map((v) => v.trim());
}

function normalizeDiagram(raw: unknown): TextbookDiagram | undefined {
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
        label: typeof s.label === 'string' ? s.label : 'Series',
        colorRole:
          s.colorRole === 'secondary' ? ('secondary' as const) : ('primary' as const),
        points: Array.isArray(s.points)
          ? s.points
              .filter(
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
      xMin: typeof d.xMin === 'number' && Number.isFinite(d.xMin) ? d.xMin : undefined,
      xMax: typeof d.xMax === 'number' && Number.isFinite(d.xMax) ? d.xMax : undefined,
      yMin: typeof d.yMin === 'number' && Number.isFinite(d.yMin) ? d.yMin : undefined,
      yMax: typeof d.yMax === 'number' && Number.isFinite(d.yMax) ? d.yMax : undefined,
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
        id: typeof n.id === 'string' && n.id.trim() ? n.id.trim() : `node_${idx + 1}`,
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

    return {
      type: 'flow_diagram',
      title,
      caption,
      nodes,
      edges,
    };
  }

  if (
    type === 'labeled_schematic' &&
    Array.isArray(d.elements) &&
    d.elements.length >= 2
  ) {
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

    return {
      type: 'labeled_schematic',
      title,
      caption,
      elements,
    };
  }

  return undefined;
}

export function normalizeGeneratedChapter(
  raw: unknown,
  meta: {
    classLevel: string;
    subject: string;
    curriculum: string;
    chapterTitle: string;
    learningLevel: TextbookLearningLevel;
  }
): TextbookChapter | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;

  if (!Array.isArray(obj.topics) || obj.topics.length === 0) {
    return null;
  }

  const normalizedTopics: TextbookTopic[] = obj.topics
    .filter((t): t is Record<string, unknown> => Boolean(t && typeof t === 'object'))
    .map((t, index) => {
      const title =
        typeof t.title === 'string' && t.title.trim()
          ? t.title.trim()
          : `Topic ${index + 1}`;
      const explanation =
        typeof t.explanation === 'string' ? t.explanation.trim() : '';

      const practiceQuestions: TextbookPracticeQuestion[] = Array.isArray(
        t.practiceQuestions
      )
        ? t.practiceQuestions
            .filter((q): q is Record<string, unknown> => Boolean(q && typeof q === 'object'))
            .map((q, qIdx) => {
              const qType: TextbookQuestionType =
                q.type === 'mcq' ||
                q.type === 'conceptual' ||
                q.type === 'numerical' ||
                q.type === 'assertion_reason' ||
                q.type === 'jee_main' ||
                q.type === 'jee_advanced'
                  ? q.type
                  : 'mcq';

              const options = asStringArray(q.options);
              const correctIndex =
                typeof q.correctIndex === 'number' &&
                Number.isInteger(q.correctIndex) &&
                q.correctIndex >= 0 &&
                q.correctIndex < options.length
                  ? q.correctIndex
                  : undefined;

              return {
                id: createUniqueId(),
                type: qType,
                question:
                  typeof q.question === 'string' && q.question.trim()
                    ? q.question.trim()
                    : `Practice Question ${qIdx + 1}`,
                options: options.length >= 2 ? options : undefined,
                correctIndex,
                expectedAnswer:
                  typeof q.expectedAnswer === 'string'
                    ? q.expectedAnswer.trim()
                    : undefined,
                unit: typeof q.unit === 'string' ? q.unit.trim() : undefined,
                explanation:
                  typeof q.explanation === 'string' && q.explanation.trim()
                    ? q.explanation.trim()
                    : 'Review the topic explanation above for the full derivation.',
              };
            })
            .filter((q) => q.question.length > 0)
        : [];

      return {
        id: `topic_${index + 1}_${createUniqueId().slice(0, 6)}`,
        title,
        summary: typeof t.summary === 'string' ? t.summary.trim() : '',
        explanation,
        definitions: Array.isArray(t.definitions)
          ? t.definitions
              .filter((d): d is Record<string, unknown> => Boolean(d && typeof d === 'object'))
              .map((d) => ({
                term: typeof d.term === 'string' ? d.term.trim() : '',
                definition: typeof d.definition === 'string' ? d.definition.trim() : '',
              }))
              .filter((d) => d.term && d.definition)
          : [],
        principles: asStringArray(t.principles),
        derivations: Array.isArray(t.derivations)
          ? t.derivations
              .filter((d): d is Record<string, unknown> => Boolean(d && typeof d === 'object'))
              .map((d) => ({
                title: typeof d.title === 'string' ? d.title.trim() : 'Derivation',
                steps: asStringArray(d.steps),
              }))
              .filter((d) => d.steps.length > 0)
          : [],
        formulas: Array.isArray(t.formulas)
          ? t.formulas
              .filter((f): f is Record<string, unknown> => Boolean(f && typeof f === 'object'))
              .map((f) => ({
                name: typeof f.name === 'string' ? f.name.trim() : 'Formula',
                expression: typeof f.expression === 'string' ? f.expression.trim() : '',
                variables: typeof f.variables === 'string' ? f.variables.trim() : undefined,
                unitsAndDimensions:
                  typeof f.unitsAndDimensions === 'string'
                    ? f.unitsAndDimensions.trim()
                    : undefined,
              }))
              .filter((f) => f.expression.length > 0)
          : [],
        workedExamples: Array.isArray(t.workedExamples)
          ? t.workedExamples
              .filter((ex): ex is Record<string, unknown> => Boolean(ex && typeof ex === 'object'))
              .map((ex, exIdx) => ({
                title:
                  typeof ex.title === 'string' && ex.title.trim()
                    ? ex.title.trim()
                    : `Solved Example ${exIdx + 1}`,
                problem: typeof ex.problem === 'string' ? ex.problem.trim() : '',
                given: typeof ex.given === 'string' ? ex.given.trim() : undefined,
                solutionSteps: asStringArray(ex.solutionSteps),
                finalAnswer:
                  typeof ex.finalAnswer === 'string' ? ex.finalAnswer.trim() : '',
                alternativeMethod:
                  typeof ex.alternativeMethod === 'string' && ex.alternativeMethod.trim()
                    ? ex.alternativeMethod.trim()
                    : undefined,
              }))
              .filter((ex) => ex.problem && ex.solutionSteps.length > 0)
          : [],
        applications: asStringArray(t.applications),
        commonMistakes: asStringArray(t.commonMistakes),
        examPoints: asStringArray(t.examPoints),
        diagram: normalizeDiagram(t.diagram),
        practiceQuestions,
      };
    })
    .filter((t) => t.explanation.length > 0);

  if (normalizedTopics.length === 0) return null;

  const rev =
    obj.revisionNotes && typeof obj.revisionNotes === 'object'
      ? (obj.revisionNotes as Record<string, unknown>)
      : {};

  const now = Date.now();
  return {
    id: createUniqueId(),
    classLevel: meta.classLevel,
    subject: meta.subject,
    curriculum: meta.curriculum,
    chapterTitle: meta.chapterTitle,
    learningLevel: meta.learningLevel,
    disclaimer:
      typeof obj.disclaimer === 'string' && obj.disclaimer.trim()
        ? obj.disclaimer.trim()
        : `Original AI-generated study guide aligned with ${meta.curriculum} (${meta.classLevel} ${meta.subject}). Not an official NCERT publication.`,
    introduction:
      typeof obj.introduction === 'string' ? obj.introduction.trim() : '',
    learningObjectives: asStringArray(obj.learningObjectives),
    prerequisites: asStringArray(obj.prerequisites),
    topics: normalizedTopics,
    chapterSummary:
      typeof obj.chapterSummary === 'string' ? obj.chapterSummary.trim() : '',
    revisionNotes: {
      keyConcepts: asStringArray(rev.keyConcepts),
      importantDefinitions: Array.isArray(rev.importantDefinitions)
        ? rev.importantDefinitions
            .filter((d): d is Record<string, unknown> => Boolean(d && typeof d === 'object'))
            .map((d) => ({
              term: typeof d.term === 'string' ? d.term.trim() : '',
              definition: typeof d.definition === 'string' ? d.definition.trim() : '',
            }))
            .filter((d) => d.term && d.definition)
        : [],
      importantFormulas: Array.isArray(rev.importantFormulas)
        ? rev.importantFormulas
            .filter((f): f is Record<string, unknown> => Boolean(f && typeof f === 'object'))
            .map((f) => ({
              name: typeof f.name === 'string' ? f.name.trim() : '',
              expression: typeof f.expression === 'string' ? f.expression.trim() : '',
            }))
            .filter((f) => f.name && f.expression)
        : [],
      frequentlyConfused: Array.isArray(rev.frequentlyConfused)
        ? rev.frequentlyConfused
            .filter((c): c is Record<string, unknown> => Boolean(c && typeof c === 'object'))
            .map((c) => ({
              pair: typeof c.pair === 'string' ? c.pair.trim() : '',
              distinction: typeof c.distinction === 'string' ? c.distinction.trim() : '',
            }))
            .filter((c) => c.pair && c.distinction)
        : [],
      keyDerivations: Array.isArray(rev.keyDerivations)
        ? rev.keyDerivations
            .filter((d): d is Record<string, unknown> => Boolean(d && typeof d === 'object'))
            .map((d) => ({
              title: typeof d.title === 'string' ? d.title.trim() : '',
              summary: typeof d.summary === 'string' ? d.summary.trim() : '',
            }))
            .filter((d) => d.title && d.summary)
        : [],
      quickBullets: asStringArray(rev.quickBullets),
    },
    createdAt: now,
    updatedAt: now,
  };
}

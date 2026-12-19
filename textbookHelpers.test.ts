import assert from 'node:assert/strict';
import {
  createInitialReadingState,
  getChapterCompletionPercent,
  normalizeGeneratedChapter,
} from '../src/utils/textbookHelpers';

const meta = {
  classLevel: 'Class 11',
  subject: 'Physics',
  curriculum: 'JEE Main',
  chapterTitle: 'Laws of Motion',
  learningLevel: 'JEE Main' as const,
};

// 1. Rejects invalid or empty payloads
assert.equal(normalizeGeneratedChapter(null, meta), null);
assert.equal(normalizeGeneratedChapter({}, meta), null);
assert.equal(normalizeGeneratedChapter({ topics: [] }, meta), null);
assert.equal(
  normalizeGeneratedChapter({ topics: [{ title: 'Empty', explanation: '' }] }, meta),
  null
);

// 2. Normalizes complete payload including diagrams, formulas, examples, and mixed questions
const rawValid = {
  disclaimer: 'Original AI-generated study guide for Laws of Motion.',
  introduction: 'Newtonian mechanics links forces to acceleration.',
  learningObjectives: ['Understand inertia', 'Draw free-body diagrams'],
  prerequisites: ['Vectors', 'Kinematics'],
  topics: [
    {
      title: 'Newton First & Second Law',
      summary: 'Inertia and F = ma',
      explanation: 'Net external force equals rate of change of linear momentum.',
      definitions: [{ term: 'Inertia', definition: 'Resistance to change in velocity.' }],
      principles: ['Net force zero implies zero acceleration.'],
      derivations: [
        {
          title: 'Second Law from Momentum',
          steps: ['p = m v', 'dp/dt = m dv/dt = m a'],
        },
      ],
      formulas: [
        {
          name: 'Second Law',
          expression: '$$\\vec{F}_{net} = m\\vec{a}$$',
          variables: 'm = mass, a = acceleration',
          unitsAndDimensions: 'Newton (N), [M L T^-2]',
        },
      ],
      workedExamples: [
        {
          title: 'Block on smooth surface',
          problem: 'Find acceleration of a 2 kg block pulled by 10 N.',
          given: 'm = 2 kg, F = 10 N',
          solutionSteps: ['a = F / m = 10 / 2 = 5 m/s^2'],
          finalAnswer: '5 m/s^2',
          alternativeMethod: 'Use impulse over 1 s: delta v = 5 m/s.',
        },
      ],
      applications: ['Seatbelts in cars'],
      commonMistakes: ['Forgetting normal reaction is perpendicular to surface'],
      examPoints: ['Always isolate the system in an FBD first'],
      diagram: {
        type: 'coordinate_plot',
        title: 'Acceleration vs Force',
        caption: 'Linear relation for fixed mass 2 kg',
        xLabel: 'Force (N)',
        yLabel: 'Acceleration (m/s^2)',
        series: [
          {
            label: 'm = 2 kg',
            colorRole: 'primary',
            points: [
              { x: 0, y: 0 },
              { x: 4, y: 2 },
              { x: 10, y: 5 },
            ],
          },
        ],
      },
      practiceQuestions: [
        {
          type: 'mcq',
          question: 'SI unit of force is?',
          options: ['Joule', 'Newton', 'Watt', 'Pascal'],
          correctIndex: 1,
          explanation: 'Force is measured in Newtons.',
        },
        {
          type: 'numerical',
          question: 'A 4 kg mass accelerates at 3 m/s^2. Find net force.',
          expectedAnswer: '12',
          unit: 'N',
          explanation: 'F = ma = 4 * 3 = 12 N.',
        },
      ],
    },
    {
      title: 'Friction and Free-Body Diagrams',
      summary: 'Static and kinetic friction',
      explanation: 'Friction opposes relative motion between surfaces in contact.',
      definitions: [],
      principles: [],
      derivations: [],
      formulas: [],
      workedExamples: [],
      applications: [],
      commonMistakes: [],
      examPoints: [],
      diagram: {
        type: 'flow_diagram',
        title: 'FBD Solving Steps',
        caption: 'Four-step mechanics workflow',
        nodes: [
          { id: 'n1', label: 'Isolate body' },
          { id: 'n2', label: 'Resolve forces' },
        ],
        edges: [{ from: 'n1', to: 'n2', label: 'axes' }],
      },
      practiceQuestions: [],
    },
  ],
  chapterSummary: 'Master FBDs before writing Newton equations.',
  revisionNotes: {
    keyConcepts: ['F_net = ma holds in inertial frames'],
    importantDefinitions: [{ term: 'Impulse', definition: 'Change in momentum' }],
    importantFormulas: [{ name: 'Limiting Friction', expression: 'f_max = mu_s N' }],
    frequentlyConfused: [{ pair: 'Mass vs Weight', distinction: 'Mass is scalar; weight is gravitational force.' }],
    keyDerivations: [{ title: 'Impulse-Momentum Theorem', summary: 'Integral of F dt = delta p' }],
    quickBullets: ['Static friction is self-adjusting up to mu_s N.'],
  },
};

const normalized = normalizeGeneratedChapter(rawValid, meta);
assert.ok(normalized !== null);
assert.equal(normalized.topics.length, 2);
assert.equal(normalized.topics[0].diagram?.type, 'coordinate_plot');
assert.equal(normalized.topics[1].diagram?.type, 'flow_diagram');
assert.equal(normalized.topics[0].practiceQuestions.length, 2);
assert.equal(normalized.topics[0].practiceQuestions[0].correctIndex, 1);
assert.equal(normalized.topics[0].practiceQuestions[1].expectedAnswer, '12');

// 3. Progress calculation handles 0% and partial/full completion without division-by-zero
const state = createInitialReadingState(normalized.id);
assert.equal(getChapterCompletionPercent(normalized, state), 0);
state.completedTopicIds.push(normalized.topics[0].id);
assert.equal(getChapterCompletionPercent(normalized, state), 50);
state.completedTopicIds.push(normalized.topics[1].id);
assert.equal(getChapterCompletionPercent(normalized, state), 100);

console.log('All StudySprint AI Textbook helper and normalization tests passed!');

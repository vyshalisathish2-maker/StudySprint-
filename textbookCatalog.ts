import type { TextbookLearningLevel } from '../types/study';

export interface CurriculumOption {
  id: string;
  label: string;
  description: string;
}

export const TEXTBOOK_CLASSES = ['Class 11', 'Class 12'] as const;

export const TEXTBOOK_CURRICULA: CurriculumOption[] = [
  {
    id: 'CBSE / NCERT',
    label: 'CBSE / NCERT',
    description: 'Aligned to NCERT syllabus structure and board expectations',
  },
  {
    id: 'JEE Main',
    label: 'JEE Main',
    description: 'Concept depth + high-speed numerical problem solving',
  },
  {
    id: 'JEE Advanced',
    label: 'JEE Advanced',
    description: 'Multi-concept derivations, edge cases, and rigorous problems',
  },
];

export const TEXTBOOK_LEARNING_LEVELS: Array<{
  id: TextbookLearningLevel;
  label: string;
  description: string;
}> = [
  { id: 'Beginner', label: 'Beginner', description: 'Intuitive foundations first' },
  { id: 'Intermediate', label: 'Intermediate', description: 'Balanced board-level depth' },
  { id: 'Advanced', label: 'Advanced', description: 'Deep theory & derivations' },
  { id: 'JEE Main', label: 'JEE Main', description: 'Formula mastery & speed' },
  { id: 'JEE Advanced', label: 'JEE Advanced', description: 'Multi-concept rigor' },
];

export const TEXTBOOK_SUBJECTS = [
  'Physics',
  'Chemistry',
  'Mathematics',
  'Computer Science',
  'Biology',
  'English',
] as const;

export const CHAPTERS_BY_CLASS_SUBJECT: Record<
  string,
  Record<string, string[]>
> = {
  'Class 11': {
    Physics: [
      'Units and Measurements',
      'Motion in a Straight Line',
      'Motion in a Plane',
      'Laws of Motion',
      'Work, Energy and Power',
      'Rotational Motion',
      'Gravitation',
      'Thermodynamics',
      'Oscillations and Waves',
    ],
    Chemistry: [
      'Some Basic Concepts of Chemistry',
      'Structure of Atom',
      'Chemical Bonding and Molecular Structure',
      'Chemical Thermodynamics',
      'Equilibrium',
      'Redox Reactions',
      'Organic Chemistry: Basic Principles and Techniques',
      'Hydrocarbons',
    ],
    Mathematics: [
      'Sets, Relations and Functions',
      'Trigonometric Functions',
      'Complex Numbers and Quadratic Equations',
      'Permutations and Combinations',
      'Binomial Theorem',
      'Sequences and Series',
      'Straight Lines and Conic Sections',
      'Limits and Derivatives',
      'Probability',
    ],
    'Computer Science': [
      'Computer Systems and Boolean Logic',
      'Problem Solving and Algorithms',
      'Getting Started with Python',
      'Flow of Control and Functions',
      'Strings, Lists, Tuples and Dictionaries',
      'Recursion and Searching Fundamentals',
    ],
    Biology: [
      'Biological Classification',
      'Cell: The Unit of Life',
      'Biomolecules',
      'Cell Cycle and Cell Division',
      'Photosynthesis in Higher Plants',
      'Respiration in Plants',
      'Neural Control and Coordination',
    ],
    English: [
      'Reading Comprehension and Note-Making',
      'Analytical Paragraph and Report Writing',
      'Grammar: Tenses, Clauses and Determiners',
      'Poetic Devices and Literary Analysis',
    ],
  },
  'Class 12': {
    Physics: [
      'Electric Charges and Fields',
      'Electrostatic Potential and Capacitance',
      'Current Electricity',
      'Moving Charges and Magnetism',
      'Electromagnetic Induction',
      'Alternating Current',
      'Ray Optics and Optical Instruments',
      'Wave Optics',
      'Dual Nature of Radiation and Matter',
      'Semiconductor Electronics',
    ],
    Chemistry: [
      'Solutions',
      'Electrochemistry',
      'Chemical Kinetics',
      'd and f Block Elements',
      'Coordination Compounds',
      'Haloalkanes and Haloarenes',
      'Aldehydes, Ketones and Carboxylic Acids',
      'Amines and Biomolecules',
    ],
    Mathematics: [
      'Relations and Functions',
      'Matrices and Determinants',
      'Continuity and Differentiability',
      'Applications of Derivatives',
      'Integrals and Differential Equations',
      'Vectors and Three-Dimensional Geometry',
      'Linear Programming',
      'Bayes Theorem and Probability Distributions',
    ],
    'Computer Science': [
      'Functions, Scope and File Handling in Python',
      'Data Structures: Stacks and Queues',
      'Searching, Sorting and Time Complexity',
      'Relational Databases and SQL Queries',
      'Computer Networks and Protocols',
    ],
    Biology: [
      'Sexual Reproduction in Flowering Plants',
      'Principles of Inheritance and Variation',
      'Molecular Basis of Inheritance',
      'Biotechnology: Principles and Processes',
      'Ecosystems and Biodiversity',
    ],
    English: [
      'Unseen Passage Critical Reasoning',
      'Formal Letters, Notices and Invitations',
      'Essay and Editorial Writing Techniques',
      'Critical Interpretation of Prose and Poetry',
    ],
  },
};

export interface RecommendedChapterPreset {
  classLevel: string;
  subject: string;
  curriculum: string;
  chapterTitle: string;
  learningLevel: TextbookLearningLevel;
  reason: string;
}

export const RECOMMENDED_CHAPTERS: RecommendedChapterPreset[] = [
  {
    classLevel: 'Class 11',
    subject: 'Physics',
    curriculum: 'JEE Main',
    chapterTitle: 'Laws of Motion',
    learningLevel: 'JEE Main',
    reason: 'Essential mechanics foundation with free-body diagrams & friction',
  },
  {
    classLevel: 'Class 12',
    subject: 'Mathematics',
    curriculum: 'CBSE / NCERT',
    chapterTitle: 'Applications of Derivatives',
    learningLevel: 'Intermediate',
    reason: 'Core calculus concepts, tangent slopes, and maxima/minima',
  },
  {
    classLevel: 'Class 11',
    subject: 'Chemistry',
    curriculum: 'CBSE / NCERT',
    chapterTitle: 'Chemical Bonding and Molecular Structure',
    learningLevel: 'Intermediate',
    reason: 'VSEPR geometry, hybridization, and molecular orbital insights',
  },
  {
    classLevel: 'Class 12',
    subject: 'Computer Science',
    curriculum: 'CBSE / NCERT',
    chapterTitle: 'Searching, Sorting and Time Complexity',
    learningLevel: 'Intermediate',
    reason: 'Clean algorithm flowcharts, Python code, and Big-O analysis',
  },
];

import type {
  ExamId,
  ExamPatternConfig,
  ExamQuestionType,
  ExamDifficulty,
} from '../types/study';

export const EXAM_ORDER: ExamId[] = ['jee_main', 'jee_advanced', 'neet_ug'];

export const QUESTION_TYPE_LABELS: Record<ExamQuestionType, string> = {
  single_mcq: 'Single-Correct MCQ',
  multiple_correct: 'Multiple-Correct MCQ',
  numerical: 'Numerical Answer',
  assertion_reason: 'Assertion & Reasoning',
  statement_based: 'Statement-Based',
  matching: 'Matching Type',
  passage_based: 'Passage / Comprehension',
};

export const DIFFICULTY_OPTIONS: ExamDifficulty[] = [
  'Easy',
  'Moderate',
  'Difficult',
  'Mixed',
  'Exam-level',
];

export const DEFAULT_EXAM_PATTERNS: Record<ExamId, ExamPatternConfig> = {
  jee_main: {
    examId: 'jee_main',
    name: 'JEE Main',
    shortName: 'JEE Main',
    subtitle: 'B.E. / B.Tech Paper 1 Pattern',
    description:
      'Speed-focused engineering entrance testing Physics, Chemistry, and Mathematics across Class 11 & 12 concepts and numerical accuracy.',
    examYear: '2025–2026',
    isVerifiedPattern: true,
    verificationNote:
      'Pre-configured with verified NTA Paper 1 rules (75 mandatory questions, 300 marks, 180 min, +4 / -1 for MCQs & Numericals). Fully customizable before launch.',
    subjects: ['Physics', 'Chemistry', 'Mathematics'],
    totalQuestions: 75,
    totalMarks: 300,
    durationMinutes: 180,
    positiveMarksDefault: 4,
    negativeMarksMcq: 1,
    negativeMarksNumerical: 1,
    partialMarkingMultipleCorrect: false,
    supportedQuestionTypes: [
      'single_mcq',
      'numerical',
      'assertion_reason',
      'statement_based',
    ],
    subjectDistribution: [
      {
        subject: 'Physics',
        questionCount: 25,
        sectionRule: '20 Single-Correct MCQs + 5 Mandatory Numerical Questions',
      },
      {
        subject: 'Chemistry',
        questionCount: 25,
        sectionRule: '20 Single-Correct MCQs + 5 Mandatory Numerical Questions',
      },
      {
        subject: 'Mathematics',
        questionCount: 25,
        sectionRule: '20 Single-Correct MCQs + 5 Mandatory Numerical Questions',
      },
    ],
    sectionRules: [
      'Total 75 compulsory questions (25 each in Physics, Chemistry, and Mathematics).',
      '+4 marks for each correct response; -1 mark for each incorrect response in both MCQs and Numericals.',
      'Single-correct MCQs, Statement-based, Assertion-Reasoning, and Numerical formats supported.',
      'Pattern parameters can be edited anytime if NTA announces revised yearly rules.',
    ],
  },
  jee_advanced: {
    examId: 'jee_advanced',
    name: 'JEE Advanced',
    shortName: 'JEE Advanced',
    subtitle: 'IIT Entrance · Multi-Format Rigor',
    description:
      'Deep analytical, multi-concept reasoning across Physics, Chemistry, and Mathematics featuring multiple-correct, numerical, matching, and passage items.',
    examYear: '2025–2026',
    isVerifiedPattern: false,
    verificationNote:
      'Customizable blueprint modeled on official IIT JEE Advanced Paper 1/2 multi-format structure (exact section counts & marking vary yearly by organizing IIT).',
    subjects: ['Physics', 'Chemistry', 'Mathematics'],
    totalQuestions: 54,
    totalMarks: 180,
    durationMinutes: 180,
    positiveMarksDefault: 4,
    negativeMarksMcq: 1,
    negativeMarksNumerical: 0,
    partialMarkingMultipleCorrect: true,
    supportedQuestionTypes: [
      'single_mcq',
      'multiple_correct',
      'numerical',
      'matching',
      'passage_based',
    ],
    subjectDistribution: [
      {
        subject: 'Physics',
        questionCount: 18,
        sectionRule:
          'Single-Correct, Multiple-Correct (+4 partial), Numerical (0 neg), Matching & Passage',
      },
      {
        subject: 'Chemistry',
        questionCount: 18,
        sectionRule:
          'Single-Correct, Multiple-Correct (+4 partial), Numerical (0 neg), Matching & Passage',
      },
      {
        subject: 'Mathematics',
        questionCount: 18,
        sectionRule:
          'Single-Correct, Multiple-Correct (+4 partial), Numerical (0 neg), Matching & Passage',
      },
    ],
    sectionRules: [
      'Multiple-correct questions award +4 for all correct options, +1 partial mark per correct choice if no incorrect choice is selected, and -2 for any wrong choice.',
      'Non-negative integer / decimal numerical questions carry 0 negative marks by default.',
      'Single-correct, Matching, and Passage-based items follow configured +3/-1 or +4/-1 rules.',
      'Year-specific organizing IIT rules are intentionally customizable in the Pattern Manager.',
    ],
  },
  neet_ug: {
    examId: 'neet_ug',
    name: 'NEET-UG',
    shortName: 'NEET-UG',
    subtitle: 'National Medical Entrance · NCERT Aligned',
    description:
      'High-accuracy medical entrance testing Physics, Chemistry, Botany, and Zoology strictly grounded in Class 11 & 12 NCERT concepts, diagrams, and statements.',
    examYear: '2025–2026',
    isVerifiedPattern: true,
    verificationNote:
      'Pre-configured with verified NTA NEET-UG 180-question mandatory format (720 marks, 180 min, +4 / -1 across Physics, Chemistry, Botany & Zoology). Customizable.',
    subjects: ['Physics', 'Chemistry', 'Botany', 'Zoology'],
    totalQuestions: 180,
    totalMarks: 720,
    durationMinutes: 180,
    positiveMarksDefault: 4,
    negativeMarksMcq: 1,
    negativeMarksNumerical: 1,
    partialMarkingMultipleCorrect: false,
    supportedQuestionTypes: [
      'single_mcq',
      'statement_based',
      'assertion_reason',
      'passage_based',
      'numerical',
    ],
    subjectDistribution: [
      {
        subject: 'Physics',
        questionCount: 45,
        sectionRule: '45 compulsory NCERT & numerical-based MCQs (+4 / -1)',
      },
      {
        subject: 'Chemistry',
        questionCount: 45,
        sectionRule: '45 compulsory Physical, Organic & Inorganic NCERT items (+4 / -1)',
      },
      {
        subject: 'Botany',
        questionCount: 45,
        sectionRule: '45 compulsory NCERT plant biology, diagram & statement questions (+4 / -1)',
      },
      {
        subject: 'Zoology',
        questionCount: 45,
        sectionRule: '45 compulsory human physiology, genetics & animal kingdom questions (+4 / -1)',
      },
    ],
    sectionRules: [
      'Total 180 compulsory questions for 720 marks in 180 minutes (+4 correct, -1 incorrect).',
      'Biology is structured into Botany (45 Qs) and Zoology (45 Qs) for accurate subject-wise analytics.',
      'Supports Single-Correct MCQs, Statement I/II, Assertion-Reasoning, NCERT diagram visuals, and concise Physics/Chemistry numericals.',
      'Multiple-correct multi-select questions are excluded per NEET-UG examination rules.',
    ],
  },
};

export interface SyllabusChapterItem {
  chapter: string;
  classLevel: 'Class 11' | 'Class 12';
  topics: string[];
}

export const EXAM_SYLLABUS: Record<
  ExamId,
  Record<string, SyllabusChapterItem[]>
> = {
  jee_main: {
    Physics: [
      {
        chapter: 'Units, Measurements and Kinematics',
        classLevel: 'Class 11',
        topics: ['Dimensional analysis', 'Error propagation', 'Motion graphs', 'Projectile & relative motion'],
      },
      {
        chapter: 'Laws of Motion and Friction',
        classLevel: 'Class 11',
        topics: ['Free-body diagrams', 'Constraint motion', 'Static & kinetic friction', 'Circular dynamics'],
      },
      {
        chapter: 'Work, Energy, Power and Rotational Motion',
        classLevel: 'Class 11',
        topics: ['Work-energy theorem', 'Conservation of momentum', 'Moment of inertia', 'Rolling without slipping'],
      },
      {
        chapter: 'Gravitation, Thermodynamics and SHM',
        classLevel: 'Class 11',
        topics: ['Kepler laws & orbital velocity', 'First law & Carnot cycle', 'Simple harmonic motion', 'Standing waves'],
      },
      {
        chapter: 'Electrostatics and Capacitance',
        classLevel: 'Class 12',
        topics: ['Gauss law', 'Electric potential & dipoles', 'Parallel-plate capacitors & dielectrics'],
      },
      {
        chapter: 'Current Electricity and Magnetism',
        classLevel: 'Class 12',
        topics: ['Kirchhoff loops', 'Wheatstone bridge & potentiometer', 'Biot-Savart & Ampere law', 'Lorentz force'],
      },
      {
        chapter: 'Electromagnetic Induction and AC',
        classLevel: 'Class 12',
        topics: ['Faraday & Lenz laws', 'Self & mutual inductance', 'LCR resonance & power factor'],
      },
      {
        chapter: 'Optics and Modern Physics',
        classLevel: 'Class 12',
        topics: ['Refraction & lenses', 'Young double-slit interference', 'Photoelectric effect', 'Bohr model & semiconductors'],
      },
    ],
    Chemistry: [
      {
        chapter: 'Atomic Structure, Mole Concept and Bonding',
        classLevel: 'Class 11',
        topics: ['Stoichiometry & limiting reagent', 'Quantum numbers', 'VSEPR & hybridization', 'Molecular orbital theory'],
      },
      {
        chapter: 'Thermodynamics and Equilibrium',
        classLevel: 'Class 11',
        topics: ['Enthalpy & Gibbs energy', 'Le Chatelier principle', 'pH, buffers & solubility product'],
      },
      {
        chapter: 'General Organic Chemistry and Hydrocarbons',
        classLevel: 'Class 11',
        topics: ['Inductive & resonance effects', 'Isomerism', 'Alkene addition & aromatic substitution'],
      },
      {
        chapter: 'Solutions, Electrochemistry and Kinetics',
        classLevel: 'Class 12',
        topics: ['Colligative properties', 'Nernst equation & conductance', 'First-order rate laws & Arrhenius equation'],
      },
      {
        chapter: 'd-Block and Coordination Compounds',
        classLevel: 'Class 12',
        topics: ['Crystal field splitting', 'Isomerism in complexes', 'Magnetic moments & colour'],
      },
      {
        chapter: 'Oxygen/Nitrogen Organic Compounds and Biomolecules',
        classLevel: 'Class 12',
        topics: ['Haloalkanes SN1/SN2', 'Aldol & Cannizzaro reactions', 'Carboxylic acids & amines'],
      },
    ],
    Mathematics: [
      {
        chapter: 'Quadratic Equations, Complex Numbers and Sequences',
        classLevel: 'Class 11',
        topics: ['Nature of roots', 'Argand plane & modulus', 'AP, GP & telescoping sums'],
      },
      {
        chapter: 'Permutations, Binomial Theorem and Probability',
        classLevel: 'Class 11',
        topics: ['Combinatorial counting', 'General term & coefficients', 'Conditional probability & Bayes theorem'],
      },
      {
        chapter: 'Trigonometry, Straight Lines and Conic Sections',
        classLevel: 'Class 11',
        topics: ['Trigonometric equations', 'Circles & tangents', 'Parabola, ellipse & hyperbola'],
      },
      {
        chapter: 'Matrices, Determinants and Vectors 3D',
        classLevel: 'Class 12',
        topics: ['Inverse & system of equations', 'Scalar & vector triple products', 'Skew lines & shortest distance'],
      },
      {
        chapter: 'Limits, Continuity and Applications of Derivatives',
        classLevel: 'Class 12',
        topics: ['L-Hospital & standard limits', 'Monotonicity', 'Maxima, minima & tangents'],
      },
      {
        chapter: 'Integrals, Area and Differential Equations',
        classLevel: 'Class 12',
        topics: ['King property of definite integrals', 'Area bounded by curves', 'Linear & variable-separable ODEs'],
      },
    ],
  },
  jee_advanced: {
    Physics: [
      {
        chapter: 'Rigid Body Dynamics & Multi-Concept Mechanics',
        classLevel: 'Class 11',
        topics: ['Angular momentum conservation', 'Impulse collisions with rotation', 'Variable mass & constraints'],
      },
      {
        chapter: 'Fluid Mechanics, Thermal Physics and Waves',
        classLevel: 'Class 11',
        topics: ['Bernoulli & viscosity', 'Polytropic processes & radiation', 'Doppler effect & beats'],
      },
      {
        chapter: 'Electrostatics, Gauss Law & Dielectrics',
        classLevel: 'Class 12',
        topics: ['Symmetric charge distributions', 'Electrostatic pressure', 'Force on dielectric slabs'],
      },
      {
        chapter: 'Electromagnetism, EMI and Circuits',
        classLevel: 'Class 12',
        topics: ['Induced electric fields', 'RC & LR transient circuits', 'Moving conductors in B-field'],
      },
      {
        chapter: 'Wave Optics, Ray Optics and Nuclear Physics',
        classLevel: 'Class 12',
        topics: ['Thin-film interference', 'Prism deviation & combinations', 'Radioactive decay & Q-value'],
      },
    ],
    Chemistry: [
      {
        chapter: 'Quantum Chemistry, Bonding & Chemical Thermodynamics',
        classLevel: 'Class 11',
        topics: ['Radial probability nodes', 'MO diagrams', 'Entropy & reversible work'],
      },
      {
        chapter: 'Ionic Equilibrium & Redox Electrochemistry',
        classLevel: 'Class 11',
        topics: ['Polyprotic acids & titration curves', 'Nernst cells & electrolysis', 'Parallel/consecutive kinetics'],
      },
      {
        chapter: 'Organic Reaction Mechanisms & Stereochemistry',
        classLevel: 'Class 12',
        topics: ['R/S & optical activity', 'Rearrangements & pericyclic trends', 'Multi-step synthesis & named reactions'],
      },
      {
        chapter: 'Coordination Chemistry & Qualitative Inorganic Analysis',
        classLevel: 'Class 12',
        topics: ['CFT & Jahn-Teller distortion', 'Cation/anion salt analysis', 'Metallurgy & silicates'],
      },
    ],
    Mathematics: [
      {
        chapter: 'Algebra: Complex Numbers, Matrices and Probability',
        classLevel: 'Class 11',
        topics: ['Rotation theorem on Argand plane', 'Eigen/adjoint properties', 'Expectation & Bayes trees'],
      },
      {
        chapter: 'Coordinate Geometry: Locus, Circles and Conics',
        classLevel: 'Class 11',
        topics: ['Family of circles & radical axis', 'Focal chords & normals', 'Director circles'],
      },
      {
        chapter: 'Differential Calculus & Functional Equations',
        classLevel: 'Class 12',
        topics: ['Rolle & Lagrange MVT', 'Functional equations', 'Concavity & inflection analysis'],
      },
      {
        chapter: 'Integral Calculus, Differential Equations & 3D Vectors',
        classLevel: 'Class 12',
        topics: ['Leibniz differentiation under integral', 'Reduction formulas', '3D planes & vector geometry'],
      },
    ],
  },
  neet_ug: {
    Physics: [
      {
        chapter: 'Kinematics, Laws of Motion and Work-Energy',
        classLevel: 'Class 11',
        topics: ['Vectors & projectile motion', 'Friction & circular banking', 'Power & vertical circular motion'],
      },
      {
        chapter: 'Rotational Motion, Gravitation & Properties of Matter',
        classLevel: 'Class 11',
        topics: ['Moment of inertia', 'Acceleration due to gravity', 'Bernoulli & surface tension'],
      },
      {
        chapter: 'Thermodynamics, KTG, Oscillations & Waves',
        classLevel: 'Class 11',
        topics: ['Specific heats & adiabatic processes', 'RMS speed', 'Organ pipes & beats'],
      },
      {
        chapter: 'Electrostatics, Current Electricity & Magnetism',
        classLevel: 'Class 12',
        topics: ['Coulomb force & capacitors', 'Ohm law & meter bridge', 'Moving coil galvanometer'],
      },
      {
        chapter: 'Optics, Dual Nature, Atoms & Semiconductors',
        classLevel: 'Class 12',
        topics: ['Ray optics mirrors/lenses', 'YDSE fringes', 'de Broglie wavelength', 'Logic gates & p-n junction'],
      },
    ],
    Chemistry: [
      {
        chapter: 'Mole Concept, Atomic Structure & Periodicity',
        classLevel: 'Class 11',
        topics: ['Molarity & empirical formula', 'Bohr energy levels', 'Ionization enthalpy & electronegativity trends'],
      },
      {
        chapter: 'Chemical Bonding, Thermodynamics & Equilibrium',
        classLevel: 'Class 11',
        topics: ['Hybridization & dipole moment', 'Hess law', 'Buffer solutions & Ksp'],
      },
      {
        chapter: 'Electrochemistry, Solutions & Chemical Kinetics',
        classLevel: 'Class 12',
        topics: ['Raoult law & van-t Hoff factor', 'Kohlrausch law', 'Half-life of first-order reactions'],
      },
      {
        chapter: 'p/d/f Block, Coordination & Organic Biomolecules',
        classLevel: 'Class 12',
        topics: ['IUPAC & isomerism', 'Haloalkanes, alcohols & aldehydes', 'Proteins, vitamins & nucleic acids'],
      },
    ],
    Botany: [
      {
        chapter: 'Biological Classification and Plant Kingdom',
        classLevel: 'Class 11',
        topics: ['Five-kingdom classification', 'Algae, Bryophytes & Pteridophytes', 'Gymnosperms vs Angiosperms'],
      },
      {
        chapter: 'Morphology, Anatomy & Cell: The Unit of Life',
        classLevel: 'Class 11',
        topics: ['Placentation & aestivation', 'Vascular bundles & secondary growth', 'Cell organelles & cell cycle'],
      },
      {
        chapter: 'Photosynthesis and Respiration in Plants',
        classLevel: 'Class 11',
        topics: ['Light reaction & C3/C4 cycles', 'Glycolysis, Krebs cycle & ETS', 'Plant growth regulators'],
      },
      {
        chapter: 'Sexual Reproduction in Flowering Plants',
        classLevel: 'Class 12',
        topics: ['Microsporogenesis & megasporogenesis', 'Double fertilization', 'Apomixis & polyembryony'],
      },
      {
        chapter: 'Molecular Inheritance, Biotechnology & Ecology',
        classLevel: 'Class 12',
        topics: ['DNA replication & lac operon', 'Restriction enzymes & PCR', 'Population interactions & pyramids'],
      },
    ],
    Zoology: [
      {
        chapter: 'Animal Kingdom and Structural Organisation',
        classLevel: 'Class 11',
        topics: ['Chordate vs non-chordate phyla', 'Epithelial & connective tissues', 'Frog anatomy NCERT updates'],
      },
      {
        chapter: 'Biomolecules, Breathing & Body Fluids',
        classLevel: 'Class 11',
        topics: ['Enzyme kinetics', 'Oxygen-haemoglobin dissociation curve', 'Cardiac cycle & ECG'],
      },
      {
        chapter: 'Excretion, Locomotion, Neural & Endocrine Control',
        classLevel: 'Class 11',
        topics: ['Counter-current mechanism', 'Sarcomere contraction', 'Synapse & pituitary hormones'],
      },
      {
        chapter: 'Human Reproduction and Reproductive Health',
        classLevel: 'Class 12',
        topics: ['Spermatogenesis & oogenesis', 'Menstrual cycle hormones', 'Contraception & ART'],
      },
      {
        chapter: 'Genetics, Evolution, Human Health & Immunity',
        classLevel: 'Class 12',
        topics: ['Pedigree analysis', 'Hardy-Weinberg equilibrium', 'Innate vs acquired immunity & ELISA'],
      },
    ],
  },
};

export function getSyllabusChapters(
  examId: ExamId,
  subjects: string[],
  classScope: 'Class 11' | 'Class 12' | 'Class 11 & 12'
): Array<{ subject: string; chapter: string; classLevel: string; topics: string[] }> {
  const bySubject = EXAM_SYLLABUS[examId] ?? {};
  const activeSubjects = subjects.length > 0 ? subjects : Object.keys(bySubject);
  const items: Array<{
    subject: string;
    chapter: string;
    classLevel: string;
    topics: string[];
  }> = [];

  for (const subj of activeSubjects) {
    const list = bySubject[subj] ?? [];
    for (const ch of list) {
      if (classScope === 'Class 11 & 12' || ch.classLevel === classScope) {
        items.push({
          subject: subj,
          chapter: ch.chapter,
          classLevel: ch.classLevel,
          topics: ch.topics,
        });
      }
    }
  }
  return items;
}

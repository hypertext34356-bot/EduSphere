/**
 * Content schema (spec section 67: academic content is DATA, not code).
 *
 * Every lesson, derivation, formula record, question and model answer is a JSON
 * file under  wwwroot/physics/...  described by the types below. Changing the
 * wording of a lesson never touches the physics core.
 *
 * RICH TEXT: every `md` / text string may use
 *    **bold**   *italic*   `code`   $inline LaTeX$   $$display LaTeX$$
 *    "\n\n" starts a new paragraph;  lines starting "- " form a bullet list.
 * A literal dollar sign must be written \$ .
 */

export type CurriculumStatus = "prerequisite" | "core" | "extension" | "not-verified";
export type LessonKind = "prerequisite" | "core" | "extension";

// ---------------------------------------------------------------- lessons --

/** What the lab should emphasise while a lesson is on screen. */
export type LabHighlight =
  | "components" | "apex" | "range" | "time-of-flight" | "max-height"
  | "velocity" | "acceleration" | "trajectory" | "projections" | "strobe";

/** A starting configuration for the virtual lab (all fields optional). */
export interface LabPreset {
  speed?: number;
  angleDegrees?: number;
  height?: number;
  gravity?: number;
  model?: "ideal" | "linear-drag" | "quadratic-drag";
  highlight?: LabHighlight[];
}

export type Block =
  | { type: "text"; md: string }
  | { type: "heading"; text: string }
  | { type: "definition"; term: string; md: string }
  | { type: "equation"; tex: string; caption?: string; boxed?: boolean }
  | { type: "list"; items: string[]; ordered?: boolean }
  | { type: "table"; header: string[]; rows: string[][]; caption?: string }
  | {
      type: "example";
      title: string;
      given?: string[];
      steps: { md?: string; tex?: string }[];
      answer?: string;
    }
  | { type: "misconception"; wrong: string; right: string }
  | { type: "callout"; tone: "note" | "warning" | "limit" | "exam"; md: string }
  /** Embeds a button that opens the lab with a preset or a named experiment. */
  | { type: "simulation"; caption: string; experiment?: string; preset?: LabPreset }
  /** Embeds a prerequisite activity (see learn/activities). */
  | { type: "activity"; id: string; caption?: string }
  | { type: "formula"; id: string }
  | { type: "derivation"; id: string };

export interface LessonDoc {
  /** "P01".."P12", "L14".."L28", "L30".."L33". File name = id + ".json". */
  id: string;
  title: string;
  kind: LessonKind;
  /** Section of the academic specification, e.g. "§18". */
  specSection: string;
  syllabus: CurriculumStatus;
  summary: string;
  objectives: string[];
  /** Lesson ids that should be understood first. */
  requires?: string[];
  blocks: Block[];
  /** Experiment ids (E01...) that illustrate this lesson. */
  experiments?: string[];
  derivations?: string[];
  /** Question ids for the short check at the end of the lesson. */
  checkQuestionIds?: string[];
  /** Activity id mounted by the lesson viewer (see learn/activities). */
  activity?: string;
  estimatedMinutes?: number;
}

// ------------------------------------------------------------ derivations --

export interface DerivationStep {
  /** WHY this step is taken - spec section 65: every derivation explains the reasoning. */
  reason: string;
  tex: string;
  note?: string;
  /** Optional lab highlight to show while this step is open. */
  highlight?: LabHighlight;
}

export interface DerivationDoc {
  /** "D18" etc. File name = id + ".json". */
  id: string;
  title: string;
  question: string;
  specSection: string;
  given: string[];
  assumptions: string[];
  steps: DerivationStep[];
  result: { tex: string; units: string; meaning: string };
  /** Formula record produced (F07, ...). */
  formulaId?: string;
  validity: string[];
  examTips?: string[];
}

// ---------------------------------------------------------------- formulas --

export interface FormulaVariable {
  /** LaTeX symbol, e.g. "u" or "\\theta". */
  symbol: string;
  meaning: string;
  unit: string;
}

/** Spec: "Every formula has assumptions and units." Evaluators live in core/formulaEngine.ts. */
export interface FormulaRecord {
  /** F01..F21, X01..X13: must equal an evaluator id in core/formulaEngine.ts. */
  id: string;
  name: string;
  tex: string;
  meaning: string;
  siUnit: string;
  variables: FormulaVariable[];
  conditions: string[];
  limitation: string;
  simulationLink: string;
  level: "core" | "extension";
  derivationId?: string;
}

// --------------------------------------------------------------- questions --

export type QuestionType =
  | "mcq" | "very-short" | "short" | "long" | "numerical" | "derivation" | "diagram" | "graph";
export type CognitiveLevel = "remembering" | "understanding" | "applying" | "higher-ability";
export type Difficulty = "basic" | "intermediate" | "advanced";

export interface MarkingCriterion {
  criterion: string;
  marks?: number;
  feedback: string;
}

/** Wrong answers that reveal a specific mistake (spec section 59). */
export interface NumericErrorModel {
  id: string;
  kind: "input" | "conceptual" | "algebraic" | "unit" | "rounding" | "sign";
  /** What the student did wrong, in words. */
  description: string;
  /** The (wrong) number this mistake produces. */
  value: number;
  feedback: string;
}

export interface NumericSpec {
  given: { symbol: string; value: number; unit: string }[];
  find: string;
  /** Correct value expressed in `unit`. */
  answer: number;
  unit: string;
  /** Accepted relative error, e.g. 0.01 = 1 %. */
  relTolerance: number;
  /** Significant figures the final answer should carry. */
  sigFigs: number;
  /** Formulas the solution uses (ids from the formula catalogue). */
  formulaIds: string[];
  /** Other units that are acceptable, with their factor to `unit`. */
  acceptedUnits?: { unit: string; factor: number }[];
  errorModels?: NumericErrorModel[];
  /** If set, the test-suite recomputes `answer` from the solver. */
  solver?: {
    kind: "ideal";
    speed: number;
    angleDegrees: number;
    height?: number;
    gravity?: number;
    quantity:
      | "flightTime" | "maxHeight" | "range" | "apexTime" | "impactSpeed" | "impactAngle"
      | "vxAtT" | "vyAtT" | "xAtT" | "yAtT" | "speedAtT";
    atTime?: number;
  };
}

/** One idea a good conceptual answer should contain (spec section 60: equivalent wording is fine). */
export interface ConceptItem {
  id: string;
  label: string;
  weight?: number;
  /** Phrases or short regex fragments, any of which shows the idea (case-insensitive). */
  anyOf: string[];
  /** Feedback shown when this idea is missing. */
  missingFeedback: string;
}

export interface Misconception {
  /** Regex fragment that signals the wrong idea in a written answer. */
  pattern: string;
  feedback: string;
}

export interface PhysicsQuestion {
  id: string;
  topicId: string;
  type: QuestionType;
  cognitiveLevel: CognitiveLevel;
  question: string;
  marks: number;
  /** "practice-rubric" or "paper:<paperId>". Never guessed from question length (spec 57). */
  marksSource: string;
  timeEstimateSeconds: number;
  prerequisites: string[];
  expectedAnswer?: string;
  solutionSteps?: string[];
  diagramRequired: boolean;
  markingCriteria: MarkingCriterion[];
  difficulty: Difficulty;
  syllabusStatus: "core" | "extension" | "not-verified";

  // ---- extensions used by the answer engine -------------------------------
  /** Diagnostic skill bucket, e.g. "free-fall". */
  skill?: string;
  /** A wrong answer here triggers revision even when the overall score is high. */
  critical?: boolean;
  tags?: string[];
  options?: { id: string; text: string }[];
  correctOptionId?: string;
  /** Why each wrong option is wrong / which misconception it reveals. */
  optionFeedback?: Record<string, string>;
  numeric?: NumericSpec;
  concepts?: ConceptItem[];
  misconceptions?: Misconception[];
  /** For "derivation" questions: the student arranges these steps. */
  derivationOrder?: {
    steps: { id: string; tex: string; reason: string }[];
    distractors: { id: string; tex: string; why: string }[];
  };
  /** For "graph" questions: choose the correct graph among presets. */
  graphOptions?: { id: string; preset: GraphPreset; caption: string }[];
  correctGraphId?: string;
  /** Show a simulation scene next to the question. */
  context?: { preset?: LabPreset };
}

export type GraphPreset =
  | "line-flat" | "line-zero" | "line-up" | "line-down" | "line-neg-const"
  | "parabola-down" | "parabola-up" | "arch-speed" | "v-shape-speed" | "trajectory-parabola";

// ------------------------------------------------------------ model answers --

export interface ModelAnswerSection {
  /** "Given", "To find", "Formula", "Substitution", "Calculation", "Final answer",
   *  "Definition", "Explanation", "Diagram", "Result", "Units and interpretation"... */
  label: string;
  md?: string;
  tex?: string;
}

export interface ModelAnswer {
  /** "MA01".."MA08". */
  id: string;
  title: string;
  question: string;
  type: QuestionType;
  marks: number;
  marksSource: string;
  sections: ModelAnswerSection[];
  keyPoints: string[];
  commonMistakes: string[];
  diagram?: { kind: "trajectory" | "components" | "free-body" | "graph"; caption: string };
  /** The tests recompute these numbers with the solver (spec 65: every model answer verified). */
  verify?: {
    experiment: { speed: number; angleDegrees: number; height?: number; gravity?: number };
    expect: Partial<Record<"flightTime" | "maxHeight" | "range" | "apexTime" | "impactSpeed", number>>;
    sigFigs: number;
  };
  relatedQuestionIds?: string[];
  /** Always: "teaching example, not an official NEB marking scheme". */
  disclaimer: string;
}

// ----------------------------------------------------------------- rubrics --

export interface RubricCriterion {
  id: string;
  label: string;
  description: string;
  /** Relative weight; the engine normalises. */
  weight: number;
}

export interface Rubric {
  id: string;
  type: "derivation" | "numerical" | "conceptual" | "graph" | "definition" | "explanation";
  name: string;
  version: string;
  /** "instructional" until a teacher replaces it with official criteria (spec 58). */
  status: "instructional" | "official";
  criteria: RubricCriterion[];
}

// ------------------------------------------------------------ examination --

/** Versioned grid (spec 54: "load the correct grid version rather than hardcode"). */
export interface ExamGrid {
  id: string;
  version: string;
  board: "NEB";
  grade: number;
  subject: string;
  source: { title: string; url: string; note: string };
  durationMinutes: number;
  totalMarks: number;
  mechanicsMarks?: number;
  sections: { type: "mcq" | "short" | "long"; count: number; marksEach: number; label: string }[];
  disclaimer: string;
}

export interface ExamPaper {
  id: string;
  title: string;
  gridId: string;
  /** Question ids in order. */
  questionIds: string[];
  durationMinutes: number;
  /** Whole-paper figures are NOT chapter weightage. */
  note: string;
}

// ------------------------------------------------------------- diagnostic --

export interface DiagnosticSpec {
  id: string;
  title: string;
  version: string;
  /** Skill buckets from the readiness table in spec lesson P12. */
  skills: { id: string; label: string; lessonId: string; count: number }[];
  /** 30 question ids. */
  questionIds: string[];
  /** Platform-defined instructional thresholds, not NEB grading (spec P12). */
  thresholds: { ready: number; targeted: number };
  note: string;
}

// --------------------------------------------------------------- metadata --

export interface ChapterMetadata {
  id: string;
  title: string;
  grade: number;
  stream: string;
  specVersion: string;
  specDocumentId: string;
  /** Ordered ids. */
  prerequisiteLessons: string[];
  coreLessons: string[];
  extensionLessons: string[];
  derivations: string[];
  files: {
    formulas: string;
    questionBank: string;
    diagnostic: string;
    modelAnswers: string[];
    rubrics: string;
    examGrid: string;
    papers: string;
    classification: string;
  };
  curriculumNote: string;
}

export interface CurriculumClassification {
  version: string;
  retrieved: string;
  sources: { title: string; url: string }[];
  topics: { lessonId: string; status: CurriculumStatus; note: string }[];
  disclaimer: string;
}

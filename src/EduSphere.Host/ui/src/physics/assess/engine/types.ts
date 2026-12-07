import type { PhysicsQuestion } from "../../content/schema.js";

/** What a student submitted for one question. */
export type Answer =
  | { kind: "mcq"; optionId?: string }
  | { kind: "numeric"; value: string; unit?: string; working?: string }
  | { kind: "text"; text: string }
  | { kind: "order"; stepIds: string[] }
  | { kind: "graph"; graphId?: string };

export interface MarkResult {
  questionId: string;
  marks: number;
  maxMarks: number;
  /** true = full marks, "partial" = some, false = none. */
  correct: boolean | "partial";
  feedback: string[];
  /** Matched NumericErrorModel id, if the wrong answer reveals a known mistake. */
  errorModelId?: string;
  /** Misconception feedback texts triggered by a written answer. */
  misconceptions: string[];
  /** Concept ids found / missing (conceptual answers). */
  conceptsFound?: string[];
  conceptsMissing?: string[];
  /** false when nothing could be marked automatically (blank, or needs a teacher). */
  autoMarked: boolean;
  /** Written and working-based answers are only indicative until a teacher reviews them (spec 58-60). */
  needsReview: boolean;
  answered: boolean;
}

export type QuestionLookup = (id: string) => PhysicsQuestion | undefined;

/** Rounds to the nearest half mark. */
export const roundHalf = (x: number): number => Math.round(x * 2) / 2;

import type { MarkResult } from "./types.js";
import type { SessionResult } from "./exam.js";

/** A teacher's decision on one answer (spec: teacher review supports the automated score). */
export interface TeacherReview {
  questionId: string;
  marks: number;
  comment: string;
  rubricId?: string;
  levels?: Record<string, number>;
  reviewer?: string;
  at: number;
}

export interface ReviewedResult extends SessionResult {
  /** Total after teacher overrides. */
  finalTotal: number;
  reviewed: string[];
  pendingReview: string[];
}

/** Applies teacher marks (clamped to 0..max) over automatic ones. */
export function applyReviews(res: SessionResult, reviews: TeacherReview[]): ReviewedResult {
  const byId = new Map(reviews.map(r => [r.questionId, r]));
  let finalTotal = 0;
  const reviewed: string[] = [], pending: string[] = [];
  for (const m of res.results) {
    const r = byId.get(m.questionId);
    if (r) { finalTotal += Math.max(0, Math.min(m.maxMarks, r.marks)); reviewed.push(m.questionId); }
    else {
      finalTotal += m.marks;
      if (m.needsReview && m.answered) pending.push(m.questionId);
    }
  }
  return { ...res, finalTotal, reviewed, pendingReview: pending };
}

export const effectiveMarks = (m: MarkResult, r?: TeacherReview): number =>
  r ? Math.max(0, Math.min(m.maxMarks, r.marks)) : m.marks;

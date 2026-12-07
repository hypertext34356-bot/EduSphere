import type { DiagnosticSpec, PhysicsQuestion } from "../../content/schema.js";
import type { MarkResult, QuestionLookup } from "./types.js";

export interface Bucket { key: string; got: number; max: number; pct: number; count: number }

function bucketise(items: { key: string; got: number; max: number }[]): Bucket[] {
  const m = new Map<string, Bucket>();
  for (const i of items) {
    const b = m.get(i.key) ?? { key: i.key, got: 0, max: 0, pct: 0, count: 0 };
    b.got += i.got; b.max += i.max; b.count++;
    m.set(i.key, b);
  }
  return [...m.values()].map(b => ({ ...b, pct: b.max ? (100 * b.got) / b.max : 0 })).sort((a, b) => a.pct - b.pct);
}

export interface PerformanceReport {
  total: number; maxTotal: number; percent: number;
  byTopic: Bucket[]; byLevel: Bucket[]; byDifficulty: Bucket[]; byType: Bucket[];
  /** Feedback texts for misconceptions and known numeric mistakes, most frequent first. */
  misconceptions: { text: string; count: number }[];
  /** Lesson / prerequisite ids to revisit, weakest first. */
  revisit: string[];
  slowQuestions: { id: string; spent: number; estimate: number }[];
  unanswered: string[];
}

export function buildReport(
  results: MarkResult[], lookup: QuestionLookup, spent: Record<string, number> = {}
): PerformanceReport {
  const rows = results.flatMap(r => { const q = lookup(r.questionId); return q ? [{ r, q }] : []; });
  const mk = (f: (q: PhysicsQuestion) => string) =>
    bucketise(rows.map(({ r, q }) => ({ key: f(q), got: r.marks, max: r.maxMarks })));
  const total = rows.reduce((s, x) => s + x.r.marks, 0);
  const maxTotal = rows.reduce((s, x) => s + x.r.maxMarks, 0);

  const miscCount = new Map<string, number>();
  for (const { r } of rows) for (const t of r.misconceptions) miscCount.set(t, (miscCount.get(t) ?? 0) + 1);

  const weakLessons = new Map<string, number>();
  for (const { r, q } of rows) {
    const lost = r.maxMarks - r.marks;
    if (lost <= 0) continue;
    for (const p of q.prerequisites) weakLessons.set(p, (weakLessons.get(p) ?? 0) + lost);
  }

  return {
    total, maxTotal, percent: maxTotal ? (100 * total) / maxTotal : 0,
    byTopic: mk(q => q.topicId), byLevel: mk(q => q.cognitiveLevel),
    byDifficulty: mk(q => q.difficulty), byType: mk(q => q.type),
    misconceptions: [...miscCount].map(([text, count]) => ({ text, count })).sort((a, b) => b.count - a.count),
    revisit: [...weakLessons].sort((a, b) => b[1] - a[1]).map(x => x[0]),
    slowQuestions: rows
      .filter(({ q }) => (spent[q.id] ?? 0) > q.timeEstimateSeconds * 1.5)
      .map(({ q }) => ({ id: q.id, spent: spent[q.id], estimate: q.timeEstimateSeconds })),
    unanswered: rows.filter(x => !x.r.answered).map(x => x.q.id)
  };
}

// ---------------------------------------------------------------- diagnostic --

export type Readiness = "ready" | "targeted" | "foundation";

export interface SkillOutcome {
  skill: string; label: string; lessonId: string;
  got: number; max: number; fraction: number; status: Readiness; criticalMissed: boolean;
}

export interface DiagnosticOutcome {
  skills: SkillOutcome[];
  overall: Readiness;
  /** Lessons to study first, weakest skill first. */
  plan: string[];
  fraction: number;
}

const asFraction = (x: number) => (x > 1 ? x / 100 : x);

/**
 * Readiness per skill (spec P12). Thresholds are platform-defined instructional
 * values, NOT NEB grading. A missed critical question forces revision of its
 * skill even when the percentage is high.
 */
export function scoreDiagnostic(spec: DiagnosticSpec, results: MarkResult[], lookup: QuestionLookup): DiagnosticOutcome {
  const ready = asFraction(spec.thresholds.ready), targeted = asFraction(spec.thresholds.targeted);
  const skills: SkillOutcome[] = spec.skills.map(s => ({
    skill: s.id, label: s.label, lessonId: s.lessonId, got: 0, max: 0, fraction: 0, status: "ready", criticalMissed: false
  }));
  const bySkill = new Map(skills.map(s => [s.skill, s]));
  for (const r of results) {
    const q = lookup(r.questionId);
    const s = q?.skill ? bySkill.get(q.skill) : undefined;
    if (!q || !s) continue;
    s.got += r.marks; s.max += r.maxMarks;
    if (q.critical && r.marks < r.maxMarks) s.criticalMissed = true;
  }
  for (const s of skills) {
    s.fraction = s.max ? s.got / s.max : 0;
    s.status = s.fraction >= ready && !s.criticalMissed ? "ready" : s.fraction >= targeted ? "targeted" : "foundation";
    if (s.criticalMissed && s.status === "ready") s.status = "targeted";
  }
  const anyFoundation = skills.some(s => s.status === "foundation");
  const anyTargeted = skills.some(s => s.status === "targeted");
  const tot = skills.reduce((a, s) => a + s.max, 0);
  return {
    skills,
    overall: anyFoundation ? "foundation" : anyTargeted ? "targeted" : "ready",
    plan: skills.filter(s => s.status !== "ready").sort((a, b) => a.fraction - b.fraction).map(s => s.lessonId),
    fraction: tot ? skills.reduce((a, s) => a + s.got, 0) / tot : 0
  };
}

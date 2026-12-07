import type { ExamGrid, ExamPaper, PhysicsQuestion } from "../../content/schema.js";
import { markAnswer } from "./marking.js";
import type { Answer, MarkResult, QuestionLookup } from "./types.js";

// ------------------------------------------------- versioned-grid assembly --

export type SectionType = ExamGrid["sections"][number]["type"];

/** Which grid section a question belongs to: MCQs by type, others by their marks. */
export function sectionOf(q: PhysicsQuestion, grid: ExamGrid): SectionType | undefined {
  if (q.type === "mcq") return grid.sections.some(s => s.type === "mcq") ? "mcq" : undefined;
  return grid.sections.find(s => s.type !== "mcq" && s.marksEach === q.marks)?.type;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface AssembleOptions {
  seed?: number;
  /** Only these topics (empty = all). */
  topics?: string[];
  /** Include extension / not-verified questions? Default false (core only). */
  includeExtensions?: boolean;
  id?: string;
  title?: string;
}

export interface Assembled { paper: ExamPaper; shortfalls: string[] }

/**
 * Builds a paper that follows the grid: for each section, `count` questions with
 * `marksEach` marks. The grid is a parameter, never hard-coded (spec 54).
 * Sections are filled with distinct questions; any shortfall is reported, not hidden.
 */
export function assemblePaper(grid: ExamGrid, bank: PhysicsQuestion[], opt: AssembleOptions = {}): Assembled {
  const rnd = mulberry32(opt.seed ?? 1);
  const pool = bank.filter(q =>
    (opt.includeExtensions || q.syllabusStatus === "core") &&
    (!opt.topics?.length || opt.topics.includes(q.topicId)));
  const used = new Set<string>();
  const ids: string[] = [];
  const shortfalls: string[] = [];

  for (const s of grid.sections) {
    const candidates = pool.filter(q => !used.has(q.id) && sectionOf(q, grid) === s.type && (s.type === "mcq" || q.marks === s.marksEach));
    // Fisher-Yates with the seeded generator
    for (let i = candidates.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
    }
    // mix cognitive levels: stable-sort so each level appears before repeats
    const byLevel = new Map<string, PhysicsQuestion[]>();
    for (const q of candidates) (byLevel.get(q.cognitiveLevel) ?? byLevel.set(q.cognitiveLevel, []).get(q.cognitiveLevel)!).push(q);
    const mixed: PhysicsQuestion[] = [];
    while (mixed.length < candidates.length) for (const list of byLevel.values()) { const q = list.shift(); if (q) mixed.push(q); }
    const chosen = mixed.slice(0, s.count);
    chosen.forEach(q => { used.add(q.id); ids.push(q.id); });
    if (chosen.length < s.count) shortfalls.push(`${s.label}: needed ${s.count}, found ${chosen.length}`);
  }
  return {
    paper: {
      id: opt.id ?? `generated-${grid.id}-${opt.seed ?? 1}`,
      title: opt.title ?? "Generated practice paper",
      gridId: grid.id,
      questionIds: ids,
      durationMinutes: grid.durationMinutes,
      note: "Generated from the question bank to follow the grid. Whole-paper figures are not chapter weightage."
    },
    shortfalls
  };
}

/** Checks a paper against a grid: counts per section, total marks, duplicates, unknown ids. */
export function validatePaper(grid: ExamGrid, paper: ExamPaper, lookup: QuestionLookup): string[] {
  const issues: string[] = [];
  if (paper.gridId !== grid.id) issues.push(`Paper uses grid "${paper.gridId}" but "${grid.id}" was supplied.`);
  const seen = new Set<string>();
  const counts = new Map<SectionType, number>();
  let total = 0;
  for (const id of paper.questionIds) {
    if (seen.has(id)) issues.push(`Question ${id} appears twice.`);
    seen.add(id);
    const q = lookup(id);
    if (!q) { issues.push(`Unknown question ${id}.`); continue; }
    total += q.marks;
    const sec = sectionOf(q, grid);
    if (!sec) issues.push(`${id} (${q.marks} marks, ${q.type}) fits no section of the grid.`);
    else counts.set(sec, (counts.get(sec) ?? 0) + 1);
  }
  const expected = new Map<SectionType, number>();
  for (const s of grid.sections) expected.set(s.type, (expected.get(s.type) ?? 0) + s.count);
  for (const [t, n] of expected) if ((counts.get(t) ?? 0) !== n) issues.push(`Section "${t}" has ${counts.get(t) ?? 0} questions, grid expects ${n}.`);
  const gridTotal = grid.sections.reduce((s, x) => s + x.count * x.marksEach, 0);
  if (gridTotal !== grid.totalMarks) issues.push(`Grid sections add to ${gridTotal}, not ${grid.totalMarks}.`);
  if (total !== grid.totalMarks) issues.push(`Paper marks add to ${total}, grid total is ${grid.totalMarks}.`);
  return issues;
}

// ------------------------------------------------------------ timed session --

export interface ExamSession {
  paperId: string;
  questionIds: string[];
  startedAt: number;
  durationMs: number;
  answers: Record<string, Answer>;
  flagged: string[];
  /** Seconds spent on each question (updated by the UI on navigation). */
  spent: Record<string, number>;
  submittedAt?: number;
}

export function startSession(paper: ExamPaper, now: number, durationMinutes = paper.durationMinutes): ExamSession {
  return {
    paperId: paper.id, questionIds: [...paper.questionIds], startedAt: now,
    durationMs: durationMinutes * 60_000, answers: {}, flagged: [], spent: {}
  };
}

export const remainingMs = (s: ExamSession, now: number): number =>
  Math.max(0, s.startedAt + s.durationMs - (s.submittedAt ?? now));
export const isExpired = (s: ExamSession, now: number): boolean => remainingMs(s, now) <= 0;

export function setAnswer(s: ExamSession, qid: string, a: Answer, now: number): ExamSession {
  if (s.submittedAt !== undefined || isExpired(s, now)) return s; // locked
  return { ...s, answers: { ...s.answers, [qid]: a } };
}

export function toggleFlag(s: ExamSession, qid: string): ExamSession {
  return { ...s, flagged: s.flagged.includes(qid) ? s.flagged.filter(x => x !== qid) : [...s.flagged, qid] };
}

export function addTime(s: ExamSession, qid: string, seconds: number): ExamSession {
  return { ...s, spent: { ...s.spent, [qid]: (s.spent[qid] ?? 0) + Math.max(0, seconds) } };
}

/** mm:ss or h:mm:ss. */
export function formatClock(ms: number): string {
  const t = Math.ceil(ms / 1000);
  const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), sec = t % 60;
  const p = (n: number) => String(n).padStart(2, "0");
  return h ? `${h}:${p(m)}:${p(sec)}` : `${p(m)}:${p(sec)}`;
}

export interface SessionResult {
  paperId: string;
  results: MarkResult[];
  total: number;
  maxTotal: number;
  unanswered: string[];
  timeTakenSeconds: number;
  autoSubmitted: boolean;
}

export function finishSession(s: ExamSession, lookup: QuestionLookup, now: number): SessionResult {
  const results: MarkResult[] = [];
  for (const id of s.questionIds) {
    const q = lookup(id);
    if (q) results.push(markAnswer(q, s.answers[id]));
  }
  return {
    paperId: s.paperId, results,
    total: results.reduce((x, r) => x + r.marks, 0),
    maxTotal: results.reduce((x, r) => x + r.maxMarks, 0),
    unanswered: results.filter(r => !r.answered).map(r => r.questionId),
    timeTakenSeconds: Math.round((Math.min(now, s.startedAt + s.durationMs) - s.startedAt) / 1000),
    autoSubmitted: isExpired(s, now) && s.submittedAt === undefined
  };
}

import { countSigFigs } from "../../core/sigfig.js";
import type { PhysicsQuestion } from "../../content/schema.js";
import { roundHalf, type Answer, type MarkResult } from "./types.js";

function base(q: PhysicsQuestion, answered: boolean): MarkResult {
  return {
    questionId: q.id, marks: 0, maxMarks: q.marks, correct: false, feedback: [], misconceptions: [],
    autoMarked: true, needsReview: false, answered
  };
}

// ---------------------------------------------------------------- numbers --

/** Parses "35.3", "-4.9", "3.53e1", "3.53 x 10^1", "3.53×10¹" (basic), "1,200". */
export function parseNumber(text: string): number | null {
  const t = text.trim().replace(/,/g, "").replace(/−/g, "-");
  const sci = /^([+-]?\d*\.?\d+)\s*(?:[x×*]\s*10\s*\^?\s*\{?([+-]?\d+)\}?)$/i.exec(t);
  if (sci) return Number(sci[1]) * Math.pow(10, Number(sci[2]));
  if (!/^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(t)) return null;
  const v = Number(t);
  return Number.isFinite(v) ? v : null;
}

/** Normalises a unit string so "m s^-1", "m/s", "ms-1" and "metres per second" agree. */
export function normaliseUnit(unit: string): string {
  let u = unit.trim().toLowerCase().replace(/[\s*·.^]/g, "");
  u = u.replace(/meterspersecond|metrespersecond/g, "m/s").replace(/meters|metres|meter|metre/g, "m");
  u = u.replace(/seconds|second|sec/g, "s").replace(/degrees|degree|°|deg/g, "deg");
  u = u.replace(/m\/s²|m\/s2/g, "m/s2").replace(/ms-1|ms⁻¹|m\/s1/g, "m/s").replace(/ms-2|ms⁻²|ms\^-2/g, "m/s2");
  u = u.replace(/s-1/g, "/s").replace(/radians|radian/g, "rad");
  return u;
}

const near = (a: number, b: number, rel: number): boolean =>
  Math.abs(a - b) <= rel * Math.max(Math.abs(b), 1e-12);

export function markNumeric(q: PhysicsQuestion, a: Extract<Answer, { kind: "numeric" }>): MarkResult {
  const r = base(q, a.value.trim() !== "");
  const spec = q.numeric;
  if (!spec) { r.autoMarked = false; r.needsReview = true; r.feedback.push("This question has no numeric key; a teacher must mark it."); return r; }
  if (!r.answered) { r.feedback.push("No answer given."); return r; }

  const value = parseNumber(a.value);
  if (value === null) { r.feedback.push("Write the answer as a number, e.g. 35.3 or 3.53e1."); return r; }

  // Convert an accepted alternative unit to the main unit.
  const typed = a.unit ? normaliseUnit(a.unit) : "";
  const main = normaliseUnit(spec.unit);
  let v = value;
  let unitOk = typed === main || (main === "" && typed === "");
  if (!unitOk) {
    const alt = spec.acceptedUnits?.find(x => normaliseUnit(x.unit) === typed);
    if (alt) { v = value * alt.factor; unitOk = true; }
  }

  const tol = Math.max(spec.relTolerance, 1e-6);
  const valueOk = near(v, spec.answer, tol) || (spec.answer === 0 && Math.abs(v) < 1e-9);

  // Fractions of the marks: value 80 %, unit 10 %, significant figures 10 % (1-mark questions: value only).
  const fracUnit = q.marks >= 2 ? 0.1 : 0;
  const fracSig = q.marks >= 2 ? 0.1 : 0;
  r.needsReview = false; // a numeric key is exact; working is not marked automatically

  if (valueOk) {
    let frac = 1;
    if (!unitOk) {
      frac -= fracUnit;
      r.feedback.push(typed ? `Unit "${a.unit}" is not correct; expected ${spec.unit}.` : `Unit missing; expected ${spec.unit}.`);
      if (!fracUnit) { r.marks = 0; r.feedback.push("For a 1-mark question the unit is part of the answer."); r.correct = false; return r; }
    }
    const sf = countSigFigs(a.value.replace(/[x×*].*$/i, "").replace(/e[+-]?\d+$/i, ""));
    if (sf > 0 && Math.abs(sf - spec.sigFigs) > 1) {
      frac -= fracSig;
      r.feedback.push(`Give the answer to ${spec.sigFigs} significant figures (you wrote ${sf}).`);
    }
    r.marks = roundHalf(q.marks * frac);
    r.correct = r.marks >= q.marks ? true : "partial";
    if (r.correct === true) r.feedback.push("Correct.");
    return r;
  }

  // Wrong value: does it reveal a known mistake?
  const model = spec.errorModels?.find(m => near(v, m.value, Math.max(tol, 0.005)));
  if (model) {
    r.errorModelId = model.id;
    r.feedback.push(model.feedback);
  } else if (near(Math.abs(v), Math.abs(spec.answer), tol)) {
    r.errorModelId = "sign";
    r.feedback.push("The size is right but the sign is not: check your sign convention (upward positive).");
  } else if (spec.answer !== 0 && (near(v, spec.answer * 2, 0.02) || near(v, spec.answer / 2, 0.02))) {
    r.feedback.push("Off by a factor of 2: check the formula (is a 2 missing, or is one too many?).");
  } else {
    r.feedback.push(`Not correct. The expected answer is about ${spec.answer} ${spec.unit}.`);
  }
  r.marks = q.marks >= 3 && model ? 0.5 * Math.min(1, q.marks / 4) : 0;
  if (r.marks > 0) r.correct = "partial";
  r.needsReview = q.marks >= 3; // method marks are for a teacher
  return r;
}

// ------------------------------------------------------------------- mcq --

export function markMcq(q: PhysicsQuestion, a: Extract<Answer, { kind: "mcq" }>): MarkResult {
  const r = base(q, !!a.optionId);
  if (!a.optionId) { r.feedback.push("No option chosen."); return r; }
  if (a.optionId === q.correctOptionId) { r.marks = q.marks; r.correct = true; r.feedback.push("Correct."); return r; }
  r.feedback.push(q.optionFeedback?.[a.optionId] ?? "Not correct.");
  return r;
}

export function markGraph(q: PhysicsQuestion, a: Extract<Answer, { kind: "graph" }>): MarkResult {
  const r = base(q, !!a.graphId);
  if (!a.graphId) { r.feedback.push("No graph chosen."); return r; }
  if (a.graphId === q.correctGraphId) { r.marks = q.marks; r.correct = true; r.feedback.push("Correct."); }
  else r.feedback.push("That graph does not match the motion. Think about which quantity is constant and which changes.");
  return r;
}

// --------------------------------------------------------------- concepts --

function matches(text: string, pattern: string): boolean {
  try { return new RegExp(pattern, "i").test(text); }
  catch { return text.toLowerCase().includes(pattern.toLowerCase()); }
}

export function markConcepts(q: PhysicsQuestion, a: Extract<Answer, { kind: "text" }>): MarkResult {
  const text = a.text.trim();
  const r = base(q, text.length > 0);
  r.needsReview = true; // keyword matching is indicative only (spec 60)
  if (!text) { r.feedback.push("No answer given."); return r; }
  for (const m of q.misconceptions ?? []) {
    if (matches(text, m.pattern)) r.misconceptions.push(m.feedback);
  }
  const items = q.concepts ?? [];
  if (!items.length) { r.autoMarked = false; r.feedback.push("Marked by a teacher."); return r; }
  const total = items.reduce((s, c) => s + (c.weight ?? 1), 0);
  let got = 0;
  r.conceptsFound = []; r.conceptsMissing = [];
  for (const c of items) {
    if (c.anyOf.some(p => matches(text, p))) { got += c.weight ?? 1; r.conceptsFound.push(c.id); }
    else { r.conceptsMissing.push(c.id); r.feedback.push(c.missingFeedback); }
  }
  r.marks = Math.min(q.marks, roundHalf((got / total) * q.marks));
  // a recognised misconception caps the credit below full marks
  if (r.misconceptions.length && r.marks >= q.marks) r.marks = Math.max(0, q.marks - 0.5);
  r.correct = r.marks >= q.marks ? true : r.marks > 0 ? "partial" : false;
  r.feedback.unshift(...r.misconceptions);
  if (r.correct === true) r.feedback.push("All the key ideas are present.");
  return r;
}

// -------------------------------------------------------- derivation order --

/** Length of the longest common subsequence of two id lists. */
export function lcsLength(a: string[], b: string[]): number {
  const dp = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      dp[i][j] = a[i - 1] === b[j - 1] ? dp[i - 1][j - 1] + 1 : Math.max(dp[i - 1][j], dp[i][j - 1]);
  return dp[a.length][b.length];
}

export function markOrder(q: PhysicsQuestion, a: Extract<Answer, { kind: "order" }>): MarkResult {
  const r = base(q, a.stepIds.length > 0);
  const d = q.derivationOrder;
  if (!d) { r.autoMarked = false; r.needsReview = true; return r; }
  if (!r.answered) { r.feedback.push("No steps arranged."); return r; }
  const correct = d.steps.map(s => s.id);
  const distractorIds = new Set(d.distractors.map(x => x.id));
  const usedDistractors = a.stepIds.filter(id => distractorIds.has(id));
  const real = a.stepIds.filter(id => !distractorIds.has(id));
  const score = Math.max(0, lcsLength(correct, real) - usedDistractors.length) / correct.length;
  r.marks = Math.min(q.marks, roundHalf(score * q.marks));
  r.correct = r.marks >= q.marks ? true : r.marks > 0 ? "partial" : false;
  for (const id of usedDistractors) {
    const dd = d.distractors.find(x => x.id === id);
    if (dd) r.feedback.push(`A step that does not belong: ${dd.why}`);
  }
  const firstWrong = correct.findIndex((id, i) => real[i] !== id);
  if (firstWrong >= 0 && r.correct !== true) {
    r.feedback.push(`Step ${firstWrong + 1} should be: ${d.steps[firstWrong].reason}`);
  } else if (r.correct === true) r.feedback.push("The derivation is in the right order.");
  return r;
}

// ------------------------------------------------------------------- main --

/** Marks one answer. Unanswered questions score 0 and are flagged `answered: false`. */
export function markAnswer(q: PhysicsQuestion, a: Answer | undefined): MarkResult {
  if (!a) { const r = base(q, false); r.feedback.push("Not attempted."); r.needsReview = false; return r; }
  switch (a.kind) {
    case "mcq": return markMcq(q, a);
    case "numeric": return markNumeric(q, a);
    case "graph": return markGraph(q, a);
    case "order": return markOrder(q, a);
    case "text": return markConcepts(q, a);
  }
}

/** Which answer widget a question needs. */
export function answerKind(q: PhysicsQuestion): Answer["kind"] {
  if (q.type === "mcq" && q.options?.length) return "mcq";
  if (q.type === "graph" && q.graphOptions?.length) return "graph";
  if (q.derivationOrder) return "order";
  if (q.numeric) return "numeric";
  return "text";
}

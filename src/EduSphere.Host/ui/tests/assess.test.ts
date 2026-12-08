import { test } from "node:test";
import assert from "node:assert/strict";
import type { DiagnosticSpec, ExamGrid, PhysicsQuestion, Rubric } from "../src/physics/content/schema.js";
import {
  addTime, answerKind, applyReviews, assemblePaper, buildReport, finishSession, formatClock, isExpired,
  lcsLength, markAnswer, normaliseUnit, parseNumber, remainingMs, rubricFor, scoreDiagnostic, scoreRubric,
  setAnswer, startSession, toggleFlag, validatePaper, type Answer
} from "../src/physics/assess/engine/index.js";

function q(over: Partial<PhysicsQuestion> & { id: string }): PhysicsQuestion {
  return {
    topicId: "L18", type: "numerical", cognitiveLevel: "applying", question: "?", marks: 1,
    marksSource: "practice-rubric", timeEstimateSeconds: 60, prerequisites: ["L18"], diagramRequired: false,
    markingCriteria: [], difficulty: "intermediate", syllabusStatus: "core", ...over
  };
}

const numericQ = (marks = 3) => q({
  id: "N1", marks,
  numeric: {
    given: [], find: "range", answer: 35.35, unit: "m", relTolerance: 0.01, sigFigs: 4, formulaIds: ["F05"],
    acceptedUnits: [{ unit: "cm", factor: 0.01 }],
    errorModels: [{ id: "forgot-sin", kind: "conceptual", description: "x", value: 40.8, feedback: "You used 2u²/g." }]
  }
});

test("parseNumber handles plain, scientific and unicode forms", () => {
  assert.equal(parseNumber("35.3"), 35.3);
  assert.equal(parseNumber("−4.9"), -4.9);
  assert.equal(parseNumber("1,200"), 1200);
  assert.equal(parseNumber("3.53e1"), 35.3);
  assert.ok(Math.abs(parseNumber("3.53 x 10^1")! - 35.3) < 1e-9);
  assert.equal(parseNumber("abc"), null);
  assert.equal(parseNumber(""), null);
});

test("normaliseUnit unifies spellings", () => {
  for (const u of ["m/s", "m s^-1", "ms-1", "metres per second"]) assert.equal(normaliseUnit(u), "m/s", u);
  assert.equal(normaliseUnit("m/s²"), "m/s2");
  assert.equal(normaliseUnit("Metres"), "m");
});

test("numeric marking: full, unit, sign, error model, alt unit, blank", () => {
  const nq = numericQ();
  const ans = (value: string, unit?: string): Answer => ({ kind: "numeric", value, unit });
  const full = markAnswer(nq, ans("35.35", "m"));
  assert.equal(full.marks, 3); assert.equal(full.correct, true);

  const noUnit = markAnswer(nq, ans("35.35"));
  assert.ok(noUnit.marks < 3 && noUnit.marks > 0);
  assert.equal(noUnit.correct, "partial");

  assert.equal(markAnswer(nq, ans("3535", "cm")).marks, 3); // accepted alternative unit

  const model = markAnswer(nq, ans("40.8", "m"));
  assert.equal(model.errorModelId, "forgot-sin");
  assert.ok(model.feedback.some(f => f.includes("2u²/g")));
  assert.ok(model.needsReview);

  const sign = markAnswer(nq, ans("-35.35", "m"));
  assert.equal(sign.errorModelId, "sign");
  assert.equal(sign.marks, 0);

  const blank = markAnswer(nq, ans("", "m"));
  assert.equal(blank.answered, false); assert.equal(blank.marks, 0);
  assert.equal(markAnswer(nq, ans("abc")).marks, 0);
});

test("1-mark numeric: unit is part of the answer", () => {
  const nq = numericQ(1);
  assert.equal(markAnswer(nq, { kind: "numeric", value: "35.35", unit: "m" }).marks, 1);
  assert.equal(markAnswer(nq, { kind: "numeric", value: "35.35" }).marks, 0);
});

test("excess significant figures lose the sig-fig share only", () => {
  const nq = numericQ(4);
  const r = markAnswer(nq, { kind: "numeric", value: "35.3479756", unit: "m" });
  assert.ok(r.marks < 4 && r.marks >= 3);
});

test("mcq and graph marking", () => {
  const mq = q({ id: "M1", type: "mcq", options: [{ id: "a", text: "A" }, { id: "b", text: "B" }], correctOptionId: "b", optionFeedback: { a: "Because gravity..." } });
  assert.equal(answerKind(mq), "mcq");
  assert.equal(markAnswer(mq, { kind: "mcq", optionId: "b" }).marks, 1);
  const wrong = markAnswer(mq, { kind: "mcq", optionId: "a" });
  assert.equal(wrong.marks, 0); assert.deepEqual(wrong.feedback, ["Because gravity..."]);
  assert.equal(markAnswer(mq, { kind: "mcq" }).answered, false);

  const gq = q({ id: "G1", type: "graph", graphOptions: [{ id: "g1", preset: "line-flat", caption: "" }, { id: "g2", preset: "line-up", caption: "" }], correctGraphId: "g1" });
  assert.equal(answerKind(gq), "graph");
  assert.equal(markAnswer(gq, { kind: "graph", graphId: "g1" }).marks, 1);
  assert.equal(markAnswer(gq, { kind: "graph", graphId: "g2" }).marks, 0);
});

const conceptQ = () => q({
  id: "C1", type: "short", marks: 2,
  concepts: [
    { id: "g", label: "gravity only", anyOf: ["gravity"], missingFeedback: "Mention gravity." },
    { id: "h", label: "horizontal constant", anyOf: ["constant horizontal", "horizontal velocity (is )?constant"], missingFeedback: "Horizontal velocity stays constant." }
  ],
  misconceptions: [{ pattern: "force of the throw", feedback: "No force remains from the throw." }]
});

test("concept marking: partial, full, misconception cap, always needs review", () => {
  const cq = conceptQ();
  const partial = markAnswer(cq, { kind: "text", text: "Only gravity acts." });
  assert.equal(partial.marks, 1); assert.deepEqual(partial.conceptsMissing, ["h"]); assert.ok(partial.needsReview);
  const full = markAnswer(cq, { kind: "text", text: "Gravity acts; the horizontal velocity is constant." });
  assert.equal(full.marks, 2); assert.equal(full.correct, true);
  const capped = markAnswer(cq, { kind: "text", text: "Gravity, horizontal velocity constant, and the force of the throw." });
  assert.equal(capped.marks, 1.5); assert.equal(capped.misconceptions.length, 1);
  assert.equal(markAnswer(cq, { kind: "text", text: "  " }).answered, false);
});

test("derivation ordering uses LCS and penalises distractors", () => {
  assert.equal(lcsLength(["a", "b", "c"], ["a", "c"]), 2);
  const dq = q({
    id: "D1", type: "derivation", marks: 4,
    derivationOrder: {
      steps: ["s1", "s2", "s3", "s4"].map(id => ({ id, tex: id, reason: `reason ${id}` })),
      distractors: [{ id: "x1", tex: "x", why: "wrong idea" }]
    }
  });
  assert.equal(answerKind(dq), "order");
  assert.equal(markAnswer(dq, { kind: "order", stepIds: ["s1", "s2", "s3", "s4"] }).marks, 4);
  const swapped = markAnswer(dq, { kind: "order", stepIds: ["s2", "s1", "s3", "s4"] });
  assert.equal(swapped.marks, 3); assert.ok(swapped.feedback.some(f => f.includes("Step 1 should be")));
  const withBad = markAnswer(dq, { kind: "order", stepIds: ["s1", "x1", "s2", "s3", "s4"] });
  assert.equal(withBad.marks, 3); assert.ok(withBad.feedback.some(f => f.includes("wrong idea")));
  assert.equal(markAnswer(dq, { kind: "order", stepIds: [] }).answered, false);
});

test("unanswered question scores zero, flagged", () => {
  const r = markAnswer(numericQ(), undefined);
  assert.equal(r.answered, false); assert.equal(r.marks, 0); assert.equal(r.needsReview, false);
});

// ------------------------------------------------------------------ exam --

const grid: ExamGrid = {
  id: "g", version: "1", board: "NEB", grade: 11, subject: "Physics",
  source: { title: "t", url: "u", note: "n" }, durationMinutes: 30, totalMarks: 14,
  sections: [
    { type: "mcq", count: 3, marksEach: 1, label: "MCQ" },
    { type: "short", count: 2, marksEach: 2, label: "Short" },
    { type: "long", count: 1, marksEach: 7, label: "Long" }
  ],
  disclaimer: "d"
};

function bank(): PhysicsQuestion[] {
  const out: PhysicsQuestion[] = [];
  for (let i = 0; i < 6; i++) out.push(q({ id: `M${i}`, type: "mcq", options: [{ id: "a", text: "" }, { id: "b", text: "" }], correctOptionId: "a", cognitiveLevel: i % 2 ? "remembering" : "understanding" }));
  for (let i = 0; i < 4; i++) out.push(q({ id: `S${i}`, type: "short", marks: 2 }));
  for (let i = 0; i < 2; i++) out.push(q({ id: `L${i}`, type: "long", marks: 7 }));
  out.push(q({ id: "EXT", type: "mcq", syllabusStatus: "extension", options: [], correctOptionId: "a" }));
  return out;
}

test("assemblePaper follows the grid, is reproducible and skips extensions", () => {
  const b = bank();
  const a1 = assemblePaper(grid, b, { seed: 7 });
  const a2 = assemblePaper(grid, b, { seed: 7 });
  assert.deepEqual(a1.paper.questionIds, a2.paper.questionIds);
  assert.deepEqual(a1.shortfalls, []);
  assert.equal(a1.paper.questionIds.length, 6);
  assert.ok(!a1.paper.questionIds.includes("EXT"));
  assert.deepEqual(validatePaper(grid, a1.paper, id => b.find(x => x.id === id)), []);
  const other = assemblePaper(grid, b, { seed: 8 });
  assert.notDeepEqual(other.paper.questionIds, a1.paper.questionIds);
});

test("assemblePaper reports shortfalls; validatePaper catches problems", () => {
  const small = bank().filter(x => x.type !== "long");
  const a = assemblePaper(grid, small);
  assert.equal(a.shortfalls.length, 1);
  const lookup = (id: string) => small.find(x => x.id === id);
  const issues = validatePaper(grid, { ...a.paper, questionIds: [...a.paper.questionIds, "S0", "nope"] }, lookup);
  assert.ok(issues.some(i => i.includes("twice")));
  assert.ok(issues.some(i => i.includes("Unknown question nope")));
  assert.ok(issues.some(i => i.includes("expects")));
});

test("timed session: locks at expiry, flags, time tracking, auto-submit", () => {
  const b = bank();
  const { paper } = assemblePaper(grid, b);
  const first = paper.questionIds[0], second = paper.questionIds[1];
  let s = startSession(paper, 1000);
  assert.equal(remainingMs(s, 1000), 30 * 60_000);
  s = setAnswer(s, first, { kind: "text", text: "x" }, 2000);
  assert.ok(s.answers[first]);
  s = toggleFlag(s, first); assert.deepEqual(s.flagged, [first]);
  s = toggleFlag(s, first); assert.deepEqual(s.flagged, []);
  s = addTime(addTime(s, first, 10), first, 5); assert.equal(s.spent[first], 15);

  const late = 1000 + 31 * 60_000;
  assert.ok(isExpired(s, late));
  const locked = setAnswer(s, second, { kind: "text", text: "x" }, late);
  assert.equal(locked.answers[second], undefined);

  const res = finishSession(s, id => b.find(x => x.id === id), late);
  assert.equal(res.autoSubmitted, true);
  assert.equal(res.timeTakenSeconds, 30 * 60);
  assert.equal(res.maxTotal, 14);
  assert.equal(res.unanswered.length, paper.questionIds.length - 1);
});

test("formatClock", () => {
  assert.equal(formatClock(65_000), "01:05");
  assert.equal(formatClock(3_725_000), "1:02:05");
  assert.equal(formatClock(0), "00:00");
});

test("report buckets, misconceptions and revisit list", () => {
  const b = [numericQ(2), conceptQ()];
  b[1] = { ...b[1], prerequisites: ["L20"] };
  const results = [
    markAnswer(b[0], { kind: "numeric", value: "1", unit: "m" }),
    markAnswer(b[1], { kind: "text", text: "the force of the throw keeps it going" })
  ];
  const rep = buildReport(results, id => b.find(x => x.id === id), { N1: 500 });
  assert.equal(rep.maxTotal, 4); assert.equal(rep.total, 0); assert.equal(rep.percent, 0);
  assert.equal(rep.misconceptions[0].text, "No force remains from the throw.");
  assert.deepEqual(new Set(rep.revisit), new Set(["L18", "L20"]));
  assert.equal(rep.slowQuestions[0].id, "N1");
  assert.ok(rep.byType.length === 2);
});

// ------------------------------------------------------------ diagnostic --

test("diagnostic: thresholds, critical question forces revision", () => {
  const spec: DiagnosticSpec = {
    id: "d", title: "d", version: "1", note: "",
    skills: [
      { id: "s1", label: "One", lessonId: "P01", count: 2 },
      { id: "s2", label: "Two", lessonId: "P02", count: 2 },
      { id: "s3", label: "Three", lessonId: "P03", count: 2 }
    ],
    questionIds: [], thresholds: { ready: 0.8, targeted: 0.5 }
  };
  const mq = (id: string, skill: string, critical = false) => q({ id, type: "mcq", skill, critical, options: [{ id: "a", text: "" }, { id: "b", text: "" }], correctOptionId: "a" });
  const qs = [mq("a1", "s1"), mq("a2", "s1"), mq("b1", "s2", true), mq("b2", "s2"), mq("c1", "s3"), mq("c2", "s3")];
  const lookup = (id: string) => qs.find(x => x.id === id);
  const right = { kind: "mcq", optionId: "a" } as const, wrong = { kind: "mcq", optionId: "b" } as const;
  const answers: Record<string, Answer> = { a1: right, a2: right, b1: wrong, b2: right, c1: wrong, c2: wrong };
  const out = scoreDiagnostic(spec, qs.map(x => markAnswer(x, answers[x.id])), lookup);
  const by = Object.fromEntries(out.skills.map(s => [s.skill, s]));
  assert.equal(by.s1.status, "ready");
  assert.equal(by.s2.status, "targeted"); assert.ok(by.s2.criticalMissed);
  assert.equal(by.s3.status, "foundation");
  assert.equal(out.overall, "foundation");
  assert.deepEqual(out.plan, ["P03", "P02"]);

  const perfect = scoreDiagnostic(spec, qs.map(x => markAnswer(x, right)), lookup);
  assert.equal(perfect.overall, "ready"); assert.deepEqual(perfect.plan, []);
  // thresholds given in percent are accepted too
  const pct = scoreDiagnostic({ ...spec, thresholds: { ready: 80, targeted: 50 } }, qs.map(x => markAnswer(x, right)), lookup);
  assert.equal(pct.overall, "ready");
});

// ---------------------------------------------------------- rubric / review --

const rubric: Rubric = {
  id: "R", type: "numerical", name: "n", version: "1", status: "instructional",
  criteria: [
    { id: "a", label: "A", description: "", weight: 1 },
    { id: "b", label: "B", description: "", weight: 3 }
  ]
};

test("rubric scoring is weighted and clamps levels", () => {
  assert.equal(scoreRubric(rubric, { a: 3, b: 3 }, 4).marks, 4);
  assert.equal(scoreRubric(rubric, { a: 0, b: 3 }, 4).marks, 3);
  assert.equal(scoreRubric(rubric, {}, 4).marks, 0);
  assert.deepEqual(scoreRubric(rubric, { a: 3 }, 4).missing, ["b"]);
  assert.equal(rubricFor([rubric], "numerical")?.id, "R");
  assert.equal(rubricFor([rubric], "mcq")?.id, "R"); // falls back to the first rubric
});

test("teacher reviews override automatic marks, clamped to the maximum", () => {
  const b = [numericQ(3), conceptQ()];
  const s = { ...startSession({ id: "p", title: "", gridId: "g", questionIds: ["N1", "C1"], durationMinutes: 10, note: "" }, 0) };
  s.answers = { N1: { kind: "numeric", value: "40.8", unit: "m" }, C1: { kind: "text", text: "gravity" } };
  const res = finishSession(s, id => b.find(x => x.id === id), 1000);
  const before = applyReviews(res, []);
  assert.deepEqual(before.pendingReview.sort(), ["C1", "N1"]);
  const after = applyReviews(res, [
    { questionId: "N1", marks: 99, comment: "", at: 0 },
    { questionId: "C1", marks: 2, comment: "good", at: 0 }
  ]);
  assert.equal(after.finalTotal, 3 + 2);
  assert.deepEqual(after.pendingReview, []);
  assert.deepEqual(after.reviewed.sort(), ["C1", "N1"]);
});

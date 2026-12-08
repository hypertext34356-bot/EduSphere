import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { simulate } from "../src/physics/core/solver.js";
import { FORMULA_EVALUATORS } from "../src/physics/core/formulaEngine.js";
import {
  validateLesson, validateDerivation, validateFormula, validateQuestion, validateModelAnswer,
  validateRubric, validateExamGrid, validatePaper, validateDiagnostic
} from "../src/physics/content/validate.js";
import type {
  LessonDoc, DerivationDoc, FormulaRecord, PhysicsQuestion, ModelAnswer, Rubric, ExamGrid, ExamPaper, DiagnosticSpec
} from "../src/physics/content/schema.js";
import { ideal } from "./helpers.js";

// Test output lives in ui/.test-out*/tests, the content in ../wwwroot/physics.
const here = dirname(fileURLToPath(import.meta.url));
const www = join(here, "..", "..", "..", "wwwroot", "physics");
const K = join(www, "grade-11", "mechanics", "kinematics");
const C = join(K, "projectile-motion");
const read = <T>(p: string): T => JSON.parse(readFileSync(p, "utf8")) as T;
const dir = (p: string) => readdirSync(p).filter(n => n.endsWith(".json")).sort();

const lessons: LessonDoc[] = [
  ...dir(join(K, "prerequisites")).filter(n => /^P\d\d/.test(n)).map(n => read<LessonDoc>(join(K, "prerequisites", n))),
  ...dir(join(C, "lessons")).map(n => read<LessonDoc>(join(C, "lessons", n)))
];
const derivations = dir(join(C, "derivations")).map(n => read<DerivationDoc>(join(C, "derivations", n)));
const formulas = read<FormulaRecord[]>(join(C, "formulas", "formulas.json"));
const bank = read<PhysicsQuestion[]>(join(C, "question-bank", "projectile-questions.json"));
const diag = read<{ spec: DiagnosticSpec; questions: PhysicsQuestion[] }>(join(K, "prerequisites", "diagnostic.json"));
const answers = dir(join(C, "model-answers")).map(n => read<ModelAnswer>(join(C, "model-answers", n)));
const rubrics = read<{ rubrics: Rubric[] }>(join(C, "assessment-rubrics", "rubrics.json")).rubrics;
const grid = read<ExamGrid>(join(www, "shared", "curriculum", "neb-grade11-physics-grid.v1.json"));
const papers = read<ExamPaper[]>(join(www, "shared", "curriculum", "papers.v1.json"));
const meta = read<{ prerequisiteLessons: string[]; coreLessons: string[]; extensionLessons: string[]; derivations: string[] }>(join(C, "metadata.json"));
const all = new Map<string, PhysicsQuestion>([...bank, ...diag.questions].map(q => [q.id, q]));

test("every lesson in the metadata exists and validates", () => {
  const ids = new Set(lessons.map(l => l.id));
  for (const id of [...meta.prerequisiteLessons, ...meta.coreLessons, ...meta.extensionLessons]) assert.ok(ids.has(id), `missing lesson ${id}`);
  for (const l of lessons) assert.deepEqual(validateLesson(l), [], l.id);
});

test("every derivation exists and validates", () => {
  const ids = new Set(derivations.map(d => d.id));
  for (const id of meta.derivations) assert.ok(ids.has(id), `missing derivation ${id}`);
  for (const d of derivations) assert.deepEqual(validateDerivation(d), [], d.id);
});

test("formula catalogue: F01-F21 and X01-X13, one evaluator each", () => {
  assert.equal(formulas.length, 34);
  for (const f of formulas) {
    assert.deepEqual(validateFormula(f), [], f.id);
    assert.ok(FORMULA_EVALUATORS[f.id], `no evaluator for ${f.id}`);
    if (f.derivationId) assert.ok(derivations.some(d => d.id === f.derivationId), `${f.id}: unknown derivation ${f.derivationId}`);
  }
  for (const id of Object.keys(FORMULA_EVALUATORS)) assert.ok(formulas.some(f => f.id === id), `no record for ${id}`);
});

test("lesson references resolve (questions, derivations, formulas)", () => {
  for (const l of lessons) {
    for (const q of l.checkQuestionIds ?? []) assert.ok(all.has(q), `${l.id}: unknown question ${q}`);
    for (const d of l.derivations ?? []) assert.ok(derivations.some(x => x.id === d), `${l.id}: unknown derivation ${d}`);
    for (const b of l.blocks) {
      if (b.type === "formula") assert.ok(formulas.some(f => f.id === b.id), `${l.id}: unknown formula ${b.id}`);
      if (b.type === "derivation") assert.ok(derivations.some(d => d.id === b.id), `${l.id}: unknown derivation ${b.id}`);
    }
  }
});

test("question bank: at least 80 valid questions with unique ids", () => {
  assert.ok(bank.length >= 80, `only ${bank.length}`);
  assert.equal(new Set(bank.map(q => q.id)).size, bank.length);
  for (const q of bank) assert.deepEqual(validateQuestion(q), [], q.id);
  for (const l of lessons.filter(x => x.kind !== "prerequisite")) {
    assert.ok(bank.filter(q => q.id.startsWith(`Q${l.id.slice(1)}-`)).length >= 2, `${l.id} has fewer than 2 questions`);
  }
});

test("every numeric answer is recomputed from the solver", () => {
  let n = 0;
  for (const q of bank) {
    const s = q.numeric?.solver; if (!s) continue;
    const t = simulate(ideal(s.speed, s.angleDegrees, s.height ?? 0));
    let v: number;
    const at = s.atTime ?? 0;
    switch (s.quantity) {
      case "flightTime": v = t.summary.flightTime; break;
      case "maxHeight": v = t.summary.maxHeightAboveLaunch; break;
      case "range": v = t.summary.range; break;
      case "apexTime": v = t.summary.apexTime ?? NaN; break;
      case "impactSpeed": v = t.summary.impact.speed; break;
      case "impactAngle": v = t.summary.impact.angleBelowHorizontalDeg; break;
      case "vxAtT": v = t.stateAt(at).vx; break;
      case "vyAtT": v = t.stateAt(at).vy; break;
      case "xAtT": v = t.stateAt(at).x; break;
      case "yAtT": v = t.stateAt(at).y; break;
      case "speedAtT": v = t.stateAt(at).speed; break;
    }
    assert.ok(Math.abs(v - q.numeric!.answer) <= 1e-4 * Math.max(1, Math.abs(v)), `${q.id}: stored ${q.numeric!.answer}, solver ${v}`);
    n++;
  }
  assert.ok(n >= 30, `only ${n} solver-checked answers`);
});

test("error models never equal the correct answer", () => {
  for (const q of [...bank, ...diag.questions]) for (const e of q.numeric?.errorModels ?? [])
    assert.ok(Math.abs(e.value - q.numeric!.answer) > q.numeric!.relTolerance * Math.abs(q.numeric!.answer), `${q.id}/${e.id} is accepted as correct`);
});

test("diagnostic: 30 questions, skill counts match, thresholds 85/65", () => {
  assert.deepEqual(validateDiagnostic(diag.spec, all), []);
  for (const q of diag.questions) assert.deepEqual(validateQuestion(q), [], q.id);
});

test("model answers and rubrics validate", () => {
  assert.equal(answers.length, 8);
  for (const m of answers) assert.deepEqual(validateModelAnswer(m), [], m.id);
  for (const m of answers) for (const id of m.relatedQuestionIds ?? []) assert.ok(all.has(id), `${m.id}: unknown question ${id}`);
  for (const r of rubrics) assert.deepEqual(validateRubric(r), [], r.id);
});

test("model-answer numbers are recomputed", () => {
  for (const m of answers) {
    if (!m.verify) continue;
    const e = m.verify.experiment;
    const t = simulate(ideal(e.speed, e.angleDegrees, e.height ?? 0, e.gravity ?? 9.8));
    const sum = t.summary;
    const got: Record<string, number> = { flightTime: sum.flightTime, maxHeight: sum.maxHeightAboveLaunch, range: sum.range, apexTime: sum.apexTime ?? NaN, impactSpeed: sum.impact.speed };
    for (const [k, v] of Object.entries(m.verify.expect)) {
      const decimals = (String(v).split(".")[1] ?? "").length;
      assert.ok(Math.abs(got[k] - v) <= 0.5 * 10 ** -decimals + 1e-9, `${m.id}: ${k} expected ${v}, solver ${got[k]}`);
    }
  }
});

test("exam grid is versioned and papers follow it", () => {
  assert.deepEqual(validateExamGrid(grid), []);
  assert.equal(grid.totalMarks, 75);
  for (const p of papers) assert.deepEqual(validatePaper(p, all, grid), [], p.id);
  const full = papers.find(p => p.id === "PAPER-FULL-01")!;
  const marks = full.questionIds.map(id => all.get(id)!.marks);
  assert.equal(marks.filter(m => m === 1).length, 11);
  assert.equal(marks.filter(m => m === 5).length, 8);
  assert.equal(marks.filter(m => m === 8).length, 3);
  assert.equal(marks.reduce((a, b) => a + b, 0), 75);
});

test("no placeholder text in any content file", () => {
  const files: string[] = [];
  const walk = (d: string) => { for (const n of readdirSync(d, { withFileTypes: true })) n.isDirectory() ? walk(join(d, n.name)) : n.name.endsWith(".json") && files.push(join(d, n.name)); };
  walk(www);
  for (const f of files) assert.ok(!/TODO|TBD|lorem ipsum|FIXME/i.test(readFileSync(f, "utf8")), `placeholder in ${f}`);
  assert.ok(existsSync(join(www, "registry.json")));
});

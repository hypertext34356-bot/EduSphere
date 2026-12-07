import { test } from "node:test";
import assert from "node:assert/strict";

import { EXPERIMENTS, checkExperiment, runExperiment } from "../src/physics/core/experiments.js";
import { runScientificChecks } from "../src/physics/core/selfcheck.js";
import { FORMULA_EVALUATORS, evaluateFormula, type FormulaParams } from "../src/physics/core/formulaEngine.js";
import { buildPredictionTasks, gradePrediction, predictionScore } from "../src/physics/core/prediction.js";
import { simulate } from "../src/physics/core/solver.js";
import { ideal } from "./helpers.js";

const P: FormulaParams = {
  u: 20, thetaDeg: 30, g: 9.8, h0: 0, t: 1, x: 10, mass: 1, V: 0, betaDeg: 0,
  b: 0.3, rho: 1.2, cd: 0.47, radius: 0.1, model: "ideal", incline: false
};

for (const def of EXPERIMENTS) {
  test(`${def.id} "${def.title}": every stated expectation holds`, () => {
    for (const r of checkExperiment(def)) assert.ok(r.passed, `${r.title}: ${r.detail}`);
  });
}

test("each experiment runs cleanly and has what the lab UI needs", () => {
  for (const def of EXPERIMENTS) {
    assert.ok(def.particles.length >= 1 && def.record.length >= 3 && def.expectations.length >= 1, def.id);
    assert.equal(new Set(def.particles.map(p => p.id)).size, def.particles.length, `${def.id} ids unique`);
    for (const t of runExperiment(def)) assert.ok(Number.isFinite(t.duration), def.id);
  }
  assert.deepEqual(EXPERIMENTS.slice(0, 7).map(e => e.id), ["E01", "E02", "E03", "E04", "E05", "E06", "E07"]);
});

test("in-app scientific self-check passes completely", () => {
  const results = runScientificChecks();
  assert.ok(results.length > 20);
  for (const r of results) assert.ok(r.passed, `${r.id} ${r.title}: ${r.detail}`);
});

test("formula engine: spec example values and substituted LaTeX", () => {
  assert.equal(evaluateFormula("F08", P).value!.toFixed(4), "1.0204");
  assert.equal(evaluateFormula("F10", P).value!.toFixed(4), "2.0408");
  assert.equal(evaluateFormula("F09", P).value!.toFixed(4), "5.1020");
  const tex = evaluateFormula("F08", P).latex;
  assert.ok(tex.includes("20") && tex.includes("9.800") && tex.endsWith("\\text{ s}"), tex);
  assert.equal(evaluateFormula("F01", P).value!.toFixed(2), "17.32");
});

test("formula engine refuses same-level formulas for an elevated launch (the classic mistake)", () => {
  const r = evaluateFormula("F10", { ...P, h0: 25 });
  assert.equal(r.valid, false);
  assert.ok(r.reason && r.reason.includes("launch height"));
  assert.equal(evaluateFormula("F18", { ...P, h0: 25 }).valid, true);
  assert.equal(evaluateFormula("F11", { ...P, V: 5 }).valid, false, "moving launch point");
});

test("ideal-only formulas are flagged under a drag model", () => {
  assert.equal(evaluateFormula("F09", { ...P, model: "quadratic-drag" }).valid, false);
  assert.equal(evaluateFormula("X08", { ...P, model: "linear-drag" }).valid, true);
  assert.equal(evaluateFormula("X08", P).valid, false);
});

test("formula engine values agree with the solver for the elevated, incline and drag forms", () => {
  const el = simulate(ideal(15, 25, 30));
  assert.ok(Math.abs(evaluateFormula("F18", { ...P, u: 15, thetaDeg: 25, h0: 30 }).value! - el.summary.flightTime) < 1e-12);
  assert.ok(Math.abs(evaluateFormula("F17", { ...P, u: 12, thetaDeg: 0, h0: 45 }).value! -
    simulate(ideal(12, 0, 45)).summary.impact.speed) < 1e-12);
  const inc = simulate(ideal(22, 55, 0, 9.8, { surface: { type: "incline", angleDegrees: 20, length: 200 } }));
  const ip: FormulaParams = { ...P, u: 22, thetaDeg: 55, betaDeg: 20, incline: true };
  assert.ok(Math.abs(evaluateFormula("X02", ip).value! - inc.summary.distanceAlongPlane!) < 1e-10);
  assert.ok(Math.abs(evaluateFormula("X03", ip).value! - inc.summary.flightTime) < 1e-10);
});

test("every evaluator has a unique, well-formed id", () => {
  const ids = Object.keys(FORMULA_EVALUATORS);
  assert.equal(new Set(ids).size, ids.length);
  for (let i = 1; i <= 21; i++) assert.ok(ids.includes("F" + String(i).padStart(2, "0")));
  for (let i = 1; i <= 13; i++) assert.ok(ids.includes("X" + String(i).padStart(2, "0")));
});

test("prediction mode: correct answers score full marks; sign mistakes are diagnosed", () => {
  const exp = ideal(22, 50);
  const tasks = buildPredictionTasks(exp);
  const truth: Record<string, number | string> = {};
  tasks.forEach(t => (truth[t.id] = t.answer));
  const full = gradePrediction(tasks, truth);
  assert.equal(predictionScore(full).correct, tasks.length);

  const wrong = { ...truth, vy: -(truth.vy as number) };
  const fb = gradePrediction(tasks, wrong).find(f => f.taskId === "vy")!;
  assert.equal(fb.correct, false);
  assert.ok(fb.message.includes("SIGN") || fb.message.includes("negative"));
  assert.equal(gradePrediction(tasks, {}).every(f => !f.correct), true);
});

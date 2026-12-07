/**
 * Scientific self-check. The same checks run in `npm test` AND inside the app's
 * Validation tab, so a teacher can see on screen that the engine agrees with
 * the textbook formulas (spec Part X, "Scientific validation").
 */

import type { CheckResult } from "./types.js";
import { simulate, sampleDataset } from "./solver.js";
import * as A from "./analytic.js";
import { EXPERIMENTS, checkExperiment } from "./experiments.js";
import { relativeErrorPercent } from "./sigfig.js";
import type { ProjectileExperiment } from "./types.js";

const G = 9.8;
const base = (u: number, a: number, y = 0): ProjectileExperiment => ({
  id: "chk", title: "chk", description: "", model: "ideal",
  initialConditions: { speed: u, angleDegrees: a, x: 0, y },
  environment: { gravity: G }, objectives: [], questions: []
});

function check(id: string, title: string, passed: boolean, detail: string): CheckResult {
  return { id, title, passed, detail };
}

export function runScientificChecks(): CheckResult[] {
  const out: CheckResult[] = [];

  // 1. Closed forms vs the solver over a grid of launches.
  let worst = 0;
  for (const u of [8, 15, 30])
    for (const a of [10, 30, 45, 60, 80]) {
      const s = simulate(base(u, a)).summary;
      worst = Math.max(
        worst,
        relativeErrorPercent(s.flightTime, A.flightTimeSameLevel(u, a, G)),
        relativeErrorPercent(s.range, A.rangeSameLevel(u, a, G)),
        relativeErrorPercent(s.maxHeightAboveLaunch, A.maxHeight(u, a, G)));
    }
  out.push(check("S01", "Solver agrees with F08–F11 (15 launches)", worst < 1e-8, `largest relative error ${worst.toExponential(2)} %`));

  // 2. Acceleration components.
  const ds = sampleDataset(simulate(base(25, 40)), 80);
  out.push(check("S02", "a_x = 0 and a_y = −g everywhere",
    ds.every(s => s.ax === 0 && s.ay === -G), `${ds.length} samples`));

  // 3. Energy conservation.
  const tr = simulate(base(26, 52, 8));
  const e0 = tr.summary.initialSpecificEnergy;
  const dE = Math.max(...sampleDataset(tr, 100).map(s => Math.abs(0.5 * s.speed ** 2 + G * s.y - e0)));
  out.push(check("S03", "Mechanical energy is conserved (ideal model)", dE < 1e-9, `largest drift ${dE.toExponential(2)} J/kg`));

  // 4. RK4 vs analytic.
  const exp = base(24, 63, 5);
  const exact = simulate(exp);
  const num = simulate(exp, { method: "rk4" });
  let e = 0;
  for (let i = 0; i <= 40; i++) {
    const t = (exact.duration * i) / 40;
    e = Math.max(e, Math.abs(exact.stateAt(t).y - num.stateAt(t).y), Math.abs(exact.stateAt(t).x - num.stateAt(t).x));
  }
  out.push(check("S04", "RK4 reproduces the analytic solution", e < 1e-9, `largest position error ${e.toExponential(2)} m`));

  // 5. Linear drag: RK4 converges to the exact exponential solution.
  const errs = [1 / 30, 1 / 60, 1 / 120, 1 / 240].map(dt => {
    const t = simulate({
      ...base(35, 55), model: "linear-drag",
      particle: { mass: 1, radius: 0.05, linearDragCoefficient: 0.5 }
    }, { timeStep: dt });
    const k = 0.5;
    const ux = 35 * Math.cos((55 * Math.PI) / 180), uy = 35 * Math.sin((55 * Math.PI) / 180);
    const ex = A.linearDragState({ u: { x: ux, y: uy }, g: G, k }, { x: 0, y: 0 }, 1.5);
    const s = t.stateAt(1.5);
    return Math.hypot(ex.x - s.x, ex.y - s.y);
  });
  out.push(check("S05", "Time-step convergence (dt = 1/30 → 1/240)",
    errs.every((v, i) => i === 0 || v < errs[i - 1] / 6),
    "errors: " + errs.map(v => v.toExponential(1)).join(", ")));

  // 6. Every experiment's stated expectations.
  for (const def of EXPERIMENTS) {
    for (const r of checkExperiment(def)) out.push({ ...r, id: `${def.id}:${r.id}`, title: `${def.id} — ${r.title}` });
  }

  return out;
}

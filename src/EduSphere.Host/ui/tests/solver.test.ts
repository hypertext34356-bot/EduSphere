/**
 * Automated scientific validation (spec sections 63 and 64).
 * Each test is named after the row of the spec table it proves.
 */
import { test } from "node:test";
import assert from "node:assert/strict";

import { simulate, sampleDataset, calculateIdealProjectile } from "../src/physics/core/solver.js";
import * as A from "../src/physics/core/analytic.js";
import { ExperimentError, validateExperiment } from "../src/physics/core/validate.js";
import { G, ideal, linearDrag, quadraticDrag, near } from "./helpers.js";

const close = (a: number, b: number, tol = 1e-9, msg = "") =>
  assert.ok(near(a, b, tol), `${msg} expected ${b}, got ${a}`);

// ------------------------------------------------------------ 63 table -----

test("horizontal acceleration a_x = 0 at every instant", () => {
  const tr = simulate(ideal(25, 40));
  for (const s of sampleDataset(tr, 50)) assert.equal(s.ax, 0);
});

test("vertical acceleration a_y = -g at every instant, including while rising", () => {
  const tr = simulate(ideal(25, 40));
  for (const s of sampleDataset(tr, 50)) assert.equal(s.ay, -G);
});

test("apex: v_y = 0 and v_x = u cos(theta)", () => {
  const u = 20, th = 30;
  const tr = simulate(ideal(u, th));
  const apex = tr.events.find(e => e.kind === "apex")!;
  assert.ok(apex);
  close(apex.state.vy, 0, 1e-12);
  close(apex.state.vx, u * Math.cos((th * Math.PI) / 180));
  close(apex.time, 1.0204081632653061, 1e-12, "t_H from the spec example");
  assert.ok(apex.state.speed > 0, "speed is NOT zero at the apex");
});

test("maximum range angle is 45 deg under equal-height ideal conditions", () => {
  let best = { angle: 0, range: -1 };
  for (let a = 1; a <= 89; a += 1) {
    const r = simulate(ideal(30, a)).summary.range;
    if (r > best.range) best = { angle: a, range: r };
  }
  assert.equal(best.angle, 45);
  close(best.range, (30 * 30) / G, 1e-12);
});

test("complementary angles have equal ranges but different heights and times", () => {
  for (const a of [10, 25, 30, 40, 44]) {
    const p = simulate(ideal(22, a)).summary;
    const q = simulate(ideal(22, 90 - a)).summary;
    close(p.range, q.range, 1e-12);
    assert.notEqual(p.maxHeightAboveLaunch.toFixed(6), q.maxHeightAboveLaunch.toFixed(6));
    assert.notEqual(p.flightTime.toFixed(6), q.flightTime.toFixed(6));
  }
});

test("ideal model: mass and radius never change the trajectory", () => {
  const a = simulate(ideal(18, 55, 2, G, { particle: { mass: 0.1, radius: 0.02 } }));
  const b = simulate(ideal(18, 55, 2, G, { particle: { mass: 500, radius: 3 } }));
  for (let i = 0; i <= 20; i++) {
    const t = (a.duration * i) / 20;
    assert.deepEqual(a.stateAt(t), b.stateAt(t));
  }
});

test("horizontal launch has the same vertical fall time as free fall", () => {
  const h = 45;
  const projected = simulate(ideal(12, 0, h));
  const dropped = simulate(ideal(0, 0, h));
  close(projected.summary.flightTime, Math.sqrt((2 * h) / G), 1e-12);
  close(projected.summary.flightTime, dropped.summary.flightTime, 1e-12);
  for (let i = 0; i <= 10; i++) {
    const t = (dropped.duration * i) / 10;
    close(projected.stateAt(t).y, dropped.stateAt(t).y, 1e-12, `y at t=${t}`);
  }
});

test("equal-height impact speed equals the initial speed, angle mirrors the launch", () => {
  const s = simulate(ideal(31, 37)).summary;
  close(s.impact.speed, 31, 1e-12);
  close(s.impact.angleBelowHorizontalDeg, 37, 1e-9);
});

test("energy conservation: K + U is constant along the whole path", () => {
  const tr = simulate(ideal(26, 52, 8));
  const e0 = tr.summary.initialSpecificEnergy;
  for (const s of sampleDataset(tr, 100)) {
    close(0.5 * s.speed ** 2 + G * s.y, e0, 1e-12);
  }
});

test("elevated launch: landing time positive and matches F18, F19 and impact speed", () => {
  const u = 15, th = 25, h0 = 30;
  const tr = simulate(ideal(u, th, h0));
  assert.ok(tr.summary.flightTime > 0);
  close(tr.summary.flightTime, A.flightTimeElevated(u, th, G, h0), 1e-12);
  close(tr.summary.range, A.rangeFromTime(u, th, tr.summary.flightTime), 1e-12);
  close(tr.summary.impact.speed, Math.sqrt(u * u + 2 * G * h0), 1e-12);
  close(tr.summary.maxHeightAboveGround, h0 + A.maxHeight(u, th, G), 1e-12);
  assert.equal(tr.stateAt(tr.duration).y, tr.stateAt(tr.duration).y);
  close(tr.stateAt(tr.duration).y, 0, 1e-9);
});

test("drag force opposes the velocity RELATIVE to the air", () => {
  const wind = { x: 12, y: 0 };
  for (const exp of [linearDrag(25, 40, 0.3, 1, 0, wind), quadraticDrag(25, 40, 0.5, 0.05, 0.47, 1.2, 0, wind)]) {
    const tr = simulate(exp);
    for (const s of sampleDataset(tr, 60)) {
      const rx = s.vx - wind.x, ry = s.vy - wind.y;
      const along = s.fx * rx + s.fy * ry;
      assert.ok(along <= 0, "force must not point along the relative velocity");
      // and be exactly antiparallel
      close(Math.abs(s.fx * ry - s.fy * rx), 0, 1e-9, "force parallel to relative velocity");
    }
  }
  // Still air, no wind: drag opposes the ordinary velocity.
  const still = simulate(quadraticDrag(30, 45));
  const s = still.stateAt(0.7);
  assert.ok(s.fx * s.vx + s.fy * s.vy < 0);
});

// --------------------------------------------------------- spec examples ---

test("spec example: u = 20 m/s, 30 deg, g = 9.8 gives T, H, R of Model Answer 08", () => {
  const sm = simulate(ideal(20, 30)).summary;
  close(sm.flightTime, 2.0408163265306123, 1e-12);
  close(sm.maxHeightAboveLaunch, 5.1020408163265305, 1e-12);
  close(sm.range, (400 * Math.sin(Math.PI / 3)) / 9.8, 1e-12); // 35.347976 m
  assert.equal(sm.flightTime.toFixed(2), "2.04");
  assert.equal(sm.maxHeightAboveLaunch.toFixed(2), "5.10");
  assert.equal(sm.range.toFixed(2), "35.35");
});

test("calculateIdealProjectile matches the specification function", () => {
  const r = calculateIdealProjectile(20, (30 * Math.PI) / 180, 9.8, 0, 1);
  close(r.position.x, 17.320508075688775);
  close(r.position.y, 10 - 4.9);
  close(r.velocity.y, 10 - 9.8);
  assert.deepEqual(r.acceleration, { x: 0, y: -9.8 });
});

test("closed-form catalogue agrees with the solver", () => {
  const u = 27, th = 41;
  const s = simulate(ideal(u, th)).summary;
  close(A.flightTimeSameLevel(u, th, G), s.flightTime, 1e-12);
  close(A.rangeSameLevel(u, th, G), s.range, 1e-12);
  close(A.maxHeight(u, th, G), s.maxHeightAboveLaunch, 1e-12);
  close(A.timeToApex(u, th, G), s.apexTime!, 1e-12);
  // trajectory equation F07 against the path
  const tr = simulate(ideal(u, th));
  for (const t of [0.5, 1.2, 2.2]) {
    const p = tr.stateAt(t);
    close(A.trajectoryHeight(p.x, u, th, G), p.y, 1e-10);
  }
});

// ------------------------------------------------ numerical validation -----

test("RK4 reproduces the analytic ideal solution (x, y, v) to machine precision", () => {
  const exp = ideal(24, 63, 5);
  const exact = simulate(exp);
  const numeric = simulate(exp, { method: "rk4", timeStep: 1 / 120 });
  assert.equal(numeric.method, "rk4");
  close(numeric.duration, exact.duration, 1e-10);
  let worst = 0;
  for (let i = 0; i <= 50; i++) {
    const t = (exact.duration * i) / 50;
    const a = exact.stateAt(t), b = numeric.stateAt(t);
    worst = Math.max(worst, Math.abs(a.x - b.x), Math.abs(a.y - b.y), Math.abs(a.vy - b.vy));
  }
  assert.ok(worst < 1e-9, `worst error ${worst}`);
});

test("linear drag: RK4 matches the exact exponential solution", () => {
  const exp = linearDrag(30, 50, 0.4, 1.5, 3, { x: 4, y: 0 });
  const tr = simulate(exp, { timeStep: 1 / 240 });
  const k = 0.4 / 1.5;
  const u = { x: 30 * Math.cos((50 * Math.PI) / 180), y: 30 * Math.sin((50 * Math.PI) / 180) };
  let worst = 0;
  for (let i = 0; i <= 60; i++) {
    const t = (tr.duration * i) / 60;
    const e = A.linearDragState({ u, g: G, k, wind: { x: 4, y: 0 } }, { x: 0, y: 3 }, t);
    const n = tr.stateAt(t);
    worst = Math.max(worst, Math.abs(e.x - n.x), Math.abs(e.y - n.y), Math.abs(e.vx - n.vx), Math.abs(e.vy - n.vy));
  }
  assert.ok(worst < 1e-7, `worst error ${worst}`);
});

test("timestep convergence: halving dt shrinks the error (1/30, 1/60, 1/120, 1/240)", () => {
  const exp = linearDrag(35, 55, 0.5, 1);
  const k = 0.5;
  const u = { x: 35 * Math.cos((55 * Math.PI) / 180), y: 35 * Math.sin((55 * Math.PI) / 180) };
  const errorFor = (dt: number) => {
    const tr = simulate(exp, { timeStep: dt });
    // compare at a fixed physical time well before landing
    const t = 1.5;
    const e = A.linearDragState({ u, g: G, k }, { x: 0, y: 0 }, t);
    const n = tr.stateAt(t);
    return Math.hypot(e.x - n.x, e.y - n.y);
  };
  const errs = [1 / 30, 1 / 60, 1 / 120, 1 / 240].map(errorFor);
  for (let i = 1; i < errs.length; i++) {
    assert.ok(errs[i] < errs[i - 1], `error did not shrink: ${errs}`);
    assert.ok(errs[i] < errs[i - 1] / 6, `RK4 should converge ~16x per halving, got ${errs[i - 1] / errs[i]}`);
  }
});

test("quadratic drag shortens range and lowers apex vs the ideal model", () => {
  const free = simulate(ideal(35, 45)).summary;
  const drag = simulate(quadraticDrag(35, 45, 0.45, 0.11, 0.47, 1.2)).summary;
  assert.ok(drag.range < free.range);
  assert.ok(drag.maxHeightAboveLaunch < free.maxHeightAboveLaunch);
  assert.ok(drag.impact.speed < 35, "drag removes energy");
  assert.ok(drag.finalSpecificEnergy < drag.initialSpecificEnergy);
  // With drag the maximum-range angle is below 45 degrees (spec section 23 warning).
  let best = { a: 0, r: -1 };
  for (let a = 20; a <= 60; a += 1) {
    const r = simulate(quadraticDrag(35, a, 0.45, 0.11, 0.47, 1.2)).summary.range;
    if (r > best.r) best = { a, r };
  }
  assert.ok(best.a < 45, `best angle with drag was ${best.a}`);
});

test("quadratic drag: a long fall approaches the terminal speed sqrt(2mg / (rho Cd A))", () => {
  const m = 0.5, r = 0.05, cd = 0.47, rho = 1.2;
  const vt = A.terminalSpeedQuadratic(m, G, rho, cd, Math.PI * r * r);
  const tr = simulate(quadraticDrag(0, 0, m, r, cd, rho, 5000));
  assert.ok(Math.abs(tr.summary.impact.speed - vt) / vt < 1e-3, `${tr.summary.impact.speed} vs ${vt}`);
});

test("linear drag: terminal speed is m g / b", () => {
  const vt = A.terminalSpeedLinear(2, 0.5, G);
  const tr = simulate(linearDrag(0, 0, 0.5, 2, 5000));
  assert.ok(Math.abs(tr.summary.impact.speed - vt) / vt < 1e-4);
});

test("RK4 landing is located exactly (landing y is zero, not one step past it)", () => {
  const tr = simulate(quadraticDrag(40, 35));
  close(tr.stateAt(tr.duration).y, 0, 1e-9);
});

// ----------------------------------------------------------- extensions ----

test("inclined plane: closed forms match the solver (analytic and RK4)", () => {
  const u = 22, th = 55, beta = 20;
  const exp = ideal(u, th, 0, G, { surface: { type: "incline", angleDegrees: beta, length: 500 } });
  const tr = simulate(exp);
  const rk = simulate(exp, { method: "rk4", timeStep: 1 / 240 });
  close(tr.summary.flightTime, A.inclineFlightTime(u, th, beta, G), 1e-12);
  close(tr.summary.range, A.inclineHorizontalDistance(u, th, beta, G), 1e-12);
  close(tr.summary.distanceAlongPlane!, A.inclineDistanceAlongPlane(u, th, beta, G), 1e-12);
  close(rk.summary.range, tr.summary.range, 1e-8);
  close(rk.summary.flightTime, tr.summary.flightTime, 1e-8);
});

test("inclined plane: best launch angle is 45 + beta/2 and gives u^2/(g(1+sin beta))", () => {
  const u = 20, beta = 30;
  let best = { a: 0, d: -1 };
  for (let a = 31; a <= 89; a += 0.5) {
    const d = simulate(ideal(u, a, 0, G, { surface: { type: "incline", angleDegrees: beta, length: 1000 } }))
      .summary.distanceAlongPlane!;
    if (d > best.d) best = { a, d };
  }
  close(best.a, A.inclineBestAngleDeg(beta), 0.02);
  close(best.d, A.inclineMaxDistanceAlongPlane(u, beta, G), 1e-4);
});

test("moving vehicle: ground-frame vx = V + u cos(theta); a ball thrown straight up lands back on the cart", () => {
  const V = 6;
  const tr = simulate(ideal(10, 90, 0, G, { frame: { vehicleSpeed: V } }));
  close(tr.stateAt(0).vx, V, 1e-12);
  const T = A.flightTimeSameLevel(10, 90, G);
  close(tr.summary.flightTime, T, 1e-12);
  close(tr.summary.range, V * T, 1e-9, "ground-frame range equals the cart's travel");
  const v = A.groundFrameLaunchVelocity(15, 40, V);
  close(v.x, V + 15 * Math.cos((40 * Math.PI) / 180));
});

// ----------------------------------------------------------- validation ----

test("invalid inputs are rejected, not silently accepted", () => {
  assert.throws(() => simulate(ideal(Number.NaN, 30)), ExperimentError);
  assert.throws(() => simulate(ideal(10, 30, 0, -9.8)), ExperimentError, "negative gravity");
  assert.throws(() => simulate(ideal(10, 30, 0, 0)), ExperimentError, "zero gravity");
  assert.throws(() => simulate(ideal(-5, 30)), ExperimentError, "negative speed");
  assert.throws(() => simulate(ideal(10, 120)), ExperimentError, "angle out of range");
  assert.throws(() => simulate(ideal(10, 30, -1)), ExperimentError, "below ground");
  assert.throws(() => simulate(ideal(10, 30, 0, Infinity)), ExperimentError);
});

test("each model demands exactly the inputs it uses", () => {
  const missing = { ...ideal(20, 30), model: "quadratic-drag" as const };
  assert.ok(validateExperiment(missing).some(i => i.severity === "error" && i.field === "particle"));
  const noRho = quadraticDrag(20, 30);
  delete noRho.environment.airDensity;
  assert.ok(validateExperiment(noRho).some(i => i.severity === "error" && i.field === "airDensity"));
  const lin = linearDrag(20, 30, 0);
  assert.ok(validateExperiment(lin).some(i => i.severity === "error"));
});

test("irrelevant inputs produce an explicit warning instead of being ignored silently", () => {
  const exp = ideal(20, 30, 0, G, { particle: { mass: 1, radius: 0.1, dragCoefficient: 0.5 } });
  exp.environment.airDensity = 1.2;
  exp.environment.windVelocity = { x: 5, y: 0 };
  const w = validateExperiment(exp).filter(i => i.severity === "warning").map(i => i.field);
  assert.ok(w.includes("drag") && w.includes("airDensity") && w.includes("wind"), w.join());
});

test("a projectile launched into the ground reports zero flight time with a warning", () => {
  const tr = simulate(ideal(10, -20, 0));
  assert.equal(tr.duration, 0);
  assert.ok(tr.warnings.length > 0);
});

test("dataset is synchronised and always contains the apex and landing samples", () => {
  const tr = simulate(ideal(20, 30));
  const ds = sampleDataset(tr, 100);
  assert.ok(ds.some(s => near(s.time, tr.events[1].time)));
  assert.equal(ds[ds.length - 1].time, tr.duration);
  for (let i = 1; i < ds.length; i++) assert.ok(ds[i].time > ds[i - 1].time);
});

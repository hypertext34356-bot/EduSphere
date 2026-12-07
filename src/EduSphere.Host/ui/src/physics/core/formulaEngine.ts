/**
 * Formula engine (spec section 29 and 42: "Update formula substitution").
 *
 * The descriptive record of each formula (meaning, conditions, limitation...)
 * lives in content JSON so teachers can reword it without touching physics.
 * THIS file holds the part that must be code: the numeric evaluation, the
 * substituted LaTeX for the live panel, and the validity test that stops a
 * formula being applied outside its conditions (for example T = 2u sin(theta)/g
 * for a launch from a building).
 */

import * as A from "./analytic.js";
import { formatSigLatex } from "./sigfig.js";
import { toRadians, toDegrees } from "./vector.js";

export interface FormulaParams {
  /** Initial speed u, m/s. */
  u: number;
  /** Projection angle, degrees. */
  thetaDeg: number;
  g: number;
  /** Initial height above the landing level, m. */
  h0: number;
  /** Elapsed time, s. */
  t: number;
  /** Horizontal position, m. */
  x: number;
  mass: number;
  /** Vehicle speed V, m/s. */
  V: number;
  betaDeg: number;
  /** Linear drag coefficient b, kg/s. */
  b: number;
  rho: number;
  cd: number;
  radius: number;
  /** Which model is running. */
  model: "ideal" | "linear-drag" | "quadratic-drag";
  /** True when the surface is an inclined plane. */
  incline: boolean;
}

export interface FormulaResult {
  value: number | null;
  unit: string;
  /** LaTeX with the current numbers substituted, ending in the value. */
  latex: string;
  /** Is the formula valid for these parameters? */
  valid: boolean;
  /** Why it is not valid (shown to the student). */
  reason?: string;
}

export interface FormulaEvaluator {
  id: string;
  evaluate(p: FormulaParams): FormulaResult;
}

const n = (v: number, sf = 4): string => formatSigLatex(v, sf);
const deg = (v: number): string => `${n(v, 4)}^\\circ`;
const result = (value: number | null, unit: string, latex: string, valid = true, reason?: string): FormulaResult =>
  ({ value, unit, latex, valid, reason });

const upward = (p: FormulaParams) => Math.sin(toRadians(p.thetaDeg)) > 0;
const equalLevel = (p: FormulaParams) =>
  p.model === "ideal" && p.h0 === 0 && !p.incline && p.V === 0 ? null : "needs an ideal projectile that lands at the launch height";
const idealOnly = (p: FormulaParams) => (p.model === "ideal" ? null : "needs the ideal model (no air resistance)");

function make(
  id: string,
  unit: string,
  body: (p: FormulaParams) => { value: number; sub: string },
  rule?: (p: FormulaParams) => string | null
): FormulaEvaluator {
  return {
    id,
    evaluate(p) {
      const reason = rule ? rule(p) : null;
      const { value, sub } = body(p);
      const unitTex = unit ? `\\text{ ${unit.replace(/\^2/g, "^{2}").replace(/\^-1/g, "^{-1}")}}` : "";
      const tex = `${sub}=${n(value)}${unitTex}`;
      return reason
        ? result(value, unit, tex, false, reason)
        : result(value, unit, tex, true);
    }
  };
}

const cosT = (p: FormulaParams) => Math.cos(toRadians(p.thetaDeg));
const sinT = (p: FormulaParams) => Math.sin(toRadians(p.thetaDeg));

export const FORMULA_EVALUATORS: Record<string, FormulaEvaluator> = {};
const reg = (e: FormulaEvaluator) => { FORMULA_EVALUATORS[e.id] = e; };

// ---------------------------------------------------------- core F01-F21 ---

reg(make("F01", "m/s", p => ({ value: p.u * cosT(p), sub: `u_x=${n(p.u)}\\cos${deg(p.thetaDeg)}` })));
reg(make("F02", "m/s", p => ({ value: p.u * sinT(p), sub: `u_y=${n(p.u)}\\sin${deg(p.thetaDeg)}` })));
reg(make("F03", "m/s", p => ({ value: p.u * cosT(p), sub: `v_x=${n(p.u)}\\cos${deg(p.thetaDeg)}` }), idealOnly));
reg(make("F04", "m/s", p => ({
  value: p.u * sinT(p) - p.g * p.t,
  sub: `v_y=${n(p.u)}\\sin${deg(p.thetaDeg)}-(${n(p.g)})(${n(p.t)})`
}), idealOnly));
reg(make("F05", "m", p => ({ value: p.u * cosT(p) * p.t, sub: `x=${n(p.u)}\\cos${deg(p.thetaDeg)}\\,(${n(p.t)})` }), idealOnly));
reg(make("F06", "m", p => ({
  value: p.u * sinT(p) * p.t - 0.5 * p.g * p.t * p.t,
  sub: `y=${n(p.u)}\\sin${deg(p.thetaDeg)}\\,(${n(p.t)})-\\tfrac12(${n(p.g)})(${n(p.t)})^2`
}), idealOnly));
reg(make("F07", "m", p => ({
  value: A.trajectoryHeight(p.x, p.u, p.thetaDeg, p.g),
  sub: `y=(${n(p.x)})\\tan${deg(p.thetaDeg)}-\\dfrac{(${n(p.g)})(${n(p.x)})^2}{2(${n(p.u)})^2\\cos^2${deg(p.thetaDeg)}}`
}), idealOnly));
reg(make("F08", "s", p => ({
  value: A.timeToApex(p.u, p.thetaDeg, p.g),
  sub: `t_H=\\dfrac{${n(p.u)}\\sin${deg(p.thetaDeg)}}{${n(p.g)}}`
}), p => idealOnly(p) ?? (upward(p) ? null : "needs an upward projection")));
reg(make("F09", "m", p => ({
  value: A.maxHeight(p.u, p.thetaDeg, p.g),
  sub: `H=\\dfrac{(${n(p.u)})^2\\sin^2${deg(p.thetaDeg)}}{2(${n(p.g)})}`
}), p => idealOnly(p) ?? (upward(p) ? null : "needs an upward projection")));
reg(make("F10", "s", p => ({
  value: A.flightTimeSameLevel(p.u, p.thetaDeg, p.g),
  sub: `T=\\dfrac{2(${n(p.u)})\\sin${deg(p.thetaDeg)}}{${n(p.g)}}`
}), p => idealOnly(p) ?? equalLevel(p)));
reg(make("F11", "m", p => ({
  value: A.rangeSameLevel(p.u, p.thetaDeg, p.g),
  sub: `R=\\dfrac{(${n(p.u)})^2\\sin(2\\times${deg(p.thetaDeg)})}{${n(p.g)}}`
}), p => idealOnly(p) ?? equalLevel(p)));
reg(make("F12", "m", p => ({
  value: A.maxRangeSameLevel(p.u, p.g),
  sub: `R_{\\max}=\\dfrac{(${n(p.u)})^2}{${n(p.g)}}`
}), p => idealOnly(p) ?? equalLevel(p)));
reg(make("F13", "m/s", p => {
  const vx = p.u * cosT(p);
  const vy = p.u * sinT(p) - p.g * p.t;
  return { value: Math.hypot(vx, vy), sub: `v=\\sqrt{(${n(vx)})^2+(${n(vy)})^2}` };
}, idealOnly));
reg(make("F14", "°", p => {
  const vx = p.u * cosT(p);
  const vy = p.u * sinT(p) - p.g * p.t;
  return { value: toDegrees(Math.atan2(vy, vx)), sub: `\\phi=\\operatorname{atan2}(${n(vy)},${n(vx)})` };
}, idealOnly));
reg(make("F15", "s", p => ({
  value: Math.sqrt((2 * p.h0) / p.g),
  sub: `T=\\sqrt{\\dfrac{2(${n(p.h0)})}{${n(p.g)}}}`
}), p => idealOnly(p) ?? (p.thetaDeg === 0 ? null : "needs a purely horizontal launch (theta = 0)")));
reg(make("F16", "m", p => ({
  value: p.u * Math.sqrt((2 * p.h0) / p.g),
  sub: `R=${n(p.u)}\\sqrt{\\dfrac{2(${n(p.h0)})}{${n(p.g)}}}`
}), p => idealOnly(p) ?? (p.thetaDeg === 0 ? null : "needs a purely horizontal launch (theta = 0)")));
reg(make("F17", "m/s", p => ({
  value: Math.sqrt(p.u * p.u + 2 * p.g * p.h0),
  sub: `v=\\sqrt{(${n(p.u)})^2+2(${n(p.g)})(${n(p.h0)})}`
}), p => idealOnly(p)));
reg(make("F18", "s", p => ({
  value: A.flightTimeElevated(p.u, p.thetaDeg, p.g, p.h0),
  sub: `T=\\dfrac{${n(p.u)}\\sin${deg(p.thetaDeg)}+\\sqrt{(${n(p.u)})^2\\sin^2${deg(p.thetaDeg)}+2(${n(p.g)})(${n(p.h0)})}}{${n(p.g)}}`
}), p => idealOnly(p) ?? (p.incline ? "needs a horizontal ground surface" : null)));
reg(make("F19", "m", p => {
  const T = A.flightTimeElevated(p.u, p.thetaDeg, p.g, p.h0);
  return { value: A.rangeFromTime(p.u, p.thetaDeg, T), sub: `R=${n(p.u)}\\cos${deg(p.thetaDeg)}\\,(${n(T)})` };
}, p => idealOnly(p) ?? (p.incline ? "needs a horizontal ground surface" : null)));
reg(make("F20", "m/s", p => ({
  value: p.u - p.V,
  sub: `v_{A/B}=${n(p.u)}-(${n(p.V)})`
})));
reg(make("F21", "m", p => ({
  value: A.maxHeightAboveGround(p.u, p.thetaDeg, p.g, p.h0),
  sub: `H_{\\text{ground}}=${n(p.h0)}+\\dfrac{(${n(p.u)})^2\\sin^2${deg(p.thetaDeg)}}{2(${n(p.g)})}`
}), p => idealOnly(p) ?? (upward(p) ? null : "needs an upward projection")));

// ----------------------------------------------------- extensions X01-X13 ---

const inclineOnly = (p: FormulaParams) =>
  p.model === "ideal" && p.incline ? (p.thetaDeg > p.betaDeg ? null : "needs theta greater than the plane angle beta") : "needs an ideal projectile on an inclined plane";

reg(make("X01", "m", p => ({
  value: A.inclineHorizontalDistance(p.u, p.thetaDeg, p.betaDeg, p.g),
  sub: `x=\\dfrac{2(${n(p.u)})^2\\cos${deg(p.thetaDeg)}\\sin(${deg(p.thetaDeg - p.betaDeg)})}{(${n(p.g)})\\cos${deg(p.betaDeg)}}`
}), inclineOnly));
reg(make("X02", "m", p => ({
  value: A.inclineDistanceAlongPlane(p.u, p.thetaDeg, p.betaDeg, p.g),
  sub: `S=\\dfrac{2(${n(p.u)})^2\\cos${deg(p.thetaDeg)}\\sin(${deg(p.thetaDeg - p.betaDeg)})}{(${n(p.g)})\\cos^2${deg(p.betaDeg)}}`
}), inclineOnly));
reg(make("X03", "s", p => ({
  value: A.inclineFlightTime(p.u, p.thetaDeg, p.betaDeg, p.g),
  sub: `T=\\dfrac{2(${n(p.u)})\\sin(${deg(p.thetaDeg - p.betaDeg)})}{(${n(p.g)})\\cos${deg(p.betaDeg)}}`
}), inclineOnly));

const linearOnly = (p: FormulaParams) => (p.model === "linear-drag" ? null : "needs the linear-drag model");
const kOf = (p: FormulaParams) => p.b / p.mass;

reg(make("X04", "m/s", p => ({
  value: p.u * cosT(p) * Math.exp(-kOf(p) * p.t),
  sub: `v_x=(${n(p.u * cosT(p))})e^{-(${n(kOf(p))})(${n(p.t)})}`
}), linearOnly));
reg(make("X05", "m/s", p => {
  const k = kOf(p);
  return {
    value: (p.u * sinT(p) + p.g / k) * Math.exp(-k * p.t) - p.g / k,
    sub: `v_y=\\left(${n(p.u * sinT(p))}+\\dfrac{${n(p.g)}}{${n(k)}}\\right)e^{-(${n(k)})(${n(p.t)})}-\\dfrac{${n(p.g)}}{${n(k)}}`
  };
}, linearOnly));
reg(make("X06", "m", p => {
  const k = kOf(p);
  return { value: ((p.u * cosT(p)) / k) * (1 - Math.exp(-k * p.t)), sub: `x=\\dfrac{${n(p.u * cosT(p))}}{${n(k)}}\\left(1-e^{-(${n(k)})(${n(p.t)})}\\right)` };
}, linearOnly));
reg(make("X07", "m", p => {
  const k = kOf(p);
  return {
    value: ((p.u * sinT(p) + p.g / k) / k) * (1 - Math.exp(-k * p.t)) - (p.g / k) * p.t,
    sub: `y=\\dfrac{${n(p.u * sinT(p) + p.g / k)}}{${n(k)}}\\left(1-e^{-(${n(k)})(${n(p.t)})}\\right)-\\dfrac{${n(p.g)}}{${n(k)}}(${n(p.t)})`
  };
}, linearOnly));
reg(make("X08", "m/s", p => ({
  value: A.terminalSpeedLinear(p.mass, p.b, p.g),
  sub: `v_t=\\dfrac{(${n(p.mass)})(${n(p.g)})}{${n(p.b)}}`
}), linearOnly));
reg(make("X09", "N", p => {
  const vx = p.u * cosT(p);
  const vy = p.u * sinT(p) - p.g * p.t;
  const area = Math.PI * p.radius * p.radius;
  return {
    value: A.quadraticDragMagnitude(p.rho, p.cd, area, Math.hypot(vx, vy)),
    sub: `F_d=\\tfrac12(${n(p.rho)})(${n(p.cd)})(${n(area)})(${n(Math.hypot(vx, vy))})^2`
  };
}, p => (p.model === "quadratic-drag" ? null : "needs the quadratic-drag model")));
reg(make("X10", "m/s", p => ({
  value: p.V + p.u * cosT(p),
  sub: `v_x=${n(p.V)}+${n(p.u)}\\cos${deg(p.thetaDeg)}`
}), idealOnly));
reg(make("X11", "J", p => {
  const v = Math.hypot(p.u * cosT(p), p.u * sinT(p) - p.g * p.t);
  return { value: A.kineticEnergy(p.mass, v), sub: `K=\\tfrac12(${n(p.mass)})(${n(v)})^2` };
}, idealOnly));
reg(make("X12", "J", p => {
  const y = p.u * sinT(p) * p.t - 0.5 * p.g * p.t * p.t;
  return { value: A.potentialEnergy(p.mass, p.g, y), sub: `U=(${n(p.mass)})(${n(p.g)})(${n(y)})` };
}, idealOnly));
reg(make("X13", "J", p => {
  const v = Math.hypot(p.u * cosT(p), p.u * sinT(p) - p.g * p.t);
  const y = p.u * sinT(p) * p.t - 0.5 * p.g * p.t * p.t;
  return {
    value: A.kineticEnergy(p.mass, v) + A.potentialEnergy(p.mass, p.g, y),
    sub: `E=K+U=\\tfrac12(${n(p.mass)})(${n(v)})^2+(${n(p.mass)})(${n(p.g)})(${n(y)})`
  };
}, idealOnly));

export const FORMULA_IDS: readonly string[] = Object.freeze(Object.keys(FORMULA_EVALUATORS));

export function evaluateFormula(id: string, p: FormulaParams): FormulaResult {
  const e = FORMULA_EVALUATORS[id];
  if (!e) throw new Error(`Unknown formula id "${id}"`);
  return e.evaluate(p);
}

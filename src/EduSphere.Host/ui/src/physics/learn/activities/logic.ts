/** DOM-free logic behind the prerequisite activities (unit-tested). */
import type { Vector2 } from "../../core/types.js";
import { add, directionDegrees, length, resolve, sub, sum } from "../../core/vector.js";

// ---- journeys / paths -------------------------------------------------------
export interface JourneyStats {
  distance: number;
  displacement: Vector2;
  displacementMagnitude: number;
  displacementDirectionDeg: number;
  averageSpeed: number | null;
  averageVelocity: Vector2 | null;
  averageVelocityMagnitude: number | null;
}

/** Distance (sum of leg lengths) versus displacement (start to end) for a polyline. */
export function journeyStats(points: Vector2[], totalTime?: number): JourneyStats {
  let distance = 0;
  for (let i = 1; i < points.length; i++) distance += length(sub(points[i], points[i - 1]));
  const disp = points.length > 1 ? sub(points[points.length - 1], points[0]) : { x: 0, y: 0 };
  const t = totalTime !== undefined && totalTime > 0 ? totalTime : null;
  return {
    distance,
    displacement: disp,
    displacementMagnitude: length(disp),
    displacementDirectionDeg: directionDegrees(disp),
    averageSpeed: t ? distance / t : null,
    averageVelocity: t ? { x: disp.x / t, y: disp.y / t } : null,
    averageVelocityMagnitude: t ? length(disp) / t : null
  };
}

export interface JourneyPreset {
  id: string; title: string; story: string; points: Vector2[]; time: number; unit: string;
}
export const JOURNEYS: JourneyPreset[] = [
  { id: "J1", title: "Walk to school and back", story: "You walk 300 m east to school, then return home. It takes 8 minutes in total.",
    points: [{ x: 0, y: 0 }, { x: 300, y: 0 }, { x: 0, y: 0 }], time: 480, unit: "m" },
  { id: "J2", title: "Right-angled detour", story: "A cyclist rides 3 km east then 4 km north in 20 minutes.",
    points: [{ x: 0, y: 0 }, { x: 3000, y: 0 }, { x: 3000, y: 4000 }], time: 1200, unit: "m" },
  { id: "J3", title: "Rectangle on a field", story: "A runner goes 100 m east, 60 m north, then 100 m west in 40 s.",
    points: [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 60 }, { x: 0, y: 60 }], time: 40, unit: "m" }
];

// ---- vector lab -------------------------------------------------------------
export interface VectorSpec { magnitude: number; angleDeg: number }
export function vectorLabResult(a: VectorSpec, b: VectorSpec) {
  const va = resolve(a.magnitude, a.angleDeg);
  const vb = resolve(b.magnitude, b.angleDeg);
  const r = sum(va, vb);
  return { va, vb, resultant: r.vector, magnitude: r.magnitude, directionDeg: r.directionDeg, difference: sub(va, vb) };
}

// ---- uniform acceleration (1-D) ---------------------------------------------
export interface Uniform1D { u: number; a: number }
export const uaVelocity = (p: Uniform1D, t: number): number => p.u + p.a * t;
export const uaPosition = (p: Uniform1D, t: number): number => p.u * t + 0.5 * p.a * t * t;
export const uaVelocitySquaredCheck = (p: Uniform1D, t: number) => {
  const v = uaVelocity(p, t);
  const s = uaPosition(p, t);
  return { lhs: v * v, rhs: p.u * p.u + 2 * p.a * s };
};
export const uaAverageVelocityPosition = (p: Uniform1D, t: number): number => 0.5 * (p.u + uaVelocity(p, t)) * t;

// ---- free fall (up positive) ------------------------------------------------
export interface FreeFallParams { h0: number; v0: number; g: number }
export const ffHeight = (p: FreeFallParams, t: number): number => p.h0 + p.v0 * t - 0.5 * p.g * t * t;
export const ffVelocity = (p: FreeFallParams, t: number): number => p.v0 - p.g * t;
export const ffApexTime = (p: FreeFallParams): number => (p.g > 0 && p.v0 > 0 ? p.v0 / p.g : 0);
export const ffApexHeight = (p: FreeFallParams): number => ffHeight(p, ffApexTime(p));
/** Time at which the object reaches the ground (y = 0); null if it never does. */
export function ffLandingTime(p: FreeFallParams): number | null {
  if (p.g <= 0) return null;
  const disc = p.v0 * p.v0 + 2 * p.g * p.h0;
  if (disc < 0) return null;
  const t = (p.v0 + Math.sqrt(disc)) / p.g;
  return t >= 0 ? t : null;
}

// ---- graph lab: piecewise-constant acceleration -----------------------------
export interface Segment { duration: number; acceleration: number }
export interface GraphPoint { t: number; a: number; v: number; s: number }
/** Samples a motion made of segments of constant acceleration, starting at (v0, s0=0). */
export function sampleSegments(segs: Segment[], v0: number, perSegment = 40): GraphPoint[] {
  const out: GraphPoint[] = [];
  let t = 0, v = v0, s = 0;
  out.push({ t, a: segs[0]?.acceleration ?? 0, v, s });
  for (const seg of segs) {
    for (let i = 1; i <= perSegment; i++) {
      const dt = (seg.duration * i) / perSegment;
      out.push({ t: t + dt, a: seg.acceleration, v: v + seg.acceleration * dt, s: s + v * dt + 0.5 * seg.acceleration * dt * dt });
    }
    s += v * seg.duration + 0.5 * seg.acceleration * seg.duration ** 2;
    v += seg.acceleration * seg.duration;
    t += seg.duration;
  }
  return out;
}
/** Area under the v-t graph between two times (equals displacement); trapezoid on samples. */
export function areaUnderV(points: GraphPoint[], t0: number, t1: number): number {
  let area = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    const lo = Math.max(a.t, t0), hi = Math.min(b.t, t1);
    if (hi <= lo) continue;
    const va = a.v + ((b.v - a.v) * (lo - a.t)) / (b.t - a.t || 1);
    const vb = a.v + ((b.v - a.v) * (hi - a.t)) / (b.t - a.t || 1);
    area += 0.5 * (va + vb) * (hi - lo);
  }
  return area;
}
/** Slope of the v-t graph (acceleration) between two times. */
export function slopeOfV(points: GraphPoint[], t0: number, t1: number): number {
  const at = (t: number) => {
    for (let i = 1; i < points.length; i++) {
      if (t <= points[i].t) {
        const a = points[i - 1], b = points[i];
        return a.v + ((b.v - a.v) * (t - a.t)) / (b.t - a.t || 1);
      }
    }
    return points[points.length - 1].v;
  };
  return t1 === t0 ? 0 : (at(t1) - at(t0)) / (t1 - t0);
}

// ---- relative velocity: boat in a river -------------------------------------
export interface RiverParams { boatSpeed: number; riverSpeed: number; width: number; headingDeg: number }
/**
 * River flows along +x. Heading is measured from +x (90 = straight across, +y).
 * Returns ground velocity, crossing time and downstream drift.
 */
export function riverCrossing(p: RiverParams) {
  const boat = resolve(p.boatSpeed, p.headingDeg);
  const ground = add(boat, { x: p.riverSpeed, y: 0 });
  const crosses = ground.y > 1e-9;
  const time = crosses ? p.width / ground.y : Infinity;
  return { boat, ground, crosses, time, drift: crosses ? ground.x * time : Infinity, groundSpeed: length(ground) };
}
/** Heading that lands directly opposite, or null when the river is too fast. */
export function headingToCrossStraight(boatSpeed: number, riverSpeed: number): number | null {
  if (riverSpeed > boatSpeed) return null;
  return (Math.acos(-riverSpeed / boatSpeed) * 180) / Math.PI;
}

// ---- 2-D motion: independent components -------------------------------------
export interface Motion2D { x0: number; y0: number; vx: number; vy0: number; g: number }
export const m2dPosition = (m: Motion2D, t: number): Vector2 => ({ x: m.x0 + m.vx * t, y: m.y0 + m.vy0 * t - 0.5 * m.g * t * t });
export const m2dVelocity = (m: Motion2D, t: number): Vector2 => ({ x: m.vx, y: m.vy0 - m.g * t });
export function m2dLandingTime(m: Motion2D): number | null {
  return ffLandingTime({ h0: m.y0, v0: m.vy0, g: m.g });
}

// ---- dimension checker presets ----------------------------------------------
export const DIMENSION_PRESETS: { equation: string; note: string }[] = [
  { equation: "v = u + a t", note: "First equation of motion." },
  { equation: "s = u t + 0.5 a t^2", note: "Second equation of motion." },
  { equation: "v^2 = u^2 + 2 a s", note: "Third equation of motion." },
  { equation: "R = u^2 sin(2 theta) / g", note: "Projectile range (the sin is dimensionless)." },
  { equation: "H = u^2 sin^2(theta) / (2 g)", note: "Maximum height." },
  { equation: "s = u + a t", note: "A deliberately wrong one: can you see why?" }
];

// ---- velocity and acceleration lab ------------------------------------------
export type VaKind = "at rest" | "constant velocity" | "speeding up" | "slowing down" | "turning round";
/** Describes 1-D motion from the signs of velocity and acceleration (speeding up when they agree). */
export function vaKind(v: number, a: number, eps = 1e-9): VaKind {
  if (Math.abs(a) < eps) return Math.abs(v) < eps ? "at rest" : "constant velocity";
  if (Math.abs(v) < eps) return "speeding up";
  return v * a > 0 ? "speeding up" : "slowing down";
}
/** Time at which a 1-D motion momentarily stops, or null if it never does for t >= 0. */
export function vaStopTime(p: Uniform1D): number | null {
  if (Math.abs(p.a) < 1e-12) return null;
  const t = -p.u / p.a;
  return t > 0 ? t : null;
}

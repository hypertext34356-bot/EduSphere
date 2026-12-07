import type { Vector2 } from "./types.js";

export const DEG = Math.PI / 180;

export const toRadians = (degrees: number): number => degrees * DEG;
export const toDegrees = (radians: number): number => radians / DEG;

export const vec = (x: number, y: number): Vector2 => ({ x, y });
export const ZERO: Vector2 = Object.freeze({ x: 0, y: 0 });

export const add = (a: Vector2, b: Vector2): Vector2 => ({ x: a.x + b.x, y: a.y + b.y });
export const sub = (a: Vector2, b: Vector2): Vector2 => ({ x: a.x - b.x, y: a.y - b.y });
export const scale = (a: Vector2, k: number): Vector2 => ({ x: a.x * k, y: a.y * k });
export const dot = (a: Vector2, b: Vector2): number => a.x * b.x + a.y * b.y;
export const length = (a: Vector2): number => Math.hypot(a.x, a.y);

/** z-component of the 3D cross product of two vectors in the plane. */
export const cross = (a: Vector2, b: Vector2): number => a.x * b.y - a.y * b.x;

/**
 * Quadrant-aware direction in degrees, (-180, 180]. Spec section 3 requires
 * atan2 rather than a plain inverse tangent so negative components work.
 */
export function directionDegrees(v: Vector2): number {
  return toDegrees(Math.atan2(v.y, v.x));
}

/** Removes floating-point dust such as cos(90 deg) = 6e-17 and negative zero. */
export function snap(value: number, reference = 1): number {
  return Math.abs(value) < 1e-12 * Math.max(1, Math.abs(reference)) ? 0 : value;
}

/**
 * Spec section 10 / 16: resolve a vector of magnitude A at angle theta
 * (measured counter-clockwise from +X) into components.
 */
export function resolve(magnitude: number, angleDegrees: number): Vector2 {
  const a = toRadians(angleDegrees);
  return {
    x: snap(magnitude * Math.cos(a), magnitude),
    y: snap(magnitude * Math.sin(a), magnitude)
  };
}

/** Relative velocity of A with respect to B (spec section 11). */
export const relativeVelocity = (a: Vector2, b: Vector2): Vector2 => sub(a, b);

export function rotate(v: Vector2, angleDegrees: number): Vector2 {
  const a = toRadians(angleDegrees);
  const c = Math.cos(a);
  const s = Math.sin(a);
  return { x: v.x * c - v.y * s, y: v.x * s + v.y * c };
}

/** Component form of R = A + B (spec section 3). */
export function sum(...vectors: Vector2[]): { vector: Vector2; magnitude: number; directionDeg: number } {
  const vector = vectors.reduce(add, ZERO);
  return { vector, magnitude: length(vector), directionDeg: directionDegrees(vector) };
}

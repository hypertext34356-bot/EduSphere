/**
 * Closed-form projectile relations - the formula catalogue as pure functions.
 *
 * Every function states the conditions under which it is valid. Angles are in
 * DEGREES at this boundary (spec section 38: convert at the application edge).
 * Coordinates: launch point origin, +x forward, +y up, a_y = -g.
 */

import type { Vector2 } from "./types.js";
import { resolve, snap, toRadians, toDegrees } from "./vector.js";

/** F01, F02 - u_x = u cos(theta), u_y = u sin(theta). */
export const launchComponents = (u: number, thetaDeg: number): Vector2 => resolve(u, thetaDeg);

/** F08 - time to the highest point. Upward projection. */
export const timeToApex = (u: number, thetaDeg: number, g: number): number =>
  (u * Math.sin(toRadians(thetaDeg))) / g;

/** F09 - maximum height above the launch point. */
export const maxHeight = (u: number, thetaDeg: number, g: number): number => {
  const uy = u * Math.sin(toRadians(thetaDeg));
  return (uy * uy) / (2 * g);
};

/** F10 - time of flight. VALID ONLY when launch and landing heights are equal. */
export const flightTimeSameLevel = (u: number, thetaDeg: number, g: number): number =>
  (2 * u * Math.sin(toRadians(thetaDeg))) / g;

/** F11 - horizontal range. VALID ONLY when launch and landing heights are equal. */
export const rangeSameLevel = (u: number, thetaDeg: number, g: number): number =>
  (u * u * Math.sin(toRadians(2 * thetaDeg))) / g;

/** F12 - maximum range for a fixed speed (reached at 45 deg, equal heights). */
export const maxRangeSameLevel = (u: number, g: number): number => (u * u) / g;

/** F07 - y(x), height relative to the launch point. */
export function trajectoryHeight(x: number, u: number, thetaDeg: number, g: number): number {
  const th = toRadians(thetaDeg);
  const c = Math.cos(th);
  return x * Math.tan(th) - (g * x * x) / (2 * u * u * c * c);
}

/** F18 - time to reach the ground when launched from height h0 (h0 >= 0). */
export function flightTimeElevated(u: number, thetaDeg: number, g: number, h0: number): number {
  const uy = u * Math.sin(toRadians(thetaDeg));
  return (uy + Math.sqrt(uy * uy + 2 * g * h0)) / g;
}

/** F19 - R = u cos(theta) * T for any landing time T. */
export const rangeFromTime = (u: number, thetaDeg: number, T: number): number =>
  u * Math.cos(toRadians(thetaDeg)) * T;

/** F21 - maximum height above the ground for an elevated launch. */
export const maxHeightAboveGround = (u: number, thetaDeg: number, g: number, h0: number): number =>
  h0 + maxHeight(u, thetaDeg, g) * (Math.sin(toRadians(thetaDeg)) > 0 ? 1 : 0);

/** F15, F16, F17 and the impact angle for a horizontal projection from height h. */
export function horizontalProjection(u: number, h: number, g: number) {
  const T = Math.sqrt((2 * h) / g);
  const vy = -g * T;
  return {
    flightTime: T,
    range: u * T,
    vx: u,
    vy,
    speed: Math.sqrt(u * u + 2 * g * h),
    angleBelowHorizontalDeg: toDegrees(Math.atan2(-vy, u))
  };
}

/** F13, F14 - speed and direction at time t. */
export function velocityAt(u: number, thetaDeg: number, g: number, t: number) {
  const { x: ux, y: uy } = launchComponents(u, thetaDeg);
  const vx = ux;
  const vy = uy - g * t;
  return {
    vx, vy,
    speed: Math.hypot(vx, vy),
    directionDeg: toDegrees(Math.atan2(vy, vx))
  };
}

/** Velocity when the projectile reaches the ground after an elevated launch. */
export function impactVelocity(u: number, thetaDeg: number, g: number, h0: number) {
  const T = flightTimeElevated(u, thetaDeg, g, h0);
  const v = velocityAt(u, thetaDeg, g, T);
  return {
    flightTime: T,
    vx: v.vx,
    vy: snap(v.vy, u),
    speed: v.speed,
    angleBelowHorizontalDeg: toDegrees(Math.atan2(-v.vy, v.vx))
  };
}

/** Two angles giving equal range (equal-height launches): theta and 90 - theta. */
export const complementaryAngle = (thetaDeg: number): number => 90 - thetaDeg;

// ------------------------------------------------------------ energy -------

export const kineticEnergy = (m: number, speed: number): number => 0.5 * m * speed * speed;
export const potentialEnergy = (m: number, g: number, y: number): number => m * g * y;

// ------------------------------------------------------------ incline ------

/**
 * Extension (spec section 30). Plane through the launch point rising at angle
 * beta; projectile launched at angle theta to the HORIZONTAL (theta > beta).
 */
export function inclineHorizontalDistance(u: number, thetaDeg: number, betaDeg: number, g: number): number {
  const th = toRadians(thetaDeg);
  const be = toRadians(betaDeg);
  return (2 * u * u * Math.cos(th) * Math.sin(th - be)) / (g * Math.cos(be));
}

/** Distance measured ALONG the plane (not the horizontal displacement). */
export const inclineDistanceAlongPlane = (u: number, thetaDeg: number, betaDeg: number, g: number): number =>
  inclineHorizontalDistance(u, thetaDeg, betaDeg, g) / Math.cos(toRadians(betaDeg));

export function inclineFlightTime(u: number, thetaDeg: number, betaDeg: number, g: number): number {
  return (2 * u * Math.sin(toRadians(thetaDeg - betaDeg))) / (g * Math.cos(toRadians(betaDeg)));
}

/**
 * Known result used as a validation target: for launch up a plane the range
 * along the plane is greatest at theta = 45 + beta/2 and equals
 * u^2 / (g (1 + sin beta)).
 */
export const inclineBestAngleDeg = (betaDeg: number): number => 45 + betaDeg / 2;
export const inclineMaxDistanceAlongPlane = (u: number, betaDeg: number, g: number): number =>
  (u * u) / (g * (1 + Math.sin(toRadians(betaDeg))));

// ----------------------------------------------------------- linear drag ---

export interface LinearDragParams {
  u: Vector2;
  g: number;
  /** k = b / m, 1/s. */
  k: number;
  wind?: Vector2;
}

/**
 * Exact solution of  dv/dt = -g j - k (v - w)  (spec section 31, generalised
 * from still air to a constant wind w):
 *   v(t) = v_t + (u - v_t) e^{-kt},   v_t = w - (g/k) j
 *   r(t) = r0 + v_t t + (u - v_t)(1 - e^{-kt}) / k
 */
export function linearDragState(p: LinearDragParams, r0: Vector2, t: number) {
  const w = p.wind ?? { x: 0, y: 0 };
  const vt = { x: w.x, y: w.y - p.g / p.k };
  const e = Math.exp(-p.k * t);
  const f = (1 - e) / p.k;
  const du = { x: p.u.x - vt.x, y: p.u.y - vt.y };
  return {
    x: r0.x + vt.x * t + du.x * f,
    y: r0.y + vt.y * t + du.y * f,
    vx: vt.x + du.x * e,
    vy: vt.y + du.y * e
  };
}

/** v_t = m g / b for linear drag falling in still air. */
export const terminalSpeedLinear = (m: number, b: number, g: number): number => (m * g) / b;

/** Terminal speed for quadratic drag in still air: sqrt(2 m g / (rho C_d A)). */
export const terminalSpeedQuadratic = (m: number, g: number, rho: number, cd: number, area: number): number =>
  Math.sqrt((2 * m * g) / (rho * cd * area));

/** Magnitude of quadratic drag force (1/2) rho C_d A v^2. */
export const quadraticDragMagnitude = (rho: number, cd: number, area: number, speed: number): number =>
  0.5 * rho * cd * area * speed * speed;

// --------------------------------------------------------- moving frame ----

/** Ground-frame launch velocity from a vehicle moving at V (spec section 33). */
export function groundFrameLaunchVelocity(u: number, thetaDeg: number, vehicleSpeed: number): Vector2 {
  const rel = launchComponents(u, thetaDeg);
  return { x: vehicleSpeed + rel.x, y: rel.y };
}

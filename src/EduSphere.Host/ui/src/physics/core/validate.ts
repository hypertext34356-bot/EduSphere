/**
 * Experiment validation (spec sections 38 and 44).
 *
 *  - Invalid numbers are rejected (errors).
 *  - Inputs that the chosen model does not use are NOT silently accepted: they
 *    are reported as warnings so the interface can tell the student why a
 *    slider had no effect (for example mass in the ideal model).
 */

import type { ProjectileExperiment, ValidationIssue } from "./types.js";

export class ExperimentError extends Error {
  constructor(public readonly issues: ValidationIssue[]) {
    super(issues.filter(i => i.severity === "error").map(i => `${i.field}: ${i.message}`).join("; "));
  }
}

const finite = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);

export const LIMITS = Object.freeze({
  maxSpeed: 5_000,
  maxGravity: 1_000,
  maxHeight: 100_000,
  maxDragCoefficient: 100
});

export function validateExperiment(exp: ProjectileExperiment): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const err = (field: string, message: string) => issues.push({ severity: "error", field, message });
  const warn = (field: string, message: string) => issues.push({ severity: "warning", field, message });
  const info = (field: string, message: string) => issues.push({ severity: "info", field, message });

  const ic = exp.initialConditions;
  const env = exp.environment;
  const p = exp.particle;

  // --- initial conditions ---------------------------------------------------
  if (!finite(ic?.speed)) err("speed", "Initial speed must be a number.");
  else if (ic.speed < 0) err("speed", "Initial speed cannot be negative; use the angle for direction.");
  else if (ic.speed > LIMITS.maxSpeed) err("speed", `Initial speed above ${LIMITS.maxSpeed} m/s is outside the model's range.`);

  if (!finite(ic?.angleDegrees)) err("angle", "Projection angle must be a number.");
  else if (ic.angleDegrees < -90 || ic.angleDegrees > 90) err("angle", "Projection angle must be between -90 and 90 degrees.");

  if (!finite(ic?.x)) err("x", "Initial horizontal position must be a number.");
  if (!finite(ic?.y)) err("y", "Initial height must be a number.");
  else if (ic.y < 0) err("y", "Initial height cannot be below the ground (y = 0).");
  else if (ic.y > LIMITS.maxHeight) err("y", "Initial height is outside the model's range.");

  // --- environment ----------------------------------------------------------
  if (!finite(env?.gravity)) err("gravity", "Gravity must be a number.");
  else if (env.gravity <= 0) err("gravity", "Enter g as a positive magnitude; the model applies the minus sign itself (a_y = -g).");
  else if (env.gravity > LIMITS.maxGravity) err("gravity", "Gravity is outside the model's range.");

  if (env?.windVelocity !== undefined &&
      (!finite(env.windVelocity.x) || !finite(env.windVelocity.y))) {
    err("wind", "Wind velocity components must be numbers.");
  }

  // --- particle -------------------------------------------------------------
  if (p) {
    if (!finite(p.mass) || p.mass <= 0) err("mass", "Mass must be a positive number.");
    if (!finite(p.radius) || p.radius <= 0) err("radius", "Radius must be a positive number.");
  }

  // --- model-specific -------------------------------------------------------
  switch (exp.model) {
    case "ideal":
      if (p) info("mass", "Mass and radius do not change the trajectory in the ideal model.");
      if (p?.dragCoefficient !== undefined || p?.linearDragCoefficient !== undefined)
        warn("drag", "Drag coefficients are ignored by the ideal model.");
      if (env.airDensity !== undefined) warn("airDensity", "Air density is ignored by the ideal model.");
      if (env.windVelocity && (env.windVelocity.x !== 0 || env.windVelocity.y !== 0))
        warn("wind", "Wind only acts through air resistance, so it is ignored by the ideal model.");
      break;

    case "linear-drag":
      if (!p) err("particle", "Linear drag needs a particle with mass.");
      if (!finite(p?.linearDragCoefficient) || (p?.linearDragCoefficient ?? 0) <= 0)
        err("linearDragCoefficient", "Linear drag needs a positive drag coefficient b (kg/s).");
      if (p?.dragCoefficient !== undefined) warn("dragCoefficient", "C_d belongs to the quadratic model and is ignored here.");
      if (env.airDensity !== undefined) warn("airDensity", "Air density is not used by the linear model.");
      break;

    case "quadratic-drag":
      if (!p) err("particle", "Quadratic drag needs a particle with mass and radius.");
      if (!finite(p?.dragCoefficient) || (p?.dragCoefficient ?? -1) < 0 ||
          (p?.dragCoefficient ?? 0) > LIMITS.maxDragCoefficient)
        err("dragCoefficient", "Quadratic drag needs a drag coefficient C_d (dimensionless, 0 to 100).");
      if (!finite(env.airDensity) || (env.airDensity ?? 0) <= 0)
        err("airDensity", "Quadratic drag needs a positive air density (kg/m³).");
      if (p?.linearDragCoefficient !== undefined) warn("linearDragCoefficient", "b belongs to the linear model and is ignored here.");
      break;

    default:
      err("model", `Unknown model "${String((exp as { model: unknown }).model)}".`);
  }

  // --- moving frame ---------------------------------------------------------
  if (exp.frame && !finite(exp.frame.vehicleSpeed)) err("vehicleSpeed", "Vehicle speed must be a number.");

  // --- surface --------------------------------------------------------------
  if (exp.surface?.type === "incline") {
    const s = exp.surface;
    if (!finite(s.angleDegrees) || s.angleDegrees <= 0 || s.angleDegrees >= 90)
      err("inclineAngle", "Plane inclination must be between 0 and 90 degrees (exclusive).");
    else if (!finite(s.length) || s.length <= 0) err("planeLength", "Plane length must be positive.");
    else if (finite(ic?.y) && ic.y / Math.sin((s.angleDegrees * Math.PI) / 180) > s.length)
      err("y", "The launch point must lie on the plane: the plane is shorter than the launch height requires.");
    else if (ic.angleDegrees <= s.angleDegrees)
      warn("angle", "The projection angle is not steeper than the plane, so the projectile starts by moving into the plane.");
  }

  return issues;
}

/** Throws ExperimentError if any issue is an error; returns warnings/info otherwise. */
export function assertValid(exp: ProjectileExperiment): ValidationIssue[] {
  const issues = validateExperiment(exp);
  if (issues.some(i => i.severity === "error")) throw new ExperimentError(issues);
  return issues;
}

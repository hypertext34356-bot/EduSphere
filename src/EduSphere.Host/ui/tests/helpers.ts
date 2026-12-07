import type { ProjectileExperiment } from "../src/physics/core/types.js";

export const G = 9.8;

export function ideal(
  speed: number, angleDegrees: number, y = 0, gravity = G, extra: Partial<ProjectileExperiment> = {}
): ProjectileExperiment {
  return {
    id: "t", title: "t", description: "", model: "ideal",
    initialConditions: { speed, angleDegrees, x: 0, y },
    environment: { gravity },
    objectives: [], questions: [],
    ...extra
  };
}

export function linearDrag(
  speed: number, angleDegrees: number, b: number, mass = 1, y = 0, wind = { x: 0, y: 0 }
): ProjectileExperiment {
  return {
    ...ideal(speed, angleDegrees, y),
    model: "linear-drag",
    environment: { gravity: G, windVelocity: wind },
    particle: { mass, radius: 0.05, linearDragCoefficient: b }
  };
}

export function quadraticDrag(
  speed: number, angleDegrees: number, mass = 0.5, radius = 0.05, cd = 0.47, rho = 1.2, y = 0,
  wind = { x: 0, y: 0 }
): ProjectileExperiment {
  return {
    ...ideal(speed, angleDegrees, y),
    model: "quadratic-drag",
    environment: { gravity: G, airDensity: rho, windVelocity: wind },
    particle: { mass, radius, dragCoefficient: cd }
  };
}

export const near = (a: number, b: number, tol = 1e-9) =>
  Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b));

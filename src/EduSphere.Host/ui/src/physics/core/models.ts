/**
 * Motion models and the RK4 integrator (spec sections 31, 32 and 39).
 *
 * State vector  Y = [x, y, vx, vy]   and   dY/dt = [vx, vy, ax, ay].
 * The acceleration a(v) is the COMPLETE force model, not a shortcut.
 */

import type { ProjectileExperiment, Vector2 } from "./types.js";

export interface MotionModel {
  /** Acceleration (m/s^2) of the particle moving with velocity (vx, vy). */
  accel(vx: number, vy: number): Vector2;
  /** Drag force on the particle in newtons (zero in the ideal model). */
  force(vx: number, vy: number): Vector2;
}

export type State4 = [number, number, number, number];

export function buildModel(exp: ProjectileExperiment): MotionModel {
  const g = exp.environment.gravity;
  const wind = exp.environment.windVelocity ?? { x: 0, y: 0 };
  const m = exp.particle?.mass ?? 1;

  switch (exp.model) {
    case "ideal":
      return {
        accel: () => ({ x: 0, y: -g }),
        force: () => ({ x: 0, y: 0 })
      };

    case "linear-drag": {
      const b = exp.particle!.linearDragCoefficient!;
      const k = b / m;
      return {
        // F = -b (v - v_air)
        accel: (vx, vy) => ({ x: -k * (vx - wind.x), y: -g - k * (vy - wind.y) }),
        force: (vx, vy) => ({ x: -b * (vx - wind.x), y: -b * (vy - wind.y) })
      };
    }

    case "quadratic-drag": {
      const rho = exp.environment.airDensity!;
      const cd = exp.particle!.dragCoefficient!;
      const r = exp.particle!.radius;
      const area = Math.PI * r * r;
      const half = 0.5 * rho * cd * area;
      return {
        // F = -1/2 rho Cd A |v - w| (v - w)   -> always opposes the RELATIVE velocity
        accel: (vx, vy) => {
          const rx = vx - wind.x;
          const ry = vy - wind.y;
          const s = Math.hypot(rx, ry);
          return { x: (-half * s * rx) / m, y: -g + (-half * s * ry) / m };
        },
        force: (vx, vy) => {
          const rx = vx - wind.x;
          const ry = vy - wind.y;
          const s = Math.hypot(rx, ry);
          return { x: -half * s * rx, y: -half * s * ry };
        }
      };
    }
  }
}

/** dY/dt = f(Y). */
export function derivative(model: MotionModel, s: State4): State4 {
  const a = model.accel(s[2], s[3]);
  return [s[2], s[3], a.x, a.y];
}

/** One classical Runge-Kutta step of size h. */
export function rk4Step(model: MotionModel, s: State4, h: number): State4 {
  const k1 = derivative(model, s);
  const k2 = derivative(model, add(s, k1, h / 2));
  const k3 = derivative(model, add(s, k2, h / 2));
  const k4 = derivative(model, add(s, k3, h));

  return [
    s[0] + (h / 6) * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]),
    s[1] + (h / 6) * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]),
    s[2] + (h / 6) * (k1[2] + 2 * k2[2] + 2 * k3[2] + k4[2]),
    s[3] + (h / 6) * (k1[3] + 2 * k2[3] + 2 * k3[3] + k4[3])
  ];
}

function add(s: State4, k: State4, h: number): State4 {
  return [s[0] + h * k[0], s[1] + h * k[1], s[2] + h * k[2], s[3] + h * k[3]];
}

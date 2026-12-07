/**
 * Trajectory solver.
 *
 *  - Ideal model: EXACT closed-form motion (spec section 38).
 *  - Drag models: fixed-step RK4 (spec section 39), stored as nodes and read
 *    back with cubic Hermite interpolation. Because the whole path is computed
 *    up front, the time scrubber can jump to ANY time - or step backwards -
 *    without re-integrating, and rendering is independent of the physics step.
 *
 * Both kinds implement the same Trajectory interface, so graphs, vectors and
 * readouts never need to know which one they are reading.
 */

import type {
  ProjectileExperiment, ProjectileSample, Trajectory, TrajectoryEvent,
  TrajectorySummary, Vector2
} from "./types.js";
import { assertValid } from "./validate.js";
import { buildModel, rk4Step, type MotionModel, type State4 } from "./models.js";
import { resolve, toDegrees, toRadians } from "./vector.js";

export const DEFAULT_TIME_STEP = 1 / 120;
export const DEFAULT_MAX_TIME = 600;

export interface SimulateOptions {
  /** Fixed RK4 step, seconds. 1/120 s is a starting point, not a guarantee (spec section 39). */
  timeStep?: number;
  /** Safety cap on simulated time, seconds. */
  maxTime?: number;
  /** "auto": analytic for ideal, RK4 for drag. "rk4": force RK4 (used by convergence tests). */
  method?: "auto" | "rk4";
}

// ------------------------------------------------------------- surfaces ----

export interface SurfaceGeometry {
  /** Height of the landing surface at horizontal position x. */
  heightAt(x: number): number;
  plane?: { xBase: number; xTop: number; tanBeta: number; betaDeg: number; length: number };
}

export function buildSurface(exp: ProjectileExperiment): SurfaceGeometry {
  const s = exp.surface;
  if (!s || s.type === "ground") return { heightAt: () => 0 };

  const beta = toRadians(s.angleDegrees);
  const tanBeta = Math.tan(beta);
  const { x, y } = exp.initialConditions;
  // The launch point lies ON the plane; the plane's base is down-slope of it.
  const xBase = x - y / tanBeta;
  const xTop = xBase + s.length * Math.cos(beta);

  return {
    plane: { xBase, xTop, tanBeta, betaDeg: s.angleDegrees, length: s.length },
    heightAt: px => (px >= xBase && px <= xTop ? (px - xBase) * tanBeta : 0)
  };
}

/** Ground-frame launch velocity (adds the vehicle speed when launched from a vehicle). */
export function launchVelocity(exp: ProjectileExperiment): Vector2 {
  const u = resolve(exp.initialConditions.speed, exp.initialConditions.angleDegrees);
  return { x: u.x + (exp.frame?.vehicleSpeed ?? 0), y: u.y };
}

function makeSample(
  model: MotionModel, t: number, x: number, y: number, vx: number, vy: number
): ProjectileSample {
  const a = model.accel(vx, vy);
  const f = model.force(vx, vy);
  return { time: t, x, y, vx, vy, ax: a.x, ay: a.y, speed: Math.hypot(vx, vy), fx: f.x, fy: f.y };
}

// ----------------------------------------------------------- base class ----

abstract class TrajectoryBase implements Trajectory {
  abstract readonly method: "analytic" | "rk4";
  abstract readonly duration: number;
  abstract stateAt(t: number): ProjectileSample;

  events: TrajectoryEvent[] = [];
  summary!: TrajectorySummary;
  warnings: string[] = [];
  timeStep?: number;

  constructor(
    readonly experiment: ProjectileExperiment,
    protected readonly surface: SurfaceGeometry
  ) {}

  /** Called by subclasses once `duration` and `stateAt` are ready. */
  protected finalise(apexTime: number | null): void {
    const launch = this.stateAt(0);
    const end = this.stateAt(this.duration);
    const g = this.experiment.environment.gravity;
    const apex = apexTime === null ? null : this.stateAt(apexTime);

    this.events = [{ kind: "launch", time: 0, state: launch }];
    if (apex && apexTime !== null) this.events.push({ kind: "apex", time: apexTime, state: apex });
    this.events.push({ kind: "landing", time: this.duration, state: end });

    const plane = this.surface.plane;
    const onPlane =
      !!plane &&
      end.x >= plane.xBase - 1e-9 && end.x <= plane.xTop + 1e-9 &&
      Math.abs(end.y - (end.x - plane.xBase) * plane.tanBeta) < 1e-6 * Math.max(1, Math.abs(end.y));

    this.summary = {
      flightTime: this.duration,
      apexTime,
      maxHeightAboveLaunch: apex ? apex.y - launch.y : 0,
      maxHeightAboveGround: apex ? apex.y : launch.y,
      range: end.x - launch.x,
      distanceAlongPlane: onPlane ? Math.hypot(end.x - launch.x, end.y - launch.y) : null,
      impact: {
        speed: end.speed,
        vx: end.vx,
        vy: end.vy,
        angleBelowHorizontalDeg: toDegrees(Math.atan2(-end.vy, end.vx))
      },
      pathLength: this.arcLength(),
      initialSpecificEnergy: 0.5 * launch.speed ** 2 + g * launch.y,
      finalSpecificEnergy: 0.5 * end.speed ** 2 + g * end.y
    };

    if (this.duration === 0) {
      this.warnings.push("The projectile is launched into the surface, so the flight time is zero.");
    }
  }

  /** Simpson's rule on speed: the true length of the curved path. */
  private arcLength(): number {
    if (this.duration === 0) return 0;
    const n = 2000;
    const h = this.duration / n;
    let sum = this.stateAt(0).speed + this.stateAt(this.duration).speed;
    for (let i = 1; i < n; i++) sum += (i % 2 ? 4 : 2) * this.stateAt(i * h).speed;
    return (sum * h) / 3;
  }
}

// -------------------------------------------------------------- ideal ------

/**
 * Spec section 38, verbatim in behaviour. Angle in RADIANS here because the
 * spec's example converts at the application boundary.
 */
export function calculateIdealProjectile(
  initialSpeed: number,
  angleRadians: number,
  gravity: number,
  initialHeight: number,
  time: number
) {
  const ux = initialSpeed * Math.cos(angleRadians);
  const uy = initialSpeed * Math.sin(angleRadians);

  const x = ux * time;
  const y = initialHeight + uy * time - 0.5 * gravity * time * time;

  const vx = ux;
  const vy = uy - gravity * time;

  return {
    position: { x, y },
    velocity: { x: vx, y: vy },
    acceleration: { x: 0, y: -gravity },
    speed: Math.hypot(vx, vy)
  };
}

class IdealTrajectory extends TrajectoryBase {
  readonly method = "analytic" as const;
  readonly duration: number;
  private readonly p0: Vector2;
  private readonly v0: Vector2;
  private readonly g: number;
  private readonly model: MotionModel;

  constructor(exp: ProjectileExperiment, surface: SurfaceGeometry, model: MotionModel) {
    super(exp, surface);
    this.model = model;
    this.g = exp.environment.gravity;
    this.p0 = { x: exp.initialConditions.x, y: exp.initialConditions.y };
    this.v0 = launchVelocity(exp);

    const { g, v0, p0 } = this;

    // Time to reach the ground (spec F18, valid for any launch height h0 >= 0).
    const tGround = Math.max(0, (v0.y + Math.sqrt(v0.y * v0.y + 2 * g * p0.y)) / g);
    let tEnd = tGround;

    const plane = surface.plane;
    if (plane) {
      // y0 + uy t - g t^2 / 2 = y0 + tan(beta) ux t   ->   t = 2 (uy - ux tan(beta)) / g
      const tPlane = (2 * (v0.y - v0.x * plane.tanBeta)) / g;
      if (tPlane <= 1e-12) tEnd = 0; // starts by moving into the plane
      else if (p0.x + v0.x * tPlane <= plane.xTop + 1e-9) tEnd = Math.min(tPlane, tGround);
      else {
        tEnd = tGround;
        this.warnings.push("The projectile leaves the end of the plane and lands on the ground.");
      }
    }

    this.duration = tEnd < 1e-12 ? 0 : tEnd;
    const apexT = v0.y / g;
    this.finalise(v0.y > 0 && apexT < this.duration - 1e-12 ? apexT : null);
  }

  stateAt(t: number): ProjectileSample {
    const tt = Math.min(Math.max(t, 0), this.duration);
    const { p0, v0, g } = this;
    return makeSample(
      this.model, tt,
      p0.x + v0.x * tt,
      p0.y + v0.y * tt - 0.5 * g * tt * tt,
      v0.x,
      v0.y - g * tt
    );
  }
}

// -------------------------------------------------------------- numeric ----

class NumericTrajectory extends TrajectoryBase {
  readonly method = "rk4" as const;
  readonly duration: number;

  private readonly T: number[] = [];
  private readonly X: number[] = [];
  private readonly Y: number[] = [];
  private readonly VX: number[] = [];
  private readonly VY: number[] = [];
  private readonly AX: number[] = [];
  private readonly AY: number[] = [];

  constructor(
    exp: ProjectileExperiment,
    surface: SurfaceGeometry,
    private readonly model: MotionModel,
    dt: number,
    maxTime: number
  ) {
    super(exp, surface);
    this.timeStep = dt;

    const v0 = launchVelocity(exp);
    let s: State4 = [exp.initialConditions.x, exp.initialConditions.y, v0.x, v0.y];
    let t = 0;
    this.push(t, s);

    const gap = (st: State4) => st[1] - surface.heightAt(st[0]);
    let landed = false;

    while (t < maxTime - 1e-12) {
      const h = Math.min(dt, maxTime - t);
      const next = rk4Step(model, s, h);

      if (gap(next) < 0) {
        // The surface was crossed inside this step: bisect on the step size.
        let lo = 0;
        let hi = h;
        for (let i = 0; i < 80; i++) {
          const mid = (lo + hi) / 2;
          if (gap(rk4Step(model, s, mid)) < 0) hi = mid;
          else lo = mid;
        }
        const hLand = (lo + hi) / 2;
        if (hLand > 1e-12) {
          s = rk4Step(model, s, hLand);
          t += hLand;
          this.push(t, s);
        }
        landed = true;
        break;
      }

      s = next;
      t += h;
      this.push(t, s);
    }

    this.duration = t;
    if (!landed) {
      this.warnings.push(
        `The projectile did not reach the surface within ${maxTime} s; the run was stopped there.`);
    }

    this.finalise(this.findApex());
  }

  private push(t: number, s: State4): void {
    const a = this.model.accel(s[2], s[3]);
    this.T.push(t); this.X.push(s[0]); this.Y.push(s[1]);
    this.VX.push(s[2]); this.VY.push(s[3]);
    this.AX.push(a.x); this.AY.push(a.y);
  }

  stateAt(t: number): ProjectileSample {
    const n = this.T.length;
    const tt = Math.min(Math.max(t, 0), this.duration);
    if (n === 1) return this.node(0);

    let lo = 0;
    let hi = n - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (this.T[mid] <= tt) lo = mid;
      else hi = mid;
    }

    const h = this.T[hi] - this.T[lo];
    const s = h > 0 ? (tt - this.T[lo]) / h : 0;
    const s2 = s * s;
    const s3 = s2 * s;
    const h00 = 2 * s3 - 3 * s2 + 1;
    const h10 = s3 - 2 * s2 + s;
    const h01 = -2 * s3 + 3 * s2;
    const h11 = s3 - s2;

    // Position: Hermite on (position, velocity). Velocity: Hermite on (velocity, acceleration).
    const x = h00 * this.X[lo] + h10 * h * this.VX[lo] + h01 * this.X[hi] + h11 * h * this.VX[hi];
    const y = h00 * this.Y[lo] + h10 * h * this.VY[lo] + h01 * this.Y[hi] + h11 * h * this.VY[hi];
    const vx = h00 * this.VX[lo] + h10 * h * this.AX[lo] + h01 * this.VX[hi] + h11 * h * this.AX[hi];
    const vy = h00 * this.VY[lo] + h10 * h * this.AY[lo] + h01 * this.VY[hi] + h11 * h * this.AY[hi];

    return makeSample(this.model, tt, x, y, vx, vy);
  }

  private node(i: number): ProjectileSample {
    return makeSample(this.model, this.T[i], this.X[i], this.Y[i], this.VX[i], this.VY[i]);
  }

  /** First time the vertical velocity crosses zero from positive to negative. */
  private findApex(): number | null {
    for (let i = 0; i < this.T.length - 1; i++) {
      if (this.VY[i] > 0 && this.VY[i + 1] <= 0) {
        let lo = this.T[i];
        let hi = this.T[i + 1];
        for (let k = 0; k < 80; k++) {
          const mid = (lo + hi) / 2;
          if (this.stateAt(mid).vy > 0) lo = mid;
          else hi = mid;
        }
        return (lo + hi) / 2;
      }
    }
    return null;
  }
}

// ------------------------------------------------------------ public API ---

export function simulate(exp: ProjectileExperiment, opts: SimulateOptions = {}): Trajectory {
  const issues = assertValid(exp);

  const dt = opts.timeStep ?? DEFAULT_TIME_STEP;
  if (!Number.isFinite(dt) || dt < 1e-5 || dt > 0.1) {
    throw new RangeError("timeStep must be between 0.00001 s and 0.1 s");
  }
  const maxTime = opts.maxTime ?? DEFAULT_MAX_TIME;

  const surface = buildSurface(exp);
  const model = buildModel(exp);

  const trajectory: TrajectoryBase =
    exp.model === "ideal" && opts.method !== "rk4"
      ? new IdealTrajectory(exp, surface, model)
      : new NumericTrajectory(exp, surface, model, dt, maxTime);

  trajectory.warnings.unshift(
    ...issues.filter(i => i.severity === "warning").map(i => i.message));
  return trajectory;
}

/**
 * Spec section 43: a synchronised dataset for graphs, tables and export.
 * Event times (apex, landing) are always included so peaks are not missed.
 */
export function sampleDataset(trajectory: Trajectory, count = 240): ProjectileSample[] {
  const times = new Set<number>();
  const n = Math.max(2, count);
  for (let i = 0; i < n; i++) times.add((trajectory.duration * i) / (n - 1));
  trajectory.events.forEach(e => times.add(e.time));
  return [...times].sort((a, b) => a - b).map(t => trajectory.stateAt(t));
}

/** Convenience: simulate several independent particles (spec section 53). */
export function simulateMany(
  experiments: ProjectileExperiment[],
  opts: SimulateOptions = {}
): Trajectory[] {
  // Each particle gets its own state; nothing is shared between runs.
  return experiments.map(e => simulate(e, opts));
}

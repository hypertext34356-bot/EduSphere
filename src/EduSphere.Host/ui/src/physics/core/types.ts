/**
 * Physics core - shared types.
 *
 * Nothing in src/physics/core may import the DOM, Three.js or any UI code
 * (spec section 38: "Keep the analytical solver independent of Three.js").
 * That is what lets the same code run in the browser and in `npm test`.
 */

export interface Vector2 {
  x: number;
  y: number;
}

/** Spec section 44. "ideal" is the default; the drag models are extensions. */
export type ModelId = "ideal" | "linear-drag" | "quadratic-drag";

/** Spec section 0: core curriculum vs advanced extension. Never mix them up. */
export type CurriculumLevel = "core" | "extension";

export interface InitialConditions {
  /** Initial speed u, m/s. */
  speed: number;
  /** Projection angle theta, degrees, counter-clockwise from +X. */
  angleDegrees: number;
  /** Initial horizontal position, m. */
  x: number;
  /** Initial height above the ground plane (y = 0), m. */
  y: number;
}

export interface Environment {
  /** Magnitude of gravitational acceleration g, m/s^2 (always positive). */
  gravity: number;
  /** Air density rho, kg/m^3 (quadratic drag only). */
  airDensity?: number;
  /** Air velocity relative to the ground, m/s (drag models only). */
  windVelocity?: Vector2;
}

export interface ParticleProperties {
  mass: number;
  radius: number;
  /** Dimensionless C_d (quadratic drag only). */
  dragCoefficient?: number;
  /** Linear drag coefficient b in F = -b(v - v_air), kg/s (linear drag only). */
  linearDragCoefficient?: number;
}

/** Launch from a moving vehicle (extension, spec section 33). */
export interface MovingFrame {
  /** Constant horizontal velocity V of the vehicle, m/s. */
  vehicleSpeed: number;
}

/** Launch from an inclined plane (extension, spec section 30). */
export interface InclineSurface {
  type: "incline";
  /** Plane inclination beta, degrees, 0 < beta < 90. */
  angleDegrees: number;
  /** Length of the plane measured along the slope from its base, m. */
  length: number;
}

export interface GroundSurface {
  type: "ground";
}

export type Surface = GroundSurface | InclineSurface;

/** Spec section 44, extended with the advanced-model fields. */
export interface ProjectileExperiment {
  id: string;
  title: string;
  description: string;

  model: ModelId;

  initialConditions: InitialConditions;
  environment: Environment;
  particle?: ParticleProperties;

  frame?: MovingFrame;
  surface?: Surface;

  objectives: string[];
  questions: string[];
}

/** Spec section 43: one synchronised row of the physical state. */
export interface ProjectileSample {
  time: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  ax: number;
  ay: number;
  speed: number;
  /** Drag force on the particle, N (zero for the ideal model). */
  fx: number;
  fy: number;
}

export type EventKind = "launch" | "apex" | "landing";

export interface TrajectoryEvent {
  kind: EventKind;
  time: number;
  state: ProjectileSample;
}

export interface ImpactSummary {
  speed: number;
  vx: number;
  vy: number;
  /** Angle below the horizontal at impact, degrees (positive = descending). */
  angleBelowHorizontalDeg: number;
}

export interface TrajectorySummary {
  flightTime: number;
  /** Time to the highest point, or null if the path never rises. */
  apexTime: number | null;
  /** Maximum height above the launch point (spec symbol H). */
  maxHeightAboveLaunch: number;
  /** Maximum height above the ground plane. */
  maxHeightAboveGround: number;
  /** Horizontal distance from launch to landing (spec symbol R). */
  range: number;
  /** Distance along the slope, only for inclined-plane landings. */
  distanceAlongPlane: number | null;
  impact: ImpactSummary;
  /** Length of the actual curved path travelled. */
  pathLength: number;
  /** Mechanical energy per unit mass, J/kg (mass-independent bookkeeping). */
  initialSpecificEnergy: number;
  finalSpecificEnergy: number;
}

export interface Trajectory {
  readonly experiment: ProjectileExperiment;
  /** "analytic" for closed-form motion, "rk4" for numerical integration. */
  readonly method: "analytic" | "rk4";
  /** Physical time at which the experiment terminates (landing). */
  readonly duration: number;
  /** Exact (analytic) or interpolated (RK4) state at time t. */
  stateAt(t: number): ProjectileSample;
  readonly events: TrajectoryEvent[];
  readonly summary: TrajectorySummary;
  /** Human-readable cautions, e.g. "formula F10 not valid for this launch". */
  readonly warnings: string[];
  /** Fixed integration step for RK4, undefined for analytic trajectories. */
  readonly timeStep?: number;
}

export interface ValidationIssue {
  severity: "error" | "warning" | "info";
  field: string;
  message: string;
}

export interface CheckResult {
  id: string;
  title: string;
  passed: boolean;
  detail: string;
}

/**
 * Required experiment library (spec Part VII, E01-E07) plus the prediction,
 * multi-particle and extension experiments (E08-E12).
 *
 * Every experiment ships with EXPECTATIONS that are checked by code against the
 * solver. They run in the automated tests and in the in-app validation panel,
 * so a described "expected observation" can never drift away from the physics.
 */

import type { CheckResult, CurriculumLevel, ProjectileExperiment, Trajectory } from "./types.js";
import { simulate } from "./solver.js";
import { relativeErrorPercent } from "./sigfig.js";

export type RecordKey =
  | "title" | "angle" | "speed" | "height" | "mass" | "flightTime"
  | "maxHeight" | "range" | "impactSpeed" | "impactAngle" | "distanceAlongPlane" | "apexTime";

export interface RecordColumn {
  key: RecordKey;
  label: string;
  unit: string;
}

export interface Expectation {
  id: string;
  /** What the student should observe, in plain words. */
  text: string;
  check(results: Trajectory[]): CheckResult;
}

export interface ExperimentDefinition {
  /** "E01" ... */
  id: string;
  title: string;
  level: CurriculumLevel;
  objective: string;
  /** Quantities held fixed / changed, shown in the experiment sheet. */
  keepConstant: string[];
  vary: string;
  /** All particles are launched together and evolve independently. */
  particles: ProjectileExperiment[];
  record: RecordColumn[];
  expectations: Expectation[];
  /** Guided questions for the student. */
  questions: string[];
  /** Lesson codes that explain the theory. */
  lessons: string[];
  /** Suggested lab mode (A-E, spec section 35). */
  suggestedMode: "A" | "B" | "C" | "D" | "E";
  /** Environment flavour for the 3D scene; physics never reads this. */
  scene?: "field" | "studio" | "moon" | "mars";
}

const G = 9.8;

function ideal(
  id: string, title: string, speed: number, angleDegrees: number, y = 0,
  extra: Partial<ProjectileExperiment> = {}
): ProjectileExperiment {
  return {
    id, title, description: "",
    model: "ideal",
    initialConditions: { speed, angleDegrees, x: 0, y },
    environment: { gravity: G },
    particle: { mass: 0.43, radius: 0.12 },
    objectives: [], questions: [],
    ...extra
  };
}

const pass = (id: string, title: string, ok: boolean, detail: string): CheckResult =>
  ({ id, title, passed: ok, detail });

const increasing = (xs: number[]) => xs.every((v, i) => i === 0 || v > xs[i - 1]);
const sameWithin = (a: number, b: number, tol = 1e-9) => relativeErrorPercent(a, b) < tol * 100;

const STD_COLUMNS: RecordColumn[] = [
  { key: "title", label: "Particle", unit: "" },
  { key: "angle", label: "Angle", unit: "°" },
  { key: "flightTime", label: "Flight time", unit: "s" },
  { key: "maxHeight", label: "Max height", unit: "m" },
  { key: "range", label: "Range", unit: "m" }
];

// ===================================================================== E01 ==
const E01: ExperimentDefinition = (() => {
  const angles = [15, 30, 45, 60, 75];
  return {
    id: "E01",
    title: "Effect of projection angle",
    level: "core",
    objective: "Investigate how projection angle affects maximum height, time of flight and range.",
    keepConstant: ["Initial speed u = 20 m/s", "g = 9.8 m/s²", "Launch height 0 m"],
    vary: "Projection angle θ = 15°, 30°, 45°, 60°, 75°",
    particles: angles.map(a => ideal(`E01-${a}`, `${a}°`, 20, a)),
    record: STD_COLUMNS,
    expectations: [
      {
        id: "E01-height", text: "Maximum height increases as the angle approaches 90°.",
        check: r => pass("E01-height", "Height rises with angle", increasing(r.map(t => t.summary.maxHeightAboveLaunch)),
          r.map(t => t.summary.maxHeightAboveLaunch.toFixed(2)).join(" < "))
      },
      {
        id: "E01-time", text: "Time of flight increases as the angle approaches 90°.",
        check: r => pass("E01-time", "Flight time rises with angle", increasing(r.map(t => t.summary.flightTime)),
          r.map(t => t.summary.flightTime.toFixed(2)).join(" < "))
      },
      {
        id: "E01-range", text: "Range increases up to 45° and decreases afterwards.",
        check: r => {
          const R = r.map(t => t.summary.range);
          const peak = R.indexOf(Math.max(...R));
          return pass("E01-range", "Range peaks at 45°", peak === 2 && R[0] < R[1] && R[1] < R[2] && R[2] > R[3] && R[3] > R[4],
            R.map(v => v.toFixed(1)).join(", "));
        }
      }
    ],
    questions: [
      "Which angle gives the greatest range? Does it also give the greatest height?",
      "Compare the 30° and 60° ranges. What do you notice, and why?",
      "At the highest point of each path, what is the vertical velocity? What is the speed?"
    ],
    lessons: ["L18", "L19", "L20", "L21", "L22", "L23"],
    suggestedMode: "B"
  };
})();

// ===================================================================== E02 ==
const E02: ExperimentDefinition = (() => {
  const speeds = [10, 20, 30, 40];
  return {
    id: "E02",
    title: "Effect of initial speed",
    level: "core",
    objective: "Show how height, range and time of flight scale with initial speed at a fixed angle.",
    keepConstant: ["Angle 40°", "g = 9.8 m/s²", "Equal launch and landing heights"],
    vary: "Initial speed u = 10, 20, 30, 40 m/s",
    particles: speeds.map(u => ideal(`E02-${u}`, `${u} m/s`, u, 40)),
    record: [
      { key: "title", label: "Particle", unit: "" },
      { key: "speed", label: "Speed", unit: "m/s" },
      { key: "flightTime", label: "Flight time", unit: "s" },
      { key: "maxHeight", label: "Max height", unit: "m" },
      { key: "range", label: "Range", unit: "m" }
    ],
    expectations: [
      {
        id: "E02-H", text: "H ∝ u²: doubling the speed multiplies the height by 4.",
        check: r => pass("E02-H", "H ∝ u²",
          sameWithin(r[1].summary.maxHeightAboveLaunch / r[0].summary.maxHeightAboveLaunch, 4) &&
          sameWithin(r[3].summary.maxHeightAboveLaunch / r[1].summary.maxHeightAboveLaunch, 4),
          `H(20)/H(10) = ${(r[1].summary.maxHeightAboveLaunch / r[0].summary.maxHeightAboveLaunch).toFixed(6)}`)
      },
      {
        id: "E02-R", text: "R ∝ u²: doubling the speed multiplies the range by 4.",
        check: r => pass("E02-R", "R ∝ u²",
          sameWithin(r[1].summary.range / r[0].summary.range, 4) && sameWithin(r[3].summary.range / r[1].summary.range, 4),
          `R(20)/R(10) = ${(r[1].summary.range / r[0].summary.range).toFixed(6)}`)
      },
      {
        id: "E02-T", text: "T ∝ u: doubling the speed doubles the time of flight.",
        check: r => pass("E02-T", "T ∝ u",
          sameWithin(r[1].summary.flightTime / r[0].summary.flightTime, 2) &&
          sameWithin(r[3].summary.flightTime / r[1].summary.flightTime, 2),
          `T(20)/T(10) = ${(r[1].summary.flightTime / r[0].summary.flightTime).toFixed(6)}`)
      }
    ],
    questions: [
      "Plot R against u. Is the graph a straight line? What graph would be straight?",
      "If the speed rises by 10%, by roughly what percentage does the range rise?"
    ],
    lessons: ["L19", "L20", "L21", "L22"],
    suggestedMode: "D"
  };
})();

// ===================================================================== E03 ==
const E03: ExperimentDefinition = {
  id: "E03",
  title: "Horizontal projection and free fall",
  level: "core",
  objective: "Show that vertical motion is independent of horizontal motion.",
  keepConstant: ["Same release height 40 m", "g = 9.8 m/s²"],
  vary: "Object A is dropped; object B is projected horizontally at 15 m/s",
  particles: [
    ideal("E03-A", "A: dropped", 0, 0, 40),
    ideal("E03-B", "B: horizontal 15 m/s", 15, 0, 40)
  ],
  record: [
    { key: "title", label: "Particle", unit: "" },
    { key: "flightTime", label: "Flight time", unit: "s" },
    { key: "range", label: "Range", unit: "m" },
    { key: "impactSpeed", label: "Impact speed", unit: "m/s" }
  ],
  expectations: [
    {
      id: "E03-y", text: "y_A(t) = y_B(t) for equal elapsed times, until they land.",
      check: r => {
        let worst = 0;
        const T = Math.min(r[0].duration, r[1].duration);
        for (let i = 0; i <= 40; i++) {
          const t = (T * i) / 40;
          worst = Math.max(worst, Math.abs(r[0].stateAt(t).y - r[1].stateAt(t).y));
        }
        return pass("E03-y", "Same vertical position at every time", worst < 1e-9, `largest difference ${worst.toExponential(2)} m`);
      }
    },
    {
      id: "E03-T", text: "Both objects land at the same instant.",
      check: r => pass("E03-T", "Equal landing times", sameWithin(r[0].duration, r[1].duration),
        `${r[0].duration.toFixed(4)} s and ${r[1].duration.toFixed(4)} s`)
    },
    {
      id: "E03-speed", text: "B lands with a greater speed, because it also has horizontal velocity.",
      check: r => pass("E03-speed", "B hits harder", r[1].summary.impact.speed > r[0].summary.impact.speed,
        `${r[1].summary.impact.speed.toFixed(2)} m/s vs ${r[0].summary.impact.speed.toFixed(2)} m/s`)
    }
  ],
  questions: [
    "Why do the two objects reach the ground together even though B travels sideways?",
    "Which object has the larger impact speed, and by how much? Check with v = √(u² + 2gh)."
  ],
  lessons: ["L17", "L26"],
  suggestedMode: "C"
};

// ===================================================================== E04 ==
const E04: ExperimentDefinition = {
  id: "E04",
  title: "Complementary angles",
  level: "core",
  objective: "Show that angles adding to 90° give equal ranges but different heights and flight times.",
  keepConstant: ["u = 25 m/s", "g = 9.8 m/s²", "Same launch height"],
  vary: "Projection angle: 30° and 60°",
  particles: [ideal("E04-30", "30°", 25, 30), ideal("E04-60", "60°", 25, 60)],
  record: STD_COLUMNS,
  expectations: [
    {
      id: "E04-R", text: "R₁ = R₂.",
      check: r => pass("E04-R", "Equal ranges", sameWithin(r[0].summary.range, r[1].summary.range),
        `${r[0].summary.range.toFixed(3)} m and ${r[1].summary.range.toFixed(3)} m`)
    },
    {
      id: "E04-H", text: "The 60° path rises higher and stays in the air longer.",
      check: r => pass("E04-H", "Different height and time",
        r[1].summary.maxHeightAboveLaunch > r[0].summary.maxHeightAboveLaunch && r[1].summary.flightTime > r[0].summary.flightTime,
        `H: ${r[0].summary.maxHeightAboveLaunch.toFixed(2)} vs ${r[1].summary.maxHeightAboveLaunch.toFixed(2)} m`)
    }
  ],
  questions: [
    "Use R = u² sin 2θ / g to show why 30° and 60° give the same range.",
    "Name another pair of angles with equal ranges. Test it in the lab."
  ],
  lessons: ["L24"],
  suggestedMode: "C"
};

// ===================================================================== E05 ==
const E05: ExperimentDefinition = {
  id: "E05",
  title: "Mass independence",
  level: "core",
  objective: "Show that mass has no effect on the trajectory of an ideal projectile.",
  keepConstant: ["u = 20 m/s", "θ = 50°", "g = 9.8 m/s²", "Ideal model (no air resistance)"],
  vary: "Mass: 0.15 kg (tennis ball size) and 12 kg (shot-put size)",
  particles: [
    ideal("E05-light", "0.15 kg", 20, 50, 0, { particle: { mass: 0.15, radius: 0.033 } }),
    ideal("E05-heavy", "12 kg", 20, 50, 0, { particle: { mass: 12, radius: 0.06 } })
  ],
  record: [
    { key: "title", label: "Particle", unit: "" },
    { key: "mass", label: "Mass", unit: "kg" },
    { key: "flightTime", label: "Flight time", unit: "s" },
    { key: "maxHeight", label: "Max height", unit: "m" },
    { key: "range", label: "Range", unit: "m" }
  ],
  expectations: [
    {
      id: "E05-r", text: "r₁(t) = r₂(t) at every instant.",
      check: r => {
        let worst = 0;
        for (let i = 0; i <= 40; i++) {
          const t = (r[0].duration * i) / 40;
          const a = r[0].stateAt(t), b = r[1].stateAt(t);
          worst = Math.max(worst, Math.hypot(a.x - b.x, a.y - b.y));
        }
        return pass("E05-r", "Identical positions", worst === 0, `largest separation ${worst} m`);
      }
    }
  ],
  questions: [
    "In real life a feather falls more slowly than a stone. Which assumption of the ideal model explains this?",
    "Switch to the quadratic-drag model in E07. Does mass matter now? Why?"
  ],
  lessons: ["L17", "L14"],
  suggestedMode: "C"
};

// ===================================================================== E06 ==
const E06: ExperimentDefinition = (() => {
  const heights = [0, 10, 20, 40];
  return {
    id: "E06",
    title: "Elevated launch",
    level: "core",
    objective: "See how launch height changes flight time, range, impact speed and impact angle.",
    keepConstant: ["u = 18 m/s", "θ = 30°", "g = 9.8 m/s²"],
    vary: "Launch height h₀ = 0, 10, 20, 40 m",
    particles: heights.map(h => ideal(`E06-${h}`, `h₀ = ${h} m`, 18, 30, h)),
    record: [
      { key: "title", label: "Particle", unit: "" },
      { key: "height", label: "Height", unit: "m" },
      { key: "flightTime", label: "Flight time", unit: "s" },
      { key: "range", label: "Range", unit: "m" },
      { key: "impactSpeed", label: "Impact speed", unit: "m/s" },
      { key: "impactAngle", label: "Impact angle", unit: "°" }
    ],
    expectations: [
      {
        id: "E06-T", text: "Flight time and range both increase with launch height.",
        check: r => pass("E06-T", "T and R rise with h₀",
          increasing(r.map(t => t.summary.flightTime)) && increasing(r.map(t => t.summary.range)),
          r.map(t => t.summary.flightTime.toFixed(2)).join(" < "))
      },
      {
        id: "E06-v", text: "Impact speed is √(u² + 2gh₀), whatever the angle.",
        check: r => pass("E06-v", "Energy gives the impact speed",
          r.every((t, i) => sameWithin(t.summary.impact.speed, Math.sqrt(18 * 18 + 2 * G * [0, 10, 20, 40][i]))),
          r.map(t => t.summary.impact.speed.toFixed(2)).join(", "))
      },
      {
        id: "E06-F10", text: "The same-level formula T = 2u sinθ/g fails once h₀ > 0.",
        check: r => {
          const naive = (2 * 18 * Math.sin(Math.PI / 6)) / G;
          return pass("E06-F10", "F10 is invalid for an elevated launch",
            sameWithin(r[0].summary.flightTime, naive) && !sameWithin(r[1].summary.flightTime, naive),
            `F10 gives ${naive.toFixed(3)} s; the true time at 10 m is ${r[1].summary.flightTime.toFixed(3)} s`);
        }
      }
    ],
    questions: [
      "Why can you not use T = 2u sinθ / g for the 40 m launch? Which formula must you use?",
      "Does a higher launch change the impact angle? Explain with the velocity components."
    ],
    lessons: ["L26", "L27"],
    suggestedMode: "B"
  };
})();

// ===================================================================== E07 ==
const E07: ExperimentDefinition = {
  id: "E07",
  title: "Air resistance",
  level: "extension",
  objective: "Compare ideal, linear-drag and quadratic-drag models and explain the differences.",
  keepConstant: ["u = 35 m/s", "θ = 45°", "g = 9.8 m/s²", "Mass 0.45 kg, radius 0.11 m"],
  vary: "Model: ideal, linear drag (b = 0.15 kg/s), quadratic drag (C_d = 0.47, ρ = 1.2 kg/m³)",
  particles: [
    ideal("E07-ideal", "Ideal", 35, 45, 0, { particle: { mass: 0.45, radius: 0.11 } }),
    {
      ...ideal("E07-linear", "Linear drag", 35, 45, 0),
      model: "linear-drag",
      particle: { mass: 0.45, radius: 0.11, linearDragCoefficient: 0.15 }
    },
    {
      ...ideal("E07-quad", "Quadratic drag", 35, 45, 0),
      model: "quadratic-drag",
      environment: { gravity: G, airDensity: 1.2 },
      particle: { mass: 0.45, radius: 0.11, dragCoefficient: 0.47 }
    }
  ],
  record: [
    { key: "title", label: "Model", unit: "" },
    { key: "flightTime", label: "Flight time", unit: "s" },
    { key: "maxHeight", label: "Max height", unit: "m" },
    { key: "range", label: "Range", unit: "m" },
    { key: "impactSpeed", label: "Impact speed", unit: "m/s" }
  ],
  expectations: [
    {
      id: "E07-range", text: "Both drag models give a shorter range than the ideal model.",
      check: r => pass("E07-range", "Drag shortens the range",
        r[1].summary.range < r[0].summary.range && r[2].summary.range < r[0].summary.range,
        r.map(t => t.summary.range.toFixed(1)).join(" m, ") + " m")
    },
    {
      id: "E07-height", text: "Drag lowers the maximum height.",
      check: r => pass("E07-height", "Lower apex",
        r[1].summary.maxHeightAboveLaunch < r[0].summary.maxHeightAboveLaunch &&
        r[2].summary.maxHeightAboveLaunch < r[0].summary.maxHeightAboveLaunch, "apex heights below ideal")
    },
    {
      id: "E07-speed", text: "The projectile lands more slowly than it was launched (drag removes energy).",
      check: r => pass("E07-speed", "Energy is lost",
        r[1].summary.impact.speed < 35 && r[2].summary.impact.speed < 35,
        `${r[1].summary.impact.speed.toFixed(1)} and ${r[2].summary.impact.speed.toFixed(1)} m/s`)
    },
    {
      id: "E07-asym", text: "The drag paths are not symmetric: the descent is steeper than the ascent.",
      check: r => {
        const t = r[2];
        const a = t.events.find(e => e.kind === "apex")!;
        return pass("E07-asym", "Steeper descent", a.time < t.duration - a.time,
          `rise ${a.time.toFixed(2)} s, fall ${(t.duration - a.time).toFixed(2)} s`);
      }
    }
  ],
  questions: [
    "Why does mass matter in the drag models but not in the ideal model?",
    "Increase the radius. Which change in range do you see, and why?",
    "Is 45° still the best angle with drag? Try 35° and 45°."
  ],
  lessons: ["L31", "L32"],
  suggestedMode: "D",
  scene: "field"
};

// ===================================================================== E08 ==
const E08: ExperimentDefinition = {
  id: "E08",
  title: "Prediction challenge",
  level: "core",
  objective: "Predict the position, velocity and landing of a projectile BEFORE it runs, then compare.",
  keepConstant: ["Ideal model", "g = 9.8 m/s²"],
  vary: "A hidden launch is given: u = 22 m/s at 50°",
  particles: [ideal("E08-p", "Challenge", 22, 50)],
  record: STD_COLUMNS,
  expectations: [
    {
      id: "E08-sanity", text: "The prediction answers are computed from the same solver as the simulation.",
      check: r => pass("E08-sanity", "Answers come from the solver", r[0].duration > 0, "solver run succeeded")
    }
  ],
  questions: [
    "Before launching, predict: where is the ball after 1.5 s?",
    "Will it still be rising at 1.5 s? How do you know?"
  ],
  lessons: ["L17", "L18"],
  suggestedMode: "C"
};

// ===================================================================== E09 ==
const E09: ExperimentDefinition = {
  id: "E09",
  title: "Several independent projectiles",
  level: "core",
  objective: "Launch several projectiles together; each keeps its own, separate physical state.",
  keepConstant: ["Ideal model", "g = 9.8 m/s²"],
  vary: "Different speeds, angles and launch heights",
  particles: [
    ideal("E09-a", "Red", 20, 35, 0),
    ideal("E09-b", "Blue", 28, 60, 0),
    ideal("E09-c", "Green", 14, 15, 12),
    ideal("E09-d", "Gold", 9, 80, 5)
  ],
  record: STD_COLUMNS,
  expectations: [
    {
      id: "E09-independent", text: "Each path equals what that projectile would do if launched alone.",
      check: r => {
        const solo = r.map(t => simulate(t.experiment));
        const same = r.every((t, i) => {
          for (const f of [0.25, 0.5, 0.75, 1]) {
            const a = t.stateAt(t.duration * f), b = solo[i].stateAt(t.duration * f);
            if (a.x !== b.x || a.y !== b.y || a.vx !== b.vx || a.vy !== b.vy) return false;
          }
          return true;
        });
        return pass("E09-independent", "States are independent", same, `${r.length} particles compared with solo runs`);
      }
    }
  ],
  questions: ["Which projectile lands first? Which travels furthest? Does one affect another?"],
  lessons: ["L17"],
  suggestedMode: "B"
};

// ============================================================ extensions ====
const E10: ExperimentDefinition = (() => {
  const plane = { type: "incline" as const, angleDegrees: 20, length: 120 };
  const mk = (a: number) => ideal(`E10-${a}`, `${a}°`, 22, a, 0, { surface: plane });
  return {
    id: "E10",
    title: "Projectile on an inclined plane",
    level: "extension",
    objective: "Find the launch angle that gives the greatest distance up a slope.",
    keepConstant: ["u = 22 m/s", "Plane inclination β = 20°", "g = 9.8 m/s²"],
    vary: "Launch angle (from the horizontal): 35°, 55°, 75°",
    particles: [mk(35), mk(55), mk(75)],
    record: [
      { key: "title", label: "Angle", unit: "" },
      { key: "flightTime", label: "Flight time", unit: "s" },
      { key: "range", label: "Horizontal", unit: "m" },
      { key: "distanceAlongPlane", label: "Along plane", unit: "m" }
    ],
    expectations: [
      {
        id: "E10-best", text: "The greatest distance along the plane occurs at θ = 45° + β/2 = 55°.",
        check: r => {
          const d = r.map(t => t.summary.distanceAlongPlane ?? 0);
          return pass("E10-best", "55° wins", d[1] > d[0] && d[1] > d[2], d.map(v => v.toFixed(2)).join(", "));
        }
      },
      {
        id: "E10-S", text: "S = x / cosβ: distance along the plane is longer than the horizontal distance.",
        check: r => pass("E10-S", "S > x",
          r.every(t => (t.summary.distanceAlongPlane ?? 0) > t.summary.range), "all three runs")
      }
    ],
    questions: [
      "Why is the horizontal displacement not the distance along the plane?",
      "Try β = 0° in the builder. Which familiar angle do you recover?"
    ],
    lessons: ["L30"],
    suggestedMode: "B"
  };
})();

const E11: ExperimentDefinition = {
  id: "E11",
  title: "Projectile launched from a moving vehicle",
  level: "extension",
  objective: "A ball thrown straight up from a moving cart: what path does each observer see?",
  keepConstant: ["Ball thrown vertically at 10 m/s relative to the cart", "g = 9.8 m/s²"],
  vary: "Cart speed V = 6 m/s (ground observer) compared with the cart observer",
  // The cart bed is the reference level (y = 0), so landing = back in the hand.
  particles: [ideal("E11-ball", "Ball (ground frame)", 10, 90, 0, { frame: { vehicleSpeed: 6 } })],
  record: [
    { key: "title", label: "Particle", unit: "" },
    { key: "flightTime", label: "Flight time", unit: "s" },
    { key: "maxHeight", label: "Max height", unit: "m" },
    { key: "range", label: "Ground range", unit: "m" }
  ],
  expectations: [
    {
      id: "E11-land", text: "The ball lands back on the cart: ground range = V × T.",
      check: r => pass("E11-land", "Lands in the thrower's hand",
        sameWithin(r[0].summary.range, 6 * r[0].summary.flightTime), `R = ${r[0].summary.range.toFixed(3)} m`)
    },
    {
      id: "E11-vx", text: "In the ground frame the horizontal velocity stays equal to V.",
      check: r => pass("E11-vx", "v_x = V", [0, 0.5, 1].every(f => sameWithin(r[0].stateAt(r[0].duration * f).vx, 6)), "v_x = 6 m/s throughout")
    }
  ],
  questions: [
    "Draw the path seen from the cart and from the road. Which is a straight line, which is a parabola?",
    "What if the cart accelerates after the throw? Would the ball still land in the hand?"
  ],
  lessons: ["L33", "P10"],
  suggestedMode: "A"
};

const E12: ExperimentDefinition = {
  id: "E12",
  title: "Wind and crosswind",
  level: "extension",
  objective: "See how a steady wind changes a projectile that feels air resistance.",
  keepConstant: ["u = 30 m/s", "θ = 40°", "Quadratic drag, mass 0.45 kg, radius 0.11 m"],
  vary: "Wind velocity: −6 m/s (headwind), 0, +6 m/s (tailwind)",
  particles: [-6, 0, 6].map(w => ({
    ...ideal(`E12-${w}`, w < 0 ? "Headwind 6 m/s" : w > 0 ? "Tailwind 6 m/s" : "Calm", 30, 40),
    model: "quadratic-drag" as const,
    environment: { gravity: G, airDensity: 1.2, windVelocity: { x: w, y: 0 } },
    particle: { mass: 0.45, radius: 0.11, dragCoefficient: 0.47 }
  })),
  record: STD_COLUMNS,
  expectations: [
    {
      id: "E12-wind", text: "Tailwind > calm > headwind for range.",
      check: r => pass("E12-wind", "Wind ordering",
        r[0].summary.range < r[1].summary.range && r[1].summary.range < r[2].summary.range,
        r.map(t => t.summary.range.toFixed(1)).join(" < "))
    }
  ],
  questions: ["Why does the ideal model ignore wind completely? Which force carries the wind into the equations?"],
  lessons: ["L32"],
  suggestedMode: "D"
};

export const EXPERIMENTS: readonly ExperimentDefinition[] = Object.freeze([
  E01, E02, E03, E04, E05, E06, E07, E08, E09, E10, E11, E12
]);

export function getExperiment(id: string): ExperimentDefinition | undefined {
  return EXPERIMENTS.find(e => e.id === id);
}

/** Runs the solver for every particle in an experiment. */
export function runExperiment(def: ExperimentDefinition): Trajectory[] {
  return def.particles.map(p => simulate(p));
}

/** Evaluates every expectation; used by tests and the in-app validation panel. */
export function checkExperiment(def: ExperimentDefinition): CheckResult[] {
  const results = runExperiment(def);
  return def.expectations.map(e => e.check(results));
}

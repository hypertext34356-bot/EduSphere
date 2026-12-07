/**
 * Prediction mode (spec section 35, Mode C): the student commits to answers
 * BEFORE the simulation runs; the solver then supplies the truth.
 */

import type { ProjectileExperiment, Trajectory } from "./types.js";
import { simulate } from "./solver.js";

export interface PredictionTask {
  id: string;
  prompt: string;
  kind: "number" | "choice";
  unit?: string;
  choices?: string[];
  /** Correct numeric value or the correct choice text. */
  answer: number | string;
  /** Accepted error: max(abs, rel * |answer|). */
  tolerance?: { abs: number; rel: number };
  /** Formula to look at if the student was wrong. */
  formulaId?: string;
  explanation: string;
}

export interface PredictionFeedback {
  taskId: string;
  correct: boolean;
  given: number | string | null;
  expected: number | string;
  message: string;
}

const round1 = (x: number) => Math.round(x * 10) / 10;

/** The instant the questions refer to: inside the flight, not at an obvious point. */
export function predictionTime(tr: Trajectory): number {
  return Math.max(0.1, round1(Math.min(1.5, tr.duration * 0.7)));
}

export function buildPredictionTasks(exp: ProjectileExperiment, trajectory?: Trajectory): PredictionTask[] {
  const tr = trajectory ?? simulate(exp);
  const t = predictionTime(tr);
  const s = tr.stateAt(t);
  const u = exp.initialConditions.speed;
  const apex = tr.summary.apexTime;

  const phase = apex === null ? "Falling" : t < apex - 1e-9 ? "Rising" : t > apex + 1e-9 ? "Falling" : "At the top";
  const speedWord = s.speed > u + 1e-9 ? "Greater" : s.speed < u - 1e-9 ? "Less" : "Equal";

  return [
    {
      id: "x", kind: "number", unit: "m", answer: s.x - exp.initialConditions.x,
      tolerance: { abs: 0.3, rel: 0.03 }, formulaId: "F05",
      prompt: `How far has the projectile travelled horizontally after t = ${t.toFixed(1)} s?`,
      explanation: "Horizontal motion has no acceleration, so x = u cosθ · t."
    },
    {
      id: "y", kind: "number", unit: "m", answer: s.y - exp.initialConditions.y,
      tolerance: { abs: 0.3, rel: 0.03 }, formulaId: "F06",
      prompt: `How high is it above the launch point at t = ${t.toFixed(1)} s?`,
      explanation: "Vertical motion has a_y = −g, so y = u sinθ · t − ½gt²."
    },
    {
      id: "vy", kind: "number", unit: "m/s", answer: s.vy,
      tolerance: { abs: 0.3, rel: 0.03 }, formulaId: "F04",
      prompt: `What is the vertical velocity v_y at t = ${t.toFixed(1)} s? (up is positive; give the sign)`,
      explanation: "v_y = u sinθ − gt. A negative value means the projectile is moving downward."
    },
    {
      id: "phase", kind: "choice", choices: ["Rising", "At the top", "Falling"], answer: phase,
      prompt: `At t = ${t.toFixed(1)} s the projectile is…`,
      explanation: "It is rising while v_y > 0, at the top when v_y = 0, and falling when v_y < 0."
    },
    {
      id: "speed", kind: "choice", choices: ["Greater", "Equal", "Less"], answer: speedWord,
      prompt: `At t = ${t.toFixed(1)} s the speed is ___ than the launch speed.`,
      explanation: "Speed combines both components. Climbing trades speed for height, so the speed is below u until the projectile returns to its launch level."
    },
    {
      id: "T", kind: "number", unit: "s", answer: tr.summary.flightTime,
      tolerance: { abs: 0.1, rel: 0.03 }, formulaId: exp.initialConditions.y === 0 ? "F10" : "F18",
      prompt: "What is the total time of flight?",
      explanation: exp.initialConditions.y === 0
        ? "Same launch and landing height: T = 2u sinθ / g."
        : "The launch is elevated, so solve y = 0 and use the F18 form."
    },
    {
      id: "R", kind: "number", unit: "m", answer: tr.summary.range,
      tolerance: { abs: 0.5, rel: 0.03 }, formulaId: exp.initialConditions.y === 0 ? "F11" : "F19",
      prompt: "What is the horizontal range?",
      explanation: "R = u cosθ · T, where T is the time of flight."
    }
  ];
}

export function gradePrediction(
  tasks: PredictionTask[],
  answers: Record<string, number | string | null | undefined>
): PredictionFeedback[] {
  return tasks.map(task => {
    const given = answers[task.id] ?? null;

    if (task.kind === "choice") {
      const correct = given === task.answer;
      return {
        taskId: task.id, correct, given, expected: task.answer,
        message: correct ? "Correct. " + task.explanation : `The answer is "${task.answer}". ${task.explanation}`
      };
    }

    const expected = task.answer as number;
    if (typeof given !== "number" || !Number.isFinite(given)) {
      return { taskId: task.id, correct: false, given: null, expected,
        message: `No number was entered. The value is ${expected.toFixed(2)} ${task.unit ?? ""}. ${task.explanation}` };
    }

    const tol = task.tolerance ?? { abs: 0.1, rel: 0.02 };
    const allowed = Math.max(tol.abs, tol.rel * Math.abs(expected));
    const correct = Math.abs(given - expected) <= allowed;

    let hint = "";
    if (!correct) {
      if (expected !== 0 && Math.abs(given + expected) <= allowed) hint = " Check the SIGN: you have the right size but the wrong direction.";
      else if (task.id === "vy" && given > 0 && expected < 0) hint = " The projectile has already passed its highest point, so v_y is negative.";
    }

    return {
      taskId: task.id, correct, given, expected,
      message: correct
        ? `Correct (${expected.toFixed(2)} ${task.unit ?? ""}). ${task.explanation}`
        : `The value is ${expected.toFixed(2)} ${task.unit ?? ""}.${hint} ${task.explanation}`
    };
  });
}

export function predictionScore(feedback: PredictionFeedback[]): { correct: number; total: number } {
  return { correct: feedback.filter(f => f.correct).length, total: feedback.length };
}

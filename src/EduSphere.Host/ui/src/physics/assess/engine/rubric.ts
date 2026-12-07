import type { Rubric } from "../../content/schema.js";
import { roundHalf } from "./types.js";

/** Level 0..3 per criterion: 0 absent, 1 weak, 2 mostly, 3 full. */
export type RubricLevels = Record<string, 0 | 1 | 2 | 3>;

export interface RubricScore { marks: number; maxMarks: number; fraction: number; missing: string[] }

/** Weighted score of a rubric (spec 58). Unrated criteria count as level 0. */
export function scoreRubric(rubric: Rubric, levels: RubricLevels, maxMarks: number): RubricScore {
  const total = rubric.criteria.reduce((s, c) => s + c.weight, 0) || 1;
  let got = 0;
  const missing: string[] = [];
  for (const c of rubric.criteria) {
    const lv = Math.max(0, Math.min(3, levels[c.id] ?? 0));
    got += (c.weight / total) * (lv / 3);
    if (lv < 3) missing.push(c.id);
  }
  return { marks: roundHalf(got * maxMarks), maxMarks, fraction: got, missing };
}

/** The rubric for a question type; falls back to the closest family. */
export function rubricFor(rubrics: Rubric[], questionType: string): Rubric | undefined {
  const map: Record<string, Rubric["type"]> = {
    derivation: "derivation", numerical: "numerical", long: "explanation", short: "explanation",
    "very-short": "definition", diagram: "graph", graph: "graph", mcq: "conceptual"
  };
  const want = map[questionType] ?? "conceptual";
  return rubrics.find(r => r.type === want) ?? rubrics[0];
}

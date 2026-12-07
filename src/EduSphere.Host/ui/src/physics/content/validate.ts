/**
 * Structural validators for content JSON. Pure functions (no DOM) so they run
 * in `npm test` AND can be used by an editor/import screen later.
 * Each returns a list of human-readable problems; an empty list means valid.
 */

import type {
  Block, DerivationDoc, DiagnosticSpec, ExamGrid, ExamPaper, FormulaRecord, LessonDoc,
  ModelAnswer, PhysicsQuestion, Rubric
} from "./schema.js";

const isStr = (v: unknown): v is string => typeof v === "string" && v.trim().length > 0;
const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isArr = (v: unknown): v is unknown[] => Array.isArray(v);

const BLOCKS = new Set([
  "text", "heading", "definition", "equation", "list", "table", "example",
  "misconception", "callout", "simulation", "activity", "formula", "derivation"
]);
const Q_TYPES = new Set(["mcq", "very-short", "short", "long", "numerical", "derivation", "diagram", "graph"]);
const COGNITIVE = new Set(["remembering", "understanding", "applying", "higher-ability"]);
const DIFFICULTY = new Set(["basic", "intermediate", "advanced"]);
const STATUS = new Set(["core", "extension", "not-verified"]);

/** $ signs must pair up in rich text (a lone $ breaks the renderer). */
export function dollarsBalanced(text: string): boolean {
  const stripped = text.replace(/\\\$/g, "").replace(/\$\$/g, "");
  return (stripped.match(/\$/g) ?? []).length % 2 === 0;
}

function richStrings(block: Block): string[] {
  switch (block.type) {
    case "text": return [block.md];
    case "heading": return [block.text];
    case "definition": return [block.term, block.md];
    case "list": return block.items;
    case "table": return [...block.header, ...block.rows.flat(), block.caption ?? ""];
    case "example":
      return [block.title, ...(block.given ?? []), block.answer ?? "", ...block.steps.map(s => s.md ?? "")];
    case "misconception": return [block.wrong, block.right];
    case "callout": return [block.md];
    case "simulation": return [block.caption];
    default: return [];
  }
}

export function validateLesson(doc: LessonDoc): string[] {
  const p: string[] = [];
  const at = `lesson ${doc?.id}`;
  if (!isStr(doc?.id) || !/^[PL]\d{2}$/.test(doc.id)) p.push(`${at}: id must look like P01 or L18`);
  if (!isStr(doc.title)) p.push(`${at}: title missing`);
  if (!["prerequisite", "core", "extension"].includes(doc.kind)) p.push(`${at}: bad kind`);
  if (!isStr(doc.specSection)) p.push(`${at}: specSection missing`);
  if (!["prerequisite", "core", "extension", "not-verified"].includes(doc.syllabus)) p.push(`${at}: bad syllabus status`);
  if (!isStr(doc.summary)) p.push(`${at}: summary missing`);
  if (!isArr(doc.objectives) || doc.objectives.length === 0) p.push(`${at}: objectives missing`);
  if (!isArr(doc.blocks) || doc.blocks.length < 3) p.push(`${at}: needs at least 3 blocks`);

  for (const [i, b] of (doc.blocks ?? []).entries()) {
    if (!b || !BLOCKS.has((b as Block).type)) { p.push(`${at}: block ${i} has unknown type`); continue; }
    for (const s of richStrings(b)) {
      if (!dollarsBalanced(s)) p.push(`${at}: block ${i} has an unbalanced $ in "${s.slice(0, 40)}"`);
    }
    if (b.type === "equation" && !isStr(b.tex)) p.push(`${at}: block ${i} equation has no tex`);
  }
  if (doc.kind === "extension" && doc.syllabus !== "extension")
    p.push(`${at}: an extension lesson must carry syllabus "extension" (spec section 0)`);
  if (doc.kind === "core" && doc.syllabus === "extension")
    p.push(`${at}: a core lesson must not be labelled extension`);
  return p;
}

export function validateDerivation(d: DerivationDoc): string[] {
  const p: string[] = [];
  const at = `derivation ${d?.id}`;
  if (!isStr(d?.id) || !/^D[P]?\d{2}$/.test(d.id)) p.push(`${at}: id must look like D18 or DP06`);
  for (const k of ["title", "question", "specSection"] as const) if (!isStr(d[k])) p.push(`${at}: ${k} missing`);
  if (!isArr(d.given) || d.given.length === 0) p.push(`${at}: given missing`);
  if (!isArr(d.assumptions) || d.assumptions.length === 0) p.push(`${at}: assumptions missing`);
  if (!isArr(d.steps) || d.steps.length < 2) p.push(`${at}: needs at least 2 steps`);
  for (const [i, s] of (d.steps ?? []).entries()) {
    if (!isStr(s.reason)) p.push(`${at}: step ${i + 1} has no reason (every step must say why)`);
    if (!isStr(s.tex)) p.push(`${at}: step ${i + 1} has no tex`);
  }
  if (!d.result || !isStr(d.result.tex) || !isStr(d.result.meaning)) p.push(`${at}: result incomplete`);
  if (!isArr(d.validity) || d.validity.length === 0) p.push(`${at}: validity conditions missing`);
  return p;
}

export function validateFormula(f: FormulaRecord): string[] {
  const p: string[] = [];
  const at = `formula ${f?.id}`;
  if (!isStr(f?.id) || !/^[FX]\d{2}$/.test(f.id)) p.push(`${at}: id must look like F07 or X02`);
  for (const k of ["name", "tex", "meaning", "siUnit", "limitation", "simulationLink"] as const)
    if (!isStr(f[k])) p.push(`${at}: ${k} missing`);
  if (!isArr(f.variables) || f.variables.length === 0) p.push(`${at}: variables missing`);
  for (const v of f.variables ?? []) if (!isStr(v.symbol) || !isStr(v.meaning) || !isStr(v.unit)) p.push(`${at}: incomplete variable`);
  if (!isArr(f.conditions) || f.conditions.length === 0) p.push(`${at}: needs assumptions/conditions (spec 65)`);
  if (!["core", "extension"].includes(f.level)) p.push(`${at}: bad level`);
  return p;
}

export function validateQuestion(q: PhysicsQuestion): string[] {
  const p: string[] = [];
  const at = `question ${q?.id}`;
  if (!isStr(q?.id)) return [`${at}: id missing`];
  if (!isStr(q.topicId)) p.push(`${at}: topicId missing`);
  if (!Q_TYPES.has(q.type)) p.push(`${at}: bad type`);
  if (!COGNITIVE.has(q.cognitiveLevel)) p.push(`${at}: bad cognitiveLevel`);
  if (!isStr(q.question) || !dollarsBalanced(q.question)) p.push(`${at}: question text missing or has unbalanced $`);
  if (!isNum(q.marks) || q.marks <= 0) p.push(`${at}: marks must be positive`);
  if (!isStr(q.marksSource)) p.push(`${at}: marksSource missing (marks must not be guessed)`);
  if (!isNum(q.timeEstimateSeconds) || q.timeEstimateSeconds <= 0) p.push(`${at}: timeEstimateSeconds`);
  if (!isArr(q.prerequisites)) p.push(`${at}: prerequisites must be an array`);
  if (typeof q.diagramRequired !== "boolean") p.push(`${at}: diagramRequired must be boolean`);
  if (!isArr(q.markingCriteria) || q.markingCriteria.length === 0) p.push(`${at}: markingCriteria missing`);
  if (!DIFFICULTY.has(q.difficulty)) p.push(`${at}: bad difficulty`);
  if (!STATUS.has(q.syllabusStatus)) p.push(`${at}: bad syllabusStatus`);

  if (isNum(q.marks) && isArr(q.markingCriteria)) {
    const total = q.markingCriteria.reduce((s, c) => s + (c.marks ?? 0), 0);
    if (total > 0 && Math.abs(total - q.marks) > 1e-9) p.push(`${at}: criteria marks add to ${total}, question marks ${q.marks}`);
  }

  if (q.type === "mcq") {
    if (!isArr(q.options) || q.options.length < 3) p.push(`${at}: mcq needs >= 3 options`);
    else if (!q.options.some(o => o.id === q.correctOptionId)) p.push(`${at}: correctOptionId not among options`);
    else if (new Set(q.options.map(o => o.id)).size !== q.options.length) p.push(`${at}: duplicate option ids`);
  }
  if (q.type === "numerical" && !q.numeric) p.push(`${at}: numerical question needs a numeric spec`);
  if (q.numeric) {
    const n = q.numeric;
    if (!isNum(n.answer) || !isStr(n.unit) || !isNum(n.relTolerance) || !isNum(n.sigFigs)) p.push(`${at}: numeric spec incomplete`);
    if (!isArr(n.formulaIds) || n.formulaIds.length === 0) p.push(`${at}: numeric spec needs formulaIds`);
  }
  if (q.type === "graph" && (!isArr(q.graphOptions) || !q.graphOptions.some(g => g.id === q.correctGraphId)))
    p.push(`${at}: graph question needs graphOptions including correctGraphId`);
  if (q.type === "derivation" && q.derivationOrder) {
    const ids = [...q.derivationOrder.steps, ...q.derivationOrder.distractors].map(s => s.id);
    if (new Set(ids).size !== ids.length) p.push(`${at}: derivationOrder ids must be unique`);
  }
  if ((q.type === "short" || q.type === "very-short" || q.type === "long") && !isArr(q.concepts))
    p.push(`${at}: written questions need a concepts list so equivalent wording is accepted`);
  return p;
}

export function validateModelAnswer(m: ModelAnswer): string[] {
  const p: string[] = [];
  const at = `model answer ${m?.id}`;
  if (!isStr(m?.id) || !/^MA\d{2}$/.test(m.id)) p.push(`${at}: id must look like MA01`);
  for (const k of ["title", "question", "disclaimer"] as const) if (!isStr(m[k])) p.push(`${at}: ${k} missing`);
  if (!isArr(m.sections) || m.sections.length < 1) p.push(`${at}: sections missing`);
  if (!isArr(m.keyPoints) || m.keyPoints.length === 0) p.push(`${at}: keyPoints missing`);
  if (!isArr(m.commonMistakes)) p.push(`${at}: commonMistakes missing`);
  if (isStr(m.disclaimer) && !/not.*official/i.test(m.disclaimer)) p.push(`${at}: disclaimer must say it is not an official marking scheme`);
  for (const s of m.sections ?? []) for (const t of [s.md ?? ""]) if (!dollarsBalanced(t)) p.push(`${at}: unbalanced $ in "${t.slice(0, 40)}"`);
  return p;
}

export function validateRubric(r: Rubric): string[] {
  const p: string[] = [];
  if (!isStr(r?.id) || !isStr(r.name)) p.push(`rubric ${r?.id}: id/name missing`);
  if (!isArr(r.criteria) || r.criteria.length === 0) p.push(`rubric ${r?.id}: criteria missing`);
  for (const c of r.criteria ?? []) if (!isStr(c.id) || !isStr(c.label) || !isNum(c.weight) || c.weight <= 0) p.push(`rubric ${r.id}: bad criterion ${c?.id}`);
  return p;
}

export function validateExamGrid(g: ExamGrid): string[] {
  const p: string[] = [];
  if (!isStr(g?.id) || !isStr(g.version)) p.push("exam grid: id/version missing (grids must be versioned)");
  if (!isStr(g.source?.url)) p.push("exam grid: source url missing");
  const total = (g.sections ?? []).reduce((s, x) => s + x.count * x.marksEach, 0);
  if (total !== g.totalMarks) p.push(`exam grid: sections add to ${total}, totalMarks says ${g.totalMarks}`);
  if (!isStr(g.disclaimer)) p.push("exam grid: disclaimer missing");
  return p;
}

export function validatePaper(paper: ExamPaper, questions: Map<string, PhysicsQuestion>, grid: ExamGrid): string[] {
  const p: string[] = [];
  for (const id of paper.questionIds) if (!questions.has(id)) p.push(`paper ${paper.id}: unknown question ${id}`);
  if (paper.gridId !== grid.id) p.push(`paper ${paper.id}: gridId does not match`);
  return p;
}

export function validateDiagnostic(d: DiagnosticSpec, questions: Map<string, PhysicsQuestion>): string[] {
  const p: string[] = [];
  if (d.questionIds.length !== 30) p.push(`diagnostic: needs exactly 30 questions, has ${d.questionIds.length}`);
  for (const id of d.questionIds) if (!questions.has(id)) p.push(`diagnostic: unknown question ${id}`);
  for (const s of d.skills) {
    const n = d.questionIds.filter(id => questions.get(id)?.skill === s.id).length;
    if (n !== s.count) p.push(`diagnostic: skill ${s.id} has ${n} questions, table says ${s.count}`);
  }
  if (d.thresholds.ready !== 85 || d.thresholds.targeted !== 65) p.push("diagnostic: thresholds must be 85 / 65 (spec P12)");
  return p;
}

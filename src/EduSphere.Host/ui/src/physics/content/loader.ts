/**
 * Content loader. All academic material is fetched as JSON (spec section 67).
 *
 * File map (every file name is derived from an id, so nothing needs a manifest
 * except metadata.json which lists the ids and the shared files):
 *
 *   /physics/grade-11/mechanics/kinematics/
 *     prerequisites/P01.json ... P12.json      LessonDoc
 *     prerequisites/diagnostic.json            { spec: DiagnosticSpec, questions: PhysicsQuestion[] }
 *     projectile-motion/metadata.json          ChapterMetadata
 *     projectile-motion/lessons/L14.json ...   LessonDoc
 *     projectile-motion/derivations/D18.json   DerivationDoc  (also DP06 ...)
 *     projectile-motion/formulas/formulas.json FormulaRecord[]
 *     projectile-motion/question-bank/projectile-questions.json   PhysicsQuestion[]
 *     projectile-motion/model-answers/MA01.json ...               ModelAnswer
 *     projectile-motion/assessment-rubrics/rubrics.json           Rubric[]
 *   /physics/shared/curriculum/
 *     neb-grade11-physics-grid.v1.json         ExamGrid
 *     papers.v1.json                           ExamPaper[]
 *     classification.v1.json                   CurriculumClassification
 */

import type {
  ChapterMetadata, CurriculumClassification, DerivationDoc, DiagnosticSpec, ExamGrid, ExamPaper,
  FormulaRecord, LessonDoc, ModelAnswer, PhysicsQuestion, Rubric
} from "./schema.js";

export const KINEMATICS_ROOT = "/physics/grade-11/mechanics/kinematics";
export const CHAPTER_ROOT = `${KINEMATICS_ROOT}/projectile-motion`;

/** What the UI modules are allowed to ask for. */
export interface ContentApi {
  metadata(): Promise<ChapterMetadata>;
  lesson(id: string): Promise<LessonDoc>;
  derivation(id: string): Promise<DerivationDoc>;
  formulas(): Promise<FormulaRecord[]>;
  /** The projectile question bank (NOT including diagnostic-only questions). */
  questions(): Promise<PhysicsQuestion[]>;
  diagnostic(): Promise<{ spec: DiagnosticSpec; questions: PhysicsQuestion[] }>;
  /** Bank + diagnostic questions, for lookups by id. */
  questionById(id: string): Promise<PhysicsQuestion | undefined>;
  modelAnswers(): Promise<ModelAnswer[]>;
  rubrics(): Promise<Rubric[]>;
  examGrid(): Promise<ExamGrid>;
  papers(): Promise<ExamPaper[]>;
  classification(): Promise<CurriculumClassification>;
}

export class ContentError extends Error {}

export class ContentStore implements ContentApi {
  private cache = new Map<string, Promise<unknown>>();

  constructor(private readonly fetcher: (url: string) => Promise<Response> = u => fetch(u)) {}

  /** Fetches and caches a JSON document; throws ContentError with the URL on failure. */
  json<T>(url: string): Promise<T> {
    let p = this.cache.get(url) as Promise<T> | undefined;
    if (!p) {
      p = this.fetcher(url).then(async r => {
        if (!r.ok) throw new ContentError(`Could not load ${url} (HTTP ${r.status})`);
        try { return (await r.json()) as T; }
        catch { throw new ContentError(`${url} is not valid JSON`); }
      });
      this.cache.set(url, p);
      p.catch(() => this.cache.delete(url)); // allow retry after a failure
    }
    return p;
  }

  metadata = () => this.json<ChapterMetadata>(`${CHAPTER_ROOT}/metadata.json`);

  lesson(id: string): Promise<LessonDoc> {
    if (/^P\d{2}$/.test(id)) return this.json(`${KINEMATICS_ROOT}/prerequisites/${id}.json`);
    if (/^L\d{2}$/.test(id)) return this.json(`${CHAPTER_ROOT}/lessons/${id}.json`);
    return Promise.reject(new ContentError(`Unknown lesson id "${id}"`));
  }

  derivation(id: string): Promise<DerivationDoc> {
    if (!/^D[P]?\d{2}$/.test(id)) return Promise.reject(new ContentError(`Unknown derivation id "${id}"`));
    return this.json(`${CHAPTER_ROOT}/derivations/${id}.json`);
  }

  async formulas(): Promise<FormulaRecord[]> {
    return this.json(`${CHAPTER_ROOT}/formulas/formulas.json`);
  }

  async questions(): Promise<PhysicsQuestion[]> {
    return this.json((await this.metadata()).files.questionBank);
  }

  async diagnostic(): Promise<{ spec: DiagnosticSpec; questions: PhysicsQuestion[] }> {
    return this.json((await this.metadata()).files.diagnostic);
  }

  async questionById(id: string): Promise<PhysicsQuestion | undefined> {
    const [bank, diag] = await Promise.all([this.questions(), this.diagnostic()]);
    return bank.find(q => q.id === id) ?? diag.questions.find(q => q.id === id);
  }

  async modelAnswers(): Promise<ModelAnswer[]> {
    const meta = await this.metadata();
    return Promise.all(meta.files.modelAnswers.map(f => this.json<ModelAnswer>(f)));
  }

  async rubrics(): Promise<Rubric[]> {
    const raw = await this.json<Rubric[] | { rubrics: Rubric[] }>((await this.metadata()).files.rubrics);
    return Array.isArray(raw) ? raw : raw.rubrics;
  }
  async examGrid(): Promise<ExamGrid> { return this.json((await this.metadata()).files.examGrid); }
  async papers(): Promise<ExamPaper[]> { return this.json((await this.metadata()).files.papers); }
  async classification(): Promise<CurriculumClassification> {
    return this.json((await this.metadata()).files.classification);
  }
}

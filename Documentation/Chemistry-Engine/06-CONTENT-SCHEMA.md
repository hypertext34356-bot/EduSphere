# 06 — Content and Model Schema

## 1. Principles
- Content is versioned data, not executable code.
- Every lesson maps to a curriculum outcome.
- Every model declares its classification, provenance and limitations.
- Units and precision are explicit.
- Stable IDs must not depend on display names or array position.

## 2. Content hierarchy
```text
Curriculum
  Grade
    Subject
      Unit / Chapter
        Topic
          Lesson
            LearningOutcome[]
            ExplanationBlock[]
            ModelReference[]
            GuidedSequence[]
            PracticalActivity[]
            AssessmentItem[]
            SourceReference[]
```

## 3. Illustrative TypeScript contracts
These are conceptual contracts for implementation review; adapt names and exact shape to the established code conventions.

```ts
type ModelClass =
  | "scientific-data"
  | "validated-educational"
  | "schematic";

interface SourceReference {
  id: string;
  title: string;
  publisher: string;
  version?: string;
  url?: string;
  accessedAt?: string;
  note: string;
}

interface LearningOutcomeRef {
  curriculumId: string;
  grade: 11 | 12;
  outcomeText: string;
}

interface LessonDefinition {
  id: string;
  title: string;
  grade: 11 | 12;
  chapterId: string;
  outcomes: LearningOutcomeRef[];
  blocks: LessonBlock[];
  sources: SourceReference[];
  status: "draft" | "review" | "approved";
}

interface AtomDefinition {
  id: string;
  element: string;
  atomicNumber: number;
  isotopeMassNumber?: number;
  formalCharge: number;
  position: [number, number, number];
}

interface BondDefinition {
  id: string;
  atomA: string;
  atomB: string;
  type: "covalent" | "coordinate" | "ionic-attraction";
  order?: 1 | 2 | 3;
  length?: { value: number; unit: "pm" | "angstrom"; sourceId: string };
}

interface MoleculeDefinition {
  id: string;
  name: string;
  formula: string;
  totalCharge: number;
  modelClass: ModelClass;
  atoms: AtomDefinition[];
  bonds: BondDefinition[];
  geometry?: {
    label: string;
    angles?: { value: number; unit: "degree"; kind: "idealized" | "measured"; sourceId?: string }[];
  };
  limitations: string[];
  sources: SourceReference[];
}
```

## 4. Lesson block types
A lesson block may be:
- Text / explanation.
- Model viewer with a model ID and permitted view settings.
- Guided sequence with named states and narration.
- Comparison with two or more model IDs.
- Question / assessment.
- Practical activity with materials, procedure, observations and safety notes.

Content must not embed arbitrary JavaScript, HTML or remote executable code.

## 5. Guided sequence
A sequence should define explicit named states and transitions. Each step has:
- Stable step ID.
- Learning intention.
- Target object IDs.
- Visual action (highlight, reveal, hide, camera preset, parameter update).
- Optional concise narration.
- Pause / teacher-advance behaviour.
- Reset target.

Do not use unconstrained time-based animation as the only way to communicate a key idea. Each step must be understandable when paused.

## 6. Validation
At content build / load time:
- Validate required fields and supported enum values.
- Validate every referenced model, atom, bond and source ID.
- Validate formula against atom inventory where appropriate.
- Validate units, finite numeric values and charge metadata.
- Reject unknown visual actions.
- Reject unsafe executable payloads.
- Report errors with content ID and field path.

## 7. Versioning
- Content package version uses semantic versioning.
- Breaking schema changes require a migration note.
- Released lessons pin the schema version.
- A content revision must record reviewer, date, source changes and reason.

# 09 — Roadmap and Open Decisions

## 1. Delivery phases

### Phase 0 — Specification and curriculum verification
- Review this document set.
- Obtain current official NEB / CDC Grade 11 and 12 curriculum and prescribed Chemistry materials.
- Confirm Chemical Bonding topic scope and assessment depth.
- Review existing repository structure and host conventions.
- Approve architecture boundary and classroom hardware targets.

**Exit:** approved v1 specification and verified Grade 11 Chemical Bonding map.

### Phase 1 — 3D viewer foundation
- Integrate Three.js into the existing host UI without disrupting the whiteboard.
- Implement scene lifecycle, camera, resize, accessibility controls and disposal.
- Build shared atom / bond primitives and model metadata panel.
- Add a fallback state for WebGL failure.

**Exit:** a reusable viewer that loads a small approved test model.

### Phase 2 — Atomic and molecular model system
- Implement atom / ion data contracts.
- Implement molecule and bond data contracts.
- Implement formula, charge and reference validation.
- Add ball-and-stick and supported alternate views.
- Add selection, labels, overlays and camera presets.

**Exit:** validated interactive models with documented scientific limitations.

### Phase 3 — Chemical Bonding chapter
- Author lessons from the approved syllabus map.
- Implement Lewis representations and required bonding concepts.
- Implement supported molecular geometry / polarity models.
- Add guided sequences, teacher presentation and student exploration.
- Add formative assessments.

**Exit:** subject-reviewed chapter passing the acceptance checklist.

### Phase 4 — Remaining NEB Chemistry content
- Map and prioritize every Grade 11 and Grade 12 outcome.
- Add reaction engine and virtual practical laboratory as required by mapped outcomes.
- Add chapter assessments and progress features only after privacy and data design.

**Exit:** complete verified syllabus coverage, with explicit treatment of outcomes not suited to 3D simulation.

## 2. Open product decisions
These need explicit approval before implementation:
1. Chemistry viewer presentation: full-screen workspace, split view or floating panel.
2. Initial device baseline: teacher laptop / desktop specifications and classroom display resolution.
3. Student mode: local individual use only, or eventual multi-user classroom interaction.
4. Whether voice narration is in the first chapter release.
5. Whether the initial release includes only offline bundled content or permits controlled remote content updates.
6. Who provides final subject-matter review and approves scientific content.

## 3. Open technical decisions
1. Three.js version and dependency management.
2. Whether C# Core owns all authoritative chemistry validation or whether selected deterministic validation is shared with TypeScript.
3. Asset pipeline and storage format.
4. Automated test framework and browser test strategy.
5. Exact route / host lifecycle integration.
6. Whether any additional math or chemistry library is justified by a concrete feature.

## 4. Explicit non-decisions
- No quantum chemistry solver is selected.
- No molecular dynamics engine is selected.
- No external chemistry dataset is approved yet.
- No assumption is made that the current repository contains a production-ready Three.js runtime.
- No syllabus topic is marked verified solely because it appears in this proposal.

## 5. Change control
Any change to curriculum scope, model scientific claims, architecture boundaries or release acceptance criteria must be recorded with:
- Decision ID.
- Proposed change.
- Reason.
- Impact on syllabus, code, performance and testing.
- Reviewer / approver.
- Date and status.

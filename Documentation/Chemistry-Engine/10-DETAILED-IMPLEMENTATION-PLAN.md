# 10 — Detailed Chemistry Engine Development Plan

**Project:** EduSphere Chemistry Engine  
**Curriculum target:** NEB Nepal, Grades 11 and 12  
**First chapter:** Grade 11 — Chemical Bonding  
**Primary priority:** Atomic and molecular 3D simulations  
**Technology direction:** C# / .NET, TypeScript, Three.js  
**Plan status:** Detailed proposed execution plan; implementation is not authorized by this document alone.

---

## 1. Executive direction

Build the Chemistry Engine as a modular scientific learning subsystem inside EduSphere. Its first release must prove that EduSphere can load, display, manipulate, explain and assess accurate atomic and molecular models without destabilizing the existing whiteboard.

The project should proceed in controlled stages:

1. Verify the NEB curriculum and scientific source material.
2. Inspect and document the actual host and Core integration points.
3. Finalize the product, interaction and architecture decisions.
4. Build the reusable 3D viewer and scientific model contracts.
5. Build the atomic and molecular model foundation.
6. Deliver Chemical Bonding as the first complete chapter.
7. Validate the experience with teachers, students and chemistry reviewers.
8. Extend the same platform across all verified Grade 11 and Grade 12 outcomes.
9. Add reaction and virtual laboratory systems as reusable capabilities, guided by syllabus mapping.

Do not start by making isolated animations. First build reusable systems: model data, atom and bond primitives, geometry, camera controls, scientific validation, guided sequences, content loading and assessment.

## 2. Product outcomes

At the end of the first chapter release, a teacher should be able to open Chemical Bonding from EduSphere, select a lesson, present a 3D atom or molecule, rotate and inspect it, reveal labels and electron representations, step through a guided explanation, ask a prediction question and reset the scene.

A student should be able to explore the same model independently, use supported controls, compare examples, answer questions and understand the limitations of the representation.

The engine must provide:
- A stable 3D viewing environment.
- Reusable atom, ion, bond and molecule models.
- Lewis-style and other syllabus-appropriate representations.
- Molecular geometry and measurement overlays where supported.
- Guided, pauseable, step-by-step sequences.
- Teacher presentation and student exploration modes.
- Structured, versioned chapter content.
- Scientific validation and provenance.
- Accessible fallback content when 3D is unavailable.

## 3. Workstream A — Curriculum and academic verification

### A1. Collect authoritative curriculum material
Obtain the current official:
- CDC Grade 11 Chemistry curriculum.
- CDC Grade 12 Chemistry curriculum.
- NEB examination specification and relevant model questions.
- Prescribed Grade 11 and Grade 12 Chemistry textbooks.
- Practical syllabus and assessment guidance.

Record the title, issuing body, academic year/version, publication date, URL or file reference, access date and sections used. Do not use unofficial chapter lists as the source of truth.

### A2. Build the syllabus matrix
For every official unit, chapter and learning outcome, record:
- Grade and official chapter/unit title.
- Exact learning outcome wording.
- Required cognitive depth.
- Theory explanation required.
- 3D visualization opportunity.
- Reaction simulation opportunity.
- Practical/laboratory opportunity.
- Assessment method.
- Authoritative source and review status.

### A3. Classify the teaching treatment
Every mapped outcome receives one treatment:
- **3D interactive:** spatial or molecular concept is best explored in 3D.
- **2D interactive:** diagrams, graphs, equations or apparatus are more suitable in 2D.
- **Virtual practical:** learner performs a controlled digital experiment.
- **Animation:** a sequence explains a process that cannot be represented by a static model.
- **Text / worked example:** a concise explanation or derivation is more effective than simulation.
- **Assessment:** checks understanding or practical reasoning.

Not every outcome needs a 3D scene. The product should choose the best learning representation, not force every topic into Three.js.

### A4. Chemical Bonding verification
Verify each proposed topic against the current Grade 11 source material before authoring:
- Valence electrons and bonding rationale.
- Ionic bonding and ion formation.
- Covalent bonding and shared electron-pair representations.
- Coordinate bonding, if required.
- Lewis structures and octet-rule treatment, including syllabus-required limitations.
- Electronegativity and bond polarity.
- Molecular shape / VSEPR, if required.
- Bond parameters and dipole concepts, if required.
- Hybridization and sigma / pi bonding, only to the prescribed depth.
- Metallic or intermolecular bonding only if mapped by the official source.

**Deliverable A:** approved curriculum matrix and chapter content boundary.

**Exit condition:** a chemistry subject reviewer signs off the exact Chemical Bonding topic list and depth.

## 4. Workstream B — Repository and integration audit

The current repository inspection has identified a .NET web host, a Core project reference, a TypeScript ES-module UI, a static web root, an existing JSON message endpoint and existing domain-specific endpoints. Before implementation, inspect the complete solution and record actual file paths and conventions.

Audit:
- Solution and project structure.
- Core domain patterns and existing geometry / simulation code.
- Host endpoint conventions, dependency injection and configuration.
- TypeScript compilation and static asset output.
- Existing UI initialization, routing / view lifecycle and state store.
- Existing 3D capabilities and rendering dependencies.
- Test projects, build commands, CI and lint conventions.
- Error handling, logging and asset packaging.

Do not assume Three.js is already integrated or that a proposed folder structure exists. Confirm dependency versions and licensing before adding packages.

**Deliverable B:** repository architecture map and integration decision record.

**Exit condition:** implementation locations, lifecycle and API boundary are agreed and documented.

## 5. Workstream C — Architecture and technical foundation

### C1. Module boundaries
Keep these responsibilities separate:

**EduSphere Host / C#**
- Hosts the Chemistry feature.
- Provides typed API contracts where server processing is needed.
- Validates incoming requests and content package metadata.
- Controls feature lifecycle and application integration.

**Chemistry domain / core**
- Defines atoms, ions, bonds and molecule data.
- Validates formulas, atom inventories, charges, bond endpoints and units.
- Holds authoritative educational calculations and model parameters.
- Does not reference DOM or Three.js.

**TypeScript Chemistry UI**
- Displays chapter, topic and lesson navigation.
- Manages interactions, selection and viewer controls.
- Handles teacher and student modes.
- Requests model and lesson data through typed services.

**Three.js renderer**
- Creates scenes, cameras, lights, geometries, materials and labels.
- Converts validated model data into visual objects.
- Handles rendering, camera controls and animation interpolation.
- Does not invent chemistry facts.

**Content package**
- Stores lesson definitions, model records, guided sequences, questions, source references and assets.
- Contains data only, never arbitrary executable scripts.

### C2. Integration rules
- Chemistry must be independently initialized and disposed.
- Existing whiteboard drawing, pages, layers, selection and tools must remain unaffected.
- Opening and closing Chemistry must preserve board state.
- Chemistry API routes and message types must be namespaced.
- Typed contracts and schema validation are mandatory.
- Scene state and chemical model state must remain separate.
- No changes should be merged to the default branch without review.

### C3. Technical spike
Before committing to the final viewer layout, build a minimal isolated spike to test:
- Three.js loading in the current TypeScript build.
- Renderer creation and disposal.
- Camera orbit, zoom and pan.
- Responsive resize.
- One atom and one simple molecule.
- Keyboard and pointer interactions.
- WebGL unavailable / context-loss handling.
- Performance on the agreed reference machine.

**Deliverable C:** architecture decision record and working technical spike.

## 6. Workstream D — Reusable 3D viewer

Build the viewer before authoring the full chapter.

### D1. Scene lifecycle
- Initialize only when Chemistry opens.
- Load the requested model and scene configuration.
- Pause rendering when the viewer is hidden.
- Dispose all geometries, materials, textures, render targets and listeners when closed.
- Recover gracefully from WebGL context loss.
- Avoid per-frame memory allocation where possible.

### D2. Camera and navigation
Implement:
- Orbit / rotate.
- Zoom with safe bounds.
- Pan.
- Reset camera.
- Lesson-defined camera presets.
- Focus selected atom / bond.
- Optional orthographic / perspective choice if it serves a lesson.

### D3. Model interaction
Implement:
- Atom selection.
- Bond selection.
- Context information panel.
- Toggle atom labels, bond labels, charges and relevant overlays.
- Toggle supported model representations.
- Highlight and isolate selected structures.
- Compare two models where useful.

### D4. Teacher controls
- Play / pause guided sequence.
- Previous / next step.
- Reset lesson state.
- Reveal / hide labels and explanation.
- Presentation mode.
- Teacher-controlled step advancement.

### D5. Student controls
- Explore mode with bounded controls.
- Prediction prompts before a reveal.
- Reset to the lesson's initial state.
- Submit supported assessment responses.
- Receive explanatory feedback.

**Deliverable D:** reusable viewer component and interaction system.

## 7. Workstream E — Atomic and molecular model foundation

This is the highest-priority scientific subsystem.

### E1. Element and atom catalogue
Create a structured element catalogue with the fields required by the syllabus and models:
- Element symbol and name.
- Atomic number.
- Relevant isotope data where needed.
- Proton, neutron and electron counts for the selected species.
- Electron configuration.
- Valence electron information.
- Data provenance.

Do not attempt to create an unnecessarily exhaustive chemistry database before the first chapter. Begin with the reviewed elements needed for Chemical Bonding, but design identifiers and schemas so the catalogue can expand.

### E2. Atom and ion representations
Provide clearly labelled views:
- Element information card.
- Nucleus with proton / neutron composition where required.
- Shell occupancy diagram as an explicitly simplified teaching model.
- Electron configuration notation.
- Lewis dot representation.
- Orbital-shape illustration only where the syllabus requires it and the scientific review approves it.

Never show electrons as tiny planets travelling on fixed classical paths around a nucleus.

### E3. Bond primitives
Support:
- Single, double and triple covalent bond visual conventions.
- Coordinate bond teaching representation if required.
- Ionic attraction / lattice relationship without incorrectly representing an ionic crystal as a discrete covalent molecule.
- Bond length and bond angle overlays when sourced or explicitly idealized.
- Partial charge and dipole annotations where relevant.

### E4. Molecule definitions
Each model should include:
- Stable ID and display name.
- Formula and total charge.
- Atom inventory and element identity.
- Bond connectivity and bond order/type.
- 3D coordinates or a documented geometry-generation rule.
- Geometry label and angle metadata.
- Model class: scientific data, validated educational model or schematic.
- Source references and known limitations.

### E5. Geometry and validation
Validate:
- Formula against atom inventory.
- Bond endpoints.
- Unique IDs.
- Supported bond types and orders.
- Charge and electron-count consistency where applicable.
- Finite coordinates and valid units.
- Source reference for measured values.
- Explicit idealized flag for generated pedagogical geometry.

### E6. Model views
Implement only where scientifically meaningful:
- Ball-and-stick.
- Space-filling / van der Waals-style view.
- Lewis representation.
- Electron-domain / VSEPR teaching view.
- Orbital overlap illustration, if required.

Every view must state what is simplified and what is not to scale.

**Deliverable E:** validated atom, ion, bond and molecule model library plus reusable renderer adapters.

## 8. Workstream F — Chemical Bonding chapter production

### F1. Lesson architecture
Each lesson follows a common template:
1. Learning objective and opening question.
2. Short conceptual introduction.
3. 3D or 2D model.
4. Guided exploration.
5. Scientific explanation.
6. Worked example or comparison.
7. Prediction / interactive challenge.
8. Formative assessment.
9. Summary and model limitation note.

### F2. Proposed content sequence
The sequence is provisional until verified against the official curriculum:
1. Valence electrons and bonding concepts.
2. Ionic bonding and formation of ions.
3. Covalent bonding and shared electron pairs.
4. Lewis structures.
5. Coordinate bonding, if required.
6. Electronegativity and bond polarity.
7. Molecular geometry / VSEPR, if required.
8. Molecular polarity, if required.
9. Hybridization and sigma / pi bonding, only if prescribed.
10. Chapter review and assessment.

### F3. Guided model examples
Choose examples from the prescribed text and official syllabus. Possible teaching models to evaluate include:
- Atoms and ions used in ionic-bond formation.
- Sodium chloride as an ionic lattice representation rather than an isolated molecule.
- Hydrogen and oxygen-containing covalent molecules.
- Water for bent geometry and lone-pair teaching.
- Carbon dioxide for linear geometry and the distinction between bond polarity and molecular polarity.
- Ammonia or methane if included at the required syllabus depth.

Each example must be checked for curriculum relevance and scientifically correct structural data before publication.

### F4. Animation authoring
For each sequence, specify:
- Learning intention.
- Initial and final states.
- Chemical event being represented.
- Which parts are schematic.
- User-controlled steps.
- Pause and reset behaviour.
- Narration / captions.
- What the learner should observe.
- A check-for-understanding prompt.

Do not animate electron transfer, bond formation or orbital overlap as if the animation were a measured real-time movie unless it is explicitly a data-based simulation.

### F5. Assessment
Include:
- Atom / ion identification.
- Electron configuration tasks.
- Lewis structure completion.
- Bond classification.
- Molecular geometry identification.
- Bond versus molecular polarity comparison.
- Short reasoning responses.
- Predict-then-reveal tasks.

Assessment keys and feedback must be subject-reviewed. Do not rely only on keyword matching for open scientific explanations.

**Deliverable F:** complete Chemical Bonding lesson package with reviewed models, sequences, questions and teacher notes.

## 9. Workstream G — Visual design and interaction quality

### Visual identity
- Consistent element colour palette and legend.
- Consistent atom and bond sizing conventions.
- Neutral background and classroom-readable contrast.
- Clear typography and non-overlapping labels.
- Minimal visual clutter.
- No decorative effects that obscure the chemistry.

### Interaction quality
- Controls should be discoverable and labelled.
- Every animation can be paused and reset.
- Important states are understandable while paused.
- No forced camera motion.
- Keyboard alternatives for primary actions.
- Reduced-motion support.
- Colour is never the only information channel.

### Responsive use
Test on:
- Typical teacher laptop / desktop.
- Projector or large classroom display.
- Smaller screens if student use is planned.
- Touch input if tablets are in the deployment target.

**Deliverable G:** reviewed design system and interaction guidelines implemented in the viewer.

## 10. Workstream H — Content authoring pipeline

Create a repeatable process:
1. Curriculum outcome selected.
2. Lesson outline written.
3. Chemistry content authored.
4. Model data created or sourced.
5. Source and licence recorded.
6. Visual model assembled.
7. Guided sequence authored.
8. Assessment questions and feedback written.
9. Automated schema / chemistry validation run.
10. Subject reviewer checks correctness.
11. Teacher reviewer checks clarity and classroom usefulness.
12. Content approved and versioned.

Content status values:
- Draft.
- Academic review.
- Visual / interaction review.
- Approved.
- Published.
- Retired.

No draft content should appear as approved lesson material in the classroom interface.

## 11. Workstream I — Testing and release quality

### Scientific correctness
Check element identity, formula, atom count, charge, bond connectivity, geometry, units, values, terminology, source and model limitations.

### Functional correctness
Test lesson loading, selection, overlays, camera controls, guided sequences, teacher mode, student mode, reset, compare and close.

### Integration regression
Verify board pages, strokes, layers, tools, selection, save / load and existing simulations before and after opening Chemistry.

### Performance
Measure:
- Initial viewer load.
- Frame rate for ordinary and stress scenes.
- Memory after repeated open / close cycles.
- Rendering while hidden.
- Asset load and cache behaviour.

Proposed targets from the specification should be confirmed against reference hardware before becoming release gates.

### Accessibility
Check keyboard operation, focus visibility, contrast, readable labels, reduced motion and text alternatives.

### Release gate
A release requires passing automated checks, chemistry review, teacher review, integration regression, accessibility review and performance review. Any exception must be recorded and approved.

## 12. Workstream J — Grade 11 and Grade 12 expansion

After Chemical Bonding is accepted:
1. Map every remaining Grade 11 outcome.
2. Identify reusable 3D models and visual components.
3. Prioritize chapters by learning value and feasibility.
4. Implement the required 2D / 3D / animation / practical treatment.
5. Repeat the same authoring and review pipeline.
6. Map Grade 12 outcomes and repeat.
7. Add cross-chapter search and navigation after content volume justifies it.

Do not declare the engine syllabus-complete until every official outcome has a mapped, reviewed learning treatment.

## 13. Workstream K — Reaction engine and virtual laboratory

These are later reusable subsystems, not prerequisites for the first Chemical Bonding viewer.

### Reaction engine capabilities
- Balanced reaction equation representation.
- Reactant / product inventory.
- Reaction conditions and units.
- Stepwise reaction visualization.
- Particle-level explanatory models where scientifically appropriate.
- Energy profile and rate concepts only when mapped to the syllabus.
- Clear separation between stoichiometric calculation and illustrative animation.
- Mechanism visualizations only where the syllabus and reliable references support them.

### Virtual laboratory capabilities
- Apparatus and setup library.
- Experiment objective and prerequisites.
- Materials and quantities.
- Procedure steps.
- Simulated measurements and observations.
- Results table and graph where relevant.
- Safety warnings and disposal notes.
- Conclusion and assessment.

Virtual experiments must be explicitly labelled as simulations. They must not encourage learners to reproduce hazardous experiments without qualified supervision and proper laboratory controls.

## 14. Suggested milestones and schedule

The following is a planning estimate, not a promise. Actual duration depends on the size of the development team, source availability, review turnaround and existing code quality.

| Milestone | Main work | Exit deliverable |
|---|---|---|
| M0 | Curriculum and repository audit | Verified scope and integration map |
| M1 | Product / architecture approval | Approved technical decisions |
| M2 | Three.js viewer spike | Working isolated viewer |
| M3 | Viewer foundation | Reusable scene and controls |
| M4 | Atom / molecule model system | Validated data and model rendering |
| M5 | Chemical Bonding content | Complete chapter draft |
| M6 | Assessment and teacher mode | Classroom-ready lesson flow |
| M7 | QA and pilot | Reviewed first chapter release |
| M8 | Grade 11 expansion | Mapped Grade 11 coverage |
| M9 | Grade 12 expansion | Mapped Grade 12 coverage |
| M10 | Reaction / practical systems | Reusable later-stage engines |

A small team may require multiple development cycles per milestone. A solo developer should prioritize M0–M7 and release the first chapter before expanding scope.

## 15. Roles and review responsibilities

Even if one person performs multiple roles, keep the responsibilities distinct:
- **Product owner:** approves priorities, scope and release decisions.
- **Chemistry subject reviewer:** approves scientific content, models and assessment.
- **Technical lead:** approves architecture, code quality and integration.
- **3D / UI developer:** builds viewer and interactions.
- **Content author:** creates lessons, model metadata and questions.
- **Teacher reviewer:** validates clarity and classroom usefulness.
- **QA reviewer:** verifies regression, performance and accessibility.

No AI-generated explanation, model or question should bypass academic review.

## 16. Risks and mitigation

| Risk | Mitigation |
|---|---|
| Incorrect syllabus assumptions | Use official current sources and sign-off matrix |
| Attractive but misleading models | Model classification, limitation notes and chemistry review |
| Overbuilding the 3D engine | Deliver a narrow reusable viewer before advanced features |
| Whiteboard regression | Isolated module, integration tests and branch-based work |
| Poor performance | Reference hardware, scene budgets and lifecycle disposal |
| Scope expansion | Separate first chapter requirements from future engine capabilities |
| Inconsistent chapter quality | Standard lesson schema and acceptance checklist |
| Unclear ownership of scientific data | Source register, reviewer and content version |
| Unsafe laboratory interpretation | Simulation labels, risk notes and supervised-practical guidance |

## 17. Definition of first release

The first public / classroom release is limited to:
- Chemistry entry and exit integrated into EduSphere.
- Reusable Three.js viewer.
- Atom and ion models needed by the approved Chemical Bonding syllabus.
- Molecule and bond representations needed by that chapter.
- Supported Lewis and molecular geometry views.
- Camera, selection, labels and guided sequence controls.
- Teacher presentation and student exploration modes.
- Reviewed Chemical Bonding lessons and formative questions.
- Scientific source and limitation records.
- Automated validation and whiteboard regression tests.
- Documented performance and accessibility results.

A full reaction engine, complete virtual laboratory, advanced quantum calculations and every Grade 11 / 12 chapter are explicitly outside this first release unless separately approved.

## 18. Project control and approval gates

Use the following gates:
- **Gate 1 — Curriculum approved:** official topic list and learning outcomes verified.
- **Gate 2 — Architecture approved:** repository integration and technology decisions reviewed.
- **Gate 3 — Viewer accepted:** scene lifecycle, controls, fallback and performance verified.
- **Gate 4 — Model engine accepted:** data validation and scientific representation reviewed.
- **Gate 5 — Chapter accepted:** content, models, assessments and teacher workflow reviewed.
- **Gate 6 — Release approved:** all QA and regression criteria passed.

Changes to syllabus scope, scientific model assumptions, API contracts or architecture must be recorded as decisions with rationale and impact.

## 19. Immediate next actions

1. Gather the current official NEB / CDC Grade 11 and Grade 12 Chemistry documents.
2. Complete the exact Chemical Bonding syllabus map.
3. Finish the full EduSphere repository audit, including Core and existing geometry / simulation modules.
4. Confirm the first-release viewer layout and reference hardware.
5. Approve the architecture decision record.
6. Build the isolated Three.js proof of concept.
7. Review the proof of concept before beginning full model authoring.

**Current state:** documentation draft exists on `docs/chemistry-engine-v1-spec`. This plan adds execution detail; it does not authorize implementation, merging to `main`, or declaring the syllabus verified.

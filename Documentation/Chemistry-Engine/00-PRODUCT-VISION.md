# 00 — Product Vision

## 1. Vision
Make abstract chemistry concepts observable and explorable in EduSphere. The teacher should be able to open a topic, manipulate a scientific model, reveal the relevant explanation and guide a class through a meaningful sequence. Students should be able to change a controlled variable, predict an outcome, observe the model and explain what happened.

## 2. Product goals
- Make atomic structure, electron arrangement, bonding and molecular geometry easier to understand.
- Connect particle-level models with familiar chemical formulae, diagrams and macroscopic observations.
- Provide reusable 3D components rather than one-off animations.
- Support classroom projection, teacher control and individual exploration.
- Build a chapter-by-chapter NEB-aligned content library for Grades 11 and 12.
- Preserve scientific honesty: a model is never presented as more exact than it is.

## 3. Users and primary jobs
**Teacher**
- Present a model full-screen on the classroom board.
- Reveal a concept step by step.
- Rotate, zoom, isolate, label and compare structures.
- Reset a model to a known teaching state.
- Ask students to predict before revealing the result.

**Student**
- Explore a molecule from different angles.
- Change supported model parameters.
- Compare structures and identify patterns.
- Complete guided challenges and explain observations.

**Content author / reviewer**
- Map every lesson to an NEB learning outcome.
- Attach references, diagrams, models, narration and assessment.
- Validate terminology, equations, units and scientific claims.

## 4. Experience principles
1. **Visual first, not visual only:** each model is accompanied by concise explanation and a clear learning objective.
2. **Manipulable:** rotation, zoom, pan, selection and guided camera views are standard where relevant.
3. **Progressive disclosure:** begin with a comprehensible view; reveal advanced detail only when the lesson requires it.
4. **Cause and effect:** controls must produce interpretable outcomes, not arbitrary visual changes.
5. **Consistent:** shared atom, bond, label, camera and control conventions across chapters.
6. **Teacher-ready:** clear reset, pause, step, focus and presentation controls.
7. **Accessible:** colour is never the sole carrier of meaning; labels, contrast and keyboard alternatives are provided.

## 5. Scope
### Included
- Grade 11 and Grade 12 NEB Chemistry, subject to verification against the current official curriculum and prescribed materials.
- 3D atomic and molecular teaching models.
- Electron configuration and bonding visualizations at the syllabus-appropriate level.
- Molecular shape and polarity models where included in the verified syllabus.
- Reaction, laboratory and assessment modules as later chapter capabilities.
- Lesson sequencing, classroom presentation and student interaction.

### Excluded from the initial release
- A general-purpose computational chemistry package.
- Ab initio quantum chemistry or molecular dynamics claims.
- Unreviewed AI-generated chemical facts or equations.
- A replacement for the existing board, note-taking or drawing system.
- Uncontrolled free-form chemistry experiments that could imply real-world safety.

## 6. Success measures
- A teacher can launch a chapter model from the board without disrupting board state.
- A student can complete the defined chapter interactions without instructions from a developer.
- Every released model has a learning objective, source, model classification and limitation statement.
- All equations, units, charges, atom counts and geometry values pass content validation.
- The engine maintains target frame rate on the agreed classroom hardware profile.
- Existing EduSphere whiteboard regression tests remain green.

## 7. Product language
Use “model”, “representation”, “simulation” and “visualization” precisely. Do not label a schematic electron-shell animation as a literal electron orbit. Do not describe a VSEPR shape as a measured quantum electron-density surface. The lesson must tell learners what the model can and cannot show.

# 08 — Quality Assurance and Acceptance Criteria

## 1. Scientific review
Every released model and lesson must be checked by a chemistry subject reviewer for:
- Correct element identity, formula, atom count and charge.
- Correct connectivity and bond representation.
- Correct units and source for measured values.
- Correct terminology and syllabus-level explanation.
- Clear distinction between measured, idealized and schematic values.
- Correct statement of model limitations.
- Absence of misleading electron-orbit or particle-motion claims.

## 2. Functional tests
- Open and close Chemistry without losing whiteboard state.
- Load each approved lesson and model.
- Rotate, zoom, pan and reset camera.
- Select atoms and bonds.
- Toggle supported labels and overlays.
- Run, pause, step and reset guided sequences.
- Compare models.
- Validate malformed content and unsupported actions are rejected.
- Test WebGL unavailable / context loss handling.

## 3. Data integrity tests
- Formula matches atom inventory for applicable molecular records.
- Bond endpoints exist.
- Atom and model IDs are unique within their defined scope.
- Charges and electron counts are consistent.
- Numeric values are finite and units are supported.
- Measured values have source references.
- Curriculum outcome IDs resolve to the approved curriculum map.

## 4. Accessibility tests
- Controls can be operated by keyboard.
- Focus is visible.
- Colour is not the only distinction.
- Text and labels meet agreed contrast and size requirements.
- Reduced-motion preference is respected.
- Important model changes have text / narration alternatives.

## 5. Performance tests
Test on a documented reference device with:
- Typical single molecule.
- Largest planned chapter model.
- Multiple simultaneous labels and overlays.
- Guided sequence playback.
- Repeated open / close cycles to detect resource leaks.

Record frame rate, load time, memory trend, device, browser and scene configuration.

## 6. Release acceptance gate
A chapter release is accepted only when:
- Curriculum map is approved.
- All lessons and model sources are recorded.
- Scientific review is complete.
- Automated validation passes.
- Functional and regression tests pass.
- Accessibility review is complete.
- Performance targets are met or an approved exception is documented.
- Teacher-facing instructions and known limitations are included.

## 7. Definition of done
A feature is not done because it renders. It is done when its scientific meaning, interaction, failure behaviour, accessibility, content provenance and regression impact have all been reviewed.

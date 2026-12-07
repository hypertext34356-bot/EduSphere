# 03 — 3D Visual and Scientific Representation Standards

## 1. Standard
A 3D object is acceptable only if its visual encoding is consistent, legible and scientifically qualified. Visual polish must not override correctness.

## 2. Model classification
Every visualization must declare one of these classes:
- **Scientific data representation:** uses measured or sourced structural data, with provenance and stated conditions.
- **Validated educational model:** simplified according to an established teaching model, such as VSEPR or ball-and-stick.
- **Schematic illustration:** explains an idea but is not a scale-accurate physical representation.

The UI must make the class and relevant limitation available to the learner.

## 3. Atom representation
- Element identity must be communicated by symbol and/or label, not colour alone.
- Use one consistent element palette throughout the product, with a legend available.
- Atom radii in ball-and-stick models are visual conventions unless explicitly stated otherwise.
- If atom sizes are not to scale, disclose this in the model information.
- Ionic charge and formal charge must be shown unambiguously when relevant.
- Electron dots, shells and density surfaces must be labelled as representations.

## 4. Bond representation
- Single, double and triple bonds must be visually distinguishable and labelled in an accessible way.
- Coordinate bonds must not be visually confused with ordinary shared-pair bonds when the distinction is being taught.
- Bond length, angle and order values must use consistent units and precision.
- Dashed lines, partial charges and dipole arrows must have a legend.
- Bond cylinders are graphical encodings, not literal rods between atoms.

## 5. Camera and interaction
Required baseline controls:
- Orbit / rotate.
- Zoom with sensible minimum and maximum distance.
- Pan.
- Reset camera.
- Preset views where the lesson defines a useful orientation.
- Select an atom or bond to reveal contextual information.
- Toggle labels, lone pairs, charges, bond angles and other relevant overlays.

Avoid camera motion that disorients the learner. Provide pause and reduced-motion behaviour.

## 6. Scene composition
- Use neutral, uncluttered backgrounds.
- Use soft, readable lighting and avoid excessive reflections.
- Maintain high contrast between atoms, bonds, labels and background.
- Keep labels from overlapping where possible; allow hide/show.
- Avoid unnecessary particles, glow, bloom, depth-of-field and ornamental effects.
- Use animation only to reveal a chemical relationship or process.

## 7. Motion standards
- Motion must be continuous, controlled and reversible where useful.
- Use a visible pause / resume and reset control.
- Provide a step-by-step mode for teacher explanation.
- Avoid implying that a pedagogical transition is a literal time-resolved molecular trajectory.
- Never animate an electron as a tiny planet following a classical orbit around a nucleus.
- When illustrating electron probability, prefer an explicitly labelled probability-density or orbital-shape representation appropriate to the syllabus.

## 8. Colour and accessibility
- Colour must be supplemented by text, shape, pattern or annotation.
- Include colour-vision-aware palette checks.
- Support readable font sizes on classroom displays.
- Keyboard-operable controls and visible focus states are required.
- Provide a concise text description of the model and the important visual changes.

## 9. Performance budgets (initial targets; verify on agreed hardware)
- Target 60 FPS on the reference desktop for ordinary chapter scenes; 30 FPS is the minimum acceptable under heavier scenes.
- Avoid unnecessary per-frame allocations and repeated geometry creation.
- Reuse geometries and materials; dispose of resources when a scene is unloaded.
- Limit particle counts and shader complexity to what the learning objective requires.
- Provide a graceful fallback message if WebGL is unavailable or context is lost.

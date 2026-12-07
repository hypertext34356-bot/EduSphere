# 04 — Atomic and Molecular 3D Engine

## 1. Responsibility
Provide reusable data models and visual components for atoms, ions, electron-configuration teaching aids, molecules, bonds, geometry and molecular comparison. This engine is the primary technical priority for the first release.

## 2. Atom model
Minimum atom record:
- Stable atom/model identifier.
- Element symbol and atomic number.
- Isotope / mass number when relevant.
- Charge and electron count.
- Electron configuration as structured data.
- Model classification and source.
- Optional pedagogical shell representation.
- Optional orbital representation only when syllabus and scientific review support it.

Do not derive chemical facts from the atom's display colour or mesh.

## 3. Electron arrangement
Support syllabus-appropriate display modes:
1. Element card: symbol, atomic number, proton/electron count and selected properties.
2. Shell configuration: discrete shell occupancy as a teaching model.
3. Electron configuration notation: text representation with subshells where required.
4. Lewis representation: valence electron dots for bonding lessons.
5. Orbital-shape illustration: only for the orbitals required by the verified curriculum.

A shell diagram is a simplified educational representation. It must not depict electrons as fixed planetary paths or imply a classical orbit. If an orbital is shown, explain that the shape represents a probability distribution, not a physical container.

## 4. Molecule model
Minimum molecule record:
- Stable model ID and display name.
- Molecular formula and total charge.
- Atom list with element identity.
- Bond list with endpoints and bond order / type.
- 3D coordinates or a documented geometry-generation rule.
- Geometry label and relevant ideal / measured angles.
- Polarity metadata when justified.
- Source and model classification.
- Known simplifications and limitations.

Coordinates must be validated for finite values and consistent units. A geometry generated from a teaching rule must be labelled as idealized where appropriate.

## 5. Bond and geometry engine
- Represent connectivity separately from visual geometry.
- Support single, double and triple bonds.
- Support ionic attraction as an electrostatic relationship rather than a covalent stick.
- Support lone-pair overlays for VSEPR teaching.
- Display idealized geometry and measured structural geometry as different data types.
- Provide angle and distance measurement tools with units.
- Support comparison of related structures.

## 6. Interactions
Initial interactions:
- Rotate / orbit, zoom and pan.
- Select an atom and inspect element / charge / role.
- Select a bond and inspect type / order / length if available.
- Toggle atom labels, bond labels, lone pairs, charges and dipoles.
- Switch between ball-and-stick, space-filling and Lewis-style views where meaningful.
- Compare two structures side by side.
- Reset model and camera.
- Run a guided sequence that highlights atoms, bonds, lone pairs or geometry.

## 7. Geometry and validation
- All atom references in a bond must resolve.
- No duplicate atom identifiers.
- Bond order must be in the supported set.
- Total charge and electron count must be internally consistent where those values are represented.
- Molecular formula generated from atom inventory must match the declared formula.
- Geometry and angle metadata must have units and provenance.
- Reject NaN, infinity and unreasonably large coordinates.
- Do not auto-invent missing structural data without marking the result as an idealized generated model.

## 8. Scientific calculation boundary
The initial engine is a teaching and visualization engine. It is not a quantum chemistry solver. Do not claim that it calculates true electron density, wavefunctions, bond energies or equilibrium geometry unless a validated solver and method are explicitly integrated and documented.

Use authoritative curated data for measured values. Use established pedagogical rules for idealized values and label them accordingly.

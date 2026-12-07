# EduSphere Chemistry Engine
**Specification:** Draft v1.0  
**Curriculum target:** Nepal NEB, Grades 11–12  
**First chapter:** Grade 11 — Chemical Bonding  
**Primary learning mode:** Interactive atomic and molecular 3D simulation  
**Status:** Architecture and product specification draft; curriculum map requires source-by-source validation before content lock.

## Purpose
The Chemistry Engine is a practical-first scientific learning environment integrated into EduSphere. It supplements—not replaces—the existing digital whiteboard. It gives teachers and students a manipulable 3D environment for exploring atoms, electron arrangements, bonding, molecular shape and related chemical phenomena.

The product is not intended to be a digital textbook with decorative 3D pictures. A visual must teach a defined concept, expose a meaningful interaction, or communicate a measurable scientific result.

## Documents
| File | Purpose |
|---|---|
| [00 Product vision](00-PRODUCT-VISION.md) | Goals, users, principles and scope |
| [01 NEB syllabus mapping](01-NEB-SYLLABUS-MAPPING.md) | Curriculum governance and chapter mapping |
| [02 Architecture](02-SYSTEM-ARCHITECTURE.md) | C# / TypeScript / Three.js boundaries |
| [03 Visual standards](03-3D-VISUAL-STANDARDS.md) | Scientific representation and visual quality |
| [04 Atomic and molecular engine](04-ATOMIC-MOLECULAR-ENGINE.md) | Model capabilities and interactions |
| [05 Chemical Bonding chapter](05-CHEMICAL-BONDING-CHAPTER.md) | First chapter functional specification |
| [06 Content schema](06-CONTENT-SCHEMA.md) | Data structures and lesson definitions |
| [07 Integration and safety](07-INTEGRATION-AND-SECURITY.md) | Host integration, performance and safety |
| [08 QA and acceptance](08-QA-ACCEPTANCE.md) | Verification and release gates |
| [09 Roadmap and decisions](09-ROADMAP-DECISIONS.md) | Delivery sequence and unresolved decisions |

## Non-negotiable rules
1. NEB syllabus coverage is the content boundary; do not silently import unrelated material from another board.
2. Distinguish scientifically accurate models, simplified teaching models and purely illustrative graphics.
3. Every simulation must state its assumptions and limitations.
4. The existing whiteboard must continue to work when the Chemistry Engine is unavailable.
5. The engine must support teacher-led demonstration and student exploration.
6. No content or code is merged into `main` until the specification and implementation changes are approved.

## Status vocabulary
- **Draft:** proposed and open to review.
- **Verified:** checked against authoritative curriculum or scientific references.
- **Approved:** accepted as a product requirement.
- **Implemented:** present in code and passing acceptance tests.

A document being present in this repository does not mean it is approved or implemented.

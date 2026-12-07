# 02 — System Architecture

## 1. Current repository observations
The inspected EduSphere repository contains a .NET web host and a TypeScript browser UI. The host project references a Core project. The browser UI is compiled as ES modules into the host's static web root. The current UI has a modular entry point and a JSON message API at `/api/message`. The host also exposes domain-specific endpoints for existing 3D solid and circuit features.

These observations inform the integration proposal; they are not a guarantee that every future deployment or runtime configuration is identical.

## 2. Architecture decision
Implement Chemistry as a separately initialized feature area, with a small host integration boundary. Do not place chemistry domain logic inside whiteboard pointer, stroke, selection or rendering modules.

### Logical layers
1. **EduSphere Host (C# / ASP.NET Core):** serves the application, applies request limits, hosts approved API endpoints and manages lifecycle.
2. **Chemistry bridge:** validates requests, routes commands, manages lesson/session state and serializes typed responses.
3. **Chemistry domain/core:** authoritative chemistry data, formula validation, units, supported calculation routines and simulation parameters.
4. **Chemistry UI (TypeScript):** lesson flow, controls, interaction state, accessibility and presentation.
5. **3D renderer (Three.js):** scene graph, camera, lighting, geometry, materials, labels and animation.
6. **Content package:** versioned curriculum map, chapter content, model definitions, assets and assessments.

### Dependency direction
- UI may call the chemistry bridge through a typed client.
- Renderer receives presentation-ready model data; it must not decide chemistry facts.
- Domain/core must not depend on Three.js, DOM objects or browser state.
- Content data references model identifiers and validated parameters; it must not contain executable scripts.
- Existing whiteboard modules must not import Chemistry Engine internals.

## 3. Suggested repository layout
Adapt after checking the full repository conventions; this is a proposed layout.

```text
src/
  EduSphere.Core/
    Chemistry/
      Domain/
      Models/
      Validation/
      Calculations/
  EduSphere.Host/
    Chemistry/
      Endpoints/
      Contracts/
    ui/src/
      chemistry/
        app/
        content/
        models/
        controls/
        three/
        services/
        types/
      main.ts
    wwwroot/
      chemistry-assets/
Documentation/
  Chemistry-Engine/
```

## 4. Integration approach
- Add a dedicated Chemistry entry point / launcher in the existing board interface.
- Launch the Chemistry workspace as a clearly isolated view or panel, with a route or host-controlled state boundary.
- Keep whiteboard state intact when opening and closing Chemistry.
- Provide explicit commands for open lesson, load model, set parameter, play, pause, step, reset and close.
- Use typed request/response contracts and schema validation.
- Prefer local static assets and deterministic calculations for the initial release.
- Avoid adding a second independent application server unless a measured technical requirement justifies it.

## 5. State ownership
| State | Owner |
|---|---|
| Current whiteboard strokes/pages/layers | Existing board store |
| Active Chemistry chapter/topic/lesson | Chemistry app state |
| Model parameters and simulation state | Chemistry domain/session |
| Camera, selected atom, display toggles | 3D viewer state |
| Curriculum metadata and lesson definitions | Versioned content |
| Authoritative calculation results | Chemistry domain/core |

## 6. Rendering and calculation separation
The domain returns chemically meaningful structures and values. The Three.js layer converts these into visual objects. For example, a molecule definition contains element identity, atom coordinates or geometry rules, bond definitions, charge and model metadata. The renderer turns those into spheres, cylinders, labels and overlays.

A visual animation may interpolate between valid pedagogical states, but the final state and displayed chemistry values must come from validated model data.

## 7. Technology policy
- **Three.js:** preferred 3D scene renderer.
- **TypeScript:** strict typing for UI, model contracts and interaction logic.
- **C#/.NET:** host integration and suitable authoritative domain services.
- **Math libraries:** add only when there is a concrete numerical requirement and licensing / maintenance has been reviewed.
- **Chemistry datasets:** use vetted, versioned datasets with explicit licences and provenance.
- **Physics / chemistry solvers:** do not introduce heavyweight quantum or molecular simulation engines for decorative effect. The first release uses explainable educational models.

## 8. Architecture decisions still open
- Whether Chemistry is rendered in a full-screen workspace, split panel or route.
- Whether domain validation lives entirely in C# or some deterministic validation is shared in TypeScript.
- Asset packaging and caching approach.
- Whether any future experiment solver requires a dedicated service.
These decisions require a short technical spike and review of the full solution before implementation.

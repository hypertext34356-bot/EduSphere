# 07 — Integration, Performance and Security

## 1. Host integration
The existing host uses ASP.NET Core and serves static browser assets. The current UI uses TypeScript ES modules and a JSON API. The Chemistry Engine should follow these established patterns unless a technical spike identifies a clear reason to change them.

- Keep chemistry endpoints under a dedicated route namespace, such as `/api/chemistry/*`.
- Use typed request and response contracts.
- Validate all incoming identifiers, enums, numbers and payload sizes.
- Do not accept arbitrary formula expressions as executable code.
- Keep Chemistry request handling separate from existing whiteboard message types.
- Add explicit cancellation and timeout handling for expensive operations.
- Return structured errors without exposing internal exception details.

## 2. Three.js lifecycle
- Create renderer, scene and camera only when the Chemistry viewer opens.
- Dispose geometries, materials, textures, render targets and event listeners when the viewer closes.
- Reuse shared atom geometries and materials.
- Avoid creating new objects on every animation frame.
- Handle resize, device pixel ratio and WebGL context loss.
- Pause rendering when hidden or not actively animating.
- Keep simulation state independent from scene graph state.

## 3. Security
- Content files are data, never executable scripts.
- Sanitize any rich text rendered from content.
- Restrict remote asset origins; prefer bundled assets.
- Enforce payload and request limits.
- Do not expose filesystem paths, secrets or internal exception traces to the browser.
- Validate all server-side calculations and state transitions.
- Avoid storing student personal data unless a separate privacy design and approval exist.

## 4. Classroom usability
- Full-screen / presentation mode.
- Clear return-to-board action.
- Large touch-friendly controls.
- Keyboard support for major controls.
- Stable layout at common classroom resolutions.
- High contrast and readable labels when projected.
- Teacher-controlled step advancement and reset.

## 5. Performance and fallback
Initial targets to validate on reference devices:
- 60 FPS target for typical scenes; no less than 30 FPS for the agreed stress scene.
- Initial usable viewer display within 3 seconds on the reference local machine after assets are cached.
- No persistent animation loop when the viewer is hidden.
- Graceful WebGL-unavailable and context-lost states.
- If 3D is unavailable, provide a 2D diagram / textual fallback for core content where practical.

These are proposed targets, not measured current performance claims. Record the reference hardware, browser, screen resolution and test procedure before using them as release gates.

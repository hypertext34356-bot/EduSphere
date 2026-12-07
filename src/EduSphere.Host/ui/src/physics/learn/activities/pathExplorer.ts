import type { MountFn } from "../../app/context.js";
import { el } from "../../app/context.js";
import type { Vector2 } from "../../core/types.js";
import { arrow, css, fmt, grid, makeCanvas, readoutRows, shell } from "./ui.js";
import { journeyStats } from "./logic.js";

export const mount: MountFn = (host) => {
  const { controls, stage, readout } = shell(host, "Path explorer",
    "Click on the grid to add points of a path (1 square = 1 m). Distance follows the path; displacement is the straight arrow from start to end.");
  const { canvas, fit } = makeCanvas(340);
  stage.append(canvas);
  let pts: Vector2[] = [{ x: 2, y: 2 }];
  const undo = el("button", "ph-btn", "Undo point", { type: "button" });
  const clear = el("button", "ph-btn danger", "Clear", { type: "button" });
  controls.append(undo, clear);
  const SQ = 28;
  function draw() {
    const { ctx, w, h } = fit();
    ctx.clearRect(0, 0, w, h); grid(ctx, w, h, SQ);
    const P = (p: Vector2): [number, number] => [p.x * SQ, h - p.y * SQ];
    ctx.strokeStyle = css("--ph-s1", "#2563eb"); ctx.lineWidth = 3; ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(...P(p)) : ctx.moveTo(...P(p)))); ctx.stroke();
    pts.forEach(p => { ctx.fillStyle = css("--ph-s1", "#2563eb"); ctx.beginPath(); ctx.arc(...P(p), 4, 0, 7); ctx.fill(); });
    if (pts.length > 1) arrow(ctx, ...P(pts[0]), ...P(pts[pts.length - 1]), css("--ph-s3", "#2f9e44"), 3);
    const s = journeyStats(pts);
    readoutRows(readout, [
      ["Distance (scalar)", `${fmt(s.distance)} m`], ["Displacement (vector)", `${fmt(s.displacement.x)}, ${fmt(s.displacement.y)} m`],
      ["|Displacement|", `${fmt(s.displacementMagnitude)} m`], ["Direction", `${fmt(s.displacementDirectionDeg, 1)}°`],
      ["Distance ≥ |displacement|", s.distance + 1e-9 >= s.displacementMagnitude ? "always true ✓" : "?"]
    ]);
  }
  canvas.addEventListener("click", e => {
    const r = canvas.getBoundingClientRect();
    pts.push({ x: Math.round((e.clientX - r.left) / SQ), y: Math.round((r.bottom - e.clientY) / SQ) });
    draw();
  });
  undo.addEventListener("click", () => { if (pts.length > 1) pts.pop(); draw(); });
  clear.addEventListener("click", () => { pts = [pts[0]]; draw(); });
  window.addEventListener("resize", draw);
  draw();
  return () => { window.removeEventListener("resize", draw); host.replaceChildren(); };
};

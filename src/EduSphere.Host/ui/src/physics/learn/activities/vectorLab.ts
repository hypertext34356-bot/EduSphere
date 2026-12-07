import type { MountFn } from "../../app/context.js";
import { arrow, css, fmt, grid, makeCanvas, readoutRows, shell, slider } from "./ui.js";
import { vectorLabResult } from "./logic.js";

export const mount: MountFn = (host) => {
  const { controls, stage, readout } = shell(host, "Vector lab",
    "Two vectors A and B with magnitude and angle (from +X, anticlockwise). Components are found with cos and sin; the resultant adds the components.");
  const { canvas, fit } = makeCanvas(340);
  stage.append(canvas);
  const am = slider("|A|", 0, 10, 0.5, 6, "", draw), aa = slider("angle A", -180, 180, 5, 30, "°", draw);
  const bm = slider("|B|", 0, 10, 0.5, 4, "", draw), ba = slider("angle B", -180, 180, 5, 120, "°", draw);
  controls.append(am.row, aa.row, bm.row, ba.row);
  function draw() {
    const { ctx, w, h } = fit();
    const r = vectorLabResult({ magnitude: am.get(), angleDeg: aa.get() }, { magnitude: bm.get(), angleDeg: ba.get() });
    const k = Math.min(w, h) / 30, ox = w / 2, oy = h / 2;
    const P = (x: number, y: number): [number, number] => [ox + x * k, oy - y * k];
    ctx.clearRect(0, 0, w, h); grid(ctx, w, h, k * 2);
    ctx.strokeStyle = css("--ph-ink-3", "#8a94a8"); ctx.beginPath(); ctx.moveTo(0, oy); ctx.lineTo(w, oy); ctx.moveTo(ox, 0); ctx.lineTo(ox, h); ctx.stroke();
    const s1 = css("--ph-s1", "#2563eb"), s2 = css("--ph-s2", "#e8590c"), s3 = css("--ph-s3", "#2f9e44");
    arrow(ctx, ...P(0, 0), ...P(r.va.x, r.va.y), s1);
    arrow(ctx, ...P(r.va.x, r.va.y), ...P(r.va.x + r.vb.x, r.va.y + r.vb.y), s2);
    arrow(ctx, ...P(0, 0), ...P(r.resultant.x, r.resultant.y), s3, 3.5);
    ctx.setLineDash([4, 4]); ctx.strokeStyle = s1; ctx.beginPath();
    ctx.moveTo(...P(0, 0)); ctx.lineTo(...P(r.va.x, 0)); ctx.lineTo(...P(r.va.x, r.va.y)); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = s1; ctx.fillText("A", ...P(r.va.x / 2, r.va.y / 2 + 0.6));
    ctx.fillStyle = s2; ctx.fillText("B", ...P(r.va.x + r.vb.x / 2, r.va.y + r.vb.y / 2 + 0.6));
    ctx.fillStyle = s3; ctx.fillText("R = A + B", ...P(r.resultant.x / 2, r.resultant.y / 2 - 0.8));
    readoutRows(readout, [
      ["Ax, Ay", `${fmt(r.va.x)}, ${fmt(r.va.y)}`], ["Bx, By", `${fmt(r.vb.x)}, ${fmt(r.vb.y)}`],
      ["Rx, Ry", `${fmt(r.resultant.x)}, ${fmt(r.resultant.y)}`],
      ["|R|", fmt(r.magnitude)], ["direction of R (atan2)", `${fmt(r.directionDeg, 1)}°`],
      ["A − B", `${fmt(r.difference.x)}, ${fmt(r.difference.y)}`]
    ]);
  }
  window.addEventListener("resize", draw);
  draw();
  return () => { window.removeEventListener("resize", draw); host.replaceChildren(); };
};

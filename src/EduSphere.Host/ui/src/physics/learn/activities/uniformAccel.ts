import type { MountFn } from "../../app/context.js";
import { arrow, css, fmt, grid, makeCanvas, readoutRows, shell, slider } from "./ui.js";
import { uaAverageVelocityPosition, uaPosition, uaVelocity, uaVelocitySquaredCheck } from "./logic.js";

export const mount: MountFn = (host) => {
  const { controls, stage, readout } = shell(host, "Equations of uniform acceleration",
    "Move the time marker. The area under the v–t graph is the displacement, which the three equations of motion all reproduce.");
  const { canvas, fit } = makeCanvas(320);
  stage.append(canvas);
  const u = slider("u", -10, 20, 0.5, 2, "m/s", draw), a = slider("a", -5, 5, 0.25, 1.5, "m/s²", draw);
  const T = slider("duration", 1, 12, 0.5, 8, "s", draw), t = slider("time t", 0, 12, 0.1, 5, "s", draw);
  controls.append(u.row, a.row, T.row, t.row);
  function draw() {
    const { ctx, w, h } = fit();
    const p = { u: u.get(), a: a.get() }, dur = T.get(), tt = Math.min(t.get(), dur);
    const vs = [p.u, uaVelocity(p, dur), 0], vmax = Math.max(...vs) * 1.1 || 1, vmin = Math.min(...vs) * 1.1;
    const L = 40, B = 24, pw = w - L - 12, ph = h - B - 12, span = vmax - vmin || 1;
    const X = (x: number) => L + (x / dur) * pw, Y = (v: number) => 12 + ((vmax - v) / span) * ph;
    ctx.clearRect(0, 0, w, h); grid(ctx, w, h, 40);
    ctx.fillStyle = css("--ph-s1", "#2563eb") + "33"; ctx.beginPath(); ctx.moveTo(X(0), Y(0));
    ctx.lineTo(X(0), Y(p.u)); ctx.lineTo(X(tt), Y(uaVelocity(p, tt))); ctx.lineTo(X(tt), Y(0)); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = css("--ph-ink-3", "#8a94a8"); ctx.beginPath(); ctx.moveTo(L, Y(0)); ctx.lineTo(w - 6, Y(0)); ctx.moveTo(L, 8); ctx.lineTo(L, h - B); ctx.stroke();
    ctx.strokeStyle = css("--ph-s1", "#2563eb"); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(X(0), Y(p.u)); ctx.lineTo(X(dur), Y(uaVelocity(p, dur))); ctx.stroke();
    ctx.fillStyle = css("--ph-ink-2", "#4a5468"); ctx.fillText("v (m/s)", 4, 14); ctx.fillText("t (s)", w - 30, Y(0) - 6);
    arrow(ctx, X(tt), Y(0), X(tt), Y(uaVelocity(p, tt)), css("--ph-s2", "#e8590c"), 2);
    const v = uaVelocity(p, tt), s = uaPosition(p, tt), chk = uaVelocitySquaredCheck(p, tt);
    readoutRows(readout, [
      ["v = u + at", `${fmt(p.u)} + ${fmt(p.a)}×${fmt(tt)} = ${fmt(v)} m/s`],
      ["s = ut + ½at²", `${fmt(s)} m`], ["s = ½(u+v)t", `${fmt(uaAverageVelocityPosition(p, tt))} m  (same ✓)`],
      ["v² = u² + 2as", `${fmt(chk.lhs)} = ${fmt(chk.rhs)} ✓`], ["slope of v–t", `${fmt(p.a)} m/s² (= a)`]]);
  }
  draw();
  return () => host.replaceChildren();
};

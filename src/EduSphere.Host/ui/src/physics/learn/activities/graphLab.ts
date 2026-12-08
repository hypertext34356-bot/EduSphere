import { el, type MountFn } from "../../app/context.js";
import { areaUnderV, sampleSegments, slopeOfV, type Segment } from "./logic.js";
import { css, fmt, grid, makeCanvas, readoutRows, shell, slider } from "./ui.js";

export const mount: MountFn = (host) => {
  const { controls, stage, readout } = shell(host, "Motion graphs",
    "Build a motion from three stretches of constant acceleration. Watch a–t, v–t and s–t together: slope of s–t is v, slope of v–t is a, area under v–t is displacement.");
  const { canvas, fit } = makeCanvas(430);
  stage.append(canvas);
  const v0 = slider("start velocity", -10, 10, 1, 0, "m/s", draw);
  const rows = [[3, 2], [3, 0], [3, -3]].map(([d, ac], i) =>
    ({ d: slider(`stretch ${i + 1} time`, 0.5, 8, 0.5, d, "s", draw), a: slider(`stretch ${i + 1} a`, -6, 6, 0.5, ac, "m/s²", draw) }));
  const t0 = slider("area/slope from t =", 0, 24, 0.5, 0, "s", draw), t1 = slider("to t =", 0, 24, 0.5, 6, "s", draw);
  controls.append(v0.row, ...rows.flatMap(r => [r.d.row, r.a.row]), el("hr"), t0.row, t1.row);
  function panel(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, label: string,
    xs: number[], ys: number[], color: string, shade?: [number, number]) {
    const tmax = Math.max(...xs, 1), lo = Math.min(0, ...ys), hi = Math.max(0, ...ys), span = (hi - lo) || 1;
    const X = (t: number) => x + 34 + (t / tmax) * (w - 44), Y = (v: number) => y + 6 + ((hi - v) / span) * (h - 22);
    ctx.strokeStyle = css("--ph-line", "#dde3ee"); ctx.strokeRect(x + 34, y + 6, w - 44, h - 22);
    ctx.strokeStyle = css("--ph-ink-3", "#8a94a8"); ctx.beginPath(); ctx.moveTo(x + 34, Y(0)); ctx.lineTo(x + w - 10, Y(0)); ctx.stroke();
    if (shade) {
      ctx.fillStyle = color + "33"; ctx.beginPath(); ctx.moveTo(X(shade[0]), Y(0));
      xs.forEach((t, i) => { if (t >= shade[0] && t <= shade[1]) ctx.lineTo(X(t), Y(ys[i])); });
      ctx.lineTo(X(shade[1]), Y(0)); ctx.closePath(); ctx.fill();
    }
    ctx.strokeStyle = color; ctx.lineWidth = 2.5; ctx.beginPath();
    xs.forEach((t, i) => (i ? ctx.lineTo(X(t), Y(ys[i])) : ctx.moveTo(X(t), Y(ys[i])))); ctx.stroke();
    ctx.fillStyle = css("--ph-ink-2", "#4a5468"); ctx.fillText(label, x + 2, y + 16);
    ctx.fillText(fmt(hi, 1), x + 2, y + 28); ctx.fillText(fmt(lo, 1), x + 2, y + h - 12);
  }
  function draw() {
    const { ctx, w, h } = fit();
    const segs: Segment[] = rows.map(r => ({ duration: r.d.get(), acceleration: r.a.get() }));
    const pts = sampleSegments(segs, v0.get());
    const total = pts[pts.length - 1].t, a = Math.min(t0.get(), total), b = Math.min(Math.max(t1.get(), a), total);
    ctx.clearRect(0, 0, w, h); grid(ctx, w, h, 40);
    const ph = h / 3, xs = pts.map(p => p.t);
    panel(ctx, 0, 0, w, ph, "a (m/s²)", xs, pts.map(p => p.a), css("--ph-s3", "#2f9e44"));
    panel(ctx, 0, ph, w, ph, "v (m/s)", xs, pts.map(p => p.v), css("--ph-s1", "#2563eb"), [a, b]);
    panel(ctx, 0, 2 * ph, w, ph, "s (m)", xs, pts.map(p => p.s), css("--ph-s2", "#e8590c"));
    readoutRows(readout, [["total time", `${fmt(total)} s`], ["area under v–t", `${fmt(areaUnderV(pts, a, b))} m (displacement)`],
      ["slope of v–t", `${fmt(slopeOfV(pts, a, b))} m/s² (mean a)`], ["final velocity", `${fmt(pts[pts.length - 1].v)} m/s`],
      ["final position", `${fmt(pts[pts.length - 1].s)} m`]]);
  }
  window.addEventListener("resize", draw);
  draw();
  return () => { window.removeEventListener("resize", draw); host.replaceChildren(); };
};

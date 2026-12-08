import type { MountFn } from "../../app/context.js";
import { arrow, css, fmt, loop, makeCanvas, readoutRows, shell, slider } from "./ui.js";
import { uaPosition, uaVelocity, vaKind, vaStopTime } from "./logic.js";

export const mount: MountFn = (host) => {
  const { controls, stage, readout } = shell(host, "Velocity and acceleration",
    "A car moves along a straight track (right is +). Velocity says how fast and which way; acceleration says how the velocity changes. When v and a point the same way the car speeds up; opposite ways, it slows down.");
  const { canvas, fit } = makeCanvas(260);
  stage.append(canvas);
  const u = slider("initial velocity u", -10, 10, 0.5, 4, "m/s", reset);
  const a = slider("acceleration a", -5, 5, 0.25, -1, "m/s²", reset);
  controls.append(u.row, a.row);
  let t = 0;
  function reset() { t = 0; }
  function draw() {
    const { ctx, w, h } = fit();
    const p = { u: u.get(), a: a.get() };
    const v = uaVelocity(p, t), x = uaPosition(p, t);
    const scale = 18, cx = w / 2, road = h * 0.72;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = css("--ph-surface-2", "#eef1f7"); ctx.fillRect(0, road, w, h - road);
    ctx.strokeStyle = css("--ph-ink-3", "#8a94a8"); ctx.setLineDash([10, 10]); ctx.beginPath(); ctx.moveTo(0, road + 20); ctx.lineTo(w, road + 20); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = css("--ph-ink-3", "#8a94a8");
    const off = ((cx - x * scale) % 60 + 60) % 60;       // scrolling ticks make motion visible
    for (let tx = off - 60; tx < w + 60; tx += 60) ctx.fillRect(tx, road, 2, 10);
    const car = cx - 28;
    ctx.fillStyle = css("--ph-s1", "#2563eb"); ctx.beginPath(); ctx.roundRect(car, road - 30, 56, 24, 6); ctx.fill();
    ctx.fillStyle = "#222"; for (const dx of [10, 40]) { ctx.beginPath(); ctx.arc(car + dx, road - 4, 7, 0, 7); ctx.fill(); }
    arrow(ctx, cx, road - 62, cx + v * 8, road - 62, css("--ph-s2", "#e8590c"), 3.5);
    arrow(ctx, cx, road - 90, cx + p.a * 16, road - 90, css("--ph-s4", "#9c36b5"), 3.5);
    ctx.fillStyle = css("--ph-s2", "#e8590c"); ctx.fillText("v", cx + v * 8 + 6, road - 58);
    ctx.fillStyle = css("--ph-s4", "#9c36b5"); ctx.fillText("a", cx + p.a * 16 + 6, road - 86);
    const stop = vaStopTime(p);
    readoutRows(readout, [["time", `${fmt(t)} s`], ["position x", `${fmt(x)} m`], ["velocity v", `${fmt(v)} m/s`],
      ["speed |v|", `${fmt(Math.abs(v))} m/s`], ["acceleration a", `${fmt(p.a)} m/s²`], ["motion", vaKind(v, p.a)],
      ["momentarily at rest at", stop === null ? "never (t>0)" : `${fmt(stop)} s`]]);
  }
  const stopLoop = loop(dt => { t += dt; if (t > 12) t = 0; draw(); });
  return () => { stopLoop(); host.replaceChildren(); };
};

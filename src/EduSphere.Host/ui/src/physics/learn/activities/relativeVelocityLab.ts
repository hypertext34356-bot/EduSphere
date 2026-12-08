import type { MountFn } from "../../app/context.js";
import { arrow, css, fmt, loop, makeCanvas, readoutRows, shell, slider } from "./ui.js";
import { headingToCrossStraight, riverCrossing } from "./logic.js";
import { el } from "../../app/context.js";

export const mount: MountFn = (host) => {
  const { controls, stage, readout } = shell(host, "Boat in a river",
    "The river flows right (+x). The boat's velocity relative to the ground is its velocity relative to the water plus the water's velocity: v(boat,ground) = v(boat,water) + v(water,ground).");
  const { canvas, fit } = makeCanvas(360);
  stage.append(canvas);
  let t = 0;
  const bs = slider("boat speed (in still water)", 1, 10, 0.5, 4, "m/s", reset), rs = slider("river speed", 0, 8, 0.5, 2, "m/s", reset);
  const wd = slider("river width", 20, 200, 10, 100, "m", reset), hd = slider("heading (from +x)", 0, 180, 5, 90, "°", reset);
  const best = el("button", "ph-btn", "Aim to land straight across", { type: "button" });
  best.addEventListener("click", () => {
    const hh = headingToCrossStraight(bs.get(), rs.get());
    if (hh === null) { readout.prepend(el("p", "pa-note", "The river is faster than the boat: you cannot land straight across.")); return; }
    hd.set(hh); reset();
  });
  controls.append(bs.row, rs.row, wd.row, hd.row, best);
  function reset() { t = 0; }
  const stopLoop = loop(dt => {
    const p = { boatSpeed: bs.get(), riverSpeed: rs.get(), width: wd.get(), headingDeg: hd.get() };
    const r = riverCrossing(p);
    if (r.crosses && t < r.time) t = Math.min(r.time, t + dt * 2); else if (t >= r.time) t = 0;
    const { ctx, w, h } = fit();
    const bank = 40, k = (h - 2 * bank) / p.width;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "#6bb36b"; ctx.fillRect(0, 0, w, bank); ctx.fillRect(0, h - bank, w, bank);
    const water = ctx.createLinearGradient(0, bank, 0, h - bank); water.addColorStop(0, "#3b82c4"); water.addColorStop(1, "#5ea6dd");
    ctx.fillStyle = water; ctx.fillRect(0, bank, w, h - 2 * bank);
    ctx.strokeStyle = "rgba(255,255,255,.35)"; ctx.lineWidth = 2;
    const flow = (performance.now() / 1000) * p.riverSpeed * 12;      // moving ripples show the current
    for (let row = 0; row < 7; row++) for (let i = -1; i < w / 90 + 1; i++) {
      const x = ((i * 90 + row * 37 + flow) % (w + 90)) - 45, y = bank + ((row + 0.5) * (h - 2 * bank)) / 7;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 15, y - 5, x + 30, y); ctx.stroke();
    }
    const sx = 60, sy = h - bank, bx = sx + (r.crosses ? r.ground.x * t * k : 0), by = sy - (r.crosses ? r.ground.y * t * k : 0);
    ctx.setLineDash([6, 5]); ctx.strokeStyle = "#fff"; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(bx, by); ctx.stroke(); ctx.setLineDash([]);
    ctx.save(); ctx.translate(bx, by); ctx.rotate(-Math.atan2(r.ground.y, r.ground.x) + 0 * 1);
    ctx.fillStyle = css("--ph-s2", "#e8590c"); ctx.beginPath(); ctx.moveTo(16, 0); ctx.lineTo(-12, -8); ctx.lineTo(-12, 8); ctx.closePath(); ctx.fill(); ctx.restore();
    const S = 9;
    arrow(ctx, bx, by, bx + r.boat.x * S, by - r.boat.y * S, "#ffd43b", 3);
    arrow(ctx, bx, by, bx + p.riverSpeed * S, by, "#fff", 3);
    arrow(ctx, bx, by, bx + r.ground.x * S, by - r.ground.y * S, css("--ph-s3", "#2f9e44"), 4);
    readoutRows(readout, [["boat relative to water", `${fmt(r.boat.x)}, ${fmt(r.boat.y)} m/s`], ["river", `${fmt(p.riverSpeed)}, 0 m/s`],
      ["ground velocity", `${fmt(r.ground.x)}, ${fmt(r.ground.y)} m/s`], ["ground speed", `${fmt(r.groundSpeed)} m/s`],
      ["crossing time", r.crosses ? `${fmt(r.time)} s` : "never reaches the far bank"], ["drift downstream", r.crosses ? `${fmt(r.drift)} m` : "—"]]);
  });
  return () => { stopLoop(); host.replaceChildren(); };
};

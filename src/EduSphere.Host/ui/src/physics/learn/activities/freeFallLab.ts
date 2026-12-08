import { el, type MountFn } from "../../app/context.js";
import { ffApexHeight, ffApexTime, ffHeight, ffLandingTime, ffVelocity } from "./logic.js";
import { arrow, css, fmt, loop, makeCanvas, readoutRows, shell, slider } from "./ui.js";

const G: Record<string, number> = { Earth: 9.8, Moon: 1.62, Mars: 3.71, Jupiter: 24.8 };

export const mount: MountFn = (host) => {
  const { controls, stage, readout } = shell(host, "Free fall",
    "Up is positive, so the acceleration is −g. Throw something up, drop it, or change planets. Velocity points up while rising, is zero at the top, and points down while falling.");
  const { canvas, fit } = makeCanvas(380);
  stage.append(canvas);
  let g = G.Earth, t = 0, trail: number[] = [];
  const h0 = slider("start height", 0, 60, 1, 20, "m", reset), v0 = slider("initial velocity (up +)", -20, 30, 1, 10, "m/s", reset);
  const sel = el("select", "ph-input", undefined, { "aria-label": "planet" });
  for (const [n, v] of Object.entries(G)) sel.append(el("option", "", `${n} (g = ${v})`, { value: String(v) }));
  sel.addEventListener("change", () => { g = Number(sel.value); reset(); });
  const again = el("button", "ph-btn primary", "Launch again", { type: "button" }); again.addEventListener("click", reset);
  controls.append(sel, h0.row, v0.row, again);
  function reset() { t = 0; trail = []; }
  const loopStop = loop(dt => {
    const p = { h0: h0.get(), v0: v0.get(), g }, land = ffLandingTime(p) ?? 0;
    if (t < land) { t = Math.min(land, t + dt); trail.push(ffHeight(p, t)); }
    const { ctx, w, h } = fit();
    const top = Math.max(p.h0, ffApexHeight(p), 1) * 1.15, Y = (y: number) => h - 24 - (y / top) * (h - 50);
    ctx.clearRect(0, 0, w, h);
    const sky = ctx.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, css("--ph-stage-top", "#7ab8f5")); sky.addColorStop(1, css("--ph-stage-bottom", "#d6ecff"));
    ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#4f8f3a"; ctx.fillRect(0, h - 24, w, 24);
    const cx = w / 2, y = ffHeight(p, t), v = ffVelocity(p, t);
    trail.forEach((ty, i) => { ctx.fillStyle = `rgba(255,255,255,${(i / trail.length) * 0.7})`; ctx.beginPath(); ctx.arc(cx + ((i % 2) - 0.5) * 6, Y(ty), 3, 0, 7); ctx.fill(); });
    const sq = Math.max(0, Math.min(0.25, Math.abs(v) / 120));  // slight stretch with speed
    ctx.fillStyle = css("--ph-s2", "#e8590c"); ctx.beginPath(); ctx.ellipse(cx, Y(y), 12 * (1 - sq), 12 * (1 + sq), 0, 0, 7); ctx.fill();
    arrow(ctx, cx + 28, Y(y), cx + 28, Y(y) - v * 3, "#fff", 3);
    arrow(ctx, cx + 48, Y(y), cx + 48, Y(y) + g * 3, "#ffd43b", 3);
    ctx.fillStyle = "#fff"; ctx.fillText("v", cx + 32, Y(y) - v * 3); ctx.fillStyle = "#ffd43b"; ctx.fillText("g", cx + 52, Y(y) + g * 3);
    readoutRows(readout, [["time", `${fmt(t)} s`], ["height y", `${fmt(y)} m`], ["velocity v", `${fmt(v)} m/s`],
      ["top of flight", p.v0 > 0 ? `${fmt(ffApexHeight(p))} m at ${fmt(ffApexTime(p))} s` : "starts descending"],
      ["lands after", ffLandingTime(p) === null ? "never" : `${fmt(land)} s`], ["g", `${g} m/s² (acts down)`]]);
  });
  return () => { loopStop(); host.replaceChildren(); };
};

import { el, type MountFn } from "../../app/context.js";
import { m2dLandingTime, m2dPosition, m2dVelocity } from "./logic.js";
import { arrow, css, fmt, loop, makeCanvas, readoutRows, shell, slider } from "./ui.js";

export const mount: MountFn = (host) => {
  const { controls, stage, readout } = shell(host, "Two motions at once",
    "Horizontal and vertical motions are independent: x moves at constant velocity, y accelerates down at g. A dropped ball (right) falls exactly as fast as the one thrown sideways (left) - compare their heights.");
  const { canvas, fit } = makeCanvas(380);
  stage.append(canvas);
  let t = 0;
  const vx = slider("horizontal velocity", 0, 20, 1, 8, "m/s", reset), vy = slider("vertical velocity (up +)", -10, 20, 1, 6, "m/s", reset);
  const h0 = slider("start height", 0, 40, 1, 10, "m", reset);
  const slow = el("input", "", undefined, { type: "checkbox" });
  const slowRow = el("label", "pa-check"); slowRow.append(slow, el("span", "", " slow motion"));
  controls.append(vx.row, vy.row, h0.row, slowRow);
  function reset() { t = 0; }
  const stopLoop = loop(dt => {
    const m = { x0: 0, y0: h0.get(), vx: vx.get(), vy0: vy.get(), g: 9.8 };
    const land = m2dLandingTime(m) ?? 1;
    t += dt * (slow.checked ? 0.25 : 1); if (t > land + 0.8) t = 0;
    const tt = Math.min(t, land);
    const { ctx, w, h } = fit();
    const rangeX = m.vx * land + 1, topY = Math.max(m.y0 + (m.vy0 > 0 ? (m.vy0 ** 2) / (2 * m.g) : 0), 1);
    const k = Math.min((w - 90) / Math.max(rangeX, 5), (h - 60) / (topY * 1.15)), ox = 30, gy = h - 24;
    const P = (x: number, y: number): [number, number] => [ox + x * k, gy - y * k];
    ctx.clearRect(0, 0, w, h);
    const sky = ctx.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, "#8ec5ff"); sky.addColorStop(1, "#e6f3ff");
    ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h); ctx.fillStyle = "#4f8f3a"; ctx.fillRect(0, gy, w, 24);
    ctx.strokeStyle = "rgba(0,0,0,.18)"; ctx.setLineDash([3, 5]); ctx.beginPath();
    for (let s = 0; s <= 60; s++) { const q = m2dPosition(m, (land * s) / 60); s ? ctx.lineTo(...P(q.x, q.y)) : ctx.moveTo(...P(q.x, q.y)); } ctx.stroke(); ctx.setLineDash([]);
    for (let i = 0; i <= 8; i++) {                                    // stroboscopic marks every 0.2 s
      const ts = i * 0.2; if (ts > tt) break; const q = m2dPosition(m, ts);
      ctx.fillStyle = "rgba(232,89,12,.25)"; ctx.beginPath(); ctx.arc(...P(q.x, q.y), 5, 0, 7); ctx.fill();
      ctx.strokeStyle = "rgba(0,0,0,.25)"; ctx.beginPath(); ctx.moveTo(...P(q.x, q.y)); ctx.lineTo(...P(q.x, 0)); ctx.stroke();
    }
    const q = m2dPosition(m, tt), v = m2dVelocity(m, tt);
    ctx.fillStyle = css("--ph-s2", "#e8590c"); ctx.beginPath(); ctx.arc(...P(q.x, q.y), 9, 0, 7); ctx.fill();
    const [px, py] = P(q.x, q.y);
    arrow(ctx, px, py, px + v.x * 4, py, css("--ph-s1", "#2563eb"), 3); arrow(ctx, px, py, px, py - v.y * 4, css("--ph-s3", "#2f9e44"), 3);
    const dropX = w - 40, dropY = m.y0 - 0.5 * m.g * tt * tt;               // the dropped reference ball
    ctx.fillStyle = "#555"; ctx.beginPath(); ctx.arc(dropX, gy - Math.max(0, dropY) * k, 9, 0, 7); ctx.fill();
    readoutRows(readout, [["t", `${fmt(tt)} s`], ["x = vₓt", `${fmt(q.x)} m`], ["y", `${fmt(q.y)} m`],
      ["vₓ (never changes)", `${fmt(v.x)} m/s`], ["v_y = u_y − gt", `${fmt(v.y)} m/s`], ["time of flight", `${fmt(land)} s`], ["range", `${fmt(m.vx * land)} m`]]);
  });
  return () => { stopLoop(); host.replaceChildren(); };
};

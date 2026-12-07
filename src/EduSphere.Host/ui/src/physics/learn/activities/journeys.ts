import type { MountFn } from "../../app/context.js";
import { el } from "../../app/context.js";
import { arrow, css, fmt, grid, makeCanvas, readoutRows, shell } from "./ui.js";
import { JOURNEYS, journeyStats } from "./logic.js";

export const mount: MountFn = (host) => {
  const { controls, stage, readout } = shell(host, "Journeys: speed or velocity?",
    "Pick a journey, predict the numbers, then reveal. Average speed uses distance; average velocity uses displacement.");
  const { canvas, fit } = makeCanvas(300);
  const story = el("p", "pa-story");
  const quiz = el("div", "pa-quiz");
  stage.append(story, canvas, quiz);
  let cur = JOURNEYS[0];
  function draw() {
    const { ctx, w, h } = fit();
    const xs = cur.points.map(p => p.x), ys = cur.points.map(p => p.y);
    const k = Math.min((w - 40) / (Math.max(...xs) - Math.min(...xs) || 1), (h - 40) / (Math.max(...ys) - Math.min(...ys) || 1));
    const P = (p: { x: number; y: number }): [number, number] => [20 + (p.x - Math.min(...xs)) * k, h - 20 - (p.y - Math.min(...ys)) * k];
    ctx.clearRect(0, 0, w, h); grid(ctx, w, h, 30);
    ctx.strokeStyle = css("--ph-s1", "#2563eb"); ctx.lineWidth = 3; ctx.beginPath();
    cur.points.forEach((p, i) => (i ? ctx.lineTo(...P(p)) : ctx.moveTo(...P(p)))); ctx.stroke();
    const a = P(cur.points[0]), b = P(cur.points[cur.points.length - 1]);
    if (Math.hypot(a[0] - b[0], a[1] - b[1]) > 3) arrow(ctx, ...a, ...b, css("--ph-s3", "#2f9e44"));
    else { ctx.fillStyle = css("--ph-s3", "#2f9e44"); ctx.fillText("start = end: displacement is zero", 24, 24); }
  }
  function load(i: number) {
    cur = JOURNEYS[i]; story.textContent = cur.story; readout.replaceChildren(); quiz.replaceChildren();
    const s = journeyStats(cur.points, cur.time);
    const dIn = el("input", "ph-input", undefined, { type: "number", placeholder: "distance (m)", "aria-label": "distance" });
    const sIn = el("input", "ph-input", undefined, { type: "number", placeholder: "average speed (m/s)", "aria-label": "average speed" });
    const vIn = el("input", "ph-input", undefined, { type: "number", placeholder: "|average velocity| (m/s)", "aria-label": "average velocity" });
    const check = el("button", "ph-btn primary", "Check my answers", { type: "button" });
    const msg = el("p", "pa-note");
    const near = (g: string, t: number) => g !== "" && Math.abs(Number(g) - t) <= Math.max(0.01 * Math.abs(t), 0.01);
    check.addEventListener("click", () => {
      const ok = [near(dIn.value, s.distance), near(sIn.value, s.averageSpeed!), near(vIn.value, s.averageVelocityMagnitude!)];
      msg.textContent = ok.every(Boolean) ? "All correct! ✓" : `Correct: ${ok.filter(Boolean).length}/3. Check which quantity uses path length and which uses the straight start-to-end arrow.`;
      readoutRows(readout, [["Distance", `${fmt(s.distance)} m`], ["Average speed", `${fmt(s.averageSpeed!)} m/s`],
        ["|Displacement|", `${fmt(s.displacementMagnitude)} m`], ["|Average velocity|", `${fmt(s.averageVelocityMagnitude!)} m/s`]]);
    });
    quiz.append(dIn, sIn, vIn, check, msg);
    draw();
  }
  JOURNEYS.forEach((j, i) => {
    const b = el("button", "ph-btn", j.title, { type: "button" }); b.addEventListener("click", () => load(i)); controls.append(b);
  });
  window.addEventListener("resize", draw);
  load(0);
  return () => { window.removeEventListener("resize", draw); host.replaceChildren(); };
};

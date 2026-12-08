import type { GraphPreset } from "../../content/schema.js";

/** Draws one of the small preset graphs used by "choose the correct graph" questions. */
export function drawPreset(canvas: HTMLCanvasElement, preset: GraphPreset): void {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const W = 150, H = 100;
  canvas.width = W * dpr; canvas.height = H * dpr;
  canvas.style.width = `${W}px`; canvas.style.height = `${H}px`;
  const g = canvas.getContext("2d");
  if (!g) return;
  g.scale(dpr, dpr);
  const css = getComputedStyle(document.documentElement);
  const ink = css.getPropertyValue("--ph-muted").trim() || "#5b6b86";
  const accent = css.getPropertyValue("--ph-accent").trim() || "#2563eb";
  g.clearRect(0, 0, W, H);

  // axes: the horizontal axis sits in the middle for graphs that go negative
  const signed = preset === "line-down" || preset === "line-neg-const" || preset === "parabola-up" || preset === "line-zero";
  const x0 = 14, x1 = W - 8, y0 = signed ? H / 2 : H - 14, yTop = 8;
  g.strokeStyle = ink; g.lineWidth = 1;
  g.beginPath(); g.moveTo(x0, yTop - 2); g.lineTo(x0, H - 8); g.moveTo(x0, y0); g.lineTo(x1, y0); g.stroke();

  const up = y0 - yTop - 6, down = (H - 8) - y0 - 6;
  const f: Record<GraphPreset, (t: number) => number> = {
    "line-flat": () => 0.55 * up,
    "line-zero": () => 0,
    "line-up": t => t * up,
    "line-down": t => -t * down,
    "line-neg-const": () => -0.6 * down,
    "parabola-down": t => (1 - (2 * t - 1) ** 2) * up,
    "parabola-up": t => -(1 - (2 * t - 1) ** 2) * down,
    "arch-speed": t => (0.35 + 0.65 * (1 - (2 * t - 1) ** 2)) * up,
    "v-shape-speed": t => (0.25 + 0.75 * Math.abs(2 * t - 1)) * up,
    "trajectory-parabola": t => (1 - (2 * t - 1) ** 2) * up
  };
  g.strokeStyle = accent; g.lineWidth = 2.4; g.lineJoin = "round";
  g.beginPath();
  for (let i = 0; i <= 60; i++) {
    const t = i / 60;
    const x = x0 + 4 + t * (x1 - x0 - 8), y = y0 - f[preset](t);
    if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
  }
  g.stroke();
}

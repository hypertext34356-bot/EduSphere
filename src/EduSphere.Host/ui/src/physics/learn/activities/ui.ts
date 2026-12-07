/** Small DOM/Canvas helpers shared by the activities. */
import { el } from "../../app/context.js";

export interface Slider { row: HTMLElement; get(): number; set(v: number): void }

export function slider(label: string, min: number, max: number, step: number, value: number,
  unit: string, onInput: () => void): Slider {
  const row = el("label", "pa-slider");
  const name = el("span", "pa-slider-name", label);
  const input = el("input", "", undefined, { type: "range", min: String(min), max: String(max), step: String(step) });
  input.value = String(value);
  const out = el("output", "pa-slider-out");
  const show = () => { out.textContent = `${Number(input.value).toLocaleString(undefined, { maximumFractionDigits: 3 })} ${unit}`.trim(); };
  show();
  input.addEventListener("input", () => { show(); onInput(); });
  row.append(name, input, out);
  return { row, get: () => Number(input.value), set: v => { input.value = String(v); show(); } };
}

export interface Plot {
  canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; w: number; h: number;
}

/** Canvas that stays sharp on high-DPI screens; call `fit()` before drawing. */
export function makeCanvas(height = 320): { canvas: HTMLCanvasElement; fit(): Plot } {
  const canvas = el("canvas", "pa-canvas");
  canvas.style.height = `${height}px`;
  const fit = (): Plot => {
    const dpr = window.devicePixelRatio || 1;
    const w = Math.max(200, canvas.clientWidth);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(height * dpr);
    const ctx = canvas.getContext("2d")!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { canvas, ctx, w, h: height };
  };
  return { canvas, fit };
}

export function css(name: string, fallback: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
}

export function arrow(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, color: string, width = 2.5): void {
  const a = Math.atan2(y1 - y0, x1 - x0);
  const head = Math.min(11, Math.hypot(x1 - x0, y1 - y0) * 0.5);
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = width; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x1, y1);
  ctx.lineTo(x1 - head * Math.cos(a - 0.4), y1 - head * Math.sin(a - 0.4));
  ctx.lineTo(x1 - head * Math.cos(a + 0.4), y1 - head * Math.sin(a + 0.4));
  ctx.closePath(); ctx.fill();
}

export function grid(ctx: CanvasRenderingContext2D, w: number, h: number, step: number): void {
  ctx.strokeStyle = css("--ph-line", "#dde3ee"); ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= w; x += step) { ctx.moveTo(x + .5, 0); ctx.lineTo(x + .5, h); }
  for (let y = 0; y <= h; y += step) { ctx.moveTo(0, y + .5); ctx.lineTo(w, y + .5); }
  ctx.stroke();
}

export const fmt = (n: number, d = 2): string =>
  Number.isFinite(n) ? (Math.abs(n) < 5e-10 ? 0 : n).toLocaleString(undefined, { maximumFractionDigits: d }) : "∞";

/** Starts a requestAnimationFrame loop; returns its stopper. */
export function loop(step: (dt: number) => void): () => void {
  let id = 0, last = performance.now(), on = true;
  const f = (now: number) => {
    if (!on) return;
    step(Math.min(0.05, (now - last) / 1000)); last = now; id = requestAnimationFrame(f);
  };
  id = requestAnimationFrame(f);
  return () => { on = false; cancelAnimationFrame(id); };
}

/** Standard activity shell: title, intro, controls column, stage column. */
export function shell(host: HTMLElement, title: string, intro: string) {
  host.replaceChildren();
  const root = el("section", "pa-activity");
  root.append(el("h2", "pa-title", title), el("p", "pa-intro", intro));
  const body = el("div", "pa-body");
  const controls = el("div", "pa-controls");
  const stage = el("div", "pa-stage");
  const readout = el("div", "pa-readout", undefined, { "aria-live": "polite" });
  body.append(controls, stage);
  root.append(body, readout);
  host.append(root);
  return { root, controls, stage, readout };
}

export function readoutRows(target: HTMLElement, rows: [string, string][]): void {
  target.replaceChildren();
  for (const [k, v] of rows) {
    const r = el("div", "pa-row");
    r.append(el("span", "pa-k", k), el("strong", "pa-v", v));
    target.append(r);
  }
}

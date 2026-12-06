import {
  canvas, context, deleteButton, redoButton, undoButton
} from "./dom.js";
import { store } from "./store.js";
import type { BoardObject, PartialPreview, Point, SelectionInfo } from "./types.js";

export const ERASER_RADIUS = 15;
export const HIGHLIGHT = "#1769e0";

const DEFAULT_SHAPE_WIDTH = 3;

/**
 * "all" draws everything. While a selection is being moved, resized or
 * turned, "static" draws what stays still (once, into a cached picture) and
 * "dynamic" draws only the selected parts on every frame.
 */
type Pass = "all" | "static" | "dynamic";

/** Where drawing goes. Normally the screen; briefly the cached picture. */
let c: CanvasRenderingContext2D = context;
let frozen: HTMLCanvasElement | null = null;

// Other modules register here, so that drawing never has to import them.
// This keeps the modules free of circular imports.
const afterRender: (() => void)[] = [];
const overlays: ((ctx: CanvasRenderingContext2D) => void)[] = [];

export function onRender(hook: () => void): void {
  afterRender.push(hook);
}

/** Drawn on top of the board on every frame (selection frame, marquee). */
export function onDraw(hook: (ctx: CanvasRenderingContext2D) => void): void {
  overlays.push(hook);
}

// ---- Which objects the area selection holds ----

interface Marked {
  whole: Set<string>;
  partial: Map<string, PartialPreview>;
}

let markedFor: SelectionInfo | null = null;
let markedValue: Marked | null = null;

function marked(): Marked | null {
  const selection = store.state?.selection ?? null;

  if (!selection) {
    markedFor = null;
    markedValue = null;
    return null;
  }

  if (selection !== markedFor) {
    markedFor = selection;
    markedValue = {
      whole: new Set(selection.wholeIds),
      partial: new Map(selection.partial.map(p => [p.objectId, p] as const))
    };
  }

  return markedValue;
}

// ---- Drawing ----

/** null means automatic: follow the board's ink colour. */
function setInk(colour: string | null | undefined): void {
  c.strokeStyle = c.fillStyle = colour ?? store.board.ink;
}

function applyPreview(): void {
  if (store.preview) c.transform(...store.preview);
}

function drawPath(points: Point[], width: number, closed = false): void {
  c.lineWidth = width;
  c.beginPath();

  if (points.length === 1) {
    c.arc(points[0][0], points[0][1], width / 2, 0, 2 * Math.PI);
    c.fill();
    return;
  }

  points.forEach(([x, y], i) =>
    i === 0 ? c.moveTo(x, y) : c.lineTo(x, y));

  if (closed) c.closePath();
  c.stroke();
}

function toPoints(values: number[]): Point[] {
  const points: Point[] = [];

  for (let i = 0; i < values.length; i += 2) {
    points.push([values[i], values[i + 1]]);
  }

  return points;
}

function drawGraph(item: BoardObject): void {
  const unit = item.unit!;
  const range = item.range!;
  const half = unit * range;
  const x = item.x!;
  const y = item.y!;
  const { board } = store;

  const segment = (from: Point, to: Point, colour: string) => {
    c.strokeStyle = colour;
    drawPath([from, to], 1);
  };

  c.save();

  for (let i = -Math.floor(range); i <= range; i++) {
    segment([x + i * unit, y - half], [x + i * unit, y + half], board.grid);
    segment([x - half, y + i * unit], [x + half, y + i * unit], board.grid);
  }

  segment([x - half, y], [x + half, y], board.axis);
  segment([x, y - half], [x, y + half], board.axis);

  c.fillStyle = board.label;
  c.font = "12px system-ui";

  for (let n = 5; n <= range; n += 5) {
    c.fillText(String(n), x + n * unit - 6, y + 14);
    c.fillText(String(-n), x - n * unit - 8, y + 14);
    c.fillText(String(n), x + 4, y - n * unit + 4);
    c.fillText(String(-n), x + 4, y + n * unit + 4);
  }

  c.restore();

  c.font = "14px system-ui";
  c.fillText(`y = ${item.expression}`, x - half + 6, y - half + 18);
  store.state?.graphs[item.id]?.forEach(piece => drawPath(toPoints(piece), 2));
}

/** A stroke cut by the selection: the outside stays, the inside follows the preview. */
function drawPartial(item: BoardObject, part: PartialPreview, pass: Pass): void {
  const width = item.width ?? item.thickness ?? DEFAULT_SHAPE_WIDTH;

  if (pass !== "dynamic") {
    c.save();
    setInk(item.colour);
    part.outside.forEach(run => drawPath(toPoints(run), width));
    c.restore();
  }

  if (pass !== "static") {
    c.save();
    applyPreview();
    c.strokeStyle = c.fillStyle = HIGHLIGHT;
    part.inside.forEach(run => drawPath(toPoints(run), width));
    c.restore();
  }
}

function drawObject(item: BoardObject, marks: Marked | null, pass: Pass): void {
  const part = marks?.partial.get(item.id);

  if (part) {
    drawPartial(item, part, pass);
    return;
  }

  const selected = marks?.whole.has(item.id) ?? false;

  if (pass === "static" && selected) return;
  if (pass === "dynamic" && !selected) return;

  const t = item.transform;
  const shapeWidth = item.thickness ?? DEFAULT_SHAPE_WIDTH;

  c.save();

  if (selected) {
    applyPreview();
    c.strokeStyle = c.fillStyle = HIGHLIGHT;
  } else if (item.id === store.selectedId) {
    c.translate(store.offset[0], store.offset[1]);
    c.strokeStyle = c.fillStyle = HIGHLIGHT;
  } else {
    setInk(item.colour);
  }

  c.transform(t[0], t[2], t[1], t[3], t[4], t[5]);

  switch (item.type) {
    case "graph":
      drawGraph(item);
      break;

    case "stroke":
      drawPath(toPoints(item.points!), item.width ?? shapeWidth);
      break;

    case "line":
      drawPath(toPoints(item.points!), shapeWidth);
      break;

    case "polygon":
      drawPath(toPoints(item.points!), shapeWidth, true);
      break;

    case "circle": {
      c.beginPath();
      c.arc(item.x!, item.y!, item.radius!, 0, 2 * Math.PI);
      const ratio = window.devicePixelRatio || 1;
      c.setTransform(ratio, 0, 0, ratio, 0, 0);
      c.lineWidth = shapeWidth;
      c.stroke();
      break;
    }

    case "text":
      c.font = `${item.height}px system-ui`;
      c.textBaseline = "top";
      c.fillText(item.text!, item.x!, item.y!, item.width);
      break;
  }

  c.restore();
}

function drawPage(pass: Pass): void {
  const { state } = store;
  const page = state?.lesson.pages.find(
    candidate => candidate.id === state.activePageId
  );
  const marks = marked();

  page?.layers
    .filter(layer => layer.isVisible)
    .forEach(layer => layer.objects.forEach(item => drawObject(item, marks, pass)));
}

function drawEraser(): void {
  const [x, y] = store.current[store.current.length - 1];

  c.save();
  c.strokeStyle = "#d33";
  c.lineWidth = 1;
  c.beginPath();
  c.arc(x, y, ERASER_RADIUS, 0, 2 * Math.PI);
  c.stroke();
  c.restore();
}

// ---- Cached picture of everything that stays still ----

/**
 * Draws everything that is not selected once, into a hidden canvas. While the
 * teacher moves, resizes or turns the selection, only the selected parts are
 * redrawn on each frame, so a page with thousands of strokes stays smooth.
 */
export function freezeBackground(): void {
  if (!marked()) return;

  const layer = document.createElement("canvas");
  layer.width = canvas.width;
  layer.height = canvas.height;

  const target = layer.getContext("2d");
  if (!target) return;

  const ratio = window.devicePixelRatio || 1;
  target.setTransform(ratio, 0, 0, ratio, 0, 0);
  target.lineCap = "round";
  target.lineJoin = "round";

  c = target;

  try {
    setInk(null);
    drawPage("static");
  } finally {
    c = context;
  }

  frozen = layer;
}

export function releaseBackground(): void {
  frozen = null;
}

// ---- A whole frame ----

export function render(): void {
  const ratio = window.devicePixelRatio || 1;

  c = context;
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
  context.lineCap = "round";
  context.lineJoin = "round";
  setInk(null);

  if (frozen && !marked()) frozen = null; // the selection is gone: draw everything

  if (frozen) {
    context.save();
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.drawImage(frozen, 0, 0);
    context.restore();
    drawPage("dynamic");
  } else {
    drawPage("all");
  }

  // Strokes still waiting for the server keep the pen they were drawn with.
  store.pending.forEach(stroke => {
    setInk(stroke.colour);
    drawPath(stroke.points, stroke.width);
  });

  if (store.current.length > 0) {
    if (store.gesture === "pen") {
      setInk(store.gesturePen.colour);
      drawPath(store.current, store.gesturePen.width);
    } else {
      drawEraser();
    }
  }

  overlays.forEach(draw => draw(context));

  const { state } = store;
  deleteButton.disabled = !store.selectedId;
  undoButton.disabled = !state?.canUndo;
  redoButton.disabled = !state?.canRedo;

  afterRender.forEach(hook => hook());
}

export function resize(): void {
  const ratio = window.devicePixelRatio || 1;
  canvas.width = canvas.clientWidth * ratio;
  canvas.height = canvas.clientHeight * ratio;
  frozen = null; // its size no longer matches
  render();
}

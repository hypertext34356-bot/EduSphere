import {
  canvas, context, deleteButton, redoButton, undoButton
} from "./dom.js";
import { store } from "./store.js";
import type { BoardObject, Point } from "./types.js";

export const ERASER_RADIUS = 15;

const HIGHLIGHT = "#1769e0";
const DEFAULT_SHAPE_WIDTH = 3;

// Other modules (pages, layers, pens) register here, so that drawing never
// has to import them. This keeps the modules free of circular imports.
const afterRender: (() => void)[] = [];

export function onRender(hook: () => void): void {
  afterRender.push(hook);
}

/** null means automatic: follow the board's ink colour. */
function setInk(colour: string | null | undefined): void {
  context.strokeStyle = context.fillStyle = colour ?? store.board.ink;
}

function drawPath(points: Point[], width: number, closed = false): void {
  context.lineWidth = width;
  context.beginPath();

  if (points.length === 1) {
    context.arc(points[0][0], points[0][1], width / 2, 0, 2 * Math.PI);
    context.fill();
    return;
  }

  points.forEach(([x, y], i) =>
    i === 0 ? context.moveTo(x, y) : context.lineTo(x, y));

  if (closed) context.closePath();
  context.stroke();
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
    context.strokeStyle = colour;
    drawPath([from, to], 1);
  };

  context.save();

  for (let i = -Math.floor(range); i <= range; i++) {
    segment([x + i * unit, y - half], [x + i * unit, y + half], board.grid);
    segment([x - half, y + i * unit], [x + half, y + i * unit], board.grid);
  }

  segment([x - half, y], [x + half, y], board.axis);
  segment([x, y - half], [x, y + half], board.axis);

  context.fillStyle = board.label;
  context.font = "12px system-ui";

  for (let n = 5; n <= range; n += 5) {
    context.fillText(String(n), x + n * unit - 6, y + 14);
    context.fillText(String(-n), x - n * unit - 8, y + 14);
    context.fillText(String(n), x + 4, y - n * unit + 4);
    context.fillText(String(-n), x + 4, y + n * unit + 4);
  }

  context.restore();

  context.font = "14px system-ui";
  context.fillText(`y = ${item.expression}`, x - half + 6, y - half + 18);
  store.state?.graphs[item.id]?.forEach(piece => drawPath(toPoints(piece), 2));
}

function drawObject(item: BoardObject): void {
  const t = item.transform;
  const shapeWidth = item.thickness ?? DEFAULT_SHAPE_WIDTH;

  context.save();

  if (item.id === store.selectedId) {
    context.translate(store.offset[0], store.offset[1]);
    context.strokeStyle = context.fillStyle = HIGHLIGHT;
  } else {
    setInk(item.colour);
  }

  context.transform(t[0], t[2], t[1], t[3], t[4], t[5]);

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
      context.beginPath();
      context.arc(item.x!, item.y!, item.radius!, 0, 2 * Math.PI);
      const ratio = window.devicePixelRatio || 1;
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.lineWidth = shapeWidth;
      context.stroke();
      break;
    }

    case "text":
      context.font = `${item.height}px system-ui`;
      context.textBaseline = "top";
      context.fillText(item.text!, item.x!, item.y!, item.width);
      break;
  }

  context.restore();
}

function drawEraser(): void {
  const [x, y] = store.current[store.current.length - 1];

  context.save();
  context.strokeStyle = "#d33";
  context.lineWidth = 1;
  context.beginPath();
  context.arc(x, y, ERASER_RADIUS, 0, 2 * Math.PI);
  context.stroke();
  context.restore();
}

export function render(): void {
  const ratio = window.devicePixelRatio || 1;

  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
  context.lineCap = "round";
  context.lineJoin = "round";
  setInk(null);

  const { state } = store;
  const page = state?.lesson.pages.find(
    candidate => candidate.id === state.activePageId
  );

  page?.layers
    .filter(layer => layer.isVisible)
    .forEach(layer => layer.objects.forEach(drawObject));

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

  deleteButton.disabled = !store.selectedId;
  undoButton.disabled = !state?.canUndo;
  redoButton.disabled = !state?.canRedo;

  afterRender.forEach(hook => hook());
}

export function resize(): void {
  const ratio = window.devicePixelRatio || 1;
  canvas.width = canvas.clientWidth * ratio;
  canvas.height = canvas.clientHeight * ratio;
  render();
}

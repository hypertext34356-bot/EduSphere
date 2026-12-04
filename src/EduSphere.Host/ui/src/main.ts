type Point = [number, number];
type Tool = "pen" | "eraser";

interface BoardObject {
  type: "stroke" | "line" | "circle" | "polygon" | "text";
  id: string;
  transform: number[];
  points?: number[];
  width?: number;
  height?: number;
  x?: number;
  y?: number;
  radius?: number;
  text?: string;
}

interface Layer { id: string; isVisible: boolean; objects: BoardObject[]; }
interface Page { id: string; layers: Layer[]; }
interface State { canUndo: boolean; canRedo: boolean; lesson: { pages: Page[] }; }
interface Reply { ok: boolean; result: State | null; error: string | null; }

const ERASER_RADIUS = 15;

function element<T extends HTMLElement>(selector: string): T {
  return document.querySelector<T>(selector)!;
}

const canvas = element<HTMLCanvasElement>("#board");
const context = canvas.getContext("2d")!;
const statusText = element<HTMLSpanElement>("#status");
const penButton = element<HTMLButtonElement>("#pen");
const eraserButton = element<HTMLButtonElement>("#eraser");
const shapesBox = element<HTMLInputElement>("#shapes");
const undoButton = element<HTMLButtonElement>("#undo");
const redoButton = element<HTMLButtonElement>("#redo");

let state: State | null = null;
let tool: Tool = "pen";
let gesture: Tool = "pen";
let activePointer: number | null = null;
let current: Point[] = [];
const pending: Point[][] = [];
let nextId = 1;
let queue: Promise<unknown> = Promise.resolve();

// Messages are sent one at a time so they arrive in order.
function send(type: string, payload?: unknown): Promise<boolean> {
  const result = queue.then(async () => {
    try {
      const response = await fetch("/api/message", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: nextId++, type, payload })
      });
      const reply: Reply = await response.json();

      if (!reply.ok) {
        statusText.textContent = reply.error ?? "Something went wrong";
        return false;
      }

      state = reply.result;
      statusText.textContent = "";
      return true;
    } catch {
      statusText.textContent = "Cannot reach the EduSphere server";
      return false;
    }
  });

  queue = result;
  return result;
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

function drawObject(item: BoardObject): void {
  const t = item.transform;
  context.save();
  context.transform(t[0], t[2], t[1], t[3], t[4], t[5]);

  switch (item.type) {
    case "stroke":
      drawPath(toPoints(item.points!), item.width!);
      break;
    case "line":
      drawPath(toPoints(item.points!), 3);
      break;
    case "polygon":
      drawPath(toPoints(item.points!), 3, true);
      break;
    case "circle": {
      context.beginPath();
      context.arc(item.x!, item.y!, item.radius!, 0, 2 * Math.PI);
      const ratio = window.devicePixelRatio || 1;
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.lineWidth = 3;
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
  const [x, y] = current[current.length - 1];
  context.save();
  context.strokeStyle = "#d33";
  context.lineWidth = 1;
  context.beginPath();
  context.arc(x, y, ERASER_RADIUS, 0, 2 * Math.PI);
  context.stroke();
  context.restore();
}

function render(): void {
  const ratio = window.devicePixelRatio || 1;
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
  context.lineCap = "round";
  context.lineJoin = "round";
  context.strokeStyle = context.fillStyle = "#1b1b1b";

  state?.lesson.pages[0].layers
    .filter(layer => layer.isVisible)
    .forEach(layer => layer.objects.forEach(drawObject));

  pending.forEach(points => drawPath(points, 3));

  if (current.length > 0) {
    if (gesture === "pen") drawPath(current, 3);
    else drawEraser();
  }

  undoButton.disabled = !state?.canUndo;
  redoButton.disabled = !state?.canRedo;
}

function resize(): void {
  const ratio = window.devicePixelRatio || 1;
  canvas.width = canvas.clientWidth * ratio;
  canvas.height = canvas.clientHeight * ratio;
  render();
}

function pointOf(event: PointerEvent): Point {
  const box = canvas.getBoundingClientRect();
  return [event.clientX - box.left, event.clientY - box.top];
}

async function finishGesture(): Promise<void> {
  const points = current;
  current = [];
  activePointer = null;

  if (!state || points.length === 0) return;

  const page = state.lesson.pages[0];
  const target = { pageId: page.id, layerId: page.layers[0].id };

  if (gesture === "eraser") {
    await send("erase", {
      ...target,
      points: points.flat(),
      radius: ERASER_RADIUS
    });
    render();
    return;
  }

  const id = crypto.randomUUID();
  pending.push(points);

  let done = send("addObject", {
    ...target,
    object: {
      type: "stroke",
      id,
      transform: [1, 0, 0, 1, 0, 0],
      width: 3,
      points: points.flat()
    }
  });

  if (shapesBox.checked) {
    done = send("recognizeShape", { ...target, objectId: id });
  }

  await done;
  pending.splice(pending.indexOf(points), 1);
  render();
}

canvas.addEventListener("pointerdown", event => {
  if (activePointer !== null || event.button !== 0 || !state) return;
  activePointer = event.pointerId;
  gesture = tool;
  canvas.setPointerCapture(event.pointerId);
  current = [pointOf(event)];
  render();
});

canvas.addEventListener("pointermove", event => {
  if (event.pointerId !== activePointer) return;
  const events = event.getCoalescedEvents?.() ?? [];
  (events.length ? events : [event]).forEach(e => current.push(pointOf(e)));
  render();
});

canvas.addEventListener("pointerup", event => {
  if (event.pointerId === activePointer) void finishGesture();
});

canvas.addEventListener("pointercancel", event => {
  if (event.pointerId !== activePointer) return;
  current = [];
  activePointer = null;
  render();
});

function selectTool(next: Tool): void {
  tool = next;
  penButton.setAttribute("aria-pressed", String(next === "pen"));
  eraserButton.setAttribute("aria-pressed", String(next === "eraser"));
}

async function run(type: string, done = ""): Promise<void> {
  const ok = await send(type);
  if (ok) statusText.textContent = done;
  render();
}

function openLesson(): void {
  if (confirm("Open the saved lesson? Unsaved changes will be lost.")) {
    void run("load", "Opened");
  }
}

penButton.addEventListener("click", () => selectTool("pen"));
eraserButton.addEventListener("click", () => selectTool("eraser"));
undoButton.addEventListener("click", () => void run("undo"));
redoButton.addEventListener("click", () => void run("redo"));
element("#save").addEventListener("click", () => void run("save", "Saved"));
element("#open").addEventListener("click", openLesson);

window.addEventListener("keydown", event => {
  if (!event.metaKey && !event.ctrlKey) return;
  const key = event.key.toLowerCase();

  if (key === "z") {
    event.preventDefault();
    void run(event.shiftKey ? "redo" : "undo");
  } else if (key === "s") {
    event.preventDefault();
    void run("save", "Saved");
  }
});

window.addEventListener("resize", resize);
resize();
void run("getState");
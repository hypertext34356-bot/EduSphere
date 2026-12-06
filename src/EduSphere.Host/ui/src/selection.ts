import {
  barDelete, barRotateLeft, barRotateRight, barSnap, canvas, selectButton,
  selectModeButton, selectModeMenu, selectionBar, statusText
} from "./dom.js";
import { send } from "./api.js";
import { rotation, scaling, translation } from "./matrix.js";
import {
  freezeBackground, HIGHLIGHT, onDraw, onRender, releaseBackground, render
} from "./render.js";
import { fitOutline } from "./simplify.js";
import { isBusy, isWorking, store } from "./store.js";
import { onToolChange, selectTool } from "./tools.js";
import type {
  Point, SelectionFrame, SelectionGesture, SelectionInfo, SelectMode
} from "./types.js";

// ---- Sizes (in screen pixels, so they feel the same on a big board) ----

const PADDING = 6;          // space between the content and the frame
const MIN_FRAME = 28;       // the frame is never drawn smaller than this
const HANDLE_RADIUS = 9;    // what is drawn
const HANDLE_HIT = 26;      // what a finger can hit (52 px wide)
const ROTATE_STEM = 46;     // distance of the turn handle above the frame
const RAW_LASSO_POINTS = 2_000;
const LASSO_STEP = 3;       // pixels between recorded freeform points
const TAP_SIZE = 4;         // a rectangle smaller than this is a tap
const MOVE_THRESHOLD = 2;
const SNAP_DEGREES = 15;

const MODE_KEY = "edusphere.selectMode";
const SNAP_KEY = "edusphere.snapRotation";

const MODES: { id: SelectMode; name: string; icon: string }[] = [
  { id: "tap", name: "Tap", icon: "#i-select" },
  { id: "rectangle", name: "Rectangle", icon: "#i-select-rect" },
  { id: "lasso", name: "Freeform", icon: "#i-select-lasso" }
];

// ---- Geometry of the frame ----

interface Geometry {
  centre: Point;
  width: number;
  height: number;
  corners: Point[];  // drawn and hit: top-left, top-right, bottom-right, bottom-left
  anchors: Point[];  // the same corners without padding: the fixed point of a resize
  rotateHandle: Point;
}

function geometry(frame: SelectionFrame): Geometry {
  const width = Math.max(frame.width + 2 * PADDING, MIN_FRAME);
  const height = Math.max(frame.height + 2 * PADDING, MIN_FRAME);
  const angle = (frame.angle * Math.PI) / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);

  const at = (x: number, y: number): Point =>
    [frame.cx + x * cos - y * sin, frame.cy + x * sin + y * cos];

  const hw = width / 2;
  const hh = height / 2;
  const aw = frame.width / 2;
  const ah = frame.height / 2;

  return {
    centre: [frame.cx, frame.cy],
    width,
    height,
    corners: [at(-hw, -hh), at(hw, -hh), at(hw, hh), at(-hw, hh)],
    anchors: [at(-aw, -ah), at(aw, -ah), at(aw, ah), at(-aw, ah)],
    rotateHandle: at(0, -hh - ROTATE_STEM)
  };
}

const distance = (a: Point, b: Point): number => Math.hypot(a[0] - b[0], a[1] - b[1]);

function insideFrame(frame: SelectionFrame, p: Point): boolean {
  const g = geometry(frame);
  const angle = (-frame.angle * Math.PI) / 180;
  const dx = p[0] - g.centre[0];
  const dy = p[1] - g.centre[1];
  const x = dx * Math.cos(angle) - dy * Math.sin(angle);
  const y = dx * Math.sin(angle) + dy * Math.cos(angle);

  return Math.abs(x) <= g.width / 2 + 4 && Math.abs(y) <= g.height / 2 + 4;
}

const canScale = (selection: SelectionInfo): boolean =>
  selection.scaleMax - selection.scaleMin > 1e-9;

const normalise = (degrees: number): number => ((degrees % 360) + 360) % 360;

function announce(): void {
  const count = store.state?.selection?.count ?? 0;

  statusText.textContent = count === 0
    ? "Nothing selected"
    : `${count} ${count === 1 ? "item" : "items"} selected`;
}

// ---- Starting a gesture ----

function hitTest(selection: SelectionInfo, p: Point): SelectionGesture | null {
  const g = geometry(selection.frame);

  if (distance(p, g.rotateHandle) <= HANDLE_HIT) {
    const first = Math.atan2(p[1] - g.centre[1], p[0] - g.centre[0]);

    return {
      kind: "rotate", centre: g.centre, last: first, total: 0, degrees: 0,
      baseAngle: selection.frame.angle
    };
  }

  if (canScale(selection)) {
    for (let i = 0; i < 4; i++) {
      if (distance(p, g.corners[i]) <= HANDLE_HIT) {
        // The opposite corner stays where it is.
        return { kind: "scale", start: p, pivot: g.anchors[(i + 2) % 4], factor: 1 };
      }
    }
  }

  if (insideFrame(selection.frame, p)) {
    return { kind: "move", start: p, dx: 0, dy: 0 };
  }

  return null;
}

/**
 * "tap": the old behaviour (pick one object). "started": a marquee or a
 * handle drag has begun. "blocked": something is still being saved.
 */
export function beginSelectionGesture(point: Point): "tap" | "started" | "blocked" {
  const selection = store.state?.selection ?? null;

  if (store.selectMode === "tap" && !selection) return "tap";

  const hit = selection ? hitTest(selection, point) : null;

  if (hit) {
    if (isWorking()) return "blocked";

    store.selectionGesture = hit;
    freezeBackground();
    return "started";
  }

  if (store.selectMode === "tap") return "tap";
  if (isWorking()) return "blocked";

  store.selectionGesture = {
    kind: "marquee",
    mode: store.selectMode,
    points: store.selectMode === "rectangle" ? [point, point] : [point]
  };

  return "started";
}

// ---- During a gesture ----

export function updateSelectionGesture(point: Point, shiftKey: boolean): boolean {
  const gesture = store.selectionGesture;
  if (!gesture) return false;

  const selection = store.state?.selection ?? null;

  switch (gesture.kind) {
    case "marquee": {
      if (gesture.mode === "rectangle") {
        gesture.points[1] = point;
      } else {
        const last = gesture.points[gesture.points.length - 1];

        if (distance(last, point) >= LASSO_STEP && gesture.points.length < RAW_LASSO_POINTS) {
          gesture.points.push(point);
        }
      }
      break;
    }

    case "move": {
      if (!selection) break;

      gesture.dx = point[0] - gesture.start[0];
      gesture.dy = point[1] - gesture.start[1];
      store.preview = translation(gesture.dx, gesture.dy);
      store.previewFrame = {
        ...selection.frame,
        cx: selection.frame.cx + gesture.dx,
        cy: selection.frame.cy + gesture.dy
      };
      break;
    }

    case "scale": {
      if (!selection) break;

      const [px, py] = gesture.pivot;
      const startX = gesture.start[0] - px;
      const startY = gesture.start[1] - py;
      const reach = startX * startX + startY * startY;

      if (reach < 1) break;

      // How far along the original diagonal the finger is now.
      const raw = ((point[0] - px) * startX + (point[1] - py) * startY) / reach;

      // The same limits the server enforces, so the preview is what is committed.
      gesture.factor = Math.min(Math.max(raw, selection.scaleMin), selection.scaleMax);

      const f = gesture.factor;
      const frame = selection.frame;

      store.preview = scaling(f, gesture.pivot);
      store.previewFrame = {
        cx: px + (frame.cx - px) * f,
        cy: py + (frame.cy - py) * f,
        width: frame.width * f,
        height: frame.height * f,
        angle: frame.angle
      };
      break;
    }

    case "rotate": {
      if (!selection) break;

      const now = Math.atan2(point[1] - gesture.centre[1], point[0] - gesture.centre[0]);
      let step = now - gesture.last;

      // Follow the finger around past 180 degrees: a full 360 turn is possible.
      if (step > Math.PI) step -= 2 * Math.PI;
      else if (step < -Math.PI) step += 2 * Math.PI;

      gesture.total += step;
      gesture.last = now;

      let degrees = (gesture.total * 180) / Math.PI;

      if (store.snapRotation || shiftKey) {
        const absolute = gesture.baseAngle + degrees;
        degrees = Math.round(absolute / SNAP_DEGREES) * SNAP_DEGREES - gesture.baseAngle;
      }

      gesture.degrees = degrees;
      store.preview = rotation((degrees * Math.PI) / 180, gesture.centre);
      store.previewFrame = {
        ...selection.frame,
        angle: normalise(gesture.baseAngle + degrees)
      };
      break;
    }
  }

  return true;
}

// ---- Finishing a gesture ----

async function clearSelection(): Promise<void> {
  if (store.state?.selection) await send("clearSelection");
}

async function commitMarquee(mode: "rectangle" | "lasso", points: Point[]): Promise<void> {
  const state = store.state;
  if (!state) return;

  let outline: Point[];

  if (mode === "rectangle") {
    const [a, b] = points;

    if (Math.abs(a[0] - b[0]) < TAP_SIZE && Math.abs(a[1] - b[1]) < TAP_SIZE) {
      await clearSelection();
      return;
    }

    outline = [a, b];
  } else {
    if (points.length < 3) {
      await clearSelection();
      return;
    }

    // The server refuses long outlines, so keep the shape but cut the points.
    outline = fitOutline(points, state.limits.maxOutlinePoints);
  }

  const ok = await send("selectArea", {
    pageId: state.activePageId,
    mode,
    points: outline.flat()
  });

  if (ok) announce();
}

async function transform(op: string, extra: Record<string, number>): Promise<boolean> {
  const selection = store.state?.selection;
  if (!selection) return false;

  return send("transformSelection", { version: selection.version, op, ...extra });
}

/** Returns true when a selection gesture was running. */
export async function finishSelectionGesture(): Promise<boolean> {
  const gesture = store.selectionGesture;
  if (!gesture) return false;

  store.selectionGesture = null;
  store.activePointer = null;
  store.gestureBusy = true;

  try {
    switch (gesture.kind) {
      case "marquee":
        await commitMarquee(gesture.mode, gesture.points);
        break;

      case "move":
        if (Math.hypot(gesture.dx, gesture.dy) > MOVE_THRESHOLD) {
          await transform("move", { dx: gesture.dx, dy: gesture.dy });
        }
        break;

      case "scale":
        if (Math.abs(gesture.factor - 1) > 0.005) {
          await transform("scale", {
            factor: gesture.factor,
            pivotX: gesture.pivot[0],
            pivotY: gesture.pivot[1]
          });
        }
        break;

      case "rotate":
        if (Math.abs(gesture.degrees) > 0.25) {
          await transform("rotate", { degrees: gesture.degrees });
        }
        break;
    }
  } finally {
    store.preview = null;
    store.previewFrame = null;
    releaseBackground();
    store.gestureBusy = false;
    render();
  }

  return true;
}

export function cancelSelectionGesture(): void {
  store.selectionGesture = null;
  store.preview = null;
  store.previewFrame = null;
  releaseBackground();
}

// ---- Buttons and keys that act on the selection ----

async function perform(type: string, payload: Record<string, unknown>): Promise<boolean> {
  const selection = store.state?.selection;

  // Never while a finger is down or something is being saved.
  if (!selection || isBusy()) return false;

  store.gestureBusy = true;

  try {
    return await send(type, { version: selection.version, ...payload });
  } finally {
    store.gestureBusy = false;
    render();
  }
}

const deleteSelection = async (): Promise<void> => {
  if (await perform("deleteSelection", {})) statusText.textContent = "Deleted";
};

const turn = (degrees: number): Promise<boolean> =>
  perform("transformSelection", { op: "rotate", degrees });

const nudge = (dx: number, dy: number): Promise<boolean> =>
  perform("transformSelection", { op: "move", dx, dy });

async function resize(factor: number): Promise<void> {
  const selection = store.state?.selection;
  if (!selection) return;

  const allowed = Math.min(Math.max(factor, selection.scaleMin), selection.scaleMax);

  if (Math.abs(allowed - 1) < 1e-9) {
    statusText.textContent = "Cannot resize any further";
    return;
  }

  await perform("transformSelection", { op: "scale", factor: allowed });
}

function onKeyDown(event: KeyboardEvent): void {
  const target = event.target;

  if (target instanceof HTMLInputElement && target.type === "text") return;
  if (target instanceof HTMLSelectElement) return; // arrows change the picker
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  if (!store.state?.selection) return;

  const step = event.shiftKey ? 10 : 1;
  const fine = event.shiftKey ? 1 : SNAP_DEGREES;

  switch (event.key) {
    case "Escape":
      event.preventDefault();
      void clearSelection().then(render);
      break;

    case "Delete":
    case "Backspace":
      event.preventDefault();
      void deleteSelection();
      break;

    case "ArrowLeft": event.preventDefault(); void nudge(-step, 0); break;
    case "ArrowRight": event.preventDefault(); void nudge(step, 0); break;
    case "ArrowUp": event.preventDefault(); void nudge(0, -step); break;
    case "ArrowDown": event.preventDefault(); void nudge(0, step); break;

    // Shift turns [ and ] into { and } on most keyboards.
    case "[":
    case "{":
      event.preventDefault();
      void turn(-fine);
      break;

    case "]":
    case "}":
      event.preventDefault();
      void turn(fine);
      break;

    case "+":
    case "=":
      event.preventDefault();
      void resize(1.1);
      break;

    case "-":
      event.preventDefault();
      void resize(1 / 1.1);
      break;
  }
}

// ---- What is drawn on top of the board ----

function drawMarquee(ctx: CanvasRenderingContext2D, gesture: SelectionGesture & { kind: "marquee" }): void {
  const { points } = gesture;

  ctx.save();
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 5]);
  ctx.strokeStyle = HIGHLIGHT;
  ctx.fillStyle = "rgba(23, 105, 224, 0.12)";
  ctx.beginPath();

  if (gesture.mode === "rectangle") {
    const [a, b] = points;
    ctx.rect(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]));
  } else {
    points.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.closePath();
  }

  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawFrame(ctx: CanvasRenderingContext2D, selection: SelectionInfo): void {
  const frame = store.previewFrame ?? selection.frame;
  const g = geometry(frame);
  const gesture = store.selectionGesture;

  ctx.save();
  ctx.lineWidth = 2;
  ctx.strokeStyle = HIGHLIGHT;
  ctx.setLineDash([8, 5]);
  ctx.beginPath();
  g.corners.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
  ctx.stroke();

  // The stem and the turn handle.
  const topMiddle: Point = [(g.corners[0][0] + g.corners[1][0]) / 2, (g.corners[0][1] + g.corners[1][1]) / 2];

  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(topMiddle[0], topMiddle[1]);
  ctx.lineTo(g.rotateHandle[0], g.rotateHandle[1]);
  ctx.stroke();

  ctx.fillStyle = HIGHLIGHT;
  ctx.beginPath();
  ctx.arc(g.rotateHandle[0], g.rotateHandle[1], HANDLE_RADIUS + 2, 0, 2 * Math.PI);
  ctx.fill();

  // Corner handles, only when resizing is possible.
  if (canScale(selection)) {
    ctx.fillStyle = "#ffffff";

    g.corners.forEach(([x, y]) => {
      ctx.beginPath();
      ctx.arc(x, y, HANDLE_RADIUS, 0, 2 * Math.PI);
      ctx.fill();
      ctx.stroke();
    });
  }

  // The angle, while turning.
  if (gesture?.kind === "rotate") {
    const text = `${Math.round(frame.angle) % 360}°`;

    ctx.font = "600 18px system-ui";
    const width = ctx.measureText(text).width + 20;
    const x = g.rotateHandle[0] - width / 2;
    const y = g.rotateHandle[1] - 46;

    ctx.fillStyle = "rgba(20, 20, 20, 0.85)";
    ctx.beginPath();
    ctx.roundRect(x, y, width, 30, 15);
    ctx.fill();

    ctx.fillStyle = "#ffffff";
    ctx.textBaseline = "middle";
    ctx.fillText(text, x + 10, y + 16);
  }

  ctx.restore();
}

function updateBar(): void {
  const selection = store.state?.selection ?? null;
  const show = selection !== null && store.selectionGesture === null && !store.gestureBusy;

  selectionBar.hidden = !show;

  if (!show || !selection) return;

  barSnap.setAttribute("aria-pressed", String(store.snapRotation));

  const g = geometry(selection.frame);
  const xs = g.corners.map(p => p[0]);
  const ys = [...g.corners.map(p => p[1]), g.rotateHandle[1]];
  const box = canvas.getBoundingClientRect();
  const width = selectionBar.offsetWidth;
  const height = selectionBar.offsetHeight;

  const centre = box.left + (Math.min(...xs) + Math.max(...xs)) / 2;
  const below = box.top + Math.max(...ys.slice(0, 4)) + 18;
  const above = box.top + Math.min(...ys) - height - 18;

  // Below the frame when there is room above the toolbar, otherwise above.
  const top = below + height < window.innerHeight - 100 ? below : above;
  const left = centre - width / 2;

  selectionBar.style.left = `${Math.min(Math.max(left, 8), window.innerWidth - width - 8)}px`;
  selectionBar.style.top = `${Math.min(Math.max(top, 8), window.innerHeight - height - 8)}px`;
}

// ---- The selection type menu ----

function icon(id: string): SVGSVGElement {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  const use = document.createElementNS("http://www.w3.org/2000/svg", "use");

  svg.setAttribute("class", "icon");
  svg.setAttribute("aria-hidden", "true");
  use.setAttribute("href", id);
  svg.append(use);

  return svg;
}

function showMode(): void {
  const current = MODES.find(mode => mode.id === store.selectMode) ?? MODES[0];

  selectModeMenu.querySelectorAll<HTMLButtonElement>("[data-mode]").forEach(button =>
    button.setAttribute("aria-checked", String(button.dataset.mode === current.id)));

  // The Select button always shows the type in use.
  selectButton.querySelector("use")?.setAttribute("href", current.icon);
  selectButton.title = `Select: ${current.name}`;
}

function chooseMode(mode: SelectMode): void {
  store.selectMode = mode;

  try {
    localStorage.setItem(MODE_KEY, mode);
  } catch {
    /* not critical */
  }

  if (selectModeMenu.matches(":popover-open")) selectModeMenu.hidePopover();

  showMode();
  selectTool("select");
}

function loadMode(): SelectMode {
  try {
    const saved = localStorage.getItem(MODE_KEY);
    return MODES.some(mode => mode.id === saved) ? (saved as SelectMode) : "tap";
  } catch {
    return "tap";
  }
}

export function initSelection(): void {
  MODES.forEach(({ id, name, icon: iconId }) => {
    const button = document.createElement("button");
    const label = document.createElement("span");

    button.type = "button";
    button.className = "thickness-option";
    button.setAttribute("role", "radio");
    button.dataset.mode = id;
    label.textContent = name;
    button.append(icon(iconId), label);
    button.addEventListener("click", () => chooseMode(id));
    selectModeMenu.append(button);
  });

  store.selectMode = loadMode();

  try {
    store.snapRotation = localStorage.getItem(SNAP_KEY) === "1";
  } catch {
    store.snapRotation = false;
  }

  showMode();

  onDraw(ctx => {
    const gesture = store.selectionGesture;
    const selection = store.state?.selection ?? null;

    if (gesture?.kind === "marquee") {
      drawMarquee(ctx, gesture);
    } else if (selection) {
      drawFrame(ctx, selection);
    }
  });

  onRender(updateBar);

  barDelete.addEventListener("click", () => void deleteSelection());
  barRotateLeft.addEventListener("click", () => void turn(-90));
  barRotateRight.addEventListener("click", () => void turn(90));

  barSnap.addEventListener("click", () => {
    store.snapRotation = !store.snapRotation;

    try {
      localStorage.setItem(SNAP_KEY, store.snapRotation ? "1" : "0");
    } catch {
      /* not critical */
    }

    barSnap.setAttribute("aria-pressed", String(store.snapRotation));
  });

  window.addEventListener("keydown", onKeyDown);

  // Leaving the Select tool ends the selection, so no stale handles remain.
  onToolChange(tool => {
    if (tool !== "select" && store.state?.selection) {
      void send("clearSelection").then(render);
    }
  });
}

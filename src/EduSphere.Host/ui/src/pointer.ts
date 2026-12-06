import { canvas, shapesBox } from "./dom.js";
import { send } from "./api.js";
import { ERASER_RADIUS, render } from "./render.js";
import {
  beginSelectionGesture, cancelSelectionGesture, finishSelectionGesture,
  updateSelectionGesture
} from "./selection.js";
import { target, targetOf } from "./selectors.js";
import { store } from "./store.js";
import type { PendingStroke, Point } from "./types.js";

// Ignore movements under a pixel: they add weight but no visible detail.
const MIN_STEP = 0.75;

// The server accepts at most 10 000 eraser points, so stay below its limits.
const MAX_PEN_POINTS = 20_000;
const MAX_ERASER_POINTS = 10_000;

function pointOf(event: PointerEvent): Point {
  const box = canvas.getBoundingClientRect();
  return [event.clientX - box.left, event.clientY - box.top];
}

function addPoint(point: Point): void {
  const { current } = store;
  const limit = store.gesture === "eraser" ? MAX_ERASER_POINTS : MAX_PEN_POINTS;
  const last = current[current.length - 1];

  if (current.length >= limit) return;
  if (last && Math.hypot(point[0] - last[0], point[1] - last[1]) < MIN_STEP) return;

  current.push(point);
}

function startSelection([x, y]: Point): void {
  store.dragStart = [x, y];
  store.offset = [0, 0];
  store.selectedId = null;

  store.selection = send("select", { pageId: target().pageId, x, y }).then(ok => {
    store.selectedId = ok ? store.state!.selectedId : null;
    render();
    return store.selectedId;
  });
}

async function finishDrag(): Promise<void> {
  store.activePointer = null;
  store.gestureBusy = true;
  render();

  try {
    const [dx, dy] = store.offset;
    const id = await store.selection;

    if (id && Math.hypot(dx, dy) > 2) {
      await send("transformObject", {
        ...targetOf(id),
        objectId: id,
        matrix: [1, 0, 0, 1, dx, dy]
      });
    }
  } finally {
    store.offset = [0, 0];
    store.gestureBusy = false;
    render();
  }
}

async function finishGesture(): Promise<void> {
  if (store.gesture === "select") {
    // An area selection or a handle drag; otherwise the old tap-and-drag.
    if (!(await finishSelectionGesture())) await finishDrag();
    return;
  }

  const points = store.current;
  store.current = [];
  store.activePointer = null;

  if (!store.state || points.length === 0) {
    render();
    return;
  }

  store.gestureBusy = true;
  render();

  let waiting: PendingStroke | null = null;

  try {
    if (store.gesture === "eraser") {
      await send("erase", {
        ...target(),
        points: points.flat(),
        radius: ERASER_RADIUS
      });
      return;
    }

    const pen = store.gesturePen;
    const id = crypto.randomUUID();
    const place = target();

    waiting = { points, colour: pen.colour, width: pen.width };
    store.pending.push(waiting);
    render();

    const added = await send("addObject", {
      ...place,
      object: {
        type: "stroke",
        id,
        transform: [1, 0, 0, 1, 0, 0],
        width: pen.width,
        ...(pen.colour ? { colour: pen.colour } : {}), // missing = automatic
        points: points.flat()
      }
    });

    // The server keeps the colour and thickness when it straightens a shape.
    if (added && shapesBox.checked) {
      await send("recognizeShape", { ...place, objectId: id });
    }
  } finally {
    if (waiting) store.pending.splice(store.pending.indexOf(waiting), 1);
    store.gestureBusy = false;
    render();
  }
}

export function initPointer(): void {
  canvas.addEventListener("pointerdown", event => {
    if (store.activePointer !== null || event.button !== 0 || !store.state) return;

    store.gesture = store.tool;

    if (store.gesture === "select") {
      const point = pointOf(event);
      const outcome = beginSelectionGesture(point);

      // Something is still being saved: ignore this touch.
      if (outcome === "blocked") return;

      store.activePointer = event.pointerId;
      canvas.setPointerCapture(event.pointerId);

      if (outcome === "tap") startSelection(point);
    } else {
      store.activePointer = event.pointerId;
      canvas.setPointerCapture(event.pointerId);
      store.gesturePen = { ...store.pen };
      store.current = [pointOf(event)];
    }

    render();
  });

  canvas.addEventListener("pointermove", event => {
    if (event.pointerId !== store.activePointer) return;

    if (store.gesture === "select") {
      const point = pointOf(event);

      if (!updateSelectionGesture(point, event.shiftKey)) {
        store.offset = [point[0] - store.dragStart[0], point[1] - store.dragStart[1]];
      }
    } else {
      const events = event.getCoalescedEvents?.() ?? [];
      (events.length ? events : [event]).forEach(e => addPoint(pointOf(e)));
    }

    render();
  });

  canvas.addEventListener("pointerup", event => {
    if (event.pointerId === store.activePointer) void finishGesture();
  });

  canvas.addEventListener("pointercancel", event => {
    if (event.pointerId !== store.activePointer) return;

    cancelSelectionGesture();
    store.current = [];
    store.offset = [0, 0];
    store.activePointer = null;
    render();
  });
}

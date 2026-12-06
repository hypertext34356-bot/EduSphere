import { canvas, deleteButton, element, redoButton, statusText, undoButton } from "./dom.js";
import { send } from "./api.js";
import { render } from "./render.js";
import { targetOf, target } from "./selectors.js";
import { store } from "./store.js";
import { selectTool } from "./tools.js";

/** Sends a plain command (undo, save, load...) and shows a short message. */
export async function run(type: string, done = ""): Promise<void> {
  store.selectedId = null;
  const ok = await send(type);

  if (ok) statusText.textContent = done;
  render();
}

async function deleteSelected(): Promise<void> {
  if (!store.selectedId || store.activePointer !== null || store.gestureBusy) return;

  const objectId = store.selectedId;
  store.selectedId = null;

  await send("removeObject", { ...targetOf(objectId), objectId });
  render();
}

function openLesson(): void {
  if (confirm("Open the saved lesson? Unsaved changes will be lost.")) {
    void run("load", "Opened");
  }
}

async function plotGraph(event: Event): Promise<void> {
  event.preventDefault();
  if (!store.state || store.gestureBusy || store.activePointer !== null) return;

  const input = element<HTMLInputElement>("#expression");
  const expression = input.value.replace(/^\s*y\s*=/i, "").trim();

  if (!expression) return;

  const smaller = Math.min(canvas.clientWidth, canvas.clientHeight);
  selectTool("select");

  await send("addObject", {
    ...target(),
    object: {
      type: "graph",
      id: crypto.randomUUID(),
      transform: [1, 0, 0, 1, 0, 0],
      expression,
      x: canvas.clientWidth / 2,
      y: canvas.clientHeight / 2,
      unit: Math.max(5, Math.min(20, Math.floor(smaller / 24))),
      range: 10
    }
  });

  render();
}

/** Undo, redo, save and delete wait until no stroke or drag is under way. */
const idle = (): boolean => store.activePointer === null && !store.gestureBusy;

function onKeyDown(event: KeyboardEvent): void {
  if (event.target instanceof HTMLInputElement && event.target.type === "text") {
    return;
  }

  if (!idle()) return;

  if (event.key === "Delete" || event.key === "Backspace") {
    // An area selection is handled by selection.ts.
    if (store.state?.selection) return;

    event.preventDefault();
    void deleteSelected();
    return;
  }

  if (!event.metaKey && !event.ctrlKey) return;

  const key = event.key.toLowerCase();

  if (key === "z") {
    event.preventDefault();
    void run(event.shiftKey ? "redo" : "undo");
  } else if (key === "s") {
    event.preventDefault();
    void run("save", "Saved");
  }
}

export function initActions(): void {
  deleteButton.addEventListener("click", () => void deleteSelected());
  undoButton.addEventListener("click", () => { if (idle()) void run("undo"); });
  redoButton.addEventListener("click", () => { if (idle()) void run("redo"); });

  element("#save").addEventListener("click", () => { if (idle()) void run("save", "Saved"); });
  element("#open").addEventListener("click", openLesson);
  element("#graph-form").addEventListener("submit", event => void plotGraph(event));

  window.addEventListener("keydown", onKeyDown);
}

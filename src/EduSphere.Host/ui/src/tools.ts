import { eraserButton, penButton, selectButton } from "./dom.js";
import { render } from "./render.js";
import { store } from "./store.js";
import type { Tool } from "./types.js";

const listeners: ((tool: Tool) => void)[] = [];

/** Lets other modules react to a tool change without importing each other. */
export function onToolChange(listener: (tool: Tool) => void): void {
  listeners.push(listener);
}

export function selectTool(next: Tool): void {
  store.tool = next;
  store.selectedId = null;
  selectButton.setAttribute("aria-pressed", String(next === "select"));
  penButton.setAttribute("aria-pressed", String(next === "pen"));
  eraserButton.setAttribute("aria-pressed", String(next === "eraser"));
  render();
  listeners.forEach(listener => listener(next));
}

export function initTools(): void {
  selectButton.addEventListener("click", () => selectTool("select"));
  penButton.addEventListener("click", () => selectTool("pen"));
  eraserButton.addEventListener("click", () => selectTool("eraser"));
}

import { eraserButton, penButton, selectButton } from "./dom.js";
import { render } from "./render.js";
import { store } from "./store.js";
import type { Tool } from "./types.js";

export function selectTool(next: Tool): void {
  store.tool = next;
  store.selectedId = null;
  selectButton.setAttribute("aria-pressed", String(next === "select"));
  penButton.setAttribute("aria-pressed", String(next === "pen"));
  eraserButton.setAttribute("aria-pressed", String(next === "eraser"));
  render();
}

export function initTools(): void {
  selectButton.addEventListener("click", () => selectTool("select"));
  penButton.addEventListener("click", () => selectTool("pen"));
  eraserButton.addEventListener("click", () => selectTool("eraser"));
}

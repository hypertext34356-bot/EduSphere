import {
  moreMenu, penButton, penDock, penMore, thicknessButton, thicknessMenu
} from "./dom.js";
import {
  DEFAULT_PEN, DOCK_PENS, MORE_PENS, THICKNESSES, type PenColour
} from "./palette.js";
import { onRender, render } from "./render.js";
import { store } from "./store.js";
import { selectTool } from "./tools.js";
import type { Pen } from "./types.js";

const PEN_KEY = "edusphere.pen";
const AUTO = "auto"; // the data-pen value for the automatic pen

const keyOf = (colour: string | null): string => colour ?? AUTO;

// ---- Remembering the last pen between sessions ----

function loadPen(): Pen {
  try {
    const raw = localStorage.getItem(PEN_KEY);
    const saved: unknown = raw ? JSON.parse(raw) : null;

    if (typeof saved === "object" && saved !== null) {
      const { colour, width } = saved as Record<string, unknown>;

      // Only accept values that the palette offers.
      const knownColour = colour === null ||
        [...DOCK_PENS, ...MORE_PENS].some(pen => pen.hex === colour);
      const knownWidth = THICKNESSES.some(t => t.width === width);

      if (knownColour && knownWidth) {
        return { colour: colour as string | null, width: width as number };
      }
    }
  } catch {
    /* damaged or blocked storage: use the default pen */
  }

  return { ...DEFAULT_PEN };
}

function savePen(): void {
  try {
    localStorage.setItem(PEN_KEY, JSON.stringify(store.pen));
  } catch {
    /* not critical */
  }
}

// ---- Building the buttons ----

function colourButton(pen: PenColour): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.className = pen.hex ? "pen-swatch" : "pen-swatch auto";
  button.setAttribute("role", "radio");
  button.setAttribute("aria-label", `${pen.name} pen`);
  button.title = pen.name;
  button.dataset.pen = keyOf(pen.hex);

  if (pen.hex) button.style.setProperty("--c", pen.hex);

  return button;
}

function thicknessOption(name: string, width: number): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "thickness-option";
  button.setAttribute("role", "radio");
  button.setAttribute("aria-label", `${name} thickness`);
  button.dataset.width = String(width);

  const line = document.createElement("span");
  line.className = "thickness-line";
  line.style.height = `${width}px`;

  const label = document.createElement("span");
  label.textContent = name;

  button.append(line, label);
  return button;
}

// ---- Choosing ----

function showChoice(): void {
  const key = keyOf(store.pen.colour);

  document.querySelectorAll<HTMLButtonElement>("[data-pen]").forEach(button =>
    button.setAttribute("aria-checked", String(button.dataset.pen === key)));

  thicknessMenu.querySelectorAll<HTMLButtonElement>("[data-width]").forEach(button =>
    button.setAttribute(
      "aria-checked", String(Number(button.dataset.width) === store.pen.width)));

  const name = THICKNESSES.find(t => t.width === store.pen.width)?.name;
  thicknessButton.title = `Pen thickness: ${name ?? "custom"}`;
}

function choosePen(change: Partial<Pen>): void {
  store.pen = { ...store.pen, ...change };

  // Picking a colour or thickness means "I want to write now".
  if (store.tool !== "pen") selectTool("pen");

  showChoice();
  savePen();
  render();
}

function closeIfOpen(menu: HTMLElement): void {
  if (menu.matches(":popover-open")) menu.hidePopover();
}

function onColourClick(event: Event): void {
  const button = (event.target as HTMLElement)
    .closest<HTMLButtonElement>("[data-pen]");

  if (!button?.dataset.pen) return;

  choosePen({ colour: button.dataset.pen === AUTO ? null : button.dataset.pen });

  // From the More panel, go straight back to the board.
  if (penMore.contains(button)) closeIfOpen(moreMenu);
}

function onThicknessClick(event: Event): void {
  const button = (event.target as HTMLElement)
    .closest<HTMLButtonElement>("[data-width]");

  if (!button) return;

  choosePen({ width: Number(button.dataset.width) });
  closeIfOpen(thicknessMenu);
}

export function initPens(): void {
  DOCK_PENS.forEach(pen => penDock.append(colourButton(pen)));
  MORE_PENS.forEach(pen => penMore.append(colourButton(pen)));
  THICKNESSES.forEach(t => thicknessMenu.append(thicknessOption(t.name, t.width)));

  store.pen = loadPen();
  store.gesturePen = { ...store.pen };

  penDock.addEventListener("click", onColourClick);
  penMore.addEventListener("click", onColourClick);
  thicknessMenu.addEventListener("click", onThicknessClick);

  // A small dot on the pen button always shows the colour in use. Automatic
  // follows the board, so it needs updating whenever the board is redrawn.
  onRender(() =>
    penButton.style.setProperty("--pen-dot", store.pen.colour ?? store.board.ink));

  showChoice();
}

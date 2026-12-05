import { colourGrid, moreMenu, themeDialog, element } from "./dom.js";
import { BOARD_COLOURS, DEFAULT_BOARD_COLOUR, themeFor } from "./palette.js";
import { render } from "./render.js";
import { store } from "./store.js";

const BACKGROUND_KEY = "edusphere.background";

let savedColour = DEFAULT_BOARD_COLOUR;
let pendingColour = DEFAULT_BOARD_COLOUR;

function isBoardColour(value: unknown): value is string {
  return typeof value === "string" && BOARD_COLOURS.some(c => c.hex === value);
}

function loadBackground(): string {
  try {
    const saved = localStorage.getItem(BACKGROUND_KEY);
    return isBoardColour(saved) ? saved : DEFAULT_BOARD_COLOUR;
  } catch {
    return DEFAULT_BOARD_COLOUR;
  }
}

function showColour(hex: string): void {
  store.board = themeFor(hex);
  document.body.style.setProperty("--board-bg", hex);
  render();
}

function markSelected(hex: string): void {
  colourGrid.querySelectorAll<HTMLButtonElement>(".colour-swatch").forEach(button =>
    button.setAttribute("aria-checked", String(button.dataset.colour === hex)));
}

function buildColourGrid(): void {
  BOARD_COLOURS.forEach(({ name, hex }) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "colour-swatch";
    button.setAttribute("role", "radio");
    button.setAttribute("aria-label", name);
    button.title = name;
    button.dataset.colour = hex;
    button.style.setProperty("--c", hex);
    colourGrid.append(button);
  });
}

function openThemeDialog(): void {
  pendingColour = savedColour;
  markSelected(savedColour);

  if (moreMenu.matches(":popover-open")) moreMenu.hidePopover();
  themeDialog.showModal();
}

function chooseColour(hex: string): void {
  pendingColour = hex;
  markSelected(hex);
  showColour(hex); // live preview
}

function confirmTheme(): void {
  savedColour = pendingColour;

  try {
    localStorage.setItem(BACKGROUND_KEY, savedColour);
  } catch {
    /* not critical */
  }

  themeDialog.close();
}

function cancelTheme(): void {
  showColour(savedColour);
  themeDialog.close();
}

export function initTheme(): void {
  buildColourGrid();

  element("#open-theme").addEventListener("click", openThemeDialog);
  element("#theme-ok").addEventListener("click", confirmTheme);
  element("#theme-cancel").addEventListener("click", cancelTheme);
  themeDialog.addEventListener("cancel", () => showColour(savedColour)); // Esc key

  colourGrid.addEventListener("click", event => {
    const button = (event.target as HTMLElement)
      .closest<HTMLButtonElement>("[data-colour]");

    if (button?.dataset.colour) chooseColour(button.dataset.colour);
  });

  savedColour = loadBackground();
  showColour(savedColour);
}

/** Finds an element or fails loudly, naming the missing id. */
export function element<T extends HTMLElement>(selector: string): T {
  const found = document.querySelector<T>(selector);

  if (!found) {
    throw new Error(`index.html is missing the element "${selector}".`);
  }

  return found;
}

export const canvas = element<HTMLCanvasElement>("#board");
export const context = canvas.getContext("2d")!;

export const statusText = element<HTMLSpanElement>("#status");

export const selectButton = element<HTMLButtonElement>("#select");
export const penButton = element<HTMLButtonElement>("#pen");
export const eraserButton = element<HTMLButtonElement>("#eraser");
export const shapesBox = element<HTMLInputElement>("#shapes");
export const deleteButton = element<HTMLButtonElement>("#delete");
export const undoButton = element<HTMLButtonElement>("#undo");
export const redoButton = element<HTMLButtonElement>("#redo");

export const pagePicker = element<HTMLSelectElement>("#page-picker");
export const addPageButton = element<HTMLButtonElement>("#add-page");
export const renamePageButton = element<HTMLButtonElement>("#rename-page");
export const deletePageButton = element<HTMLButtonElement>("#delete-page");

export const layerPicker = element<HTMLSelectElement>("#layer-picker");
export const addLayerButton = element<HTMLButtonElement>("#add-layer");

export const moreMenu = element<HTMLDivElement>("#more");

export const themeDialog = element<HTMLDialogElement>("#theme-dialog");
export const colourGrid = element<HTMLDivElement>("#colour-grid");

export const penDock = element<HTMLSpanElement>("#pen-dock");
export const penMore = element<HTMLDivElement>("#pen-more");
export const thicknessButton = element<HTMLButtonElement>("#thickness-button");
export const thicknessMenu = element<HTMLDivElement>("#thickness");

export const selectModeButton = element<HTMLButtonElement>("#select-mode-button");
export const selectModeMenu = element<HTMLDivElement>("#select-mode");

export const selectionBar = element<HTMLDivElement>("#selection-bar");
export const barRotateLeft = element<HTMLButtonElement>("#selection-rotate-left");
export const barRotateRight = element<HTMLButtonElement>("#selection-rotate-right");
export const barSnap = element<HTMLButtonElement>("#selection-snap");
export const barDelete = element<HTMLButtonElement>("#selection-delete");

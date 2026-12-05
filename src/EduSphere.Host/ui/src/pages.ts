import {
  addPageButton, deletePageButton, pagePicker, renamePageButton, statusText
} from "./dom.js";
import { send } from "./api.js";
import { onRender, render } from "./render.js";
import { activePage } from "./selectors.js";
import { isBusy, store } from "./store.js";

const MAX_NAME_LENGTH = 80;

function updatePageControls(): void {
  const { state } = store;

  if (!state) {
    pagePicker.disabled = true;
    addPageButton.disabled = true;
    renamePageButton.disabled = true;
    deletePageButton.disabled = true;
    return;
  }

  const pages = state.lesson.pages;
  const active = pages.find(page => page.id === state.activePageId);
  const optionsChanged =
    pagePicker.options.length !== pages.length ||
    pages.some((page, index) => {
      const option = pagePicker.options[index];
      return !option ||
        option.value !== page.id ||
        option.textContent !== page.name;
    });

  if (optionsChanged) {
    pagePicker.replaceChildren();

    pages.forEach(page => {
      const option = document.createElement("option");
      option.value = page.id;
      option.textContent = page.name;
      pagePicker.append(option);
    });
  }

  if (active) {
    pagePicker.value = active.id;
  }

  const busy = isBusy();
  pagePicker.disabled = busy;
  addPageButton.disabled = busy;
  renamePageButton.disabled = busy || !active;
  deletePageButton.disabled = busy || !active || pages.length <= 1;
}

/** A page change starts fresh: nothing selected, nothing half-drawn. */
function resetGesture(): void {
  store.selectedId = null;
  store.current = [];
  store.offset = [0, 0];
}

async function switchPage(pageId: string): Promise<void> {
  if (!store.state) return;

  if (isBusy()) {
    pagePicker.value = store.state.activePageId;
    return;
  }

  resetGesture();
  store.activeLayerId = null;

  await send("setActivePage", { pageId });
  render();
}

async function addPage(): Promise<void> {
  if (!store.state || isBusy()) return;

  resetGesture();

  if (await send("addPage")) {
    statusText.textContent = "Page added";
  }

  render();
}

async function renamePage(): Promise<void> {
  if (!store.state || isBusy()) return;

  const page = activePage();
  const name = prompt("Enter the new page name:", page.name);

  if (name === null) return;

  if (!name.trim()) {
    statusText.textContent = "Page name cannot be empty";
    return;
  }

  if (name.trim().length > MAX_NAME_LENGTH) {
    statusText.textContent = `Page name cannot exceed ${MAX_NAME_LENGTH} characters`;
    return;
  }

  if (await send("renamePage", { pageId: page.id, name })) {
    statusText.textContent = "Page renamed";
  }

  render();
}

async function deletePage(): Promise<void> {
  if (!store.state || isBusy()) return;

  const page = activePage();

  if (store.state.lesson.pages.length <= 1) {
    statusText.textContent = "A lesson must have at least one page";
    return;
  }

  const confirmed = confirm(
    `Delete "${page.name}" and all its contents? You can undo this action.`
  );

  if (!confirmed) return;

  resetGesture();

  if (await send("deletePage", { pageId: page.id })) {
    statusText.textContent = "Page deleted";
  }

  render();
}

export function initPages(): void {
  onRender(updatePageControls);

  pagePicker.addEventListener("change", () => void switchPage(pagePicker.value));
  addPageButton.addEventListener("click", () => void addPage());
  renamePageButton.addEventListener("click", () => void renamePage());
  deletePageButton.addEventListener("click", () => void deletePage());
}

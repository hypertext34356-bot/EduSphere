import { addLayerButton, layerPicker, statusText } from "./dom.js";
import { send } from "./api.js";
import { onRender, render } from "./render.js";
import { activePage } from "./selectors.js";
import { isBusy, store } from "./store.js";
import type { Layer } from "./types.js";

const labelOf = (layer: Layer): string =>
  layer.isVisible ? layer.name : `${layer.name} (hidden)`;

function updateLayerControls(): void {
  if (!store.state) {
    layerPicker.disabled = true;
    addLayerButton.disabled = true;
    return;
  }

  const page = activePage();

  if (!page.layers.some(layer => layer.id === store.activeLayerId)) {
    store.activeLayerId = page.layers[0]?.id ?? null;
  }

  const optionsChanged =
    layerPicker.options.length !== page.layers.length ||
    page.layers.some((layer, index) => {
      const option = layerPicker.options[index];

      return !option ||
        option.value !== layer.id ||
        option.textContent !== labelOf(layer);
    });

  if (optionsChanged) {
    layerPicker.replaceChildren();

    page.layers.forEach(layer => {
      const option = document.createElement("option");
      option.value = layer.id;
      option.textContent = labelOf(layer);
      layerPicker.append(option);
    });
  }

  if (store.activeLayerId) {
    layerPicker.value = store.activeLayerId;
  }

  const busy = isBusy();
  layerPicker.disabled = busy || page.layers.length === 0;
  addLayerButton.disabled = busy;
}

function switchLayer(layerId: string): void {
  if (!store.state) return;

  if (isBusy()) {
    if (store.activeLayerId) layerPicker.value = store.activeLayerId;
    return;
  }

  if (activePage().layers.some(layer => layer.id === layerId)) {
    store.activeLayerId = layerId;
    store.selectedId = null;
    store.current = [];
    store.offset = [0, 0];
  }

  render();
}

async function addLayer(): Promise<void> {
  if (!store.state || isBusy()) return;

  const page = activePage();
  store.selectedId = null;
  store.current = [];
  store.offset = [0, 0];

  const ok = await send("addLayer", {
    pageId: page.id,
    name: `Layer ${page.layers.length + 1}`
  });

  if (ok) {
    const updated = store.state?.lesson.pages.find(p => p.id === page.id);
    const newest = updated?.layers[updated.layers.length - 1];

    if (newest) store.activeLayerId = newest.id;
    statusText.textContent = "Layer added";
  }

  render();
}

export function initLayers(): void {
  onRender(updateLayerControls);

  layerPicker.addEventListener("change", () => switchLayer(layerPicker.value));
  addLayerButton.addEventListener("click", () => void addLayer());
}

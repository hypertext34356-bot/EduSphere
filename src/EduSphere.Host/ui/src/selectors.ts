import { store } from "./store.js";
import type { Page, Target } from "./types.js";

export function activePage(): Page {
  if (!store.state) {
    throw new Error("The lesson has not loaded.");
  }

  const page = store.state.lesson.pages.find(
    candidate => candidate.id === store.state!.activePageId
  );

  if (!page) {
    throw new Error("The active lesson page could not be found.");
  }

  return page;
}

export function target(): Target {
  const page = activePage();

  const layer = page.layers.find(
    candidate => candidate.id === store.activeLayerId
  ) ?? page.layers[0];

  if (!layer) {
    throw new Error("The active page has no drawing layer.");
  }

  store.activeLayerId = layer.id;

  return { pageId: page.id, layerId: layer.id };
}

export function targetOf(objectId: string): Target {
  const page = activePage();
  const layer = page.layers.find(
    candidate => candidate.objects.some(item => item.id === objectId)
  );

  return { pageId: page.id, layerId: layer?.id ?? target().layerId };
}

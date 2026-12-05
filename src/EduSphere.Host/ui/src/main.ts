// Entry point: each feature lives in its own module and is started here.
import { initActions, run } from "./actions.js";
import { canvas } from "./dom.js";
import { initLayers } from "./layers.js";
import { initPages } from "./pages.js";
import { initPens } from "./pens.js";
import { initPointer } from "./pointer.js";
import { resize } from "./render.js";
import { initTheme } from "./theme.js";
import { initTools } from "./tools.js";

initTools();
initPointer();
initPages();
initLayers();
initActions();
initPens();
initTheme();

new ResizeObserver(resize).observe(canvas);

resize();
void run("getState");

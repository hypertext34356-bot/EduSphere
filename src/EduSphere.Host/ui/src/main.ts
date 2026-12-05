type Point = [number, number];
type Tool = "select" | "pen" | "eraser";

interface BoardObject {
  type: "stroke" | "line" | "circle" | "polygon" | "text" | "graph";
  expression?: string;
  unit?: number;
  range?: number;
  id: string;
  transform: number[];
  points?: number[];
  width?: number;
  height?: number;
  x?: number;
  y?: number;
  radius?: number;
  text?: string;
}

interface Layer {
  id: string;
  name: string;
  isVisible: boolean;
  objects: BoardObject[];
}

interface Page {
  id: string;
  name: string;
  layers: Layer[];
}

interface State {
  canUndo: boolean;
  canRedo: boolean;
  selectedId: string | null;
  activePageId: string;
  lesson: { pages: Page[] };
  graphs: Record<string, number[][]>;
}

interface Reply {
  ok: boolean;
  result: State | null;
  error: string | null;
}

const ERASER_RADIUS = 15;
interface BoardTheme {
  colour: string; // board colour
  ink: string;    // pen and text
  grid: string;   // graph grid lines
  axis: string;   // graph axes
  label: string;  // graph numbers
}

// Same order as the SmartBoard Theme dialog: 4 rows of 6.
const COLOURS: { name: string; hex: string }[] = [
  { name: "Light grey", hex: "#f0f0f0" }, { name: "Ice", hex: "#e8f3f7" },
  { name: "Mist green", hex: "#cfe6dc" }, { name: "Grey", hex: "#7f8285" },
  { name: "Charcoal", hex: "#2b2b2b" },   { name: "Black", hex: "#000000" },

  { name: "Sky blue", hex: "#8ab4e8" },   { name: "Mint", hex: "#6dcfaa" },
  { name: "Light green", hex: "#97d070" },{ name: "Sand", hex: "#e1b274" },
  { name: "Pink", hex: "#f48b9c" },       { name: "Lavender", hex: "#b79cef" },

  { name: "Blue", hex: "#2a7bd0" },       { name: "Teal", hex: "#1f8a64" },
  { name: "Green", hex: "#4a9a1f" },      { name: "Orange", hex: "#c2741c" },
  { name: "Red", hex: "#c94448" },        { name: "Purple", hex: "#6a43ac" },

  { name: "Midnight", hex: "#1b1f2a" },   { name: "Forest", hex: "#0d241c" },
  { name: "Olive", hex: "#22321a" },      { name: "Brown", hex: "#3a2a16" },
  { name: "Maroon", hex: "#451319" },     { name: "Indigo", hex: "#231b47" }
];

const BACKGROUND_KEY = "edusphere.background";
const DEFAULT_COLOUR = COLOURS[0].hex; // change to "#0d241c" for dark green

// Picks dark or light ink by the colour's brightness (WCAG luminance).
function themeFor(hex: string): BoardTheme {
  const [r, g, b] = [1, 3, 5]
    .map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));

  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;

  return luminance > 0.179
    ? { colour: hex, ink: "#1b1b1b", grid: "rgba(0,0,0,0.12)", axis: "rgba(0,0,0,0.55)", label: "#444444" }
    : { colour: hex, ink: "#f5f5f5", grid: "rgba(255,255,255,0.16)", axis: "rgba(255,255,255,0.62)", label: "#e6e6e6" };
}

let board: BoardTheme = themeFor(DEFAULT_COLOUR);
let savedColour = DEFAULT_COLOUR;
let pendingColour = DEFAULT_COLOUR;
const HIGHLIGHT = "#1769e0";

function element<T extends HTMLElement>(selector: string): T {
  return document.querySelector<T>(selector)!;
}

const canvas = element<HTMLCanvasElement>("#board");
const context = canvas.getContext("2d")!;
const statusText = element<HTMLSpanElement>("#status");
const selectButton = element<HTMLButtonElement>("#select");
const penButton = element<HTMLButtonElement>("#pen");
const eraserButton = element<HTMLButtonElement>("#eraser");
const shapesBox = element<HTMLInputElement>("#shapes");
const deleteButton = element<HTMLButtonElement>("#delete");
const undoButton = element<HTMLButtonElement>("#undo");
const redoButton = element<HTMLButtonElement>("#redo");
const pagePicker = element<HTMLSelectElement>("#page-picker");
const addPageButton = element<HTMLButtonElement>("#add-page");
const renamePageButton = element<HTMLButtonElement>("#rename-page");
const deletePageButton = element<HTMLButtonElement>("#delete-page");
const layerPicker = element<HTMLSelectElement>("#layer-picker");
const addLayerButton = element<HTMLButtonElement>("#add-layer");
const themeDialog = element<HTMLDialogElement>("#theme-dialog");
const colourGrid = element<HTMLDivElement>("#colour-grid");
const moreMenu = element<HTMLDivElement>("#more");

let state: State | null = null;
let tool: Tool = "pen";
let gesture: Tool = "pen";
let activePointer: number | null = null;
let current: Point[] = [];
const pending: Point[][] = [];
let selectedId: string | null = null;
let activeLayerId: string | null = null;
let selection: Promise<string | null> = Promise.resolve(null);
let dragStart: Point = [0, 0];
let offset: Point = [0, 0];
let gestureBusy = false;
let nextId = 1;
let queue: Promise<unknown> = Promise.resolve();

// Messages are sent one at a time so they arrive in order.
function send(type: string, payload?: unknown): Promise<boolean> {
  const result = queue.then(async () => {
    try {
      const response = await fetch("/api/message", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: nextId++, type, payload })
      });

      const reply: Reply = await response.json();

      if (!reply.ok) {
        statusText.textContent = reply.error ?? "Something went wrong";
        return false;
      }

      state = reply.result;
      statusText.textContent = "";
      return true;
    } catch {
      statusText.textContent = "Cannot reach the EduSphere server";
      return false;
    }
  });

  queue = result;
  return result;
}

function activePage(): Page {
  if (!state) {
    renamePageButton.disabled = true;
    throw new Error("The lesson has not loaded.");
  }

  const page = state.lesson.pages.find(
    candidate => candidate.id === state!.activePageId
  );

  if (!page) {
    throw new Error("The active lesson page could not be found.");
  }

  return page;
}

function target(): { pageId: string; layerId: string } {
  const page = activePage();

  const layer = page.layers.find(
    candidate => candidate.id === activeLayerId
  ) ?? page.layers[0];

  if (!layer) {
    throw new Error("The active page has no drawing layer.");
  }

  activeLayerId = layer.id;

  return {
    pageId: page.id,
    layerId: layer.id
  };
}

function targetOf(objectId: string): { pageId: string; layerId: string } {
  const page = activePage();
  const layer = page.layers.find(
    candidate => candidate.objects.some(item => item.id === objectId)
  );

  return { pageId: page.id, layerId: layer?.id ?? target().layerId };
}

function updatePageControls(): void {
  if (!state) {
    pagePicker.disabled = true;
    addPageButton.disabled = true;
    deletePageButton.disabled = true;
    return;
  }

  const pages = state.lesson.pages;
  const active = pages.find(page => page.id === state!.activePageId);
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

  const busy = activePointer !== null || gestureBusy || pending.length > 0;
  pagePicker.disabled = busy;
  addPageButton.disabled = busy;
  renamePageButton.disabled = busy || !active;
  deletePageButton.disabled = busy || !active || pages.length <= 1;
}

function updateLayerControls(): void {
  if (!state) {
    layerPicker.disabled = true;
    addLayerButton.disabled = true;
    return;
  }

  const page = activePage();

  if (!page.layers.some(layer => layer.id === activeLayerId)) {
    activeLayerId = page.layers[0]?.id ?? null;
  }

  const optionsChanged =
    layerPicker.options.length !== page.layers.length ||
    page.layers.some((layer, index) => {
      const option = layerPicker.options[index];
      const label = layer.isVisible
        ? layer.name
        : `${layer.name} (hidden)`;

      return !option ||
        option.value !== layer.id ||
        option.textContent !== label;
    });

  if (optionsChanged) {
    layerPicker.replaceChildren();

    page.layers.forEach(layer => {
      const option = document.createElement("option");
      option.value = layer.id;
      option.textContent = layer.isVisible
        ? layer.name
        : `${layer.name} (hidden)`;

      layerPicker.append(option);
    });
  }

  if (activeLayerId) {
    layerPicker.value = activeLayerId;
  }

  const busy =
    activePointer !== null ||
    gestureBusy ||
    pending.length > 0;

  layerPicker.disabled = busy || page.layers.length === 0;
  addLayerButton.disabled = busy;
}

function drawPath(points: Point[], width: number, closed = false): void {
  context.lineWidth = width;
  context.beginPath();

  if (points.length === 1) {
    context.arc(points[0][0], points[0][1], width / 2, 0, 2 * Math.PI);
    context.fill();
    return;
  }

  points.forEach(([x, y], i) =>
    i === 0 ? context.moveTo(x, y) : context.lineTo(x, y));

  if (closed) context.closePath();
  context.stroke();
}

function toPoints(values: number[]): Point[] {
  const points: Point[] = [];

  for (let i = 0; i < values.length; i += 2) {
    points.push([values[i], values[i + 1]]);
  }

  return points;
}

function drawGraph(item: BoardObject): void {
  const unit = item.unit!;
  const range = item.range!;
  const half = unit * range;
  const x = item.x!;
  const y = item.y!;

  const segment = (from: Point, to: Point, colour: string) => {
    context.strokeStyle = colour;
    drawPath([from, to], 1);
  };

  context.save();

  for (let i = -Math.floor(range); i <= range; i++) {
    segment([x + i * unit, y - half], [x + i * unit, y + half], board.grid);
    segment([x - half, y + i * unit], [x + half, y + i * unit], board.grid);
  }

  segment([x - half, y], [x + half, y], board.axis);
  segment([x, y - half], [x, y + half], board.axis);

  context.fillStyle = board.label;
  context.font = "12px system-ui";

  for (let n = 5; n <= range; n += 5) {
    context.fillText(String(n), x + n * unit - 6, y + 14);
    context.fillText(String(-n), x - n * unit - 8, y + 14);
    context.fillText(String(n), x + 4, y - n * unit + 4);
    context.fillText(String(-n), x + 4, y + n * unit + 4);
  }

  context.restore();

  context.font = "14px system-ui";
  context.fillText(`y = ${item.expression}`, x - half + 6, y - half + 18);
  state?.graphs[item.id]?.forEach(piece => drawPath(toPoints(piece), 2));
}

function drawObject(item: BoardObject): void {
  const t = item.transform;
  context.save();

  if (item.id === selectedId) {
    context.translate(offset[0], offset[1]);
    context.strokeStyle = context.fillStyle = HIGHLIGHT;
  }

  context.transform(t[0], t[2], t[1], t[3], t[4], t[5]);

  switch (item.type) {
    case "graph":
      drawGraph(item);
      break;

    case "stroke":
      drawPath(toPoints(item.points!), item.width!);
      break;

    case "line":
      drawPath(toPoints(item.points!), 3);
      break;

    case "polygon":
      drawPath(toPoints(item.points!), 3, true);
      break;

    case "circle": {
      context.beginPath();
      context.arc(item.x!, item.y!, item.radius!, 0, 2 * Math.PI);
      const ratio = window.devicePixelRatio || 1;
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.lineWidth = 3;
      context.stroke();
      break;
    }

    case "text":
      context.font = `${item.height}px system-ui`;
      context.textBaseline = "top";
      context.fillText(item.text!, item.x!, item.y!, item.width);
      break;
  }

  context.restore();
}

function drawEraser(): void {
  const [x, y] = current[current.length - 1];

  context.save();
  context.strokeStyle = "#d33";
  context.lineWidth = 1;
  context.beginPath();
  context.arc(x, y, ERASER_RADIUS, 0, 2 * Math.PI);
  context.stroke();
  context.restore();
}

function isColour(value: unknown): value is string {
  return typeof value === "string" && COLOURS.some(c => c.hex === value);
}

function loadBackground(): string {
  try {
    const saved = localStorage.getItem(BACKGROUND_KEY);
    return isColour(saved) ? saved : DEFAULT_COLOUR;
  } catch {
    return DEFAULT_COLOUR;
  }
}

function showColour(hex: string): void {
  board = themeFor(hex);
  document.body.style.setProperty("--board-bg", hex);
  render();
}

function markSelected(hex: string): void {
  colourGrid.querySelectorAll<HTMLButtonElement>(".colour-swatch").forEach(button =>
    button.setAttribute("aria-checked", String(button.dataset.colour === hex)));
}

function buildColourGrid(): void {
  COLOURS.forEach(({ name, hex }) => {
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

function render(): void {
  const ratio = window.devicePixelRatio || 1;

  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
  context.lineCap = "round";
  context.lineJoin = "round";
  context.strokeStyle = context.fillStyle = board.ink;

  const page = state?.lesson.pages.find(
    candidate => candidate.id === state!.activePageId
  );

  page?.layers
    .filter(layer => layer.isVisible)
    .forEach(layer => layer.objects.forEach(drawObject));

  pending.forEach(points => drawPath(points, 3));

  if (current.length > 0) {
    if (gesture === "pen") drawPath(current, 3);
    else drawEraser();
  }

  deleteButton.disabled = !selectedId;
  undoButton.disabled = !state?.canUndo;
  redoButton.disabled = !state?.canRedo;

  updatePageControls();
  updateLayerControls();
}

function resize(): void {
  const ratio = window.devicePixelRatio || 1;
  canvas.width = canvas.clientWidth * ratio;
  canvas.height = canvas.clientHeight * ratio;
  render();
}

function pointOf(event: PointerEvent): Point {
  const box = canvas.getBoundingClientRect();
  return [event.clientX - box.left, event.clientY - box.top];
}

function startSelection([x, y]: Point): void {
  dragStart = [x, y];
  offset = [0, 0];
  selectedId = null;

  selection = send("select", { pageId: target().pageId, x, y }).then(ok => {
    selectedId = ok ? state!.selectedId : null;
    render();
    return selectedId;
  });
}

async function finishDrag(): Promise<void> {
  activePointer = null;
  gestureBusy = true;
  render();

  try {
    const [dx, dy] = offset;
    const id = await selection;

    if (id && Math.hypot(dx, dy) > 2) {
      await send("transformObject", {
        ...targetOf(id),
        objectId: id,
        matrix: [1, 0, 0, 1, dx, dy]
      });
    }
  } finally {
    offset = [0, 0];
    gestureBusy = false;
    render();
  }
}

async function finishGesture(): Promise<void> {
  if (gesture === "select") {
    await finishDrag();
    return;
  }

  const points = current;
  current = [];
  activePointer = null;

  if (!state || points.length === 0) {
    render();
    return;
  }

  gestureBusy = true;
  render();

  try {
    if (gesture === "eraser") {
      await send("erase", {
        ...target(),
        points: points.flat(),
        radius: ERASER_RADIUS
      });
      return;
    }

    const id = crypto.randomUUID();
    const place = target();
    pending.push(points);
    render();

    const addResult = await send("addObject", {
      ...place,
      object: {
        type: "stroke",
        id,
        transform: [1, 0, 0, 1, 0, 0],
        width: 3,
        points: points.flat()
      }
    });

    if (addResult && shapesBox.checked) {
      await send("recognizeShape", { ...place, objectId: id });
    }

    pending.splice(pending.indexOf(points), 1);
  } finally {
    gestureBusy = false;
    render();
  }
}

canvas.addEventListener("pointerdown", event => {
  if (activePointer !== null || event.button !== 0 || !state) return;

  activePointer = event.pointerId;
  gesture = tool;
  canvas.setPointerCapture(event.pointerId);

  if (gesture === "select") startSelection(pointOf(event));
  else current = [pointOf(event)];

  render();
});

canvas.addEventListener("pointermove", event => {
  if (event.pointerId !== activePointer) return;

  if (gesture === "select") {
    const [x, y] = pointOf(event);
    offset = [x - dragStart[0], y - dragStart[1]];
  } else {
    const events = event.getCoalescedEvents?.() ?? [];
    (events.length ? events : [event]).forEach(e => current.push(pointOf(e)));
  }

  render();
});

canvas.addEventListener("pointerup", event => {
  if (event.pointerId === activePointer) void finishGesture();
});

canvas.addEventListener("pointercancel", event => {
  if (event.pointerId !== activePointer) return;

  current = [];
  offset = [0, 0];
  activePointer = null;
  render();
});

function selectTool(next: Tool): void {
  tool = next;
  selectedId = null;
  selectButton.setAttribute("aria-pressed", String(next === "select"));
  penButton.setAttribute("aria-pressed", String(next === "pen"));
  eraserButton.setAttribute("aria-pressed", String(next === "eraser"));
  render();
}

async function run(type: string, done = ""): Promise<void> {
  selectedId = null;
  const ok = await send(type);

  if (ok) statusText.textContent = done;
  render();
}

async function deleteSelected(): Promise<void> {
  if (!selectedId || activePointer !== null || gestureBusy) return;

  const objectId = selectedId;
  selectedId = null;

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
  if (!state || gestureBusy || activePointer !== null) return;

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

async function switchPage(pageId: string): Promise<void> {
  if (!state) return;

  if (activePointer !== null || gestureBusy || pending.length > 0) {
    pagePicker.value = state.activePageId;
    return;
  }

  selectedId = null;
  activeLayerId = null;
  current = [];
  offset = [0, 0];

  await send("setActivePage", { pageId });
  render();
}

async function addPage(): Promise<void> {
  if (!state || activePointer !== null || gestureBusy || pending.length > 0) {
    return;
  }

  selectedId = null;
  current = [];
  offset = [0, 0];

  const ok = await send("addPage");

  if (ok) {
    statusText.textContent = "Page added";
  }

  render();
}

async function renamePage(): Promise<void> {
  if (!state || activePointer !== null || gestureBusy || pending.length > 0) {
    return;
  }

  const page = activePage();

  const name = prompt("Enter the new page name:", page.name);

  if (name === null) return;

  if (!name.trim()) {
    statusText.textContent = "Page name cannot be empty";
    return;
  }

  if (name.trim().length > 80) {
    statusText.textContent = "Page name cannot exceed 80 characters";
    return;
  }

  const ok = await send("renamePage", {
    pageId: page.id,
    name
  });

  if (ok) {
    statusText.textContent = "Page renamed";
  }

  render();
}

async function deletePage(): Promise<void> {
  if (!state || activePointer !== null || gestureBusy || pending.length > 0) {
    return;
  }

  const page = activePage();

  if (state.lesson.pages.length <= 1) {
    statusText.textContent = "A lesson must have at least one page";
    return;
  }

  const confirmed = confirm(
    `Delete "${page.name}" and all its contents? You can undo this action.`
  );

  if (!confirmed) return;

  selectedId = null;
  current = [];
  offset = [0, 0];

  const ok = await send("deletePage", {
    pageId: page.id
  });

  if (ok) {
    statusText.textContent = "Page deleted";
  }

  render();
}

function switchLayer(layerId: string): void {
  if (!state) return;

  if (activePointer !== null || gestureBusy || pending.length > 0) {
    if (activeLayerId) layerPicker.value = activeLayerId;
    return;
  }

  const page = activePage();
  if (page.layers.some(layer => layer.id === layerId)) {
    activeLayerId = layerId;
    selectedId = null;
    current = [];
    offset = [0, 0];
  }

  render();
}

async function addLayer(): Promise<void> {
  if (!state || activePointer !== null || gestureBusy || pending.length > 0) {
    return;
  }

  const page = activePage();
  selectedId = null;
  current = [];
  offset = [0, 0];

    const ok = await send("addLayer", {
    pageId: page.id,
    name: `Layer ${page.layers.length + 1}`
  });

  if (ok) {
    const updatedPage = state.lesson.pages.find(candidate => candidate.id === page.id);
    const newestLayer = updatedPage?.layers[updatedPage.layers.length - 1];
    if (newestLayer) {
      activeLayerId = newestLayer.id;
    }
    statusText.textContent = "Layer added";
  }

  render();
}

element("#graph-form").addEventListener("submit", event => void plotGraph(event));

selectButton.addEventListener("click", () => selectTool("select"));
penButton.addEventListener("click", () => selectTool("pen"));
eraserButton.addEventListener("click", () => selectTool("eraser"));
deleteButton.addEventListener("click", () => void deleteSelected());
undoButton.addEventListener("click", () => void run("undo"));
redoButton.addEventListener("click", () => void run("redo"));
element("#save").addEventListener("click", () => void run("save", "Saved"));
element("#open").addEventListener("click", openLesson);

pagePicker.addEventListener("change", () => {
  void switchPage(pagePicker.value);
});

addPageButton.addEventListener("click", () => void addPage());
renamePageButton.addEventListener("click", () => void renamePage());
deletePageButton.addEventListener("click", () => void deletePage());

layerPicker.addEventListener("change", () => {
  switchLayer(layerPicker.value);
});

addLayerButton.addEventListener("click", () => void addLayer());

element("#open-theme").addEventListener("click", openThemeDialog);
element("#theme-ok").addEventListener("click", confirmTheme);
element("#theme-cancel").addEventListener("click", cancelTheme);
themeDialog.addEventListener("cancel", () => showColour(savedColour)); // Esc key

colourGrid.addEventListener("click", event => {
  const button = (event.target as HTMLElement)
    .closest<HTMLButtonElement>("[data-colour]");

  if (button?.dataset.colour) chooseColour(button.dataset.colour);
});

window.addEventListener("keydown", event => {
  if (event.target instanceof HTMLInputElement && event.target.type === "text") {
    return;
  }

  if (event.key === "Delete" || event.key === "Backspace") {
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
});

new ResizeObserver(resize).observe(canvas);

buildColourGrid();
savedColour = loadBackground();
showColour(savedColour);
resize();
void run("getState");

export {};

type Kind = "wire" | "battery" | "resistor" | "switch" | "ammeter";
type Point = [number, number];

interface Part {
  id: string;
  kind: Kind;
  from: string;
  to: string;
  value: number;
  closed: boolean;
}

interface Reading { voltage: number; current: number; power: number; }

const COLUMNS = 7;
const ROWS = 5;

const element = <T extends HTMLElement>(id: string) =>
  document.getElementById(id) as T;

const canvas = element<HTMLCanvasElement>("lab");
const context = canvas.getContext("2d")!;
const valueInput = element<HTMLInputElement>("value");
const flipButton = element<HTMLButtonElement>("flip");
const removeButton = element<HTMLButtonElement>("remove");
const info = element("info");

let tool: Kind = "wire";
let parts: Part[] = [];
let readings: Record<string, Reading> = {};
let selected: Part | null = null;
let message = "";
let version = 0;

function spacing(): number {
  return Math.min(
    canvas.clientWidth / (COLUMNS + 1),
    canvas.clientHeight / (ROWS + 1));
}

function position(node: string): Point {
  const [column, row] = node.split(",").map(Number);
  const gap = spacing();

  return [
    (canvas.clientWidth - gap * (COLUMNS - 1)) / 2 + column * gap,
    (canvas.clientHeight - gap * (ROWS - 1)) / 2 + row * gap
  ];
}

function line(x1: number, y1: number, x2: number, y2: number): void {
  context.beginPath();
  context.moveTo(x1, y1);
  context.lineTo(x2, y2);
  context.stroke();
}

function circle(x: number, y: number, radius: number): void {
  context.beginPath();
  context.arc(x, y, radius, 0, 2 * Math.PI);
  context.stroke();
}

function label(part: Part): string {
  const reading = readings[part.id];
  const current = reading ? `${Math.abs(reading.current).toFixed(2)} A` : "";

  switch (part.kind) {
    case "battery": return `${part.value} V`;
    case "resistor": return `${part.value} Ω  ${current}`;
    case "ammeter": return current;
    case "switch": return part.closed ? "closed" : "open";
    default: return "";
  }
}

function drawPart(part: Part): void {
  const [x1, y1] = position(part.from);
  const [x2, y2] = position(part.to);
  const length = Math.hypot(x2 - x1, y2 - y1);
  const end = length / 2;

  context.save();
  context.translate((x1 + x2) / 2, (y1 + y2) / 2);
  context.rotate(Math.atan2(y2 - y1, x2 - x1));
  context.strokeStyle = part === selected ? "#1769e0" : "#1b1b1b";
  context.lineWidth = 3;

  const gap = { wire: 0, battery: 5, resistor: 20, switch: 16, ammeter: 14 }[part.kind];

  if (gap === 0) {
    line(-end, 0, end, 0);
  } else {
    line(-end, 0, -gap, 0);
    line(gap, 0, end, 0);
  }

  if (part.kind === "battery") {
    line(-5, -16, -5, 16);
    context.lineWidth = 7;
    line(5, -8, 5, 8);
    context.lineWidth = 2;
    line(-18, -12, -10, -12);
    line(-14, -16, -14, -8);
  } else if (part.kind === "resistor") {
    context.strokeRect(-20, -9, 40, 18);
  } else if (part.kind === "switch") {
    circle(-13, 0, 3);
    circle(13, 0, 3);
    line(-10, 0, part.closed ? 10 : 8, part.closed ? 0 : -16);
  } else if (part.kind === "ammeter") {
    circle(0, 0, 14);
  }

  context.restore();

  const x = (x1 + x2) / 2;
  const y = (y1 + y2) / 2;
  context.fillStyle = "#1b1b1b";
  context.font = "13px system-ui";

  if (part.kind === "ammeter") {
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText("A", x, y);
  }

  const horizontal = Math.abs(y2 - y1) < 1;
  context.textAlign = horizontal ? "center" : "left";
  context.textBaseline = "middle";
  context.fillText(label(part), horizontal ? x : x + 22, horizontal ? y + 28 : y);
}

function describe(): string {
  if (message) return message;
  if (!selected) return "Click between two dots to place a part.";

  const reading = readings[selected.id];
  if (!reading) return `Selected: ${selected.kind}`;

  return `${selected.kind}: ${Math.abs(reading.voltage).toFixed(2)} V, ` +
    `${Math.abs(reading.current).toFixed(2)} A, ` +
    `${Math.abs(reading.power).toFixed(2)} W`;
}

function render(): void {
  const ratio = window.devicePixelRatio || 1;
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
  context.fillStyle = "#bbb";

  for (let column = 0; column < COLUMNS; column++) {
    for (let row = 0; row < ROWS; row++) {
      const [x, y] = position(`${column},${row}`);
      context.beginPath();
      context.arc(x, y, 4, 0, 2 * Math.PI);
      context.fill();
    }
  }

  parts.forEach(drawPart);

  const hasValue = selected?.kind === "battery" || selected?.kind === "resistor";
  valueInput.disabled = !hasValue;
  valueInput.value = hasValue ? String(selected!.value) : "";
  flipButton.disabled = selected?.kind !== "battery";
  removeButton.disabled = !selected;
  info.textContent = describe();
}

async function solve(): Promise<void> {
  const mine = ++version;
  readings = {};
  message = "";
  render();

  try {
    const response = await fetch("/api/circuit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(parts)
    });
    const body = await response.json();

    // Ignore replies for an older version of the circuit.
    if (mine !== version) return;

    if (response.ok) readings = body;
    else message = String(body);
  } catch {
    message = "Cannot solve: check that the server is running";
  }

  render();
}

function nearestEdge([x, y]: Point): [string, string] | null {
  let best: [string, string] | null = null;
  let distance = spacing() * 0.5;

  for (let column = 0; column < COLUMNS; column++) {
    for (let row = 0; row < ROWS; row++) {
      const from = `${column},${row}`;
      const neighbours: string[] = [];
      if (column + 1 < COLUMNS) neighbours.push(`${column + 1},${row}`);
      if (row + 1 < ROWS) neighbours.push(`${column},${row + 1}`);

      for (const to of neighbours) {
        const a = position(from);
        const b = position(to);
        const d = Math.hypot(x - (a[0] + b[0]) / 2, y - (a[1] + b[1]) / 2);

        if (d < distance) {
          distance = d;
          best = [from, to];
        }
      }
    }
  }

  return best;
}

function makePart(kind: Kind, from: string, to: string): Part {
  const value = kind === "battery" ? 12 : kind === "resistor" ? 6 : 0;
  return { id: crypto.randomUUID(), kind, from, to, value, closed: true };
}

canvas.addEventListener("pointerdown", event => {
  const box = canvas.getBoundingClientRect();
  const edge = nearestEdge([event.clientX - box.left, event.clientY - box.top]);

  if (!edge) {
    selected = null;
    render();
    return;
  }

  const [from, to] = edge;
  const existing = parts.find(p =>
    (p.from === from && p.to === to) || (p.from === to && p.to === from));

  if (existing) {
    selected = existing;

    if (existing.kind === "switch") {
      existing.closed = !existing.closed;
      void solve();
    } else {
      render();
    }
    return;
  }

  selected = makePart(tool, from, to);
  parts.push(selected);
  void solve();
});

document.querySelectorAll<HTMLButtonElement>("[data-tool]").forEach(button => {
  button.addEventListener("click", () => {
    tool = button.dataset.tool as Kind;
    selected = null;
    document.querySelectorAll("[data-tool]").forEach(other =>
      other.setAttribute("aria-pressed", String(other === button)));
    render();
  });
});

valueInput.addEventListener("change", () => {
  const value = Number(valueInput.value);

  if (!selected || valueInput.value === "" || !Number.isFinite(value) ||
      (selected.kind === "resistor" && value <= 0)) {
    render();
    return;
  }

  selected.value = value;
  void solve();
});

flipButton.addEventListener("click", () => {
  if (!selected) return;
  [selected.from, selected.to] = [selected.to, selected.from];
  void solve();
});

removeButton.addEventListener("click", () => {
  parts = parts.filter(p => p !== selected);
  selected = null;
  void solve();
});

element("clear").addEventListener("click", () => {
  parts = [];
  selected = null;
  void solve();
});

element("example").addEventListener("click", () => {
  parts = [
    makePart("battery", "1,1", "1,2"),
    makePart("wire", "1,1", "2,1"),
    makePart("switch", "2,1", "3,1"),
    makePart("ammeter", "3,1", "4,1"),
    makePart("resistor", "4,1", "4,2"),
    makePart("wire", "4,2", "3,2"),
    makePart("wire", "3,2", "2,2"),
    makePart("wire", "2,2", "1,2")
  ];
  selected = null;
  void solve();
});

function resize(): void {
  const ratio = window.devicePixelRatio || 1;
  canvas.width = canvas.clientWidth * ratio;
  canvas.height = canvas.clientHeight * ratio;
  render();
}

new ResizeObserver(resize).observe(canvas);
resize();
export {};

type Vec = [number, number, number];

interface MeshData { vertices: number[]; triangles: number[]; cap: boolean[]; }
interface SolidView {
  volume: number;
  surfaceArea: number;
  sectionArea: number | null;
  normal: Vec;
  meshes: MeshData[];
}

const SHAPES: Record<string, { names: string[]; sizes: number[] }> = {
  box: { names: ["Width", "Height", "Depth"], sizes: [2, 3, 4] },
  cylinder: { names: ["Radius", "Height"], sizes: [1.5, 3] },
  cone: { names: ["Radius", "Height"], sizes: [1.5, 3] },
  sphere: { names: ["Radius"], sizes: [2] }
};

const element = <T extends HTMLElement>(id: string) =>
  document.getElementById(id) as T;

const canvas = element<HTMLCanvasElement>("view");
const context = canvas.getContext("2d")!;
const kind = element<HTMLSelectElement>("kind");
const input = (id: string) => element<HTMLInputElement>(id);

let view: SolidView | null = null;
let yaw = 0.6;
let pitch = 0.4;
let zoom = 1;
let last: [number, number] | null = null;
let loading = false;
let stale = false;

function rotate([x, y, z]: Vec): Vec {
  const x1 = x * Math.cos(yaw) + z * Math.sin(yaw);
  const z1 = -x * Math.sin(yaw) + z * Math.cos(yaw);

  return [
    x1,
    y * Math.cos(pitch) - z1 * Math.sin(pitch),
    y * Math.sin(pitch) + z1 * Math.cos(pitch)
  ];
}

function faceNormal(a: Vec, b: Vec, c: Vec): Vec {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const n: Vec = [
    u[1] * v[2] - u[2] * v[1],
    u[2] * v[0] - u[0] * v[2],
    u[0] * v[1] - u[1] * v[0]
  ];
  const length = Math.hypot(...n) || 1;
  return [n[0] / length, n[1] / length, n[2] / length];
}

function vertices(mesh: MeshData): Vec[] {
  const result: Vec[] = [];
  for (let i = 0; i < mesh.vertices.length; i += 3) {
    result.push([mesh.vertices[i], mesh.vertices[i + 1], mesh.vertices[i + 2]]);
  }
  return result;
}

function drawMesh(mesh: MeshData, scale: number): void {
  const points = vertices(mesh).map(rotate);
  const screen = (i: number): [number, number] => [
    canvas.clientWidth / 2 + points[i][0] * scale,
    canvas.clientHeight / 2 - points[i][1] * scale
  ];
  const edges = new Map<string, { from: number; to: number; normals: Vec[] }>();

  for (let t = 0; t < mesh.cap.length; t++) {
    const corners = mesh.triangles.slice(3 * t, 3 * t + 3);
    const n = faceNormal(points[corners[0]], points[corners[1]], points[corners[2]]);

    for (let i = 0; i < 3; i++) {
      const from = corners[i];
      const to = corners[(i + 1) % 3];
      const key = `${Math.min(from, to)}-${Math.max(from, to)}`;
      const edge = edges.get(key) ?? { from, to, normals: [] };
      edge.normals.push(n);
      edges.set(key, edge);
    }

    // Faces pointing away from the viewer are hidden.
    if (n[2] <= 0) continue;

    const light = Math.max(0, 0.3 * n[0] + 0.5 * n[1] + 0.81 * n[2]);
    const hue = mesh.cap[t] ? 30 : 212;
    const colour = `hsl(${hue} 70% ${35 + 40 * light}%)`;

    context.beginPath();
    corners.forEach((corner, i) =>
      i === 0 ? context.moveTo(...screen(corner)) : context.lineTo(...screen(corner)));
    context.closePath();
    context.fillStyle = context.strokeStyle = colour;
    context.lineWidth = 1;
    context.fill();
    context.stroke();
  }

  context.strokeStyle = "#10243e";
  context.lineWidth = 1.5;

  // Draw only sharp edges and the outline, not every triangle.
  edges.forEach(({ from, to, normals }) => {
    if (normals.length !== 2) return;
    const [m, n] = normals;
    const outline = (m[2] > 0) !== (n[2] > 0);
    const sharp = m[0] * n[0] + m[1] * n[1] + m[2] * n[2] < 0.9;

    if (outline || (sharp && m[2] > 0)) {
      context.beginPath();
      context.moveTo(...screen(from));
      context.lineTo(...screen(to));
      context.stroke();
    }
  });
}

function render(): void {
  const ratio = window.devicePixelRatio || 1;
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
  if (!view) return;

  let radius = 0;
  view.meshes.forEach(mesh =>
    vertices(mesh).forEach(v => radius = Math.max(radius, Math.hypot(...v))));

  const smaller = Math.min(canvas.clientWidth, canvas.clientHeight);
  const scale = (0.42 * smaller / radius) * zoom;

  // Draw the farther half first.
  const meshes = [...view.meshes];
  if (rotate(view.normal)[2] < 0) meshes.reverse();
  meshes.forEach(mesh => drawMesh(mesh, scale));
}

async function load(): Promise<void> {
  if (loading) {
    stale = true;
    return;
  }
  loading = true;

  const query = new URLSearchParams({
    kind: kind.value,
    a: input("a").value || "0",
    b: input("b").value || "1",
    c: input("c").value || "1",
    cut: String(input("cut").checked),
    position: String(Number(input("position").value) / 100),
    tilt: input("tilt").value,
    gap: input("gap").value
  });
  const info = element("info");

  try {
    const response = await fetch(`/api/solid?${query}`);

    if (response.ok) {
      view = await response.json() as SolidView;
      const section = view.sectionArea === null
        ? ""
        : ` | Cross-section area ≈ ${view.sectionArea.toFixed(2)}`;
      info.textContent =
        `Volume = ${view.volume.toFixed(2)} | ` +
        `Surface area = ${view.surfaceArea.toFixed(2)}${section}`;
    } else {
      info.textContent = "Sizes must be between 0.1 and 100";
    }
  } catch {
    info.textContent = "Cannot reach the EduSphere server";
  }

  loading = false;
  render();

  if (stale) {
    stale = false;
    void load();
  }
}

function chooseShape(): void {
  const shape = SHAPES[kind.value];

  ["a", "b", "c"].forEach((id, i) => {
    const used = i < shape.names.length;
    if (i > 0) element(`${id}-label`).hidden = !used;
    element(`${id}-name`).textContent = used ? shape.names[i] : "";
    input(id).value = String(shape.sizes[i] ?? 1);
  });

  void load();
}

function resize(): void {
  const ratio = window.devicePixelRatio || 1;
  canvas.width = canvas.clientWidth * ratio;
  canvas.height = canvas.clientHeight * ratio;
  render();
}

canvas.addEventListener("pointerdown", event => {
  canvas.setPointerCapture(event.pointerId);
  last = [event.clientX, event.clientY];
});

canvas.addEventListener("pointermove", event => {
  if (!last) return;
  yaw += (event.clientX - last[0]) * 0.01;
  pitch = Math.max(-1.57, Math.min(1.57, pitch + (event.clientY - last[1]) * 0.01));
  last = [event.clientX, event.clientY];
  render();
});

canvas.addEventListener("pointerup", () => last = null);
canvas.addEventListener("pointercancel", () => last = null);

canvas.addEventListener("wheel", event => {
  event.preventDefault();
  zoom = Math.max(0.3, Math.min(3, zoom * Math.exp(-event.deltaY * 0.001)));
  render();
}, { passive: false });

kind.addEventListener("change", chooseShape);
["a", "b", "c", "cut", "position", "tilt", "gap"].forEach(id =>
  input(id).addEventListener("input", () => void load()));

new ResizeObserver(resize).observe(canvas);
resize();
chooseShape();
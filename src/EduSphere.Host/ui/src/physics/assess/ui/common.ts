import { el, type Disposer, type ModuleContext } from "../../app/context.js";
import type { PhysicsQuestion } from "../../content/schema.js";

export interface QuestionIndex {
  all: PhysicsQuestion[];
  get(id: string): PhysicsQuestion | undefined;
}

/** Bank and diagnostic questions together, for lookups by id. */
export async function loadIndex(ctx: ModuleContext): Promise<QuestionIndex> {
  const [bank, diag] = await Promise.all([ctx.content.questions(), ctx.content.diagnostic()]);
  const map = new Map<string, PhysicsQuestion>();
  for (const q of [...diag.questions, ...bank]) map.set(q.id, q);
  return { all: [...map.values()], get: id => map.get(id) };
}

/**
 * Mounts a module whose first render needs data. Shows a loading line, then an
 * error card if loading fails. `build` returns an optional disposer; if the
 * module is disposed before loading finishes, nothing is rendered.
 */
export function asyncMount(host: HTMLElement, build: () => Promise<Disposer | void>): Disposer {
  let disposed = false;
  let inner: Disposer | void;
  host.replaceChildren(el("p", "ph-muted", "Loading…"));
  build().then(d => { if (disposed) d?.(); else inner = d; }).catch((e: unknown) => {
    if (disposed) return;
    const card = el("div", "ph-callout warning");
    card.append(el("div", "ph-callout-title", "Could not load"), el("p", "", e instanceof Error ? e.message : String(e)));
    host.replaceChildren(card);
  });
  return () => { disposed = true; if (inner) inner(); };
}

export const pct = (x: number): string => `${Math.round(x)}%`;
export const marksText = (n: number): string => (Number.isInteger(n) ? String(n) : n.toFixed(1));

export function badge(text: string, tone = ""): HTMLElement {
  return el("span", `ph-badge ${tone}`.trim(), text);
}

export function bar(fraction: number, tone = ""): HTMLElement {
  const wrap = el("div", `ph-progress pa-bar ${tone}`.trim(), undefined, { role: "img", "aria-label": pct(fraction * 100) });
  const i = document.createElement("i");
  i.style.width = `${Math.max(0, Math.min(1, fraction)) * 100}%`;
  wrap.append(i);
  return wrap;
}

/** Saves text as a file in the browser. */
export function download(name: string, text: string, mime = "application/json"): void {
  const url = URL.createObjectURL(new Blob([text], { type: mime }));
  const a = el("a", "", undefined, { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function lessonRoute(id: string): string {
  return /^P\d/.test(id) ? `prereq/${id}` : `lesson/${id}`;
}

export function section(title: string, ...children: (HTMLElement | null)[]): HTMLElement {
  const s = el("section", "ph-card");
  s.append(el("h3", "pa-h", title));
  for (const c of children) if (c) s.append(c);
  return s;
}

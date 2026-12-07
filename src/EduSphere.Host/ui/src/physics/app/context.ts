/**
 * The contract between the Physics shell and every feature module
 * (prerequisite activities, the assessment system, the lab, ...).
 *
 * A module is a function that fills a host element and returns a disposer:
 *
 *   export const mount: MountFn = (host, ctx, params) => { ...; return () => cleanup(); };
 *
 * Modules never touch the router, storage or content URLs directly - they use
 * the context, which keeps them testable and replaceable.
 */

import type { ContentApi } from "../content/loader.js";
import type { LabPreset } from "../content/schema.js";

export type Disposer = () => void;
export type Role = "student" | "teacher";

export interface KeyValueStore {
  get<T>(key: string, fallback: T): T;
  set<T>(key: string, value: T): void;
  remove(key: string): void;
  /** Keys that start with `prefix` (without the store's own namespace). */
  keys(prefix?: string): string[];
}

export interface LabLaunch {
  experiment?: string;
  preset?: LabPreset;
  /** Lab mode A-E (spec section 35). */
  mode?: "A" | "B" | "C" | "D" | "E";
  /** Examination demonstration: show this model answer next to the lab. */
  modelAnswerId?: string;
}

export interface ModuleContext {
  content: ContentApi;
  /** Renders rich text (bold, italic, code, $inline$, $$display$$) into host. */
  rich(host: HTMLElement, text: string): void;
  /** Renders one LaTeX expression into host. */
  tex(host: HTMLElement, tex: string, display?: boolean): void;
  /** Persistent, namespaced storage (localStorage with an in-memory fallback). */
  store: KeyValueStore;
  /** Routes: "home", "prereq/P03", "diagnostic", "lesson/L18", "lab", "lab/E01", "formulas", "exam", "validation". */
  navigate(route: string): void;
  openLab(launch: LabLaunch): void;
  role(): Role;
  onRole(cb: (role: Role) => void): Disposer;
  toast(message: string, tone?: "info" | "success" | "warn"): void;
}

export type MountFn = (
  host: HTMLElement,
  ctx: ModuleContext,
  params?: Record<string, string>
) => Disposer;

/** DOM helper used across modules: creates an element with class and text. */
export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className = "",
  text?: string,
  attrs: Record<string, string> = {}
): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text !== undefined) e.textContent = text;
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  return e;
}

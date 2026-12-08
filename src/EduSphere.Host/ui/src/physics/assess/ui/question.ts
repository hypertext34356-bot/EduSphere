import { el, type ModuleContext } from "../../app/context.js";
import type { PhysicsQuestion } from "../../content/schema.js";
import { answerKind, type Answer, type MarkResult } from "../engine/index.js";
import { badge, marksText } from "./common.js";
import { drawPreset } from "./graphs.js";

export interface AnswerWidget {
  root: HTMLElement;
  get(): Answer | undefined;
  /** Locks the inputs (after submission or time-out). */
  lock(): void;
}

/** Heading, stem and optional "show in the lab" button of a question. */
export function questionCard(q: PhysicsQuestion, ctx: ModuleContext, label?: string): HTMLElement {
  const card = el("div", "pa-question");
  const head = el("div", "ph-row pa-qhead");
  head.append(
    el("strong", "pa-qno", label ?? q.id),
    badge(`${marksText(q.marks)} ${q.marks === 1 ? "mark" : "marks"}`, "core"),
    badge(q.type), badge(q.cognitiveLevel),
    ...(q.syllabusStatus !== "core" ? [badge(q.syllabusStatus === "extension" ? "Extension" : "Not verified", "extension")] : [])
  );
  const stem = el("div", "pa-stem ph-block");
  ctx.rich(stem, q.question);
  card.append(head, stem);
  const preset = q.context?.preset;
  if (preset) {
    const b = el("button", "ph-btn small", "Show this in the lab", { type: "button" });
    b.addEventListener("click", () => ctx.openLab({ preset }));
    card.append(b);
  }
  return card;
}

function shuffled<T extends { id: string }>(items: T[], seed: string): T[] {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
    const j = h % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** The right input for a question. `onChange` fires after every edit. */
export function createAnswerWidget(
  q: PhysicsQuestion, ctx: ModuleContext, initial: Answer | undefined, onChange: (a: Answer | undefined) => void
): AnswerWidget {
  const kind = answerKind(q);
  const root = el("div", "pa-answer");
  const controls: (HTMLInputElement | HTMLTextAreaElement | HTMLButtonElement)[] = [];
  let locked = false;
  let current: Answer | undefined = initial?.kind === kind ? initial : undefined;
  const emit = (a: Answer | undefined) => { current = a; onChange(a); };

  if (kind === "mcq" && q.options) {
    const group = el("div", "pa-options", undefined, { role: "radiogroup", "aria-label": "Choose one answer" });
    const chosen = current?.kind === "mcq" ? current.optionId : undefined;
    q.options.forEach((o, i) => {
      const b = el("button", "pa-option", undefined, { type: "button", role: "radio", "aria-checked": String(o.id === chosen) });
      b.dataset.id = o.id;
      b.append(el("span", "pa-letter", String.fromCharCode(65 + i)));
      const t = el("span", "pa-opttext"); ctx.rich(t, o.text); b.append(t);
      b.addEventListener("click", () => {
        if (locked) return;
        group.querySelectorAll<HTMLElement>(".pa-option").forEach(x => x.setAttribute("aria-checked", String(x === b)));
        emit({ kind: "mcq", optionId: o.id });
      });
      controls.push(b); group.append(b);
    });
    root.append(group);
  } else if (kind === "graph" && q.graphOptions) {
    const group = el("div", "pa-graphs", undefined, { role: "radiogroup", "aria-label": "Choose the correct graph" });
    const chosen = current?.kind === "graph" ? current.graphId : undefined;
    for (const o of q.graphOptions) {
      const b = el("button", "pa-graphopt", undefined, { type: "button", role: "radio", "aria-checked": String(o.id === chosen) });
      const c = document.createElement("canvas");
      c.setAttribute("aria-hidden", "true");
      drawPreset(c, o.preset);
      b.append(c, el("span", "ph-small", o.caption));
      b.addEventListener("click", () => {
        if (locked) return;
        group.querySelectorAll<HTMLElement>(".pa-graphopt").forEach(x => x.setAttribute("aria-checked", String(x === b)));
        emit({ kind: "graph", graphId: o.id });
      });
      controls.push(b); group.append(b);
    }
    root.append(group);
  } else if (kind === "numeric") {
    const prev = current?.kind === "numeric" ? current : undefined;
    const row = el("div", "pa-numrow");
    const vf = el("div", "ph-field"), uf = el("div", "ph-field");
    const value = el("input", "ph-input", undefined, { type: "text", inputmode: "decimal", id: `pa-v-${q.id}`, autocomplete: "off", spellcheck: "false" });
    const unit = el("input", "ph-input", undefined, { type: "text", id: `pa-u-${q.id}`, placeholder: "unit", autocomplete: "off", spellcheck: "false" });
    vf.append(el("label", "", "Answer", { for: value.id }), value);
    uf.append(el("label", "", "Unit", { for: unit.id }), unit);
    row.append(vf, uf);
    const work = el("textarea", "ph-textarea", undefined, { rows: "4", id: `pa-w-${q.id}`, placeholder: "Show your working: given, formula, substitution, answer with unit." });
    const wf = el("div", "ph-field"); wf.append(el("label", "", "Working (checked by a teacher)", { for: work.id }), work);
    value.value = prev?.value ?? ""; unit.value = prev?.unit ?? ""; work.value = prev?.working ?? "";
    const upd = () => emit(value.value.trim() === "" && unit.value.trim() === "" && work.value.trim() === ""
      ? undefined : { kind: "numeric", value: value.value, unit: unit.value, working: work.value });
    [value, unit, work].forEach(x => { x.addEventListener("input", upd); controls.push(x); });
    root.append(row, wf);
  } else if (kind === "order" && q.derivationOrder) {
    const d = q.derivationOrder;
    const all = shuffled([...d.steps.map(s => ({ id: s.id, tex: s.tex })), ...d.distractors.map(s => ({ id: s.id, tex: s.tex }))], q.id);
    let chosen: string[] = current?.kind === "order" ? [...current.stepIds] : [];
    const pool = el("div", "pa-pool"), mine = el("ol", "pa-chosen");
    root.append(el("p", "ph-small ph-muted", "Pick the steps in the order of the derivation. Some steps do not belong."),
      el("div", "ph-label", "Available steps"), pool, el("div", "ph-label", "Your derivation"), mine);
    const tex = (host: HTMLElement, id: string) => ctx.tex(host, all.find(s => s.id === id)?.tex ?? id, false);
    const draw = () => {
      pool.replaceChildren(); mine.replaceChildren();
      for (const s of all.filter(s => !chosen.includes(s.id))) {
        const b = el("button", "pa-step", undefined, { type: "button" });
        tex(b, s.id);
        b.addEventListener("click", () => { if (!locked) { chosen = [...chosen, s.id]; draw(); emit({ kind: "order", stepIds: chosen }); } });
        b.disabled = locked; pool.append(b);
      }
      if (!chosen.length) mine.append(el("li", "ph-muted pa-empty", "Nothing chosen yet."));
      chosen.forEach((id, i) => {
        const li = el("li", "pa-chosen-row");
        const t = el("span", "pa-steptex"); tex(t, id);
        const mk = (txt: string, label: string, fn: () => void) => {
          const b = el("button", "ph-btn small ghost", txt, { type: "button", "aria-label": label });
          b.disabled = locked; b.addEventListener("click", fn); return b;
        };
        const move = (to: number) => { const c = [...chosen]; [c[i], c[to]] = [c[to], c[i]]; chosen = c; draw(); emit({ kind: "order", stepIds: chosen }); };
        li.append(t,
          mk("↑", "Move up", () => i > 0 && move(i - 1)),
          mk("↓", "Move down", () => i < chosen.length - 1 && move(i + 1)),
          mk("✕", "Remove", () => { chosen = chosen.filter(x => x !== id); draw(); emit(chosen.length ? { kind: "order", stepIds: chosen } : undefined); }));
        mine.append(li);
      });
    };
    draw();
    const lockOrder = () => draw();
    (root as HTMLElement & { _relock?: () => void })._relock = lockOrder;
  } else {
    const prev = current?.kind === "text" ? current.text : "";
    const area = el("textarea", "ph-textarea", undefined, { rows: q.marks >= 5 ? "10" : "5", id: `pa-t-${q.id}`, "aria-label": "Your written answer", placeholder: "Write your answer in full sentences." });
    area.value = prev;
    area.addEventListener("input", () => emit(area.value.trim() ? { kind: "text", text: area.value } : undefined));
    controls.push(area);
    root.append(area);
  }

  return {
    root,
    get: () => current,
    lock() {
      locked = true;
      controls.forEach(c => { if (c instanceof HTMLButtonElement) c.setAttribute("aria-disabled", "true"); else c.disabled = true; });
      (root as HTMLElement & { _relock?: () => void })._relock?.();
    }
  };
}

/** Marks, feedback, identified mistakes and the worked solution. */
export function renderMark(
  host: HTMLElement, ctx: ModuleContext, q: PhysicsQuestion, r: MarkResult,
  opt: { solution?: boolean; teacherMarks?: number } = {}
): void {
  const final = opt.teacherMarks ?? r.marks;
  const tone = !r.answered ? "warn" : final >= r.maxMarks ? "prereq" : final > 0 ? "core" : "warn";
  const head = el("div", "ph-row");
  head.append(badge(`${marksText(final)} / ${marksText(r.maxMarks)}`, tone),
    badge(!r.answered ? "Not attempted" : r.correct === true ? "Correct" : r.correct === "partial" ? "Partly correct" : "Not correct", tone));
  if (opt.teacherMarks !== undefined) head.append(badge("Teacher marked", "prereq"));
  else if (r.needsReview && r.answered) head.append(badge("Indicative — a teacher confirms", "warn"));
  host.append(head);

  if (r.feedback.length) {
    const ul = el("ul", "pa-feedback");
    for (const f of r.feedback) { const li = el("li"); ctx.rich(li, f); ul.append(li); }
    host.append(ul);
  }
  if (r.conceptsFound?.length || r.conceptsMissing?.length) {
    const labels = new Map((q.concepts ?? []).map(c => [c.id, c.label]));
    const row = el("div", "ph-row pa-concepts");
    for (const id of r.conceptsFound ?? []) row.append(badge(`✓ ${labels.get(id) ?? id}`, "prereq"));
    for (const id of r.conceptsMissing ?? []) row.append(badge(`✗ ${labels.get(id) ?? id}`, "warn"));
    host.append(row);
  }
  if (opt.solution && (q.expectedAnswer || q.solutionSteps?.length)) {
    const d = el("details", "pa-solution");
    d.append(el("summary", "", "Worked solution"));
    if (q.expectedAnswer) { const p = el("div", "ph-block"); ctx.rich(p, q.expectedAnswer); d.append(p); }
    if (q.solutionSteps?.length) {
      const ol = el("ol");
      for (const s of q.solutionSteps) { const li = el("li"); ctx.rich(li, s); ol.append(li); }
      d.append(ol);
    }
    host.append(d);
  }
}

/** A one-line description of what the student answered, for review screens. */
export function describeAnswer(a: Answer | undefined, q: PhysicsQuestion): string {
  if (!a) return "(no answer)";
  switch (a.kind) {
    case "mcq": { const i = q.options?.findIndex(o => o.id === a.optionId) ?? -1; return i >= 0 ? `Option ${String.fromCharCode(65 + i)}` : "(none chosen)"; }
    case "graph": return q.graphOptions?.find(o => o.id === a.graphId)?.caption ?? "(none chosen)";
    case "numeric": return `${a.value} ${a.unit ?? ""}`.trim();
    case "order": return a.stepIds.join(" → ") || "(empty)";
    case "text": return a.text;
  }
}

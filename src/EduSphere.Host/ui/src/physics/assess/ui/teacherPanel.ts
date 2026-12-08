import { el, type ModuleContext } from "../../app/context.js";
import type { PhysicsQuestion, Rubric } from "../../content/schema.js";
import { rubricFor, scoreRubric, type Answer, type MarkResult, type RubricLevels, type TeacherReview } from "../engine/index.js";
import { marksText } from "./common.js";
import { describeAnswer } from "./question.js";

/**
 * Teacher controls for one answer: rubric levels suggest a mark, the teacher
 * may adjust it, add a comment and save. The automatic mark stays visible.
 */
export function teacherPanel(
  ctx: ModuleContext, q: PhysicsQuestion, answer: Answer | undefined, auto: MarkResult,
  rubrics: Rubric[], existing: TeacherReview | undefined, onSave: (r: TeacherReview) => void
): HTMLElement {
  const box = el("div", "pa-teacher");
  box.append(el("div", "ph-label", "Teacher review"));

  const shown = el("div", "pa-given");
  shown.append(el("div", "ph-small ph-muted", "Student's answer"));
  shown.append(el("pre", "pa-pre", describeAnswer(answer, q)));
  if (answer?.kind === "numeric" && answer.working?.trim()) {
    shown.append(el("div", "ph-small ph-muted", "Working"), el("pre", "pa-pre", answer.working));
  }
  box.append(shown);

  const rubric = rubricFor(rubrics, q.type);
  const levels: RubricLevels = { ...(existing?.levels as RubricLevels | undefined) };
  const marks = el("input", "ph-input", undefined, { type: "number", min: "0", max: String(q.marks), step: "0.5", id: `pa-m-${q.id}`, "aria-label": `Marks out of ${q.marks}` });
  marks.value = String(existing?.marks ?? auto.marks);

  if (rubric) {
    const g = el("div", "pa-rubric");
    g.append(el("div", "ph-small ph-muted", `${rubric.name} (${rubric.status === "official" ? "official" : "instructional"} rubric)`));
    for (const c of rubric.criteria) {
      const row = el("div", "pa-crit");
      const sel = el("select", "ph-select", undefined, { id: `pa-c-${q.id}-${c.id}`, "aria-label": c.label });
      ["0 – absent", "1 – weak", "2 – mostly", "3 – full"].forEach((t, i) => sel.append(new Option(t, String(i))));
      sel.value = String(levels[c.id] ?? 0);
      sel.addEventListener("change", () => {
        levels[c.id] = Number(sel.value) as 0 | 1 | 2 | 3;
        marks.value = String(scoreRubric(rubric, levels, q.marks).marks);
      });
      const lab = el("label", "", c.label, { for: sel.id }); lab.title = c.description;
      row.append(lab, sel); g.append(row);
    }
    box.append(g);
  }

  const mf = el("div", "ph-field"); mf.append(el("label", "", `Marks (out of ${marksText(q.marks)})`, { for: marks.id }), marks);
  const comment = el("textarea", "ph-textarea", undefined, { rows: "2", id: `pa-cm-${q.id}`, placeholder: "Comment for the student" });
  comment.value = existing?.comment ?? "";
  const cf = el("div", "ph-field"); cf.append(el("label", "", "Comment", { for: comment.id }), comment);
  const save = el("button", "ph-btn primary small", existing ? "Update review" : "Save review", { type: "button" });
  save.addEventListener("click", () => {
    const m = Math.max(0, Math.min(q.marks, Math.round((Number(marks.value) || 0) * 2) / 2));
    marks.value = String(m);
    onSave({ questionId: q.id, marks: m, comment: comment.value.trim(), rubricId: rubric?.id, levels: rubric ? { ...levels } : undefined, at: Date.now() });
    ctx.toast("Review saved", "success");
  });
  box.append(mf, cf, save);
  return box;
}

import { el, type ModuleContext } from "../../app/context.js";
import type { ModelAnswer, Rubric } from "../../content/schema.js";
import { applyReviews, buildReport, effectiveMarks, finishSession, formatClock } from "../engine/index.js";
import type { Attempt } from "./attempts.js";
import { badge, bar, marksText, pct, section, type QuestionIndex } from "./common.js";
import { renderReport } from "./report.js";
import { createAnswerWidget, describeAnswer, questionCard, renderMark } from "./question.js";
import { teacherPanel } from "./teacherPanel.js";

type Filter = "all" | "lost" | "review" | "flagged";

export interface AttemptViewOptions {
  teacher: boolean;
  /** Called after a teacher saves a review; the caller persists the attempt. */
  onChange?: (a: Attempt) => void;
}

/** Result of a submitted paper: score, report, and every question with feedback. */
export async function renderAttempt(
  host: HTMLElement, ctx: ModuleContext, index: QuestionIndex, attempt: Attempt, opt: AttemptViewOptions, filter: Filter = "all"
): Promise<void> {
  const scroll = window.scrollY;
  const session = attempt.session;
  const when = session.submittedAt ?? Date.now();
  const res = finishSession(session, index.get, when);
  const reviewed = applyReviews(res, attempt.reviews);
  const byQ = new Map(attempt.reviews.map(r => [r.questionId, r]));
  const effective = res.results.map(r => ({ ...r, marks: effectiveMarks(r, byQ.get(r.questionId)) }));
  const report = buildReport(effective, index.get, session.spent);

  let rubrics: Rubric[] = [];
  let answers: ModelAnswer[] = [];
  try { answers = await ctx.content.modelAnswers(); } catch { /* optional */ }
  if (opt.teacher) { try { rubrics = await ctx.content.rubrics(); } catch { /* optional */ } }

  const root = el("div", "pa-attempt");
  const frac = reviewed.maxTotal ? reviewed.finalTotal / reviewed.maxTotal : 0;

  const summary = el("div", "ph-card pa-summary");
  const big = el("div", "pa-score");
  big.append(el("span", "pa-scorenum", marksText(reviewed.finalTotal)), el("span", "pa-scoremax", ` / ${marksText(reviewed.maxTotal)}`), el("span", "pa-scorepct", pct(frac * 100)));
  const meta = el("div", "ph-row");
  meta.append(badge(`Time ${formatClock(res.timeTakenSeconds * 1000)}`));
  if (res.autoSubmitted) meta.append(badge("Submitted when time ended", "warn"));
  if (res.unanswered.length) meta.append(badge(`${res.unanswered.length} not attempted`, "warn"));
  if (reviewed.reviewed.length) meta.append(badge(`${reviewed.reviewed.length} teacher marked`, "prereq"));
  if (reviewed.pendingReview.length) meta.append(badge(`${reviewed.pendingReview.length} awaiting teacher`, "warn"));
  summary.append(big, bar(frac, frac >= 0.8 ? "good" : frac >= 0.5 ? "mid" : "low"), meta);
  if (reviewed.pendingReview.length) {
    const c = el("div", "ph-callout warning");
    c.append(el("div", "ph-callout-title", "Indicative score"),
      el("p", "", "Written answers and working are matched by keywords and numeric keys. A teacher confirms them; this score is a guide, not an official result."));
    summary.append(c);
  }
  root.append(summary);
  renderReport(root, ctx, report);

  // ---- questions -----------------------------------------------------------
  const flagged = new Set(session.flagged);
  const list = el("section", "ph-card");
  list.append(el("h3", "pa-h", "Question by question"));
  const chips = el("div", "ph-row pa-filters", undefined, { role: "group", "aria-label": "Filter questions" });
  const defs: [Filter, string][] = [["all", "All"], ["lost", "Lost marks"], ["review", "Needs review"], ["flagged", "Flagged"]];
  for (const [f, label] of defs) {
    const b = el("button", "ph-chip", label, { type: "button", "aria-pressed": String(f === filter) });
    b.addEventListener("click", () => { host.replaceChildren(); void renderAttempt(host, ctx, index, attempt, opt, f); });
    chips.append(b);
  }
  list.append(chips);

  let shown = 0;
  res.results.forEach((r, i) => {
    const q = index.get(r.questionId);
    if (!q) return;
    const tr = byQ.get(q.id);
    const got = effectiveMarks(r, tr);
    if (filter === "lost" && got >= r.maxMarks) return;
    if (filter === "review" && !(r.needsReview && r.answered)) return;
    if (filter === "flagged" && !flagged.has(q.id)) return;
    shown++;

    const item = el("article", "pa-qitem");
    item.append(questionCard(q, ctx, `Q${i + 1}`));
    const a = session.answers[q.id];
    // Show the student's answer in the same widget, locked.
    const w = createAnswerWidget(q, ctx, a, () => undefined);
    w.lock();
    item.append(w.root);
    if (!w.root.querySelector("input,textarea,button")) item.append(el("pre", "pa-pre", describeAnswer(a, q)));
    const fb = el("div", "pa-markbox");
    renderMark(fb, ctx, q, r, { solution: true, teacherMarks: tr ? tr.marks : undefined });
    if (tr?.comment) { const c = el("div", "ph-callout"); c.append(el("div", "ph-callout-title", "Teacher comment")); const p = el("p"); ctx.rich(p, tr.comment); c.append(p); fb.append(c); }
    const model = answers.find(m => m.relatedQuestionIds?.includes(q.id));
    if (model) {
      const b = el("button", "ph-btn small", `Model answer: ${model.title}`, { type: "button" });
      b.addEventListener("click", () => ctx.openLab({ modelAnswerId: model.id, mode: "E" }));
      fb.append(b);
    }
    item.append(fb);
    if (opt.teacher && a) {
      item.append(teacherPanel(ctx, q, a, r, rubrics, tr, review => {
        attempt.reviews = [...attempt.reviews.filter(x => x.questionId !== review.questionId), review];
        opt.onChange?.(attempt);
        host.replaceChildren();
        void renderAttempt(host, ctx, index, attempt, opt, filter).then(() => window.scrollTo(0, scroll));
      }));
    }
    list.append(item);
  });
  if (!shown) list.append(el("p", "ph-muted", "No questions match this filter."));
  root.append(list);
  host.replaceChildren(root);
  void section; // keep helper import used for future panels
}

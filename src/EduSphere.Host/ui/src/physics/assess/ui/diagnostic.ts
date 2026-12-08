import { el, type MountFn } from "../../app/context.js";
import type { PhysicsQuestion } from "../../content/schema.js";
import { markAnswer, scoreDiagnostic, type Answer, type DiagnosticOutcome, type MarkResult } from "../engine/index.js";
import { asyncMount, badge, bar, lessonRoute, loadIndex, pct, section } from "./common.js";
import { createAnswerWidget, questionCard, renderMark } from "./question.js";

interface Draft { answers: Record<string, Answer>; index: number }
interface Last { at: number; overall: DiagnosticOutcome["overall"]; fraction: number; skills: { skill: string; status: string }[] }

const DRAFT = "assess.diagnostic.draft";
const LAST = "assess.diagnostic.last";

const READY_TEXT: Record<DiagnosticOutcome["overall"], { label: string; tone: string; text: string }> = {
  ready: { label: "Ready", tone: "prereq", text: "Your prerequisites are solid. Start the Projectile Motion lessons." },
  targeted: { label: "Targeted revision", tone: "warn", text: "A few skills need a short revision before the main lessons." },
  foundation: { label: "Build the foundation first", tone: "warn", text: "Work through the prerequisite lessons marked below, then retake this check." }
};

/** Prerequisite diagnostic (spec P12): 30 questions, readiness by skill, a study plan. */
export const mountDiagnostic: MountFn = (host, ctx) => asyncMount(host, async () => {
  const [{ spec, questions }, index] = await Promise.all([ctx.content.diagnostic(), loadIndex(ctx)]);
  const order: PhysicsQuestion[] = spec.questionIds.map(id => index.get(id)).filter((q): q is PhysicsQuestion => !!q);
  const lookup = (id: string) => index.get(id);
  let draft: Draft = ctx.store.get<Draft>(DRAFT, { answers: {}, index: 0 });
  void questions;

  const intro = () => {
    host.replaceChildren();
    const last = ctx.store.get<Last | null>(LAST, null);
    const card = el("div", "ph-card");
    card.append(el("h2", "", spec.title));
    const note = el("p"); ctx.rich(note, spec.note); card.append(note);
    card.append(el("p", "ph-muted", `${order.length} questions across ${spec.skills.length} skills. No feedback until the end, so answer without looking things up.`));
    const row = el("div", "ph-row");
    const answered = Object.keys(draft.answers).length;
    const start = el("button", "ph-btn primary", answered ? `Continue (${answered}/${order.length} answered)` : "Start the check", { type: "button" });
    start.addEventListener("click", () => ask());
    row.append(start);
    if (answered) {
      const reset = el("button", "ph-btn", "Start over", { type: "button" });
      reset.addEventListener("click", () => { draft = { answers: {}, index: 0 }; ctx.store.remove(DRAFT); intro(); });
      row.append(reset);
    }
    card.append(row);
    if (last) {
      const c = el("div", "ph-callout"); c.append(el("div", "ph-callout-title", "Last result"));
      c.append(el("p", "", `${READY_TEXT[last.overall].label}, ${pct(last.fraction * 100)} on ${new Date(last.at).toLocaleDateString()}.`));
      card.append(c);
    }
    host.append(card);
  };

  const ask = () => {
    host.replaceChildren();
    const q = order[draft.index];
    if (!q) return finish();
    const wrap = el("div", "ph-card");
    const top = el("div", "ph-row pa-top");
    top.append(el("strong", "", `Question ${draft.index + 1} of ${order.length}`), el("span", "ph-spacer"),
      badge(spec.skills.find(s => s.id === q.skill)?.label ?? ""));
    wrap.append(top, bar(draft.index / order.length), questionCard(q, ctx, `Q${draft.index + 1}`));
    const w = createAnswerWidget(q, ctx, draft.answers[q.id], a => {
      if (a) draft.answers[q.id] = a; else delete draft.answers[q.id];
      ctx.store.set(DRAFT, draft);
    });
    wrap.append(w.root);
    const nav = el("div", "ph-row pa-nav");
    const prev = el("button", "ph-btn", "Back", { type: "button" });
    prev.disabled = draft.index === 0;
    prev.addEventListener("click", () => { draft.index--; ctx.store.set(DRAFT, draft); ask(); });
    const last = draft.index === order.length - 1;
    const next = el("button", "ph-btn primary", last ? "See my result" : "Next", { type: "button" });
    next.addEventListener("click", () => { draft.index++; ctx.store.set(DRAFT, draft); ask(); });
    nav.append(prev, el("span", "ph-spacer"), next);
    wrap.append(nav);
    host.append(wrap);
    host.querySelector<HTMLElement>("input,textarea,button.pa-option,button.pa-graphopt")?.focus({ preventScroll: true });
  };

  const finish = () => {
    host.replaceChildren();
    const results: MarkResult[] = order.map(q => markAnswer(q, draft.answers[q.id]));
    const out = scoreDiagnostic(spec, results, lookup);
    ctx.store.set<Last>(LAST, { at: Date.now(), overall: out.overall, fraction: out.fraction, skills: out.skills.map(s => ({ skill: s.skill, status: s.status })) });
    ctx.store.remove(DRAFT);

    const t = READY_TEXT[out.overall];
    const head = el("div", "ph-card");
    head.append(el("h2", "", "Your readiness"), badge(t.label, t.tone), el("p", "", t.text),
      el("p", "ph-small ph-muted", "Readiness levels here are this platform's teaching thresholds, not NEB grades."));
    host.append(head);

    const tbl = el("table", "ph-table");
    const hr = el("tr"); for (const h of ["Skill", "Score", "Status", ""]) hr.append(el("th", "", h, { scope: "col" }));
    const thead = el("thead"); thead.append(hr); tbl.append(thead);
    const body = el("tbody");
    for (const s of out.skills) {
      const tr = el("tr");
      const tone = s.status === "ready" ? "prereq" : "warn";
      const label = s.status === "ready" ? "Ready" : s.status === "targeted" ? "Revise" : "Study first";
      const act = el("td");
      if (s.status !== "ready") {
        const b = el("button", "ph-btn small", `Open ${s.lessonId}`, { type: "button" });
        b.addEventListener("click", () => ctx.navigate(lessonRoute(s.lessonId)));
        act.append(b);
      }
      const sc = el("td", "pa-scorecell"); sc.append(bar(s.fraction, s.status === "ready" ? "good" : s.status === "targeted" ? "mid" : "low"), el("span", "ph-small", pct(s.fraction * 100)));
      const nm = el("th", "", s.label, { scope: "row" });
      if (s.criticalMissed) nm.append(" ", badge("key question missed", "warn"));
      tr.append(nm, sc, el("td").appendChild(badge(label, tone)).parentElement as HTMLElement, act);
      body.append(tr);
    }
    tbl.append(body);
    const wrap = el("div", "ph-tablewrap"); wrap.append(tbl);
    host.append(section("By skill", wrap));

    if (out.plan.length) {
      const row = el("div", "ph-row");
      out.plan.forEach((id, i) => {
        const b = el("button", "ph-btn small", `${i + 1}. ${id}`, { type: "button" });
        b.addEventListener("click", () => ctx.navigate(lessonRoute(id)));
        row.append(b);
      });
      host.append(section("Study plan, weakest first", row));
    } else {
      const go = el("button", "ph-btn primary", "Start Projectile Motion", { type: "button" });
      go.addEventListener("click", () => ctx.navigate("lesson/L14"));
      host.append(section("Next step", go));
    }

    const det = el("details", "ph-card");
    det.append(el("summary", "", "Review every answer"));
    order.forEach((q, i) => {
      const item = el("article", "pa-qitem");
      item.append(questionCard(q, ctx, `Q${i + 1}`));
      const box = el("div", "pa-markbox");
      renderMark(box, ctx, q, results[i], { solution: true });
      item.append(box); det.append(item);
    });
    host.append(det);

    const again = el("button", "ph-btn", "Retake the check", { type: "button" });
    again.addEventListener("click", () => { draft = { answers: {}, index: 0 }; intro(); });
    host.append(el("div", "pa-gap")); host.append(again);
  };

  intro();
});

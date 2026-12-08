import { el, type ModuleContext } from "../../app/context.js";
import type { PerformanceReport, Bucket } from "../engine/index.js";
import { bar, badge, lessonRoute, marksText, pct, section } from "./common.js";

function bucketTable(title: string, rows: Bucket[]): HTMLElement {
  const wrap = el("div", "ph-tablewrap");
  const t = el("table", "ph-table");
  const cap = el("caption", "ph-sr-only", title); t.append(cap);
  const head = el("tr"); for (const h of ["", "Marks", "Score"]) head.append(el("th", "", h, { scope: "col" }));
  const th = el("thead"); th.append(head); t.append(th);
  const body = el("tbody");
  for (const b of rows) {
    const tr = el("tr");
    tr.append(el("th", "", b.key, { scope: "row" }), el("td", "", `${marksText(b.got)} / ${marksText(b.max)}`));
    const td = el("td", "pa-scorecell"); td.append(bar(b.pct / 100, b.pct >= 80 ? "good" : b.pct >= 50 ? "mid" : "low"), el("span", "ph-small", pct(b.pct)));
    tr.append(td); body.append(tr);
  }
  t.append(body); wrap.append(t);
  return wrap;
}

/** The performance report: where marks were lost, mistakes found, what to revise. */
export function renderReport(host: HTMLElement, ctx: ModuleContext, rep: PerformanceReport): void {
  const grid = el("div", "pa-reportgrid");
  grid.append(
    section("By lesson / topic", bucketTable("Score by topic", rep.byTopic)),
    section("By thinking level", bucketTable("Score by cognitive level", rep.byLevel)),
    section("By difficulty", bucketTable("Score by difficulty", rep.byDifficulty)),
    section("By question type", bucketTable("Score by question type", rep.byType))
  );
  host.append(grid);

  if (rep.misconceptions.length) {
    const ul = el("ul", "pa-feedback");
    for (const m of rep.misconceptions) { const li = el("li"); ctx.rich(li, m.text); if (m.count > 1) li.append(badge(`×${m.count}`, "warn")); ul.append(li); }
    host.append(section("Mistakes to fix", ul));
  }
  if (rep.revisit.length) {
    const row = el("div", "ph-row");
    for (const id of rep.revisit.slice(0, 8)) {
      const b = el("button", "ph-btn small", `Revise ${id}`, { type: "button" });
      b.addEventListener("click", () => ctx.navigate(lessonRoute(id)));
      row.append(b);
    }
    host.append(section("Revise next (weakest first)", row));
  }
  if (rep.slowQuestions.length) {
    const ul = el("ul");
    for (const s of rep.slowQuestions) ul.append(el("li", "", `${s.id}: ${Math.round(s.spent)} s used, about ${s.estimate} s expected`));
    host.append(section("Questions that took long", ul));
  }
}

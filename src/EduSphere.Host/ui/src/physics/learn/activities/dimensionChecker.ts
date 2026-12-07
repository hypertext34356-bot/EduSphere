import { el, type MountFn } from "../../app/context.js";
import { analyseEquation } from "../../core/dimensions.js";
import { DIMENSION_PRESETS } from "./logic.js";
import { shell } from "./ui.js";

export const mount: MountFn = (host, ctx) => {
  const { controls, stage } = shell(host, "Dimension checker",
    "Type an equation using symbols such as v, u, a, s, t, g, R, H, m, F. An equation can only be right if both sides have the same dimensions.");
  const input = el("input", "ph-input pa-eq", undefined, { type: "text", value: DIMENSION_PRESETS[0].equation, "aria-label": "Equation" });
  const presets = el("div", "pa-presets");
  const result = el("div", "pa-result");
  const note = el("p", "pa-note");
  const run = () => {
    const a = analyseEquation(input.value);
    result.replaceChildren();
    result.className = `pa-result ${a.consistent ? "ok" : "bad"}`;
    result.append(el("strong", "", a.consistent ? "Dimensionally consistent ✓" : "Not consistent ✗"));
    if (a.leftText || a.rightText) result.append(el("div", "", `Left: ${a.leftText || "?"}    Right: ${a.rightText || "—"}`));
    for (const p of a.problems) result.append(el("div", "pa-problem", p));
    if (a.consistent) result.append(el("div", "pa-note", "Consistent does not prove it is correct (numbers like 1/2 are invisible to dimensions) - it only rules out wrong ones."));
    for (const t of a.terms) result.append(el("div", "pa-term", `${t.side} term: ${t.dimension}`));
  };
  DIMENSION_PRESETS.forEach(p => {
    const b = el("button", "ph-btn", p.equation, { type: "button" });
    b.addEventListener("click", () => { input.value = p.equation; note.textContent = p.note; run(); });
    presets.append(b);
  });
  input.addEventListener("input", run);
  controls.append(input, presets);
  stage.append(result, note);
  run();
  return () => host.replaceChildren();
};

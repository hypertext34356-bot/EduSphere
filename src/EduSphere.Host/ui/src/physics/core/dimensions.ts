/**
 * Dimensional analysis (spec lesson P01).
 *
 * A dimension is an exponent vector over [M, L, T, I, Theta]. The parser reads
 * equations such as  "s = u t + 1/2 a t^2"  and reports whether every additive
 * term has the same dimensions - and, when it does not, exactly which terms
 * disagree. It deliberately says nothing about whether an equation is
 * *physically* correct (spec: dimensional consistency is necessary, not
 * sufficient, and cannot fix dimensionless constants).
 */

export type Dim = readonly [number, number, number, number, number];

export const DIMENSIONLESS: Dim = [0, 0, 0, 0, 0];
const dim = (M = 0, L = 0, T = 0, I = 0, Th = 0): Dim => [M, L, T, I, Th];

export const mulDim = (a: Dim, b: Dim): Dim =>
  a.map((v, i) => v + b[i]) as unknown as Dim;
export const divDim = (a: Dim, b: Dim): Dim =>
  a.map((v, i) => v - b[i]) as unknown as Dim;
export const powDim = (a: Dim, p: number): Dim =>
  a.map(v => v * p) as unknown as Dim;
export const sameDim = (a: Dim, b: Dim): boolean =>
  a.every((v, i) => Math.abs(v - b[i]) < 1e-9);

/** Symbols the lessons use. Students may extend this per question. */
export const STANDARD_SYMBOLS: Readonly<Record<string, Dim>> = Object.freeze({
  s: dim(0, 1), x: dim(0, 1), y: dim(0, 1), h: dim(0, 1), H: dim(0, 1), R: dim(0, 1),
  d: dim(0, 1), r: dim(0, 1), l: dim(0, 1),
  t: dim(0, 0, 1), T: dim(0, 0, 1),
  u: dim(0, 1, -1), v: dim(0, 1, -1),
  a: dim(0, 1, -2), g: dim(0, 1, -2),
  m: dim(1), M: dim(1),
  F: dim(1, 1, -2), W: dim(1, 2, -2), E: dim(1, 2, -2), K: dim(1, 2, -2), U: dim(1, 2, -2),
  p: dim(1, 1, -1), P: dim(1, 2, -3),
  rho: dim(1, -3), A: dim(0, 2), theta: DIMENSIONLESS, k: dim(0, 0, -1),
  b: dim(1, 0, -1), C: DIMENSIONLESS
});

const NAMES = ["M", "L", "T", "I", "Θ"];

/** "[M L T^-2]" - plain text form. */
export function formatDim(d: Dim): string {
  const parts = d
    .map((e, i) => (Math.abs(e) < 1e-9 ? "" : e === 1 ? NAMES[i] : `${NAMES[i]}^${trim(e)}`))
    .filter(Boolean);
  return parts.length ? `[${parts.join(" ")}]` : "[1]";
}

/** LaTeX form: [ML T^{-2}] style. */
export function formatDimLatex(d: Dim): string {
  const parts = d
    .map((e, i) => {
      if (Math.abs(e) < 1e-9) return "";
      const name = i === 4 ? "\\Theta" : NAMES[i];
      return e === 1 ? name : `${name}^{${trim(e)}}`;
    })
    .filter(Boolean);
  return parts.length ? `[${parts.join("\\,")}]` : "[1]";
}

const trim = (n: number) => String(Math.round(n * 1000) / 1000);

/** Parses "[M L^2 T^-2]" or "M L^2 T^-2". */
export function parseDimension(text: string): Dim {
  let d = DIMENSIONLESS;
  const body = text.replace(/[\[\]]/g, "").replace(/Θ|theta/gi, "H");
  const re = /([MLTIH])\s*(?:\^\s*\(?\s*(-?\d+(?:\/\d+)?(?:\.\d+)?)\s*\)?)?/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(body))) {
    const idx = "MLTIH".indexOf(m[1]);
    let p = 1;
    if (m[2] !== undefined) {
      p = m[2].includes("/") ? Number(m[2].split("/")[0]) / Number(m[2].split("/")[1]) : Number(m[2]);
    }
    d = d.map((v, i) => (i === idx ? v + p : v)) as unknown as Dim;
  }
  return d;
}

// ---------------------------------------------------------------- parser ----

type Tok =
  | { t: "num"; v: number }
  | { t: "id"; v: string }
  | { t: "op"; v: string };

export class DimensionError extends Error {}

function tokenise(source: string, symbols: Record<string, Dim>): Tok[] {
  const out: Tok[] = [];
  const names = Object.keys(symbols).sort((a, b) => b.length - a.length);
  let i = 0;

  while (i < source.length) {
    const c = source[i];
    if (/\s/.test(c)) { i++; continue; }

    if (/[0-9.]/.test(c)) {
      const m = /^\d*\.?\d+/.exec(source.slice(i));
      if (!m) throw new DimensionError(`Unreadable number near "${source.slice(i, i + 4)}"`);
      out.push({ t: "num", v: Number(m[0]) });
      i += m[0].length;
      continue;
    }

    if (/[A-Za-zΑ-ωθρ]/.test(c)) {
      const m = /^[A-Za-zΑ-ωθρ]+/.exec(source.slice(i))!;
      let word = m[0];
      i += word.length;

      if (word === "sqrt") { out.push({ t: "id", v: "sqrt" }); continue; }

      // "ut" is u*t unless "ut" itself is a known symbol. Greedy, longest first.
      while (word.length) {
        const hit = names.find(n => word.startsWith(n));
        if (!hit) throw new DimensionError(`Unknown symbol "${word[0]}". Add it to the symbol table.`);
        out.push({ t: "id", v: hit });
        word = word.slice(hit.length);
        if (word.length) out.push({ t: "op", v: "*" });
      }
      continue;
    }

    if ("+-*/^()=".includes(c)) { out.push({ t: "op", v: c }); i++; continue; }
    if (c === "·" || c === "×") { out.push({ t: "op", v: "*" }); i++; continue; }
    throw new DimensionError(`Unexpected character "${c}"`);
  }
  return out;
}

class Parser {
  private p = 0;
  /** Dimensions of the top-level additive terms, for error reporting. */
  readonly topTerms: Dim[] = [];
  readonly problems: string[] = [];

  constructor(private toks: Tok[], private symbols: Record<string, Dim>) {}

  parse(): Dim {
    const d = this.sum(true);
    if (this.p < this.toks.length) throw new DimensionError("Unexpected symbol after the expression");
    return d;
  }

  private peek(): Tok | undefined { return this.toks[this.p]; }
  private isOp(v: string): boolean { const k = this.peek(); return !!k && k.t === "op" && k.v === v; }

  private sum(top: boolean): Dim {
    // A leading sign does not change dimensions.
    if (this.isOp("-") || this.isOp("+")) this.p++;

    // The result keeps the left-most term's dimension; any mismatch is
    // recorded as a problem so the caller can explain it.
    const first = this.product();
    const terms = [first];
    while (this.isOp("+") || this.isOp("-")) {
      this.p++;
      const next = this.product();
      terms.push(next);
      if (!sameDim(first, next)) {
        this.problems.push(
          `Cannot add or subtract ${formatDim(first)} and ${formatDim(next)}.`);
      }
    }
    if (top) this.topTerms.push(...terms);
    return first;
  }

  private product(): Dim {
    let d = this.unary();
    for (;;) {
      if (this.isOp("*")) { this.p++; d = mulDim(d, this.unary()); }
      else if (this.isOp("/")) { this.p++; d = divDim(d, this.unary()); }
      else {
        const k = this.peek();
        const startsFactor = k && (k.t === "num" || k.t === "id" || (k.t === "op" && k.v === "("));
        if (!startsFactor) return d;
        d = mulDim(d, this.unary()); // implicit multiplication
      }
    }
  }

  private unary(): Dim {
    if (this.isOp("-") || this.isOp("+")) { this.p++; return this.unary(); }
    return this.power();
  }

  private power(): Dim {
    const base = this.primary();
    if (!this.isOp("^")) return base;
    this.p++;

    // Exponent: a number, -number, or (number/number); must be dimensionless.
    let sign = 1;
    if (this.isOp("-")) { this.p++; sign = -1; }
    let exponent: number;

    if (this.isOp("(")) {
      this.p++;
      const e = this.signedNumber();
      let value = e;
      if (this.isOp("/")) { this.p++; value = e / this.signedNumber(); }
      if (!this.isOp(")")) throw new DimensionError("Missing ) in an exponent");
      this.p++;
      exponent = value;
    } else {
      const k = this.peek();
      if (!k || k.t !== "num") throw new DimensionError("An exponent must be a plain number (it has to be dimensionless).");
      this.p++;
      exponent = k.v;
    }
    return powDim(base, sign * exponent);
  }

  private signedNumber(): number {
    let s = 1;
    if (this.isOp("-")) { this.p++; s = -1; }
    const k = this.peek();
    if (!k || k.t !== "num") throw new DimensionError("Expected a number in the exponent");
    this.p++;
    return s * k.v;
  }

  private primary(): Dim {
    const k = this.peek();
    if (!k) throw new DimensionError("The expression ends too early");
    this.p++;

    if (k.t === "num") return DIMENSIONLESS;

    if (k.t === "id") {
      if (k.v === "sqrt") {
        if (!this.isOp("(")) throw new DimensionError("sqrt needs brackets: sqrt( ... )");
        this.p++;
        const inner = this.nestedSum();
        if (!this.isOp(")")) throw new DimensionError("Missing )");
        this.p++;
        return powDim(inner, 0.5);
      }
      const d = this.symbols[k.v];
      if (!d) throw new DimensionError(`Unknown symbol "${k.v}"`);
      return d;
    }

    if (k.v === "(") {
      const inner = this.nestedSum();
      if (!this.isOp(")")) throw new DimensionError("Missing )");
      this.p++;
      return inner;
    }

    throw new DimensionError(`Unexpected "${k.v}"`);
  }

  private nestedSum(): Dim {
    const d = this.sum(false);
    return d;
  }
}

export interface DimensionAnalysis {
  /** True when both sides match AND every sum is internally consistent. */
  consistent: boolean;
  left: Dim | null;
  right: Dim | null;
  leftText: string;
  rightText: string;
  /** Plain-language reasons, empty when consistent. */
  problems: string[];
  /** Dimension of each top-level additive term (left side then right side). */
  terms: { side: "left" | "right"; dimension: string }[];
}

/** Analyses "lhs = rhs" (or a single expression). */
export function analyseEquation(
  equation: string,
  extraSymbols: Record<string, Dim> = {}
): DimensionAnalysis {
  const symbols = { ...STANDARD_SYMBOLS, ...extraSymbols };
  const sides = equation.split("=");
  const result: DimensionAnalysis = {
    consistent: false, left: null, right: null, leftText: "", rightText: "", problems: [], terms: []
  };

  if (sides.length > 2) {
    result.problems.push("Use a single = sign.");
    return result;
  }

  try {
    const left = new Parser(tokenise(sides[0], symbols), symbols);
    result.left = left.parse();
    result.leftText = formatDim(result.left);
    result.problems.push(...left.problems);
    left.topTerms.forEach(d => result.terms.push({ side: "left", dimension: formatDim(d) }));

    if (sides.length === 2) {
      const right = new Parser(tokenise(sides[1], symbols), symbols);
      result.right = right.parse();
      result.rightText = formatDim(result.right);
      result.problems.push(...right.problems);
      right.topTerms.forEach(d => result.terms.push({ side: "right", dimension: formatDim(d) }));

      if (!sameDim(result.left, result.right)) {
        result.problems.push(
          `The left side is ${result.leftText} but the right side is ${result.rightText}.`);
      }
    }
  } catch (e) {
    result.problems.push(e instanceof Error ? e.message : String(e));
    return result;
  }

  result.consistent = result.problems.length === 0;
  return result;
}

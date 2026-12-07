/**
 * Significant figures (spec lesson P01) - the rules taught in class,
 * implemented exactly so the answer checker and the lessons agree.
 */

/** Rounds a number to n significant figures (n >= 1). */
export function roundSig(value: number, n: number): number {
  if (!Number.isFinite(value) || value === 0) return value;
  return Number(value.toPrecision(Math.max(1, Math.min(21, n))));
}

/**
 * Formats to n significant figures keeping trailing zeros (5.10, not 5.1),
 * because trailing zeros after a decimal point are significant.
 * Very large or small values use scientific notation: "1.20e+4".
 */
export function formatSig(value: number, n: number): string {
  if (!Number.isFinite(value)) return String(value);
  if (value === 0) return n > 1 ? "0." + "0".repeat(n - 1) : "0";
  const text = value.toPrecision(Math.max(1, Math.min(21, n)));
  return text;
}

/** LaTeX version: 1.20 \times 10^{4} for exponent forms. */
export function formatSigLatex(value: number, n: number): string {
  const text = formatSig(value, n);
  const m = /^(-?[\d.]+)e([+-]\d+)$/.exec(text);
  if (!m) return text;
  return `${m[1]}\\times10^{${Number(m[2])}}`;
}

/** Number of decimal places written in a numeric string. */
export function decimalPlaces(text: string): number {
  const t = text.trim().toLowerCase().replace(/e[+-]?\d+$/, "");
  const i = t.indexOf(".");
  return i < 0 ? 0 : t.length - i - 1;
}

/**
 * Counts significant figures in a measured value written as text, using the
 * five rules in lesson P01:
 *  1 non-zero digits count        2 zeros between non-zero digits count
 *  3 leading zeros do not count   4 trailing zeros after a decimal point count
 *  (trailing zeros of a whole number without a decimal point are ambiguous and
 *   are treated as NOT significant, the usual classroom convention).
 */
export function countSigFigs(text: string): number {
  let t = text.trim().toLowerCase().replace(/^[+-]/, "");
  t = t.replace(/e[+-]?\d+$/, "").replace(/[×x]\s*10.*$/, "");
  if (!/^\d*\.?\d*$/.test(t) || !/\d/.test(t)) return 0;

  const hasPoint = t.includes(".");
  const digits = t.replace(".", "");
  const firstNonZero = digits.search(/[1-9]/);
  if (firstNonZero < 0) return hasPoint ? Math.max(1, digits.length - 1) : 1; // "0.00" -> 1+ ; "0" -> 1

  let significant = digits.slice(firstNonZero);
  if (!hasPoint) significant = significant.replace(/0+$/, "");
  return Math.max(1, significant.length);
}

/** Multiplication / division: limited by the fewest significant figures. */
export function productSigFigs(measured: string[]): number {
  const counts = measured.map(countSigFigs).filter(c => c > 0);
  return counts.length ? Math.min(...counts) : 0;
}

/** Addition / subtraction: limited by the fewest decimal places. */
export function sumDecimalPlaces(measured: string[]): number {
  return measured.length ? Math.min(...measured.map(decimalPlaces)) : 0;
}

/** True if two values agree once both are rounded to n significant figures. */
export function agreeToSigFigs(a: number, b: number, n: number): boolean {
  return roundSig(a, n) === roundSig(b, n);
}

/** Relative error in percent, safe near zero (spec section 64). */
export function relativeErrorPercent(measured: number, exact: number, floor = 1e-12): number {
  return (Math.abs(measured - exact) / Math.max(Math.abs(exact), floor)) * 100;
}

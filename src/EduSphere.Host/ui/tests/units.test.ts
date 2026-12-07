import { test } from "node:test";
import assert from "node:assert/strict";

import { analyseEquation, formatDim, parseDimension, sameDim } from "../src/physics/core/dimensions.js";
import {
  countSigFigs, decimalPlaces, formatSig, productSigFigs, roundSig, sumDecimalPlaces
} from "../src/physics/core/sigfig.js";
import { directionDegrees, relativeVelocity, resolve, sum } from "../src/physics/core/vector.js";

// ---------------------------------------------------- dimensions (P01) -----

test("dimensional formulae from lesson P01", () => {
  assert.equal(formatDim(parseDimension("[L T^-1]")), "[L T^-1]");
  assert.ok(sameDim(parseDimension("M L T^-2"), parseDimension("[M L T^-2]")));
  assert.ok(sameDim(parseDimension("[M L^2 T^-2]"), parseDimension("M L^2 T^-2")));
});

test("s = ut + 1/2 at^2 is dimensionally consistent", () => {
  const r = analyseEquation("s = u t + 1/2 a t^2");
  assert.equal(r.consistent, true, r.problems.join());
  assert.equal(r.leftText, "[L]");
});

test("implicit multiplication is understood: s = ut + 1/2at^2", () => {
  assert.equal(analyseEquation("s = ut + 1/2 at^2").consistent, true);
  assert.equal(analyseEquation("v^2 = u^2 + 2as").consistent, true);
  assert.equal(analyseEquation("T = 2 u sin theta / g".replace("sin ", "")).consistent, true);
  assert.equal(analyseEquation("R = u^2 / g").consistent, true);
  assert.equal(analyseEquation("t = sqrt(2h/g)").consistent, true);
  assert.equal(analyseEquation("E = 1/2 m v^2").consistent, true);
  assert.equal(analyseEquation("F = m a").consistent, true);
});

test("inconsistent equations are caught, with the reason", () => {
  const bad = analyseEquation("s = u t + 1/2 a t");
  assert.equal(bad.consistent, false);
  assert.ok(bad.problems.some(p => p.includes("[L]") && p.includes("[L T^-1]")), bad.problems.join());

  const bad2 = analyseEquation("v = u + a t^2");
  assert.equal(bad2.consistent, false);
  assert.ok(bad2.problems.length > 0);

  assert.equal(analyseEquation("H = u^2 / g^2").consistent, false);
});

test("dimensional consistency does not prove an equation correct (spec limitation)", () => {
  // Same dimensions, wrong physics: the checker rightly cannot tell.
  assert.equal(analyseEquation("s = 3 u t + 7 a t^2").consistent, true);
});

test("unknown symbols and malformed input are reported, not thrown", () => {
  assert.equal(analyseEquation("q = u t").consistent, false);
  assert.equal(analyseEquation("s = ((u t").consistent, false);
  assert.equal(analyseEquation("s = u t = 5").consistent, false);
});

// ------------------------------------------------- significant figures -----

test("significant figure rules (P01 rules 1-5)", () => {
  assert.equal(countSigFigs("4.56"), 3);
  assert.equal(countSigFigs("1002"), 4, "zeros between non-zero digits count");
  assert.equal(countSigFigs("0.0045"), 2, "leading zeros do not count");
  assert.equal(countSigFigs("2.300"), 4, "trailing zeros after a decimal point count");
  assert.equal(countSigFigs("5.10"), 3);
  assert.equal(countSigFigs("1500"), 2, "trailing zeros in a whole number are ambiguous: not counted");
  assert.equal(countSigFigs("1.50e3"), 3);
});

test("multiplication/division use fewest sig figs; addition uses fewest decimal places", () => {
  assert.equal(productSigFigs(["2.0", "3.456", "10.00"]), 2);
  assert.equal(sumDecimalPlaces(["12.11", "0.3", "7.456"]), 1);
  assert.equal(decimalPlaces("7.456"), 3);
});

test("rounding and formatting keep trailing zeros", () => {
  assert.equal(formatSig(5.102040816, 3), "5.10");
  assert.equal(formatSig(2.0408163, 3), "2.04");
  assert.equal(roundSig(35.3454, 4), 35.35);
  assert.equal(formatSig(35.3454, 4), "35.35");
});

// ------------------------------------------------------------ vectors ------

test("components of u = 20 m/s at 30 deg (spec example in section 16)", () => {
  const c = resolve(20, 30);
  assert.equal(c.x.toFixed(2), "17.32");
  assert.equal(c.y.toFixed(2), "10.00");
});

test("direction uses atan2, so every quadrant is right", () => {
  assert.equal(directionDegrees({ x: 1, y: 1 }), 45);
  assert.equal(directionDegrees({ x: -1, y: 1 }), 135);
  assert.equal(directionDegrees({ x: -1, y: -1 }), -135);
  assert.equal(directionDegrees({ x: 1, y: -1 }), -45);
  assert.equal(directionDegrees({ x: 0, y: -2 }), -90);
});

test("vector sum and relative velocity", () => {
  const r = sum({ x: 3, y: 0 }, { x: 0, y: 4 });
  assert.equal(r.magnitude, 5);
  assert.deepEqual(relativeVelocity({ x: 30, y: 0 }, { x: 20, y: 0 }), { x: 10, y: 0 });
  assert.deepEqual(relativeVelocity({ x: 30, y: 0 }, { x: -20, y: 0 }), { x: 50, y: 0 });
});

test("resolving at 90 degrees leaves no floating-point dust", () => {
  assert.equal(resolve(10, 90).x, 0);
  assert.equal(Object.is(resolve(10, 180).y, -0), false);
});

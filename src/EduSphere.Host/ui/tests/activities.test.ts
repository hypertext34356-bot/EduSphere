import test from "node:test";
import assert from "node:assert/strict";
import {
  areaUnderV, ffApexHeight, ffApexTime, ffHeight, ffLandingTime, ffVelocity, headingToCrossStraight, journeyStats, JOURNEYS,
  m2dLandingTime, m2dPosition, riverCrossing, sampleSegments, slopeOfV, uaAverageVelocityPosition, uaPosition,
  uaVelocitySquaredCheck, vaKind, vaStopTime, vectorLabResult
} from "../src/physics/learn/activities/logic.js";

const close = (a: number, b: number, e = 1e-6) => assert.ok(Math.abs(a - b) <= e, `${a} vs ${b}`);

test("journeys: distance vs displacement", () => {
  const s = journeyStats(JOURNEYS[0].points, JOURNEYS[0].time);
  close(s.distance, 600); close(s.displacementMagnitude, 0); close(s.averageSpeed!, 1.25); close(s.averageVelocityMagnitude!, 0);
  const r = journeyStats(JOURNEYS[1].points, 1200);
  close(r.distance, 7000); close(r.displacementMagnitude, 5000); close(r.averageVelocityMagnitude!, 5000 / 1200);
  for (const j of JOURNEYS) assert.ok(journeyStats(j.points).distance >= journeyStats(j.points).displacementMagnitude);
});

test("vector lab: 3-4-5 style resultant", () => {
  const r = vectorLabResult({ magnitude: 3, angleDeg: 0 }, { magnitude: 4, angleDeg: 90 });
  close(r.magnitude, 5); close(r.directionDeg, (Math.atan2(4, 3) * 180) / Math.PI);
});

test("uniform acceleration equations agree", () => {
  const p = { u: 2, a: 1.5 };
  close(uaPosition(p, 5), uaAverageVelocityPosition(p, 5));
  const c = uaVelocitySquaredCheck(p, 5); close(c.lhs, c.rhs);
});

test("velocity-acceleration classification", () => {
  assert.equal(vaKind(3, 2), "speeding up"); assert.equal(vaKind(-3, -2), "speeding up");
  assert.equal(vaKind(3, -2), "slowing down"); assert.equal(vaKind(0, 2), "speeding up");
  assert.equal(vaKind(4, 0), "constant velocity"); assert.equal(vaKind(0, 0), "at rest");
  close(vaStopTime({ u: 4, a: -2 })!, 2); assert.equal(vaStopTime({ u: 4, a: 2 }), null);
});

test("free fall", () => {
  const p = { h0: 0, v0: 19.6, g: 9.8 };
  close(ffApexTime(p), 2); close(ffApexHeight(p), 19.6); close(ffLandingTime(p)!, 4); close(ffVelocity(p, 4), -19.6);
  close(ffHeight({ h0: 45, v0: 0, g: 10 }, 3), 0); close(ffLandingTime({ h0: 45, v0: 0, g: 10 })!, 3);
  assert.equal(ffLandingTime({ h0: 0, v0: 5, g: 0 }), null);
});

test("graph lab: area equals displacement and slope equals a", () => {
  const pts = sampleSegments([{ duration: 4, acceleration: 2 }, { duration: 4, acceleration: -2 }], 0);
  close(areaUnderV(pts, 0, 8), pts[pts.length - 1].s, 1e-6);
  close(slopeOfV(pts, 0, 4), 2); close(slopeOfV(pts, 4, 8), -2);
  close(areaUnderV(pts, 0, 4), 16);
});

test("relative velocity: river crossing", () => {
  const r = riverCrossing({ boatSpeed: 4, riverSpeed: 3, width: 100, headingDeg: 90 });
  close(r.time, 25); close(r.drift, 75); close(r.groundSpeed, 5);
  const h = headingToCrossStraight(5, 3)!;
  const s = riverCrossing({ boatSpeed: 5, riverSpeed: 3, width: 80, headingDeg: h });
  close(s.drift, 0, 1e-9); close(s.ground.y, 4);
  assert.equal(headingToCrossStraight(2, 3), null);
});

test("2-D motion: components are independent", () => {
  const m = { x0: 0, y0: 20, vx: 6, vy0: 0, g: 10 };
  const t = m2dLandingTime(m)!; close(t, 2);
  close(m2dPosition(m, t).x, 12); close(m2dPosition(m, t).y, 0, 1e-9);
  close(m2dLandingTime({ ...m, vx: 0 })!, t); // same fall time with no horizontal speed
});

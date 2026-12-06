import type { Point } from "./types.js";

function distanceToSegment(p: Point, a: Point, b: Point): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const lengthSquared = dx * dx + dy * dy;

  if (lengthSquared === 0) return Math.hypot(p[0] - a[0], p[1] - a[1]);

  const t = Math.max(0, Math.min(1,
    ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / lengthSquared));

  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}

/** Ramer-Douglas-Peucker: drops points that lie within epsilon of the line. */
export function simplify(points: Point[], epsilon: number): Point[] {
  if (points.length < 3) return points.slice();

  const keep = new Uint8Array(points.length);
  keep[0] = 1;
  keep[points.length - 1] = 1;

  const stack: [number, number][] = [[0, points.length - 1]];

  while (stack.length > 0) {
    const [first, last] = stack.pop()!;
    let worst = -1;
    let index = -1;

    for (let i = first + 1; i < last; i++) {
      const distance = distanceToSegment(points[i], points[first], points[last]);

      if (distance > worst) {
        worst = distance;
        index = i;
      }
    }

    if (worst > epsilon) {
      keep[index] = 1;
      stack.push([first, index], [index, last]);
    }
  }

  return points.filter((_, i) => keep[i] === 1);
}

/** Reduces an outline to at most `max` points, keeping its shape. */
export function fitOutline(points: Point[], max: number): Point[] {
  let epsilon = 1;
  let result = points;

  while (result.length > max && epsilon < 500) {
    epsilon *= 1.5;
    result = simplify(points, epsilon);
  }

  if (result.length > max) {
    const source = result;
    const step = source.length / max;
    result = Array.from({ length: max }, (_, i) => source[Math.floor(i * step)]);
  }

  return result;
}

import type { Mat, Point } from "./types.js";

export const translation = (dx: number, dy: number): Mat => [1, 0, 0, 1, dx, dy];

export function scaling(factor: number, [px, py]: Point): Mat {
  return [factor, 0, 0, factor, px - factor * px, py - factor * py];
}

/** Positive angles turn +X towards +Y, the same as the server. */
export function rotation(radians: number, [px, py]: Point): Mat {
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);

  return [
    cos, sin, -sin, cos,
    px - cos * px + sin * py,
    py - sin * px - cos * py
  ];
}

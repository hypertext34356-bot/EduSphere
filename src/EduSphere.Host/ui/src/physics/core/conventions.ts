/**
 * Spec section 15: "Coordinate conventions must be explicit metadata, not
 * hidden assumptions in the rendering code."
 *
 * Everything that draws, labels or evaluates a quantity reads this object.
 */

import type { Vector2 } from "./types.js";

export interface CoordinateConvention {
  readonly id: "projectile-2d-launch-origin";
  readonly version: string;
  readonly plane: "vertical XY plane";
  readonly origin: "launch point";
  readonly positiveX: "horizontal, forward";
  readonly positiveY: "vertically upward";
  readonly initialX: 0;
  readonly initialY: 0;
  /** Acceleration components of the ideal projectile, as functions of g. */
  readonly horizontalAcceleration: "a_x = 0";
  readonly verticalAcceleration: "a_y = -g";
  /** Angles are measured counter-clockwise from +X. */
  readonly angleReference: "counter-clockwise from +X";
  readonly notes: readonly string[];
}

export const PROJECTILE_CONVENTION: CoordinateConvention = Object.freeze({
  id: "projectile-2d-launch-origin",
  version: "2.0",
  plane: "vertical XY plane",
  origin: "launch point",
  positiveX: "horizontal, forward",
  positiveY: "vertically upward",
  initialX: 0,
  initialY: 0,
  horizontalAcceleration: "a_x = 0",
  verticalAcceleration: "a_y = -g",
  angleReference: "counter-clockwise from +X",
  notes: Object.freeze([
    "The solver stores world coordinates with the ground at y = 0.",
    "Lessons and formulas are written with the launch point as origin; use toLaunchOrigin() to display them that way.",
    "For an elevated launch y0 = h0 when the ground is the reference level.",
    "Rendering depth (the third axis) carries no physical meaning."
  ])
});

/** Which reference the user interface shows coordinates in. */
export type OriginMode = "launch" | "ground";

/** Converts a world position to the displayed position for the chosen origin. */
export function toDisplayPosition(
  world: Vector2,
  launch: Vector2,
  mode: OriginMode
): Vector2 {
  return mode === "launch"
    ? { x: world.x - launch.x, y: world.y - launch.y }
    : { x: world.x, y: world.y };
}

export const ORIGIN_LABEL: Record<OriginMode, string> = {
  launch: "origin at the launch point (lesson convention)",
  ground: "origin on the ground"
};

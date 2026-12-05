import type { BoardTheme, Pen } from "./types.js";

// ---- Board colours (same order as the SmartBoard Theme dialog: 4 rows of 6) ----

export const BOARD_COLOURS: { name: string; hex: string }[] = [
  { name: "Light grey", hex: "#f0f0f0" }, { name: "Ice", hex: "#e8f3f7" },
  { name: "Mist green", hex: "#cfe6dc" }, { name: "Grey", hex: "#7f8285" },
  { name: "Charcoal", hex: "#2b2b2b" },   { name: "Black", hex: "#000000" },

  { name: "Sky blue", hex: "#8ab4e8" },   { name: "Mint", hex: "#6dcfaa" },
  { name: "Light green", hex: "#97d070" },{ name: "Sand", hex: "#e1b274" },
  { name: "Pink", hex: "#f48b9c" },       { name: "Lavender", hex: "#b79cef" },

  { name: "Blue", hex: "#2a7bd0" },       { name: "Teal", hex: "#1f8a64" },
  { name: "Green", hex: "#4a9a1f" },      { name: "Orange", hex: "#c2741c" },
  { name: "Red", hex: "#c94448" },        { name: "Purple", hex: "#6a43ac" },

  { name: "Midnight", hex: "#1b1f2a" },   { name: "Forest", hex: "#0d241c" },
  { name: "Olive", hex: "#22321a" },      { name: "Brown", hex: "#3a2a16" },
  { name: "Maroon", hex: "#451319" },     { name: "Indigo", hex: "#231b47" }
];

export const DEFAULT_BOARD_COLOUR = BOARD_COLOURS[0].hex; // "#0d241c" = dark green

/** Picks dark or light ink by the colour's brightness (WCAG luminance). */
export function themeFor(hex: string): BoardTheme {
  const [r, g, b] = [1, 3, 5]
    .map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));

  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;

  return luminance > 0.179
    ? { colour: hex, ink: "#1b1b1b", grid: "rgba(0,0,0,0.12)", axis: "rgba(0,0,0,0.55)", label: "#444444" }
    : { colour: hex, ink: "#f5f5f5", grid: "rgba(255,255,255,0.16)", axis: "rgba(255,255,255,0.62)", label: "#e6e6e6" };
}

// ---- Pens ----

export interface PenColour {
  name: string;
  hex: string | null; // null = automatic
}

// The most used pens live in the dock. "Auto" is black on light boards and
// white on dark boards, so it never disappears when the background changes.
export const DOCK_PENS: PenColour[] = [
  { name: "Auto", hex: null },
  { name: "Red", hex: "#ef4444" },
  { name: "Blue", hex: "#3b82f6" }
];

// The rest live in the More panel. Mid-bright shades, so they read on both
// light and dark boards.
export const MORE_PENS: PenColour[] = [
  { name: "Green", hex: "#22c55e" },
  { name: "Orange", hex: "#f97316" },
  { name: "Yellow", hex: "#facc15" },
  { name: "Purple", hex: "#a855f7" },
  { name: "Pink", hex: "#ec4899" },
  { name: "Teal", hex: "#14b8a6" },
  { name: "Brown", hex: "#a16207" },
  { name: "Grey", hex: "#9ca3af" }
];

export const THICKNESSES: { name: string; width: number }[] = [
  { name: "Fine", width: 2 },
  { name: "Medium", width: 4 },
  { name: "Thick", width: 8 },
  { name: "Marker", width: 14 },
  { name: "Broad", width: 24 }
];

export const DEFAULT_PEN: Pen = { colour: null, width: 4 };

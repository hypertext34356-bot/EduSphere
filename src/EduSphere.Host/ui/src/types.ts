export type Point = [number, number];
export type Tool = "select" | "pen" | "eraser";

export interface BoardObject {
  type: "stroke" | "line" | "circle" | "polygon" | "text" | "graph";
  id: string;
  transform: number[];
  colour?: string;    // "#rrggbb"; missing means "automatic" (follows the board)
  thickness?: number; // line width for lines, circles and polygons
  expression?: string;
  unit?: number;
  range?: number;
  points?: number[];
  width?: number;     // strokes keep their own width
  height?: number;
  x?: number;
  y?: number;
  radius?: number;
  text?: string;
}

export interface Layer {
  id: string;
  name: string;
  isVisible: boolean;
  objects: BoardObject[];
}

export interface Page {
  id: string;
  name: string;
  layers: Layer[];
}

export interface SelectionFrame {
  cx: number;
  cy: number;
  width: number;
  height: number;
  angle: number; // degrees, 0 up to (not including) 360
}

/** A stroke cut by the selection edge: its parts, in board coordinates. */
export interface PartialPreview {
  objectId: string;
  inside: number[][];
  outside: number[][];
}

export interface SelectionInfo {
  version: number;
  count: number;
  frame: SelectionFrame;
  scaleMin: number;
  scaleMax: number;
  wholeIds: string[];
  partial: PartialPreview[];
}

export interface State {
  canUndo: boolean;
  canRedo: boolean;
  selectedId: string | null;
  activePageId: string;
  lesson: { pages: Page[] };
  graphs: Record<string, number[][]>;
  selection: SelectionInfo | null;
  limits: { maxOutlinePoints: number };
}

export type SelectMode = "tap" | "rectangle" | "lasso";

/** Canvas order: x' = a*x + c*y + e, y' = b*x + d*y + f. */
export type Mat = [number, number, number, number, number, number];

export type SelectionGesture =
  | { kind: "marquee"; mode: "rectangle" | "lasso"; points: Point[] }
  | { kind: "move"; start: Point; dx: number; dy: number }
  | { kind: "scale"; start: Point; pivot: Point; factor: number }
  | { kind: "rotate"; centre: Point; last: number; total: number; degrees: number; baseAngle: number };

export interface Reply {
  ok: boolean;
  result: State | null;
  error: string | null;
}

export interface Target {
  pageId: string;
  layerId: string;
}

export interface BoardTheme {
  colour: string; // board colour
  ink: string;    // automatic pen and text colour
  grid: string;   // graph grid lines
  axis: string;   // graph axes
  label: string;  // graph numbers
}

/** colour null = automatic: black on light boards, white on dark ones. */
export interface Pen {
  colour: string | null;
  width: number;
}

/** A stroke that is drawn on screen but not yet confirmed by the server. */
export interface PendingStroke {
  points: Point[];
  colour: string | null;
  width: number;
}

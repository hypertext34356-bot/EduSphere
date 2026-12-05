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

export interface State {
  canUndo: boolean;
  canRedo: boolean;
  selectedId: string | null;
  activePageId: string;
  lesson: { pages: Page[] };
  graphs: Record<string, number[][]>;
}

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

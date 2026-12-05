import { DEFAULT_BOARD_COLOUR, DEFAULT_PEN, themeFor } from "./palette.js";
import type {
  BoardTheme, PendingStroke, Pen, Point, State, Tool
} from "./types.js";

/** Everything the screen needs to remember, in one place. */
export interface Store {
  state: State | null;
  tool: Tool;
  gesture: Tool;
  activePointer: number | null;
  current: Point[];
  pending: PendingStroke[];
  selectedId: string | null;
  activeLayerId: string | null;
  selection: Promise<string | null>;
  dragStart: Point;
  offset: Point;
  gestureBusy: boolean;
  board: BoardTheme;
  pen: Pen;        // what the teacher has chosen
  gesturePen: Pen; // the pen as it was when the current stroke began
}

export const store: Store = {
  state: null,
  tool: "pen",
  gesture: "pen",
  activePointer: null,
  current: [],
  pending: [],
  selectedId: null,
  activeLayerId: null,
  selection: Promise.resolve(null),
  dragStart: [0, 0],
  offset: [0, 0],
  gestureBusy: false,
  board: themeFor(DEFAULT_BOARD_COLOUR),
  pen: { ...DEFAULT_PEN },
  gesturePen: { ...DEFAULT_PEN }
};

/** True while a stroke is being drawn or saved. Page and layer changes wait. */
export function isBusy(): boolean {
  return store.activePointer !== null ||
    store.gestureBusy ||
    store.pending.length > 0;
}

import type { MountFn } from "../../app/context.js";

export interface ActivityInfo {
  id: string;
  title: string;
  summary: string;
  /** Prerequisite lessons that use it. */
  lessons: string[];
  load: () => Promise<{ mount: MountFn }>;
}

/** Interactive prerequisite activities; lessons reference them by id. */
export const ACTIVITIES: Record<string, ActivityInfo> = {};
const add = (a: ActivityInfo) => { ACTIVITIES[a.id] = a; };

add({ id: "dimension-checker", title: "Dimension checker", summary: "Test an equation for dimensional consistency.", lessons: ["P01"], load: () => import("./dimensionChecker.js") });
add({ id: "vector-lab", title: "Vector lab", summary: "Resolve and add vectors with components.", lessons: ["P02", "P09"], load: () => import("./vectorLab.js") });
add({ id: "path-explorer", title: "Path explorer", summary: "Draw a path: distance versus displacement.", lessons: ["P03"], load: () => import("./pathExplorer.js") });
add({ id: "journeys", title: "Journeys", summary: "Average speed versus average velocity.", lessons: ["P04"], load: () => import("./journeys.js") });
add({ id: "va-lab", title: "Velocity and acceleration", summary: "Speeding up, slowing down and the signs of v and a.", lessons: ["P05"], load: () => import("./vaLab.js") });
add({ id: "uniform-accel", title: "Equations of motion", summary: "Link v–t area and slope to the equations of motion.", lessons: ["P07"], load: () => import("./uniformAccel.js") });
add({ id: "graph-lab", title: "Motion graphs", summary: "a–t, v–t and s–t graphs built together.", lessons: ["P06"], load: () => import("./graphLab.js") });
add({ id: "free-fall-lab", title: "Free fall", summary: "Vertical motion under gravity on different planets.", lessons: ["P08"], load: () => import("./freeFallLab.js") });
add({ id: "relative-velocity-lab", title: "Boat in a river", summary: "Relative velocity by vector addition.", lessons: ["P10"], load: () => import("./relativeVelocityLab.js") });
add({ id: "motion-2d-lab", title: "Two motions at once", summary: "Independent horizontal and vertical motion.", lessons: ["P11", "P12"], load: () => import("./motion2dLab.js") });

/** Mounts an activity by id; shows a friendly message for unknown ids. */
export const mountActivity: (id: string) => Promise<MountFn> = async id => {
  const info = ACTIVITIES[id];
  if (!info) {
    return host => { host.textContent = `Activity "${id}" is not available.`; return () => host.replaceChildren(); };
  }
  return (await info.load()).mount;
};

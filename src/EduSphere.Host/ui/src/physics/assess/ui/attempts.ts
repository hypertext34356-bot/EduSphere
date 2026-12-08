import type { KeyValueStore } from "../../app/context.js";
import type { ExamSession, TeacherReview } from "../engine/index.js";

/** A finished (submitted) paper kept in the browser so a teacher can review it. */
export interface Attempt {
  id: string;
  title: string;
  createdAt: number;
  session: ExamSession;
  reviews: TeacherReview[];
  student?: string;
}

const PREFIX = "assess.attempt.";

export function listAttempts(store: KeyValueStore): Attempt[] {
  return store.keys(PREFIX)
    .map(k => store.get<Attempt | null>(k, null))
    .filter((a): a is Attempt => !!a && !!a.session)
    .sort((a, b) => b.createdAt - a.createdAt);
}

export const getAttempt = (store: KeyValueStore, id: string): Attempt | null => store.get<Attempt | null>(PREFIX + id, null);
export const saveAttempt = (store: KeyValueStore, a: Attempt): void => store.set(PREFIX + a.id, a);
export const deleteAttempt = (store: KeyValueStore, id: string): void => store.remove(PREFIX + id);

import { statusText } from "./dom.js";
import { store } from "./store.js";
import type { Reply } from "./types.js";

// A hung request would block every later message, so give up after a while.
const REQUEST_TIMEOUT_MS = 15_000;

let nextId = 1;
let queue: Promise<unknown> = Promise.resolve();

/** Messages are sent one at a time so they arrive in order. */
export function send(type: string, payload?: unknown): Promise<boolean> {
  const result = queue.then(async () => {
    try {
      const response = await fetch("/api/message", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: nextId++, type, payload }),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
      });

      const reply: Reply = await response.json();

      if (!reply.ok) {
        statusText.textContent = reply.error ?? "Something went wrong";
        return false;
      }

      store.state = reply.result;
      statusText.textContent = "";
      return true;
    } catch {
      statusText.textContent = "Cannot reach the EduSphere server";
      return false;
    }
  });

  queue = result;
  return result;
}

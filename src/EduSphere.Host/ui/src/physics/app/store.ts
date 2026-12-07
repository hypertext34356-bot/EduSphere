import type { KeyValueStore } from "./context.js";

const PREFIX = "edusphere.physics.v1:";

/** localStorage when available; otherwise an in-memory map (private mode, blocked storage). */
export function createStore(): KeyValueStore {
  const memory = new Map<string, string>();

  const storage: Pick<Storage, "getItem" | "setItem" | "removeItem" | "key" | "length"> | null = (() => {
    try {
      const probe = "__probe__";
      window.localStorage.setItem(probe, "1");
      window.localStorage.removeItem(probe);
      return window.localStorage;
    } catch {
      return null;
    }
  })();

  const read = (k: string): string | null => (storage ? storage.getItem(PREFIX + k) : memory.get(k) ?? null);

  return {
    get<T>(key: string, fallback: T): T {
      try {
        const raw = read(key);
        return raw === null ? fallback : (JSON.parse(raw) as T);
      } catch {
        return fallback;
      }
    },
    set<T>(key: string, value: T): void {
      const raw = JSON.stringify(value);
      try {
        if (storage) storage.setItem(PREFIX + key, raw);
        else memory.set(key, raw);
      } catch {
        memory.set(key, raw); // quota exceeded: keep working for this session
      }
    },
    remove(key: string): void {
      try { storage?.removeItem(PREFIX + key); } catch { /* ignore */ }
      memory.delete(key);
    },
    keys(prefix = ""): string[] {
      const out = new Set<string>();
      if (storage) {
        for (let i = 0; i < storage.length; i++) {
          const k = storage.key(i);
          if (k && k.startsWith(PREFIX + prefix)) out.add(k.slice(PREFIX.length));
        }
      }
      for (const k of memory.keys()) if (k.startsWith(prefix)) out.add(k);
      return [...out];
    }
  };
}

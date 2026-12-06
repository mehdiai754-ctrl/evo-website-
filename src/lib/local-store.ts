// A JSON array in localStorage exposed as a React external store (same-tab and cross-tab updates).
import { useSyncExternalStore } from "react";

export function localStore<T>(key: string) {
  const EMPTY: T[] = [];
  const event = `evo:${key}`;
  let cache: { raw: string | null; value: T[] } = { raw: null, value: EMPTY };

  function read(): T[] {
    const raw = localStorage.getItem(key);
    if (raw !== cache.raw) {
      let value = EMPTY;
      try {
        const parsed: unknown = raw ? JSON.parse(raw) : [];
        if (Array.isArray(parsed)) value = parsed;
      } catch {} // corrupted storage: start empty rather than crash the page
      cache = { raw, value };
    }
    return cache.value;
  }

  function write(value: T[]) {
    localStorage.setItem(key, JSON.stringify(value));
    window.dispatchEvent(new Event(event));
  }

  function subscribe(cb: () => void) {
    window.addEventListener("storage", cb);
    window.addEventListener(event, cb);
    return () => {
      window.removeEventListener("storage", cb);
      window.removeEventListener(event, cb);
    };
  }

  const use = () => useSyncExternalStore(subscribe, read, () => EMPTY);
  return { read, write, use };
}

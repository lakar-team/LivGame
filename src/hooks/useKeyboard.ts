import { useEffect, useRef } from "react";
import type { MutableRefObject } from "react";

// Tracks currently-held keys (lowercased) in a ref, so per-frame movement code
// can poll without triggering React re-renders. Arrow keys are prevented from
// scrolling the page since P2 drives with them.
export function useKeyboard(): MutableRefObject<Record<string, boolean>> {
  const keys = useRef<Record<string, boolean>>({});
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k.startsWith("arrow")) e.preventDefault();
      keys.current[k] = true;
    };
    const up = (e: KeyboardEvent) => {
      keys.current[e.key.toLowerCase()] = false;
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, []);
  return keys;
}

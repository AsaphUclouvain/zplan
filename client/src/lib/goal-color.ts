import type { CSSProperties } from "react";

/** Eight hues, defined as --goal-1 … --goal-8 in globals.css. */
const HUES = 8;

/**
 * A goal's colour, the same on every page: picked from its id, so it needs
 * no column in the database. A session without a goal (a standalone task)
 * is neutral grey.
 */
export function goalColor(goalId: string | null | undefined): string {
  if (!goalId) return "var(--goal-none)";
  // FNV-1a, then a final mix so every bit of the id moves the result.
  let h = 0x811c9dc5;
  for (let i = 0; i < goalId.length; i++) {
    h ^= goalId.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  h ^= h >>> 16;
  h = Math.imul(h, 0x45d9f3b);
  h ^= h >>> 16;
  return `var(--goal-${((h >>> 0) % HUES) + 1})`;
}

/** Style that sets --g, read by the .goal-dot and .goal-soft utilities. */
export function goalStyle(goalId: string | null | undefined): CSSProperties {
  return { ["--g" as string]: goalColor(goalId) } as CSSProperties;
}

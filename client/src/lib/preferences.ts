"use client";

import { useCallback, useSyncExternalStore } from "react";

/**
 * Display preferences kept on this device (localStorage), not on the server:
 * they change how the app looks, never what it plans. The theme itself is
 * next-themes' job (see components/theme-provider.tsx); this holds the rest.
 *
 * One small store per key, read with useSyncExternalStore so every component
 * updates together, other tabs follow through the storage event, and the
 * server render uses the default without a hydration mismatch.
 */

export type TimeFormat = "12h" | "24h";

export const TIME_FORMATS: readonly { value: TimeFormat; label: string; example: string }[] = [
  { value: "12h", label: "12-hour", example: "2:30 PM" },
  { value: "24h", label: "24-hour", example: "14:30" },
];

const TIME_FORMAT_KEY = "zplan.timeFormat";
const DEFAULT_TIME_FORMAT: TimeFormat = "12h";

const listeners = new Set<() => void>();

function readTimeFormat(): TimeFormat {
  try {
    const v = window.localStorage.getItem(TIME_FORMAT_KEY);
    return v === "12h" || v === "24h" ? v : DEFAULT_TIME_FORMAT;
  } catch {
    return DEFAULT_TIME_FORMAT;
  }
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  const onStorage = (e: StorageEvent) => {
    if (e.key === TIME_FORMAT_KEY) onChange();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onStorage);
  };
}

export function setTimeFormat(value: TimeFormat) {
  try {
    window.localStorage.setItem(TIME_FORMAT_KEY, value);
  } catch {
    // Private mode or storage full: the choice lasts until the page reloads.
  }
  listeners.forEach((l) => l());
}

export function useTimeFormat(): TimeFormat {
  return useSyncExternalStore(subscribe, readTimeFormat, () => DEFAULT_TIME_FORMAT);
}

/** A clock time in the user's format: "2:30 PM" or "14:30". */
export function formatTime(d: Date, format: TimeFormat): string {
  return d.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hourCycle: format === "12h" ? "h12" : "h23",
  });
}

/** An hour mark for a calendar's side: "2 PM" or "14:00". */
export function formatHour(d: Date, format: TimeFormat): string {
  return format === "12h"
    ? d.toLocaleTimeString("en-US", { hour: "numeric", hourCycle: "h12" })
    : formatTime(d, format);
}

/** What useFormatTime returns; helpers that print a time take one of these. */
export type TimeFormatter = (d: Date | string) => string;

/** The formatter for components: re-renders when the user changes the format. */
export function useFormatTime(): TimeFormatter {
  const format = useTimeFormat();
  return useCallback((d: Date | string) => formatTime(typeof d === "string" ? new Date(d) : d, format), [format]);
}

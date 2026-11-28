import { useEffect, useMemo, useState } from "react";
 
function computeVisibleDays() {
  const w = window.innerWidth;
  if (w < 480) return 1;
  if (w < 640) return 2;
  if (w < 768) return 3;
  if (w < 900) return 4;
  if (w < 1100) return 5;
  return 7;
}
 
/**
 * Shared by SlotCalendar and BacklogCalendar so both always show the exact
 * same rolling day-window: starts on "today" (not calendar-week-aligned),
 * advances one day at a time, and narrows on small screens.
 */
export function useRollingWindow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);
 
  const startOfToday = useMemo(() => {
    const d = new Date(now);
    d.setHours(0, 0, 0, 0);
    return d;
  }, [now]);
 
  // Lazy-initialized from the real window width at mount time, not a
  // placeholder that gets corrected a tick later — FullCalendar doesn't
  // reliably recompute its visible range when `duration` changes right
  // after mount (with dateAlignment: "day"), only on an explicit nav.
  const [visibleDays, setVisibleDays] = useState(() => computeVisibleDays());
  useEffect(() => {
    function update() {
      setVisibleDays(computeVisibleDays());
    }
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);
 
  return { now, startOfToday, visibleDays };
}
 
import { useEffect, useState } from "react";

const REFRESH_MS = 100;

/**
 * Milliseconds until `endsAt` (performance.now clock), 0 once it's over or if there's no timer. Re-renders the
 * component 10 times a second while it runs, so use it in small components.
 */
export function useTimeLeft(endsAt: number | undefined): number {
  const [now, setNow] = useState(() => performance.now());

  useEffect(() => {
    if (endsAt === undefined) return;
    setNow(performance.now());
    const timer = setInterval(() => {
      const t = performance.now();
      setNow(t);
      if (t >= endsAt) clearInterval(timer);
    }, REFRESH_MS);
    return () => clearInterval(timer);
  }, [endsAt]);

  return endsAt === undefined ? 0 : Math.max(0, endsAt - now);
}

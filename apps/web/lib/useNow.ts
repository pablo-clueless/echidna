import { useEffect, useState } from "react";

/**
 * The time now, refreshed as each second turns, so everything showing it changes together.
 * @param live - Whether to keep time; when `false` the last time is kept and nothing re-renders.
 * @returns The current time.
 */
export const useNow = (live = true): Date => {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    if (!live) return;
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      setNow(new Date());
      timer = setTimeout(tick, 1000 - (Date.now() % 1000));
    };
    tick();
    return () => clearTimeout(timer);
  }, [live]);
  return now;
};

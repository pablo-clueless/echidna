import { useEffect, useState } from "react";

import { buzzerTone } from "./buzzers";

/** How often a buzzer's program is checked for a change, in milliseconds: well under its shortest beep. */
export const BUZZER_TICK = 50;

/**
 * What a buzzer is sounding now, following the program that drives it.
 * @param specId - The buzzer's spec ID.
 * @param powered - Whether it has the supply it needs.
 * @returns Its frequency in hertz, or 0 while it is silent.
 */
export const useBuzzerTone = (specId: string, powered: boolean): number => {
  const [tone, setTone] = useState(0);
  useEffect(() => {
    if (!powered) return;
    const timer = setInterval(() => setTone(buzzerTone(specId, Date.now())), BUZZER_TICK);
    return () => clearInterval(timer);
  }, [specId, powered]);
  return powered ? tone : 0;
};

import { useCallback, useRef, useState } from "react";

/** Runs one piece of work at a time, so a double click cannot add an Order or a Payment twice. */
export function useBusy(): readonly [boolean, (work: () => Promise<void>) => Promise<void>] {
  const running = useRef(false);
  const [busy, setBusy] = useState(false);
  const run = useCallback((work: () => Promise<void>): Promise<void> => {
    if (running.current) return Promise.resolve();
    running.current = true;
    setBusy(true);
    return work().finally(() => {
      running.current = false;
      setBusy(false);
    });
  }, []);
  return [busy, run] as const;
}

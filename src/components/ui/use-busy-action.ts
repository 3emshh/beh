"use client";

import { useCallback, useRef, useState, useTransition } from "react";

/** Resolves after the next two frames: the first paints, the second follows it. */
export function afterPaint(): Promise<void> {
  return new Promise((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
  );
}

/**
 * Spinner first, then the action (design/ronde-0/plan.md, ronde 4): `busy`
 * turns true at once, the action starts only after the spinner has been
 * painted, and a second tap while busy does nothing. The button that uses it
 * takes `aria-disabled={busy}`, never `disabled`, so it keeps the focus.
 */
export function useBusyAction() {
  const [starting, setStarting] = useState(false);
  const [isPending, startTransition] = useTransition();
  const running = useRef(false);

  const run = useCallback((action: () => Promise<void>) => {
    if (running.current) return;
    running.current = true;
    setStarting(true);
    void afterPaint().then(() => {
      startTransition(async () => {
        try {
          await action();
        } finally {
          running.current = false;
          setStarting(false);
        }
      });
    });
  }, []);

  return { busy: starting || isPending, run };
}

interface ClockConfig {
  readonly stepMs: number;
  readonly maxGapMs: number;
}

/** Turns uneven frame gaps into equal simulation steps. */
export function createClock({ stepMs, maxGapMs }: ClockConfig, step: (stepS: number) => void) {
  const stepS = stepMs / 1000;
  let pendingMs = 0;
  return {
    /** Returns how far the frame lies between the last two steps, from 0 to 1. */
    advance(elapsedMs: number): number {
      pendingMs += Math.min(Math.max(elapsedMs, 0), maxGapMs);
      while (pendingMs >= stepMs) {
        pendingMs -= stepMs;
        step(stepS);
      }
      return pendingMs / stepMs;
    },
    /** Runs exact steps and lands on the last one. */
    stepBy(count: number) {
      for (let i = 0; i < count; i++) step(stepS);
      pendingMs = 0;
    },
  };
}

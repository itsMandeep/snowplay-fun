export const loopConfig = {
  /** One simulation step. See ADR 0002. */
  stepMs: 1000 / 60,
  /** Longest frame gap that is simulated. Longer gaps are dropped, so nothing jumps. */
  maxGapMs: 100,
} as const;

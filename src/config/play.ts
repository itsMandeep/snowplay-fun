// Distances in local snow pixels, which equal CSS pixels at the full stage width. Times in seconds
// unless specified.
export const foreground = {
  widthFraction: 0.96,
  maxWidthPerHeight: 0.88,
  footFraction: 0.94,
} as const;

export const play = {
  half: 330,
  spacing: 3,
  crust: 3,
  brush: 27,
  seedRadius: 8,
  minSweepPx: 6, // a shorter press is a click, not a ball
  /**
   * Balls come in three sizes. `from` is the radius that the gathered snow alone would pack into.
   * With too little snow, a ball is small: it swells to that by itself once it is let go.
   */
  sizes: {
    small: { radius: 14, from: 0 },
    average: { radius: 20, from: 16 },
    bigger: { radius: 28, from: 21 },
  },
  growPerS: 7, // how quickly a ball swells to the snow it has gathered
  areaPerPixel: 6.5, // packed snow gathered along each pixel of a sweep
  thinPerPixel: 2.5, // and from the last thin layer, which never runs out
  sampleSpacing: 4,
  reach: 12, // a sweep keeps cutting while the snow is this close below the hand
  overhang: 7, // how far the snow hangs over the edge of the panel
  liftOff: 26, // a sweep that rises this far above the snow stops gathering
  digBelow: 5, // how far below the hand a sweep clears
  sprayPerArea: 0.012, // chunks for each square pixel of cleared snow
  landingSpeed: 138,
  landingTransfer: 0.35, // fraction of falling speed redirected along the slope
  dentSpeed: 234,
  restSpeed: 5,
  restitution: 0,
  joinOverlap: 0.19,
  nestOverlap: 0.1,
  nestReach: 1.3, // a ball let go this near a hollow, in radii, settles into it
  nestBias: 0.3, // how much nearer, in radii, a snowman must be to win over a hollow
  rowReach: 1, // and this near a resting neighbour, in radii, rolls up against it
  pullPerS: 14, // how quickly it is drawn there
  grabPx: 20, // a press this far outside a ball still takes it
  grabTouchPx: 30,
  rollingDrag: 3.65, // per second
  staticSlope: 0.24,
  rollingResistance: 0.11,
  cushion: 0.14, // fraction of radius embedded in powder
  joinS: 0.19,
  packing: 1.55,
  growthPerS: 0.55,
  slope: 1.7,
  /** Untouched snow keeps rising to this share of its first shape, plus an even layer. */
  fullShare: 1.232,
  fullLayer: 16.5,
  /** The stage counts as full above the first share, and as cleared below the second. */
  fullAt: 0.97,
  clearedAt: 0.88,
  spillDepth: 10, // crumbs may pile up this far above full
  gravity: 1400,
  /** A thrown ball floats: this gravity at the top of its arc and on the way down. */
  floatGravity: 420,
  airDragAfterS: 0.2,
  airDragPerS: 3, // sideways, so that a floating ball does not sail out of sight
  floatSpeed: 700, // rising this fast it still feels full gravity
  maxSpeed: 1900,
  breakSpeed: 820,
  toppleSpeed: 440,
  snapSpeed: 365,
  velocityMs: 110,
  strokeMs: 40,
  minFlickSpeed: 158,
  jitterPx: 2,
  fadeMs: 45,
  throwGain: 1.12,
  liftFraction: 0.48,
  liftSpeed: 370,
  softLimit: 1000, // snow pixels per second before diminishing returns
  hitSpeed: 145,
  contactSlop: 0.06,
  slipSpin: 0.52,
  pauseMs: 145,
  touchLiftPx: 31,
  recoveryS: 2.9,
  followPerS: 30, // how quickly a held ball catches up with the hand
  settleInHandPerS: 14, // how quickly the grip centres on the hand
  climbPxPerS: 430, // a ball pushed against a snowman slides up and over it
  climbReach: 0.6, // fraction of its radius the hand must be past the ball
  rollRadius: 6, // an open hand that sweeps this much snow rolls it into a ball
  rollPauseS: 0.45,
  rollMaxPxPerS: 430,
  rollLeadPx: 160, // the hand may run this far ahead before it loses the ball
  rollEasePerS: 16, // how softly the ball picks up the speed of the hand
  squashPerSpeed: 0.00042,
  maxSquash: 0.16,
  maxBalls: 50,
  returnFraction: 0.35, // compacted powder left on the ground after a burst
  fragmentLifeS: 1.65,
  maxBits: 420,
} as const;

export const life = {
  blinkEveryS: 4.3,
  blinkS: 0.15,
  /** A loose ball faster than this draws every snowman's attention. */
  noticeSpeed: 170,
  attentionS: 8,
  /** Distance that turns a face halfway to the side. */
  gazePx: 105,
  gazePerS: 13,
  /** A held ball this close above makes a snowman look up at it with wide eyes. */
  wonderPx: 120,
  wispEveryS: 0.16,
  wispLifeS: 1.1,
  maxWisps: 14,
} as const;

export const igloo = {
  width: 168,
  height: 110,
  minBalls: 9,
  minRaised: 3,
  settleS: 0.35,
  formS: 0.6,
  /** Hard hits it survives before it falls apart. */
  hits: 3,
} as const;

/** The snowman who comes out of a full stage and asks for some sweeping. */
export const helper = {
  r: 25,
  headR: 20,
  riseS: 0.55,
  /** Joy after the player has cleared some snow. */
  happyS: 1.6,
} as const;

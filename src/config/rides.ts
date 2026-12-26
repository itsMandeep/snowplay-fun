// Local snow pixels and seconds, as in play.ts. Rides are drawn facing right on y = 0.
type Seat = readonly [x: number, y: number];
interface RideSpec {
  /** Size of the art. The other values already include it. */
  readonly scale: number;
  readonly width: number;
  /** Half the distance between the points that rest on the snow. */
  readonly axle: number;
  /** Where heads sit. The number of seats is the most that can ride. */
  readonly seats: readonly Seat[];
  readonly runPxPerS: number;
  readonly arriveS: number;
}
export const rideSpecs = {
  car: {
    scale: 0.8,
    width: 156.8,
    axle: 43.2,
    seats: [
      [-29, -65],
      [-3, -66],
      [-55, -68],
    ],
    runPxPerS: 170,
    arriveS: 0.55,
  },
  bus: {
    scale: 0.8,
    width: 227.2,
    axle: 65.6,
    seats: [
      [60.8, -63.2],
      [32, -63.2],
      [3.2, -63.2],
      [-25.6, -63.2],
      [-54.4, -63.2],
      [-83.2, -63.2],
    ],
    runPxPerS: 175,
    arriveS: 0.6,
  },
  sleigh: {
    scale: 0.8,
    width: 200,
    axle: 48,
    seats: [[-57.6, -65.6]],
    runPxPerS: 120,
    arriveS: 1.7,
  },
} as const satisfies Record<string, RideSpec>;
export type RideKind = keyof typeof rideSpecs;

export const ride = {
  /** A row of this many balls becomes a car under a waving hand, and a longer one a bus. */
  minBalls: 3,
  busBalls: 6,
  maxBalls: 10,
  /** Neighbours stand at most this many times their two radii apart. */
  rowGap: 2,
  /** Balls that still creep slower than this already count as a row. */
  rowPxPerS: 40,
  /** A stroke may stop this many radii short of the middle of the last ball. */
  waveSlack: 1.6,
  /** Strokes in a wave: there and back. One alone is only a hand on its way to more snow. */
  waves: 2,
  /** Longest pause inside a wave. */
  strokeS: 1.6,
  /** The hand may pass this far above or below a ball, as rows follow the hills. */
  wavePx: 85,
  /** Touch has no hover, so an untouched row becomes a car after this time. */
  touchWaitS: 5,
  formS: 0.35,
  /** Snowmen keep their size in a ride. Only a very big body is drawn smaller, out of sight. */
  maxBodyR: 20,
  boardAfterS: 0.35,
  boardGapS: 0.28,
  jumpS: 0.4,
  /** The highest seat a snowman can jump to, above its head. */
  jumpPx: 90,
  /** A press on a snowman that moves less than this calls it into the ride. */
  callPx: 7,
  accelPxPerS2: 420,
  maxPxPerS: 265,
  /** Speed lost each second without a key held. */
  dragPerS: 4.5,
  /** Snowmen who popped up in the snowbank stay this long. */
  buriedS: 30,
  /** A sleigh this far outside the window has left it, and tumbles back in at this speed. */
  outsidePx: 130,
  tumblePxPerS: 260,
  flyAccelPxPerS2: 620,
  flyMaxPxPerS: 330,
  flyDragPerS: 2.2,
  turnPerS: 7,
  kissS: 1.7,
  heartAtS: 0.6,
} as const;

export const tree = {
  /** Size of the art: a little taller than a snowman. */
  scale: 0.6,
  height: 95,
  halfWidth: 35,
  /** Nearest and next places of the snowmen around it. */
  nearPx: 58,
  gapPx: 46,
  strollPxPerS: 36,
  /** A finished pile of 3, 2 and 1 balls rests this long before it becomes a tree. */
  settleS: 0.35,
  formS: 0.35,
} as const;

export const dance = {
  bpm: 112,
  noteEveryS: 0.45,
} as const;

/** Santa, who crosses the sky during his own song. */
export const santa = {
  /** Size of the art, a little smaller than a ride on the snow. */
  scale: 0.62,
  heightPx: 225,
  /** Room for his hat and the antlers below the upper edge of the window. */
  headroomPx: 125,
  flyPxPerS: 135,
  /** He hurries home when the song is over. */
  leaveGain: 2.2,
  turnPerS: 5,
  /** He turns round, or is gone, this far outside the window. */
  outsidePx: 110,
  /** How far behind the middle the gifts leave the sleigh. */
  sackPx: 62,
  giftEveryS: 1.1,
  dropWithinPx: 300,
  giftR: 11,
  giftGravity: 420,
  fallPxPerS: 330,
  scrapS: 1.3,
  /** Snowmen this near a gift that bursts throw up their arms. */
  joyPx: 95,
} as const;

import { foreground, play as p } from '../config/play';
import { curve, gathered, moundDepths, openingS } from '../config/stage';

/** Without a stage, fit the playable drifts near the bottom of the visible world. */
export function foregroundLayout(bounds: {
  left: number;
  top: number;
  right: number;
  bottom: number;
}) {
  const width = bounds.right - bounds.left;
  const height = bounds.bottom - bounds.top;
  const scale =
    Math.min(width * foreground.widthFraction, height * foreground.maxWidthPerHeight) /
    (2 * p.half);
  return {
    x: (bounds.left + bounds.right) / 2,
    y: bounds.top + height * foreground.footFraction,
    scale,
  };
}

/** Rest the snow on the top edge of a stage, given in world coordinates. */
export function stageLayout(stage: { left: number; right: number; top: number }) {
  return {
    x: (stage.left + stage.right) / 2,
    y: stage.top,
    // The snow hangs a little over both ends.
    scale: (stage.right - stage.left + 5) / (2 * p.half),
  };
}

/** `clear` starts with a bare stage, on which the snow gathers. */
export function createField(clear = false) {
  const columns = Array.from({ length: (2 * p.half) / p.spacing + 1 }, (_, i) => {
    const x = i * p.spacing - p.half;
    return { x, depth: Math.max(p.crust, curve(moundDepths, (x + p.half) / (2 * p.half))) };
  });
  const initial = columns.map((c) => c.depth);
  /** Where untouched snow stops rising. The ends stay thinner. */
  const top = columns.map(
    ({ x, depth }) => depth * p.fullShare + p.fullLayer * Math.min(1, (p.half - Math.abs(x)) / 60),
  );
  let full = false;
  let time = clear ? 0 : Infinity;
  // Never quite nothing, so that the surface keeps its place.
  if (clear) for (const c of columns) c.depth = 0.01;
  function surface(x: number) {
    if (Math.abs(x) > p.half) return 0;
    const i = (x + p.half) / p.spacing;
    const a = columns[Math.floor(i)];
    if (!a) return 0;
    return -a.depth + (a.depth - (columns[Math.ceil(i)]?.depth ?? a.depth)) * (i - Math.floor(i));
  }
  // Integrate the area removed by a soft-edged brush, stopping at the packing limit.
  function scoop(x: number, capacity: number) {
    if (capacity <= 0) return 0;
    const left = Math.max(0, Math.ceil((x + p.half - p.brush) / p.spacing));
    const right = Math.min(columns.length - 1, Math.floor((x + p.half + p.brush) / p.spacing));
    let available = 0;
    function weight(c: { x: number; depth: number }) {
      const t = (x - c.x) / p.brush;
      return Math.max(0, c.depth - p.crust) * (1 - t * t) ** 2;
    }
    for (let i = left; i <= right; i++) {
      const c = columns[i];
      if (c) available += weight(c) * p.spacing;
    }
    if (!available) return 0;
    // Scale the whole brush equally so short strokes don't cut just the left edge.
    const fraction = Math.min(1, capacity / available);
    for (let i = left; i <= right; i++) {
      const c = columns[i];
      if (c) c.depth -= weight(c) * fraction;
    }
    return available * fraction;
  }
  /** Clear a rounded bowl just below the hand. Snow above it falls in, so it goes too. */
  function carve(x: number, y: number) {
    const floor = Math.max(p.crust, -y - p.digBelow);
    let removed = 0;
    for (const c of columns) {
      const t = (x - c.x) / p.brush;
      if (Math.abs(t) >= 1) continue;
      const limit = floor + p.brush * 0.8 * (1 - Math.sqrt(1 - t * t));
      if (c.depth <= limit) continue;
      removed += (c.depth - limit) * p.spacing;
      c.depth = limit;
    }
    return removed;
  }
  // Find the highest support under the lower arc, including a small sink into powder.
  function support(x: number, r: number) {
    let center = surface(x) - r;
    for (let dx = -r; dx <= r; dx += p.spacing) {
      if (Math.abs(x + dx) > p.half) continue;
      center = Math.min(center, surface(x + dx) - Math.sqrt(Math.max(0, r * r - dx * dx)));
    }
    return center + r * p.cushion;
  }
  function slope(x: number, r: number) {
    const span = Math.max(p.spacing, r * 0.45);
    const left = Math.max(-p.half, x - span),
      right = Math.min(p.half, x + span);
    return (support(right, r) - support(left, r)) / (right - left);
  }
  /** `cap` limits the depth, for places that must stay low. */
  function settle(dt: number, cap: (x: number) => number = () => Infinity) {
    const share = time === Infinity ? 0 : gathered(time + dt) - gathered(time);
    time += dt;
    let [filled, area] = [0, 0];
    for (const [i, c] of columns.entries()) {
      const limit = cap(c.x);
      const most = Math.min(limit, top[i] ?? p.crust);
      filled += Math.min(c.depth, most);
      area += most;
      const opening = share * (initial[i] ?? 0);
      if (!full)
        c.depth += Math.min(
          Math.max(0, most - c.depth),
          clear && time < openingS ? opening : Math.max(opening, p.growthPerS * dt),
        );
      if (c.depth > limit) c.depth = Math.max(limit, c.depth - 60 * dt);
      const neighbor = columns[i + 1];
      if (!neighbor) continue;
      const delta = c.depth - neighbor.depth;
      const transfer = Math.sign(delta) * Math.max(0, Math.abs(delta) - p.slope * p.spacing) * 0.42;
      c.depth -= transfer;
      neighbor.depth += transfer;
    }
    // Once full, nothing grows until the player has cleared some of it.
    full = filled / area > (full ? p.clearedAt : p.fullAt);
  }
  function add(x: number, depth: number) {
    const i = Math.round((x + p.half) / p.spacing);
    const c = columns[i];
    if (c) c.depth = Math.max(c.depth, Math.min((top[i] ?? 0) + p.spillDepth, c.depth + depth));
  }
  return {
    get full() {
      return full;
    },
    columns,
    surface,
    support,
    slope,
    scoop,
    carve,
    settle,
    add,
  };
}

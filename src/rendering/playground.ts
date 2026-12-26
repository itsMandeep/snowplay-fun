import { Container, Graphics, Sprite, Texture } from 'pixi.js';
import { helper as helperConfig, life, play as p } from '../config/play';
import { paleSnow, type SnowPalette } from '../config/stage';
import type { Ball, Playground, Stack } from '../physics/playground';
import type { foregroundLayout } from '../snow/field';
import { createCreationViews } from './creations';
import { calmMood, createFigures } from './figure';
import { createSantaView } from './santa';
import { createWishView } from './wish';
import { createDriftMesh, createSnowballs, type Snowball } from './snow';

const tintOf = ({ lit: [r, g, b] }: SnowPalette) => (r << 16) | (g << 8) | b;
const clamp = (t: number) => Math.max(0, Math.min(1, t));

/** The snow on the stage. Thick snow hangs over the edge and thin snow follows its round corners. */
function createStageSnow(game: Playground) {
  const count = game.field.columns.length;
  const drift = createDriftMesh({
    palette: paleSnow,
    count,
    foldPx: 92,
    seed: 7.3,
  });
  const drawn = new Float32Array(count).fill(-1);
  const corner = 15;
  function line(i: number) {
    const columns = game.field.columns;
    const column = columns[i];
    if (!column) return [0, 0, 0] as const;
    const { x } = column;
    let sum = 0;
    let weight = 0;
    for (let j = -3; j <= 3; j++) {
      const near = columns[i + j];
      if (!near) continue;
      sum += near.depth * (4 - Math.abs(j));
      weight += 4 - Math.abs(j);
    }
    let depth = sum / weight;
    const inset = p.half - Math.abs(x);
    const thick = clamp((depth - p.crust) / 16);
    // The lip at both ends is a quarter circle.
    const lip = Math.min(depth, 11);
    if (inset < lip) depth -= lip - Math.sqrt(lip * lip - (lip - inset) ** 2);
    const over = corner - Math.max(0, inset - 2);
    // Thin snow ends on the shoulder of the corner, not in a hairline down its side.
    const end = clamp((inset - 5) / 12);
    const thin = 1 - clamp((depth - 9) / 16);
    depth *= 1 - thin * (1 - Math.sqrt(1 - (1 - end) ** 2));
    const drop = over > 0 ? (corner - Math.sqrt(corner * corner - over * over)) * (1 - thick) : 0;
    const wave = 6.5 + 2.2 * Math.sin(x / 31 + 1) + 1.3 * Math.sin(x / 13.7);
    const tuck = thick * Math.max(0, 6 - inset) ** 2 * 0.12;
    const top = drop - depth;
    const foot = drop + 0.6 * clamp(depth) + thick * wave - tuck;
    // A bare stage shows nothing at all.
    return [x, top, top + (foot - top) * clamp(depth)] as const;
  }
  return {
    mesh: drift.mesh,
    destroy: drift.destroy,
    draw() {
      const columns = game.field.columns;
      if (columns.every(({ depth }, i) => Math.abs(depth - (drawn[i] ?? -1)) < 0.08)) return;
      columns.forEach(({ depth }, i) => (drawn[i] = depth));
      drift.update(line);
    },
  };
}

/** Flat, uneven chips of packed snow, and a plain grain. */
function chips() {
  const outlines = [
    'M4 22L13 6L30 3L44 14L41 33L25 45L9 38Z',
    'M3 17L20 4L41 9L45 27L31 42L12 36Z',
    'M8 8L27 3L45 20L36 40L18 44L4 28Z',
    'M24 2A22 22 0 1 1 23.99 2Z',
  ];
  return outlines.map((outline) => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 48;
    const c = canvas.getContext('2d');
    if (!c) throw new Error('Cannot draw snow');
    c.fillStyle = '#fff';
    c.fill(new Path2D(outline));
    const texture = Texture.from(canvas, true);
    texture.source.autoGenerateMipmaps = true;
    return texture;
  });
}

/** Hearts, notes and sparkles, in their own colours. */
function charmTextures() {
  const draw = (color: string, path: string, line = false) => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;
    const c = canvas.getContext('2d');
    if (!c) throw new Error('Cannot draw a charm');
    c.fillStyle = c.strokeStyle = color;
    c.lineWidth = 5;
    c.fill(new Path2D(path));
    if (line) c.stroke(new Path2D('M27 47V13L50 8V41'));
    const texture = Texture.from(canvas, true);
    texture.source.autoGenerateMipmaps = true;
    return texture;
  };
  return {
    heart: draw('#ee7d86', 'M32 56C-10 28 12 2 32 20C52 2 74 28 32 56Z'),
    note: draw(
      '#f5c451',
      'M27 47A9 7 0 1 1 26.900 46ZM50 41A9 7 0 1 1 49.900 40ZM27 13L50 8V17L27 22Z',
      true,
    ),
    sparkle: draw(
      '#ffe3a0',
      'M32 4C35 24 40 29 60 32C40 35 35 40 32 60C29 40 24 35 4 32C24 29 29 24 32 4Z',
    ),
  };
}

export function createPlayLayer(game: Playground) {
  const palette = paleSnow;
  const tint = tintOf(palette);
  const snow = createStageSnow(game);
  const balls = createSnowballs(palette);
  const figures = createFigures(balls);
  const creations = createCreationViews(palette, balls, figures);
  const santa = createSantaView();
  const snowmen = figures.pool();
  const buried = figures.pool();
  /** The snowman who asks for sweeping, cut off at the edge of the panel. */
  const emerging = figures.pool();
  const above = new Graphics().rect(-600, -900, 1200, 902).fill(0xffffff);
  emerging.view.addChild(above);
  emerging.view.mask = above;
  /** Drawn behind the lower snowbank. */
  const under = new Container();
  under.addChild(buried.view);
  const loose = new Container();
  const inHand = balls.make();
  const powder = new Container();
  const charms = new Container();
  const charmArt = charmTextures();
  const wish = createWishView(figures, charmArt.sparkle);
  under.addChild(wish.view);
  const charmPool: Sprite[] = [];
  const view = new Container();
  view.addChild(
    wish.reflections,
    santa.sky,
    emerging.view,
    snow.mesh,
    creations.behind,
    creations.igloo,
    creations.tree,
    loose,
    snowmen.view,
    creations.ride,
    santa.front,
    inHand.mesh,
    powder,
    charms,
  );
  const pool: Snowball[] = [];
  const textures = chips();
  const grain = textures.at(-1);
  const specks: Sprite[] = [];

  /** Between the last two steps, so motion stays even on every display. */
  const between = <T extends Ball>(b: T, blend: number): T => ({
    ...b,
    x: b.px + (b.x - b.px) * blend,
    y: b.py + (b.y - b.py) * blend,
  });

  function drawBalls(blend: number) {
    let used = 0;
    for (const at of game.loose) {
      const b = between(at, blend);
      let ball = pool[used++];
      if (!ball) {
        ball = balls.make();
        pool.push(ball);
        loose.addChild(ball.mesh);
      }
      ball.place(b.x, b.y, b.r, b.roll, b.seed, b.squash);
    }
    for (; used < pool.length; used++) {
      const ball = pool[used];
      if (ball) ball.mesh.visible = false;
    }
    const held = game.held && between(game.held, blend);
    if (held) inHand.place(held.x, held.y, held.r, held.roll, held.seed, held.squash);
    else inHand.mesh.visible = false;
  }

  /** Arms high in turn. */
  function raised(s: Stack): readonly [number, number] {
    if (game.beat !== undefined && !s.walking && !s.fall && !game.calm) {
      // One arm up, then the other, and every fourth bar both.
      const swing = Math.sin(game.beat * Math.PI);
      const both = game.beat % 16 > 12;
      const on = clamp(s.danced * 2);
      return both
        ? [on * (0.7 + 0.4 * swing), on * (0.7 + 0.4 * swing)]
        : [on * (0.6 + 0.5 * swing), on * (0.6 - 0.5 * swing)];
    }
    const wave = game.calm ? 0 : 0.22 * Math.sin(game.time * 12 + s.phase);
    return [s.cheer * (1 + wave), s.cheer * (1 - wave)];
  }
  /** Out of a full stage, both arms up, until some snow is swept away. */
  function drawHelper() {
    const { helper, time, calm } = game;
    if (!helper) return;
    const { r, headR } = helperConfig;
    const ground = game.field.surface(helper.x);
    const t = helper.up;
    const out = calm ? t : 1 - (1 - t) ** 3 + 0.25 * Math.sin(Math.PI * t) * t;
    const happy = helper.joy !== undefined;
    const hop = calm ? 0 : Math.abs(Math.sin(time * (happy ? 9 : 3.4))) * (happy ? 9 : 4);
    const y = ground - 19 + (1 - out) * 82 - hop * t;
    const roll = calm ? 0 : 0.07 * Math.sin(time * 3.4);
    const wave = calm ? 0 : Math.sin(time * 7);
    emerging.next().draw(
      [
        { x: helper.x, y, r, roll, seed: 2.2 },
        { x: helper.x + Math.sin(roll) * 36, y: y - 36, r: headR, roll, seed: 5.1 },
      ],
      {
        ...calmMood,
        headphones: game.beat !== undefined,
        look: calm ? 0 : 0.5 * Math.sin(time * 1.1),
        lookY: happy ? -0.3 : 0.15,
        wonder: happy ? 0 : 0.6,
        raise: [1.25 + 0.25 * wave, 1.25 - 0.25 * wave],
        phase: 1,
        arms: true,
        time,
        calm,
      },
    );
  }
  function drawCharms() {
    game.charms.forEach((c, i) => {
      let item = charmPool[i];
      if (!item) {
        item = charms.addChild(new Sprite({ texture: charmArt[c.kind], anchor: 0.5 }));
        charmPool.push(item);
      }
      const t = c.age / c.life;
      item.visible = true;
      item.texture = charmArt[c.kind];
      item.position.set(c.x + Math.sin(c.age * 4 + c.phase) * 4, c.y);
      item.rotation = Math.sin(c.age * 3 + c.phase) * 0.25;
      item.scale.set((c.size / 30) * Math.min(1, c.age * 7) * (c.kind === 'sparkle' ? 1 - t : 1));
      item.alpha = clamp((1 - t) * 3);
    });
    for (let i = game.charms.length; i < charmPool.length; i++) {
      const item = charmPool[i];
      if (item) item.visible = false;
    }
  }

  function drawFigures(blend: number) {
    const { time, calm } = game;
    const moodOf = (stack: Stack) => ({
      ...calmMood,
      look: stack.look,
      lookY: stack.lookY,
      wonder: stack.fall ? 0 : stack.wonder,
      raise: raised(stack),
      kiss: stack.walking ? -1 : stack.kiss,
      headphones: game.beat !== undefined,
      phase: stack.phase,
      scarf: stack.parts.length === 3,
      arms: true,
      age: stack.age,
      dizzy: stack.fall > 0,
      time,
      calm,
    });
    snowmen.begin();
    emerging.begin();
    for (const s of game.stacks) {
      snowmen.next().draw(
        s.parts.map((b) => between(b, blend)),
        moodOf(s),
      );
    }
    drawHelper();
    snowmen.end();
    emerging.end();
    buried.begin();
    for (const b of game.buried) {
      if (b.age <= 0) continue;
      const { phase } = b.stack;
      const rise = calm ? 1 : clamp(b.age * 4);
      const up = Math.sin((rise * Math.PI) / 2) + 0.35 * Math.sin(rise * Math.PI);
      const y = game.bankY(b.x) + b.r * (1.3 - 2.1 * up);
      const roll = calm ? 0 : 0.05 * Math.sin(time * 1.7 + phase);
      buried.next().draw(
        [
          { x: b.x, y: y + b.r * 1.55, r: b.r * 1.1, roll, seed: phase },
          { x: b.x, y, r: b.r, roll, seed: phase + 3 },
        ],
        {
          ...calmMood,
          look: Math.sin(phase * 5 + Math.floor(time / 2.5) * 2) * 0.9,
          phase,
          scarf: b.stack.parts.length === 3,
          headphones: game.beat !== undefined,
          dizzy: b.age < 1.2,
          time,
          calm,
        },
      );
    }
    buried.end();
  }

  let warm = false;
  let shown = 0;
  function speck(
    texture: Texture | undefined,
    x: number,
    y: number,
    r: number,
    roll: number,
    alpha: number,
  ) {
    if (!texture) return;
    let item = specks[shown++];
    if (!item) {
      item = powder.addChild(new Sprite({ texture, anchor: 0.5, tint }));
      specks.push(item);
    }
    item.texture = texture;
    item.visible = true;
    item.position.set(x, y);
    item.rotation = roll;
    item.scale.set(r / 22);
    item.alpha = alpha;
  }
  function drawPowder() {
    shown = 0;
    for (const bit of game.bits) {
      const kind = bit.fine ? grain : textures[Math.floor(Math.abs(bit.spin * 7)) % 3];
      const alpha = Math.min(1, (p.fragmentLifeS - bit.age) * 4);
      speck(kind, bit.x, bit.y, bit.r * (0.75 + bit.depth * 0.3), bit.roll, alpha);
    }
    for (const w of game.wisps) {
      const t = w.age / life.wispLifeS;
      speck(grain, w.x, w.y, w.r, 0, Math.sin(Math.PI * Math.sqrt(t)) * 0.9);
    }
    for (let i = shown; i < specks.length; i++) {
      const item = specks[i];
      if (item) item.visible = false;
    }
  }

  return {
    view,
    under,
    draw(blend: number) {
      snow.draw();
      drawBalls(blend);
      drawFigures(blend);
      creations.draw(game, blend);
      santa.draw(game, blend);
      wish.draw(game);
      if (!warm) {
        // Compile every snow shader now, not in the middle of the first sweep.
        warm = true;
        inHand.place(-1e4, 0, 20, 0, 0);
        creations.igloo.position.x = -1e4;
        creations.igloo.visible = true;
      }
      drawPowder();
      drawCharms();
    },
    layout({ x, y, scale }: ReturnType<typeof foregroundLayout>) {
      for (const layer of [view, under]) {
        layer.position.set(x, y);
        layer.scale.set(scale);
      }
    },
    destroy() {
      snow.destroy();
      wish.destroy();
      creations.destroy();
      figures.destroy();
      balls.destroy();
      for (const texture of Object.values(charmArt)) texture.destroy(true);
    },
  };
}

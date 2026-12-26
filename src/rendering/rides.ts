import { Container, Graphics, GraphicsPath, Sprite, Texture } from 'pixi.js';
import { rideSpecs, type RideKind } from '../config/rides';
import { colors } from '../config/stage';
import type { Ride } from '../creations/ride';

// Every ride faces right and stands on y = 0 with its middle at x = 0.
const svg = (body: string) => new Graphics().svg(`<svg>${body}</svg>`);
const cream = '#f6ecd9';
const snow = '#eeeeea';
const snowShade = '#d9d9e0';

export function light(width: number, height: number, paint: (c: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const c = canvas.getContext('2d');
  if (!c) throw new Error('Cannot draw a light');
  paint(c);
  return new Sprite(Texture.from(canvas, true));
}

function headlight(x: number, y: number) {
  const glow = light(160, 160, (c) => {
    const g = c.createRadialGradient(80, 80, 0, 80, 80, 80);
    g.addColorStop(0, '#ffe9b8');
    g.addColorStop(0.16, '#ffd98fd0');
    g.addColorStop(0.45, '#e8b45a55');
    g.addColorStop(1, '#d8933000');
    c.fillStyle = g;
    c.fillRect(0, 0, 160, 160);
  });
  glow.anchor.set(0.5);
  glow.position.set(x, y);
  glow.setSize(56);
  const beam = light(400, 200, (c) => {
    const g = c.createLinearGradient(0, 0, 400, 0);
    g.addColorStop(0, '#f0c070a8');
    g.addColorStop(0.5, '#c8954a60');
    g.addColorStop(1, '#a87a3800');
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(0, 92);
    c.lineTo(400, 6);
    c.lineTo(400, 194);
    c.lineTo(0, 108);
    c.fill();
  });
  beam.anchor.set(0, 0.5);
  beam.position.set(x, y);
  beam.setSize(170, 74);
  return { glow, beam };
}

/** A tyre with a pale wall and a snowflake for a hub. */
function wheel(x: number, r: number, hub: string) {
  const g = new Graphics()
    .circle(0, 0, r)
    .fill('#2c2b31')
    .circle(0, 0, r * 0.7)
    .fill(cream)
    .circle(0, 0, r * 0.52)
    .fill(hub);
  for (let arm = 0; arm < 3; arm++) {
    const a = (arm * Math.PI) / 3;
    const [c, s] = [Math.cos(a) * r * 0.38, Math.sin(a) * r * 0.38];
    g.moveTo(-c, -s).lineTo(c, s);
  }
  g.stroke({ width: r * 0.12, color: cream, cap: 'round' });
  g.position.set(x, -r);
  return { g, r };
}

interface Art {
  /** Behind and in front of the riders. */
  back: Container;
  front: Container;
  draw: (ride: Ride, time: number, calm: boolean) => void;
}

function carArt(): Art {
  const [back, front] = [new Container(), new Container()];
  const { glow, beam } = headlight(93, -40);
  back.addChild(
    beam,
    // Seat backs, and a wrapped present on the boot.
    svg(
      `<path fill="#8c3a2c" d="M-66 -44 L-66 -70 C-66 -78 -52 -78 -50 -70 L-48 -58 L-30 -58 L-29 -70 C-28 -78 -14 -78 -12 -70 L-8 -52 L30 -48 L30 -40 L-66 -40 Z"/>`,
    ),
  );
  const wheels = [wheel(-54, 20, colors.accent), wheel(58, 20, colors.accent)];
  front.addChild(
    svg(`
      <path fill="#a9b9c6" d="M27 -56 L41 -88 L46 -88 L36 -54 Z"/>
      <path fill="#cfe3ee" d="M24 -56 L38 -86 L42 -86 L31 -55 Z"/>
      <path fill="#d8553b" d="M-92 -20 C-101 -32 -99 -56 -84 -62 C-76 -65 -66 -62 -62 -55 C-58 -48 -50 -46 -42 -46 L10 -46 C20 -46 20 -58 32 -59 C58 -61 86 -56 95 -42 C102 -31 99 -18 92 -15 L-84 -15 C-88 -15 -90 -17 -92 -20 Z"/>
      <path fill="#e8704f" d="M-88 -46 C-86 -57 -76 -59 -70 -55 C-64 -48 -58 -40 -44 -40 L12 -40 C22 -40 24 -52 34 -53 C58 -55 80 -51 88 -42 C60 -47 40 -45 30 -36 L-60 -36 C-72 -36 -82 -40 -88 -46 Z"/>
      <path fill="none" stroke="${cream}" stroke-width="4.500" stroke-linecap="round" d="M-91 -31 L-79 -31 M-29 -31 L33 -31 M83 -31 L96 -31"/>
      <path fill="none" stroke="#a83d29" stroke-width="2" stroke-linecap="round" d="M-24 -44 C-25 -34 -25 -26 -23 -18 M18 -44 C20 -34 20 -26 18 -18"/>
      <rect fill="${cream}" x="4" y="-40" width="10" height="3.500" rx="1.700"/>
      <path fill="${cream}" d="M-4 -26 C-10 -34 -17 -27 -11 -21 L-4 -16 L3 -21 C9 -27 2 -34 -4 -26 Z"/>
      <path fill="#b9442f" d="M-83 -15 C-83 -52 -25 -52 -25 -15 Z M29 -15 C29 -52 87 -52 87 -15 Z"/>
      <rect fill="${cream}" x="87" y="-23" width="16" height="8" rx="4"/>
      <rect fill="${cream}" x="-103" y="-23" width="16" height="8" rx="4"/>
      <circle fill="${cream}" cx="92" cy="-40" r="8.500"/><circle fill="${colors.lamp}" cx="93" cy="-40" r="6"/>
      <path fill="${snow}" d="M36 -59 C42 -68 52 -64 57 -66 C66 -69 78 -62 85 -53 C78 -51 75 -56 68 -54 C61 -52 58 -57 51 -56 C44 -55 41 -58 36 -59 Z"/>
      <path fill="${snow}" d="M-96 -56 C-94 -68 -84 -70 -78 -67 C-72 -68 -65 -63 -63 -56 C-68 -53 -71 -59 -77 -57 C-84 -55 -90 -54 -96 -56 Z"/>
      <path fill="${snowShade}" d="M60 -57 C68 -58 76 -54 82 -53 C76 -52 74 -56 68 -54 C64 -53 62 -55 60 -57 Z"/>`),
    ...wheels.map((w) => w.g),
    glow,
  );
  return {
    back,
    front,
    draw(ride, time, calm) {
      for (const w of wheels) w.g.rotation = ride.travel / (w.r * rideSpecs[ride.kind].scale);
      const on = ride.phase === 'drive' || ride.phase === 'fall' ? 1 : 0.35;
      glow.alpha = on * (calm ? 1 : 0.94 + 0.06 * Math.sin(time * 9));
      beam.alpha = on > 0.5 ? 0.8 : 0;
    },
  };
}

function busArt(): Art {
  const [back, front] = [new Container(), new Container()];
  const { glow, beam } = headlight(136, -34);
  const body =
    'M-138 -26 L-138 -92 C-138 -112 -128 -122 -108 -122 L96 -122 C122 -122 130 -108 134 -84 C136 -68 142 -62 142 -48 L142 -26 C142 -18 138 -15 131 -15 L-128 -15 C-135 -15 -138 -18 -138 -26 Z';
  back.addChild(
    beam,
    svg(`<rect fill="#5b4a3f" x="-128" y="-106" width="232" height="58" rx="8"/>`),
  );
  // Two friends share each window.
  const windows = [-86, -14, 58];
  const shell = new Graphics().path(new GraphicsPath(body)).fill('#f3b84a');
  for (const x of windows) shell.roundRect(x - 34, -104, 68, 45, 10).cut();
  const frames = new Graphics();
  for (const x of windows) frames.roundRect(x - 34, -104, 68, 45, 10);
  frames.stroke({ width: 3, color: cream });
  const shine = new Graphics();
  for (const x of windows) shine.moveTo(x - 27, -88).lineTo(x - 18, -98);
  shine.stroke({ width: 2.5, color: '#ffffff', alpha: 0.55, cap: 'round' });
  const wheels = [wheel(-82, 21, '#e47349'), wheel(82, 21, '#e47349')];
  const bulbs = Array.from({ length: 11 }, (_, i) => {
    const bulb = new Graphics()
      .circle(0, 0, 3.4)
      .fill([colors.accent, '#7fb0cf', '#f7f2e6', '#7da86f'][i % 4] ?? cream);
    const x = -126 + i * 23;
    bulb.position.set(x, -109 + 3.5 * Math.sin((i * Math.PI) / 2 + 0.8) ** 2);
    return bulb;
  });
  front.addChild(
    shell,
    svg(`
      <path fill="#f9cf74" d="M-138 -58 L142 -58 L142 -52 L-138 -52 Z"/>
      <path fill="${cream}" d="M-138 -47 L142 -47 L142 -36 L-138 -36 Z"/>
      <path fill="#bfdcea" d="M103 -101 C116 -101 121 -93 124 -78 C125 -68 125 -63 121 -63 L106 -63 C101 -63 99 -66 99 -70 L99 -96 C99 -99 100 -101 103 -101 Z"/>
      <path fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round" d="M106 -84 L114 -94"/>
      <path fill="#d99a2e" d="M-112 -15 C-112 -53 -52 -53 -52 -15 Z M52 -15 C52 -53 112 -53 112 -15 Z"/>
      <path fill="#e47349" d="M-1 -29 C-8 -38 -16 -30 -9 -23 L-1 -17 L7 -23 C14 -30 6 -38 -1 -29 Z"/>
      <circle fill="${cream}" cx="135" cy="-34" r="9"/><circle fill="${colors.lamp}" cx="136" cy="-34" r="6.300"/>
      <circle fill="#ee9a7d" cx="122" cy="-25" r="5"/>
      <rect fill="#8a6b4a" x="126" y="-22" width="20" height="8" rx="4"/>
      <rect fill="#8a6b4a" x="-144" y="-22" width="18" height="8" rx="4"/>
      <path fill="none" stroke="#7a5a3a" stroke-width="1.500" d="M-134 -108 C-122 -101 -112 -108 -103 -110 C-92 -101 -80 -106 -69 -109 C-56 -101 -46 -106 -34 -109 C-22 -101 -10 -106 0 -109 C12 -101 24 -106 35 -109 C46 -101 58 -106 69 -109 C80 -101 92 -106 106 -110"/>
      <rect fill="#c9402f" x="-96" y="-146" width="34" height="26" rx="3"/><rect fill="${cream}" x="-82" y="-146" width="6" height="26"/>
      <path fill="none" stroke="${cream}" stroke-width="4" d="M-79 -147 C-94 -162 -98 -146 -79 -147 C-64 -162 -60 -146 -79 -147"/>
      <rect fill="#5f93a8" x="-56" y="-140" width="28" height="20" rx="3"/><rect fill="#f3d9a0" x="-45" y="-140" width="5" height="20"/>
      <path fill="${snow}" d="M-137 -112 C-140 -126 -122 -132 -112 -127 C-104 -134 -88 -130 -80 -125 C-68 -131 -52 -129 -44 -125 C-30 -132 -14 -130 -4 -125 C10 -133 28 -130 36 -126 C48 -132 64 -130 72 -125 C84 -130 100 -129 107 -121 C114 -118 118 -112 116 -109 C108 -106 104 -114 96 -113 C86 -111 82 -117 72 -116 C58 -114 52 -118 42 -117 C26 -114 20 -118 8 -117 C-6 -114 -14 -118 -28 -117 C-40 -114 -52 -118 -62 -116 C-76 -113 -86 -118 -98 -116 C-112 -112 -122 -108 -137 -112 Z"/>`),
    frames,
    shine,
    ...bulbs,
    ...wheels.map((w) => w.g),
    glow,
  );
  return {
    back,
    front,
    draw(ride, time, calm) {
      for (const w of wheels) w.g.rotation = ride.travel / (w.r * rideSpecs[ride.kind].scale);
      bulbs.forEach((b, i) => {
        b.alpha = calm ? 1 : 0.6 + 0.4 * Math.sin(time * 4 + i * 2.1);
      });
      const on = ride.phase === 'drive' || ride.phase === 'fall';
      glow.alpha = on ? 1 : 0.35;
      beam.alpha = on ? 0.75 : 0;
    },
  };
}

/** What moves the reindeer. Santa's own one is no ride, so it has nothing more. */
type Gait = Pick<Ride, 'phase' | 'vx' | 'vy' | 'travel' | 'blush'>;

export function sleighArt(): Omit<Art, 'draw'> & {
  draw: (ride: Gait, time: number, calm: boolean) => void;
} {
  const [back, front] = [new Container(), new Container()];
  back.addChild(
    svg(`<path fill="#8c2b22" d="M-118 -34 L-124 -82 C-124 -92 -112 -92 -108 -82 L-100 -56 L-40 -56 L-34 -38 Z"/>
      <path fill="#a9845c" d="M-132 -46 C-146 -74 -128 -98 -112 -92 C-98 -86 -96 -62 -104 -46 Z"/>
      <path fill="none" stroke="#7d5f40" stroke-width="4" stroke-linecap="round" d="M-130 -80 C-122 -76 -112 -76 -103 -81"/>`),
  );
  const fur = '#b07b54';
  const dark = '#8d5f3f';
  const legs = [32, 44, 74, 86].map((x, i) => {
    const far = i % 2 === 0;
    const leg =
      svg(`<path fill="none" stroke="${far ? dark : fur}" stroke-width="9" stroke-linecap="round" d="M0 0 L0 26"/>
      <path fill="#4b382e" d="M-5.500 25 L5.500 25 L7 34 L-6 34 Z"/>`);
    leg.position.set(x, -34);
    return { leg, far, phase: x > 60 ? 2.2 : 0 };
  });
  const tail = svg(`<path fill="${cream}" d="M2 4 C-14 2 -20 -12 -12 -18 C-4 -20 4 -8 6 -2 Z"/>`);
  tail.position.set(28, -58);
  const head = svg(`
    <path fill="none" stroke="#7a5539" stroke-width="5.500" stroke-linecap="round" d="M-8 -17 C-14 -32 -28 -36 -32 -52 M-19 -33 C-14 -40 -14 -46 -16 -52 M6 -19 C6 -34 -4 -42 -4 -58 M2 -37 C10 -42 12 -50 11 -56"/>
    <path fill="${dark}" d="M-14 -10 C-30 -18 -38 -10 -36 -3 C-30 2 -20 0 -12 -4 Z"/>
    <path fill="#e3a98d" d="M-18 -8 C-28 -12 -33 -8 -32 -4 C-28 -1 -22 -2 -16 -5 Z"/>
    <circle fill="${fur}" cx="0" cy="0" r="22"/>
    <ellipse fill="#e4c3a0" cx="17" cy="8" rx="15" ry="11.500"/>
    <circle fill="#2b2527" cx="7" cy="-5" r="4.300"/><circle fill="#ffffff" cx="8.500" cy="-6.800" r="1.500"/>
    <path fill="none" stroke="#6b4632" stroke-width="2.200" stroke-linecap="round" d="M15 14 C19 18 24 17 27 13"/>
    <path fill="${snow}" d="M-13 -18 C-9 -26 8 -27 13 -18 C8 -15 4 -20 0 -18 C-5 -16 -9 -15 -13 -18 Z"/>`);
  const blush = new Graphics().ellipse(4, 7, 6.5, 4.5).fill('#ee8d83');
  const glow = light(120, 120, (c) => {
    const g = c.createRadialGradient(60, 60, 0, 60, 60, 60);
    g.addColorStop(0, '#ff8a70c0');
    g.addColorStop(1, '#ff6a5000');
    c.fillStyle = g;
    c.fillRect(0, 0, 120, 120);
  });
  glow.anchor.set(0.5);
  glow.position.set(30, 3);
  const nose = new Graphics()
    .circle(30, 3, 6.3)
    .fill('#dc4433')
    .circle(32, 0.8, 1.7)
    .fill('#ffc9bd');
  const face = new Container();
  face.addChild(head, blush, glow, nose);
  const bell = svg(
    `<circle fill="#f5c451" cx="0" cy="5" r="6"/><circle fill="#a87a28" cx="0" cy="8" r="1.700"/>`,
  );
  bell.position.set(92, -50);
  front.addChild(
    ...legs.filter((l) => l.far).map((l) => l.leg),
    tail,
    svg(`<path fill="${fur}" d="M24 -44 C22 -64 40 -70 58 -68 C74 -68 80 -76 84 -90 L108 -84 C106 -66 102 -44 92 -36 C80 -26 32 -24 24 -44 Z"/>
      <path fill="#e4c3a0" d="M34 -34 C48 -26 78 -26 90 -36 C80 -42 46 -42 34 -34 Z"/>`),
    ...legs.filter((l) => !l.far).map((l) => l.leg),
    svg(`<path fill="none" stroke="#c9402f" stroke-width="9" stroke-linecap="round" d="M78 -62 C86 -54 98 -52 107 -58"/>
      <path fill="none" stroke="#c9402f" stroke-width="7" d="M50 -68 C46 -54 48 -42 52 -31"/>
      <path fill="none" stroke="#e6b14e" stroke-width="2.500" d="M-18 -46 C8 -36 28 -44 49 -50 C62 -54 72 -58 82 -58"/>
      <path fill="none" stroke="#e6b14e" stroke-width="5.500" stroke-linecap="round" d="M-128 -3 L-14 -3 C6 -3 10 -20 -2 -24 C-8 -25 -10 -18 -5 -16 M-104 -4 L-100 -22 M-46 -4 L-50 -22"/>
      <path fill="#c9402f" d="M-126 -62 C-132 -78 -122 -86 -112 -80 C-102 -74 -100 -60 -86 -58 L-56 -58 C-44 -58 -40 -62 -34 -72 C-28 -82 -12 -78 -14 -66 C-16 -56 -22 -52 -26 -40 C-30 -26 -36 -19 -48 -19 L-102 -19 C-116 -19 -120 -36 -126 -62 Z"/>
      <path fill="#dd5a45" d="M-120 -60 C-124 -72 -116 -76 -110 -70 C-104 -60 -98 -50 -86 -50 L-54 -50 C-42 -50 -36 -56 -28 -68 C-28 -56 -38 -42 -52 -41 L-92 -41 C-106 -41 -116 -48 -120 -60 Z"/>
      <path fill="none" stroke="#f0c66a" stroke-width="3" stroke-linecap="round" d="M-112 -33 C-96 -25 -56 -25 -38 -34"/>
      <path fill="#f0c66a" d="M-75 -36 L-72 -30 L-66 -29 L-70 -25 L-69 -19 L-75 -22 L-81 -19 L-80 -25 L-84 -29 L-78 -30 Z"/>
      <path fill="${snow}" d="M-130 -66 C-134 -84 -120 -93 -108 -84 C-101 -78 -98 -68 -92 -64 C-98 -60 -104 -68 -109 -71 C-116 -75 -122 -72 -130 -66 Z M-40 -64 C-36 -84 -10 -88 -11 -66 C-16 -62 -18 -70 -23 -70 C-30 -70 -34 -60 -40 -64 Z"/>`),
    bell,
    face,
  );
  return {
    back,
    front,
    draw(ride, time, calm) {
      const moving = ride.phase === 'arrive' || Math.hypot(ride.vx, ride.vy) > 25;
      const air = ride.phase === 'arrive' || (ride.phase === 'drive' && moving) ? 1 : 0;
      for (const { leg, far, phase } of legs)
        leg.rotation = calm ? 0 : air * 0.62 * Math.sin(ride.travel / 19 + phase + (far ? 0.7 : 0));
      const nod = calm ? 0 : Math.sin(time * 2.2) * 0.05 + air * 0.07 * Math.sin(ride.travel / 19);
      face.position.set(104, -98 + (calm ? 0 : Math.sin(time * 2.2) * 1.2));
      face.rotation = nod - ride.blush * 0.12;
      tail.rotation = calm ? 0 : Math.sin(time * 9) * 0.22 * (0.3 + ride.blush);
      bell.rotation = calm ? 0 : Math.sin(time * 5) * 0.3 * (0.3 + air);
      blush.alpha = ride.blush;
      glow.alpha = 0.45 + (calm ? 0 : 0.18 * Math.sin(time * 3)) + 0.25 * ride.blush;
      glow.setSize(38);
    },
  };
}

const makers: Record<RideKind, () => Art> = { car: carArt, bus: busArt, sleigh: sleighArt };

/** Art for one ride at a time. Each is made when it is first needed. */
export function createRideArt() {
  const [back, front] = [new Container(), new Container()];
  const made = new Map<RideKind, Art>();
  return {
    back,
    front,
    draw(ride: Ride, at: { x: number; y: number }, time: number, calm: boolean) {
      let art = made.get(ride.kind);
      if (!art) {
        art = makers[ride.kind]();
        made.set(ride.kind, art);
        back.addChild(art.back);
        front.addChild(art.front);
      }
      for (const [kind, other] of made)
        other.back.visible = other.front.visible = kind === ride.kind;
      // It lands with a bounce, or pops up from its row of balls.
      const t = ride.phaseAge;
      const bounce =
        calm || ride.phase !== 'board' || ride.kind === 'sleigh'
          ? 0
          : 0.14 * Math.exp(-t * 7) * Math.cos(t * 24);
      const pop = ride.from.length && !calm ? Math.min(1, ride.age / 0.22) : 1;
      const grow = pop * rideSpecs[ride.kind].scale;
      for (const layer of [back, front]) {
        layer.position.copyFrom(at);
        layer.rotation = ride.angle;
        layer.scale.set(ride.facing * (1 + bounce * 0.7) * grow, (1 - bounce) * grow);
      }
      art.draw(ride, time, calm);
    },
  };
}

/** The Christmas tree in its red pot. */
export function createTreeArt() {
  const view = new Container();
  const lights: Graphics[] = [];
  view.addChild(
    svg(`<rect fill="#7a5539" x="-7" y="-32" width="14" height="22"/>
      <path fill="#c9402f" d="M-19 -18 L19 -18 L15 1 L-15 1 Z"/><rect fill="#dd5a45" x="-22" y="-23" width="44" height="8" rx="3"/>
      <path fill="#2f6349" d="M0 -92 L58 -34 C48 -24 38 -32 29 -27 C20 -21 10 -28 0 -25 C-10 -28 -20 -21 -29 -27 C-38 -32 -48 -24 -58 -34 Z"/>
      <path fill="#397657" d="M0 -120 L47 -68 C39 -58 31 -66 24 -61 C16 -56 8 -63 0 -59 C-8 -63 -16 -56 -24 -61 C-31 -66 -39 -58 -47 -68 Z"/>
      <path fill="#448a66" d="M0 -146 L34 -99 C28 -90 22 -97 17 -93 C11 -89 6 -95 0 -92 C-6 -95 -11 -89 -17 -93 C-22 -97 -28 -90 -34 -99 Z"/>
      <path fill="${snow}" d="M0 -147 C10 -136 16 -126 22 -116 C14 -112 12 -120 5 -118 C-1 -116 -4 -122 -10 -119 C-14 -117 -17 -116 -19 -120 C-12 -130 -6 -138 0 -147 Z"/>
      <path fill="${snow}" d="M-47 -68 C-42 -75 -36 -81 -31 -87 C-22 -84 -24 -78 -30 -75 C-37 -72 -40 -66 -47 -68 Z M47 -68 C42 -75 38 -79 33 -84 C26 -80 29 -75 34 -73 C39 -70 41 -66 47 -68 Z M-58 -34 C-52 -41 -46 -47 -40 -53 C-31 -49 -34 -42 -41 -40 C-49 -38 -50 -32 -58 -34 Z M58 -34 C52 -41 46 -46 41 -51 C32 -46 36 -41 43 -39 C50 -37 51 -32 58 -34 Z"/>
      <path fill="none" stroke="#e6c06a" stroke-width="2" d="M-24 -106 C-8 -98 12 -100 27 -108 M-37 -76 C-14 -66 14 -68 38 -78 M-47 -45 C-18 -33 18 -35 48 -46"/>`),
  );
  const colours = ['#e47349', '#f5c451', '#8fc3de', '#ee9bb0', '#f7f2e6'];
  [
    [-15, -103],
    [12, -102],
    [-27, -72],
    [-3, -68],
    [24, -72],
    [-34, -41],
    [-12, -36],
    [12, -36],
    [35, -41],
  ].forEach(([x = 0, y = 0], i) => {
    const bulb = new Graphics().circle(0, 0, 4.6).fill(colours[i % colours.length] ?? cream);
    bulb.circle(-1.4, -1.5, 1.3).fill({ color: '#ffffff', alpha: 0.75 });
    bulb.position.set(x, y);
    lights.push(bulb);
  });
  const halo = light(120, 120, (c) => {
    const g = c.createRadialGradient(60, 60, 0, 60, 60, 60);
    g.addColorStop(0, '#ffdf8ab0');
    g.addColorStop(1, '#ffcf6a00');
    c.fillStyle = g;
    c.fillRect(0, 0, 120, 120);
  });
  halo.anchor.set(0.5);
  halo.position.set(0, -152);
  const star = new Graphics().star(0, 0, 5, 13, 6).fill('#f7cd5d');
  star.position.set(0, -152);
  view.addChild(...lights, halo, star);
  return {
    view,
    draw(time: number, calm: boolean) {
      lights.forEach((bulb, i) => {
        const shine = calm ? 1 : 0.5 + 0.5 * Math.sin(time * 3 + i * 1.9);
        bulb.alpha = 0.65 + 0.35 * shine;
        bulb.scale.set(0.92 + 0.16 * shine);
      });
      star.rotation = calm ? 0 : Math.sin(time * 1.6) * 0.12;
      halo.setSize(calm ? 60 : 58 + 8 * Math.sin(time * 2.4));
    },
  };
}

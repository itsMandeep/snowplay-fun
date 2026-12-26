import { Container, Graphics } from 'pixi.js';
import { santa as config } from '../config/rides';
import type { Playground } from '../physics/playground';
import { sleighArt } from './rides';

const svg = (body: string) => new Graphics().svg(`<svg>${body}</svg>`);
const red = '#cf3f31';
const redShade = '#a93026';
const fur = '#f4efe6';
/** Paper and ribbon of each gift. */
const papers = [
  ['#c9402f', '#f6ecd9'],
  ['#3f8268', '#f0c66a'],
  ['#5f93a8', '#f6ecd9'],
  ['#e0a63f', '#b5372b'],
] as const;

/** Santa sits at the middle of his chest, facing right. */
function santaArt() {
  const view = new Container();
  const sack = svg(`
    <path fill="#8a6a45" d="M-62 40 C-76 14 -68 -14 -46 -18 C-26 -16 -18 10 -24 40 Z"/>
    <path fill="#c9402f" d="M-66 -30 L-46 -34 L-43 -14 L-62 -11 Z"/><path fill="${fur}" d="M-58 -32 L-53 -33 L-50 -12 L-55 -11 Z"/>
    <path fill="#3f8268" d="M-42 -32 L-26 -28 L-30 -11 L-46 -15 Z"/><path fill="#f0c66a" d="M-37 -31 L-32 -30 L-36 -12 L-41 -13 Z"/>
    <path fill="none" stroke="#6b5033" stroke-width="3.500" stroke-linecap="round" d="M-63 -8 C-52 -3 -38 -3 -28 -9"/>`);
  const body = svg(`
    <path fill="${red}" d="M-24 40 C-30 8 -20 -10 0 -10 C20 -10 28 8 24 40 Z"/>
    <path fill="${redShade}" d="M-24 40 C-30 8 -20 -10 -6 -10 C-16 6 -16 24 -13 40 Z"/>`);
  // The near arm waves, and turns at the shoulder.
  const arm = svg(`
    <path fill="none" stroke="${redShade}" stroke-width="13" stroke-linecap="round" d="M0 0 L13 -23"/>
    <path fill="none" stroke="${fur}" stroke-width="13" d="M12 -20 L15 -26"/>
    <circle fill="#2f5d4c" cx="18" cy="-32" r="7"/><circle fill="#2f5d4c" cx="12" cy="-34" r="3.500"/>`);
  arm.position.set(18, 4);
  const head = svg(`
    <circle fill="#f0c3a4" cx="0" cy="-26" r="17"/>
    <path fill="${fur}" d="M-16 -29 C-20 -8 -8 8 6 6 C20 3 23 -10 18 -24 C14 -16 8 -19 4 -17 C-2 -14 -10 -18 -16 -29 Z"/>
    <path fill="#fffaf2" d="M4 -17 C10 -23 18 -20 20 -15 C14 -12 8 -12 4 -15 C0 -11 -6 -11 -10 -15 C-7 -21 0 -22 4 -17 Z"/>
    <circle fill="#e79a80" cx="7" cy="-21" r="4.200"/><circle fill="#eda58f" cx="-5" cy="-21" r="3.500"/>
    <path fill="none" stroke="#2b2527" stroke-width="2.200" stroke-linecap="round" d="M-4 -28 Q-1.500 -31 1 -28 M9 -28 Q11.500 -31 14 -28"/>
    <path fill="none" stroke="#a8513f" stroke-width="2" stroke-linecap="round" d="M2 -9.500 Q6 -6.500 10 -9.500"/>
    <path fill="${red}" d="M-18 -35 C-16 -56 6 -62 18 -48 L18 -35 Z"/>
    <path fill="${fur}" d="M-20 -39 C-20 -44 -16 -44 0 -43 C14 -44 21 -44 21 -38 C21 -33 16 -33 0 -34 C-16 -33 -20 -33 -20 -39 Z"/>`);
  const tip = svg(`
    <path fill="${red}" d="M8 -9 C-4 -14 -22 -9 -25 5 L-17 8 C-12 0 -4 2 6 4 Z"/>
    <circle fill="${fur}" cx="-21" cy="9" r="6.500"/>`);
  tip.position.set(-4, -46);
  view.addChild(sack, body, tip, head, arm);
  return { view, arm, tip, head };
}

function giftArt(look: number) {
  const [paper, ribbon] = papers[look] ?? papers[0];
  return svg(`
    <rect fill="${paper}" x="-10" y="-8" width="20" height="18" rx="1.500"/>
    <rect fill="${ribbon}" x="-2.200" y="-8" width="4.400" height="18"/>
    <rect fill="${paper}" x="-11.500" y="-11" width="23" height="6" rx="1.500"/>
    <rect fill="${ribbon}" x="-2.400" y="-11" width="4.800" height="6"/>
    <path fill="none" stroke="${ribbon}" stroke-width="2.600" stroke-linejoin="round" d="M0 -11 C-10 -22 -12 -10 0 -11 C10 -22 12 -10 0 -11"/>`);
}

export function createSantaView() {
  /** Santa flies behind the snowmen, and his gifts fall in front of them. */
  const sky = new Container();
  const front = new Container();
  let art: { sleigh: ReturnType<typeof sleighArt>; santa: ReturnType<typeof santaArt> } | undefined;
  const boxes: { view: Graphics; look: number }[] = [];
  const bits: Graphics[] = [];
  const between = (from: number, to: number, blend: number) => from + (to - from) * blend;

  /** Made when he first comes. */
  function make() {
    const made = { sleigh: sleighArt(), santa: santaArt() };
    made.santa.view.position.set(-70, -76);
    sky.addChild(made.sleigh.back, made.santa.view, made.sleigh.front);
    return made;
  }
  return {
    sky,
    front,
    draw({ santa, gifts, scraps, time, calm }: Playground, blend: number) {
      sky.visible = santa !== undefined;
      if (santa) {
        art ??= make();
        const { sleigh, santa: him } = art;
        const speed = santa.direction * config.flyPxPerS;
        const pose = { travel: santa.travel * 1.6, vx: speed, vy: 0, blush: 0.4 };
        sleigh.draw({ ...pose, phase: 'drive' }, time, calm);
        sky.position.set(between(santa.px, santa.x, blend), between(santa.py, santa.y, blend));
        sky.scale.set(santa.facing * config.scale, config.scale);
        sky.rotation = calm ? 0 : Math.cos(santa.age * 1.7) * 0.045 * santa.direction;
        him.arm.rotation = calm ? 0 : 0.1 + 0.42 * Math.sin(time * 7);
        him.tip.rotation = calm ? 0 : 0.16 * Math.sin(time * 3.2);
        him.head.rotation = calm ? 0 : 0.05 * Math.sin(time * 3.5);
        him.view.y = -76 + (calm ? 0 : Math.abs(Math.sin(time * 3.5)) * -2.5);
      }
      gifts.forEach((gift, i) => {
        let box = boxes[i];
        if (box?.look !== gift.look) {
          box?.view.destroy();
          box = { view: front.addChild(giftArt(gift.look)), look: gift.look };
          boxes[i] = box;
        }
        box.view.visible = true;
        box.view.position.set(between(gift.px, gift.x, blend), between(gift.py, gift.y, blend));
        box.view.rotation = gift.roll;
        box.view.scale.set(gift.r / 11);
      });
      for (const box of boxes.slice(gifts.length)) box.view.visible = false;
      scraps.forEach((scrap, i) => {
        const bit = (bits[i] ??= front.addChild(
          new Graphics().rect(-1, -0.7, 2, 1.4).fill(0xffffff),
        ));
        const colors = papers[Math.floor(scrap.look)] ?? papers[0];
        bit.visible = true;
        bit.tint = scrap.look % 1 ? colors[1] : colors[0];
        bit.position.set(scrap.x, scrap.y);
        bit.rotation = scrap.roll;
        bit.scale.set(scrap.size, scrap.size * Math.cos(scrap.roll * 1.7));
        bit.alpha = Math.min(1, (config.scrapS - scrap.age) * 3);
      });
      for (const bit of bits.slice(scraps.length)) bit.visible = false;
    },
  };
}

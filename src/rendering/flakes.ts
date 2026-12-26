import { CanvasSource, Container, Sprite, Texture } from 'pixi.js';
import { flakeLook, snowfallConfig } from '../config/snowfall';
import type { Bounds, Flake } from '../particles/snowfall';
import type { Bank } from '../particles/drift';

function createFlakeTexture(softness: number): Texture {
  const size = flakeLook.textureSizePx;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Cannot prepare the flake texture');
  const pixels = context.createImageData(size, size);
  const center = size / 2;
  const outer = size / 2 - 1;
  // A crisp flake gets a one-pixel antialiased edge. A near flake spends more of its radius on blur.
  const edge = Math.max(1, outer * softness);
  const core = outer - edge;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const distance = Math.hypot(x + 0.5 - center, y + 0.5 - center);
      let alpha = 0;
      if (distance <= core) {
        alpha = 1;
      } else if (distance < outer) {
        const t = (outer - distance) / edge;
        alpha = t * t * (3 - 2 * t);
      }
      const i = (y * size + x) * 4;
      pixels.data[i] = 255;
      pixels.data[i + 1] = 255;
      pixels.data[i + 2] = 255;
      pixels.data[i + 3] = Math.round(alpha * 255);
    }
  }
  context.putImageData(pixels, 0, 0);
  // Mipmaps stop the smallest flakes from flickering, and keep the soft edges smooth at any scale.
  return new Texture({
    source: new CanvasSource({
      resource: canvas,
      autoGenerateMipmaps: true,
      scaleMode: 'linear',
      mipmapFilter: 'linear',
    }),
  });
}

function createPool(container: Container, tint: number) {
  const sprites: Sprite[] = [];
  return {
    place(
      index: number,
      texture: Texture,
      x: number,
      y: number,
      diameterPx: number,
      alpha: number,
    ) {
      let sprite = sprites[index];
      if (!sprite) {
        sprite = new Sprite({ texture, anchor: 0.5, tint });
        sprites[index] = sprite;
        container.addChild(sprite);
      } else if (sprite.texture !== texture) {
        sprite.texture = texture;
      }
      sprite.visible = true;
      sprite.position.set(x, y);
      // One clear pixel on each side of the baked disc keeps the edge smooth.
      sprite.scale.set(diameterPx / (flakeLook.textureSizePx - 2));
      sprite.alpha = alpha;
    },
    hideFrom(index: number) {
      for (let i = index; i < sprites.length; i++) {
        const sprite = sprites[i];
        if (sprite) sprite.visible = false;
      }
    },
  };
}

/** Draws flakes into two containers, so that objects can stand between them. */
export function createFlakeLayers(tint: number = flakeLook.tint) {
  const textures = snowfallConfig.layers.map((layer) => createFlakeTexture(layer.softness));
  const crisp = textures[0];
  if (!crisp) throw new Error('Snowfall needs at least one layer');
  const behind = new Container();
  const inFront = new Container();
  const powder = new Container();
  const behindPool = createPool(behind, tint);
  const inFrontPool = createPool(inFront, tint);
  const powderPool = createPool(powder, tint);

  return {
    behind,
    inFront,
    powder,
    /** Flakes blown in from the side pass behind the panel. */
    draw(
      flakes: readonly Readonly<Flake>[],
      blend: number,
      grains: Bank['grains'],
      panel?: Bounds,
    ) {
      let powderCount = 0;
      for (const { x, y, opacity, diameterPx } of grains) {
        if (opacity > 0) powderPool.place(powderCount++, crisp, x, y, diameterPx, opacity);
      }
      powderPool.hideFrom(powderCount);
      let behindCount = 0;
      let inFrontCount = 0;
      for (const flake of flakes) {
        const x = flake.previousX + (flake.x - flake.previousX) * blend;
        const y = flake.previousY + (flake.y - flake.previousY) * blend;
        const texture = textures[flake.layerIndex] ?? crisp;
        const hidden =
          panel &&
          !flake.onStage &&
          x > panel.left &&
          x < panel.right &&
          y > panel.top &&
          y < panel.bottom;
        const alpha = hidden ? 0 : flake.opacity * flake.fade;
        if (flake.inFront) {
          inFrontPool.place(inFrontCount++, texture, x, y, flake.diameterPx, alpha);
        } else {
          behindPool.place(behindCount++, texture, x, y, flake.diameterPx, alpha);
        }
      }
      behindPool.hideFrom(behindCount);
      inFrontPool.hideFrom(inFrontCount);
    },
  };
}

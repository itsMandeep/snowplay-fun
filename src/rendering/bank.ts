import type { SnowPalette } from '../config/stage';
import { drift as config } from '../config/breeze';
import { bankHeight, type Bank } from '../particles/drift';
import { createDriftMesh } from './snow';

const count = config.columns;

/** The lower snowbanks. The mesh is rebuilt only when the bank changes. */
export function createBankView(palette: SnowPalette) {
  const drift = createDriftMesh({ palette, count, foldPx: 210, seed: 3.1 });
  let [left, bottom, width, height] = [0, 0, 0, 0];
  let version = -1;
  return {
    view: drift.mesh,
    draw(bank: Bank) {
      const same =
        left === bank.left &&
        bottom === bank.bottom &&
        width === bank.width &&
        version === bank.version;
      if (same && Math.abs(height - bank.height) < 0.05) return;
      ({ left, bottom, width, height, version } = bank);
      drift.update((i) => {
        const u = i / (count - 1);
        return [left + u * width, bottom - bankHeight(bank, u), bottom + 2];
      });
    },
    destroy: drift.destroy,
  };
}

import type { Way } from '../creations/ride';
import { clone } from './clone';
import { lines } from './lines';
import { mountWheel } from './wheel';

const lineS = 6;

/** The panel behind the canvas. Its top edge carries the snow. */
export function mountStage(root: HTMLElement) {
  const stage = clone('#stage');
  const edge = stage?.querySelector<HTMLElement>('.panel');
  const hint = stage?.querySelector<HTMLElement>('.hint');
  if (!stage || !edge || !hint) return undefined;
  let at = Math.floor(Math.random() * lines.length);
  let told: string | undefined;
  let fade: ReturnType<typeof setTimeout> | undefined;
  function write() {
    if (!hint) return;
    hint.classList.add('away');
    clearTimeout(fade);
    fade = setTimeout(() => {
      hint.textContent = told ?? lines[at % lines.length] ?? '';
      hint.classList.remove('away');
    }, 350);
  }
  hint.textContent = lines[at] ?? '';
  const turn = setInterval(() => {
    at++;
    if (!told && !document.hidden) write();
  }, lineS * 1000);
  root.append(stage);
  return {
    edge,
    /** Say this until told otherwise. Without words the changing lines go on. */
    tell(words: string | undefined) {
      if (words === told) return;
      told = words;
      write();
    },
    remove: () => {
      clearInterval(turn);
      clearTimeout(fade);
      stage.remove();
    },
  };
}

export function mountControls(
  root: HTMLElement,
  drive: (x: Way, y: Way) => void,
  reset: () => void,
) {
  const controls = clone('#scene-controls');
  const panel = controls?.querySelector<HTMLElement>('.wheel');
  if (!controls || !panel) return undefined;
  const button = controls.querySelector('.snow-reset');
  button?.addEventListener('click', reset);
  const wheel = mountWheel(panel, drive);
  root.append(controls);
  return {
    showDriving: wheel.show,
    remove: () => {
      wheel.destroy();
      button?.removeEventListener('click', reset);
      controls.remove();
    },
  };
}

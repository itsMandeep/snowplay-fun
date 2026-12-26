import { createJukebox } from '../audio/jukebox';
import { wish } from '../config/wish';
import type { Playground } from '../physics/playground';
import { clone } from './clone';
import { wishGreetings } from './lines';
import { mountWish } from './wish';

/** The working parts of the panel, above the canvas: the menu and a small message. */
export function mountDeck(root: HTMLElement, game: Playground) {
  const deck = clone('#deck');
  const button = deck?.querySelector<HTMLButtonElement>('.plus');
  const menu = deck?.querySelector<HTMLElement>('.menu');
  const music = deck?.querySelector<HTMLButtonElement>('.music');
  const toast = deck?.querySelector<HTMLElement>('.toast');
  if (!deck || !button || !menu || !music || !toast) return undefined;
  const listeners = new AbortController();
  const { signal } = listeners;
  const jukebox = createJukebox((bpm, santa) => {
    game.dance(bpm);
    game.inviteSanta(santa);
  });
  const items = [...menu.querySelectorAll<HTMLButtonElement>('button')];
  let hideToast: ReturnType<typeof setTimeout> | undefined;
  let wishPending = false;
  let lastGreeting: string | undefined;

  function say(words: string) {
    if (!toast) return;
    toast.textContent = words;
    toast.classList.add('shown');
    clearTimeout(hideToast);
    hideToast = setTimeout(() => {
      toast.classList.remove('shown');
    }, 4200);
  }
  function show(open: boolean, refocus = false) {
    if (!menu || !button) return;
    menu.hidden = !open;
    button.setAttribute('aria-expanded', String(open));
    if (open) items[0]?.focus();
    else if (refocus) button.focus();
  }
  function choose(what: string | undefined) {
    if (what === 'car' || what === 'bus' || what === 'sleigh') game.summon(what);
    else if (what === 'tree') game.plant();
  }
  button.addEventListener(
    'click',
    () => {
      show(Boolean(menu.hidden));
    },
    { signal },
  );
  music.addEventListener(
    'click',
    () => {
      if (!jukebox.hasSongs) say('No songs yet, so they dance to the wind');
      jukebox.next();
      music.blur();
    },
    { signal },
  );
  menu.addEventListener(
    'click',
    (event) => {
      const item = event.target instanceof Element && event.target.closest('button');
      if (!item) return;
      choose(item.dataset.make);
      show(false);
      // Leave the arrow keys to the ride.
      item.blur();
    },
    { signal },
  );
  menu.addEventListener(
    'keydown',
    (event) => {
      const at = items.findIndex((item) => item === document.activeElement);
      const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
      if (step) items[(at + step + items.length) % items.length]?.focus();
      else if (event.key === 'Escape') show(false, true);
      else if (event.key === 'Tab') show(false);
      if (step || event.key === 'Escape') event.preventDefault();
    },
    { signal },
  );
  document.addEventListener(
    'pointerdown',
    (event) => {
      const inside =
        event.target instanceof Node &&
        (menu.contains(event.target) || button.contains(event.target));
      if (!menu.hidden && !inside) show(false);
    },
    { signal },
  );
  const resetWish = mountWish(
    deck,
    () => {
      game.makeWish();
      wishPending = true;
      toast.classList.remove('shown');
      toast.textContent = '';
    },
    signal,
  );
  root.append(deck);
  return {
    /** Read what changed in the game. Called once per step, so it touches the page rarely. */
    update() {
      if (wishPending && (game.wishAge ?? 0) >= (game.calm ? wish.calmFadeS : wish.blessingS)) {
        wishPending = false;
        const choices = wishGreetings.filter((line) => line !== lastGreeting);
        lastGreeting = choices[Math.floor(Math.random() * choices.length)] ?? wishGreetings[0];
        say(lastGreeting);
      }
      const on: Partial<Record<string, boolean>> = {
        tree: game.tree !== undefined,
      };
      const words = jukebox.playing ? 'Change song' : 'Play a song';
      if (music.title !== words) {
        music.title = words;
        music.setAttribute('aria-label', words);
        music.classList.toggle('playing', jukebox.playing);
      }
      if (game.ride) on[game.ride.kind] = true;
      for (const item of items) {
        const checked = String(on[item.dataset.make ?? ''] === true);
        if (item.getAttribute('aria-checked') !== checked)
          item.setAttribute('aria-checked', checked);
      }
    },
    reset() {
      jukebox.stop();
      resetWish?.();
      wishPending = false;
      clearTimeout(hideToast);
      toast.classList.remove('shown');
      toast.textContent = '';
    },
    destroy() {
      listeners.abort();
      clearTimeout(hideToast);
      jukebox.destroy();
      deck.remove();
    },
  };
}

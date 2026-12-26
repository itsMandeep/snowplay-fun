import { bootstrap } from './core/bootstrap';

const root = document.querySelector<HTMLElement>('#app');
if (!root) throw new Error('Missing #app element in index.html');

const scene = bootstrap(root);
if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    void scene.then((active) => active?.destroy());
  });
}

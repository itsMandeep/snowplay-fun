import { defineConfig } from 'vitest/config';
import type { HtmlTagDescriptor } from 'vite';

/** Link previews and search engines need full addresses. Set SITE_URL when building for a domain. */
function siteTags(): HtmlTagDescriptor[] {
  const site = process.env['SITE_URL'];
  if (!site) return [];
  const home = new URL(site.endsWith('/') ? site : `${site}/`).href;
  const image = new URL('social-card.jpg', home).href;
  const property = (name: string, content: string): HtmlTagDescriptor => ({
    tag: 'meta',
    attrs: { property: name, content },
    injectTo: 'head',
  });
  return [
    { tag: 'link', attrs: { rel: 'canonical', href: home }, injectTo: 'head' },
    property('og:url', home),
    property('og:image', image),
    property('og:image:width', '1200'),
    property('og:image:height', '630'),
    property('og:image:alt', 'Snowmen on a snowy panel in Snowplay'),
  ];
}

export default defineConfig({
  // Relative asset paths let the static build run from any folder.
  base: './',
  build: { target: 'es2023' },
  plugins: [{ name: 'site-tags', transformIndexHtml: siteTags }],
  test: { include: ['tests/{unit,integration}/**/*.test.ts'] },
});

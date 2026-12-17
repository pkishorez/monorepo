import { startWith } from '../../../shared/start/vite/index.ts';

export { cloudflare } from '../../../shared/start/vite/index.ts';

/**
 * Start's Vite plugin, for an app Preact draws:
 * `plugins: [preact(), start({ pwa, cdn, site })]`.
 *
 * In `vite dev` every page is the App Shell, drawn in the browser. `vite
 * build` writes the Shell, every static page with its Static Data, the
 * sitemap, then the PWA, before a host's Worker builds.
 */
export const start = startWith({
  client: '@kestack/kabuki/preact/start',
  server: '@kestack/kabuki/preact/start/server',
  prebundle: ['preact', 'preact/compat', 'preact/hooks'],
});

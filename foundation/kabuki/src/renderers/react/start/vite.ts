import { startWith } from '../../../shared/start/vite/index.ts';

export { cloudflare } from '../../../shared/start/vite/index.ts';

/**
 * Start's Vite plugin, for an app React draws:
 * `plugins: [react(), start({ pwa, cdn, site })]`.
 *
 * In `vite dev` every page is the App Shell, drawn in the browser. `vite
 * build` writes the Shell, every static page with its Static Data, the
 * sitemap, then the PWA, before a host's Worker builds.
 */
export const start = startWith({
  client: '@kestack/kabuki/react/start',
  server: '@kestack/kabuki/react/start/server',
  prebundle: ['react-dom/client'],
});

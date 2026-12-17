import { createRequire } from 'node:module';
import type { Plugin } from 'vite';
import { startWith } from '../../../shared/start/vite/index.ts';

export { cloudflare } from '../../../shared/start/vite/index.ts';

const NEEDS_A_DOM = /^(lit|lit-html|lit-element|@lit\/reactive-element)(\/|$)/;

const startPlugins = startWith({
  client: '@kestack/kabuki/lit/start',
  server: '@kestack/kabuki/lit/start/server',
  prebundle: [
    'lit-html',
    'lit-html/async-directive.js',
    'lit-html/directive-helpers.js',
    'lit-html/directive.js',
    '@lit-labs/ssr-client',
  ],
});

const litWithoutDom = (): Plugin => ({
  name: '@kestack/kabuki/lit-without-dom',
  enforce: 'pre',
  resolveId(id, importer) {
    const { consumer, resolve, root } = this.environment.config;
    if (consumer !== 'server' || resolve.noExternal !== true) return undefined;
    if (!NEEDS_A_DOM.test(id)) return undefined;
    const from = importer?.startsWith('/') ? importer : `${root}/app.js`;
    return createRequire(from).resolve(id);
  },
});

/**
 * Start's Vite plugin, for an app lit draws:
 * `plugins: [start({ pwa, cdn, site })]`.
 *
 * In `vite dev` every page is the App Shell, drawn in the browser. `vite
 * build` writes the Shell, every static page with its Static Data, the
 * sitemap, then the PWA, before a host's Worker builds.
 */
export const start: ReturnType<typeof startWith> = (options) => [
  litWithoutDom(),
  ...startPlugins(options),
];

import { app } from './app.ts';
import { readRuntime } from './boot.ts';
import { document, head, scripts } from './document.ts';

/** A Kabuki app with its Document: `export default Start.app({ routed, layer })` in `src/app.ts`. */
export const Start = {
  /**
   * The app, its Document and what its Route Actors Require in the browser.
   *
   * @example
   * export default Start.app({ routed: App, layer: AppLive, name: 'acme' });
   */
  app,
  /** The charset, viewport, the page's Metadata tags, its styles and preloads: in the Document's `<head>`. */
  head,
  /** The page's Static Data and the entry script: last in the Document's `<body>`. */
  scripts,
  /** The plainest Document: `Start.head` and `Start.scripts` around `#root`. */
  document,
  /**
   * The running app, for a devtool drawn in `around`: `null` on the server,
   * while the page hydrates and once the app stops.
   *
   * @example
   * around: (app) => View.part((self) => h('div', [dock(Start.readRuntime(self)), app]))
   */
  readRuntime,
};

export { boot } from './boot.ts';

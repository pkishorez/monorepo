import { app } from './app.ts';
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
  /** The charset, viewport, the page's Metadata tags, its styles and preloads, as HTML: in the Document's `<head>`. */
  head,
  /** The page's Static Data and the entry script, as HTML: last in the Document's `<body>`. */
  scripts,
  /** The plainest Document: `Start.head` and `Start.scripts` around `#root`. */
  document,
};

export { boot } from './boot.ts';

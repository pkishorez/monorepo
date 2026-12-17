import { app } from './app.tsx';
import { useRuntime } from './boot.tsx';
import { Document, Head, Scripts } from './document.tsx';

/** A Kabuki app with its Document: `export default Start.app({ routed, layer })` in `src/app.tsx`. */
export const Start = {
  /**
   * The app, its Document and what its Route Actors Require in the browser.
   *
   * @example
   * export default Start.app({ routed: App, layer: AppLive, name: 'acme' });
   */
  app,
  /** The charset, viewport, the page's Metadata tags, its styles and preloads: in the Document's `<head>`. */
  Head,
  /** The page's Static Data and the entry script: last in the Document's `<body>`. */
  Scripts,
  /** The plainest Document: `<Start.Head />` and `<Start.Scripts />` around `#root`. */
  Document,
  /**
   * The running app, for a devtool drawn in `around`: `null` on the server,
   * while the page hydrates and once the app stops.
   *
   * @example
   * around: (app) => <Dock runtime={Start.useRuntime()}>{app}</Dock>
   */
  useRuntime,
};

export { boot } from './boot.tsx';

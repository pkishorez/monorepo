import { Document, Head, Scripts, app } from './app/index.ts';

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
};

export { boot } from './app/index.ts';

export type { DocumentProps, StartApp } from './app/index.ts';

import { app } from './app.ts';
import { Document, Head, Scripts, useDrawn, useRuntime } from './document.tsx';
import { PAGES } from './protocol/index.ts';

/**
 * What an app writes for Start on both sides: `Start.app(…)`, and the parts of
 * its Document.
 *
 * `Start.Head` goes in the `<head>` and `Start.Scripts` at the end of the
 * `<body>`; `Start.Document` is the plainest one. `Start.useDrawn()` says when
 * and by which build the server drew the page, `Start.useRuntime()` gives the
 * running app, and `Start.pages` where the server answers the app's Pages and
 * its App Shell.
 */
export const Start = {
  app,
  Document,
  Head,
  Scripts,
  useDrawn,
  useRuntime,
  pages: PAGES,
};

import { Start } from '@kestack/kabuki/start';
import { apiLive } from './pages/api/index.ts';
import { router } from './pages/index.ts';
import { AppView } from './views/app.tsx';
import Document from './views/document.tsx';
import './views/styles.css';

/*
 * The Auth Worker's pages: drawn by the worker, carried on in the browser.
 *
 * The Query cache keeps no copy of a page's data no page reads: every
 * page's data is some Account's, and nothing in the browser says another
 * tab, or another app, switched Account before a request does. So Back,
 * like any move, shows data read for whoever is active now, never a copy
 * kept for the Account before. The pages are small and read in process: a
 * move lands within the Router's delay.
 */
export default Start.app({
  router,
  view: AppView,
  document: Document,
  layer: apiLive,
  queryCache: { maxEntries: 0 },
});

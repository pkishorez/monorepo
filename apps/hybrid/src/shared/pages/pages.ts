import { Page, Router } from '@kestack/kabuki/routing';
import { Downloads, DownloadsLive } from './downloads.ts';
import { Overview, OverviewLive } from './overview.ts';
import { SelfTest, SelfTestLive } from './self-test/index.ts';
import { Sync, SyncLive } from './sync.ts';

/*
 * The root page, with the four pages under it, and the router read down
 * from it. Both sides import this: the server for the router, the browser
 * for every page's build its Views draw. Nobody signs in, so the root
 * page holds nothing but its pages.
 */

const App = Page.define({
  metadata: { meta: [{ property: 'og:site_name', content: 'Hybrid' }] },
  pages: { Overview, Downloads, Sync, SelfTest },
});

const AppLive = App.build({
  pages: {
    Overview: OverviewLive,
    Downloads: DownloadsLive,
    Sync: SyncLive,
    SelfTest: SelfTestLive,
  },
});

export const router = Router.define(App, {
  notFound: { title: 'Not found · Hybrid', robots: 'noindex' },
  scrollRestoration: true,
});

/** Every page's build, for their Views. */
export const Pages = {
  AppLive,
  OverviewLive,
  DownloadsLive,
  SyncLive,
  SelfTestLive,
};

/** A place's dotted name, as the router writes it: `Downloads`. */
export type Place = typeof router.place.Type;

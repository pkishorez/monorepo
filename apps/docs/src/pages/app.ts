import { Page } from '@kestack/kabuki/routing';
import { NAME } from './shared/content/index.ts';
import { Home, HomeLive } from './home.ts';
import { Kabuki, KabukiLive } from './kabuki/index.ts';
import { Dune, DuneLive } from './dune.ts';
import { StdToolkit, StdToolkitLive } from './std-toolkit/index.ts';
import { WebPlatform, WebPlatformLive } from './web-platform/index.ts';

export const App = Page.define({
  metadata: { meta: [{ property: 'og:site_name', content: NAME }] },
  pages: { Home, Kabuki, StdToolkit, WebPlatform, Dune },
});

export const AppLive = App.build({
  pages: {
    Home: HomeLive,
    Kabuki: KabukiLive,
    StdToolkit: StdToolkitLive,
    WebPlatform: WebPlatformLive,
    Dune: DuneLive,
  },
});

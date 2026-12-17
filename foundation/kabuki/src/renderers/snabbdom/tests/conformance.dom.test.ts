import type { VNode } from 'snabbdom';
import { conformance } from '../../tests/conformance.ts';
import { Ticker } from '../../tests/fixture/actors.ts';
import { pwaProvider, isOnline, readPwa } from '../pwa/public.ts';
import { Start, boot } from '../start/public.ts';
import { makeRenderer } from '../start/server.ts';
import { appOf } from '../view/index.ts';
import { Kabuki, View, h, html, hydrate, mount } from '../view/public.ts';
import type { ViewOf } from '../view/types.ts';
import { App, Bare } from './routed.ts';
import { views } from './views.ts';

conformance<VNode>({
  name: 'Snabbdom',
  views,
  routed: { app: App, bare: Bare },
  app: (view, setup) => appOf(view as ViewOf<any>, setup),
  lazyTicker: ({ id, held } = {}) =>
    View.lazy(
      Ticker,
      async () => {
        await held;
        return import('./ticker.ts');
      },
      id === undefined ? {} : { id },
    ),
  preload: View.preload,
  kabuki: (of, view) => Kabuki({ of, view: view as ViewOf<any> }),
  html,
  mount,
  hydrate,
  flush: async (work) => {
    await work?.();
    await new Promise((done) => setTimeout(done, 0));
  },
  start: {
    app: (name) =>
      Start.app({
        routed: App,
        name,
        loading: h('p.splash', 'Loading…'),
      }),
    boot,
    makeRenderer,
  },
  pwa: () =>
    pwaProvider(
      View.part((self) =>
        h('output', `${readPwa(self).status._tag} ${String(isOnline(self))}`),
      ),
    ),
});

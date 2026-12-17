import { html } from 'lit-html';
import { Actor, Runtime } from '../../../core/index.ts';
import { conformance } from '../../tests/conformance.ts';
import { Ticker } from '../../tests/fixture/actors.ts';
import { isOnline, pwaProvider, readPwa } from '../pwa/public.ts';
import { toHtml } from '../start/pages.ts';
import { Start, boot } from '../start/public.ts';
import { makeRenderer } from '../start/server.ts';
import { appOf } from '../view/index.ts';
import { Kabuki, View } from '../view/public.ts';
import type { ViewOf } from '../view/types.ts';
import { asInBrowser, flush, hydrate, mount } from './page.ts';
import { App, Bare } from './routed.ts';
import { views } from './views.ts';

const Phone = Actor.define('Phone', {}).build({});

const PhoneView = View.make(
  Phone,
  (self) =>
    html`<output>${readPwa(self).status._tag} ${isOnline(self)}</output>`,
);

conformance<unknown>({
  name: 'lit',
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
  html: toHtml,
  mount,
  hydrate,
  flush,
  start: {
    app: (name) =>
      Start.app({
        routed: App,
        name,
        loading: html`<p class="splash">Loading…</p>`,
      }),
    boot: (app) => {
      asInBrowser();
      return boot(app);
    },
    makeRenderer,
  },
  pwa: () => pwaProvider(Kabuki({ of: Runtime.make(Phone), view: PhoneView })),
});

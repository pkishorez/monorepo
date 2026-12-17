/* @jsxImportSource preact */
import { hydrate, render } from 'preact';
import type { ComponentChildren } from 'preact';
import { renderToString } from 'preact-render-to-string';
import { act } from 'preact/test-utils';
import { conformance } from '../../tests/conformance.ts';
import { Ticker } from '../../tests/fixture/actors.ts';
import type { Drawn } from '../../tests/renderer.ts';
import { PwaProvider, useOnline, usePwa } from '../pwa/public.ts';
import { Start, boot } from '../start/public.ts';
import { makeRenderer } from '../start/server.ts';
import { appOf } from '../view/index.ts';
import { Kabuki, View } from '../view/public.ts';
import type { ViewOf } from '../view/types.ts';
import { App, Bare } from './routed.tsx';
import { views } from './views.tsx';

const drawnIn = (host: HTMLElement): Drawn<ComponentChildren> => ({
  redraw: (node) => render(node, host),
  unmount: () => render(null, host),
});

const Pwa = () => (
  <output>
    {usePwa().status._tag} {String(useOnline())}
  </output>
);

conformance<ComponentChildren>({
  name: 'Preact',
  views,
  routed: { app: App, bare: Bare },
  app: (view, setup) => {
    const Made = appOf(view as ViewOf<any>, setup);
    return (props) => <Made {...props} />;
  },
  lazyTicker: ({ id, held } = {}) =>
    View.lazy(
      Ticker,
      async () => {
        await held;
        return import('./ticker.tsx');
      },
      id === undefined ? {} : { id },
    ),
  preload: View.preload,
  kabuki: (of, view) => <Kabuki of={of} view={view as ViewOf<any>} />,
  html: (node) => renderToString(<>{node}</>),
  mount: (host, node) => {
    void act(() => render(node, host));
    return drawnIn(host);
  },
  hydrate: (host, node) => {
    void act(() => hydrate(node, host));
    return drawnIn(host);
  },
  flush: async (work) => {
    await act(async () => void (await work?.()));
    await act(() => new Promise((done) => setTimeout(done, 0)));
  },
  start: {
    app: (name) =>
      Start.app({
        routed: App,
        name,
        loading: <p className="splash">Loading…</p>,
      }),
    boot,
    makeRenderer,
  },
  pwa: () => (
    <PwaProvider>
      <Pwa />
    </PwaProvider>
  ),
});

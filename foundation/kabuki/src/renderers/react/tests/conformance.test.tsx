import { act } from 'react';
import type { ReactNode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { describe } from 'vitest';
import { conformance } from '../../tests/conformance.ts';
import { Ticker } from '../../tests/fixture/actors.ts';
import type { Drawn, RendererUnderTest } from '../../tests/renderer.ts';
import { sharedAppSuite } from '../../tests/suites/app.ts';
import { sharedRoutingSuite } from '../../tests/suites/routing.ts';
import { PwaProvider, useOnline, usePwa } from '../pwa/public.ts';
import { Start, boot } from '../start/public.ts';
import { makeRenderer } from '../start/server.ts';
import { appOf } from '../view/index.ts';
import { Kabuki, View } from '../view/public.ts';
import type { ViewOf } from '../view/types.ts';
import { App, Bare } from './routed.tsx';
import { views } from './views.tsx';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const drawnBy = (root: Root): Drawn<ReactNode> => ({
  redraw: (node) => root.render(node),
  unmount: () => root.unmount(),
});

const Pwa = () => (
  <output>
    {usePwa().status._tag} {String(useOnline())}
  </output>
);

const react: RendererUnderTest<ReactNode> = {
  name: 'React',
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
  html: renderToString,
  mount: (host, node) => {
    const root = createRoot(host);
    act(() => root.render(node));
    return drawnBy(root);
  },
  hydrate: (host, node) => {
    let root!: Root;
    act(() => {
      root = hydrateRoot(host, node);
    });
    return drawnBy(root);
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
};

conformance(react);
describe('what every renderer shares, through React', () => {
  sharedAppSuite(react);
  sharedRoutingSuite(react);
});

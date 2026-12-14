import type { ReactNode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { Layer } from 'effect';
import { View } from '../../../react/index.ts';
import { Router } from '../../routing/public.ts';
import { partsOf } from './app.tsx';
import type { StartApp, StartParts } from './app.tsx';
import { DATA_ID } from './document.tsx';
import type { DrawnPage } from './document.tsx';

/** The app, booted in the browser: `redraw` draws it again with new code, as after a hot reload. */
export interface Booted {
  readonly redraw: (app: StartApp) => void;
  readonly unmount: () => void;
}

type Untyped = (
  view: unknown,
  options: object,
) => (props: Record<string, never>) => ReactNode;

const drawnPage = (): DrawnPage | null => {
  const text = document.getElementById(DATA_ID)?.textContent;
  if (!text) return null;
  try {
    return JSON.parse(text) as DrawnPage;
  } catch {
    return null;
  }
};

const appOf = (
  parts: StartParts,
  url: string,
  seed: DrawnPage['data'] | undefined,
): ReactNode => {
  const { routed, layer, name, attach, around } = parts;
  const App = (View.app as unknown as Untyped)(routed, {
    layer: Layer.mergeAll(
      layer ?? (Layer.empty as Layer.Layer<never>),
      Router.browser(),
    ),
    input: () => routed.startAt(url, seed),
    ...(name && { name }),
    ...(attach && { attach }),
  });
  return around(<App />);
};

/**
 * Boots the app in `#root`: hydrates the page the build drew when it is the
 * one the browser is at, and draws it fresh over the Shell's `loading`
 * otherwise, as when a host answers an unknown URL with another page.
 */
export const boot = async (exported: StartApp): Promise<Booted> => {
  const parts = partsOf(exported);
  const root = document.getElementById('root');
  if (!root)
    throw new Error(
      '[@kestack/kabuki/start] the page has no #root: the Document draws its children in <body>',
    );
  const drawn = drawnPage();
  const url = `${location.pathname}${location.search}${location.hash}`;
  const prerendered =
    drawn !== null && root.hasChildNodes() && drawn.path === location.pathname;
  await parts.routed
    .preload(url, { data: !prerendered })
    .catch((error: unknown) =>
      console.warn('[@kestack/kabuki/start] could not preload', url, error),
    );
  const seed = prerendered ? drawn.data : undefined;
  const app = appOf(parts, url, seed);
  const react = prerendered ? hydrateRoot(root, app) : createRoot(root);
  if (!prerendered) react.render(app);
  return {
    redraw: (next) => react.render(appOf(partsOf(next), url, seed)),
    unmount: () => react.unmount(),
  };
};

import { createContext, use, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { bootWith } from '../../../shared/start/app/index.ts';
import type { DrawnRoot, Running } from '../../../shared/start/app/index.ts';
import { startHooks } from '../../hooks/start.ts';
import { appOf } from '../view/index.ts';
import { aroundOf } from './app.tsx';
import type { StartParts } from './app.tsx';

const RunningContext = createContext<Running | null>(null);

const hooks = startHooks({
  useRunning: () => use(RunningContext),
  useSyncExternalStore,
});

/**
 * The running app, for a devtool drawn in `around`: its one Runtime, the
 * Snapshot it Seeks, and how to Seek another or Fork to it.
 *
 * `null` while the server draws the page, while it hydrates, and once the app stops.
 */
export const useRuntime = hooks.useRuntime;

const drawnBy = (root: Root): DrawnRoot<ReactNode> => ({
  redraw: (app) => root.render(app),
  unmount: () => root.unmount(),
});

/**
 * Boots the app in `#root`: hydrates the page the build drew when it is the
 * one the browser is at, and draws it fresh over the Shell's `loading`
 * otherwise, as when a host answers an unknown URL with another page.
 */
export const boot = bootWith<StartParts, ReactNode>({
  app: (parts, setup, running) => {
    const App = appOf(parts.routed, setup);
    return (
      <RunningContext value={running}>
        {aroundOf(parts)(<App />)}
      </RunningContext>
    );
  },
  hydrate: (root, app) => drawnBy(hydrateRoot(root, app)),
  draw: (root, app) => {
    const made = createRoot(root);
    made.render(app);
    return drawnBy(made);
  },
});

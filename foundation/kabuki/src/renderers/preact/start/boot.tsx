/* @jsxImportSource preact */
import { createContext, hydrate, render } from 'preact';
import type { ComponentChildren } from 'preact';
import { useSyncExternalStore } from 'preact/compat';
import { useContext } from 'preact/hooks';
import { bootWith } from '../../../shared/start/app/index.ts';
import type { DrawnRoot, Running } from '../../../shared/start/app/index.ts';
import { startHooks } from '../../hooks/start.ts';
import { appOf } from '../view/index.ts';
import { aroundOf } from './app.tsx';
import type { StartParts } from './app.tsx';

const RunningContext = createContext<Running | null>(null);

const hooks = startHooks({
  useRunning: () => useContext(RunningContext),
  useSyncExternalStore,
});

/**
 * The running app, for a devtool drawn in `around`: its one Runtime, the
 * Snapshot it Seeks, and how to Seek another or Fork to it.
 *
 * `null` while the server draws the page, while it hydrates, and once the app stops.
 */
export const useRuntime = hooks.useRuntime;

const drawnIn = (root: HTMLElement): DrawnRoot<ComponentChildren> => ({
  redraw: (app) => render(app, root),
  unmount: () => render(null, root),
});

/**
 * Boots the app in `#root`: hydrates the page the build drew when it is the
 * one the browser is at, and draws it fresh over the Shell's `loading`
 * otherwise, as when a host answers an unknown URL with another page.
 */
export const boot = bootWith<StartParts, ComponentChildren>({
  app: (parts, setup, running) => {
    const App = appOf(parts.routed, setup);
    return (
      <RunningContext value={running}>
        {aroundOf(parts)(<App />)}
      </RunningContext>
    );
  },
  hydrate: (root, app) => {
    hydrate(app, root);
    return drawnIn(root);
  },
  draw: (root, app) => {
    root.replaceChildren();
    render(app, root);
    return drawnIn(root);
  },
});

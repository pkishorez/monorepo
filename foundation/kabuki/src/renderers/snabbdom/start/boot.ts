import type { VNode } from 'snabbdom';
import type { AppRuntime } from '../../../shared/app/index.ts';
import { bootWith } from '../../../shared/start/app/index.ts';
import type { DrawnRoot, Running } from '../../../shared/start/app/index.ts';
import { appOf, hydrate, keyFor, mount, part, partOf } from '../view/index.ts';
import type { Drawn, MountOptions, Part, Self } from '../view/index.ts';
import { aroundOf } from './app.ts';
import type { StartParts } from './app.ts';

const RUNNING = keyFor<Running>('the running app');

const drawRunning = (part: Part, running: Running, node: VNode): Drawn => {
  part.provide(RUNNING, running);
  return node;
};

/**
 * The running app, for a devtool drawn in `around`: its one Runtime, the
 * Snapshot it Seeks, and how to Seek another or Fork to it.
 *
 * `null` while the server draws the page, while it hydrates, and once the app stops.
 */
export const readRuntime = (self: Self): AppRuntime | null => {
  const part = partOf(self);
  const running = part.find(RUNNING);
  if (!running || !part.settled) return null;
  const now = running.now();
  part.watch(running.listen, () => running.now() !== now);
  return now;
};

interface Booting {
  readonly node: VNode;
  readonly options: MountOptions;
}

const drawnBy = (
  draw: typeof mount,
  root: HTMLElement,
  { node, options }: Booting,
): DrawnRoot<Booting> => {
  const drawn = draw(root, node, options);
  return {
    redraw: (next) => drawn.redraw(next.node),
    unmount: drawn.unmount,
  };
};

/**
 * Boots the app in `#root`: hydrates the page the build drew when it is the
 * one the browser is at, and draws it fresh over the Shell's `loading`
 * otherwise, as when a host answers an unknown URL with another page.
 */
export const boot = bootWith<StartParts, Booting>({
  app: (parts, setup, running) => ({
    node: part('kabuki-running', drawRunning, [
      running,
      aroundOf(parts)(appOf(parts.routed as never, setup)()),
    ]),
    options: parts.modules ? { modules: parts.modules } : {},
  }),
  hydrate: (root, app) => drawnBy(hydrate, root, app),
  draw: (root, app) => drawnBy(mount, root, app),
});

import type { VNode } from 'snabbdom';
import type { AnyActor, SavedSnapshot } from '../../../core/index.ts';
import { createApp } from '../../../shared/app/index.ts';
import type {
  AnySetup,
  AppRuntime,
  OnLazyView,
  ProvidedBy,
  Unmet,
} from '../../../shared/app/index.ts';
import { ON_LAZY, PENDING } from './draw/index.ts';
import type { ViewOf } from './draw/index.ts';
import { drawnAs } from './kabuki.ts';
import { part, partOf } from './shared/index.ts';
import type { Drawn, Part, Self } from './shared/index.ts';

export interface AppProps {
  /** What is drawn in place of a lazy View until its code has loaded. */
  readonly fallback?: Drawn;
  /** A Snapshot to draw first, as a server drew it: taken only by an app not yet mounted that left none. */
  readonly saved?: SavedSnapshot;
  readonly onLazyView?: OnLazyView;
}

let count = 0;

export const appOf = <A extends AnyActor>(
  view: ViewOf<A>,
  setup?: AnySetup,
) => {
  const made = createApp(view, setup);
  const { subscribe } = made.app;

  const drawApp = (
    part: Part,
    fallback: Drawn,
    saved: SavedSnapshot | undefined,
    onLazyView: OnLazyView | undefined,
  ): Drawn => {
    const drawing = made.drawing(saved);
    part.provide(PENDING, fallback);
    if (onLazyView) part.provide(ON_LAZY, onLazyView);
    part.once('mounted', () => made.mount(saved));
    part.watch(subscribe, () => made.drawing(saved) !== drawing);
    return drawnAs(drawing, (drawing.view ?? view) as ViewOf<any>);
  };

  const name = `kabuki-app-${count++}` as const;
  const App = ({ fallback, saved, onLazyView }: AppProps = {}): VNode =>
    part(name, drawApp, [fallback, saved, onLazyView]);

  return Object.assign(App, {
    readRuntime: (self: Self): AppRuntime<A> => {
      const version = made.version();
      partOf(self).watch(subscribe, () => made.version() !== version);
      return made.app;
    },
  });
};

/**
 * A View as the app: its Actor's tree run on one Runtime, drawn by `App()`.
 *
 * What the tree Requires comes from `setup.layer`; leaving one out is a type
 * error. `App.readRuntime(self)` is the app, for what is drawn beside it.
 *
 * @example
 * const App = View.app(ShellView, { layer: AppLive });
 * mount(document.getElementById('root')!, App());
 */
export const app = <A extends AnyActor, S extends AnySetup = {}>(
  view: ViewOf<A>,
  setup?: S & AnySetup,
  ..._unmet: Unmet<A, ProvidedBy<S>>
) => appOf<A>(view, setup);

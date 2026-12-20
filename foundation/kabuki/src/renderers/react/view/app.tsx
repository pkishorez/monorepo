// oxlint-disable-next-line no-restricted-imports -- the app's one mount effect: counting mounts makes and lets go of the Runtime, which lives outside React.
import { Suspense, useEffect, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import type { AnyActor, SavedSnapshot } from '../../../core/index.ts';
import { createApp } from '../../../shared/app/index.ts';
import type {
  AnySetup,
  AppRuntime,
  OnLazyView,
  ProvidedBy,
  Unmet,
} from '../../../shared/app/index.ts';
import { LazyContext } from './draw/index.ts';
import type { ViewOf } from './draw/index.ts';
import { Drawn } from './kabuki.tsx';

export interface AppProps {
  readonly fallback?: ReactNode;
  /** A Snapshot to draw first, as a server drew it: taken only by an app not yet mounted that left none. */
  readonly saved?: SavedSnapshot;
  readonly onLazyView?: OnLazyView;
}

export const appOf = <A extends AnyActor>(
  view: ViewOf<A>,
  setup?: AnySetup,
) => {
  const made = createApp(view, setup);
  const { name, subscribe } = made.app;

  const App = ({ fallback = null, saved, onLazyView }: AppProps) => {
    useEffect(() => made.mount(saved), []);
    const read = () => made.drawing(saved);
    const drawing = useSyncExternalStore(subscribe, read, read);
    const drawn = (
      <Suspense fallback={fallback}>
        <Drawn drawing={drawing} view={(drawing.view ?? view) as ViewOf<any>} />
      </Suspense>
    );
    return onLazyView ? (
      <LazyContext value={onLazyView}>{drawn}</LazyContext>
    ) : (
      drawn
    );
  };

  return Object.assign(App, {
    displayName: name,
    useRuntime: (): AppRuntime<A> => {
      useSyncExternalStore(subscribe, made.version, made.version);
      return made.app;
    },
  });
};

/**
 * A View as the app: its Actor's tree run on one Runtime, drawn as one React
 * component, `<App />`.
 *
 * What the tree Requires comes from `setup.layer`; leaving out a Capability is
 * a type error.
 */
export const app = <A extends AnyActor, S extends AnySetup = {}>(
  view: ViewOf<A>,
  setup?: S & AnySetup,
  ..._unmet: Unmet<A, ProvidedBy<S>>
) => appOf<A>(view, setup);

import { directive } from 'lit-html/directive.js';
import type { DirectiveResult } from 'lit-html/directive.js';
import type { AnyActor, SavedSnapshot } from '../../../core/index.ts';
import { createApp } from '../../../shared/app/index.ts';
import type {
  AnySetup,
  AppRuntime,
  MadeApp,
  OnLazyView,
  ProvidedBy,
  Unmet,
} from '../../../shared/app/index.ts';
import { Placed, onceDrawn } from './draw/index.ts';
import type { Follow, ViewOf } from './draw/index.ts';
import { drawRoot } from './kabuki.ts';

export interface AppProps {
  /** What a lazy View under no Route shows until its code has loaded. */
  readonly fallback?: unknown;
  /** A Snapshot to draw first, as a server drew it: taken only by an app not yet mounted that left none. */
  readonly saved?: SavedSnapshot;
  readonly onLazyView?: OnLazyView;
}

/** An app to draw: `render(App(), document.body)`. */
export interface AppOf<A> {
  (props?: AppProps): DirectiveResult;
  /** The running app, for code outside the tree. */
  readonly runtime: AppRuntime<A>;
}

class AppDirective extends Placed {
  protected readonly at = undefined;
  #made: MadeApp<any> | undefined;
  #mounting: Follow = () => () => {};

  render(
    made: MadeApp<any>,
    view: ViewOf<any>,
    { saved, fallback, onLazyView }: AppProps,
  ): unknown {
    if (made !== this.#made) {
      this.#made = made;
      this.#mounting = onceDrawn(() => made.mount(saved));
    }
    this.follow(this.#mounting);
    const drawing = this.read([made.app.subscribe], () => made.drawing(saved));
    return drawRoot((drawing.view ?? view) as ViewOf<any>, drawing, {
      fallback,
      onLazyView,
    });
  }
}

const drawApp = directive(AppDirective);

export const appOf = <A extends AnyActor>(
  view: ViewOf<A>,
  setup?: AnySetup,
): AppOf<A> => {
  const made = createApp(view, setup);
  const App = (props: AppProps = {}) =>
    drawApp(made as MadeApp<any>, view as ViewOf<any>, props);
  return Object.defineProperties(App, {
    name: { value: made.app.name },
    runtime: { value: made.app, enumerable: true },
  }) as unknown as AppOf<A>;
};

/**
 * A View as the app: its Actor's tree run on one Runtime, drawn where
 * `${App()}` is in a template, or by `render(App(), element)`.
 *
 * What the tree Requires comes from `setup.layer`; leaving out a Capability is
 * a type error.
 */
export const app = <A extends AnyActor, S extends AnySetup = {}>(
  view: ViewOf<A>,
  setup?: S & AnySetup,
  ..._unmet: Unmet<A, ProvidedBy<S>>
): AppOf<A> => appOf<A>(view, setup);

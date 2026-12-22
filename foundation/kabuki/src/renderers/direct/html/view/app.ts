import type {
  AnyActor,
  Runtime,
  Snapshot,
  SavedSnapshot,
} from '../../../../core/index.ts';
import { createApp, drawingOf } from '../../../../shared/app/index.ts';
import type {
  AnySetup,
  MadeApp,
  Drawing,
  Held,
  Unmet,
  ProvidedBy,
} from '../../../../shared/app/index.ts';
import { inSvg } from './template.ts';
import { Drawn } from './draw.ts';
import { Events } from './events.ts';
import type { ViewOf } from './view.ts';

export type Setup = AnySetup & { readonly inspect?: boolean };
export interface Root<A> {
  readonly inspect?: boolean | undefined;
  readonly view: ViewOf<A>;
  readonly drawing: () => Drawing;
  readonly made?: MadeApp<A>;
  readonly saved?: SavedSnapshot | undefined;
}

export const Kabuki = <A extends AnyActor>({
  of,
  view,
  inspect,
}: {
  inspect?: boolean;
  of: Runtime<A> | Snapshot<A>;
  view: ViewOf<A>;
}): Root<A> => ({
  view,
  inspect,
  drawing: () => drawingOf(view.actor, of),
});
export const appOf = <A extends AnyActor>(view: ViewOf<A>, setup?: Setup) => {
  const made = createApp(view, setup);
  const App = ({ saved }: { saved?: SavedSnapshot } = {}): Root<A> => ({
    view,
    made,
    inspect: setup?.inspect,
    saved,
    drawing: () => made.drawing(saved),
  });
  return Object.assign(App, { runtime: made.app });
};
export const app = <A extends AnyActor, S extends Setup = {}>(
  view: ViewOf<A>,
  setup?: S & Setup,
  ..._unmet: Unmet<A, ProvidedBy<S>>
) => appOf(view, setup);

export interface Mounted<A> {
  readonly runtime: Runtime<A>;
  readonly unmount: () => void;
}
export const mountRoot = <A extends AnyActor>(
  host: Element,
  root: Root<A>,
): Mounted<A> => {
  const events = new Events(host, root.inspect);
  const end = root.made?.mount(root.saved);
  let drawn: Drawn | undefined;
  let current: Drawing | undefined;
  let closed = false;
  const draw = () => {
    if (closed) return;
    const drawing = root.drawing();
    if (current === drawing) return;
    const view = (drawing.view ?? root.view) as ViewOf<A>;
    const next = new Drawn(
      drawing.runtime.root as unknown as Held,
      view,
      events,
      drawing.live,
      undefined,
      undefined,
      inSvg(host),
    );
    if (drawn) {
      next.insert(drawn.first);
      drawn.remove();
    } else {
      const marker = host.appendChild(document.createComment(''));
      next.insert(marker);
      marker.remove();
    }
    drawn = next;
    current = drawing;
  };
  const unsubscribe = root.made?.app.subscribe(draw);
  const unmount = () => {
    if (closed) return;
    closed = true;
    unsubscribe?.();
    events.leave();
    drawn?.remove();
    end?.();
  };
  try {
    draw();
  } catch (error) {
    unmount();
    throw error;
  }
  return {
    get runtime() {
      return current!.runtime as Runtime<A>;
    },
    unmount,
  };
};
export function mount<A extends AnyActor>(
  host: Element,
  root: Root<A>,
): Mounted<A>;
export function mount<A extends AnyActor, S extends Setup = {}>(
  host: Element,
  view: ViewOf<A>,
  setup?: S & Setup,
  ...unmet: Unmet<A, ProvidedBy<S>>
): Mounted<A>;
export function mount<A extends AnyActor>(
  host: Element,
  view: ViewOf<A> | Root<A>,
  setup?: Setup,
): Mounted<A> {
  return mountRoot(host, 'drawing' in view ? view : appOf(view, setup)());
}

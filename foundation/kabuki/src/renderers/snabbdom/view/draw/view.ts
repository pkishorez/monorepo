import type { VNode } from 'snabbdom';
import type { AnyActor } from '../../../../core/index.ts';
import { Reading, keyOf } from '../../../../shared/app/index.ts';
import type {
  AnyView,
  Handle,
  Held,
  ViewProps as SharedViewProps,
} from '../../../../shared/app/index.ts';
import { handTo, part } from '../shared/index.ts';
import type { Drawn, Part, Self } from '../shared/index.ts';

/**
 * What a View draws one Instance from, narrowed by its current State: `_tag`
 * repeats the State's tag at the top so a `switch` on it narrows `state` and
 * `children` together.
 *
 * Its data is each entry as its status and value.
 */
export type ViewProps<A> = SharedViewProps<A, Self>;

/**
 * A View: called with a live Instance of its Actor, it gives the vnode that
 * draws it, to put among a parent's children: `h('ul', rows.map(RowView))`.
 *
 * A parent View hands it only the Instance. Data from the parent is its Props,
 * which the parent Actor hands it, so Update and Workers see it too.
 */
export type ViewOf<A> = ((instance: Handle<A>) => VNode) & AnyView<A>;

export const keyed = (instance: Held): string => `kabuki:${keyOf(instance)}`;

let made = 0;

/**
 * How one Actor is drawn: one function of its Instance.
 *
 * It draws again only when what it read of its own Instance changes: its Model,
 * State, Props, data or set of Children, never because its parent or a descendant did. Once the
 * Instance stops it keeps drawing its last data.
 */
export const make = <A extends AnyActor>(
  actor: A,
  draw: (self: ViewProps<A>) => Drawn,
): ViewOf<A> => {
  const name = `kabuki-view-${made++}` as const;
  const drawInstance = (part: Part, instance: Held): Drawn => {
    const reading = new Reading(instance);
    part.watch(instance.subscribe, () => reading.stale);
    return draw(handTo(part, reading.self({})) as unknown as ViewProps<A>);
  };
  const View = (instance: Handle<A>): VNode =>
    part(
      name,
      drawInstance,
      [instance as unknown as Held],
      keyed(instance as unknown as Held),
    );
  return Object.defineProperties(View, {
    actor: { value: actor, enumerable: true },
    name: { value: `${actor.name}View`, configurable: true },
  }) as ViewOf<A>;
};

const drawPart = (part: Part, draw: (self: Self) => Drawn): Drawn =>
  draw(handTo(part, {}));

/**
 * Something drawn that is no Actor's, with a `self` of its own to read by.
 *
 * Inside a View, what it reads draws it again and not the View; around an app,
 * it is how a devtool or a banner reads what it shows.
 */
export const partWith = (draw: (self: Self) => Drawn): VNode =>
  part('kabuki-part', drawPart, [draw]);

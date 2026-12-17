/* @jsxImportSource preact */
import type { ComponentChildren, CSSProperties, Ref } from 'preact';
import { memo } from 'preact/compat';
import type { AnyActor } from '../../../../core/index.ts';
import { keyOf } from '../../../../shared/app/index.ts';
import type {
  AnyView,
  Handle,
  Held,
  ViewProps as SharedViewProps,
} from '../../../../shared/app/index.ts';
import { sameGiven } from '../../../hooks/view.ts';
import { useReading } from './hooks.ts';

/**
 * What a parent may hand the root element of a View: a `ref` and a `style`,
 * to measure and animate it by.
 *
 * Typed so it spreads on any element.
 */
export interface Root {
  readonly ref: Ref<any>;
  readonly style: CSSProperties | undefined;
}

/** What Preact hands a View besides its Instance. */
export interface Own {
  /** Spread on the element the View draws as its root: `<li {...root}>`. */
  readonly root: Root;
}

/**
 * What a View draws one Instance from, narrowed by its current State: `_tag`
 * repeats the State's tag at the top so a `switch` on it narrows `state` and
 * `children` together.
 *
 * Its data is each entry as its status and value.
 */
export type ViewProps<A> = SharedViewProps<A, Own>;

/**
 * A View: a Preact component drawing one Instance of its Actor.
 *
 * A parent View hands it only where to draw: the Instance, and the `ref` and
 * `style` to animate it by. Data from the parent is its Props, which the parent
 * Actor hands it, so Update and Workers see it too.
 */
export type ViewOf<A> = ((props: {
  readonly instance: Handle<A>;
  readonly ref?: Ref<any> | undefined;
  readonly style?: CSSProperties | undefined;
}) => ComponentChildren) &
  AnyView<A>;

/**
 * How one Actor is drawn: one function of its Instance.
 *
 * It draws again only when what it read of its own Instance changes: its Model,
 * State, Props, data or set of Children, or the parent hands it a new `ref` or `style`, never
 * because a descendant did. Once the Instance stops it keeps drawing its last
 * data, so an exit animation has something to show.
 */
export const make = <A extends AnyActor>(
  actor: A,
  draw: (self: ViewProps<A>) => ComponentChildren,
): ViewOf<A> => {
  type Given = Parameters<ViewOf<A>>[0];
  const Drawn = ({ instance, ref = null, style }: Given) =>
    draw(
      useReading(instance as unknown as Held).self({
        root: { ref, style },
      }) as ViewProps<A>,
    );
  const View = memo(
    (given: Given) => <Drawn key={keyOf(given.instance)} {...given} />,
    sameGiven as (a: object, b: object) => boolean,
  );
  Object.defineProperties(View, {
    actor: { value: actor, enumerable: true },
    displayName: { get: () => `${actor.name}View`, configurable: true },
  });
  return View as unknown as ViewOf<A>;
};

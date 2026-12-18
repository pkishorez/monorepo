import { Fragment, memo, useCallback } from 'react';
import type { CSSProperties, FragmentInstance, ReactNode, Ref } from 'react';
import type {} from 'react-dom';
import type { AnyActor } from '../../../../core/index.ts';
import { keyOf, placed } from '../../../../shared/app/index.ts';
import type {
  AnyView,
  Handle,
  Held,
  ViewProps as SharedViewProps,
} from '../../../../shared/app/index.ts';
import { sameGiven } from '../../../hooks/view.ts';
import { useReading } from './hooks.ts';

/**
 * What a parent may hand the root element of a View: the `ref` and `style`
 * Framer Motion animates through.
 *
 * Typed so it spreads on any element.
 */
export interface Root {
  readonly ref: Ref<never> | undefined;
  readonly style: CSSProperties | undefined;
}

/** What React hands a View besides its Instance. */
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
 * A View: a React component drawing one Instance of its Actor.
 *
 * A parent View hands it only where to draw: the Instance, and the `ref` and
 * `style` to animate it by. Data from the parent is its Props, which the parent
 * Actor hands it, so Update and Workers see it too.
 */
export type ViewOf<A> = ((props: {
  readonly instance: Handle<A>;
  readonly ref?: Ref<Element> | undefined;
  readonly style?: CSSProperties | undefined;
}) => ReactNode) &
  AnyView<A>;

const usePlace = (instance: object) =>
  useCallback(
    (drawn: FragmentInstance | null) =>
      drawn
        ? placed(instance, {
            boxes: () =>
              drawn
                .getClientRects()
                .map(({ x, y, width, height }) => ({ x, y, width, height })),
            reveal: () => drawn.scrollIntoView(),
          })
        : undefined,
    [instance],
  );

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
  draw: (self: ViewProps<A>) => ReactNode,
): ViewOf<A> => {
  type Given = Parameters<ViewOf<A>>[0];
  const Drawn = ({ instance, ref, style }: Given) => (
    <Fragment ref={usePlace(instance)}>
      {draw(
        useReading(instance as unknown as Held).self({
          root: { ref: ref as Ref<never>, style },
        }) as ViewProps<A>,
      )}
    </Fragment>
  );
  const View = memo(
    (given: Given & { readonly key?: never }) => (
      <Drawn key={keyOf(given.instance)} {...given} />
    ),
    sameGiven,
  );
  Object.defineProperties(View, {
    actor: { value: actor, enumerable: true },
    displayName: { get: () => `${actor.name}View`, configurable: true },
  });
  return View as unknown as ViewOf<A>;
};

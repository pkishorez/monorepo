import type { VNode } from 'snabbdom';
import type { AnyActor } from '../../../../core/index.ts';
import { asLazy, codeOf } from '../../../../shared/app/index.ts';
import type {
  Handle,
  Held,
  LazyCode,
  LazyOptions,
  OnLazyView,
} from '../../../../shared/app/index.ts';
import { keyFor, part } from '../shared/index.ts';
import type { Drawn, Part } from '../shared/index.ts';
import { keyed } from './view.ts';
import type { ViewOf } from './view.ts';

export type LazyView<A> = ViewOf<A> & LazyCode;

export const ON_LAZY = keyFor<OnLazyView>('told of lazy Views');
export const PENDING = keyFor<Drawn>('what waits for code');

let made = 0;

/**
 * A View of `actor` loaded when first drawn: `load` imports a module whose
 * default export is the View, made with `View.make`.
 *
 * The Actor is named here so the View can be found by it, and preloaded, before
 * its code is there. Until then the nearest `pending` or `fallback` is drawn in
 * its place.
 */
export const lazy = <A extends AnyActor>(
  actor: A,
  load: () => Promise<{ readonly default: ViewOf<A> }>,
  options: LazyOptions = {},
): LazyView<A> => {
  const code = codeOf(load);
  const name = `kabuki-lazy-${made++}` as const;
  const draw = (part: Part, instance: Handle<A>): Drawn => {
    part.find(ON_LAZY)?.(self);
    const Loaded = code.view();
    if (Loaded) return Loaded(instance);
    part.once(load, () => {
      code.preload().then(
        () => part.drawAgain(),
        (error: unknown) => part.stage.failed(part, error),
      );
    });
    return part.find(PENDING);
  };
  const Lazy = (instance: Handle<A>): VNode =>
    part(name, draw, [instance], keyed(instance as unknown as Held));
  const self: LazyView<A> = asLazy(Lazy, actor, code, options);
  return self;
};

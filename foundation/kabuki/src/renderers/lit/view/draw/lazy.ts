import { directive } from 'lit-html/directive.js';
import type { AnyActor } from '../../../../core/index.ts';
import { asLazy, codeOf } from '../../../../shared/app/index.ts';
import type {
  AnyLazyView,
  Handle,
  Held,
  LazyCode,
  LazyOptions,
} from '../../../../shared/app/index.ts';
import { apps, nearest, pendingOf } from './around.ts';
import { Placed } from './place.ts';
import type { Follow } from './place.ts';
import { ownTemplate } from './view.ts';
import type { ViewOf } from './view.ts';

export type LazyView<A> = ViewOf<A> & LazyCode;

class LazyDirective extends Placed {
  protected at: Held | undefined;

  render(
    lazy: AnyLazyView,
    loadedView: () => ViewOf<AnyActor> | undefined,
    instance: Held,
  ): unknown {
    this.at = instance;
    nearest(apps, instance)?.onLazyView?.(lazy);
    const loading: Follow = (changed) => {
      let wanted = true;
      lazy.preload().then(
        () => wanted && changed(),
        (error: unknown) => wanted && this.fail(error),
      );
      return () => {
        wanted = false;
      };
    };
    const View = loadedView() ?? this.read([loading], loadedView);
    return View ? View(instance as never) : pendingOf(instance);
  }
}

const drawLazy = directive(LazyDirective);

/**
 * A View of `actor` loaded when first drawn: `load` imports a module whose
 * default export is the View, made with `View.make`.
 *
 * Until then its Route's `pending`, or the app's `fallback`, is in its place.
 * The Actor is named here so the View can be found by it, and preloaded,
 * before its code is there.
 */
export const lazy = <A extends AnyActor>(
  actor: A,
  load: () => Promise<{ readonly default: ViewOf<A> }>,
  options: LazyOptions = {},
): LazyView<A> => {
  const code = codeOf(load);
  const Lazy = (instance: Handle<A>) =>
    ownTemplate(
      drawLazy(self, code.view as never, instance as unknown as Held),
    );
  Object.defineProperty(Lazy, 'name', { value: `Lazy(${actor.name}View)` });
  const self: LazyView<A> = asLazy(Lazy, actor, code, options);
  return self;
};

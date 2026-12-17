/* @jsxImportSource preact */
import { createContext } from 'preact';
import { useContext } from 'preact/hooks';
import type { AnyActor } from '../../../../core/index.ts';
import { asLazy, codeOf } from '../../../../shared/app/index.ts';
import type {
  LazyCode,
  LazyOptions,
  OnLazyView,
} from '../../../../shared/app/index.ts';
import type { ViewOf } from './view.tsx';

export type LazyView<A> = ViewOf<A> & LazyCode;

export const LazyContext = createContext<OnLazyView | undefined>(undefined);

/**
 * A View of `actor` loaded when first drawn: `load` imports a module whose
 * default export is the View, made with `View.make`.
 *
 * The Actor is named here so the View can be found by it, and preloaded, before
 * its code is there.
 */
export const lazy = <A extends AnyActor>(
  actor: A,
  load: () => Promise<{ readonly default: ViewOf<A> }>,
  options: LazyOptions = {},
): LazyView<A> => {
  const code = codeOf(load);
  let failed: { readonly error: unknown } | undefined;
  const wait = (): never => {
    if (failed) {
      const { error } = failed;
      failed = undefined;
      throw error;
    }
    throw code.preload().catch((error: unknown) => {
      failed = { error };
    });
  };
  const Lazy = (props: Parameters<ViewOf<A>>[0]) => {
    useContext(LazyContext)?.(self);
    const Loaded = code.view() ?? wait();
    return <Loaded {...props} />;
  };
  Lazy.displayName = `Lazy(${actor.name}View)`;
  const self: LazyView<A> = asLazy(Lazy, actor, code, options);
  return self;
};

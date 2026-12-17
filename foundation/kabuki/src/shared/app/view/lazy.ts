import type { AnyActor } from '../../../core/index.ts';

/** What a lazy View says of its code, whatever draws it. */
export interface LazyCode {
  /** What the View is known by across server and browser, if it was given one: its module, for Start. */
  readonly id: string | undefined;
  /** Load its code now; resolves once it is loaded, at once if it already is. */
  readonly preload: () => Promise<void>;
  /** Whether its code is loaded, so drawing it does not wait. */
  readonly loaded: boolean;
}

/** Any lazy View: the Actor it draws, and its code. */
export interface AnyLazyView extends LazyCode {
  readonly actor: AnyActor;
}

/** Told each lazy View as it is drawn: how a page drawn at the build knows which chunks it needs. */
export type OnLazyView = (view: AnyLazyView) => void;

export interface LazyOptions {
  /** What the View is known by across server and browser: Start's Vite plugin gives its module's id. */
  readonly id?: string;
}

const KEY = Symbol.for('@kestack/kabuki/lazy-views');
const byId = (): Map<string, AnyLazyView> => {
  const global = globalThis as { [KEY]?: Map<string, AnyLazyView> };
  return (global[KEY] ??= new Map());
};

export interface Code<V> {
  readonly view: () => V | undefined;
  readonly preload: () => Promise<void>;
}

export const codeOf = <V>(
  load: () => Promise<{ readonly default: V }>,
): Code<V> => {
  let view: V | undefined;
  let loading: Promise<void> | undefined;
  return {
    view: () => view,
    preload: () =>
      (loading ??= load().then(
        (module) => {
          view = module.default;
        },
        (error: unknown) => {
          loading = undefined;
          throw error;
        },
      )),
  };
};

export const asLazy = <V extends object, A extends AnyActor>(
  View: V,
  actor: A,
  code: Code<unknown>,
  { id }: LazyOptions,
): V & LazyCode & { readonly actor: A } => {
  const self = Object.defineProperties(View, {
    actor: { value: actor, enumerable: true },
    id: { value: id, enumerable: true },
    preload: { value: code.preload, enumerable: true },
    loaded: { get: () => code.view() !== undefined, enumerable: true },
  }) as V & LazyCode & { readonly actor: A };
  if (id !== undefined) byId().set(id, self);
  return self;
};

/** Preload every lazy View made with one of these ids; an id no lazy View was made with is skipped. */
export const preload = async (ids: Iterable<string>): Promise<void> => {
  const views = byId();
  await Promise.all(
    [...ids].flatMap((id) => {
      const view = views.get(id);
      return view ? [view.preload()] : [];
    }),
  );
};

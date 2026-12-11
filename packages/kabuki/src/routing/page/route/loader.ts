import { Schema } from 'effect';
import type { Effect } from 'effect';

export type RenderMode = 'static' | 'dynamic' | 'client';

export type SaidMode = 'dynamic' | 'client';

export const MODES: ReadonlyArray<RenderMode> = ['static', 'dynamic', 'client'];

/** A Loader's answer: the place it was asked for is not found. */
export class NotFoundError extends Schema.TaggedError<NotFoundError>()(
  'NotFound',
  {},
) {}

/**
 * A Loader's answer: go elsewhere instead, to a Route of the app or, with
 * `href`, to a URL outside it.
 *
 * Plain data, so it travels as it is; a Routes tree can check the Route with
 * its `route` Schema. `permanent` is a `308` on the server rather than a `302`.
 */
export class RedirectError extends Schema.TaggedError<RedirectError>()(
  'Redirect',
  {
    route: Schema.optionalKey(Schema.Unknown),
    href: Schema.optionalKey(Schema.String),
    permanent: Schema.optionalKey(Schema.Boolean),
  },
) {}

export type RedirectTo<R = any> = RedirectError & { readonly route?: R };

export type LoadError<R = unknown> = NotFoundError | RedirectTo<R>;

export type Target =
  | { readonly route: unknown; readonly href?: undefined }
  | { readonly href: string; readonly route?: undefined };

export type Outcome =
  | { readonly _tag: 'Loaded'; readonly data: unknown }
  | { readonly _tag: 'NotFound' }
  | ({ readonly _tag: 'Redirect'; readonly permanent?: boolean } & Target)
  | { readonly _tag: 'Broken'; readonly reason: string };

export interface PlaceType {
  readonly name: string;
  readonly params: object;
  readonly input: unknown;
  readonly mode: RenderMode;
  readonly lists: boolean;
}

export type LoadOf<
  X extends PlaceType,
  R = unknown,
> = X['mode'] extends 'static'
  ? (params: X['params']) => Effect.Effect<X['input'], LoadError<R>, any>
  : (
      params: X['params'],
      request: Request,
    ) => Effect.Effect<X['input'], LoadError<R>, any>;

export type PathsOf<X extends PlaceType> = () => Effect.Effect<
  ReadonlyArray<X['params']>,
  unknown,
  any
>;

export type LoaderOf<
  X extends PlaceType,
  R = unknown,
> = X['mode'] extends 'static'
  ? X['lists'] extends true
    ? [X['input']] extends [never]
      ? { readonly paths: PathsOf<X> }
      : { readonly paths: PathsOf<X>; readonly load: LoadOf<X, R> }
    : LoadOf<X, R> | { readonly load: LoadOf<X, R> }
  : LoadOf<X, R> | { readonly load: LoadOf<X, R> };

type Written<X extends PlaceType> = [X['input']] extends [never]
  ? X['mode'] extends 'static'
    ? X['lists']
    : false
  : true;

export type LoadersOf<X extends PlaceType, R = unknown> = {
  readonly [P in X as Written<P> extends true ? P['name'] : never]: LoaderOf<
    P,
    R
  >;
};

export type RequiredToLoad<E> =
  | (E extends (...args: never) => Effect.Effect<any, any, infer R> ? R : never)
  | (E extends {
      readonly load: (...args: never) => Effect.Effect<any, any, infer R>;
    }
      ? R
      : never);

export type RequiredBy<E> =
  | RequiredToLoad<E>
  | (E extends {
      readonly paths: (...args: never) => Effect.Effect<any, any, infer R>;
    }
      ? R
      : never);

export type AnyLoad = (
  params: never,
  request: Request,
) => Effect.Effect<unknown, LoadError, any>;

export type AnyPaths = () => Effect.Effect<
  ReadonlyArray<Readonly<Record<string, unknown>>>,
  unknown,
  any
>;

export type AnyLoader =
  | AnyLoad
  | { readonly load?: AnyLoad; readonly paths?: AnyPaths };

export const loadOf = (loader: AnyLoader | undefined): AnyLoad | undefined =>
  typeof loader === 'function' ? loader : loader?.load;

export const pathsOf = (loader: AnyLoader | undefined): AnyPaths | undefined =>
  typeof loader === 'function' ? undefined : loader?.paths;

declare const STATIC: unique symbol;

export type Loaders<L, Static extends string> = L & {
  readonly [STATIC]?: { readonly names: Static };
};

export type StaticOf<L> = L extends {
  readonly [STATIC]?: { readonly names: infer S extends string };
}
  ? S
  : keyof L & string;

export type Exactly<L, Wanted extends PropertyKey> = L & {
  readonly [K in Exclude<keyof L & string, Wanted>]: {
    readonly 'is not a place with data, nor a static one with paths to list': K;
  };
} & ([Exclude<Wanted, keyof L>] extends [never]
    ? unknown
    : {
        readonly 'these places have data, or paths to list, and no Loader': Exclude<
          Wanted,
          keyof L
        >;
      });

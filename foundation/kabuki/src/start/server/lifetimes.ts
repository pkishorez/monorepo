import { Effect, Layer, Scope } from 'effect';
import type { Context } from 'effect';
import { Env, Request, ResponseHeaders } from './layers.ts';
import type { Layers } from './layers.ts';

type Made = Layer.Layer<any, unknown, never>;

export interface Asked {
  readonly env: unknown;
  readonly request: globalThis.Request;
  readonly headers: Headers;
  readonly visitor: boolean;
}

export const lifetimes = (layers: Layers) => {
  let kept: Promise<Context.Context<any>> | undefined;
  const once = (env: unknown) => {
    if (!kept) {
      const layer = (layers.layer ?? Layer.empty) as Layer.Layer<
        any,
        unknown,
        Env
      >;
      const making = Effect.runPromise(
        Layer.buildWithScope(
          layer.pipe(Layer.provide(Layer.succeed(Env, env))),
          Scope.makeUnsafe(),
        ),
      );
      kept = making;
      making.catch(() => {
        if (kept === making) kept = undefined;
      });
    }
    return kept;
  };

  return (asked: Asked): Layer.Layer<any, never, never> =>
    Layer.unwrap(
      Effect.promise(() => once(asked.env)).pipe(
        Effect.map((context): Made => {
          const shared = Layer.merge(
            Layer.succeedContext(context),
            Layer.succeed(Env, asked.env),
          );
          if (!asked.visitor) return shared;
          const above = Layer.mergeAll(
            shared,
            Layer.succeed(Request, asked.request),
            Layer.succeed(ResponseHeaders, {
              append: (name, value) =>
                Effect.sync(() => asked.headers.append(name, value)),
            }),
          );
          return layers.visitor
            ? (layers.visitor as Made).pipe(Layer.provideMerge(above))
            : above;
        }),
      ),
    ).pipe(Layer.orDie) as Layer.Layer<any, never, never>;
};

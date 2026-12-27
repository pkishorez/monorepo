import { Context, Effect, Layer, Stream } from 'effect';
import type { Schema, Scope } from 'effect';
import type { Entity as Saved } from '@kestack/std-toolkit/core';
import type {
  AppContract,
  AppParts,
  Collection,
  Entity,
  Input,
  Mutation,
  Refused,
  Single,
} from '../app-contract/index.ts';
import type { ChangeFeed } from './changes.ts';

type Given<I extends Input> = Schema.Struct<I>['Type'];

type HandlerOf<Part> =
  Part extends Collection<infer E>
    ? ChangeFeed<E['Type'], Refused, any>
    : Part extends Single<infer I, infer O, infer Live>
      ? Live extends true
        ? (input: Given<I>) => Stream.Stream<O['Type'], Refused, any>
        : (input: Given<I>) => Effect.Effect<O['Type'], Refused, any>
      : Part extends Mutation<infer I, infer E>
        ? (
            input: Given<I>,
          ) => Effect.Effect<
            E extends Entity ? Saved<E['Type']> : void,
            Refused,
            any
          >
        : never;

/** What answers each part of a contract: a collection's `ChangeFeed`, and a function for the rest. */
export type HandlersOf<Parts extends AppParts> = {
  readonly [Name in keyof Parts]: HandlerOf<Parts[Name]>;
};

type ServicesOf<Handlers> = {
  [Name in keyof Handlers]: Handlers[Name] extends ChangeFeed<any, any, infer R>
    ? R
    : Handlers[Name] extends (...args: any) => Effect.Effect<any, any, infer R>
      ? R
      : Handlers[Name] extends (
            ...args: any
          ) => Stream.Stream<any, any, infer R>
        ? R
        : never;
}[keyof Handlers];

/** The handlers of a contract with these parts. */
export interface AppHandlers<Parts extends AppParts> {
  readonly '~parts': Parts;
}

export interface ReadyHandlers {
  readonly feed: (name: string) => ChangeFeed<object, Refused, never>;
  readonly answer: (
    name: string,
  ) => (input: unknown) => Effect.Effect<unknown, Refused>;
  readonly follow: (
    name: string,
  ) => (input: unknown) => Stream.Stream<object, Refused>;
}

const AnyHandlers = Context.Service<unknown, ReadyHandlers>(
  'ConnectSdk/server/AppHandlers',
);

export const handlersOf = <Parts extends AppParts>(): Context.Key<
  AppHandlers<Parts>,
  ReadyHandlers
> => AnyHandlers as never;

/**
 * The Layer that answers a contract, for its UI and for an AI alike.
 *
 * `build` is the handlers, or an Effect that makes them: what its Scope holds,
 * such as a Kabuki Runtime, lives as long as the server.
 */
export const appHandlersLayer = <
  Parts extends AppParts,
  Handlers extends HandlersOf<Parts>,
  E = never,
  R = never,
>(
  _contract: AppContract<Parts>,
  build: Handlers | Effect.Effect<Handlers, E, R>,
): Layer.Layer<
  AppHandlers<Parts>,
  E,
  Exclude<R, Scope.Scope> | ServicesOf<Handlers>
> =>
  Layer.effect(handlersOf<Parts>())(
    Effect.gen(function* () {
      const handlers: Record<string, any> = Effect.isEffect(build)
        ? yield* build as Effect.Effect<Handlers, E, R>
        : (build as Handlers);
      const services = yield* Effect.context<never>();
      return {
        feed: (name) => {
          const { page, notices } = handlers[name];
          return {
            page: (after) => Effect.provideContext(page(after), services),
            notices,
          };
        },
        answer: (name) => (input) =>
          Effect.provideContext(handlers[name](input), services),
        follow: (name) => (input) =>
          Stream.provideContext(handlers[name](input), services),
      } as ReadyHandlers;
    }),
  ) as never;

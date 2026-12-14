import type { Effect, Schema } from 'effect';
import type { ReactNode } from 'react';
import type { Risk } from '@kestack/connect-plugin-contract/shared';
import type {
  Action,
  AnyDefinition,
  Fields,
} from '@kestack/connect-plugin-contract';
import type { Transport } from './transport.js';

type AnyMutation = Action<string, any, any, any, any>;

export type CardInput<A> = 0 extends 1 & A
  ? any
  : A extends Action<any, infer I, any, any, any>
    ? [I] extends [Fields]
      ? Schema.Struct<I>['Type']
      : void
    : never;

export interface CardAt {
  readonly computer: string;
}

export interface CardProps<A extends AnyMutation, D> {
  readonly input: CardInput<A>;
  readonly data: D;
}

export interface Card<A extends AnyMutation = AnyMutation, D = unknown> {
  readonly _tag: 'Card';
  readonly action: A['name'];
  readonly risk: Risk;
  readonly load:
    | ((
        input: CardInput<A>,
        at: CardAt,
      ) => Effect.Effect<D, unknown, Transport>)
    | undefined;
  readonly render: (props: CardProps<A, D>) => ReactNode;
}

export type AnyCard = Card<any, any>;

function forAction<A extends AnyMutation, D>(
  action: A,
  options: {
    readonly load: (
      input: CardInput<A>,
      at: CardAt,
    ) => Effect.Effect<D, unknown, Transport>;
    readonly render: (props: CardProps<A, D>) => ReactNode;
  },
): Card<A, D>;
function forAction<A extends AnyMutation>(
  action: A,
  options: {
    readonly render: (props: CardProps<A, undefined>) => ReactNode;
  },
): Card<A, undefined>;
function forAction(
  action: AnyMutation,
  options: {
    readonly load?: (
      input: any,
      at: CardAt,
    ) => Effect.Effect<unknown, unknown, Transport>;
    readonly render: (props: any) => ReactNode;
  },
): AnyCard {
  if (action.kind !== 'mutation')
    throw new Error(
      `${action.name} is a query: a Card shows a mutation before it runs`,
    );
  return {
    _tag: 'Card',
    action: action.name,
    risk: action.risk,
    load: options.load,
    render: options.render,
  };
}

export const Card = { for: forAction } as const;

export const cardsOf = (
  definition: AnyDefinition,
  cards: ReadonlyArray<AnyCard>,
): ReadonlyMap<string, AnyCard> => {
  const named = new Map<string, AnyCard>();
  for (const card of cards) {
    if (!definition.actions.some(({ name }) => name === card.action))
      throw new Error(
        `A Card is for ${card.action}, which ${definition.name} does not declare`,
      );
    if (named.has(card.action))
      throw new Error(`Two Cards are for ${card.action}: give each one Card`);
    named.set(card.action, card);
  }
  return named;
};

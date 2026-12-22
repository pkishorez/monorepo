import { Effect, Layer, Schema, Stream, SubscriptionRef } from 'effect';
import { KabukiSession } from '@kestack/devtools-kabuki/devtools';
import type { Action, Branch } from '@kestack/devtools-kabuki/devtools';

const Added = Schema.Struct({ _tag: Schema.Literal('ProductAdded') });

const PLAIN = { kind: 'struct', fields: [] } as const;

const branch = (address: string, given: Partial<Branch> = {}): Branch => ({
  address,
  actor: address.split('/').at(-1)!,
  slot: null,
  state: 'Open',
  states: 0,
  busy: false,
  drawn: true,
  actions: { can: 0, all: 0 },
  children: [],
  ...given,
});

const treeOf = (cart: string) =>
  branch('Shop', {
    children: [
      branch('Shop/Products', { slot: 'products' }),
      branch('Shop/Cart', {
        slot: 'cart',
        state: cart,
        states: 2,
        actions: { can: cart === 'Filled' ? 2 : 1, all: 2 },
      }),
    ],
  });

const actionsOf = (address: string, cart: string): ReadonlyArray<Action> =>
  address !== 'Shop/Cart'
    ? []
    : [
        {
          tag: 'ProductAdded',
          title: 'Add a product',
          description: 'Puts one more product in the cart',
          payload: PLAIN,
          can: true,
        },
        {
          tag: 'Emptied',
          title: 'Empty the cart',
          description: 'Takes everything out of the cart',
          payload: PLAIN,
          can: cart === 'Filled',
        },
      ];

export const shopSession = Layer.effect(KabukiSession)(
  Effect.map(SubscriptionRef.make('Empty'), (cart) => ({
    history: () => Stream.never,
    step: () => Effect.never,
    look: () => Effect.never,
    outline: () => SubscriptionRef.changes(cart).pipe(Stream.map(treeOf)),
    actions: ({ address }) =>
      SubscriptionRef.changes(cart).pipe(
        Stream.map((now) => actionsOf(address, now)),
      ),
    mark: () => Stream.never,
    send: ({ message }) =>
      SubscriptionRef.set(
        cart,
        Schema.is(Added)(message) ? 'Filled' : 'Empty',
      ).pipe(Effect.as('handled' as const)),
    world: () => Stream.concat(Stream.make([]), Stream.never),
    control: () => Effect.succeed('done' as const),
    startOver: () => Effect.void,
    link: () => Stream.never,
    scenes: () => Effect.succeed([]),
    play: () => Effect.never,
    evaluate: () => Effect.never,
    takeOver: () => Effect.void,
    rename: () => Effect.void,
    retry: () => Effect.void,
    dialAt: () => Effect.void,
    pick: () => Effect.succeed({ address: null }),
  })),
);

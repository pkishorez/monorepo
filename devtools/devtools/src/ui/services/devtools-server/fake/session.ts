import { Effect, Layer, Schema, Stream, SubscriptionRef } from 'effect';
import {
  FlowRefused,
  KabukiSession,
  MoveRefused,
} from '@kestack/devtools-kabuki/devtools';
import type {
  Action,
  Branch,
  FakeNow,
  ListedScene,
  PossibleMove,
} from '@kestack/devtools-kabuki/devtools';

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

const STOCK: FakeNow = {
  name: 'stock',
  state: PLAIN,
  value: { products: 3 },
  initial: { products: 3 },
  controls: [{ name: 'RanOut', payload: PLAIN }],
};

const SCENES: ReadonlyArray<ListedScene> = [
  {
    id: 'opens',
    name: 'Opens the shop',
    depth: 0,
    parent: null,
    actor: 'Shop',
  },
  {
    id: 'opens/adds-a-product',
    name: 'adds a product',
    depth: 1,
    parent: 'opens',
    actor: 'Cart',
  },
];

const movesWhile = (cart: string): ReadonlyArray<PossibleMove> => [
  {
    id: cart === 'Empty' ? 'Cart/is-filled' : 'Cart/is-emptied',
    name: cart === 'Empty' ? 'The cart is filled' : 'The cart is emptied',
    about: null,
    actor: 'Cart',
    path: 'Shop/Cart',
    steps: [
      { label: 'wait 1s', isGap: true },
      { label: 'click button "Cart"', isGap: false },
    ],
  },
];

export const shopSession = (isOnFakes: boolean) =>
  Layer.effect(KabukiSession)(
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
      world: () =>
        Stream.concat(Stream.make(isOnFakes ? [STOCK] : []), Stream.never),
      moves: () =>
        SubscriptionRef.changes(cart).pipe(
          Stream.map((now) => (isOnFakes ? movesWhile(now) : [])),
        ),
      move: ({ id, speed }) =>
        Stream.unwrap(
          Effect.map(SubscriptionRef.get(cart), (now) => {
            const move = movesWhile(now).find((one) => one.id === id);
            return move === undefined
              ? Stream.fail(
                  new MoveRefused({
                    id,
                    at: null,
                    reason: 'It cannot happen now',
                  }),
                )
              : Stream.fromIterable(
                  move.steps.map(({ label }, at) => ({
                    at,
                    total: move.steps.length,
                    label,
                  })),
                ).pipe(
                  Stream.tap(({ at }) =>
                    at === 0
                      ? Effect.void
                      : Effect.andThen(
                          Effect.sleep(`${speed} seconds`),
                          SubscriptionRef.set(
                            cart,
                            now === 'Empty' ? 'Filled' : 'Empty',
                          ),
                        ),
                  ),
                );
          }),
        ),
      control: () => Effect.succeed('done' as const),
      startOver: () => Effect.void,
      link: () => Stream.never,
      scenes: () => Effect.succeed(isOnFakes ? SCENES : []),
      play: ({ id }) =>
        SubscriptionRef.set(cart, id === 'opens' ? 'Empty' : 'Filled').pipe(
          Effect.as({ id, ok: true, scenes: [], failure: null }),
        ),
      flows: () => Effect.succeed({ flows: [], openings: [], steps: [] }),
      playFlow: () =>
        Stream.fail(new FlowRefused({ reason: 'This app has no flows' })),
      setFlowSpeed: () => Effect.void,
      evaluate: () => Effect.never,
      takeOver: () => Effect.void,
      rename: () => Effect.void,
      retry: () => Effect.void,
      dialAt: () => Effect.void,
      pick: () => Effect.succeed({ address: null }),
    })),
  );

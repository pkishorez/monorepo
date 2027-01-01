import { Effect, Layer, Schema, Stream, SubscriptionRef } from 'effect';
import { KabukiSession } from '@kestack/devtools-kabuki/devtools';
import type {
  Action,
  Branch,
  FakeNow,
  ListedFlows,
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

const NO_FLOWS: ListedFlows = { flows: [], openings: [], steps: [] };

const FLOWS: ListedFlows = {
  flows: [
    {
      id: 'fills-the-cart',
      kind: 'flow',
      name: 'Fills the cart',
      depth: 0,
      parent: null,
      story: ['opens', 'adds'],
    },
  ],
  openings: [
    {
      id: 'opens',
      name: 'Opens the shop',
      at: 'Shop',
      starts: 'an empty cart',
      gives: [],
      do: [],
    },
  ],
  steps: [
    {
      id: 'adds',
      name: 'Adds a product',
      about: null,
      from: 'Shop',
      to: 'Shop',
      needs: [],
      gives: [],
      ends: [],
      unless: [],
      do: ['Taps “Add”'],
    },
  ],
};

export const shopSession = (onFakes: Effect.Effect<boolean>) =>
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
        Stream.concat(
          Stream.fromEffect(
            Effect.map(onFakes, (isOnFakes) => (isOnFakes ? [STOCK] : [])),
          ),
          Stream.never,
        ),
      control: () => Effect.succeed('done' as const),
      startOver: () => Effect.void,
      link: () => Stream.never,
      flows: () =>
        Effect.map(onFakes, (isOnFakes) => (isOnFakes ? FLOWS : NO_FLOWS)),
      playFlow: ({ story }) =>
        Stream.unwrap(
          Effect.as(
            SubscriptionRef.set(
              cart,
              story.includes('adds') ? 'Filled' : 'Empty',
            ),
            Stream.make({
              _tag: 'Ended' as const,
              report: {
                ok: true,
                steps: story.map((id, at) => ({
                  id,
                  name: id,
                  ok: true,
                  from: at,
                  to: at + 1,
                })),
                failure: null,
              },
            }),
          ),
        ),
      setFlowSpeed: () => Effect.void,
      flowSound: () => Effect.succeed(false),
      setFlowSound: () => Effect.void,
      evaluate: () => Effect.never,
      takeOver: () => Effect.void,
      rename: () => Effect.void,
      retry: () => Effect.void,
      dialAt: () => Effect.void,
      pick: () => Effect.succeed({ address: null }),
    })),
  );

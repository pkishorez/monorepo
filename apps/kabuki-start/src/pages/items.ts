import { Schema } from 'effect';
import { Page } from '@kestack/kabuki/routing';
import { about } from './shared/metadata/index.ts';

export const Item = Page.define({
  path: '/:id',
  params: { id: Schema.FiniteFromString },
  render: 'dynamic',
  staleTime: 30_000,
  loader: Schema.Struct({
    id: Schema.Number,
    name: Schema.String,
    at: Schema.Number,
  }),
  metadata: ({ id }, item) =>
    about(
      `/items/${id}`,
      item?.name ?? `Item ${id}`,
      'An item, preloaded on hover.',
    ),
});

export const Items = Page.define({
  path: '/items',
  loader: Schema.Struct({
    items: Schema.Array(
      Schema.Struct({ id: Schema.Number, name: Schema.String }),
    ),
  }),
  pages: { Item },
  metadata: about(
    '/items',
    'Preloading',
    'Links that load the next page while you hover, so the click arrives at once.',
  ),
});

export const ItemLive = Item.build();
export const ItemsLive = Items.build({ pages: { Item: ItemLive } });

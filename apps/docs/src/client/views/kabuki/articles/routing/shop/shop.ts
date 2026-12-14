import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Navigation, Route, Router } from '@kestack/kabuki/next/routing';

export const Item = Schema.Struct({
  id: Schema.Number,
  name: Schema.String,
  price: Schema.Number,
});

// The shop's places, written apart from any Actor. A Route with `data`
// has Static Data: one JSON file for each of its paths.
export const routes = Router.define(
  {
    Products: Route.at('/products', {
      data: Schema.Struct({ items: Schema.Array(Item) }),
      metadata: { title: 'Products' },
      children: {
        // One product, at /products/2: the URL holds '2', the Route the number 2.
        Product: Route.at('/:id', {
          params: { id: Schema.FiniteFromString },
          data: Item,
          metadata: ({ params, data }) => ({
            title: data?.name ?? `Product ${params.id}`,
          }),
        }),
      },
    }),
    Thanks: Route.at('/thanks', { metadata: { title: 'Thank you' } }),
  },
  {
    metadata: { title: 'Shop' },
    notFound: { title: 'Not found' },
    // `/` is never a place: it always goes to the list.
    redirect: { '/': (r) => r.Products() },
  },
);

export type ShopRoute = typeof routes.schema.Type;

// One plain Actor per screen. None of them knows its URL: what it shows
// comes in as Props.
// The root: the frame every page of the shop is drawn in.
export const Shop = Actor.define('Shop', {}).build({});

export const Products = Actor.define('Products', {
  props: { items: Schema.Array(Item) },
}).build({});

export const Product = Actor.define('Product', {
  requires: [Navigation],
  props: { item: Item },
  message: { Bought: {} },
}).build({
  on: {
    // Buying moves the app. The order is done, so Back skips this page.
    Bought: () => ({ command: Router.replace(routes.Thanks()) }),
  },
});

export const Thanks = Actor.define('Thanks', {}).build({});

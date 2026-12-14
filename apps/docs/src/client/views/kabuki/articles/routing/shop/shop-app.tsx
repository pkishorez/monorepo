import type { ReactNode } from 'react';
import { View } from '@kestack/kabuki/react';
import { Router } from '@kestack/kabuki/next/routing';
import type { ErrorProps } from '@kestack/kabuki/next/routing/types';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import { ArrowLeftIcon, ArrowRightIcon } from 'lucide-react';
import { files } from './files.ts';
import { Product, Products, Shop, Thanks, routes } from './shop.ts';
import type { ShopRoute } from './shop.ts';

/*
 * The shop's Views. The window's URL never changes, so the shop draws
 * its own bar: Back, Forward, the page's title and its URL, and under it
 * the Route the Router holds, written as code makes it.
 */

/** A Route as code makes it: `routes.Products.Product({ id: 2 })`. */
const written = (route: ShopRoute | null) => {
  if (!route) return 'null';
  const names: Array<string> = [];
  const params: Array<string> = [];
  let level: ShopRoute | ShopRoute['child'] | undefined = route;
  while (level) {
    names.push(level._tag);
    for (const [key, value] of Object.entries(level.params))
      params.push(`${key}: ${JSON.stringify(value)}`);
    level = 'child' in level ? level.child : undefined;
  }
  return `routes.${names.join('.')}(${params.length ? `{ ${params.join(', ')} }` : ''})`;
};

function Bar() {
  const {
    route,
    notFound,
    navigating,
    metadata,
    href,
    back,
    forward,
    canGoBack,
    canGoForward,
  } = Router.useRouter<typeof routes>();
  return (
    <div className="flex items-center gap-1 border-b border-border px-2 py-1.5">
      <Button
        size="icon"
        variant="ghost"
        aria-label="Back"
        disabled={!canGoBack}
        onClick={back}
      >
        <ArrowLeftIcon />
      </Button>
      <Button
        size="icon"
        variant="ghost"
        aria-label="Forward"
        disabled={!canGoForward}
        onClick={forward}
      >
        <ArrowRightIcon />
      </Button>
      <p className="ml-1 flex min-w-0 flex-1 items-center gap-2 rounded-md bg-muted px-2.5 py-1 text-xs">
        <span className="truncate font-medium">{metadata.title}</span>
        <span className="truncate font-mono text-muted-foreground">
          {route ? href(route) : notFound}
        </span>
        {navigating && <Spinner className="ml-auto size-3 shrink-0" />}
      </p>
    </div>
  );
}

function Shown() {
  const { route } = Router.useRouter<typeof routes>();
  return (
    <p className="truncate border-t border-border px-3 py-1.5 font-mono text-[11px] text-muted-foreground">
      {written(route)}
    </p>
  );
}

/** What each product shows the reader, beside its name. */
const NOTES: Record<number, string> = {
  1: '0.1 s',
  2: '0.8 s',
  3: '2 s, never preloads',
  4: 'fails once',
  5: 'taken down',
};

function Item({
  id,
  children,
}: {
  readonly id: number;
  readonly children: ReactNode;
}) {
  return (
    <Router.Link
      to={routes.Products.Product({ id })}
      preload={id === 3 || id === 4 ? false : 'intent'}
      className="flex items-baseline justify-between gap-2 rounded-md px-2 py-1 text-sm transition-colors duration-150 hover:bg-muted data-[active]:bg-muted data-[active]:font-medium"
    >
      {children}
      <span className="text-[11px] font-normal text-muted-foreground">
        {NOTES[id]}
      </span>
    </Router.Link>
  );
}

const ProductsView = View.make(Products, ({ props }) => (
  <div className="grid min-h-0 flex-1 grid-cols-[11rem_1fr]">
    <nav aria-label="Products" className="border-r border-border p-1.5">
      {props.items.map((item) => (
        <Item key={item.id} id={item.id}>
          {item.name}
        </Item>
      ))}
    </nav>
    <div className="p-4">
      <Router.Outlet
        fallback={
          <p className="text-sm text-muted-foreground">Pick a product.</p>
        }
      />
    </div>
  </div>
));

const ProductView = View.make(Product, ({ props, send }) => (
  <div className="space-y-3">
    <div>
      <p className="text-lg font-semibold">{props.item.name}</p>
      <p className="text-sm text-muted-foreground">${props.item.price}</p>
    </div>
    <Button onClick={() => send({ _tag: 'Bought' })}>Buy</Button>
  </div>
));

const Loading = (
  <p className="flex items-center gap-2 text-sm text-muted-foreground">
    <Spinner /> Loading the product…
  </p>
);

function NotLoaded({ error, retry }: ErrorProps) {
  return (
    <div role="alert" className="space-y-2 text-sm">
      <p className="font-medium">It did not load</p>
      <p className="text-muted-foreground">
        {error instanceof Error ? error.message : String(error)}
      </p>
      <button
        type="button"
        onClick={retry}
        className="text-sm underline underline-offset-4"
      >
        Retry
      </button>
    </div>
  );
}

const ThanksView = View.make(Thanks, () => (
  <div className="flex-1 space-y-2 p-4">
    <p className="text-lg font-semibold">Thank you!</p>
    <p className="text-sm text-muted-foreground">
      Your order is in. Back skips the product: Buy replaced it.
    </p>
    <Router.Link
      to={routes.Products()}
      className="text-sm underline underline-offset-4"
    >
      Keep shopping
    </Router.Link>
  </div>
));

const ShopView = View.make(Shop, () => (
  <div className="flex h-60 w-full max-w-xl flex-col overflow-hidden rounded-lg border border-border bg-background">
    <Bar />
    <Router.Outlet />
    <Shown />
  </div>
));

// Routes joined to Actors: each node names the View that draws its
// Route, and the Props it hands it from the Route's params and data.
const App = Router.mount(routes, {
  view: ShopView,
  notFound: ({ path }) => (
    <p className="flex-1 p-4 text-sm">Nothing at {path}.</p>
  ),
  routes: {
    Products: {
      view: ProductsView,
      props: ({ data }) => ({ items: data.items }),
      routes: {
        Product: {
          view: ProductView,
          props: ({ data }) => ({ item: data }),
          pending: Loading,
          error: NotLoaded,
        },
      },
    },
    Thanks: { view: ThanksView },
  },
});

// With no Adapter in the Layer the Router keeps its URL in memory, and
// never reads or touches the window's. `/` redirects, so it starts at
// the products.
export const ShopApp = View.app(App, {
  name: 'docs:routing',
  layer: files,
  input: () => App.startAt('/products'),
});

import { useState, useSyncExternalStore } from 'react';
import { View } from '@kestack/kabuki/react';
import type { ViewProps } from '@kestack/kabuki/react/types';
import { CircleCheckIcon, HourglassIcon } from 'lucide-react';
import { Spinner } from '@kestack/web-platform/ui-deprecated/components/spinner';
import { Pages, router } from '../../shared/pages/index.ts';
import { PageIntro, clock } from '../components/index.ts';
import { PreloadLink } from './preload-link.tsx';

/*
 * Preloading as a list and the item it opens. Each link shows its preload
 * live; the item leads with how it arrived: at once from what the hover
 * put in the Query cache, or after a wait. Its copy stays fresh for 30
 * seconds, counted down, and an id with no item is not found.
 */

/** Items the list adds: one that never preloads, to feel the wait, and one with no item. */
const NEVER = 3;
const MISSING = { id: 9, name: 'Missing item' };

const second = () => Math.floor(Date.now() / 1000) * 1000;
const tick = (changed: () => void) => {
  const timer = setInterval(changed, 1000);
  return () => clearInterval(timer);
};

/** The time now, to the second, drawn again each second; 0 on the server and while hydrating. */
const useNow = () => useSyncExternalStore(tick, second, () => 0);

function Freshness({ until }: { readonly until: number }) {
  const now = useNow();
  if (now === 0) return null;
  const left = Math.floor((until - now) / 1000);
  return (
    <p className="text-sm text-muted-foreground">
      {left > 0 ? (
        <>
          Fresh for{' '}
          <span className="text-foreground tabular-nums">{left} s</span>: open
          another item and come back, and nothing loads.
        </>
      ) : (
        'Stale now: come back and it loads again behind what is shown.'
      )}
    </p>
  );
}

/**
 * How the item's answer arrived, judged by when the Query cache first had
 * it: before the item opened, from a preload or with the page, or after.
 */
function Arrival({
  opened,
  at,
}: {
  /** When the item opened, in ms since the epoch. */
  readonly opened: number;
  /** When its answer first arrived in the Query cache. */
  readonly at: number;
}) {
  const waited = at - opened;
  return (
    <div className="flex items-start gap-3">
      {waited > 0 ? (
        <HourglassIcon className="mt-1 size-5 text-muted-foreground" />
      ) : (
        <CircleCheckIcon className="mt-1 size-5 text-positive" />
      )}
      <div className="space-y-0.5">
        <p className="text-lg font-semibold tabular-nums">
          {waited > 0
            ? `You waited ${(waited / 1000).toFixed(1)} s`
            : 'Opened at once'}
        </p>
        <p className="text-sm text-muted-foreground">
          {waited > 0
            ? 'Nothing was in the Query cache, so its Loader ran after the click.'
            : 'Its answer was already in the Query cache: loaded while you hovered, or sent with the page.'}
        </p>
      </div>
    </div>
  );
}

function Item({
  id,
  loader,
}: {
  readonly id: number;
  readonly loader: ViewProps<typeof Pages.ItemLive>['data']['loader'];
}) {
  const [opened] = useState(() => Date.now());
  const [first, setFirst] = useState<number | null>(null);
  const result = loader.value;
  if (result._tag === 'Success' && first === null) setFirst(result.at);
  if (result._tag === 'Pending')
    return (
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <Spinner /> Loading item {id}: its Loader takes a second…
      </p>
    );
  if (result._tag === 'Failure')
    return (
      <div role="alert" className="space-y-1">
        <h2 className="text-lg font-semibold">No item {id}</h2>
        <p className="text-sm text-muted-foreground">
          {result.error.notFound
            ? 'Its Loader answered not found, so the server sends this page with a 404.'
            : `Its Loader broke: ${result.error.reason}`}
        </p>
      </div>
    );
  return (
    <>
      <Arrival opened={opened} at={first ?? result.at} />
      <div className="space-y-1 border-t border-border pt-5">
        <h2 className="text-xl font-semibold tracking-tight">
          {result.value.name}
        </h2>
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          Its Loader ran at{' '}
          <span className="font-mono text-[13px] tabular-nums">
            {clock(result.value.at)}
          </span>
          {result.fetching && (
            <>
              <Spinner className="size-3" /> loading again behind it
            </>
          )}
        </p>
      </div>
      <Freshness until={result.at + (Pages.ItemLive.page.staleTime ?? 0)} />
    </>
  );
}

const ItemView = View.make(Pages.ItemLive, ({ root, props, data }) => (
  <article {...root} className="space-y-5">
    <Item id={props.params.id} loader={data.loader} />
  </article>
));

export const ItemsView = View.make(
  Pages.ItemsLive,
  ({ root, props, data, children }) => {
    const shown = children.Item ? props.route.page : undefined;
    const items =
      data.loader.value._tag === 'Success'
        ? [...data.loader.value.value.items, MISSING]
        : [];
    return (
      <div {...root}>
        <PageIntro title="Preloading">
          Hover an item and watch it load before you click; then click, and it
          opens at once.{' '}
          {items.find((each) => each.id === NEVER)?.name ?? 'One item'} never
          preloads, so you can feel the difference.
        </PageIntro>
        <div className="grid gap-6 md:grid-cols-[17rem_1fr]">
          <nav
            aria-label="Items"
            className="rounded-xl border border-border bg-card p-1.5"
          >
            <ul className="space-y-0.5 text-sm">
              {items.map(({ id, name }) => (
                <li key={id}>
                  <PreloadLink
                    to={router.Items.Item({ id })}
                    preload={id === NEVER ? false : 'intent'}
                    current={
                      shown !== undefined && 'id' in shown && shown.id === id
                    }
                  >
                    {name}
                  </PreloadLink>
                </li>
              ))}
            </ul>
          </nav>
          <div className="min-h-64 rounded-xl border border-border bg-card p-6">
            {children.Item ? (
              <ItemView instance={children.Item} />
            ) : (
              <p className="max-w-[45ch] text-sm text-muted-foreground">
                Nothing open yet. Hover an item until it says Ready, then click
                it.
              </p>
            )}
          </div>
        </div>
      </div>
    );
  },
);

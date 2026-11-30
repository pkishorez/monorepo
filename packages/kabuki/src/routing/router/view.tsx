import { use, useMemo, useRef, useSyncExternalStore } from 'react';
import type { MouseEvent } from 'react';
import { View } from '../../react/index.ts';
import { AppContext } from '../../react/view/draw/index.ts';
import type { ViewOf } from '../../react/view/index.ts';
import type { Drawable } from '../../react/view/draw/index.ts';
import type { AnyActor } from '../../core/actor/index.ts';
import type { Address } from '../../core/snapshot/index.ts';
import type { AnyRoute } from '../capabilities/index.ts';
import type { PlaceData, Value } from '../route/index.ts';
import { linkOf, linkOptions } from './context.tsx';
import type { Drawing, Sends } from './context.tsx';
import { Frame } from './frame.tsx';
import type { RouterMessage, RouterModel, RoutesLike } from './model.ts';
import type { Moves } from './moves.ts';
import { Scrolling } from './scroll/index.ts';
import type { Urls } from './urls.ts';

/*
 * The Router's View: the root page's View inside the Frame and the
 * scroll restoration, with plain clicks on links inside it caught as moves.
 */

const none = () => () => {};

/**
 * The answer of each page drawn whose `data.loader` is ready with one, by
 * dotted name, read from the pages themselves: what the Metadata is worked
 * out from. The same object while those answers stay the same.
 */
const useLoaded = (page: Address, route: AnyRoute): PlaceData => {
  const drawn = use(AppContext);
  const last = useRef<{
    readonly names: ReadonlyArray<string>;
    readonly values: ReadonlyArray<unknown>;
    readonly data: PlaceData;
  }>(undefined);
  const read =
    (instance: ((address: Address) => Drawable | undefined) | undefined) =>
    (): PlaceData => {
      const names: Array<string> = [];
      const values: Array<unknown> = [];
      let at = instance?.(page);
      let value: Value | undefined = route as unknown as Value;
      let name = '';
      while (at && value) {
        const child = (
          at.children as Readonly<
            Record<string, { readonly address?: Address }>
          >
        )[value._tag];
        if (!child?.address) break;
        at = instance?.(child.address);
        name = name ? `${name}.${value._tag}` : value._tag;
        const entry = (
          at?.data as
            | Readonly<
                Record<
                  string,
                  {
                    readonly status: string;
                    readonly value: {
                      readonly _tag: string;
                      readonly value?: unknown;
                    };
                  }
                >
              >
            | undefined
        )?.['loader'];
        if (entry?.status === 'ready' && entry.value._tag === 'Success') {
          names.push(name);
          values.push(entry.value.value);
        }
        value = value['page'] as Value | undefined;
      }
      const was = last.current;
      if (
        was &&
        was.names.length === names.length &&
        names.every(
          (each, index) =>
            each === was.names[index] &&
            Object.is(values[index], was.values[index]),
        )
      )
        return was.data;
      const data = Object.fromEntries(
        names.map((each, index) => [each, values[index]]),
      );
      last.current = { names, values, data };
      return data;
    };
  return useSyncExternalStore(
    drawn?.subscribe ?? none,
    read(drawn?.instance),
    read(drawn?.served),
  );
};
export const viewOf = <Route extends AnyRoute>(
  built: AnyActor,
  view: ViewOf<AnyActor>,
  routes: RoutesLike<Route>,
  { href, inside }: Urls<Route>,
  { current, shown }: Moves<Route>,
) => {
  const { scroll: scrolling } = routes.options;
  type Model = RouterModel<Route>;
  const routerView = View.make(built, (self) => {
    const model = self.model as Model;
    const send = self.send as (message: RouterMessage<Route>) => void;
    const onClick = (event: MouseEvent) => {
      const link = linkOf(event);
      if (!link) return;
      const url = new URL(link.href);
      if (url.origin !== location.origin) return;
      const target = `${url.pathname}${url.search}`;
      // A link to a spot on this page is the browser's to scroll to.
      if (url.hash && target === `${location.pathname}${location.search}`)
        return;
      const within = inside(target);
      if (within === undefined) {
        // Outside the app: the Adapter hands it on; in memory, the browser goes.
        if (!model.attached) return;
        event.preventDefault();
        send({ _tag: 'Left', url: target });
        return;
      }
      event.preventDefault();
      send({
        _tag: 'Pushed',
        route: routes.read(within).route,
        ...linkOptions(link, url),
      });
    };
    const drawn = shown(model);
    const page = (
      self.children as { readonly page: { readonly address: Address } }
    ).page.address;
    // The Metadata follows the data of the pages drawn, not only the move.
    const metadata = routes.metadata(drawn, useLoaded(page, drawn));
    // What links read never changes, and what `useRouter` reads changes only
    // with what it holds: the Router draws again on every Message, such as
    // a preload or a page's data, and nothing under it need draw with it.
    const sends = useMemo(
      (): Sends => ({
        href: href as (route: AnyRoute) => string,
        go: (by) => send({ _tag: 'Went', by }),
        // Only what a reload says: a handler handed an event reloads plainly.
        reload: (options) =>
          send({
            _tag: 'Reloaded',
            ...(options?.anew === true ? { anew: true } : {}),
            ...(options?.hold === true ? { hold: true } : {}),
          }),
        preload: (route) => send({ _tag: 'Preloading', route: route as Route }),
        linkPreload: routes.options.preload,
      }),
      [send],
    );
    const said = JSON.stringify(metadata);
    const drawing = useMemo(
      (): Drawing => ({
        ...sends,
        entries: model.entries,
        at: model.at,
        move: model.move,
        pending: model.pending
          ? {
              to: model.pending.to,
              how: model.pending.how === 'arrive' ? 'push' : model.pending.how,
            }
          : null,
        metadata,
      }),
      [sends, model.entries, model.at, model.move, model.pending, said],
    );
    return (
      <Frame
        sends={sends}
        drawing={drawing}
        attached={model.attached}
        root={self.root}
        onClick={onClick}
      >
        <Scrolling
          options={scrolling}
          at={{
            route: drawn,
            path: routes.path(drawn),
            key: current(model).key,
          }}
          hash={current(model).hash}
          move={model.move}
          pending={model.pending !== null}
          attached={model.attached}
          loaded={model.loaded}
        >
          {(() => {
            const RootView = view as unknown as ViewOf<AnyActor>;
            return (
              <RootView
                instance={
                  (
                    self.children as {
                      readonly page: { readonly address: Address };
                    }
                  ).page
                }
              />
            );
          })()}
        </Scrolling>
      </Frame>
    );
  });
  return routerView;
};

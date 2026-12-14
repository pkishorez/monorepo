import { useMemo, useRef, useSyncExternalStore } from 'react';
import type { MouseEvent } from 'react';
import { View } from '../../react/index.ts';
import type { ViewOf } from '../../react/index.ts';
import type { AnyActor, LiveInstance } from '../../core/index.ts';
import type { AnyRoute, PlaceData, Value } from '../page/index.ts';
import { linkOf, linkOptions } from './context.tsx';
import type { Drawing, Sends } from './context.tsx';
import { Frame } from './frame.tsx';
import type { Moves, RouterMessage, RouterModel, Urls } from './actor/index.ts';
import { Scrolling } from './scroll/index.ts';
import type { RoutesLike } from './contract/index.ts';

interface PageInstance {
  readonly children: Readonly<Record<string, unknown>>;
  readonly data: unknown;
  subscribe(listener: () => void): () => void;
}

interface Loader {
  readonly status: string;
  readonly value: { readonly _tag: string; readonly value?: unknown };
}

const pagesOf = (
  page: PageInstance,
  route: AnyRoute,
): ReadonlyArray<{
  readonly name: string;
  readonly instance: PageInstance;
}> => {
  const out: Array<{ readonly name: string; readonly instance: PageInstance }> =
    [{ name: '', instance: page }];
  let at = page;
  let value: Value | undefined = route as unknown as Value;
  let name = '';
  while (value) {
    const child = at.children[value._tag] as PageInstance | undefined;
    if (!child || Array.isArray(child)) break;
    at = child;
    name = name ? `${name}.${value._tag}` : value._tag;
    out.push({ name, instance: at });
    value = value['page'] as Value | undefined;
  }
  return out;
};

const samePages = (
  a: ReadonlyArray<{ readonly instance: PageInstance }>,
  b: ReadonlyArray<{ readonly instance: PageInstance }>,
) =>
  a.length === b.length &&
  a.every(({ instance }, index) => instance === b[index]!.instance);

const useLoaded = (page: PageInstance, route: AnyRoute): PlaceData => {
  const last = useRef<{
    readonly names: ReadonlyArray<string>;
    readonly values: ReadonlyArray<unknown>;
    readonly data: PlaceData;
  }>(undefined);
  const subscribe = useMemo(
    () => (listener: () => void) => {
      let watched: ReadonlyArray<{ readonly instance: PageInstance }> = [];
      let stops: ReadonlyArray<() => void> = [];
      const watch = () => {
        const now = pagesOf(page, route);
        if (samePages(now, watched)) return;
        stops.forEach((stop) => stop());
        watched = now;
        stops = now.map(({ instance }) => instance.subscribe(changed));
      };
      const changed = () => {
        watch();
        listener();
      };
      watch();
      return () => stops.forEach((stop) => stop());
    },
    [page, route],
  );
  const read = (): PlaceData => {
    const names: Array<string> = [];
    const values: Array<unknown> = [];
    for (const { name, instance } of pagesOf(page, route).slice(1)) {
      const entry = (
        instance.data as Readonly<Record<string, Loader>> | undefined
      )?.['loader'];
      if (entry?.status === 'ready' && entry.value._tag === 'Success') {
        names.push(name);
        values.push(entry.value.value);
      }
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
  return useSyncExternalStore(subscribe, read, read);
};
export const routerView = <Route extends AnyRoute>(
  routes: RoutesLike<Route>,
  {
    actor: built,
    urls: { href, inside },
    moves: { current, shown },
  }: {
    readonly actor: AnyActor;
    readonly urls: Urls<Route>;
    readonly moves: Moves<Route>;
  },
  view: ViewOf<AnyActor>,
) => {
  const { scroll: scrolling } = routes.options;
  type Model = RouterModel<Route>;
  const RootView = view;
  return View.make(built, (self) => {
    const model = self.model as Model;
    const send = self.send as (message: RouterMessage<Route>) => void;
    const onClick = (event: MouseEvent) => {
      const link = linkOf(event);
      if (!link) return;
      const url = new URL(link.href);
      if (url.origin !== location.origin) return;
      const target = `${url.pathname}${url.search}`;
      if (url.hash && target === `${location.pathname}${location.search}`)
        return;
      const within = inside(target);
      if (within === undefined) {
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
    const child = (self.children as { readonly page: LiveInstance<AnyActor> })
      .page;
    const metadata = routes.metadata(
      drawn,
      useLoaded(child as unknown as PageInstance, drawn),
    );
    const sends = useMemo(
      (): Sends => ({
        href: href as (route: AnyRoute) => string,
        go: (by) => send({ _tag: 'Went', by }),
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
          <RootView instance={child} />
        </Scrolling>
      </Frame>
    );
  });
};

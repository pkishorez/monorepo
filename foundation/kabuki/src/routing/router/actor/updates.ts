import type { AnyRoute, MoveOptions, ReloadOptions } from '../../page/index.ts';
import { leave, write } from './commands.ts';
import type { Loads } from './loads.ts';
import { HOPS, entryOf, saidOf } from './shape.ts';
import type { Cmd, Out, RouterModel } from './shape.ts';
import type { Moves } from './moves.ts';
import type { Urls } from './urls.ts';

export const updatesOf = <Route extends AnyRoute>(
  { same, shows, withBase, notFound }: Urls<Route>,
  {
    current,
    shown,
    fresh,
    urlOf,
    writing,
    land,
    toward,
    reaching,
    going,
    reloading,
    reloadingAnew,
  }: Moves<Route>,
  { preload }: Loads<Route>,
) => {
  type Model = RouterModel<Route>;
  const on = {
    Pushed: (
      message: { readonly route: Route } & MoveOptions,
      { model, at }: { readonly model: Model; readonly at: number },
    ): Out => {
      const { route } = message;
      const said = saidOf(message);
      if (model.pending && same(route, model.pending.to)) return {};
      if (
        same(route, current(model).route) &&
        (said.hash ?? '') === (current(model).hash ?? '')
      )
        return model.anew
          ? reloadingAnew({ ...model, pending: null }, at, false)
          : { ...reloading(model), model: { ...model, pending: null } };
      return toward(model, route, 'push', at, { said });
    },
    Replaced: (
      message: { readonly route: Route } & MoveOptions,
      { model, at }: { readonly model: Model; readonly at: number },
    ) => toward(model, message.route, 'replace', at, { said: saidOf(message) }),
    Went: (
      { by }: { readonly by: number },
      { model, at }: { readonly model: Model; readonly at: number },
    ) => going(model, by, at),
    WentBackTo: (
      { route }: { readonly route: Route },
      { model, at }: { readonly model: Model; readonly at: number },
    ) => {
      const before = model.entries[model.at - 1];
      if (before && same(before.route, route)) return going(model, -1, at);
      return toward(model, route, 'replace', at);
    },
    Arrived: (
      {
        route,
        key,
        url,
        hash,
      }: {
        readonly route: Route;
        readonly key: string | null;
        readonly url: string;
        readonly hash: string;
      },
      { model, at: now }: { readonly model: Model; readonly at: number },
    ): Out => {
      const kept = shows(url, route);
      const known =
        key === null
          ? -1
          : model.entries.findIndex((entry) => entry.key === key);
      if (known >= 0) {
        if (known === model.at && same(route, current(model).route))
          return kept ? {} : { command: writing(model, true) };
        const moving = reaching(model, known, route, now);
        return kept
          ? moving
          : {
              ...moving,
              command: [
                ...([] as Array<Cmd>).concat(moving.command ?? []),
                write({
                  url: urlOf(entryOf(key!, route, hash)),
                  key: key!,
                  replace: true,
                }),
              ],
            };
      }
      if (!model.loaded) {
        const opened: Model = {
          ...model,
          loaded: true,
          entries: model.entries.map((entry, at) =>
            at === model.at
              ? entryOf(key ?? fresh(model), entry.route, hash)
              : entry,
          ),
          next: key === null ? model.next + 1 : model.next,
        };
        if (same(route, current(opened).route))
          return {
            model: opened,
            command: kept
              ? write({
                  url: `${withBase(url)}${hash ? `#${hash}` : ''}`,
                  key: current(opened).key,
                  replace: true,
                })
              : writing(opened, true),
          };
        return toward(opened, route, 'load', now);
      }
      return toward(model, route, 'arrive', now, {
        key,
        ...(hash ? { said: { hash } } : {}),
      });
    },
    Attached: (
      { session }: { readonly session: string },
      { model }: { readonly model: Model },
    ) => ({
      model: { ...model, attached: true, session },
    }),
    Left: ({ url }: { readonly url: string }) => ({
      command: leave({ url }),
    }),
    Waited: (
      { id }: { readonly id: number },
      { model }: { readonly model: Model },
    ): Out => {
      const pending = model.pending;
      if (pending?.id !== id) return {};
      return land(model, pending.to, pending.how, pending, true);
    },
    Loaded: (
      { id }: { readonly id: number },
      { model }: { readonly model: Model },
    ): Out => {
      const pending = model.pending;
      if (pending?.id !== id) return {};
      return land(model, pending.to, pending.how, pending);
    },
    Redirected: (
      { id, route }: { readonly id?: number; readonly route: Route },
      { model, at }: { readonly model: Model; readonly at: number },
    ): Out => {
      if (id === undefined)
        return model.pending ? {} : toward(model, route, 'replace', at);
      const pending = model.pending;
      if (pending?.id !== id) return {};
      const settled = { ...model, pending: null };
      const how =
        pending.how === 'back' ||
        pending.how === 'forward' ||
        pending.how === 'reload'
          ? 'replace'
          : pending.how;
      if (pending.hops < HOPS)
        return toward(settled, route, how, at, { hops: pending.hops + 1 });
      return land(settled, notFound(pending.to), how);
    },
    Reloaded: (
      { anew, hold }: ReloadOptions,
      { model, at }: { readonly model: Model; readonly at: number },
    ) => (anew ? reloadingAnew(model, at, hold === true) : reloading(model)),
    Preloading: (
      { route }: { readonly route: Route },
      { model }: { readonly model: Model },
    ): Out =>
      same(route, shown(model)) ||
      (model.pending !== null && same(route, model.pending.to))
        ? {}
        : { command: preload({ route }) },
    RedirectedAway: (
      { href, id }: { readonly href: string; readonly id?: number },
      { model }: { readonly model: Model },
    ): Out => ({
      model:
        id !== undefined && model.pending?.id === id
          ? { ...model, pending: null }
          : model,
      command: leave({ url: href, replace: true }),
    }),
  };
  return on;
};

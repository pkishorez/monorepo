import type { AnyRoute } from '../../page/index.ts';
import { go, write } from './commands.ts';
import { forget } from './loads.ts';
import type { Loads } from './loads.ts';
import { entryOf, scrollOf } from './shape.ts';
import type {
  Along,
  Cmd,
  Entry,
  Lands,
  Out,
  PendingMove,
  RouterInput,
  RouterModel,
} from './shape.ts';
import type { Urls } from './urls.ts';
import type { RoutesLike } from '../contract/index.ts';

export const movesOf = <Route extends AnyRoute>(
  routes: RoutesLike<Route>,
  { href, same, start }: Urls<Route>,
  loads: Loads<Route>,
) => {
  type Model = RouterModel<Route>;
  const current = (model: Model) => model.entries[model.at]!;
  const shown = (model: Model) => model.holding ?? current(model).route;
  const fresh = (model: Model) => `${model.session}.${model.next}`;
  const urlOf = (entry: Entry<Route>) =>
    `${href(entry.route)}${entry.hash ? `#${entry.hash}` : ''}`;
  const writing = (model: Model, replace: boolean) =>
    write({
      url: urlOf(current(model)),
      key: current(model).key,
      replace,
    });

  const land = (
    model: Model,
    to: Route,
    how: Lands,
    along: Along = {},
    late = false,
  ): Out => {
    const out = landing(model, to, how, along);
    if (!model.anew) return out;
    return {
      ...out,
      model: {
        ...(out.model as Model),
        anew: false,
        renew: late ? model.renew + 1 : model.renew,
      },
    };
  };

  const landing = (
    model: Model,
    to: Route,
    how: Lands,
    { key = null, said }: Along = {},
  ): Out & { readonly model: Model } => {
    const settled: Model = { ...model, pending: null, holding: null };
    const from = shown(model);
    if (how === 'reload') return { model: settled };
    if (how === 'back' || how === 'forward')
      return { model: { ...settled, move: { from, to, how } } };
    if (how === 'load') {
      const changed = !same(to, from);
      const next: Model = {
        ...settled,
        entries: settled.entries.map((entry, at) =>
          at === model.at ? entryOf(entry.key, to, entry.hash) : entry,
        ),
        move: changed ? { ...model.move, to } : model.move,
      };
      return changed
        ? { model: next, command: writing(next, true) }
        : { model: next };
    }
    if (how === 'replace') {
      const next: Model = {
        ...settled,
        entries: settled.entries.map((entry, at) =>
          at === model.at ? entryOf(fresh(model), to, said?.hash) : entry,
        ),
        next: model.next + 1,
        move: { from, to, how: 'replace', ...scrollOf(said) },
      };
      return { model: next, command: writing(next, true) };
    }
    if (
      how !== 'arrive' &&
      same(to, current(model).route) &&
      (said?.hash ?? '') === (current(model).hash ?? '')
    )
      return { model: settled };
    const next: Model = {
      ...settled,
      entries: [
        ...model.entries.slice(0, model.at + 1),
        entryOf(key ?? fresh(model), to, said?.hash),
      ],
      at: model.at + 1,
      next: key === null ? model.next + 1 : model.next,
      move: { from, to, how: 'push', ...scrollOf(said) },
    };
    return { model: next, command: writing(next, how === 'arrive') };
  };

  const toward = (
    model: Model,
    route: Route,
    how: Lands,
    now: number,
    along: Along = {},
  ): Out => {
    const drawn = new Set(
      model.anew ? [] : routes.places(shown(model)).map((place) => place.key),
    );
    const wanted = routes
      .places(route)
      .filter((place) => place.input && !drawn.has(place.key))
      .map((place) => place.name);
    if (wanted.length === 0) return land(model, route, how, along);
    const pending: PendingMove<Route> = {
      id: model.loads,
      to: route,
      how,
      wanted,
      hops: along.hops ?? 0,
      since: now,
      key: along.key ?? null,
      ...(along.said ? { said: along.said } : {}),
    };
    return { model: { ...model, pending, loads: model.loads + 1 } };
  };

  const reaching = (model: Model, to: number, route: Route, now: number) =>
    toward(
      {
        ...model,
        at: to,
        entries: model.entries.map((entry, at) =>
          at === to ? { key: entry.key, route } : entry,
        ),
        holding: shown(model),
      },
      route,
      to < model.at ? 'back' : 'forward',
      now,
    );

  const going = (model: Model, by: number, now: number): Out => {
    const to = Math.min(Math.max(model.at + by, 0), model.entries.length - 1);
    if (to === model.at) return {};
    const moving = reaching(model, to, model.entries[to]!.route, now);
    return {
      ...moving,
      command: [
        ...([] as Array<Cmd>).concat(moving.command ?? []),
        go({ by: to - model.at }),
      ],
    };
  };

  const firstModel = (from: RouterInput<Route> | undefined): Model => {
    const route = from?.route ?? start();
    return {
      entries: [{ key: 'm.0', route }],
      at: 0,
      session: 'm',
      next: 1,
      move: { from: null, to: route, how: 'load' },
      pending: null,
      holding: null,
      loads: 0,
      anew: false,
      renew: 0,
      attached: false,
      loaded: false,
    };
  };

  const reloading = (model: Model): Out => ({
    command: loads.reload({ route: shown(model) }),
  });

  const reloadingAnew = (model: Model, now: number, hold: boolean): Out => {
    const marked: Model = { ...model, anew: true };
    const out = model.pending
      ? toward(marked, model.pending.to, model.pending.how, now, model.pending)
      : toward(marked, shown(model), 'reload', now);
    const next = out.model as Model | undefined;
    if (!next?.pending)
      return {
        ...out,
        command: [...([] as Array<Cmd>).concat(out.command ?? []), forget()],
      };
    return {
      ...out,
      model: {
        ...next,
        pending: {
          ...next.pending,
          anew: true,
          ...(hold || model.pending?.hold === true ? { hold: true } : {}),
        },
      },
    };
  };

  return {
    current,
    shown,
    fresh,
    urlOf,
    writing,
    land,
    toward,
    reaching,
    going,
    firstModel,
    reloading,
    reloadingAnew,
  };
};

export type Moves<Route extends AnyRoute> = ReturnType<typeof movesOf<Route>>;

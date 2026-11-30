import type { AnyRoute } from '../../route/index.ts';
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
  RoutesLike,
} from './shape.ts';
import type { Urls } from './urls.ts';

/*
 * How the Router's Model moves, purely: a move lands at once when every
 * page it brings with a Loader is on screen, else it waits, pending, while
 * the Query cache loads them; Back and Forward move the history at once; a
 * reload loads the pages on screen again.
 */
export const movesOf = <Route extends AnyRoute>(
  routes: RoutesLike<Route>,
  { href, same, start }: Urls<Route>,
  loads: Loads<Route>,
) => {
  type Model = RouterModel<Route>;
  const current = (model: Model) => model.entries[model.at]!;
  /** The Route drawn: the current entry's, or the one a held Back or Forward still draws. */
  const shown = (model: Model) => model.holding ?? current(model).route;
  /**
   * The Route of the entry under the one drawn, when the root page keeps the
   * page below. A held Back still draws the entry it leaves, so the page
   * below it is the one it goes to; a held Forward has none.
   */
  const below = (model: Model): Route | undefined => {
    if (!routes.root.below) return undefined;
    if (model.holding !== null)
      return model.pending?.how === 'back' ? current(model).route : undefined;
    return model.entries[model.at - 1]?.route;
  };
  /** A key no entry has had, in this page load or any before it. */
  const fresh = (model: Model) => `${model.session}.${model.next}`;
  /** An entry's URL: its Route's, and its hash. */
  const urlOf = (entry: Entry<Route>) =>
    `${href(entry.route)}${entry.hash ? `#${entry.hash}` : ''}`;
  const writing = (model: Model, replace: boolean) =>
    write({
      url: urlOf(current(model)),
      key: current(model).key,
      replace,
    });

  /**
   * A move landing. A Redirect on the entry shown keeps the move that led to
   * it, now to where it ends. A reload anew waiting for it lands with it.
   * Landing `late`, after its delay, before every page it waits on has its
   * answer, the pages with a Loader are made again, so none shows the data
   * that is no one's any more; landing with every answer there, the pages
   * already show the new data, and stay.
   */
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
    // A reload anew stays where it is: only its data is new.
    if (how === 'reload') return { model: settled };
    // Back and Forward are at their entry already: the move only lands.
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
      // A new entry in the place of the one shown, with a key of its own:
      // what was kept for the one before is not its.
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
    // A URL the app did not write is an entry the URL already holds,
    // even at the Route shown: a redirect's is written over.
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

  /**
   * A move to `route`: it lands at once if every page it brings with a
   * Loader is already on screen, or drawn below it; otherwise it waits, pending, while the
   * `load` Worker asks the Query cache for the rest, at most `delay`. While
   * a reload anew waits, nothing on screen counts: it is made again.
   */
  const toward = (
    model: Model,
    route: Route,
    how: Lands,
    now: number,
    along: Along = {},
  ): Out => {
    const under = below(model);
    const drawn = new Set(
      model.anew
        ? []
        : [shown(model), ...(under ? [under] : [])].flatMap((at) =>
            routes.places(at).map((place) => place.key),
          ),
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

  /**
   * To entry `to` of the history, at `route`: the history moves at once, as
   * the URL does, and the Route shown stays drawn while the move is held,
   * so anything that replaces the move starts from where the URL is.
   */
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

  /** Back or Forward by `by` entries, the URL too. */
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

  /** A reload: the Query of every page on screen loads again, its data shown meanwhile. */
  const reloading = (model: Model): Out => ({
    command: loads.reload({ route: shown(model) }),
  });

  /**
   * A reload anew: the data of every page on screen is no one's any more.
   * The Query cache is cleared, by the move it holds before it asks for
   * anything, and the pages with a Loader are shown while that move is
   * held, as a move to another page would be: the move held, if there is
   * one, now loads them too, else the Router holds one to the Route shown.
   * Held (`hold`), or joining a held one, it waits for its data however
   * long. With no page to wait for, it lands at once, and clears the cache
   * all the same.
   */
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
    below,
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

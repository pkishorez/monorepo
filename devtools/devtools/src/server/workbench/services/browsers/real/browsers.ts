import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { Effect, Layer } from 'effect';
import { Runtime } from '@kestack/kabuki';
import type { LiveInstance } from '@kestack/kabuki/types';
import {
  inspectorPath,
  picturePath,
} from '../../../http/browsers/contract/index.js';
import {
  InstanceRefused,
  withoutToken,
} from '../../../rpc/workbench/contract/index.js';
import type { Addresses } from '../../addresses/contract/index.js';
import type { Playwright } from '../../playwright/contract/index.js';
import { Browsers } from '../contract/index.js';
import type { BrowserAsked, HeldBrowser } from '../contract/index.js';
import { Browsers as BrowsersActor } from './actor-browsers/index.js';
import type { Browser, Chosen } from './actor-browsers/index.js';

const CLOSED = '20 seconds';

const LOG_SHOWN = 400_000;

const row = ({
  model,
  state,
}: Pick<LiveInstance<typeof Browser>, 'model' | 'state'>): HeldBrowser => {
  const { id, folder, number, kind, scenario } = model.chosen;
  return {
    id,
    folder,
    number,
    kind,
    scenario,
    status: state._tag,
    problem: state._tag === 'Failed' ? state.problem : null,
    url: withoutToken(model.url),
    picture: picturePath(id),
    inspector: kind === 'Chrome' ? inspectorPath(id) : null,
  };
};

const urlOf = (address: string, id: string, token: string | null) => {
  const url = new URL(address);
  url.searchParams.set('kabuki-session', id);
  url.searchParams.set('devtools', token ?? 'workbench');
  return url.href;
};

const make = (token: string | null) =>
  Effect.gen(function* () {
    const services = yield* Effect.context<Addresses | Playwright>();
    const { root } = yield* Runtime.scoped(BrowsersActor, {
      layer: Layer.succeedContext(services),
    });
    const active = () => new Set(root.model.browsers.map(({ id }) => id));
    const held = (id: string) =>
      active().has(id) ? root.child('browsers', id) : undefined;
    const rows = () => {
      const ids = active();
      return root.children.browsers
        .filter(({ model }) => ids.has(model.chosen.id))
        .map(row);
    };
    const rowsIn = (folder: string) =>
      rows().filter((one) => one.folder === folder);
    const close = (id: string) =>
      Effect.gen(function* () {
        yield* held(id)?.operations.close({}) ?? Effect.void;
        yield* root.operations.waitGone({ id });
      }).pipe(Effect.timeout(CLOSED), Effect.ignore);
    const closeEach = (found: ReadonlyArray<HeldBrowser>) =>
      Effect.forEach(found, ({ id }) => close(id), {
        concurrency: 'unbounded',
        discard: true,
      });
    const openNext = (asked: BrowserAsked): Effect.Effect<HeldBrowser> =>
      Effect.gen(function* () {
        const { folder, name, kind, address, port, scenario } = asked;
        const taken = new Set(rows().map(({ id }) => id));
        let number = 1;
        while (taken.has(`browser-${number}.${name}`)) number++;
        const id = `browser-${number}.${name}`;
        const chosen: Chosen = {
          id,
          folder,
          number,
          kind,
          url: urlOf(address, id, token),
          port,
          scenario,
          profile:
            scenario === null
              ? join(
                  folder,
                  'browsers',
                  `${kind === 'Safari' ? 'safari-' : ''}${number}`,
                )
              : null,
          log: join(folder, 'browsers', `${number}.log`),
        };
        const opened = yield* Effect.orDie(root.operations.open({ chosen }));
        const now = rows().find((one) => one.id === id);
        return opened === 'Held' || now === undefined
          ? yield* openNext(asked)
          : now;
      });
    const openOnly = (id: string) =>
      Effect.suspend(() => {
        const found = held(id);
        if (found?._tag === 'Open') return Effect.succeed(found);
        return Effect.fail(
          new InstanceRefused({
            message:
              found === undefined
                ? `There is no browser ${id}. There are: ${
                    rows()
                      .map((one) => one.id)
                      .join(', ') || 'none open'
                  }.`
                : `${id} is not open: ${found.state._tag === 'Failed' ? found.state.problem : found.state._tag}.`,
          }),
        );
      });
    return Browsers.of({
      list: Effect.sync(rows),
      open: (asked) =>
        Effect.andThen(
          closeEach(
            rowsIn(asked.folder).filter((one) => one.status === 'Failed'),
          ),
          openNext(asked),
        ),
      close,
      closeAll: (folder) => closeEach(rowsIn(folder)),
      reloadAll: (folder) =>
        Effect.forEach(
          rowsIn(folder),
          ({ id }) => {
            const state = held(id)?.state;
            return state?._tag === 'Open'
              ? state.page.act([{ _tag: 'Reloaded' }])
              : Effect.void;
          },
          { concurrency: 'unbounded', discard: true },
        ),
      settle: (id) =>
        Effect.ignore(held(id)?.operations.settle({}) ?? Effect.void),
      log: (id) =>
        Effect.flatMap(openOnly(id), ({ model }) =>
          Effect.sync(() => {
            const text = readFileSync(model.chosen.log, 'utf8');
            return { text: text.slice(-LOG_SHOWN), end: text.length };
          }),
        ),
      screenshot: ({ id, isPhone }) =>
        Effect.gen(function* () {
          const { model, state } = yield* openOnly(id);
          const picture = yield* state.page.screenshot({ isPhone });
          const { log, number } = model.chosen;
          const file = join(dirname(log), `${number}-${Date.now()}.png`);
          yield* Effect.sync(() => writeFileSync(file, picture));
          return file;
        }),
      page: (id) => Effect.map(openOnly(id), ({ state }) => state.page),
    });
  });

export const browsersLayer = ({ token }: { readonly token: string | null }) =>
  Layer.effect(Browsers)(make(token));

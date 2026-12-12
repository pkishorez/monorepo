import { Context, Effect, Layer, Stream } from 'effect';
import {
  type Check,
  type KitServices,
  Plugin,
  PluginCannotRun,
} from '@kestack/connect-plugin/server';
import { Runtime, Stopped } from '@kestack/kabuki';
import type { LiveInstance } from '@kestack/kabuki/types';
import type { StdTableService } from '@kestack/std-toolkit/db';
import { BotPlugin } from '../plugin.ts';
import type { botTable } from '../tables.ts';
import { Bot } from './actor-bot/index.ts';
import type { Harness } from './services/harness/contract/index.ts';
import type { Ids } from './services/ids/contract/index.ts';
import type { Upstream } from './services/upstream/contract/index.ts';

class Tree extends Context.Service<Tree, LiveInstance<typeof Bot>>()(
  'Bot/server/Tree',
) {}

const opened = Layer.effect(
  Tree,
  Effect.gen(function* () {
    const context = yield* Effect.context<
      | StdTableService<typeof botTable.meta.logicalName>
      | Harness
      | Upstream
      | Ids
    >();
    const running = yield* Runtime.scoped(Bot, {
      layer: Layer.succeedContext(context),
    });
    const settled = yield* running.changes.pipe(
      Stream.map(() => running.root.state),
      Stream.merge(Stream.sync(() => running.root.state)),
      Stream.filter((state) => state._tag !== 'Opening'),
      Stream.runHead,
    );
    if (settled._tag === 'Some' && settled.value._tag === 'Failed')
      return yield* new PluginCannotRun({ why: settled.value.why });
    return running.root;
  }),
);

const stopped = (error: unknown): error is Stopped => error instanceof Stopped;

const live = <A, E, R>(
  asked: (root: LiveInstance<typeof Bot>) => Effect.Effect<A, E, R>,
) =>
  Effect.flatMap(Tree, asked).pipe(
    Effect.catchIf(stopped, Effect.die),
  ) as Effect.Effect<A, Exclude<E, Stopped>, R | Tree>;

const flowing = <A, E, R>(
  asked: (root: LiveInstance<typeof Bot>) => Stream.Stream<A, E, R>,
) =>
  Stream.unwrap(Effect.map(Tree, asked)).pipe(
    Stream.catchIf(stopped, Stream.die),
  ) as Stream.Stream<A, Exclude<E, Stopped>, R | Tree>;

export const botServer = <R extends KitServices<typeof BotPlugin>>(
  services: Layer.Layer<Harness | Upstream | Ids, never, R>,
  checks: ReadonlyArray<Check> = [],
) =>
  Plugin.server(BotPlugin, {
    checks,
    layer: opened.pipe(Layer.provideMerge(services)),
    handlers: {
      save_bot: (input) => live((root) => root.operations.saveBot(input)),
      remove_bot: (input) => live((root) => root.operations.removeBot(input)),
      run_bot: (input) => live((root) => root.operations.runBot(input)),
      send_message: (input) =>
        live((root) => root.operations.sendMessage(input)),
      stop_session: (input) =>
        live((root) => root.operations.stopSession(input)),
      answer: (input) => live((root) => root.operations.answer(input)),
      set_favourites: (input) =>
        live((root) => root.operations.setFavourites(input)),
      status: () => live((root) => root.operations.status()),
      apps: () => live((root) => root.operations.apps()),
      watch_bots: () => flowing((root) => root.operations.watchBots()),
      watch_sessions: () => flowing((root) => root.operations.watchSessions()),
      watch_approvals: () =>
        flowing((root) => root.operations.watchApprovals()),
      messages: (input) => flowing((root) => root.operations.messages(input)),
    },
  });

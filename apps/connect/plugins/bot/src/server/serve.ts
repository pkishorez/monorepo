import { Effect, Layer } from 'effect';
import { ConnectServerHost, Plugin } from '@kestack/connect-plugin';
import { Runtime } from '@kestack/kabuki';
import { BotApi, BotPlugin } from '../contract/index.ts';
import { Bot } from './actor-bot/index.ts';
import { botTable } from './db/index.ts';
import type { Agent } from './services/agent/contract/index.ts';

export const serve = <E>(agent: Layer.Layer<Agent, E, ConnectServerHost>) =>
  Plugin.server(
    BotPlugin,
    Effect.gen(function* () {
      yield* Plugin.status('Opening its chats');
      const host = Layer.succeed(ConnectServerHost, yield* ConnectServerHost);
      const table = Layer.succeedContext(yield* Plugin.table(botTable));
      const agents = Layer.succeedContext(yield* Layer.build(agent));
      const runtime = yield* Runtime.scoped(Bot, {
        layer: Layer.mergeAll(host, table, agents),
      });
      const read = yield* runtime.root.until(
        ({ state }) => state._tag !== 'Opening',
      );
      if (read.state._tag === 'Failed')
        return yield* Plugin.cannotRun(read.state.why);
      const bot = runtime.root.operations;
      return {
        api: BotApi.of({
          Mcps: () => Plugin.answer(bot.mcps()),
          Chats: ({ '>': after }) => Plugin.answer(bot.chats({ after })),
          Messages: ({ chat, '>': after }) =>
            Plugin.answer(bot.messages({ chat, after })),
          Create: (args) => Plugin.answer(bot.create(args)),
          Rename: (args) => Plugin.answer(bot.rename(args)),
          Delete: (args) => Plugin.answer(bot.delete(args)),
          Send: (args) => Plugin.answer(bot.send(args)),
          SetMcps: (args) => Plugin.answer(bot.setMcps(args)),
          SetWeb: (args) => Plugin.answer(bot.setWeb(args)),
          Cancel: (args) => Plugin.answer(bot.cancel(args)),
        }),
      };
    }),
  );

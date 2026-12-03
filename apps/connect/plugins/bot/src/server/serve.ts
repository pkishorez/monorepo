import { Context, Effect, Layer } from 'effect';
import { Plugin, type PluginHost } from '@kestack/connect-plugin';
import { BotApi, BotPlugin } from '../plugin.ts';
import { botTable } from './db/index.ts';
import type { Agent } from './services/agent/contract/index.ts';
import { Chats } from './services/chats/contract/index.ts';
import { ChatsReal } from './services/chats/real/index.ts';
import { Mcps } from './services/mcps/contract/index.ts';
import { McpsReal } from './services/mcps/real/index.ts';

export const serve = <E>(agent: Layer.Layer<Agent, E, PluginHost>) =>
  Plugin.server(
    BotPlugin,
    Effect.gen(function* () {
      yield* Plugin.status('Opening its chats');
      const table = yield* Plugin.table(botTable);
      const services = yield* Layer.build(
        ChatsReal.pipe(
          Layer.provideMerge(agent),
          Layer.provideMerge(McpsReal),
          Layer.provide(Layer.succeedContext(table)),
        ),
      );
      const chats = Context.get(services, Chats);
      const mcps = Context.get(services, Mcps);
      return {
        api: BotApi.of({
          Mcps: () => mcps.list,
          Chats: ({ '>': after }) => chats.chats(after),
          Messages: ({ chat, '>': after }) => chats.messages(chat, after),
          Create: ({ id, mcps: picks, web }) => chats.create(id, picks, web),
          Rename: ({ chat, title }) => chats.rename(chat, title),
          Delete: ({ chat }) => chats.remove(chat),
          Send: ({ chat, id, text }) => chats.send(chat, id, text),
          SetMcps: ({ chat, mcps: picks }) => chats.setMcps(chat, picks),
          SetWeb: ({ chat, web }) => chats.setWeb(chat, web),
          Cancel: ({ chat }) => chats.cancel(chat),
        }),
      };
    }),
  );

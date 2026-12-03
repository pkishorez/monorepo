import { Context, Effect, Layer } from 'effect';
import { Plugin, type PluginHost } from '@kestack/connect-plugin';
import { BotApi, BotPlugin } from '../plugin.ts';
import { Agent } from './agent/index.ts';
import { openChats } from './chats.ts';
import { followMcps } from './mcps.ts';
import { botTable } from './table.ts';

export const serveChats = <E>(agent: Layer.Layer<Agent, E, PluginHost>) =>
  Effect.gen(function* () {
    yield* Plugin.starting('opening its chats');
    const table = yield* Plugin.table(botTable);
    const mcps = yield* followMcps(yield* Plugin.directory, BotPlugin.name);
    const reply = Context.get(yield* Layer.build(agent), Agent);
    const chats = yield* openChats(reply, mcps).pipe(
      Effect.provideContext(table),
    );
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
  });

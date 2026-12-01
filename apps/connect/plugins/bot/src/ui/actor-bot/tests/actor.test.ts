import { Effect, Layer, Schema, SubscriptionRef } from 'effect';
import type { Scope } from 'effect';
import { describe, expect, it } from 'vitest';
import { Actor, Runtime } from '@kestack/kabuki';
import {
  type AnyPluginServer,
  PluginLinks,
  type PluginInstance,
  type PluginInstances,
} from '@kestack/connect/plugin';
import { inTab } from '@kestack/connect/plugin/tab';
import { Memory } from '@kestack/std-toolkit/db/memory';
import { Store } from '@kestack/std-toolkit/replica';
import { MemoryStore } from '@kestack/std-toolkit/replica/memory';
import { fakeServer } from '../../../fake.ts';
import { WEB_ON, type WebTools } from '../../../plugin.ts';
import { Bot } from '../index.ts';

const ADA: PluginInstance = {
  computer: 'ada',
  computerName: 'Ada-MacBook',
  name: 'default',
  status: { _tag: 'Ready' },
  reachable: true,
};

const MINI: PluginInstance = {
  ...ADA,
  computer: 'mini',
  computerName: 'studio-mini',
};

const listed = (
  instances: ReadonlyArray<PluginInstance>,
  live: boolean,
): PluginInstances => ({ instances, origins: {}, savedAt: 1_000, live });

const world = Effect.gen(function* () {
  const lists = yield* SubscriptionRef.make(listed([ADA, MINI], false));
  const protocol = yield* inTab(fakeServer as unknown as AnyPluginServer, {
    database: 'bot-ui-test',
    table: (source) => Memory.make(source).layer,
  }).pipe(Effect.orDie);
  const links = Layer.succeed(
    PluginLinks,
    PluginLinks.of({
      instances: () => SubscriptionRef.changes(lists),
      protocol: () => protocol,
    }),
  );
  const store = MemoryStore.make();
  return { lists, store, layer: Layer.mergeAll(links, store) };
});

const Host = Actor.define('Host', {
  model: { heard: Schema.Array(Schema.String) },
  message: { Heard: { what: Schema.String } },
});

const HostLive = Host.build({
  init: () => ({ model: { heard: [] } }),
  on: {
    Heard: ({ what }, { model }) => ({
      model: { heard: [...model.heard, what] },
    }),
  },
  children: {
    bot: Actor.child(Bot, {
      props: () => ({ initial: 'K' }),
      emits: {
        Upped: () => ({ _tag: 'Heard', what: 'Upped' }),
        SettingsOpened: () => ({ _tag: 'Heard', what: 'SettingsOpened' }),
      },
    }),
  },
});

const rowsOf = <Row>(result: {
  readonly _tag: string;
  readonly value?: ReadonlyArray<Row> | null;
}): ReadonlyArray<Row> =>
  result._tag === 'Pending' ? [] : (result.value ?? []);

const run = <A>(effect: Effect.Effect<A, unknown, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

const open = Effect.gen(function* () {
  const { lists, store, layer } = yield* world;
  const app = yield* Runtime.scoped(HostLive, { layer });
  const bot = app.root.children.bot;
  yield* bot.until(({ model }) => model.instances.length === 2);
  return { lists, store, bot, host: app.root };
});

const startChat = (
  bot: Effect.Success<typeof open>['bot'],
  id: string,
  key: string,
  web: WebTools = WEB_ON,
) =>
  Effect.gen(function* () {
    bot.send({ _tag: 'NewChatOpened', id });
    const starting = yield* bot.until(
      ({ children }) => children.newChat.length === 1,
    );
    const newChat = starting.children.newChat[0]!;
    newChat.send({ _tag: 'InstancePicked', key });
    yield* newChat.until(({ model }) => model.listed);
    newChat.send({ _tag: 'StartAsked', mcps: [], web });
    const chatting = yield* bot.until((each) => each._tag === 'Chatting');
    if (chatting._tag !== 'Chatting') throw new Error('not chatting');
    return chatting;
  });

describe('Bot', () => {
  it(
    'starts a chat on the picked Instance, sends, renames and deletes it',
    () =>
      run(
        Effect.gen(function* () {
          const { bot } = yield* open;
          const chatting = yield* startChat(bot, 'chat-1', 'mini/default');
          expect(chatting.state).toMatchObject({
            key: 'mini/default',
            chat: 'chat-1',
          });
          expect(chatting.children.newChat).toHaveLength(0);

          const chat = chatting.children.chat;
          yield* chat.until(({ data }) => rowsOf(data.chat.value).length === 1);
          chat.send({ _tag: 'Sent', id: 'msg-1', text: '  hello  ' });
          chat.send({ _tag: 'Sent', id: 'msg-2', text: 'twice' });
          const answered = yield* chat.until(({ data }) =>
            rowsOf(data.messages.value).some(
              (row) => row.role === 'assistant' && row.state === 'done',
            ),
          );
          const said = rowsOf(answered.data.messages.value);
          expect(said.find((each) => each.id === 'msg-1')).toMatchObject({
            role: 'user',
            parts: [{ _tag: 'Text', text: 'hello' }],
          });
          expect(said.some((each) => each.id === 'msg-2')).toBe(false);
          const settled = yield* chat.until(
            ({ model }) => model.sending.length === 0,
          );
          expect(settled.model).toMatchObject({
            problem: null,
            delivered: 'msg-1',
          });

          const listed = yield* bot.until(({ children }) =>
            rowsOf(
              children.chats?.data.chats.value ?? { _tag: 'Pending' },
            ).some(
              (row: { readonly id: string; readonly key: string }) =>
                row.id === 'chat-1' && row.key === 'mini/default',
            ),
          );
          expect(listed.children.chats).toBeDefined();

          chat.send({ _tag: 'SheetOpened', sheet: 'tools' });
          chat.send({
            _tag: 'ToolsPicked',
            mcps: [],
            web: { search: false, fetch: true },
          });
          yield* chat.until(({ model }) => model.saving);
          const kept = yield* chat.until(({ model }) => !model.saving);
          expect(kept.model).toMatchObject({ problem: null, sheet: 'none' });
          const retooled = yield* chat.until(
            ({ data }) => rowsOf(data.chat.value)[0]?.web.search === false,
          );
          expect(rowsOf(retooled.data.chat.value)[0]?.web).toEqual({
            search: false,
            fetch: true,
          });

          chat.send({ _tag: 'SheetOpened', sheet: 'rename' });
          chat.send({ _tag: 'Renamed', title: '  Plans  ' });
          const renamed = yield* chat.until(
            ({ model, data }) =>
              !model.saving && rowsOf(data.chat.value)[0]?.title === 'Plans',
          );
          expect(renamed.model.sheet).toBe('none');

          chat.send({ _tag: 'SheetOpened', sheet: 'delete' });
          chat.send({ _tag: 'DeleteAsked' });
          const idle = yield* bot.until((each) => each._tag === 'Idle');
          expect(idle.state).toEqual({ _tag: 'Idle' });
        }),
      ),
    20_000,
  );

  it(
    'keeps a chat readable but refuses every write while this device is offline',
    () =>
      run(
        Effect.gen(function* () {
          const { bot } = yield* open;
          const chat = (yield* startChat(bot, 'chat-2', 'ada/default')).children
            .chat;
          chat.send({ _tag: 'Sent', id: 'msg-1', text: 'hello' });
          yield* chat.until(
            ({ model, data }) =>
              model.sending.length === 0 &&
              rowsOf(data.messages.value).some(
                (row) => row.role === 'assistant' && row.state === 'done',
              ),
          );

          bot.send({ _tag: 'ConnectionChanged', online: false });
          const offline = yield* chat.until(
            ({ props }) => props.block === 'Offline',
          );
          const kept = rowsOf(offline.data.messages.value).length;
          expect(kept).toBeGreaterThan(1);

          chat.send({ _tag: 'Sent', id: 'msg-2', text: 'later' });
          chat.send({ _tag: 'SheetOpened', sheet: 'rename' });
          chat.send({ _tag: 'DeleteAsked' });
          chat.send({ _tag: 'Stopped' });
          expect(chat.model).toMatchObject({
            sending: [],
            sheet: 'none',
            saving: false,
            stopping: false,
          });
          expect(rowsOf(chat.data.messages.value)).toHaveLength(kept);
        }),
      ),
    20_000,
  );

  it(
    'starts a chat with the web tools picked, and shows a web search line when it may search',
    () =>
      run(
        Effect.gen(function* () {
          const { bot } = yield* open;
          const off = (yield* startChat(bot, 'chat-5', 'ada/default', {
            search: false,
            fetch: false,
          })).children.chat;
          const plain = yield* off.until(
            ({ data }) => rowsOf(data.chat.value).length === 1,
          );
          expect(rowsOf(plain.data.chat.value)[0]?.web).toEqual({
            search: false,
            fetch: false,
          });
          bot.send({ _tag: 'ChatGone' });
          const on = (yield* startChat(bot, 'chat-6', 'ada/default')).children
            .chat;
          on.send({ _tag: 'Sent', id: 'msg-1', text: 'Who won?' });
          const answered = yield* on.until(({ data }) =>
            rowsOf(data.messages.value).some(
              (row) => row.role === 'assistant' && row.state === 'done',
            ),
          );
          const reply = rowsOf(answered.data.messages.value).find(
            (row) => row.role === 'assistant',
          );
          expect(reply?.parts[0]).toMatchObject({
            _tag: 'Tool',
            tool: 'WebSearch',
          });
        }),
      ),
    20_000,
  );

  it('refuses writes while the Computer is unreachable', () =>
    run(
      Effect.gen(function* () {
        const { lists, bot } = yield* open;
        const chat = (yield* startChat(bot, 'chat-3', 'ada/default')).children
          .chat;
        yield* SubscriptionRef.set(
          lists,
          listed([{ ...ADA, reachable: false }, MINI], true),
        );
        yield* chat.until(({ props }) => props.block === 'Away');
        chat.send({ _tag: 'Sent', id: 'msg-1', text: 'hello' });
        expect(chat.model.sending).toEqual([]);
      }),
    ));

  it(
    'drops an Instance’s saved chats only when a live list no longer has it',
    () =>
      run(
        Effect.gen(function* () {
          const opened = yield* open;
          const { lists, bot } = opened;
          const store = yield* Effect.provide(Store, opened.store);
          const chat = (yield* startChat(bot, 'chat-4', 'ada/default')).children
            .chat;
          yield* chat.until(({ data }) => rowsOf(data.chat.value).length === 1);
          const saved = () =>
            Effect.map(store.list, (all) =>
              all
                .filter(({ replica }) => replica === 'bot')
                .map(({ key }) => key),
            );
          expect(yield* saved()).toContain('ada/default');

          yield* SubscriptionRef.set(lists, listed([MINI], false));
          yield* bot.until(({ model }) => model.instances.length === 1);
          expect(yield* saved()).toContain('ada/default');

          yield* SubscriptionRef.set(lists, listed([MINI], true));
          const dropped = yield* bot.until(({ model }) =>
            model.dropped.includes('ada/default'),
          );
          expect(dropped.model.dropped).toEqual(['ada/default']);
          expect(yield* saved()).not.toContain('ada/default');
        }),
      ),
    20_000,
  );

  it('emits Upped and SettingsOpened for the App to route', () =>
    run(
      Effect.gen(function* () {
        const { bot, host } = yield* open;
        bot.send({ _tag: 'UpAsked' });
        bot.send({ _tag: 'SettingsAsked' });
        const heard = yield* host.until(
          ({ model }) => model.heard.length === 2,
        );
        expect(heard.model.heard).toEqual(['Upped', 'SettingsOpened']);
      }),
    ));

  it('opens only a chat of a listed Instance', () =>
    run(
      Effect.gen(function* () {
        const { bot } = yield* open;
        bot.send({ _tag: 'DrawerChanged', open: true });
        expect(bot.model.drawer).toBe(true);
        bot.send({ _tag: 'ChatOpened', key: 'nowhere/x', chat: 'c' });
        expect(bot._tag).toBe('Idle');
        expect(bot.model.drawer).toBe(true);
      }),
    ));
});

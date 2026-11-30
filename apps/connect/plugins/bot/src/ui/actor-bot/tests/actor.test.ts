import { Effect, Layer, Stream } from 'effect';
import type { Scope } from 'effect';
import { describe, expect, it } from 'vitest';
import { Runtime } from '@kestack/kabuki';
import { PluginLinks, type PluginComputer } from '@kestack/connect/plugin';
import { inTab } from '@kestack/connect/plugin/tab';
import { fakeAgent } from '../../../server/services/agent/fake/index.ts';
import { botServer } from '../../../server/index.ts';
import { Bot } from '../index.ts';

const ADA: PluginComputer = {
  id: 'ada',
  name: 'Ada-MacBook',
  status: { state: 'Ready', detail: null },
  reachable: true,
};

const links = Layer.effect(
  PluginLinks,
  Effect.gen(function* () {
    const protocol = yield* inTab(botServer(fakeAgent), {
      database: 'bot-ui-test',
      host: {
        self: {
          computer: { id: ADA.id, name: ADA.name },
          plugin: { name: 'bot', hash: '0'.repeat(64) },
        },
        directory: Stream.concat(Stream.make({ computers: [] }), Stream.never),
      },
    }).pipe(Effect.orDie);
    return PluginLinks.of({
      computers: () => Stream.concat(Stream.make([ADA]), Stream.never),
      protocol: () => protocol,
    });
  }),
);

const rowsOf = <Row>(
  result:
    | { readonly _tag: 'Pending' }
    | { readonly _tag: 'Success'; readonly value: ReadonlyArray<Row> }
    | { readonly _tag: 'Failure'; readonly value: ReadonlyArray<Row> | null },
): ReadonlyArray<Row> =>
  result._tag === 'Pending' ? [] : (result.value ?? []);

const run = <A>(effect: Effect.Effect<A, unknown, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

describe('the Bot', () => {
  it(
    'starts a chat, lists it, streams the answer in, sends once at a time, and remembers the chat it left',
    () =>
      run(
        Effect.gen(function* () {
          const app = yield* Runtime.scoped(Bot, { layer: links });
          yield* app.root.until(({ model }) => model.computers.length === 1);
          app.root.send({ _tag: 'NewChatOpened', id: 'chat-1' });
          const starting = yield* app.root.until(
            (bot) => bot._tag === 'Starting',
          );
          if (starting._tag !== 'Starting') throw new Error('not starting');
          const newChat = yield* starting.children.newChat.until(
            ({ model }) => model.listed,
          );
          newChat.send({ _tag: 'StartAsked', mcps: [] });
          const chatting = yield* app.root.until(
            (bot) => bot._tag === 'Chatting',
          );
          if (chatting._tag !== 'Chatting') throw new Error('not chatting');
          expect(chatting.state).toMatchObject({
            computer: 'ada',
            session: 'chat-1',
          });

          const chats = yield* app.root.until(
            ({ children }) =>
              children.chats !== undefined &&
              rowsOf(children.chats.data.chats.value).length === 1,
          );
          const listed = chats.children.chats;
          expect(listed && rowsOf(listed.data.chats.value)[0]).toMatchObject({
            id: 'chat-1',
            computer: 'ada',
          });

          const chat = chatting.children.chat;
          yield* chat.until(
            ({ data }) => rowsOf(data.session.value).length === 1,
          );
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
          const reply = said.find((each) => each.role === 'assistant');
          expect(reply?.parts[0]).toMatchObject({ _tag: 'Text' });
          expect(said.some((each) => each.id === 'msg-2')).toBe(false);
          const settled = yield* chat.until(
            ({ model }) => model.sending.length === 0,
          );
          expect(settled.model).toMatchObject({
            problem: null,
            delivered: 'msg-1',
          });

          chat.send({ _tag: 'Left' });
          const back = yield* app.root.until((bot) => bot._tag === 'Browsing');
          expect(back.model.left).toBe('ada/chat-1');
          app.root.send({
            _tag: 'ChatOpened',
            computer: 'ada',
            session: 'chat-1',
          });
          const again = yield* app.root.until((bot) => bot._tag === 'Chatting');
          expect(again.model.left).toBeNull();
        }),
      ),
    20_000,
  );
});

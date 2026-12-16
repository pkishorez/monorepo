import { Effect, Layer, PubSub, Schema, Stream, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import type { ChatInfo } from '@kestack/connect-plugin-contract/shared';
import {
  endsAfter,
  projector,
  type Row,
} from '../../../server/rpc/chats/contract/index.js';
import {
  Chats,
  ChatsFailed,
  type KeptApproval,
  type KeptChat,
} from '../contract/index.js';

const CutShort = Schema.Struct({
  plugin: Schema.String,
  chat: Schema.String,
  text: Schema.NullOr(Schema.String),
});

export const ChatsState = Schema.Struct({
  chats: Schema.Finite,
  events: Schema.Finite,
  learnings: Schema.Record(Schema.String, Schema.String),
  slow: Schema.Boolean,
  cutShort: Schema.Array(CutShort),
});

const keyOf = (plugin: string, chat: string) => `${plugin}/${chat}`;

const infoOf = (chat: KeptChat): ChatInfo => ({
  id: chat.id,
  plugin: chat.plugin,
  computer: chat.computer,
  target: chat.target,
  model: chat.model,
  title: chat.title,
  status: chat.status,
  startedAt: chat.startedAt,
  updatedAt: chat.updatedAt,
  tokens: chat.tokens,
});

const cutShortOf = (left: typeof CutShort.Type): KeptChat => ({
  id: left.chat,
  plugin: left.plugin,
  computer: 'computer-1',
  target: 'computer-1',
  model: { provider: 'claude', model: 'claude-small' },
  session: null,
  title: left.text,
  status: 'running',
  startedAt: 1,
  updatedAt: 1,
  tokens: { input: 0, output: 0 },
  next: left.text,
  unseen: false,
  events: 0,
  skill: null,
});

const missing = (chat: string) =>
  new ChatsFailed({ message: `No Chat ${chat}` });

const setSlow = (slow: boolean) =>
  Fake.control(ChatsState, Schema.Struct({}), (_, state) =>
    SubscriptionRef.update(state, (now) => ({ ...now, slow })),
  );

export const chats = Fake.make({
  name: 'chats',
  state: ChatsState,
  initial: { chats: 0, events: 0, learnings: {}, slow: false, cutShort: [] },
  controls: {
    LearningsWritten: Fake.control(
      ChatsState,
      Schema.Struct({ plugin: Schema.String, text: Schema.String }),
      ({ plugin, text }, state) =>
        SubscriptionRef.update(state, (now) => ({
          ...now,
          learnings: { ...now.learnings, [plugin]: text },
        })),
    ),
    DiskSlowed: setSlow(true),
    DiskAnswered: setSlow(false),
    TurnCutShort: Fake.control(ChatsState, CutShort, (left, state) =>
      SubscriptionRef.update(state, (now) => ({
        ...now,
        cutShort: [...now.cutShort, left],
      })),
    ),
  },
  layer: (state) =>
    Layer.effect(
      Chats,
      Effect.gen(function* () {
        const kept = new Map<string, KeptChat>();
        const rows = new Map<string, Array<Row>>();
        const approvals = new Map<string, Array<KeptApproval>>();
        const appended = yield* PubSub.unbounded<{
          readonly key: string;
          readonly row: Row;
          readonly seq: number;
        }>();
        let clock = 0;
        const answering = SubscriptionRef.changes(state).pipe(
          Stream.filter((now) => !now.slow),
          Stream.runHead,
          Effect.asVoid,
        );
        const seeded = Effect.map(SubscriptionRef.get(state), (now) => {
          for (const left of now.cutShort)
            if (!kept.has(keyOf(left.plugin, left.chat)))
              kept.set(keyOf(left.plugin, left.chat), cutShortOf(left));
        });
        const chatNow = (plugin: string, chat: string) =>
          Effect.andThen(
            seeded,
            Effect.sync(() => kept.get(keyOf(plugin, chat)) ?? null),
          );
        return Chats.of({
          list: (plugin) =>
            Effect.andThen(
              seeded,
              Effect.sync(() =>
                [...kept.values()]
                  .filter((chat) => chat.plugin === plugin)
                  .sort((a, b) => b.startedAt - a.startedAt)
                  .map(infoOf),
              ),
            ),
          kept: Effect.andThen(
            answering,
            Effect.andThen(
              seeded,
              Effect.sync(() => [...kept.values()]),
            ),
          ),
          chat: (plugin, chat) =>
            Effect.andThen(answering, chatNow(plugin, chat)),
          approvals: (plugin, chat) =>
            Effect.sync(() => [...(approvals.get(keyOf(plugin, chat)) ?? [])]),
          events: (plugin, chat, { from, ends }) =>
            Stream.unwrap(
              Effect.gen(function* () {
                const key = keyOf(plugin, chat);
                const live = yield* PubSub.subscribe(appended);
                if ((yield* chatNow(plugin, chat)) === null)
                  return Stream.fail(missing(chat));
                const project = projector();
                const stored = (rows.get(key) ?? []).slice(from);
                const last = from + stored.length - 1;
                return endsAfter(ends)(
                  Stream.concat(
                    Stream.fromIterable(stored.flatMap(project)),
                    Stream.fromSubscription(live).pipe(
                      Stream.filter(
                        (item) => item.key === key && item.seq > last,
                      ),
                      Stream.flatMap((item) =>
                        Stream.fromIterable(project(item.row)),
                      ),
                    ),
                  ),
                );
              }),
            ),
          create: (chat) =>
            Effect.gen(function* () {
              kept.set(keyOf(chat.plugin, chat.id), chat);
              yield* SubscriptionRef.update(state, (now) => ({
                ...now,
                chats: now.chats + 1,
              }));
            }),
          write: (plugin, chat, writes) =>
            Effect.gen(function* () {
              const key = keyOf(plugin, chat);
              const held = (yield* chatNow(plugin, chat)) ?? undefined;
              if (held === undefined) return yield* missing(chat);
              let next = held;
              const list = rows.get(key) ?? [];
              const published: Array<{ row: Row; seq: number }> = [];
              for (const each of writes) {
                if (each._tag === 'Row')
                  next = {
                    ...next,
                    ...each.edit,
                    updatedAt: each.edit.updatedAt ?? ++clock,
                  };
                else if (each._tag === 'Approval') {
                  const approval = { ...each.approval, chat };
                  approvals.set(
                    key,
                    [
                      ...(approvals.get(key) ?? []).filter(
                        (kept) => kept.id !== approval.id,
                      ),
                      approval,
                    ].sort((a, b) => a.askedAt - b.askedAt),
                  );
                } else {
                  const row: Row = {
                    id: String(list.length).padStart(9, '0'),
                    ...each.event,
                  };
                  list.push(row);
                  published.push({ row, seq: list.length - 1 });
                }
              }
              rows.set(key, list);
              kept.set(key, { ...next, events: list.length });
              yield* SubscriptionRef.update(state, (now) => ({
                ...now,
                events: now.events + published.length,
              }));
              for (const { row, seq } of published)
                yield* PubSub.publish(appended, { key, row, seq });
            }),
          learnings: (plugin) =>
            Effect.map(
              SubscriptionRef.get(state),
              (now) => now.learnings[plugin] ?? '',
            ),
          saveLearning: (plugin, learning) =>
            SubscriptionRef.update(state, (now) => ({
              ...now,
              learnings: {
                ...now.learnings,
                [plugin]: `${now.learnings[plugin] ?? ''}## ${learning.title}\n- Learned: ${learning.learned}\n- Why it matters: ${learning.why}\n- From: chat ${learning.chat}\n\n`,
              },
            })),
          skill: (plugin) =>
            Effect.succeed(`# ${plugin}\n\nA fake app for agents to try.`),
          work: (plugin, chat) =>
            Effect.as(answering, `/fake/plugins/${plugin}/agent/work/${chat}`),
        });
      }),
    ),
});

export type ChatsState = typeof ChatsState.Type;

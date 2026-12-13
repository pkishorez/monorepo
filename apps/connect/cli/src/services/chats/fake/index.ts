import {
  Effect,
  Layer,
  PubSub,
  Queue,
  Schema,
  Stream,
  SubscriptionRef,
} from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import type { Attention, ChatInfo } from '@kestack/connect-protocol/agent';
import {
  projector,
  type Row,
  TURN_ENDS,
} from '../../../server/rpc/chats/contract/index.js';
import {
  Chats,
  ChatsFailed,
  type KeptApproval,
  type KeptChat,
  type OfKept,
} from '../contract/index.js';

export const ChatsState = Schema.Struct({
  chats: Schema.Finite,
  events: Schema.Finite,
  learnings: Schema.Record(Schema.String, Schema.String),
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

const attentionOf = (chat: KeptChat): Attention | null =>
  chat.status === 'waiting' ||
  ((chat.status === 'done' || chat.status === 'failed') && chat.unseen)
    ? {
        plugin: chat.plugin,
        computer: chat.computer,
        chat: chat.id,
        why: chat.status === 'waiting' ? 'waiting' : 'ended',
        at: chat.updatedAt,
      }
    : null;

const missing = (chat: string) =>
  new ChatsFailed({ message: `No Chat ${chat}` });

export const chats = Fake.make({
  name: 'chats',
  state: ChatsState,
  initial: { chats: 0, events: 0, learnings: {} },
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
  },
  layer: (state) =>
    Layer.effect(
      Chats,
      Effect.gen(function* () {
        const kept = new Map<string, KeptChat>();
        const rows = new Map<string, Array<Row>>();
        const approvals = new Map<string, Array<KeptApproval>>();
        const followers = new Map<string, number>();
        const cancels = new Map<string, Effect.Effect<void>>();
        const credentials = new Map<string, string>();
        const appended = yield* PubSub.unbounded<{
          readonly key: string;
          readonly row: Row;
          readonly seq: number;
        }>();
        const asks = yield* Queue.unbounded<OfKept>();
        const attention = yield* SubscriptionRef.make<
          ReadonlyMap<string, Attention>
        >(new Map());
        let clock = 0;
        const noted = (chat: KeptChat) =>
          SubscriptionRef.update(attention, (held) => {
            const next = new Map(held);
            const seen = attentionOf(chat);
            if (seen === null) next.delete(keyOf(chat.plugin, chat.id));
            else next.set(keyOf(chat.plugin, chat.id), seen);
            return next;
          });
        const chatNow = (plugin: string, chat: string) =>
          Effect.sync(() => kept.get(keyOf(plugin, chat)) ?? null);
        const edit: Chats['Service']['edit'] = (plugin, chat, change) =>
          Effect.gen(function* () {
            const held = kept.get(keyOf(plugin, chat));
            if (held === undefined) return yield* missing(chat);
            const asked = typeof change === 'function' ? change(held) : change;
            const ends = asked.status === 'done' || asked.status === 'failed';
            const next: KeptChat = {
              ...held,
              ...asked,
              ...(ends && asked.unseen === undefined
                ? { unseen: (followers.get(keyOf(plugin, chat)) ?? 0) === 0 }
                : {}),
              updatedAt: asked.updatedAt ?? ++clock,
            };
            kept.set(keyOf(plugin, chat), next);
            if (ends) credentials.delete(keyOf(plugin, chat));
            yield* noted(next);
            return next;
          });
        return Chats.of({
          list: (plugin) =>
            Effect.sync(() =>
              [...kept.values()]
                .filter((chat) => chat.plugin === plugin)
                .sort((a, b) => b.startedAt - a.startedAt)
                .map(infoOf),
            ),
          chat: chatNow,
          create: (chat) =>
            Effect.gen(function* () {
              kept.set(keyOf(chat.plugin, chat.id), chat);
              yield* SubscriptionRef.update(state, (now) => ({
                ...now,
                chats: now.chats + 1,
              }));
              yield* noted(chat);
            }),
          edit,
          append: (plugin, chat, stored) =>
            Effect.gen(function* () {
              const key = keyOf(plugin, chat);
              const held = kept.get(key);
              if (held === undefined) return yield* missing(chat);
              const list = rows.get(key) ?? [];
              const row: Row = {
                id: String(list.length).padStart(9, '0'),
                at: stored.kind === 'agent' ? stored.entry.at : stored.event.at,
                kind: stored.kind,
                data: JSON.stringify(
                  stored.kind === 'agent' ? stored.entry : stored.event,
                ),
              };
              list.push(row);
              rows.set(key, list);
              kept.set(key, { ...held, events: list.length });
              yield* SubscriptionRef.update(state, (now) => ({
                ...now,
                events: now.events + 1,
              }));
              yield* PubSub.publish(appended, {
                key,
                row,
                seq: list.length - 1,
              });
            }),
          events: (plugin, chat, { from, untilTurnEnds }) =>
            Stream.unwrap(
              Effect.gen(function* () {
                const key = keyOf(plugin, chat);
                followers.set(key, (followers.get(key) ?? 0) + 1);
                yield* Effect.addFinalizer(() =>
                  Effect.sync(() =>
                    followers.set(
                      key,
                      Math.max((followers.get(key) ?? 1) - 1, 0),
                    ),
                  ),
                );
                const live = yield* PubSub.subscribe(appended);
                const held = kept.get(key);
                if (held === undefined) return Stream.fail(missing(chat));
                if (from === 0 && held.unseen)
                  yield* edit(plugin, chat, {
                    unseen: false,
                    updatedAt: held.updatedAt,
                  });
                const project = projector();
                const stored = (rows.get(key) ?? []).slice(from);
                const last = from + stored.length - 1;
                const all = Stream.concat(
                  Stream.fromIterable(stored.flatMap(project)),
                  Stream.fromSubscription(live).pipe(
                    Stream.filter(
                      (item) => item.key === key && item.seq > last,
                    ),
                    Stream.flatMap((item) =>
                      Stream.fromIterable(project(item.row)),
                    ),
                  ),
                );
                return untilTurnEnds
                  ? all.pipe(
                      Stream.takeUntil((event) => TURN_ENDS.has(event._tag)),
                    )
                  : all;
              }),
            ),
          approvals: (plugin, chat) =>
            Effect.sync(() => [...(approvals.get(keyOf(plugin, chat)) ?? [])]),
          putApproval: (plugin, approval) =>
            Effect.sync(() => {
              const key = keyOf(plugin, approval.chat);
              const list = (approvals.get(key) ?? []).filter(
                (each) => each.id !== approval.id,
              );
              approvals.set(
                key,
                [...list, approval].sort((a, b) => a.askedAt - b.askedAt),
              );
            }),
          answer: (plugin, { chat, approval, approve, at }) =>
            Effect.gen(function* () {
              const key = keyOf(plugin, chat);
              const list = approvals.get(key) ?? [];
              const held = list.find((each) => each.id === approval);
              if (held === undefined)
                return yield* new ChatsFailed({
                  message: `This Chat holds no call ${approval}`,
                });
              if (held.state !== 'waiting')
                return yield* new ChatsFailed({
                  message: `That call was already ${held.state}`,
                });
              const answered: KeptApproval = {
                ...held,
                state: approve ? 'approved' : 'declined',
                answeredAt: at,
              };
              approvals.set(
                key,
                list.map((each) => (each.id === approval ? answered : each)),
              );
              return answered;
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
          work: (plugin) =>
            Effect.succeed(`/fake/plugins/${plugin}/agent/work`),
          ask: (plugin, chat) =>
            Effect.asVoid(Queue.offer(asks, { plugin, chat })),
          asked: Stream.fromQueue(asks),
          keepCredential: (plugin, chat, credential) =>
            Effect.sync(() => {
              credentials.set(keyOf(plugin, chat), credential);
            }),
          credential: (plugin, chat) =>
            Effect.sync(() => credentials.get(keyOf(plugin, chat)) ?? null),
          running: (plugin, chat, cancel) =>
            Effect.acquireRelease(
              Effect.sync(() => cancels.set(keyOf(plugin, chat), cancel)),
              () => Effect.sync(() => cancels.delete(keyOf(plugin, chat))),
            ).pipe(Effect.asVoid),
          cancel: (plugin, chat) =>
            Effect.suspend(() => {
              const cancel = cancels.get(keyOf(plugin, chat));
              return cancel === undefined
                ? Effect.succeed(false)
                : Effect.as(cancel, true);
            }),
          attention: SubscriptionRef.changes(attention).pipe(
            Stream.map((held) =>
              [...held.values()].sort((a, b) => b.at - a.at),
            ),
          ),
          recover: Effect.succeed([]),
        });
      }),
    ),
});

export type ChatsState = typeof ChatsState.Type;

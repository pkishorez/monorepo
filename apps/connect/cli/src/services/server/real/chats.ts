import { randomBytes } from 'node:crypto';
import { Clock, Effect, Stream } from 'effect';
import type { ModelChoice } from '@kestack/connect-protocol/agent';
import {
  ChatNotFound,
  ChatRefused,
  ChatsApi,
} from '../../../server/rpc/chats/contract/index.js';
import { Agents } from '../../agents/contract/index.js';
import { Chats, type KeptChat } from '../../chats/contract/index.js';
import { Store } from '../../store/contract/index.js';

const newChatId = (at: number) =>
  `${at.toString(36).padStart(9, '0')}${randomBytes(6).toString('base64url')}`;

const refusedOf = (failed: { readonly message: string }) =>
  new ChatRefused({ why: failed.message });

export const chatsHandlers = ChatsApi.toLayer(
  Effect.gen(function* () {
    const chats = yield* Chats;
    const agents = yield* Agents;
    const store = yield* Store;

    const found = (plugin: string, chat: string) =>
      Effect.flatMap(
        Effect.mapError(chats.chat(plugin, chat), refusedOf),
        (kept) =>
          kept === null
            ? Effect.fail(new ChatNotFound({ chat }))
            : Effect.succeed(kept),
      );

    const computerId = Effect.flatMap(
      Effect.mapError(store.connection, refusedOf),
      (connection) =>
        connection === null
          ? Effect.fail(
              new ChatRefused({ why: 'This Computer is not signed in' }),
            )
          : Effect.succeed(connection.id),
    );

    const usable = (model: ModelChoice) =>
      Effect.flatMap(
        Effect.mapError(
          agents.providers,
          ({ why }) => new ChatRefused({ why }),
        ),
        (providers) =>
          providers.some((each) => each.provider === model.provider && each.on)
            ? Effect.void
            : Effect.fail(
                new ChatRefused({
                  why: `${model.provider} is off on this Computer`,
                }),
              ),
      );

    const keep = (plugin: string, chat: string, credential?: string) =>
      credential === undefined || credential === ''
        ? Effect.void
        : chats.keepCredential(plugin, chat, credential);

    const follow = (plugin: string, chat: string, from: number) =>
      Stream.mapError(
        chats.events(plugin, chat, { from, untilTurnEnds: true }),
        refusedOf,
      );

    const prompted = (kept: KeptChat, text: string) =>
      Effect.flatMap(Clock.currentTimeMillis, (at) =>
        Effect.mapError(
          chats.append(kept.plugin, kept.id, {
            kind: 'chat',
            event: { _tag: 'Prompted', text, at },
          }),
          refusedOf,
        ),
      );

    return {
      Chats: ({ plugin }) => Effect.mapError(chats.list(plugin), refusedOf),
      Start: (start) =>
        Stream.unwrap(
          Effect.gen(function* () {
            yield* usable(start.model);
            const computer = yield* computerId;
            const at = yield* Clock.currentTimeMillis;
            const kept: KeptChat = {
              id: newChatId(at),
              plugin: start.plugin,
              computer,
              target: start.target,
              model: start.model,
              session: null,
              title: null,
              status: 'running',
              startedAt: at,
              updatedAt: at,
              tokens: { input: 0, output: 0 },
              next: start.text,
              unseen: false,
              events: 0,
              skill: start.skill,
            };
            yield* Effect.mapError(chats.create(kept), refusedOf);
            yield* Effect.mapError(
              chats.append(kept.plugin, kept.id, {
                kind: 'chat',
                event: {
                  _tag: 'Started',
                  chat: kept.id,
                  computer,
                  target: kept.target,
                  model: kept.model,
                  at,
                },
              }),
              refusedOf,
            );
            yield* prompted(kept, start.text);
            yield* keep(kept.plugin, kept.id, start.credential);
            yield* chats.ask(kept.plugin, kept.id);
            return follow(kept.plugin, kept.id, 0);
          }),
        ),
      Send: (send) =>
        Stream.unwrap(
          Effect.gen(function* () {
            const kept = yield* found(send.plugin, send.chat);
            if (
              send.model !== undefined &&
              send.model.provider !== kept.model.provider
            )
              return yield* new ChatRefused({
                why: `This Chat runs on ${kept.model.provider}; start a new Chat for ${send.model.provider}`,
              });
            const from = kept.events;
            yield* prompted(kept, send.text);
            yield* Effect.mapError(
              chats.edit(kept.plugin, kept.id, {
                next:
                  kept.next === null
                    ? send.text
                    : `${kept.next}\n\n${send.text}`,
                status: 'running',
                ...(send.model === undefined ? {} : { model: send.model }),
              }),
              refusedOf,
            );
            yield* keep(kept.plugin, kept.id, send.credential);
            yield* chats.ask(kept.plugin, kept.id);
            return follow(kept.plugin, kept.id, from);
          }),
        ),
      Open: ({ plugin, chat }) =>
        Stream.unwrap(
          Effect.map(found(plugin, chat), () =>
            Stream.mapError(
              chats.events(plugin, chat, { from: 0, untilTurnEnds: false }),
              refusedOf,
            ),
          ),
        ),
      Respond: (respond) =>
        Effect.gen(function* () {
          const kept = yield* found(respond.plugin, respond.chat);
          const approvals = yield* Effect.mapError(
            chats.approvals(kept.plugin, kept.id),
            refusedOf,
          );
          const approval = approvals.find(
            (each) => each.id === respond.approval,
          );
          if (approval === undefined)
            return yield* new ChatRefused({
              why: `This Chat holds no call ${respond.approval}`,
            });
          if (approval.state !== 'waiting')
            return yield* new ChatRefused({
              why: `That call was already ${approval.state}`,
            });
          const at = yield* Clock.currentTimeMillis;
          yield* Effect.mapError(
            chats.putApproval(kept.plugin, {
              ...approval,
              state: respond.approve ? 'approved' : 'declined',
              answeredAt: at,
            }),
            refusedOf,
          );
          yield* Effect.mapError(
            chats.append(kept.plugin, kept.id, {
              kind: 'chat',
              event: {
                _tag: 'ApprovalAnswered',
                approval: approval.id,
                approved: respond.approve,
                at,
              },
            }),
            refusedOf,
          );
          yield* Effect.mapError(
            chats.edit(kept.plugin, kept.id, { status: 'running' }),
            refusedOf,
          );
          yield* keep(kept.plugin, kept.id, respond.credential);
          yield* chats.ask(kept.plugin, kept.id);
        }),
      Cancel: ({ plugin, chat }) =>
        Effect.flatMap(found(plugin, chat), () =>
          Effect.asVoid(chats.cancel(plugin, chat)),
        ),
      Notes: ({ plugin }) =>
        Effect.gen(function* () {
          const skill = yield* chats.skill(plugin);
          const learnings = yield* Effect.mapError(
            chats.learnings(plugin),
            refusedOf,
          );
          return { skill, learnings };
        }),
      Attention: () => chats.attention,
    };
  }),
);

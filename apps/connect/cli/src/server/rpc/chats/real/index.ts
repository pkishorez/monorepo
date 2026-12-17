import { Effect, Stream } from 'effect';
import type {
  Attention,
  ModelChoice,
} from '@kestack/connect-plugin-contract/shared';
import { ChatNotFound, ChatRefused, ChatsApi } from '../contract/index.js';
import { Agents } from '../../../../services/agents/contract/index.js';
import { Chats } from '../../../../services/chats/contract/index.js';
import {
  Live,
  type LiveChat,
} from '../../../../services/live/contract/index.js';

const ASKED_WITHIN = '30 seconds';

type Refusal =
  | ChatNotFound
  | ChatRefused
  | { readonly _tag: string; readonly message: string };

const refusedOf = (failed: Refusal): ChatNotFound | ChatRefused =>
  failed._tag === 'ChatNotFound' || failed._tag === 'ChatRefused'
    ? (failed as ChatNotFound | ChatRefused)
    : new ChatRefused({
        why:
          failed._tag === 'Stopped'
            ? 'ke-connect is stopping'
            : failed._tag === 'TimeoutError'
              ? 'The Chat did not answer in time'
              : 'why' in failed
                ? String(failed.why)
                : failed.message,
      });

const asked = <A, E extends Refusal>(effect: Effect.Effect<A, E>) =>
  effect.pipe(Effect.timeout(ASKED_WITHIN), Effect.mapError(refusedOf));

const keyOf = (plugin: string, chat: string) => `${plugin}/${chat}`;

const sameAttention = (
  a: ReadonlyArray<Attention>,
  b: ReadonlyArray<Attention>,
) =>
  a.length === b.length &&
  a.every(
    (each, at) =>
      each.chat === b[at]!.chat &&
      each.why === b[at]!.why &&
      each.at === b[at]!.at,
  );

export const chatsHandlers = ChatsApi.toLayer(
  Effect.gen(function* () {
    const chats = yield* Chats;
    const agents = yield* Agents;
    const live = yield* Live;

    const reach = (plugin: string, chat: string) =>
      Effect.gen(function* () {
        const held = yield* asked(live.chats);
        yield* asked(held.operations.wake({ plugin, chat }));
        const found: LiveChat | undefined = held.child(
          'chats',
          keyOf(plugin, chat),
        );
        if (found === undefined) return yield* new ChatNotFound({ chat });
        return found;
      });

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

    const follow = (chat: LiveChat, from: number, ends: number | null) =>
      Stream.unwrap(
        Effect.map(chat.operations.follow({ from, ends }), Stream.fromQueue),
      ).pipe(Stream.mapError(refusedOf));

    const credentialOf = (credential: string | undefined) =>
      credential === undefined || credential === '' ? {} : { credential };

    return {
      Chats: ({ plugin }) =>
        Effect.mapError(
          chats.list(plugin),
          ({ message }) => new ChatRefused({ why: message }),
        ),
      Start: (start) =>
        Stream.unwrap(
          Effect.gen(function* () {
            yield* usable(start.model);
            const held = yield* asked(live.chats);
            const { chat } = yield* asked(
              held.operations.start({
                plugin: start.plugin,
                target: start.target,
                model: start.model,
                skill: start.skill,
              }),
            );
            const found = held.child('chats', keyOf(start.plugin, chat));
            if (found === undefined) return yield* new ChatNotFound({ chat });
            yield* asked(
              found.operations.prompt({
                text: start.text,
                ...credentialOf(start.credential),
              }),
            );
            return follow(found, 0, 1);
          }),
        ),
      Send: (send) =>
        Stream.unwrap(
          Effect.gen(function* () {
            const found = yield* reach(send.plugin, send.chat);
            const { from, before } = yield* asked(
              found.operations.prompt({
                text: send.text,
                ...(send.model === undefined ? {} : { model: send.model }),
                ...credentialOf(send.credential),
              }),
            );
            return follow(found, from, before + 1);
          }),
        ),
      Open: ({ plugin, chat }) =>
        Stream.unwrap(
          Effect.map(reach(plugin, chat), (found) => follow(found, 0, null)),
        ),
      Respond: (respond) =>
        Effect.flatMap(reach(respond.plugin, respond.chat), (found) =>
          asked(
            found.operations.answer({
              approval: respond.approval,
              approve: respond.approve,
              ...credentialOf(respond.credential),
            }),
          ),
        ),
      Cancel: ({ plugin, chat }) =>
        Effect.flatMap(reach(plugin, chat), (found) =>
          asked(found.operations.cancel()),
        ),
      Notes: ({ plugin }) =>
        Effect.gen(function* () {
          const skill = yield* chats.skill(plugin);
          const learnings = yield* Effect.mapError(
            chats.learnings(plugin),
            ({ message }) => new ChatRefused({ why: message }),
          );
          return { skill, learnings };
        }),
      Attention: () =>
        live.changes.pipe(
          Stream.mapEffect(() => Effect.option(live.chats)),
          Stream.map((held) =>
            held._tag === 'None'
              ? []
              : Object.values(held.value.model.attention).sort(
                  (a, b) => b.at - a.at,
                ),
          ),
          Stream.changesWith(sameAttention),
        ),
    };
  }),
);

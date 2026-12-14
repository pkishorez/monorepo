import { Effect, Option, Stream } from 'effect';
import {
  type AnswerApproval,
  type ChatAt,
  ChatRpc,
  HostRefused,
  type SendChat,
  type StartChat,
} from '@kestack/connect-host-contract';
import type {
  ChatEvent,
  ChatInfo,
  ChoicesComputer,
} from '@kestack/connect-plugin-contract/shared';
import type { Away } from '../../agents/contract/index.ts';
import type { Computer } from '../../cloud/contract/index.ts';
import type { Hosting } from './host.ts';

const NEWEST = 2;

const refused = (why: string) => new HostRefused({ why });

const fromAway = ({ why }: Away) => refused(why);

const mine = (
  computers: ReadonlyArray<Computer>,
  id: string,
): Effect.Effect<Computer, HostRefused> => {
  const found = computers.find((computer) => computer.id === id);
  return found === undefined
    ? Effect.fail(refused('That Computer isn’t yours.'))
    : Effect.succeed(found);
};

export const chatHandlers = ({ agents, cloud, at }: Hosting) => {
  const { account, plugin } = at;
  const on = (computer: string) => ({ account, computer });

  const computers = Stream.runHead(cloud.listing(account)).pipe(
    Effect.map((listing) =>
      Option.isSome(listing) && listing.value._tag === 'Listed'
        ? listing.value.computers
        : [],
    ),
  );

  const targetOf = (computer: string, chat: string) =>
    Effect.gen(function* () {
      const listed = yield* agents
        .chats(on(computer), plugin)
        .pipe(Effect.mapError(fromAway));
      const found = listed.find(({ id }) => id === chat);
      if (found === undefined) return yield* refused('That Chat is gone.');
      return found.target;
    });

  const followed = (events: Stream.Stream<ChatEvent, Away>) =>
    events.pipe(Stream.mapError(fromAway));

  return ChatRpc.toLayer({
    ChatChoices: () =>
      Effect.flatMap(computers, (all) =>
        Effect.forEach(
          all,
          (computer): Effect.Effect<ChoicesComputer> =>
            computer.online
              ? agents.models(on(computer.id)).pipe(
                  Effect.map((models) => ({ tooOld: false, models })),
                  Effect.catch((away) =>
                    Effect.succeed({ tooOld: away.tooOld, models: [] }),
                  ),
                  Effect.map(({ tooOld, models }) => ({
                    id: computer.id,
                    name: computer.name,
                    online: true,
                    tooOld,
                    models,
                  })),
                )
              : Effect.succeed({
                  id: computer.id,
                  name: computer.name,
                  online: false,
                  tooOld: false,
                  models: [],
                }),
          { concurrency: 'unbounded' },
        ),
      ),
    Chats: () =>
      Effect.gen(function* () {
        const all = yield* computers;
        const listed = yield* Effect.forEach(
          all.filter(({ online }) => online),
          (computer) =>
            agents
              .chats(on(computer.id), plugin)
              .pipe(Effect.orElseSucceed((): ReadonlyArray<ChatInfo> => [])),
          { concurrency: 'unbounded' },
        );
        return listed
          .flat()
          .toSorted((one, other) => other.updatedAt - one.updatedAt)
          .slice(0, NEWEST);
      }),
    ChatStart: ({ computer, target, model, text }: StartChat) =>
      Stream.unwrap(
        Effect.gen(function* () {
          const all = yield* computers;
          yield* mine(all, computer);
          yield* mine(all, target);
          const skill = yield* agents.notes(on(target), plugin).pipe(
            Effect.map((notes) => notes.skill),
            Effect.orElseSucceed(() => null),
          );
          return followed(
            agents.start(on(computer), { plugin, target, model, text, skill }),
          );
        }),
      ),
    ChatSend: ({ computer, chat, text, model }: SendChat) =>
      Stream.unwrap(
        Effect.map(targetOf(computer, chat), (target) =>
          followed(
            agents.send(on(computer), {
              plugin,
              chat,
              target,
              text,
              ...(model === undefined ? {} : { model }),
            }),
          ),
        ),
      ),
    ChatOpen: ({ computer, chat }: ChatAt) =>
      followed(agents.open(on(computer), { plugin, chat })),
    ChatRespond: ({ computer, chat, approval, approve }: AnswerApproval) =>
      Effect.flatMap(targetOf(computer, chat), (target) =>
        agents
          .respond(on(computer), { plugin, chat, target, approval, approve })
          .pipe(Effect.mapError(fromAway)),
      ),
    ChatCancel: ({ computer, chat }: ChatAt) =>
      agents
        .cancel(on(computer), { plugin, chat })
        .pipe(Effect.mapError(fromAway)),
    ChatNotes: ({ computer }: { readonly computer: string }) =>
      agents.notes(on(computer), plugin).pipe(Effect.mapError(fromAway)),
  });
};

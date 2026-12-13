import { Effect, Option, Stream } from 'effect';
import type { ChatEvent, ChatInfo } from '@kestack/connect-protocol/agent';
import {
  type AgentOfChat,
  type AgentRespond,
  type AgentSend,
  type AgentStart,
  HostRefused,
} from '@kestack/connect-protocol/frame';
import type { Agents, Away } from '../../agents/contract/index.ts';
import type { Cloud, Computer } from '../../cloud/contract/index.ts';
import type { FrameAt } from '../contract/index.ts';

const NEWEST = 2;

const refused = (why: string) => new HostRefused({ why });

const fromAway = ({ why }: Away) => refused(why);

const linkOf = (computer: string, chat: string) => `${computer}:${chat}`;

export interface AgentLine {
  readonly agents: Agents['Service'];
  readonly cloud: Cloud['Service'];
  readonly targets: Map<string, string>;
}

const computersOf = (cloud: Cloud['Service'], account: string) =>
  Stream.runHead(cloud.listing(account)).pipe(
    Effect.map((listing) =>
      Option.isSome(listing) && listing.value._tag === 'Listed'
        ? listing.value.computers
        : [],
    ),
  );

const yours = (
  computers: ReadonlyArray<Computer>,
  id: string,
): Effect.Effect<Computer, HostRefused> => {
  const found = computers.find((computer) => computer.id === id);
  return found === undefined
    ? Effect.fail(refused('That Computer isn’t yours.'))
    : Effect.succeed(found);
};

export const agentHandlers = (line: AgentLine, at: FrameAt) => {
  const { agents, cloud, targets } = line;
  const { account, plugin } = at;
  const on = (computer: string) => ({ account, computer });

  const remember = (chats: ReadonlyArray<ChatInfo>) => {
    for (const chat of chats)
      targets.set(linkOf(chat.computer, chat.id), chat.target);
    return chats;
  };

  const heard = (computer: string) => (event: ChatEvent) => {
    if (event._tag === 'Started')
      targets.set(linkOf(computer, event.chat), event.target);
  };

  const targetOf = (computer: string, chat: string) =>
    Effect.gen(function* () {
      const known = targets.get(linkOf(computer, chat));
      if (known !== undefined) return known;
      const listed = remember(
        yield* agents
          .chats(on(computer), plugin)
          .pipe(Effect.mapError(fromAway)),
      );
      const found = listed.find(({ id }) => id === chat);
      if (found === undefined) return yield* refused('That Chat is gone.');
      return found.target;
    });

  const followed = (computer: string, events: Stream.Stream<ChatEvent, Away>) =>
    events.pipe(
      Stream.tap((event) => Effect.sync(() => heard(computer)(event))),
      Stream.mapError(fromAway),
    );

  return {
    AgentChoices: () =>
      Effect.gen(function* () {
        const computers = yield* computersOf(cloud, account);
        return yield* Effect.forEach(
          computers,
          (computer) =>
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
        );
      }),
    AgentChats: () =>
      Effect.gen(function* () {
        const computers = yield* computersOf(cloud, account);
        const listed = yield* Effect.forEach(
          computers.filter(({ online }) => online),
          (computer) =>
            agents
              .chats(on(computer.id), plugin)
              .pipe(Effect.orElseSucceed((): ReadonlyArray<ChatInfo> => [])),
          { concurrency: 'unbounded' },
        );
        return remember(listed.flat())
          .toSorted((one, other) => other.updatedAt - one.updatedAt)
          .slice(0, NEWEST);
      }),
    AgentStart: ({ computer, target, model, text }: AgentStart) =>
      Stream.unwrap(
        Effect.gen(function* () {
          const computers = yield* computersOf(cloud, account);
          yield* yours(computers, computer);
          yield* yours(computers, target);
          const skill = yield* agents.notes(on(target), plugin).pipe(
            Effect.map((notes) => notes.skill),
            Effect.orElseSucceed(() => null),
          );
          return followed(
            computer,
            agents.start(on(computer), { plugin, target, model, text, skill }),
          );
        }),
      ),
    AgentSend: ({ computer, chat, text, model }: AgentSend) =>
      Stream.unwrap(
        Effect.map(targetOf(computer, chat), (target) =>
          followed(
            computer,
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
    AgentOpen: ({ computer, chat }: AgentOfChat) =>
      followed(computer, agents.open(on(computer), { plugin, chat })),
    AgentRespond: ({ computer, chat, approval, approve }: AgentRespond) =>
      Effect.flatMap(targetOf(computer, chat), (target) =>
        agents
          .respond(on(computer), { plugin, chat, target, approval, approve })
          .pipe(Effect.mapError(fromAway)),
      ),
    AgentCancel: ({ computer, chat }: AgentOfChat) =>
      agents
        .cancel(on(computer), { plugin, chat })
        .pipe(Effect.mapError(fromAway)),
    AgentNotes: ({ computer }: { readonly computer: string }) =>
      agents.notes(on(computer), plugin).pipe(Effect.mapError(fromAway)),
  };
};

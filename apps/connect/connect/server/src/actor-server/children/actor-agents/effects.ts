import { Clock, Effect, Schedule, Stream } from 'effect';
import type { OperationsOf, SelfOf } from '@kestack/kabuki/types';
import { AssistantData } from '../../../services/assistant-data/contract/index.ts';
import { CodingAgents } from '../../../services/coding-agents/contract/index.ts';
import { keepKey } from '../../shared/index.ts';
import type { AgentsShape } from './shape.ts';
import {
  checkKey,
  liveAgents,
  seenAgents,
  toCheck,
  usualAgents,
  whyNotUsable,
} from './shared/index.ts';

type Self = SelfOf<typeof AgentsShape>;

const AGAIN_LATER = Schedule.spaced('5 seconds');

const NOT_AN_AGENT =
  'Claude and Codex never used this folder. Sign in with it first, in a terminal.';

const refused = (why: string) => ({ _tag: 'Refused', why }) as const;

export const recover = (self: Self) =>
  Effect.gen(function* () {
    const data = yield* AssistantData;
    const stored = yield* data.agents.pipe(
      Effect.tapError(({ message }) => Effect.logWarning(message)),
      Effect.retry({ schedule: AGAIN_LATER }),
      Effect.orDie,
    );
    const { homes } = yield* CodingAgents;
    const usual = usualAgents(homes).filter(
      ({ agentId }) => !stored.some((agent) => agent.agentId === agentId),
    );
    yield* Effect.forEach(usual, data.keepAgent).pipe(
      Effect.catch(({ message }) => Effect.logWarning(message)),
    );
    yield* self.send({ _tag: 'Recovered', agents: [...usual, ...stored] });
  });

export const check = (self: Self, key: string) =>
  Effect.gen(function* () {
    const { model } = yield* self.get;
    const agent = model.agents.find((one) => checkKey(model, one) === key);
    if (agent === undefined) return;
    const status = yield* (yield* CodingAgents).status(agent).pipe(
      Effect.catchCause((cause) =>
        Effect.as(Effect.logWarning(`${agent.name} broke`, cause), {
          _tag: 'Failed',
          why: 'It could not be asked.',
        } as const),
      ),
    );
    yield* self.send({
      _tag: 'Checked',
      agentId: agent.agentId,
      asked: model.checks[agent.agentId]?.asked ?? 0,
      status,
    });
  });

export const keep = (self: Self, key: string) =>
  Effect.gen(function* () {
    const { model } = yield* self.get;
    const agent = model.agents.find(({ agentId }) => {
      const keeping = model.keeping[agentId];
      return keeping !== undefined && keepKey(agentId, keeping) === key;
    });
    if (agent === undefined) return;
    const { agentId } = agent;
    const turn = model.keeping[agentId]?.turn ?? 0;
    yield* (yield* AssistantData).keepAgent(agent).pipe(
      Effect.andThen(self.send({ _tag: 'Kept', agentId, turn })),
      Effect.catchTag('NotKept', ({ message }) =>
        self.send({ _tag: 'NotKept', agentId, turn, why: message }),
      ),
      Effect.catchCause((cause) =>
        self.send({ _tag: 'NotKept', agentId, turn, why: String(cause) }),
      ),
    );
  });

const ready = (self: Self) => self.until(({ state }) => state._tag === 'Ready');

const liveAgent = (self: Self, agentId: string) =>
  Effect.gen(function* () {
    const { model } = yield* ready(self);
    const agent = liveAgents(model).find((one) => one.agentId === agentId);
    return agent === undefined
      ? yield* Effect.fail(refused('This agent is not here any more.'))
      : { agent, model };
  });

const onceKept = (self: Self, agentId: string) =>
  Effect.gen(function* () {
    const { model } = yield* self.until(
      ({ model }) => model.keeping[agentId] === undefined,
    );
    const why = model.refused[agentId];
    if (why !== undefined) return yield* Effect.fail(refused(why));
  });

const named = (name: string | undefined) =>
  name?.trim() === ''
    ? Effect.fail(refused('An agent needs a name.'))
    : Effect.void;

const homeAt = (folder: string) =>
  Effect.gen(function* () {
    const found = yield* (yield* CodingAgents).locate(folder);
    return found ?? (yield* Effect.fail(refused(NOT_AN_AGENT)));
  });

const freeHome = (
  model: Parameters<typeof whyNotUsable>[0],
  home: string,
  except: string | null,
) => {
  const why = whyNotUsable(model, { home, except });
  return why === null ? Effect.void : Effect.fail(refused(why));
};

export const operations = {
  agents: (self) =>
    Effect.gen(function* () {
      const { userHome, homes } = yield* CodingAgents;
      return yield* Stream.unwrap(
        Effect.map(self.changes, Stream.fromQueue),
      ).pipe(
        Stream.filter(({ state }) => state._tag === 'Ready'),
        Stream.map(({ model }) => ({
          userHome,
          homes,
          agents: seenAgents(model),
        })),
        Stream.changesWith(
          (before, after) => JSON.stringify(before) === JSON.stringify(after),
        ),
        Stream.toQueue({ capacity: 'unbounded' }),
      );
    }),
  add: (self, { agentId, name, home: folder }) =>
    Effect.gen(function* () {
      yield* named(name);
      const { kind, home } = yield* homeAt(folder);
      const { model } = yield* ready(self);
      yield* freeHome(model, home, null);
      const before = model.agents.find((agent) => agent.home === home);
      if (before !== undefined) {
        yield* self.send({ _tag: 'RestoreAsked', agentId: before.agentId });
        return yield* onceKept(self, before.agentId);
      }
      yield* self.send({
        _tag: 'AddAsked',
        agent: {
          agentId,
          list: 'all',
          kind,
          name,
          home,
          model: null,
          effort: null,
          addedAt: yield* Clock.currentTimeMillis,
          firstSince: null,
          removedAt: null,
        },
      });
      yield* onceKept(self, agentId);
    }),
  change: (self, { agentId, change }) =>
    Effect.gen(function* () {
      const { agent, model } = yield* liveAgent(self, agentId);
      yield* named(change.name);
      const moved =
        change.home === undefined ? undefined : yield* homeAt(change.home);
      if (moved !== undefined && moved.kind !== agent.kind)
        return yield* Effect.fail(
          refused(
            `This folder is ${moved.kind}, and this agent ${agent.kind}.`,
          ),
        );
      if (moved !== undefined) yield* freeHome(model, moved.home, agentId);
      yield* self.send({
        _tag: 'ChangeAsked',
        agentId,
        change: {
          ...change,
          ...(moved === undefined ? {} : { home: moved.home }),
        },
        at: yield* Clock.currentTimeMillis,
      });
      yield* onceKept(self, agentId);
    }),
  check: (self, { agentId }) =>
    Effect.gen(function* () {
      yield* liveAgent(self, agentId);
      yield* self.send({ _tag: 'CheckAsked', agentId });
      yield* self.until(
        ({ model }) =>
          !toCheck(model).some((agent) => agent.agentId === agentId),
      );
    }),
  remove: (self, { agentId }) =>
    Effect.gen(function* () {
      yield* liveAgent(self, agentId);
      yield* self.send({
        _tag: 'RemoveAsked',
        agentId,
        at: yield* Clock.currentTimeMillis,
      });
      yield* onceKept(self, agentId);
    }),
  restore: (self, { agentId }) =>
    Effect.gen(function* () {
      const { model } = yield* ready(self);
      const agent = model.agents.find((one) => one.agentId === agentId);
      if (agent === undefined)
        return yield* Effect.fail(refused('This agent is not here any more.'));
      yield* freeHome(model, agent.home, agentId);
      yield* self.send({ _tag: 'RestoreAsked', agentId });
      yield* onceKept(self, agentId);
    }),
} satisfies OperationsOf<typeof AgentsShape>;

import { Clock, Effect, Schedule, Stream } from 'effect';
import type { OperationsOf, SelfOf } from '@kestack/kabuki/types';
import { AssistantData } from '../../../services/assistant-data/contract/index.ts';
import { CodingAgents } from '../../../services/coding-agents/contract/index.ts';
import type { SigningIn } from '../../../services/coding-agents/contract/index.ts';
import { keepKey } from '../../shared/index.ts';
import type { Agent, AgentsShape } from './shape.ts';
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
  'No agent ever used this folder. Add a new one, and sign in to it here.';
const ONE_ANTIGRAVITY = 'Antigravity keeps one account for each Computer.';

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

export const readUsage = (self: Self, key: string) =>
  Effect.gen(function* () {
    const { model } = yield* self.get;
    const agent = model.agents.find((one) => checkKey(model, one) === key);
    if (agent === undefined) return;
    yield* self.send({
      _tag: 'UsageRead',
      agentId: agent.agentId,
      asked: model.checks[agent.agentId]?.answered ?? 0,
      usage: yield* (yield* CodingAgents).usage(agent),
    });
  });

export const signIn = (self: Self, key: string) =>
  Effect.gen(function* () {
    const { model } = yield* self.get;
    const agent = model.agents.find(({ agentId }) => {
      const signing = model.signIns[agentId];
      return signing !== undefined && keepKey(agentId, signing) === key;
    });
    if (agent === undefined) return;
    const { agentId } = agent;
    const turn = model.signIns[agentId]?.turn ?? 0;
    const giveIt = (signing: SigningIn) =>
      Effect.gen(function* () {
        const { model } = yield* self.until(
          ({ model }) => (model.signIns[agentId]?.given ?? null) !== null,
        );
        yield* signing.giveCode(model.signIns[agentId]?.given ?? '');
        return yield* Effect.never;
      });
    yield* Effect.gen(function* () {
      const signing = yield* (yield* CodingAgents).signIn(agent);
      const { link, code, wantsCode } = signing;
      yield* self.send({
        _tag: 'SignInShown',
        agentId,
        turn,
        link,
        code,
        wantsCode,
      });
      yield* Effect.raceFirst(signing.ended, giveIt(signing));
      yield* self.send({ _tag: 'SignedIn', agentId, turn });
    }).pipe(
      Effect.scoped,
      Effect.catchTag('NotSignedIn', ({ why }) =>
        self.send({ _tag: 'NotSignedIn', agentId, turn, why }),
      ),
      Effect.catchDefect(() =>
        self.send({
          _tag: 'NotSignedIn',
          agentId,
          turn,
          why: 'Signing in broke. Try again.',
        }),
      ),
    );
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

const newAgent = (
  agentId: string,
  name: string,
  { kind, home }: Pick<Agent, 'kind' | 'home'>,
) =>
  Effect.map(Clock.currentTimeMillis, (addedAt): Agent => ({
    agentId,
    list: 'all',
    kind,
    name,
    home,
    model: null,
    effort: null,
    addedAt,
    firstSince: null,
    removedAt: null,
  }));

const keepNew = (self: Self, agent: Agent) =>
  Effect.andThen(
    self.send({ _tag: 'AddAsked', agent }),
    onceKept(self, agent.agentId),
  );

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
      yield* keepNew(self, yield* newAgent(agentId, name, { kind, home }));
    }),
  addNew: (self, { agentId, kind }) =>
    Effect.gen(function* () {
      const agents = yield* CodingAgents;
      const { model } = yield* ready(self);
      const home = agents.homes[kind];
      const usual = model.agents.find((agent) => agent.home === home);
      if (usual === undefined) {
        yield* keepNew(self, yield* newAgent(agentId, kind, { kind, home }));
        return { agentId };
      }
      if (usual.removedAt !== null) {
        yield* self.send({ _tag: 'RestoreAsked', agentId: usual.agentId });
        yield* onceKept(self, usual.agentId);
        return { agentId: usual.agentId };
      }
      if (kind === 'Antigravity')
        return yield* Effect.fail(refused(ONE_ANTIGRAVITY));
      const made = yield* agents
        .makeHome(kind)
        .pipe(Effect.mapError(({ why }) => refused(why)));
      const count = liveAgents(model).filter((agent) => agent.kind === kind);
      yield* keepNew(
        self,
        yield* newAgent(agentId, `${kind} ${count.length + 1}`, made),
      );
      return { agentId };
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
  signIn: (self, { agentId }) =>
    Effect.gen(function* () {
      yield* liveAgent(self, agentId);
      yield* self.send({ _tag: 'SignInAsked', agentId });
      yield* self.until(
        ({ model }) => model.signIns[agentId]?.step._tag !== 'Starting',
      );
    }),
  giveCode: (self, { agentId, code }) =>
    Effect.gen(function* () {
      yield* liveAgent(self, agentId);
      if (code.trim() === '')
        return yield* Effect.fail(refused('Paste the code first.'));
      yield* self.send({ _tag: 'CodeGiven', agentId, code });
      yield* self.until(
        ({ model }) => model.signIns[agentId]?.step._tag !== 'Checking',
      );
    }),
  stopSignIn: (self, { agentId }) =>
    self.send({ _tag: 'SignInStopped', agentId }),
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

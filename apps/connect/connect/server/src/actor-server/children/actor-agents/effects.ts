import { Clock, Effect, Schedule, Schema, Stream } from 'effect';
import { Accounts, CLAUDE } from '@kestack/ai-toolkit/accounts';
import type { SigningIn } from '@kestack/ai-toolkit/accounts';
import { Command } from '@kestack/kabuki';
import type { OperationsOf, SelfOf } from '@kestack/kabuki/types';
import { AssistantData } from '../../../services/assistant-data/contract/index.ts';
import { keepKey } from '../../shared/index.ts';
import type { Agent, AgentsShape } from './shape.ts';
import {
  checkKey,
  liveAgents,
  mainProvider,
  samePlace,
  seenAgents,
  seenStatus,
  seenUsage,
  toCheck,
  waitingFor,
} from './shared/index.ts';

type Self = SelfOf<typeof AgentsShape>;

const AGAIN_LATER = Schedule.spaced('5 seconds');

const ONCE_A_DAY = Schedule.spaced('1 day');

const PATIENCE = '40 seconds';

const TOO_LONG = 'It took too long to answer.';

const refused = (why: string) => ({ _tag: 'Refused', why }) as const;

export const recover = (self: Self) =>
  Effect.gen(function* () {
    const data = yield* AssistantData;
    const stored = yield* data.agents.pipe(
      Effect.tapError(({ message }) => Effect.logWarning(message)),
      Effect.retry({ schedule: AGAIN_LATER }),
      Effect.orDie,
    );
    const hasClaude = stored.some(({ provider }) => provider === CLAUDE);
    const usual = hasClaude ? [] : [yield* usualClaude];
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
    const status = yield* (yield* Accounts).status(agent).pipe(
      Effect.map(seenStatus),
      Effect.timeout(PATIENCE),
      Effect.catchTags({
        AccountsFailed: ({ why }) =>
          Effect.succeed({ _tag: 'Failed', why } as const),
        TimeoutError: () =>
          Effect.succeed({ _tag: 'Failed', why: TOO_LONG } as const),
      }),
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
    const limits = yield* (yield* Accounts).limits(agent).pipe(
      Effect.timeout(PATIENCE),
      Effect.catchCause((cause) =>
        Effect.as(
          Effect.logWarning(`${agent.name} did not say its usage`, cause),
          null,
        ),
      ),
    );
    yield* self.send({
      _tag: 'UsageRead',
      agentId: agent.agentId,
      asked: model.checks[agent.agentId]?.answered ?? 0,
      usage: limits === null ? null : seenUsage(limits),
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
      const signing = yield* (yield* Accounts).signIn(agent);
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

export const workOnClaudeCode = (self: Self, work: string) =>
  Effect.gen(function* () {
    const { installClaude, updateClaude } = yield* Accounts;
    yield* work === 'Installing' ? installClaude : updateClaude;
    yield* self.send({ _tag: 'ClaudeCodeReady' });
  }).pipe(
    Effect.catchTag('AccountsFailed', ({ why }) =>
      self.send({ _tag: 'ClaudeCodeFailed', why }),
    ),
    Effect.catchDefect((defect) =>
      self.send({ _tag: 'ClaudeCodeFailed', why: String(defect) }),
    ),
  );

export const signOut = Command.make('signOut', {
  args: Schema.Struct({ provider: Schema.String, home: Schema.String }),
  run: (account) =>
    Effect.flatMap(Accounts, (accounts) => accounts.signOut(account)).pipe(
      Effect.catchCause((cause) =>
        Effect.logWarning('A removed account was not signed out', cause),
      ),
    ),
});

export const keepClaudeCodeUpdated = (self: Self) =>
  Effect.gen(function* () {
    const { keepClaudeUpdated } = yield* Accounts;
    yield* keepClaudeUpdated.pipe(
      Effect.flatMap((isNewer) =>
        isNewer ? self.send({ _tag: 'ClaudeCodeUpdated' }) : Effect.void,
      ),
      Effect.catchCause((cause) =>
        Effect.logWarning('Claude Code was not updated', cause),
      ),
      Effect.repeat(ONCE_A_DAY),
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
      ? yield* Effect.fail(refused('This account is not here any more.'))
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

const placed = (
  agentId: string,
  name: string,
  provider: string,
  taken: ReadonlyArray<Agent>,
) =>
  Effect.gen(function* () {
    const place = yield* (yield* Accounts).place(provider, taken);
    return {
      ...place,
      agentId,
      list: 'all',
      name,
      addedAt: yield* Clock.currentTimeMillis,
      removedAt: null,
    } satisfies Agent;
  });

const usualClaude = Effect.suspend(() =>
  placed(CLAUDE, mainProvider(CLAUDE)?.name ?? CLAUDE, CLAUDE, []),
);

const providerNamed = (provider: string) =>
  Effect.gen(function* () {
    const main = mainProvider(provider);
    if (main !== undefined) return main.name;
    const { providers } = yield* Accounts;
    const found = (yield* providers.pipe(
      Effect.mapError(({ why }) => refused(why)),
    )).find(({ id }) => id === provider);
    return found === undefined
      ? yield* Effect.fail(refused('Connect does not know this provider.'))
      : found.name;
  });

const keepNew = (self: Self, agent: Agent) =>
  Effect.andThen(
    self.send({ _tag: 'AddAsked', agent }),
    onceKept(self, agent.agentId),
  );

const checked = (self: Self, agentId: string) =>
  Effect.gen(function* () {
    yield* self.send({ _tag: 'CheckAsked', agentId });
    yield* self.until(
      ({ model }) => !toCheck(model).some((agent) => agent.agentId === agentId),
    );
  });

export const operations = {
  agents: (self) =>
    Stream.unwrap(Effect.map(self.changes, Stream.fromQueue)).pipe(
      Stream.filter(({ state }) => state._tag === 'Ready'),
      Stream.map(({ model }) => seenAgents(model)),
      Stream.changesWith(
        (before, after) => JSON.stringify(before) === JSON.stringify(after),
      ),
      Stream.toQueue({ capacity: 'unbounded' }),
    ),
  add: (self, { agentId, provider }) =>
    Effect.gen(function* () {
      const { model } = yield* ready(self);
      const waiting = waitingFor(model, provider);
      if (waiting !== undefined) return { agentId: waiting.agentId };
      const name = yield* providerNamed(provider);
      const taken = liveAgents(model);
      const count = taken.filter((one) => one.provider === provider).length;
      const agent = yield* placed(
        agentId,
        count === 0 ? name : `${name} ${count + 1}`,
        provider,
        taken,
      );
      const before = model.agents.find(
        (one) => one.removedAt !== null && samePlace(one, agent),
      );
      if (before === undefined) {
        yield* keepNew(self, agent);
        return { agentId };
      }
      yield* self.send({ _tag: 'RestoreAsked', agentId: before.agentId });
      yield* onceKept(self, before.agentId);
      return { agentId: before.agentId };
    }),
  rename: (self, { agentId, name }) =>
    Effect.gen(function* () {
      yield* liveAgent(self, agentId);
      if (name.trim() === '')
        return yield* Effect.fail(refused('An account needs a name.'));
      yield* self.send({ _tag: 'RenameAsked', agentId, name: name.trim() });
      yield* onceKept(self, agentId);
    }),
  check: (self, { agentId }) =>
    Effect.gen(function* () {
      yield* liveAgent(self, agentId);
      yield* checked(self, agentId);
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
  useKey: (self, { agentId, key }) =>
    Effect.gen(function* () {
      const { agent } = yield* liveAgent(self, agentId);
      if (key.trim() === '')
        return yield* Effect.fail(refused('Paste the key first.'));
      yield* (yield* Accounts)
        .useKey(agent, key.trim())
        .pipe(Effect.mapError(({ why }) => refused(why)));
      yield* checked(self, agentId);
    }),
  remove: (self, { agentId }) =>
    Effect.gen(function* () {
      const { model } = yield* ready(self);
      if (!liveAgents(model).some((agent) => agent.agentId === agentId)) return;
      yield* self.send({
        _tag: 'RemoveAsked',
        agentId,
        at: yield* Clock.currentTimeMillis,
      });
      yield* onceKept(self, agentId);
    }),
  installClaudeCode: (self) =>
    self.send({ _tag: 'ClaudeCodeAsked', work: 'Installing' }),
  updateClaudeCode: (self) =>
    self.send({ _tag: 'ClaudeCodeAsked', work: 'Updating' }),
} satisfies OperationsOf<typeof AgentsShape>;

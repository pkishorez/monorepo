import { Effect, Schedule, Schema } from 'effect';
import type { SelfOf, WorkersOf } from '@kestack/kabuki/types';
import { AgentsRefused } from '@kestack/connect-cloud-contract/agent';
import { ModelChoice, Provider } from '@kestack/connect-plugin-contract/shared';
import { Agents } from '../../../../services/agents/contract/index.js';
import { Store } from '../../../../services/store/contract/index.js';
import {
  type AgentsShape,
  isKept,
  offIn,
  sameModels,
  settingsOf,
  twiceIn,
} from './shared/index.js';

type AgentsSelf = SelfOf<typeof AgentsShape>;
type RecoveringSelf = SelfOf<typeof AgentsShape, 'Recovering'>;
type ReadySelf = SelfOf<typeof AgentsShape, 'Ready'>;

const AGAIN = Schedule.min([
  Schedule.exponential('200 millis'),
  Schedule.spaced('10 seconds'),
]);

const KEPT_WITHIN = '10 seconds';

const isProvider = Schema.is(Provider);

const isChoice = Schema.is(ModelChoice);

const refused = (why: string) => new AgentsRefused({ why });

const recover = (self: RecoveringSelf) =>
  Effect.gen(function* () {
    const store = yield* Store;
    const on = yield* store.agentsOn;
    const models = yield* store.models;
    return {
      on: on.filter(isProvider),
      models: models.filter(isChoice).map((model) => ({ ...model })),
    };
  }).pipe(
    Effect.tapError((failed) =>
      Effect.logWarning(`${failed.message}; trying again`),
    ),
    Effect.retry(AGAIN),
    Effect.orDie,
    Effect.flatMap(({ on, models }) =>
      self.send({ _tag: 'Recovered', on, models }),
    ),
  );

const keep = (self: ReadySelf, key: string) => {
  const { on, models } = JSON.parse(key) as {
    readonly on: Array<Provider>;
    readonly models: Array<ModelChoice>;
  };
  return Effect.gen(function* () {
    const store = yield* Store;
    yield* store.keepAgentsOn(on);
    yield* store.keepModels(models);
  }).pipe(
    Effect.tapError((failed) =>
      Effect.logWarning(`${failed.message}; trying again`),
    ),
    Effect.retry(AGAIN),
    Effect.orDie,
    Effect.andThen(self.send({ _tag: 'Kept', on, models })),
  );
};

const within =
  (what: string) =>
  <A>(effect: Effect.Effect<A, AgentsRefused>) =>
    effect.pipe(
      Effect.timeoutOrElse({
        duration: KEPT_WITHIN,
        orElse: () => Effect.fail(refused(`${what} within ${KEPT_WITHIN}`)),
      }),
    );

const sent = (self: AgentsSelf, message: Parameters<AgentsSelf['send']>[0]) =>
  Effect.flatMap(self.send(message), (said) =>
    said === 'refused' || said === 'ignored'
      ? Effect.fail(refused('The Agents settings are not taking changes'))
      : Effect.void,
  );

const refusedFor = (
  models: ReadonlyArray<ModelChoice>,
  on: ReadonlyArray<Provider>,
) => {
  const off = offIn(models, on);
  if (off.length > 0)
    return Effect.fail(
      refused(`Turn ${off[0]!.provider} on before adding ${off[0]!.model}`),
    );
  const twice = twiceIn(models);
  return twice.length > 0
    ? Effect.fail(refused(`${twice[0]!.model} is listed twice`))
    : Effect.void;
};

const ready = (self: AgentsSelf) =>
  self.until(({ state }) => state._tag === 'Ready');

const answer = (self: AgentsSelf) =>
  Effect.gen(function* () {
    const agents = yield* Agents;
    yield* agents.answer({
      settings: Effect.map(ready(self), ({ model }) => settingsOf(model)).pipe(
        within('The Agents settings were not read'),
      ),
      setAgent: (provider, on) =>
        Effect.gen(function* () {
          yield* ready(self);
          yield* sent(self, { _tag: 'AgentTurned', provider, on });
          yield* self.until(
            ({ model }) =>
              model.stored.on.includes(provider) === on ||
              model.on.includes(provider) !== on,
          );
        }).pipe(within(`${provider} could not be turned ${on ? 'on' : 'off'}`)),
      setModels: (models) =>
        Effect.gen(function* () {
          const { model } = yield* ready(self);
          yield* refusedFor(models, model.on);
          yield* sent(self, { _tag: 'ModelsSet', models: [...models] });
          const { model: taken } = yield* self.get;
          if (!sameModels(taken.models, models))
            yield* refusedFor(models, taken.on);
          yield* self.until(
            ({ model: now }) =>
              sameModels(now.stored.models, models) ||
              !sameModels(now.models, models),
          );
        }).pipe(within('The Models list could not be kept')),
    });
    return yield* Effect.never;
  }).pipe(Effect.scoped);

export const workers: WorkersOf<typeof AgentsShape> = {
  answer: { run: answer },
};

export const recoveringWorkers: WorkersOf<typeof AgentsShape, 'Recovering'> = {
  recover: { run: recover },
};

export const readyWorkers: WorkersOf<typeof AgentsShape, 'Ready'> = {
  keep: {
    each: ({ model }) =>
      isKept(model) ? [] : [JSON.stringify(settingsOf(model))],
    run: keep,
  },
};

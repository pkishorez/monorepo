import { Effect, type Redacted, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { Mutation } from '@kestack/kabuki/query';
import {
  KeyName,
  ModelChoice,
  Provider,
} from '@kestack/connect-plugin-contract/shared';
import {
  Agents,
  type Away,
  type ComputerAt,
} from '../../../../../../../../../../services/agents/contract/index.ts';
import {
  AskedModels,
  AskedProviders,
  computerTag,
  withTurned,
} from './shared/index.ts';

const At = { account: Schema.String, computer: Schema.String };

const Turn = Schema.Struct({ provider: Provider, on: Schema.Boolean });
type Turn = typeof Turn.Type;

const TurnAgents = Mutation.make('ComputerPage.turnAgents', {
  run: ({ at, turns }: { at: ComputerAt; turns: ReadonlyArray<Turn> }) =>
    Effect.flatMap(Agents, (agents) =>
      Effect.forEach(
        turns,
        ({ provider, on }) => agents.setAgent(at, provider, on),
        { discard: true },
      ),
    ),
  optimistic: ({ at, turns }) => [
    AskedProviders.patch(at, (providers) => withTurned(providers, turns)),
  ],
  invalidates: ({ at }) => [
    `${computerTag(at)}/providers`,
    `${computerTag(at)}/models`,
  ],
});

const SetModels = Mutation.make('ComputerPage.setModels', {
  run: ({
    at,
    models,
  }: {
    at: ComputerAt;
    models: ReadonlyArray<ModelChoice>;
  }) => Effect.flatMap(Agents, (agents) => agents.setModels(at, models)),
  optimistic: ({ at, models }) => [AskedModels.patch(at, () => models)],
  invalidates: ({ at }) => [`${computerTag(at)}/models`],
});

const SetKey = Mutation.make('ComputerPage.setKey', {
  run: ({
    at,
    name,
    value,
  }: {
    at: ComputerAt;
    name: string;
    value: Redacted.Redacted<string>;
  }) => Effect.flatMap(Agents, (agents) => agents.setKey(at, name, value)),
  invalidates: ({ at }) => [`${computerTag(at)}/keys`],
});

const RemoveKey = Mutation.make('ComputerPage.removeKey', {
  run: ({ at, name }: { at: ComputerAt; name: string }) =>
    Effect.flatMap(Agents, (agents) => agents.removeKey(at, name)),
  invalidates: ({ at }) => [`${computerTag(at)}/keys`],
});

const written = <R>(
  what: string,
  attempt: string,
  write: Effect.Effect<unknown, Away, R>,
) =>
  write.pipe(
    Effect.as({ _tag: 'Written' as const, what }),
    Effect.catch((away) =>
      Effect.succeed({
        _tag: 'WriteFailed' as const,
        what,
        attempt,
        why: away.why,
      }),
    ),
  );

export const turnAgents = Command.make('turnAgents', {
  args: Schema.Struct({
    ...At,
    what: Schema.String,
    turns: Schema.Array(Turn),
  }),
  run: ({ account, computer, what, turns }) =>
    written(
      what,
      turns.length === 1 && turns[0]?.on === false
        ? 'Couldn’t turn it off.'
        : 'Couldn’t turn it on.',
      TurnAgents({ at: { account, computer }, turns }),
    ),
});

export const saveModels = Command.make('saveModels', {
  args: Schema.Struct({ ...At, models: Schema.Array(ModelChoice) }),
  run: ({ account, computer, models }) =>
    written(
      'models',
      'Couldn’t change the models.',
      SetModels({ at: { account, computer }, models }),
    ),
});

export const saveKey = Command.make('saveKey', {
  args: Schema.Struct({
    ...At,
    name: KeyName,
    value: Schema.Redacted(Schema.String),
  }),
  run: ({ account, computer, name, value }) =>
    written(
      `key/${name}`,
      'Couldn’t save the key.',
      SetKey({
        at: { account, computer },
        name,
        value: value as Redacted.Redacted<string>,
      }),
    ),
});

export const removeKey = Command.make('removeKey', {
  args: Schema.Struct({ ...At, name: KeyName }),
  run: ({ account, computer, name }) =>
    written(
      `key/${name}`,
      'Couldn’t remove the key.',
      RemoveKey({ at: { account, computer }, name }),
    ),
});

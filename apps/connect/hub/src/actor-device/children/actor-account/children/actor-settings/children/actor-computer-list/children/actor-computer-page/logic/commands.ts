import { Effect, type Redacted, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { Replica } from '@kestack/replica-toolkit';
import {
  AskedKeys,
  AskedModels,
  AskedProviders,
} from '../../../../../../../../../../replica/index.ts';
import {
  KeyName,
  ModelChoice,
  Provider,
} from '@kestack/connect-plugin-contract/shared';
import {
  Agents,
  Away,
} from '../../../../../../../../../../services/agents/contract/index.ts';
import { withTurned } from './shared/index.ts';

const At = { account: Schema.String, computer: Schema.String };

const Turn = Schema.Struct({ provider: Provider, on: Schema.Boolean });

const TurnAgents = Replica.mutation('ComputerPage.turnAgents', {
  requires: { providers: AskedProviders, models: AskedModels },
  args: Schema.Struct({ ...At, turns: Schema.Array(Turn) }),
  error: Away,
  optimistic: ({ account, computer, turns }, { providers }) =>
    providers.at({ account, computer }).update((draft) => {
      draft.said = withTurned(draft.said, turns) as typeof draft.said;
    }),
  run: ({ account, computer, turns }) =>
    Effect.flatMap(Agents, (agents) =>
      Effect.forEach(
        turns,
        ({ provider, on }) =>
          agents.setAgent({ account, computer }, provider, on),
        { discard: true },
      ),
    ),
  commit: (_, { account, computer }, { providers, models }) => {
    providers.at({ account, computer }).refresh();
    models.at({ account, computer }).refresh();
  },
});

const SetModels = Replica.mutation('ComputerPage.setModels', {
  requires: { models: AskedModels },
  args: Schema.Struct({ ...At, models: Schema.Array(ModelChoice) }),
  error: Away,
  optimistic: ({ account, computer, models }, handles) =>
    handles.models.at({ account, computer }).update((draft) => {
      draft.said = models as typeof draft.said;
    }),
  run: ({ account, computer, models }) =>
    Effect.flatMap(Agents, (agents) =>
      agents.setModels({ account, computer }, models),
    ),
});

const SetKey = Replica.mutation('ComputerPage.setKey', {
  requires: { keys: AskedKeys },
  args: Schema.Struct({
    ...At,
    name: KeyName,
    value: Schema.Redacted(Schema.String),
  }),
  error: Away,
  optimistic: () => {},
  run: ({ account, computer, name, value }) =>
    Effect.flatMap(Agents, (agents) =>
      agents.setKey(
        { account, computer },
        name,
        value as Redacted.Redacted<string>,
      ),
    ),
  commit: (_, { account, computer }, { keys }) =>
    keys.at({ account, computer }).refresh(),
});

const RemoveKey = Replica.mutation('ComputerPage.removeKey', {
  requires: { keys: AskedKeys },
  args: Schema.Struct({ ...At, name: KeyName }),
  error: Away,
  optimistic: () => {},
  run: ({ account, computer, name }) =>
    Effect.flatMap(Agents, (agents) =>
      agents.removeKey({ account, computer }, name),
    ),
  commit: (_, { account, computer }, { keys }) =>
    keys.at({ account, computer }).refresh(),
});

const written = <R>(
  what: string,
  attempt: string,
  write: Effect.Effect<unknown, { readonly _tag: string }, R>,
) =>
  write.pipe(
    Effect.as({ _tag: 'Written' as const, what }),
    Effect.catch((failed) =>
      Effect.succeed({
        _tag: 'WriteFailed' as const,
        what,
        attempt,
        why:
          failed instanceof Away
            ? failed.why
            : ((failed as { readonly message?: string }).message ?? ''),
      }),
    ),
  );

export const askAgain = Command.make('askAgain', {
  args: Schema.Struct(At),
  run: (at) =>
    Effect.all(
      [
        AskedProviders.effect.refresh(at),
        AskedModels.effect.refresh(at),
        AskedKeys.effect.refresh(at),
      ],
      { concurrency: 'unbounded', discard: true },
    ).pipe(Effect.ignore),
});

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
      TurnAgents.effect.run({ account, computer, turns }),
    ),
});

export const saveModels = Command.make('saveModels', {
  args: Schema.Struct({ ...At, models: Schema.Array(ModelChoice) }),
  run: ({ account, computer, models }) =>
    written(
      'models',
      'Couldn’t change the models.',
      SetModels.effect.run({ account, computer, models }),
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
      SetKey.effect.run({ account, computer, name, value }),
    ),
});

export const removeKey = Command.make('removeKey', {
  args: Schema.Struct({ ...At, name: KeyName }),
  run: ({ account, computer, name }) =>
    written(
      `key/${name}`,
      'Couldn’t remove the key.',
      RemoveKey.effect.run({ account, computer, name }),
    ),
});

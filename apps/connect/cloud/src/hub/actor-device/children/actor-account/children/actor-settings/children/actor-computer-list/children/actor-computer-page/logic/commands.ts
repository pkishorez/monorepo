import { Effect, type Redacted, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import {
  KeyName,
  ModelChoice,
  Provider,
} from '@kestack/connect-protocol/agent';
import {
  Agents,
  type Away,
  type ComputerAt,
} from '../../../../../../../../../../services/agents/contract/index.ts';

const At = { account: Schema.String, computer: Schema.String };

export const readSetup = (at: ComputerAt) =>
  Effect.flatMap(Agents, (agents) =>
    Effect.all(
      {
        providers: agents.providers(at),
        models: agents.models(at),
        keys: agents.keys(at),
      },
      { concurrency: 'unbounded' },
    ),
  );

const written = <E extends Away, R>(
  at: ComputerAt,
  what: string,
  attempt: string,
  write: Effect.Effect<unknown, E, R>,
) =>
  write.pipe(
    Effect.andThen(readSetup(at)),
    Effect.map((setup) => ({ _tag: 'Written' as const, what, setup })),
    Effect.catch((away) =>
      Effect.succeed({
        _tag: 'WriteFailed' as const,
        what,
        attempt,
        why: away.why,
        tooOld: away.tooOld,
      }),
    ),
  );

export const turnAgents = Command.make('turnAgents', {
  args: Schema.Struct({
    ...At,
    what: Schema.String,
    turns: Schema.Array(
      Schema.Struct({ provider: Provider, on: Schema.Boolean }),
    ),
  }),
  run: ({ account, computer, what, turns }) =>
    written(
      { account, computer },
      what,
      turns.length === 1 && turns[0]?.on === false
        ? 'Couldn’t turn it off.'
        : 'Couldn’t turn it on.',
      Effect.flatMap(Agents, (agents) =>
        Effect.forEach(turns, ({ provider, on }) =>
          agents.setAgent({ account, computer }, provider, on),
        ),
      ),
    ),
});

export const saveModels = Command.make('saveModels', {
  args: Schema.Struct({ ...At, models: Schema.Array(ModelChoice) }),
  run: ({ account, computer, models }) =>
    written(
      { account, computer },
      'models',
      'Couldn’t change the models.',
      Effect.flatMap(Agents, (agents) =>
        agents.setModels({ account, computer }, models),
      ),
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
      { account, computer },
      `key/${name}`,
      'Couldn’t save the key.',
      Effect.flatMap(Agents, (agents) =>
        agents.setKey(
          { account, computer },
          name,
          value as Redacted.Redacted<string>,
        ),
      ),
    ),
});

export const removeKey = Command.make('removeKey', {
  args: Schema.Struct({ ...At, name: KeyName }),
  run: ({ account, computer, name }) =>
    written(
      { account, computer },
      `key/${name}`,
      'Couldn’t remove the key.',
      Effect.flatMap(Agents, (agents) =>
        agents.removeKey({ account, computer }, name),
      ),
    ),
});

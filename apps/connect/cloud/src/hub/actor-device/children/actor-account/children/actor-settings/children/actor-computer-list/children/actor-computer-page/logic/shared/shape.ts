import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import {
  Effort,
  KeyInfo,
  KeyName,
  ModelChoice,
  Provider,
  ProviderState,
} from '@kestack/connect-protocol/agent';
import { Agents } from '../../../../../../../../../../../services/agents/contract/index.ts';
import {
  Computer,
  Plugin,
} from '../../../../../../../../logic/shared/index.ts';

export const Setup = Schema.Struct({
  providers: Schema.Array(ProviderState),
  models: Schema.Array(ModelChoice),
  keys: Schema.Array(KeyInfo),
});
export type Setup = typeof Setup.Type;

export const Reading = Schema.Union([
  Schema.TaggedStruct('Loading', {}),
  Schema.TaggedStruct('TooOld', {}),
  Schema.TaggedStruct('Unreachable', { why: Schema.String }),
  Schema.TaggedStruct('Ready', Setup.fields),
]);
export type Reading = typeof Reading.Type;

export const Slip = Schema.Struct({
  attempt: Schema.String,
  why: Schema.String,
});
export type Slip = typeof Slip.Type;

export const ComputerPageShape = Actor.define('ComputerPage', {
  description:
    'One Computer’s own page, read live from it and never kept in Cloud: its AI agents and whether each is signed in, the models apps may use in order, the keys it holds, and the apps it runs',
  requires: [Agents],
  input: Schema.Struct({ account: Schema.String, computer: Schema.String }),
  props: {
    computer: Schema.NullOr(Computer),
    plugins: Schema.Array(Plugin),
  },
  model: {
    account: Schema.String,
    computer: Schema.String,
    reading: Reading,
    busy: Schema.Array(Schema.String),
    failed: Schema.NullOr(Slip),
    found: Schema.Boolean,
  },
  message: {
    Loaded: Setup.fields,
    LoadFailed: { why: Schema.String, tooOld: Schema.Boolean },
    Written: { what: Schema.String, setup: Setup },
    WriteFailed: {
      what: Schema.String,
      attempt: Schema.String,
      why: Schema.String,
      tooOld: Schema.Boolean,
    },
    Retried: Schema.Struct({}).annotate({
      description:
        'Ask the Computer again for its agents, models and keys, as after signing an agent in there or when it could not be reached',
    }),
    AgentTurned: Schema.Struct({
      provider: Provider,
      on: Schema.Boolean,
    }).annotate({
      description:
        'Turn one AI agent on or off on this Computer; its models join or leave the list apps may use',
    }),
    FoundTurnedOn: Schema.Struct({}).annotate({
      description:
        'Turn on every agent found signed in on this Computer that is still off, as the banner offers',
    }),
    FoundDismissed: Schema.Struct({}).annotate({
      description: 'Put away the banner offering to turn on the agents found',
    }),
    ModelAdded: Schema.Struct({ model: ModelChoice }).annotate({
      description:
        'Add a model of an agent that is on to the end of the list apps may use',
    }),
    ModelsSorted: Schema.Struct({ models: Schema.Array(ModelChoice) }).annotate(
      {
        description:
          'Put the models in this order, across agents; apps try the first one first',
      },
    ),
    ModelEffortSet: Schema.Struct({
      model: ModelChoice,
      effort: Effort,
    }).annotate({
      description:
        'Give one model on the list a different effort; how hard it thinks, from low to most',
    }),
    ModelRemoved: Schema.Struct({ model: ModelChoice }).annotate({
      description: 'Take one model off the list apps may use',
    }),
    KeySaved: Schema.Struct({
      name: KeyName,
      value: Schema.Redacted(Schema.String),
    }).annotate({
      description:
        'Keep a key on this Computer under its name, replacing one of the same name; only its last 4 characters ever leave it',
    }),
    KeyRemoved: Schema.Struct({ name: KeyName }).annotate({
      description:
        'Delete a key from this Computer; apps that use it stop working until it is added again',
    }),
    FailureDismissed: Schema.Struct({}).annotate({
      description: 'Put away why the last change failed',
    }),
  },
});

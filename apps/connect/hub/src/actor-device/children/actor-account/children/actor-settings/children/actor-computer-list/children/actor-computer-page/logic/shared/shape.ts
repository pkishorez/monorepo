import { Effect, Layer, Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Replica } from '@kestack/replica-toolkit';
import {
  Effort,
  KeyInfo,
  KeyName,
  ModelChoice,
  Provider,
  ProviderState,
} from '@kestack/connect-plugin-contract/shared';
import {
  Agents,
  type Away,
  type ComputerAt,
} from '../../../../../../../../../../../services/agents/contract/index.ts';
import { AccountGroup } from '../../../../../../../../../../logic/shared/index.ts';
import {
  Computer,
  Plugin,
} from '../../../../../../../../logic/shared/index.ts';

export const Unreached = Schema.TaggedStruct('Unreached', {
  why: Schema.String,
  tooOld: Schema.Boolean,
});
export type Unreached = typeof Unreached.Type;

const ComputerGroup = AccountGroup.child('computer');

const unreached = (away: Away): Unreached => ({
  _tag: 'Unreached',
  why: away.why,
  tooOld: away.tooOld,
});

const asked = <A>(
  part: string,
  said: Schema.Codec<A, any, never, never>,
  ask: (agents: Agents['Service'], at: ComputerAt) => Effect.Effect<A, Away>,
) =>
  Replica.single(`computer-${part}`, {
    group: ComputerGroup,
    schema: Schema.Struct({ said }),
    error: Unreached,
    fetch: (at) =>
      Effect.flatMap(Agents, (agents) => ask(agents, at)).pipe(
        Effect.map((value) => ({ said: value })),
        Effect.mapError(unreached),
      ),
    staleTime: '30 seconds',
    gcTime: '30 minutes',
  });

export const AskedProviders = asked(
  'providers',
  Schema.Array(ProviderState),
  (agents, at) => agents.providers(at),
);

export const AskedModels = asked(
  'models',
  Schema.Array(ModelChoice),
  (agents, at) => agents.models(at),
);

export const AskedKeys = asked('keys', Schema.Array(KeyInfo), (agents, at) =>
  agents.keys(at),
);

export const asking = Layer.mergeAll(
  AskedProviders.layer,
  AskedModels.layer,
  AskedKeys.layer,
);

export const Slip = Schema.Struct({
  attempt: Schema.String,
  why: Schema.String,
});
export type Slip = typeof Slip.Type;

export const ComputerPageShape = Actor.define('ComputerPage', {
  description:
    'One Computer’s own page, read from it through Replica, shown at once from what it said last and asked again behind it, never kept in Cloud: its AI agents and whether each is signed in, the models apps may use in order, the keys it holds, and the apps it runs',
  requires: [
    Agents,
    ...Replica.requires(AskedProviders, AskedModels, AskedKeys),
  ],
  input: Schema.Struct({ account: Schema.String, computer: Schema.String }),
  props: {
    computer: Schema.NullOr(Computer),
    plugins: Schema.Array(Plugin),
  },
  model: {
    account: Schema.String,
    computer: Schema.String,
    busy: Schema.Array(Schema.String),
    failed: Schema.NullOr(Slip),
    found: Schema.Boolean,
  },
  data: {
    providers: AskedProviders.data,
    models: AskedModels.data,
    keys: AskedKeys.data,
  },
  message: {
    Written: { what: Schema.String },
    WriteFailed: {
      what: Schema.String,
      attempt: Schema.String,
      why: Schema.String,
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

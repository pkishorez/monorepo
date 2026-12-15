import { Effect, Schema } from 'effect';
import { Replica } from '@kestack/replica-toolkit';
import {
  KeyInfo,
  ModelChoice,
  ProviderState,
} from '@kestack/connect-plugin-contract/shared';
import {
  Agents,
  type Away,
  type ComputerAt,
} from '../services/agents/contract/index.ts';
import { ComputerGroup } from './groups.ts';

export const Unreached = Schema.TaggedStruct('Unreached', {
  why: Schema.String,
  tooOld: Schema.Boolean,
});
export type Unreached = typeof Unreached.Type;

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

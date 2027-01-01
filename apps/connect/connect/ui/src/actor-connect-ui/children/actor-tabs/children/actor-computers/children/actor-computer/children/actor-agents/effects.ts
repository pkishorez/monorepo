import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import type { SelfOf } from '@kestack/kabuki/types';
import { ConnectServer } from '../../../../../../../../../services/connect-server/contract/index.ts';
import { reachOf } from '../../../../../../../../shared/index.ts';
import type { AgentsShape } from './shape.ts';

const At = Schema.Struct({ address: Schema.String, key: Schema.String });

const OneAgent = { agentId: Schema.String };

const refused = ({ message }: { readonly message: string }) =>
  ({ _tag: 'Refused', why: message }) as const;

export const addAgent = Command.make('addAgent', {
  args: Schema.Struct({ at: At, provider: Schema.String }),
  run: ({ at, provider }) =>
    Effect.flatMap(ConnectServer, ({ agents }) =>
      agents.add(at, { agentId: crypto.randomUUID(), provider }),
    ).pipe(
      Effect.match({
        onSuccess: ({ agentId }) => ({ _tag: 'Added', agentId }) as const,
        onFailure: refused,
      }),
    ),
});

export const giveKey = Command.make('giveKey', {
  args: Schema.Struct({
    at: At,
    ...OneAgent,
    key: Schema.String,
  }),
  run: ({ at, agentId, key }) =>
    Effect.flatMap(ConnectServer, ({ agents }) =>
      agents.useKey(at, agentId, key),
    ).pipe(
      Effect.match({
        onSuccess: () => ({ _tag: 'KeyTaken' }) as const,
        onFailure: ({ message }) =>
          ({ _tag: 'KeyRefused', why: message }) as const,
      }),
    ),
});

const Ask = Schema.Union([
  Schema.TaggedStruct('Check', OneAgent),
  Schema.TaggedStruct('SignIn', OneAgent),
  Schema.TaggedStruct('GiveCode', { ...OneAgent, code: Schema.String }),
  Schema.TaggedStruct('StopSignIn', OneAgent),
  Schema.TaggedStruct('InstallClaudeCode', {}),
  Schema.TaggedStruct('UpdateClaudeCode', {}),
]);

export type Ask = typeof Ask.Type;

export const askAgent = Command.make('askAgent', {
  args: Schema.Struct({ at: At, ask: Ask }),
  run: ({ at, ask }) =>
    Effect.flatMap(ConnectServer, ({ agents }) => {
      switch (ask._tag) {
        case 'Check':
          return agents.check(at, ask.agentId);
        case 'SignIn':
          return agents.signIn(at, ask.agentId);
        case 'GiveCode':
          return agents.giveCode(at, ask.agentId, ask.code);
        case 'StopSignIn':
          return agents.stopSignIn(at, ask.agentId);
        case 'InstallClaudeCode':
          return agents.installClaudeCode(at);
        case 'UpdateClaudeCode':
          return agents.updateClaudeCode(at);
      }
    }).pipe(
      Effect.match({
        onSuccess: () => ({ _tag: 'Done' }) as const,
        onFailure: refused,
      }),
    ),
});

export const checkShown = (self: SelfOf<typeof AgentsShape>, agentId: string) =>
  Effect.gen(function* () {
    const at = reachOf((yield* self.get).props);
    if (at !== null) yield* (yield* ConnectServer).agents.check(at, agentId);
  }).pipe(Effect.ignore({ log: true }));

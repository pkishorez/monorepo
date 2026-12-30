import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import type { SelfOf } from '@kestack/kabuki/types';
import { AddAgent } from '../../../../../../../../../replica/index.ts';
import { ConnectServer } from '../../../../../../../../../services/connect-server/contract/index.ts';
import { reachOf } from '../../../../../../../../shared/index.ts';
import type { AgentsShape } from './shape.ts';

const { agentId: _, ...NewAgent } = AddAgent.args.fields;

const At = { address: Schema.String, key: Schema.String };

const OneAgent = { agentId: Schema.String };

const refused = ({ message }: { readonly message: string }) =>
  ({ _tag: 'Refused', why: message }) as const;

const answered = Effect.match({
  onSuccess: () => ({ _tag: 'Done' }) as const,
  onFailure: refused,
});

export const addAgent = Command.make('addAgent', {
  args: Schema.Struct(NewAgent),
  run: (agent) =>
    AddAgent.effect
      .run({ ...agent, agentId: crypto.randomUUID() })
      .pipe(answered),
});

export const addNewAgent = Command.make('addNewAgent', {
  args: Schema.Struct({ ...At, kind: NewAgent.kind }),
  run: ({ kind, ...at }) =>
    Effect.flatMap(ConnectServer, ({ agents }) =>
      agents.addNew(at, { agentId: crypto.randomUUID(), kind }),
    ).pipe(
      Effect.match({
        onSuccess: ({ agentId }) => ({ _tag: 'Added', agentId }) as const,
        onFailure: refused,
      }),
    ),
});

const Ask = Schema.Union([
  Schema.TaggedStruct('Check', OneAgent),
  Schema.TaggedStruct('SignIn', OneAgent),
  Schema.TaggedStruct('GiveCode', { ...OneAgent, code: Schema.String }),
  Schema.TaggedStruct('StopSignIn', OneAgent),
]);

export const askAgent = Command.make('askAgent', {
  args: Schema.Struct({ at: Schema.Struct(At), ask: Ask }),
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
      }
    }).pipe(answered),
});

export const checkShown = (self: SelfOf<typeof AgentsShape>, agentId: string) =>
  Effect.gen(function* () {
    const at = reachOf((yield* self.get).props);
    if (at !== null) yield* (yield* ConnectServer).agents.check(at, agentId);
  }).pipe(Effect.ignore({ log: true }));

import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { AddAgent } from '../../../../../../../replica/index.ts';
import { ConnectServer } from '../../../../../../../services/connect-server/contract/index.ts';

const { agentId: _, ...NewAgent } = AddAgent.args.fields;

const answered = Effect.match({
  onSuccess: () => ({ _tag: 'Done' }) as const,
  onFailure: ({ message }: { readonly message: string }) =>
    ({ _tag: 'Refused', why: message }) as const,
});

export const addAgent = Command.make('addAgent', {
  args: Schema.Struct(NewAgent),
  run: (agent) =>
    AddAgent.effect
      .run({ ...agent, agentId: crypto.randomUUID() })
      .pipe(answered),
});

export const checkAgent = Command.make('checkAgent', {
  args: Schema.Struct({
    address: Schema.String,
    key: Schema.String,
    agentId: Schema.String,
  }),
  run: ({ agentId, ...at }) =>
    Effect.flatMap(ConnectServer, ({ agents }) =>
      agents.check(at, agentId),
    ).pipe(answered),
});

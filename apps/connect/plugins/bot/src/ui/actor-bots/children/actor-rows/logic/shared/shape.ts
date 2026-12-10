import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Replica } from '@kestack/std-toolkit/replica';
import { Plugin, Transport } from '@kestack/connect-plugin/ui';
import { BotReplica, Seen } from '../../../../logic/shared/index.ts';

const onComputer = Schema.Struct({ computer: Schema.String });

export const BotsOn = Replica.read('BotsOn', {
  uses: [BotReplica],
  args: onComputer,
  query:
    ({ computer }) =>
    (q) =>
      q.from({ bot: BotReplica.at(computer).bots }),
});

export const SessionsOn = Replica.read('SessionsOn', {
  uses: [BotReplica],
  args: onComputer,
  query:
    ({ computer }) =>
    (q) =>
      q.from({ session: BotReplica.at(computer).sessions }),
});

export const ApprovalsOn = Replica.read('ApprovalsOn', {
  uses: [BotReplica],
  args: onComputer,
  query:
    ({ computer }) =>
    (q) =>
      q.from({ approval: BotReplica.at(computer).approvals }),
});

export const RowsShape = Actor.define('Rows', {
  description:
    'One Computer’s bots, sessions and approvals, kept on this device, and how Claude is there; it tells the page each time they change.',
  requires: [BotReplica, Plugin.Connect, Transport],
  input: { computer: Schema.String },
  model: { computer: Schema.String },
  data: {
    bots: BotsOn.result,
    sessions: SessionsOn.result,
    approvals: ApprovalsOn.result,
    status: { schema: Seen.fields.status, initial: null },
  },
  message: { Changed: Seen },
  emits: { Seen },
});

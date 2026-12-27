import { Schema } from 'effect';
import { onComputer } from '@kestack/connect-sdk/ui';
import { Replica } from '@kestack/replica-toolkit';
import { Settings } from '../../server/rpc/library/contract/index.ts';

export const Positions = Replica.collection('positions', {
  group: onComputer.group,
  schema: Schema.Struct({ videoId: Schema.String, time: Schema.Finite }),
  id: 'videoId',
});

export const PositionsOn = Replica.query('PositionsOn', {
  requires: { positions: Positions },
  args: Schema.Struct({ computerId: Schema.String }),
  query:
    ({ computerId }, { positions }) =>
    (q) =>
      q.from({ position: positions.at({ computerId }) }),
});

const LAST = 'last';

export const LastAdded = Replica.collection('last-added', {
  schema: Schema.Struct({
    id: Schema.Literal(LAST),
    computerId: Schema.String,
    settings: Settings,
  }),
  id: 'id',
});

export const LastChoice = Replica.query('LastChoice', {
  requires: { last: LastAdded },
  query:
    (_, { last }) =>
    (q) =>
      q.from({ last: last.at() }).findOne(),
});

export const rememberChoice = (choice: {
  readonly computerId: string;
  readonly settings: Settings;
}) => LastAdded.effect.upsert([{ id: LAST, ...choice }]);

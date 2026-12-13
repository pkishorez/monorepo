import { Clock, Effect } from 'effect';
import type { SelfOf, WorkersOf } from '@kestack/kabuki/types';
import { type ChatShape, isOff } from '../shared/index.js';
import { call } from './call.js';
import { log } from './log.js';
import { recover } from './recover.js';
import { turn } from './turn.js';

const turnedOff = (self: SelfOf<typeof ChatShape>) =>
  Effect.flatMap(Clock.currentTimeMillis, (at) =>
    self.send({ _tag: 'CancelAsked', at }),
  );

export const workers: WorkersOf<typeof ChatShape> = {
  turnedOff: {
    each: (data) =>
      (data.state._tag === 'Running' || data.state._tag === 'Waiting') &&
      isOff(data)
        ? [data.state._tag]
        : [],
    run: turnedOff,
  },
  log: {
    each: ({ model }) =>
      model.unkept.length > 0 ? [String(model.written)] : [],
    run: log,
  },
  turn: {
    each: ({ state }) =>
      state._tag === 'Running' || state._tag === 'Cancelling'
        ? [String(state.turn)]
        : [],
    run: turn,
  },
};

export const recoveringWorkers: WorkersOf<typeof ChatShape, 'Recovering'> = {
  recover: { run: recover },
};

export const callingWorkers: WorkersOf<typeof ChatShape, 'Calling'> = {
  call: { run: call },
};

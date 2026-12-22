import { Effect } from 'effect';
import { dial, listen, reach, waitEnd, waitForReturn } from './effects.ts';
import { SessionShape } from './shape.ts';

export const Session = SessionShape.build({
  init: (line) => ({ state: { _tag: 'Connected', line } }),
  operations: {
    dial,
    drop: (self, { line, at }) =>
      Effect.asVoid(self.send({ _tag: 'Dropped', line, at })),
    move: (self, { line, url }) =>
      Effect.asVoid(self.send({ _tag: 'Moved', line, url })),
    waitEnd,
    reach,
  },
  states: {
    Connected: {
      on: {
        Dialed: ({ line, over }, { state }) =>
          over === state.line.id ? { state: { _tag: 'Connected', line } } : {},
        Dropped: ({ line, at }, { state }) =>
          line === state.line.id
            ? { state: { _tag: 'Reconnecting', line: state.line, since: at } }
            : {},
        Moved: ({ line, url }, { state }) =>
          line === state.line.id
            ? {
                state: {
                  _tag: 'Connected',
                  line: { ...state.line, url },
                },
              }
            : {},
      },
      workers: {
        beat: { each: ({ state }) => [state.line.id], run: listen },
      },
    },
    Reconnecting: {
      on: {
        Dialed: ({ line }) => ({ state: { _tag: 'Connected', line } }),
        GraceEnded: () => ({ emit: { _tag: 'Went' } }),
      },
      workers: { grace: { run: waitForReturn } },
    },
  },
});

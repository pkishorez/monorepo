import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import type { ConnectShape, ConnectState } from './shared/index.ts';

const STEADY_AFTER = 10 * 60 * 1000;

const became = (version: string, state: ConnectState) =>
  ({
    state,
    emit: {
      _tag: 'Changed',
      status: {
        version,
        status: state._tag,
        why: state._tag === 'Failed' ? state.why : null,
      },
    },
  }) as const;

export const init: InitOf<typeof ConnectShape> = (input) => ({
  model: input,
  state: { _tag: 'Starting', tries: 0 },
});

export const startingUpdates: UpdatesOf<typeof ConnectShape, 'Starting'> = {
  ReadyReported: (_, { model, state, at }) =>
    became(model.version, { _tag: 'Running', tries: state.tries, since: at }),
  Ended: ({ why }, { model, state }) =>
    became(model.version, { _tag: 'Failed', tries: state.tries + 1, why }),
};

export const runningUpdates: UpdatesOf<typeof ConnectShape, 'Running'> = {
  Ended: ({ why }, { model, state, at }) =>
    became(model.version, {
      _tag: 'Failed',
      tries: at - state.since > STEADY_AFTER ? 1 : state.tries + 1,
      why,
    }),
};

export const failedUpdates: UpdatesOf<typeof ConnectShape, 'Failed'> = {
  RestartDue: (_, { model, state }) =>
    became(model.version, { _tag: 'Starting', tries: state.tries }),
};

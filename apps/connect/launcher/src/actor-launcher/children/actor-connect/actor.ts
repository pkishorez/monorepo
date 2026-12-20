import type { InstanceOf } from '@kestack/kabuki/types';
import { restart, run } from './effects.ts';
import { ConnectShape, LONGEST_WAIT } from './shape.ts';
import { restartWaitOf } from './shared/index.ts';

type Connect = Pick<InstanceOf<typeof ConnectShape>, 'model' | 'state'>;

const STEADY_AFTER = 10 * 60 * 1000;

const became = (version: string, state: Connect['state']) =>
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

const triesAfterFailing = (connect: Connect) =>
  restartWaitOf(connect) === LONGEST_WAIT
    ? connect.state.tries
    : connect.state.tries + 1;

export const Connect = ConnectShape.build({
  init: (input) => ({ model: input, state: { _tag: 'Starting', tries: 0 } }),
  workers: {
    run: {
      each: ({ state }) => (state._tag === 'Failed' ? [] : [`${state.tries}`]),
      run,
    },
  },
  states: {
    Starting: {
      on: {
        Started: (_, { model, state, at }) =>
          became(model.version, {
            _tag: 'Running',
            tries: state.tries,
            since: at,
          }),
        Ended: ({ why }, { model, state }) =>
          became(model.version, {
            _tag: 'Failed',
            tries: triesAfterFailing({ model, state }),
            why,
          }),
      },
    },
    Running: {
      on: {
        Ended: ({ why }, { model, state, at }) =>
          became(model.version, {
            _tag: 'Failed',
            tries:
              at - state.since > STEADY_AFTER
                ? 1
                : triesAfterFailing({ model, state }),
            why,
          }),
      },
    },
    Failed: {
      on: {
        RestartDue: (_, { model, state }) =>
          became(model.version, { _tag: 'Starting', tries: state.tries }),
      },
      workers: { restart: { run: restart } },
    },
  },
});

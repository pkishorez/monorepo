import type { InitOf, InstanceOf, UpdatesOf } from '@kestack/kabuki/types';
import type { PluginStatus } from '@kestack/connect-plugin';
import { type InstanceShape, READY_WITHIN } from './shared/index.js';

type State = InstanceOf<typeof InstanceShape>['state'];

const MOST_DETAIL = 2000;

const detailOf = (text: string) =>
  text.length <= MOST_DETAIL ? text : `${text.slice(0, MOST_DETAIL - 1)}…`;

const statusOf = (state: State): PluginStatus => {
  switch (state._tag) {
    case 'Preparing':
      return { _tag: 'Preparing' };
    case 'Starting':
      return {
        _tag: 'Starting',
        line: state.line === null ? null : detailOf(state.line),
      };
    case 'Ready':
      return state.line === null
        ? { _tag: 'Ready' }
        : { _tag: 'Ready', line: detailOf(state.line), kind: state.kind };
    case 'Failed':
      return { _tag: 'Failed', why: detailOf(state.why) };
    case 'Stopped':
      return { _tag: 'Stopped' };
  }
};

export const init: InitOf<typeof InstanceShape> = (input) => ({
  model: { ...input, port: null, token: null, readyAt: null },
  state: input.running ? { _tag: 'Preparing' } : { _tag: 'Stopped' },
});

const moved = (state: State) => ({
  state,
  emit: { _tag: 'StatusChanged', status: statusOf(state) } as const,
});

const failed = (why: string, log: ReadonlyArray<string> = []) => ({
  model: { readyAt: null },
  ...moved({ _tag: 'Failed', why, log: [...log] }),
});

const exited = ({
  code,
  log,
}: {
  readonly code: number | null;
  readonly log: ReadonlyArray<string>;
}) => failed(`exited with ${code ?? 'a signal'}`, log);

export const preparingUpdates: UpdatesOf<typeof InstanceShape, 'Preparing'> = {
  Prepared: ({ port, token, uses }) => ({
    model: { port, token },
    state: { _tag: 'Starting', line: null, kind: 'success' },
    emit: [
      { _tag: 'Prepared', port, token, uses },
      { _tag: 'StatusChanged', status: { _tag: 'Starting', line: null } },
    ],
  }),
  StartFailed: ({ why }) => failed(why),
};

export const startingUpdates: UpdatesOf<typeof InstanceShape, 'Starting'> = {
  StartFailed: ({ why }) => failed(why),
  StatusSet: ({ status, log }, { at, state }) => {
    switch (status._tag) {
      case 'Line':
        return moved({
          _tag: 'Starting',
          line: status.text,
          kind: status.kind,
        });
      case 'Starting':
        return moved({ _tag: 'Starting', line: status.line, kind: 'success' });
      case 'Ready':
        return {
          model: { readyAt: at },
          ...moved(
            state.kind === 'success'
              ? { _tag: 'Ready', line: null, kind: 'success' }
              : { _tag: 'Ready', line: state.line, kind: state.kind },
          ),
        };
      case 'Failed':
        return failed(status.why, log);
    }
  },
  Exited: exited,
  TimedOut: ({ log }) => failed(`not ready within ${READY_WITHIN}`, log),
};

export const readyUpdates: UpdatesOf<typeof InstanceShape, 'Ready'> = {
  StatusSet: ({ status, log }) => {
    switch (status._tag) {
      case 'Failed':
        return failed(status.why, log);
      case 'Line':
        return moved({ _tag: 'Ready', line: status.text, kind: status.kind });
      default:
        return {};
    }
  },
  Exited: exited,
};

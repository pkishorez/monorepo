import type { InitOf, InstanceOf, UpdatesOf } from '@kestack/kabuki/types';
import type { PluginStatus } from '@kestack/connect-plugin-contract/shared';
import { Duration } from 'effect';
import {
  type PluginShape,
  READY_WITHIN,
  RESTARTS_AFTER,
} from './shared/index.js';

type Data = InstanceOf<typeof PluginShape>;
type State = Data['state'];
type Model = Data['model'];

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
    case 'Crashed':
      return {
        _tag: 'Starting',
        line: detailOf(`It ${state.why}. Starting again…`),
      };
    case 'Failed':
      return { _tag: 'Failed', why: detailOf(state.why) };
  }
};

export const init: InitOf<typeof PluginShape> = (input) => ({
  model: { ...input, port: null, token: null, readyAt: null, crashes: 0 },
  state: { _tag: 'Preparing' },
});

const moved = (state: State) => ({
  state,
  emit: { _tag: 'StatusChanged', status: statusOf(state) } as const,
});

const failed = (why: string, log: ReadonlyArray<string> = []) => ({
  model: { readyAt: null },
  ...moved({ _tag: 'Failed', why, log: [...log], setup: false }),
});

const STEADY = Duration.toMillis('10 minutes');

const exited = (
  {
    code,
    log,
  }: {
    readonly code: number | null;
    readonly log: ReadonlyArray<string>;
  },
  { model, at }: { readonly model: Model; readonly at: number },
) => {
  const why = `exited with ${code ?? 'a signal'}`;
  const steady = model.readyAt !== null && at - model.readyAt >= STEADY;
  const crashes = steady ? 1 : model.crashes + 1;
  return crashes > RESTARTS_AFTER.length
    ? failed(`${why}, ${crashes} times in a row`, log)
    : {
        model: { readyAt: null, crashes },
        ...moved({ _tag: 'Crashed', why, log: [...log] }),
      };
};

const setupFailed = (missing: ReadonlyArray<string>) =>
  moved({ _tag: 'Failed', why: missing.join('\n'), log: [], setup: true });

const again = () => moved({ _tag: 'Preparing' });

export const preparingUpdates: UpdatesOf<typeof PluginShape, 'Preparing'> = {
  Prepared: ({ port, token }) => ({
    model: { port, token },
    state: { _tag: 'Starting', line: null, kind: 'success' },
    emit: [
      { _tag: 'Prepared', port, token },
      { _tag: 'StatusChanged', status: { _tag: 'Starting', line: null } },
    ],
  }),
  SetupFailed: ({ missing }) => setupFailed(missing),
  StartFailed: ({ why }) => failed(why),
};

export const startingUpdates: UpdatesOf<typeof PluginShape, 'Starting'> = {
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

export const readyUpdates: UpdatesOf<typeof PluginShape, 'Ready'> = {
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

export const crashedUpdates: UpdatesOf<typeof PluginShape, 'Crashed'> = {
  RestartDue: again,
};

export const failedUpdates: UpdatesOf<typeof PluginShape, 'Failed'> = {
  SetupFailed: ({ missing }, { state }) =>
    state.why === missing.join('\n') ? {} : setupFailed(missing),
  SetupPassed: again,
};

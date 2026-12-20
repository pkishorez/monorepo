import { Cause } from 'effect';
import type { InstanceOf } from '@kestack/kabuki/types';
import type { LauncherShape, Status } from '../shape.ts';

type Launcher = Pick<InstanceOf<typeof LauncherShape>, 'model' | 'state'>;

export const activeSignIn = ({ state }: Launcher) =>
  state._tag === 'SignedIn' || state._tag === 'Outdated' ? state.signIn : null;

const connectProgress = ({ model, state }: Launcher): Status | null => {
  const { connect, downloaded, downloadFailed, wanted } = model;
  if (connect !== null) return connect;
  if (downloaded !== null)
    return { version: downloaded.version, status: 'Starting', why: null };
  if (wanted !== null)
    return {
      version: wanted.version,
      status: downloadFailed === null ? 'Downloading' : 'Failed',
      why: null,
    };
  return state._tag === 'Outdated' && state.version !== null
    ? { version: state.version, status: 'Outdated', why: null }
    : null;
};

export const launcherStatus = (launcher: Launcher): Status | null => {
  const connect = activeSignIn(launcher) && connectProgress(launcher);
  const { model, state } = launcher;
  const outdated = state._tag === 'Outdated' ? state.why : null;
  return (
    connect && {
      ...connect,
      why: connect.why ?? model.downloadFailed ?? outdated,
    }
  );
};

export const launcherProblem = (launcher: Launcher) =>
  launcherStatus(launcher)?.why ?? null;

export const describeStatus = ({ version, status, why }: Status) =>
  [`Connect ${version}: ${status}`, ...(why === null ? [] : [why])].join('\n');

export const causeMessage = (cause: Cause.Cause<unknown>) => {
  const error = Cause.squash(cause);
  return error instanceof Error ? error.message : String(error);
};

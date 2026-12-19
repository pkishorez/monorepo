import { Cause } from 'effect';
import type { InstanceOf } from '@kestack/kabuki/types';
import type { LauncherShape, Status } from './shape.ts';

type Launcher = Pick<InstanceOf<typeof LauncherShape>, 'model' | 'state'>;

export const signInOf = ({ state }: Launcher) =>
  state._tag === 'SignedIn' || state._tag === 'Outdated' ? state.signIn : null;

export const isTooOldForCloud = ({ state }: Launcher) =>
  state._tag === 'Outdated' && state.version === null;

export const startableOf = (launcher: Launcher) => {
  const { downloaded } = launcher.model;
  return signInOf(launcher) === null || downloaded === null ? [] : [downloaded];
};

const connectOf = ({ model, state }: Launcher): Status | null => {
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

export const statusOf = (launcher: Launcher): Status | null => {
  const connect = signInOf(launcher) && connectOf(launcher);
  const { model, state } = launcher;
  const outdated = state._tag === 'Outdated' ? state.why : null;
  return (
    connect && {
      ...connect,
      why: connect.why ?? model.downloadFailed ?? outdated,
    }
  );
};

export const describeStatus = ({ version, status, why }: Status) =>
  [`Connect ${version}: ${status}`, ...(why === null ? [] : [why])].join('\n');

export const whyOf = (cause: Cause.Cause<unknown>) => {
  const error = Cause.squash(cause);
  return error instanceof Error ? error.message : String(error);
};

import { Cause } from 'effect';
import type { InstanceOf } from '@kestack/kabuki/types';
import type { LauncherShape, Status } from '../shape.ts';

type Launcher = Pick<InstanceOf<typeof LauncherShape>, 'model' | 'state'>;

export const userFolder = ({ userId }: { readonly userId: string }) =>
  `users/${userId}`;

const connectProgress = ({
  asked,
  connect,
  downloaded,
  downloadFailed,
  outdated,
  wanted,
}: Launcher['model']): Status | null => {
  if (asked === 'Stop')
    return {
      status: 'Stopped, until you start it in Connect',
      why: null,
    };
  if (connect !== null) return connect;
  if (downloaded !== null) return { status: 'Starting', why: null };
  if (wanted !== null)
    return {
      status: downloadFailed === null ? 'Downloading' : 'Failed',
      why: null,
    };
  return outdated === null ? null : { status: 'Outdated', why: null };
};

export const launcherStatus = ({ model, state }: Launcher): Status | null => {
  const connect = state._tag === 'SignedIn' ? connectProgress(model) : null;
  return (
    connect && {
      ...connect,
      why: connect.why ?? model.downloadFailed ?? model.outdated,
    }
  );
};

export const launcherProblem = (launcher: Launcher) =>
  launcherStatus(launcher)?.why ?? null;

export const describeStatus = ({ status, why }: Status) =>
  [`Connect: ${status}`, ...(why === null ? [] : [why])].join('\n');

export const causeMessage = (cause: Cause.Cause<unknown>) => {
  const error = Cause.squash(cause);
  return error instanceof Error ? error.message : String(error);
};

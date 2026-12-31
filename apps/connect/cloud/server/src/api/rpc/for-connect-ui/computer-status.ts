import type { Status } from '@kestack/connect-contracts/cloud-server/for-connect-ui';
import type { Computer } from '../../../services/computers/contract/index.ts';

const LONGEST_START = 3 * 60 * 1000;

export const computerStatus = (
  {
    state,
    connect,
    lastHeardAt,
  }: Pick<Computer, 'state' | 'connect' | 'lastHeardAt'>,
  now: number,
): Status => {
  if (state === 'Stopped') return { _tag: 'Stopped' };
  const status: Status = connect?.status ?? {
    _tag: 'Offline',
    why: 'Connect starts on it within a minute',
    isStarting: true,
  };
  if (status._tag === 'Online') return status;
  const isStarting =
    status.isStarting === true && now - Date.parse(lastHeardAt) < LONGEST_START;
  return { _tag: 'Offline', why: status.why, isStarting };
};

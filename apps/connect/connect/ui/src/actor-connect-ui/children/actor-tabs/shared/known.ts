import type { Apps, Computer } from '../../../../replica/index.ts';
import {
  appsSeen,
  cloudReads,
  computersSeen,
  linkTo,
} from '../../../shared/index.ts';
import type { Connections, Known } from '../../../shared/index.ts';

const runs = ({ apps }: Computer, app: string) =>
  apps.some(({ id, state }) => id === app && state === 'Running');

export const allApps = (known: Known) => appsSeen(known)?.now ?? [];

export const comingApps = (known: Known) => appsSeen(known)?.afterUpdate ?? [];

export const yourApps = (known: Known) =>
  allApps(known).filter(({ id }) => runningOn(known, id).length > 0);

export const addableApps = (known: Known, computer: Computer) =>
  allApps(known).filter(({ id }) => !runs(computer, id));

export const appsOn = (known: Known, computer: Computer) =>
  allApps(known).filter(({ id }) => runs(computer, id));

const appFile = ({ id, ui }: Apps['now'][number]) => `${id}@${ui.sha256}`;

export const appFiles = (known: Known) => yourApps(known).map(appFile);

export const appAt = (known: Known, which: string) =>
  yourApps(known).find((app) => appFile(app) === which);

export const runningOn = (known: Known, app: string) =>
  computersSeen(known).filter((computer) => runs(computer, app));

export const computerStatus = (
  connections: Connections,
  computer: Computer,
) => {
  const link = linkTo(connections, computer);
  if (link === 'Stopped') return { tone: 'idle', line: 'Stopped' } as const;
  if (computer.problem !== null)
    return { tone: 'waiting', line: 'Needs you' } as const;
  switch (link) {
    case 'Waiting':
      return { tone: 'busy', line: 'Waiting to update' } as const;
    case 'Unreached':
      return { tone: 'idle', line: 'Can’t reach it' } as const;
    case 'Connecting':
      return { tone: 'busy', line: 'Connecting…' } as const;
    case 'Online':
      return { tone: 'ready', line: 'Online' } as const;
  }
};

export const isLoading = (known: Known) =>
  cloudReads(known).some(({ _tag }) => _tag === 'Pending');

export const isUnknown = (known: Known) =>
  cloudReads(known).some(
    (read) => read._tag === 'Failure' && read.value === null,
  );

export const isReading = (known: Known) =>
  cloudReads(known).some((read) => read._tag === 'Pending' || read.fetching);

export const failureMessage = (known: Known) => {
  for (const read of cloudReads(known))
    if (read._tag === 'Failure') return read.error.message;
  return null;
};

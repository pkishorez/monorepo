import type { StatusTone } from '@kestack/web-platform/ui/blocks/status-dot';
import type { Apps, Computer } from '../../../../replica/index.ts';
import {
  appsSeen,
  cloudReads,
  computersSeen,
  linkTo,
} from '../../../shared/index.ts';
import type { Connections, Known } from '../../../shared/index.ts';

const isOn = ({ apps }: Computer, app: string) =>
  apps.some(({ id }) => id === app);

export const allApps = (known: Known) => appsSeen(known)?.now ?? [];

export const comingApps = (known: Known) => appsSeen(known)?.afterUpdate ?? [];

export const yourApps = (known: Known) =>
  allApps(known).filter(({ id }) => computersWith(known, id).length > 0);

export const offeredApps = (known: Known) =>
  allApps(known).filter(({ id }) => computersWith(known, id).length === 0);

export const addableApps = (known: Known, computer: Computer) =>
  allApps(known).filter(({ id }) => !isOn(computer, id));

const appFile = ({ id, ui }: Apps['now'][number]) => `${id}@${ui.sha256}`;

export const appFiles = (known: Known) => yourApps(known).map(appFile);

export const appAt = (known: Known, which: string) =>
  yourApps(known).find((app) => appFile(app) === which);

export const computersWith = (known: Known, app: string) =>
  computersSeen(known).filter((computer) => isOn(computer, app));

export const runningOn = (known: Known, app: string) =>
  computersSeen(known).filter(({ apps }) =>
    apps.some(({ id, state }) => id === app && state === 'Running'),
  );

export const computerLine = (connections: Connections, computer: Computer) => {
  const link = linkTo(connections, computer);
  if (link === 'Stopped') return 'Stopped';
  if (computer.problem !== null) return 'Needs you';
  switch (link) {
    case 'Waiting':
      return 'Waiting to update';
    case 'Unreached':
      return 'Can’t reach it';
    case 'Connecting':
      return 'Connecting…';
    case 'Online':
      return 'Online';
  }
};

export const computerTone = (
  connections: Connections,
  computer: Computer,
): StatusTone => {
  const link = linkTo(connections, computer);
  if (link === 'Stopped') return 'idle';
  if (computer.problem !== null) return 'failed';
  if (link === 'Unreached') return 'idle';
  return link === 'Online' ? 'ready' : 'busy';
};

export const computersLine = (
  known: Known,
  connections: Connections,
): { readonly tone: StatusTone; readonly line: string } => {
  const failure = failureMessage(known);
  if (failure !== null)
    return {
      tone: 'idle',
      line: isUnknown(known) ? 'Couldn’t check just now' : failure,
    };
  if (isLoading(known)) return { tone: 'busy', line: 'Connecting…' };
  const computers = computersSeen(known);
  if (computers.length === 0) return { tone: 'idle', line: 'No Computer yet' };
  const online = computers.filter(
    (computer) => computerLine(connections, computer) === 'Online',
  ).length;
  const counted =
    online === computers.length
      ? `${online}`
      : `${online} of ${computers.length}`;
  return {
    tone: online === 0 ? 'idle' : 'ready',
    line: `${counted} ${computers.length === 1 ? 'Computer' : 'Computers'} online`,
  };
};

export const appTone = (
  connections: Connections,
  computer: Computer,
  app: string,
): StatusTone => {
  if (linkTo(connections, computer) !== 'Online') return 'idle';
  const status = connections.computers[computer.computerId]?.seen?.apps.find(
    ({ id }) => id === app,
  )?.status;
  switch (status?._tag) {
    case 'Running':
      return 'ready';
    case 'Crashed':
      return 'failed';
    default:
      return 'busy';
  }
};

export const appLine = (
  connections: Connections,
  computer: Computer,
  app: string,
) => {
  const wanted = computer.apps.find(({ id }) => id === app);
  if (wanted === undefined) return null;
  if (wanted.state === 'Stopped') return 'Stopped. Its data is kept.';
  const link = linkTo(connections, computer);
  if (link !== 'Online') return null;
  const status = connections.computers[computer.computerId]?.seen?.apps.find(
    ({ id }) => id === app,
  )?.status;
  switch (status?._tag) {
    case undefined:
    case 'Stopped':
    case 'Starting':
      return 'Starting…';
    case 'Downloading':
      return 'Downloading…';
    case 'Running':
      return 'Running';
    case 'Updating':
      return 'Running · Updating…';
    case 'Crashed':
      return `Crashed: ${status.why}`;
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

import type { StatusTone } from '@kestack/web-platform/ui/blocks/status-dot';
import type { Computer } from '../../../../replica/index.ts';
import {
  cloudReads,
  computersSeen,
  linkTo,
  releasesSeen,
} from '../../../shared/index.ts';
import type { Connections, Known } from '../../../shared/index.ts';

export const yourApps = (known: Known) => {
  const releases = releasesSeen(known);
  return (releases?.apps ?? []).flatMap((app) => {
    const version = releases?.yours.apps[app.id];
    return version === undefined ? [] : [{ ...app, version }];
  });
};

export const offeredApps = (known: Known) => {
  const releases = releasesSeen(known);
  return (releases?.apps ?? []).filter(
    ({ id }) => !Object.hasOwn(releases?.yours.apps ?? {}, id),
  );
};

export const versionOfConnect = (known: Known) =>
  releasesSeen(known)?.yours.connect ?? null;

export const newVersions = (known: Known) => {
  const releases = releasesSeen(known);
  if (releases === null) return { connect: null, apps: [] };
  const { yours, latest } = releases;
  return {
    connect: yours.connect === latest.connect ? null : latest.connect,
    apps: yourApps(known).flatMap(({ id, name, icon, version }) => {
      const newest = latest.apps[id];
      return newest === undefined || newest === version
        ? []
        : [{ id, name, icon, version: newest }];
    }),
  };
};

export const hasUpdates = (known: Known) => {
  const { connect, apps } = newVersions(known);
  return connect !== null || apps.length > 0;
};

const appVersion = ({ id, version }: { id: string; version: string }) =>
  `${id}@${version}`;

export const appVersions = (known: Known) => yourApps(known).map(appVersion);

export const appAt = (known: Known, which: string) =>
  yourApps(known).find((app) => appVersion(app) === which);

export const runningOn = (known: Known, app: string) =>
  computersSeen(known).filter(({ apps }) =>
    apps.some(({ id, state }) => id === app && state === 'Running'),
  );

export const isBehind = (known: Known, { connectVersion }: Computer) =>
  connectVersion !== versionOfConnect(known);

export const computerStatus = (
  connections: Connections,
  computer: Computer,
) => {
  const link = linkTo(connections, computer);
  if (link === 'Stopped') return 'Stopped';
  if (computer.problem !== null) return 'Needs you';
  if (link === 'Unreached') return 'Can’t reach it';
  return link === 'Connecting' ? 'Connecting…' : 'Online';
};

export const computerLine = (
  known: Known,
  connections: Connections,
  computer: Computer,
) => {
  const status = computerStatus(connections, computer);
  return status === 'Online' && isBehind(known, computer)
    ? `Online · Moving to Connect ${versionOfConnect(known)}`
    : status;
};

export const computerTone = (
  known: Known,
  connections: Connections,
  computer: Computer,
): StatusTone => {
  const link = linkTo(connections, computer);
  if (link === 'Stopped') return 'idle';
  if (computer.problem !== null) return 'failed';
  if (link === 'Unreached') return 'idle';
  return link === 'Connecting' || isBehind(known, computer) ? 'busy' : 'ready';
};

export const computersLine = (
  known: Known,
  connections: Connections,
): { readonly tone: StatusTone; readonly line: string } => {
  if (failureMessage(known) !== null)
    return { tone: 'idle', line: 'Couldn’t check just now' };
  if (isLoading(known)) return { tone: 'busy', line: 'Connecting…' };
  const computers = computersSeen(known);
  if (computers.length === 0) return { tone: 'idle', line: 'No Computer yet' };
  const online = computers.filter(
    (computer) => computerStatus(connections, computer) === 'Online',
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
  const status = connections[computer.computerId]?.seen?.apps.find(
    ({ id }) => id === app,
  )?.status;
  switch (status?._tag) {
    case 'Running':
      return 'ready';
    case 'Crashed':
    case 'Outdated':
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
  const status = connections[computer.computerId]?.seen?.apps.find(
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
      return `Running · Moving to ${status.to}`;
    case 'Crashed':
      return `Crashed: ${status.why}`;
    case 'Outdated':
      return `Can’t run here: ${status.why}`;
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

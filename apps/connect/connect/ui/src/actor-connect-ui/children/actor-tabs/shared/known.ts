import { Schema } from 'effect';
import type { AgentSeen, Apps, Computer } from '../../../../replica/index.ts';
import {
  appsSeen,
  cloudReads,
  computersSeen,
  linkTo,
  localAppsSeen,
} from '../../../shared/index.ts';
import type {
  Connections,
  Known,
  LocalAppSeen,
} from '../../../shared/index.ts';

type OfficialApp = Apps['now'][number];

export const YourApp = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  icon: Schema.String,
  description: Schema.String,
  released: Schema.NullOr(
    Schema.Struct({
      serverSha256: Schema.String,
      ui: Schema.Struct({ url: Schema.String, sha256: Schema.String }),
    }),
  ),
});

export type YourApp = typeof YourApp.Type;

const officialApp = ({
  id,
  name,
  icon,
  description,
  serverSha256,
  ui,
}: OfficialApp): YourApp => ({
  id,
  name,
  icon,
  description,
  released: { serverSha256, ui },
});

const localApp = ({ id, name, icon, description }: LocalAppSeen): YourApp => ({
  id,
  name,
  icon,
  description,
  released: null,
});

const runs = ({ apps }: Computer, app: string) =>
  apps.some(({ id, state }) => id === app && state === 'Running');

export const allApps = (known: Known) => appsSeen(known)?.now ?? [];

export const comingApps = (known: Known) => appsSeen(known)?.afterUpdate ?? [];

export const officialAppsRunning = (known: Known) =>
  allApps(known).filter(({ id }) => runningOn(known, id).length > 0);

export const yourApps = (known: Known) => [
  ...officialAppsRunning(known).map(officialApp),
  ...localAppsSeen(known)
    .filter(({ isRunning }) => isRunning)
    .map(localApp),
];

export const addableApps = (known: Known, computer: Computer) =>
  allApps(known).filter(({ id }) => !runs(computer, id));

export const appsOn = (known: Known, computer: Computer) =>
  yourApps(known).filter(({ id }) => runs(computer, id));

const appFile = ({ id, ui }: OfficialApp) => `${id}@${ui.sha256}`;

export const appFiles = (known: Known) =>
  officialAppsRunning(known).map(appFile);

export const appAt = (known: Known, which: string) =>
  officialAppsRunning(known).find((app) => appFile(app) === which);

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
    case 'Starting':
      return { tone: 'busy', line: 'Starting…' } as const;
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

export const hasNoComputer = (known: Known) =>
  !isLoading(known) && !isUnknown(known) && computersSeen(known).length === 0;

export const isReading = (known: Known) =>
  cloudReads(known).some((read) => read._tag === 'Pending' || read.fetching);

export const failureMessage = (known: Known) => {
  for (const read of cloudReads(known))
    if (read._tag === 'Failure') return read.error.message;
  return null;
};

export const isSignedOut = ({ status }: Pick<AgentSeen, 'status'>) =>
  status?._tag === 'SignedOut';

export const firstNeedsSignIn = (
  agents: ReadonlyArray<Pick<AgentSeen, 'status' | 'isFirst'>>,
) => agents.some((agent) => agent.isFirst && isSignedOut(agent));

export const appsLine = (used: ReadonlyArray<Pick<YourApp, 'name'>>) => {
  const [only] = used;
  if (only === undefined) return 'no Apps';
  return used.length === 1 ? only.name : `${used.length} Apps`;
};

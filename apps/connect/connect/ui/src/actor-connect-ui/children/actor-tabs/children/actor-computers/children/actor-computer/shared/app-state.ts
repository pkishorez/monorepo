import type { Computer } from '../../../../../../../../replica/index.ts';
import { appOn, linkTo } from '../../../../../../../shared/index.ts';
import type { Connections } from '../../../../../../../shared/index.ts';

export interface AppState {
  readonly line: string;
  readonly isWrong: boolean;
  readonly crash: string | null;
  readonly buildingSince: number | null;
}

const quiet = (line: string): AppState => ({
  line,
  isWrong: false,
  crash: null,
  buildingSince: null,
});

const wrong = (line: string, crash: string | null = null): AppState => ({
  ...quiet(line),
  isWrong: true,
  crash,
});

export const appState = (
  connections: Connections,
  computer: Computer,
  app: string,
): AppState | null => {
  const isLocal = computer.apps.some(
    ({ id, local }) => id === app && local !== null,
  );
  const resting = isLocal ? quiet('Local') : null;
  if (linkTo(connections, computer) !== 'Online') return resting;
  const there = appOn(connections, computer.computerId, app);
  const building = there?.local?.building ?? null;
  if (building !== null)
    return { ...quiet('Building'), buildingSince: building.startedAt };
  const hasFailed = (there?.local?.problem ?? null) !== null;
  switch (there?.status._tag) {
    case undefined:
    case 'Stopped':
    case 'Starting':
      return quiet('Starting…');
    case 'Building':
      return quiet('Building…');
    case 'NotBuilt':
      return hasFailed ? wrong('Build failed') : quiet('Not built');
    case 'Downloading':
      return quiet('Downloading…');
    case 'Updating':
      return quiet(isLocal ? 'Starting…' : 'Updating…');
    case 'Crashed':
      return wrong('Crashed', there.status.why);
    case 'Running':
      return hasFailed ? wrong('Build failed') : resting;
  }
};

export const isBuilt = (
  connections: Connections,
  computer: Computer,
  app: string,
) =>
  (appOn(connections, computer.computerId, app)?.local?.current ?? null) !==
  null;

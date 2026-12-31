import type { Computer } from '../../../../../../../../replica/index.ts';
import { appOn, linkTo } from '../../../../../../../shared/index.ts';
import type { Connections } from '../../../../../../../shared/index.ts';

export interface AppState {
  readonly line: string;
  readonly isWrong: boolean;
  readonly why: string | null;
  readonly buildingSince: number | null;
}

const quiet = (line: string): AppState => ({
  line,
  isWrong: false,
  why: null,
  buildingSince: null,
});

const wrong = (line: string, why: string | null = null): AppState => ({
  ...quiet(line),
  isWrong: true,
  why,
});

export const appState = (
  connections: Connections,
  computer: Computer,
  app: string,
): AppState | null => {
  const isLocal = computer.apps.some(
    ({ id, local }) => id === app && local !== null,
  );
  if (linkTo(connections, computer) !== 'Online') return null;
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
    case 'NotDownloaded':
      return wrong(
        isLocal ? 'Didn’t start' : 'Download failed',
        there.status.why,
      );
    case 'Updating':
      if (there.status.problem !== null)
        return wrong('Update failed', there.status.problem);
      return quiet(isLocal ? 'Starting…' : 'Updating…');
    case 'Crashed':
      return wrong('Crashed', there.status.why);
    case 'Running':
      if (hasFailed) return wrong('Build failed');
      return isLocal ? quiet('Running') : null;
  }
};

export const isBuilt = (
  connections: Connections,
  computer: Computer,
  app: string,
) =>
  (appOn(connections, computer.computerId, app)?.local?.current ?? null) !==
  null;

import type { Computer } from '../../../../../../../../replica/index.ts';
import { linkTo } from '../../../../../../../shared/index.ts';
import type { Connections } from '../../../../../../../shared/index.ts';

export interface AppState {
  readonly line: string;
  readonly crash: string | null;
}

const busy = (line: string): AppState => ({ line, crash: null });

export const appState = (
  connections: Connections,
  computer: Computer,
  app: string,
): AppState | null => {
  if (linkTo(connections, computer) !== 'Online') return null;
  const status = connections.computers[computer.computerId]?.seen?.apps.find(
    ({ id }) => id === app,
  )?.status;
  switch (status?._tag) {
    case undefined:
    case 'Stopped':
    case 'Starting':
      return busy('Starting…');
    case 'Downloading':
      return busy('Downloading…');
    case 'Updating':
      return busy('Updating…');
    case 'Crashed':
      return { line: 'Crashed', crash: status.why };
    case 'Running':
      return null;
  }
};

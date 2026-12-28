import { computersSeen, linkTo } from '../../../../../shared/index.ts';
import type { Connections, Known } from '../../../../../shared/index.ts';
import { failureMessage, isLoading, isUnknown } from '../../../shared/index.ts';
import type { AppUpdate } from '../../../shared/index.ts';

const counted = (count: number) =>
  count === 1 ? '1 Computer' : `${count} Computers`;

const connected = (known: Known, connections: Connections) => {
  const links = computersSeen(known).map((computer) =>
    linkTo(connections, computer),
  );
  const online = links.filter((link) => link === 'Online').length;
  if (links.length === 0)
    return { tone: 'idle', line: 'No Computer yet' } as const;
  if (online > 0)
    return {
      tone: 'ready',
      line:
        online === links.length
          ? `${counted(online)} connected`
          : `${online} of ${counted(links.length)} connected`,
    } as const;
  return links.includes('Connecting')
    ? ({ tone: 'busy', line: 'Connecting…' } as const)
    : ({ tone: 'idle', line: 'No Computer connected' } as const);
};

export const homeStatus = (
  known: Known,
  connections: Connections,
  update: AppUpdate | null,
) => {
  const failure = failureMessage(known);
  if (failure !== null)
    return {
      tone: 'idle',
      line: isUnknown(known) ? 'Couldn’t check just now' : failure,
    } as const;
  if (isLoading(known)) return { tone: 'busy', line: 'Connecting…' } as const;
  if (update === null) return connected(known, connections);
  return update.isUpdating
    ? ({ tone: 'busy', line: 'Updating…' } as const)
    : ({ tone: 'waiting', line: 'Update available' } as const);
};

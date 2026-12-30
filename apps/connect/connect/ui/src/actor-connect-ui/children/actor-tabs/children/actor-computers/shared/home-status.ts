import { computersSeen, linkTo } from '../../../../../shared/index.ts';
import type { Connections, Known } from '../../../../../shared/index.ts';
import {
  computerStatus,
  failureMessage,
  isLoading,
  isUnknown,
} from '../../../shared/index.ts';

export const homeStatus = (known: Known, connections: Connections) => {
  const failure = failureMessage(known);
  if (isUnknown(known))
    return { title: 'Connect', tone: 'idle', line: failure } as const;
  if (isLoading(known))
    return { title: 'Connect', tone: 'busy', line: 'Connecting…' } as const;
  const computers = computersSeen(known);
  const [alone] = computers;
  if (alone === undefined)
    return { title: 'Connect', tone: 'idle', line: failure } as const;
  const said = failure === null ? {} : { tone: 'idle' as const, line: failure };
  if (computers.length === 1)
    return {
      title: alone.name,
      ...computerStatus(connections, alone),
      ...said,
    };
  const online = computers.filter(
    (computer) => linkTo(connections, computer) === 'Online',
  ).length;
  return {
    title: 'Computers',
    tone: online > 0 ? ('ready' as const) : ('idle' as const),
    line:
      online === computers.length
        ? `${online} online`
        : `${online} of ${computers.length} online`,
    ...said,
  };
};

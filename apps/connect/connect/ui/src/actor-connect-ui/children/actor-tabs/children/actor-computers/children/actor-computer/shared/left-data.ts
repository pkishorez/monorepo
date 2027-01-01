import type { InstanceOf } from '@kestack/kabuki/types';
import { linkTo, appsSeen } from '../../../../../../../shared/index.ts';
import type { ComputerShape } from '../shape.ts';

type Instance = InstanceOf<typeof ComputerShape>;

export interface DataLeft {
  readonly app: string;
  readonly name: string;
  readonly isDeleting: boolean;
}

export const leftData = ({
  data,
  connections,
  computer,
}: Pick<Instance, 'data'> &
  Pick<
    Instance['props'],
    'connections' | 'computer'
  >): ReadonlyArray<DataLeft> => {
  if (linkTo(connections, computer) !== 'Online') return [];
  const { computerId } = computer;
  const left = connections.computers[computerId]?.seen?.leftBehind ?? [];
  const catalog = appsSeen({ data })?.now ?? [];
  return left.map((app) => ({
    app,
    name: catalog.find(({ id }) => id === app)?.name ?? app,
    isDeleting: data.deletions.value.some(
      ({ status, args }) =>
        (status === 'queued' || status === 'pending') &&
        args.computer === computerId &&
        args.app === app,
    ),
  }));
};

import type { InstanceOf } from '@kestack/kabuki/types';
import { linkTo, releasesSeen } from '../../../../../../../shared/index.ts';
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
  const left = connections[computerId]?.seen?.leftBehind ?? [];
  const catalog = releasesSeen({ data })?.apps ?? [];
  return left.map((app) => ({
    app,
    name: catalog.find(({ id }) => id === app)?.name ?? app,
    isDeleting: data.deletions.value.some(
      ({ status, args }) =>
        status === 'pending' &&
        args.computerId === computerId &&
        args.app === app,
    ),
  }));
};

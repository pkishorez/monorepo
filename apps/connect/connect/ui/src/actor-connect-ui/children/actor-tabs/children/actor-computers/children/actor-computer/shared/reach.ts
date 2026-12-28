import type { InstanceOf } from '@kestack/kabuki/types';
import { linkTo } from '../../../../../../../shared/index.ts';
import type { ComputerShape } from '../shape.ts';

export const reachOf = ({
  connections,
  computer,
}: Pick<
  InstanceOf<typeof ComputerShape>['props'],
  'connections' | 'computer'
>) => {
  const { status } = computer;
  return status._tag === 'Online' && linkTo(connections, computer) === 'Online'
    ? { address: status.address, key: status.key }
    : null;
};

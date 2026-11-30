import type { InstanceOf } from '@kestack/kabuki/types';
import {
  findComputer,
  isOnline,
  keyOf,
  secondsAgo,
} from '../../../../../logic/shared/index.ts';
import type { ComputerShape } from './shape.ts';

type Data = InstanceOf<typeof ComputerShape>;

export const shownComputer = ({ model }: Data) => {
  const { account } = model;
  const computer = findComputer(account, model.id);
  if (account === null || computer === null) return null;
  return {
    ...computer,
    online: isOnline(computer, account.at),
    seen: secondsAgo(account, computer),
    catalog: account.catalog,
    instances: computer.instances.map((instance) => ({
      ...instance,
      key: keyOf(instance),
      busy: computer.busy.includes(keyOf(instance)),
    })),
  };
};

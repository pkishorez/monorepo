import type { InstanceOf } from '@kestack/kabuki/types';
import {
  BUILT_IN,
  findComputer,
  isOnline,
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
    plugins: BUILT_IN.map((plugin) => ({
      ...plugin,
      enabled: computer.enabled.includes(plugin.name),
      busy: computer.busy.includes(plugin.name),
      status: computer.statuses[plugin.name] ?? null,
    })),
  };
};

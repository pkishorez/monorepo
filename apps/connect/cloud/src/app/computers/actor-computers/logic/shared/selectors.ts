import type { DataOf } from '@kestack/kabuki/types';
import { isOnline, secondsAgo } from '../../../../logic/shared/index.ts';
import type { ComputersShape } from './shape.ts';

type Data = DataOf<typeof ComputersShape>;

export const computersListed = ({ model }: Data) => {
  const { account } = model;
  if (account === null) return [];
  return account.computers.map((computer) => ({
    id: computer.id,
    name: computer.name,
    outdated: computer.outdated,
    online: isOnline(computer, account.at),
    seen: secondsAgo(account, computer),
    plugins: computer.enabled.length,
  }));
};

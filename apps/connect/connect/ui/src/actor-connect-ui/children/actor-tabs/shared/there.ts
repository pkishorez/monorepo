import type { Computer } from '../../../../replica/index.ts';
import { reachOf } from '../../../shared/index.ts';
import type { Connections } from '../../../shared/index.ts';

interface OnComputer {
  readonly account: { readonly id: string };
  readonly computer: Computer;
}

export const onComputer = ({ account, computer }: OnComputer) => ({
  account: account.id,
  computer: computer.computerId,
});

export const there = (
  props: OnComputer & { readonly connections: Connections },
) => {
  const at = reachOf(props);
  return at === null ? null : { ...at, ...onComputer(props) };
};

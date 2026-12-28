import type { Computer } from '../../../../../../replica/index.ts';
import { reachOf } from '../../../../../shared/index.ts';
import type { Connections } from '../../../../../shared/index.ts';

export const there = (props: {
  readonly account: { readonly id: string };
  readonly connections: Connections;
  readonly computer: Computer;
}) => {
  const at = reachOf(props);
  return at === null
    ? null
    : {
        ...at,
        account: props.account.id,
        computer: props.computer.computerId,
      };
};

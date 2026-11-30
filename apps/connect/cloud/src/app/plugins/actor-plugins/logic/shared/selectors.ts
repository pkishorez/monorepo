import type { InstanceOf } from '@kestack/kabuki/types';
import {
  BUILT_IN,
  instancesOf,
  isOnline,
  secondsAgo,
} from '../../../../logic/shared/index.ts';
import type { PluginsShape } from './shape.ts';

type Data = InstanceOf<typeof PluginsShape>;

const counted = (count: number) =>
  count === 0
    ? 'No Instances'
    : count === 1
      ? '1 Instance'
      : `${count} Instances`;

export const pluginsListed = ({ model }: Data) =>
  BUILT_IN.map((plugin) => ({
    ...plugin,
    on: instancesOf(model.account, plugin.name).map(
      ({ computer, instance }) => ({
        key: `${computer.id}/${instance.name}`,
        status: instance.status,
      }),
    ),
  }));

export const computersListed = ({ model }: Data) => {
  const { account } = model;
  if (account === null) return [];
  return account.computers.map((computer) => ({
    id: computer.id,
    name: computer.name,
    outdated: computer.outdated,
    online: isOnline(computer, account.at),
    seen: secondsAgo(account, computer),
    instances: counted(computer.instances.length),
  }));
};

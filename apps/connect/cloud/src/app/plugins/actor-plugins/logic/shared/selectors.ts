import type { InstanceOf } from '@kestack/kabuki/types';
import {
  BUILT_IN,
  isOnline,
  runsOn,
  secondsAgo,
} from '../../../../logic/shared/index.ts';
import type { PluginsShape } from './shape.ts';

type Data = InstanceOf<typeof PluginsShape>;

export const pluginsListed = ({ model }: Data) =>
  BUILT_IN.map((plugin) => ({
    ...plugin,
    on: runsOn(model.account, plugin.name).map((computer) => ({
      id: computer.id,
      name: computer.name,
      status: computer.statuses[plugin.name] ?? null,
    })),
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
    plugins:
      computer.enabled.length === 0
        ? 'No Plugins on'
        : computer.enabled.length === 1
          ? '1 Plugin on'
          : `${computer.enabled.length} Plugins on`,
  }));
};

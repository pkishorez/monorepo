import type { PluginComputer } from '@kestack/connect/plugin';
import type { InstanceOf } from '@kestack/kabuki/types';
import {
  type AccountData,
  BUILT_IN,
  type Computer,
  isOnline,
  runsOn,
} from '../../../../logic/shared/index.ts';
import type { PluginShape } from './shape.ts';

type Data = InstanceOf<typeof PluginShape>;

export const aboutOf = ({ model }: Data) =>
  BUILT_IN.find(({ name }) => name === model.plugin) ?? null;

export const runningOn = ({ model }: Data) =>
  runsOn(model.account, model.plugin);

export const troubledOn = (data: Data) =>
  runningOn(data).filter(
    (computer) => computer.statuses[data.model.plugin]?.state !== 'Ready',
  );

export const opens = (data: Data, plugin: string) =>
  data.model.plugin === plugin && runningOn(data).length > 0;

export const linksOf = (
  account: AccountData | null,
  plugin: string,
): ReadonlyArray<PluginComputer> =>
  runsOn(account, plugin).map((each) => {
    const status = each.statuses[plugin] ?? null;
    return {
      id: each.id,
      name: each.name,
      status,
      reachable:
        each.url !== null &&
        isOnline(each, account?.at ?? 0) &&
        status?.state === 'Ready',
    };
  });

export const sameLinks = (
  a: ReadonlyArray<PluginComputer>,
  b: ReadonlyArray<PluginComputer>,
) =>
  a.length === b.length &&
  a.every(
    (each, at) =>
      each.id === b[at]?.id &&
      each.name === b[at]?.name &&
      each.reachable === b[at]?.reachable &&
      each.status?.state === b[at]?.status?.state &&
      each.status?.detail === b[at]?.status?.detail,
  );

export const releaseOf = (
  account: AccountData | null,
  plugin: string,
  computer: string,
): { readonly computer: Computer; readonly hash: string } | null => {
  const found = account?.computers.find((each) => each.id === computer);
  const hash = found?.releases[plugin];
  return found === undefined || hash === undefined || found.url === null
    ? null
    : { computer: found, hash };
};

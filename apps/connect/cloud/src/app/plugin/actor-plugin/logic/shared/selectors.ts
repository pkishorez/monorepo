import type { PluginInstance } from '@kestack/connect/plugin';
import type { InstanceOf } from '@kestack/kabuki/types';
import {
  type AccountData,
  BUILT_IN,
  type Computer,
  describeStatus,
  findComputer,
  findInstance,
  instancesOf,
  isOnline,
  keyOf,
} from '../../../../logic/shared/index.ts';
import type { PluginShape } from './shape.ts';

type Data = InstanceOf<typeof PluginShape>;

export const aboutOf = ({ model }: Data) =>
  BUILT_IN.find(({ name }) => name === model.plugin) ?? null;

export const runningOn = ({ model }: Data) =>
  instancesOf(model.account, model.plugin);

export const troubledOn = (data: Data) =>
  runningOn(data)
    .filter(({ instance }) => instance.status?._tag !== 'Ready')
    .map(({ computer, instance }) => ({
      key: `${computer.id}/${keyOf(instance)}`,
      computer: computer.id,
      label: `${computer.name} · ${instance.name}`,
      instance: instance.name,
      status: instance.status,
    }));

export const opens = (data: Data, plugin: string) =>
  data.model.plugin === plugin && runningOn(data).length > 0;

export const linksOf = (
  account: AccountData | null,
  plugin: string,
): ReadonlyArray<PluginInstance> =>
  instancesOf(account, plugin).map(({ computer, instance }) => ({
    computer: computer.id,
    computerName: computer.name,
    name: instance.name,
    status: instance.status,
    reachable:
      computer.url !== null &&
      isOnline(computer, account?.at ?? 0) &&
      instance.status?._tag === 'Ready',
  }));

export const sameLinks = (
  a: ReadonlyArray<PluginInstance>,
  b: ReadonlyArray<PluginInstance>,
) =>
  a.length === b.length &&
  a.every(
    (each, at) =>
      each.computer === b[at]?.computer &&
      each.computerName === b[at]?.computerName &&
      each.name === b[at]?.name &&
      each.reachable === b[at]?.reachable &&
      describeStatus(each.status) === describeStatus(b[at]?.status),
  );

export const releaseOf = (
  account: AccountData | null,
  plugin: string,
  at: { readonly computer: string; readonly name: string },
): { readonly computer: Computer; readonly hash: string } | null => {
  const computer = findComputer(account, at.computer);
  const instance = findInstance(computer, plugin, at.name);
  return computer === null || instance === null || computer.url === null
    ? null
    : { computer, hash: instance.hash };
};

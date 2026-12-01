import type {
  Origins,
  PluginInstance,
  PluginInstances,
} from '@kestack/connect/plugin';
import type { InstanceOf } from '@kestack/kabuki/types';
import {
  type Computer,
  findComputer,
  findInstance,
  initialOf,
  instancesOf,
  reachable,
  type Saved,
  UI_PLUGINS,
} from '../../../../logic/shared/index.ts';
import type { PluginShape } from './shape.ts';

type Data = InstanceOf<typeof PluginShape>;

export const savedOf = ({ data }: Data) => data.saved.value;

export const knownPlugin = ({ model }: Data) =>
  (UI_PLUGINS as ReadonlyArray<string>).includes(model.plugin);

export const opens = (data: Data, plugin: string) =>
  data.model.plugin === plugin && savedOf(data).account !== null;

export const accountKey = (data: Data) => savedOf(data).account ?? '';

export const initialFor = (data: Data) => initialOf(savedOf(data));

export const linksOf = (
  saved: Saved,
  plugin: string,
): ReadonlyArray<PluginInstance> =>
  instancesOf(saved, plugin).map(({ computer, instance }) => ({
    computer: computer.id,
    computerName: computer.name,
    name: instance.name,
    status: instance.running ? instance.status : { _tag: 'Stopped' as const },
    reachable:
      saved.online &&
      reachable(saved, computer) &&
      instance.running &&
      instance.status?._tag === 'Ready',
  }));

export const originsOf = (saved: Saved): Origins =>
  Object.fromEntries(
    (saved.computers ?? []).map((computer) => [
      computer.id,
      saved.online && reachable(saved, computer) ? computer.url : null,
    ]),
  );

export const instancesFor = (
  saved: Saved,
  plugin: string,
): PluginInstances | null =>
  saved.computers === null
    ? null
    : {
        instances: linksOf(saved, plugin),
        origins: originsOf(saved),
        savedAt: saved.savedAt ?? 0,
        live: saved.live,
      };

export const sameInstances = (a: PluginInstances, b: PluginInstances) =>
  a.live === b.live &&
  JSON.stringify(a.instances) === JSON.stringify(b.instances) &&
  JSON.stringify(a.origins) === JSON.stringify(b.origins);

export const releaseOf = (
  saved: Saved,
  plugin: string,
  at: { readonly computer: string; readonly name: string },
): { readonly computer: Computer; readonly hash: string } | null => {
  const computer = findComputer(saved, at.computer);
  const instance = findInstance(computer, plugin, at.name);
  return computer === null ||
    instance === null ||
    computer.url === null ||
    instance.hash === ''
    ? null
    : { computer, hash: instance.hash };
};

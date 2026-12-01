import type { PluginInstances } from '@kestack/connect/plugin/ui';
import {
  type Computer,
  findComputer,
  findInstance,
  reachable,
  type Saved,
} from './saved.ts';

export const originsOf = (saved: Saved) =>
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
  saved.account === null
    ? {
        online: saved.online,
        live: false,
        savedAt: null,
        origins: {},
        computers: [],
      }
    : saved.computers === null
      ? null
      : {
          online: saved.online,
          live: saved.live,
          savedAt: saved.savedAt,
          origins: originsOf(saved),
          computers: saved.computers.map((computer) => {
            const up = saved.online && reachable(saved, computer);
            return {
              id: computer.id,
              name: computer.name,
              reachable: up,
              instances: computer.instances
                .filter((instance) => instance.plugin === plugin)
                .map((instance) => ({
                  name: instance.name,
                  status: instance.running
                    ? instance.status
                    : { _tag: 'Stopped' as const },
                  reachable:
                    up && instance.running && instance.status?._tag === 'Ready',
                })),
            };
          }),
        };

const timeless = (instances: PluginInstances) =>
  JSON.stringify({ ...instances, savedAt: null });

export const sameInstances = (a: PluginInstances, b: PluginInstances) =>
  timeless(a) === timeless(b);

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

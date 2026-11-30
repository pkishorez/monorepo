import type { InstanceOf } from '@kestack/kabuki/types';
import {
  type Computer,
  instancesOf,
  pluginTitle,
  reachable,
  type Saved,
  shownOf,
  UI_PLUGINS,
} from '../../../../logic/shared/index.ts';
import type { HomeShape } from './shape.ts';

type Data = InstanceOf<typeof HomeShape>;

export const savedOf = ({ data }: Data) => data.saved.value;

const count = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;

export const pluginRowsOf = (data: Data) => {
  const saved = savedOf(data);
  return UI_PLUGINS.map((plugin) => {
    const on = instancesOf(saved, plugin);
    const computers = new Set(on.map(({ computer }) => computer.id)).size;
    const tags = on.map(({ instance }) => shownOf(instance)._tag);
    const failed = tags.filter((tag) => tag === 'Failed').length;
    const starting = tags.filter(
      (tag) => tag === 'Starting' || tag === 'Preparing',
    ).length;
    return {
      plugin,
      title: pluginTitle(plugin),
      summary:
        on.length === 0
          ? 'Not running on any Computer'
          : `${count(on.length, 'Instance', 'Instances')} on ${count(computers, 'Computer', 'Computers')}`,
      starting: starting === 0 ? null : `${starting} starting`,
      failed: failed === 0 ? null : `${failed} failed`,
    };
  });
};

export const computerRowsOf = (data: Data) => {
  const saved = savedOf(data);
  return (saved.computers ?? []).map((computer) => ({
    computer,
    online: reachable(saved, computer),
    failure: failureOf(computer),
  }));
};

const failureOf = (computer: Computer) => {
  const failed = computer.instances.flatMap((instance) => {
    const shown = shownOf(instance);
    return shown._tag === 'Failed'
      ? [`${instance.plugin}/${instance.name} failed: ${shown.why}`]
      : [];
  });
  return failed.length === 0
    ? null
    : failed.length === 1
      ? failed[0]!
      : `${failed[0]} (and ${failed.length - 1} more)`;
};

export type Screen =
  | 'Unknown'
  | 'SignedOut'
  | 'Loading'
  | 'NothingSaved'
  | 'NoComputer'
  | 'Listed';

export const screenOf = (saved: Saved): Screen => {
  if (!saved.heard) return 'Unknown';
  if (saved.account === null) return 'SignedOut';
  if (saved.computers === null)
    return saved.online ? 'Loading' : 'NothingSaved';
  return saved.computers.length === 0 ? 'NoComputer' : 'Listed';
};

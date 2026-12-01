import type { InstanceOf } from '@kestack/kabuki/types';
import {
  type Computer,
  instancesOf,
  PLUGIN_NAMES,
  pluginTitle,
  reachable,
  type Saved,
  shownOf,
  type Tally,
  tallyOf,
} from '../../../../logic/shared/index.ts';
import type { HomeShape } from './shape.ts';

type Data = InstanceOf<typeof HomeShape>;

export const savedOf = ({ data }: Data) => data.saved.value;

const count = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;

export const pluginRowsOf = (data: Data) => {
  const saved = savedOf(data);
  return PLUGIN_NAMES.map((plugin) => {
    const tally = tallyOf(
      instancesOf(saved, plugin).map(({ instance }) => instance),
    );
    return {
      plugin,
      title: pluginTitle(plugin),
      summary:
        tally.total === 0
          ? 'Not running on any Computer'
          : count(tally.total, 'Instance', 'Instances'),
      starting: tally.starting === 0 ? null : `${tally.starting} starting`,
      failed: tally.failed === 0 ? null : `${tally.failed} failed`,
    };
  });
};

export const computerRowsOf = (data: Data) => {
  const saved = savedOf(data);
  return (saved.computers ?? []).map((computer) => ({
    computer,
    online: reachable(saved, computer),
    ...countsOf(tallyOf(computer.instances)),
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

const countsOf = (tally: Tally) => {
  if (tally.ready === tally.total)
    return {
      counts:
        tally.total === 0
          ? 'No Instances'
          : count(tally.total, 'Instance', 'Instances'),
      failed: null,
    };
  const quiet = [
    tally.ready > 0 ? `${tally.ready} ready` : null,
    tally.starting > 0 ? `${tally.starting} starting` : null,
    tally.stopped > 0 ? `${tally.stopped} stopped` : null,
  ].filter((fact) => fact !== null);
  const room = tally.failed > 0 ? 2 : 3;
  return {
    counts: quiet.slice(quiet.length > room ? 1 : 0).join(' · '),
    failed: tally.failed > 0 ? `${tally.failed} failed` : null,
  };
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

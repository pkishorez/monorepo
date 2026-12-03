import type { InstanceOf } from '@kestack/kabuki/types';
import {
  type FlatInstance,
  flatOf,
  keyOf,
  type PluginInstances,
  PluginUi,
  type StatusTone,
  statusTone,
} from '@kestack/connect-plugin/ui';
import { TodosPlugin } from '@kestack/connect-plugin-todos/api';
import type { TodosShape } from './shape.ts';

type Data = InstanceOf<typeof TodosShape>;

export const droppedKeys = (
  saved: ReadonlyArray<string>,
  live: ReadonlyArray<string>,
) => {
  const kept = new Set(live);
  return saved.filter((key) => !kept.has(key));
};

export const liveKeysOf = (instances: PluginInstances) =>
  flatOf(instances).map(keyOf);

export const listedOf = ({ data }: Data) =>
  data.instances.value === null ? null : flatOf(data.instances.value);

export const onlineOf = ({ data }: Data) =>
  data.instances.value?.online ?? true;

export const groupsOf = (instances: ReadonlyArray<FlatInstance>) => {
  const groups: Array<{
    computer: string;
    name: string;
    instances: FlatInstance[];
  }> = [];
  for (const instance of instances) {
    const group = groups.find((each) => each.computer === instance.computer);
    if (group) group.instances.push(instance);
    else
      groups.push({
        computer: instance.computer,
        name: instance.computerName,
        instances: [instance],
      });
  }
  return groups;
};

export const instanceRouteOf = (
  instance: Pick<FlatInstance, 'computer' | 'name'>,
) =>
  PluginUi.route(TodosPlugin, {
    _tag: 'Instance',
    computer: instance.computer,
    name: instance.name,
  });

export const openKeyOf = ({ props }: Data) => {
  const { page } = props.route;
  return page?._tag === 'Instance' ? keyOf(page) : null;
};

export const instanceStateOf = (
  online: boolean,
  instance: FlatInstance,
): string | null => {
  const { status } = instance;
  if (status === null) return 'No report';
  if (status._tag !== 'Ready') return status._tag;
  return online && !instance.reachable ? 'Offline' : (status.line ?? null);
};

export const toneOf = (instance: FlatInstance): StatusTone =>
  statusTone(instance.status);

export const isStale = (online: boolean, instance: FlatInstance) =>
  !online || (instance.status?._tag === 'Ready' && !instance.reachable);

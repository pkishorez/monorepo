import type { InstanceOf } from '@kestack/kabuki/types';
import {
  type FlatInstance,
  flatOf,
  keyOf,
  type PluginInstances,
  type PluginStatus,
  PluginUi,
} from '@kestack/connect/plugin/ui';
import { TodosPlugin } from '@kestack/connect-plugin-todos/api';
import type { TodosShape } from './shape.ts';

type Data = InstanceOf<typeof TodosShape>;

export type Tone = 'ready' | 'busy' | 'failed' | 'idle';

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

export const instanceRouteOf = (instance: FlatInstance) =>
  PluginUi.route(TodosPlugin, {
    _tag: 'Instance',
    computer: instance.computer,
    name: instance.name,
  });

export const openKeyOf = (route: {
  readonly _tag: string;
  readonly page?: { readonly _tag: string; readonly [field: string]: unknown };
}) =>
  route.page?._tag === 'Instance' &&
  typeof route.page['computer'] === 'string' &&
  typeof route.page['name'] === 'string'
    ? keyOf({ computer: route.page['computer'], name: route.page['name'] })
    : null;

export const statusLineOf = (status: PluginStatus | null) => {
  if (status === null) return 'No report yet';
  switch (status._tag) {
    case 'Preparing':
      return 'Preparing';
    case 'Starting':
      return status.line === null ? 'Starting' : `Starting: ${status.line}`;
    case 'Ready':
      return 'Ready';
    case 'Failed':
      return `Failed: ${status.why}`;
    case 'Stopped':
      return 'Stopped';
  }
};

export const instanceStateOf = (
  online: boolean,
  instance: FlatInstance,
): string | null => {
  const { status } = instance;
  if (status === null) return 'No report';
  if (status._tag !== 'Ready') return status._tag;
  return online && !instance.reachable ? 'Offline' : null;
};

export const toneOf = (instance: FlatInstance): Tone => {
  switch (instance.status?._tag) {
    case 'Ready':
      return 'ready';
    case 'Preparing':
    case 'Starting':
      return 'busy';
    case 'Failed':
      return 'failed';
    default:
      return 'idle';
  }
};

export const isStale = (online: boolean, instance: FlatInstance) =>
  !online || (instance.status?._tag === 'Ready' && !instance.reachable);

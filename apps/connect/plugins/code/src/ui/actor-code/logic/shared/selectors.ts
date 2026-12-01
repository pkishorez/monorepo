import type { InstanceOf } from '@kestack/kabuki/types';
import {
  atOf,
  type FlatInstance,
  flatOf,
  keyOf,
  type PluginInstances,
  PluginUi,
} from '@kestack/connect/plugin/ui';
import { CodePlugin } from '@kestack/connect-plugin-code/api';
import type { CodeShape, SessionAt } from './shape/index.ts';

type Data = InstanceOf<typeof CodeShape>;

export interface ProjectAt {
  readonly key: string;
  readonly project: string;
}

export type Block = 'Offline' | 'Away' | 'NotRunning';

export type Tone = 'ready' | 'busy' | 'failed' | 'idle';

export const instancesIn = (instances: PluginInstances | null) =>
  instances === null ? [] : flatOf(instances);

export const onlineOf = (instances: PluginInstances | null) =>
  instances?.online ?? true;

export const placeOf = (instance: FlatInstance) =>
  instance.name === 'default'
    ? instance.computerName
    : `${instance.computerName} / ${instance.name}`;

const placesOf = (instances: ReadonlyArray<FlatInstance>) =>
  Object.fromEntries(
    instances.map((instance) => [keyOf(instance), placeOf(instance)]),
  );

export const blockOf = (
  online: boolean,
  instance: FlatInstance | null,
): Block | null => {
  if (instance === null) return 'NotRunning';
  if (!online) return 'Offline';
  if (instance.status?._tag !== 'Ready') return 'NotRunning';
  if (!instance.reachable) return 'Away';
  return null;
};

export const blockLineOf = (block: Block, place: string) => {
  switch (block) {
    case 'Offline':
      return 'You’re offline.';
    case 'Away':
      return `${place} is offline.`;
    case 'NotRunning':
      return `Code isn’t running on ${place}.`;
  }
};

export const droppedKeys = (
  saved: ReadonlyArray<string>,
  live: ReadonlyArray<string>,
) => {
  const kept = new Set(live);
  return saved.filter((key) => !kept.has(key));
};

export const liveKeysOf = (instances: PluginInstances) =>
  flatOf(instances).map(keyOf);

export const sessionRouteOf = ({ key, session }: SessionAt) =>
  PluginUi.route(CodePlugin, { _tag: 'Session', ...atOf(key), session });

export const projectRouteOf = ({ key, project }: ProjectAt) =>
  PluginUi.route(CodePlugin, { _tag: 'Project', ...atOf(key), project });

export const settingsRoute = PluginUi.route(CodePlugin, { _tag: 'Settings' });

type Route = {
  readonly page?: { readonly _tag: string; readonly [field: string]: unknown };
};

export const openSessionOf = ({ page }: Route): SessionAt | null => {
  if (page?._tag !== 'Session') return null;
  const { computer, name, session } = page;
  return typeof computer === 'string' &&
    typeof name === 'string' &&
    typeof session === 'string'
    ? { key: keyOf({ computer, name }), session }
    : null;
};

export const heardOf = ({ data }: Data) => data.instances.value !== null;

export const listedOf = ({ data }: Data) => instancesIn(data.instances.value);

export const hasInstances = (data: Data) => listedOf(data).length > 0;

export const sessionsPropsOf = (data: Data) => ({
  keys: listedOf(data).map(keyOf),
  places: placesOf(listedOf(data)),
  writable: listedOf(data)
    .filter(
      (instance) =>
        blockOf(onlineOf(data.data.instances.value), instance) === null,
    )
    .map(keyOf),
  current: openSessionOf(data.props.route),
});

export const pickerPropsOf = (data: Data) => ({
  instances: listedOf(data),
  online: onlineOf(data.data.instances.value),
});

export const isPicking = (data: Data) => data.model.picking;

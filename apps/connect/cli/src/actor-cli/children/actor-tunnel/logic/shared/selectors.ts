import type { InstanceOf } from '@kestack/kabuki/types';
import { EVERY_PLUGIN } from '@kestack/connect-cloud-contract/live';
import type { Route } from '../../../../../services/server/contract/index.js';
import type { TunnelShape } from './shape.js';

type Data = InstanceOf<typeof TunnelShape>;

export const UNREACHABLE_BEFORE_RESTART = 3;

export const urlOf = ({ state }: Pick<Data, 'state'>) =>
  state._tag === 'Active' ? state.url : null;

export const routeOf = (
  routes: Data['props']['routes'],
  plugin: string,
): Route | null => {
  const route = Object.hasOwn(routes, plugin) ? routes[plugin]! : null;
  if (route === null) return null;
  return {
    folder: route.folder,
    process:
      route.port === null || route.token === null
        ? null
        : { port: route.port, token: route.token },
  };
};

export const livePluginsOf = (
  plugins: Data['props']['plugins'],
  plugin: string,
): Data['props']['plugins'] => {
  if (plugin === EVERY_PLUGIN) return plugins;
  return Object.hasOwn(plugins, plugin) ? { [plugin]: plugins[plugin]! } : {};
};

export const keysOf = ({ model }: Pick<Data, 'model'>): ReadonlyArray<string> =>
  model.previousKey === null ? [model.key] : [model.key, model.previousKey];

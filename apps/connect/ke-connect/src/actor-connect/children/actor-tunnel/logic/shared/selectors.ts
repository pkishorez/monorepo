import type { InstanceOf } from '@kestack/kabuki/types';
import type { Route } from '../../../../../services/server/contract/index.js';
import type { TunnelShape } from './shape.js';

type Data = InstanceOf<typeof TunnelShape>;

export const UNREACHABLE_BEFORE_RESTART = 3;

export const urlOf = ({ state }: Pick<Data, 'state'>) =>
  state._tag === 'Active' ? state.url : null;

export const routeOf = (
  routes: Data['props']['routes'],
  name: string,
  hash: string,
): Route | null => {
  const route = routes[name];
  if (route === undefined) return null;
  return route.hash === hash
    ? { socket: route.socket }
    : { running: route.hash };
};

export const keysOf = ({ model }: Pick<Data, 'model'>): ReadonlyArray<string> =>
  model.previousKey === null ? [model.key] : [model.key, model.previousKey];

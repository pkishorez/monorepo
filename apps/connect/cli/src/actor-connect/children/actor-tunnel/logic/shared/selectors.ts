import type { InstanceOf } from '@kestack/kabuki/types';
import type {
  Caller,
  Route,
} from '../../../../../services/server/contract/index.js';
import type { TunnelShape } from './shape.js';

type Data = InstanceOf<typeof TunnelShape>;

export const UNREACHABLE_BEFORE_RESTART = 3;

export const urlOf = ({ state }: Pick<Data, 'state'>) =>
  state._tag === 'Active' ? state.url : null;

export const routeOf = (
  routes: Data['props']['routes'],
  plugin: string,
  instance: string,
  hash: string | null,
): Route | null => {
  const route = routes[`${plugin}/${instance}`];
  if (route === undefined || (hash !== null && route.hash !== hash))
    return null;
  return route.port === null || route.token === null
    ? 'starting'
    : { port: route.port, token: route.token };
};

const UNKNOWN: Caller = { uses: [], package: null };

export const callerOf = (
  routes: Data['props']['routes'],
  plugin: string,
): Caller => {
  const own = Object.entries(routes)
    .filter(([id]) => id.startsWith(`${plugin}/`))
    .map(([, route]) => route);
  const local = own.find((route) => route.local);
  if (local !== undefined) return { uses: local.uses, package: local.hash };
  const official = own.find(
    (route) => route.uses === '*' || route.uses.length > 0,
  );
  return official === undefined
    ? UNKNOWN
    : { uses: official.uses, package: null };
};

export const keysOf = ({ model }: Pick<Data, 'model'>): ReadonlyArray<string> =>
  model.previousKey === null ? [model.key] : [model.key, model.previousKey];

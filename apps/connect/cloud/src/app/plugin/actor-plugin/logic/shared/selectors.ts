import type { PluginComputer } from '@kestack/connect/plugin';
import type { DataOf } from '@kestack/kabuki/types';
import {
  BUILT_IN,
  type ComputerRow,
  isOnline,
} from '../../../../logic/shared/index.ts';
import type { PluginShape } from './shape.ts';

type Model = DataOf<typeof PluginShape>['model'];

export const isBuiltIn = ({ model }: { readonly model: Model }) =>
  BUILT_IN.some(({ name }) => name === model.plugin);

export const linksOf = (
  model: Model,
  plugin: string,
): ReadonlyArray<PluginComputer> =>
  model.computers
    .filter((each) => plugin in each.plugins)
    .map((each) => {
      const status = each.statuses[plugin] ?? null;
      return {
        id: each.id,
        name: each.name,
        status,
        reachable:
          each.url !== null &&
          isOnline(each, model.at) &&
          status?.state === 'Ready',
      };
    });

export const sameLinks = (
  a: ReadonlyArray<PluginComputer>,
  b: ReadonlyArray<PluginComputer>,
) =>
  a.length === b.length &&
  a.every(
    (each, at) =>
      each.id === b[at]?.id &&
      each.name === b[at]?.name &&
      each.reachable === b[at]?.reachable &&
      each.status?.state === b[at]?.status?.state &&
      each.status?.detail === b[at]?.status?.detail,
  );

export const releaseOf = (
  model: Model,
  plugin: string,
  computer: string,
): { readonly row: ComputerRow; readonly hash: string } | null => {
  const row = model.computers.find((each) => each.id === computer);
  const hash = row?.plugins[plugin];
  return row === undefined || hash === undefined || row.url === null
    ? null
    : { row, hash };
};

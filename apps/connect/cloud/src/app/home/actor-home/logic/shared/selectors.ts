import type { DataOf } from '@kestack/kabuki/types';
import { BUILT_IN } from '../../../../logic/shared/index.ts';
import type { HomeShape } from './shape.ts';

type Data = DataOf<typeof HomeShape>;

export const shownComputers = ({ model }: Data) =>
  model.filter === null
    ? model.computers
    : model.computers.filter((each) => each.id === model.filter);

export const pluginsShown = (data: Data) => {
  const computers = shownComputers(data);
  return BUILT_IN.map((plugin) => ({
    ...plugin,
    computers: computers.filter((each) => plugin.name in each.plugins),
  }));
};

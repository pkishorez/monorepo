import type { InstanceOf } from '@kestack/kabuki/types';
import type { TodosShape } from './shape.ts';

type Data = InstanceOf<typeof TodosShape>;

export const shownComputer = ({ model }: Data) =>
  model.computers.find((each) => each.id === model.picked) ??
  model.computers[0] ??
  null;

export const shownIds = (data: Data) => {
  const shown = shownComputer(data);
  return shown !== null && shown.reachable ? [shown.id] : [];
};

export const nameOf = ({ model }: Data, id: string) =>
  model.computers.find((each) => each.id === id)?.name ?? id;

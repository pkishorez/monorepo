import type { DataOf } from '@kestack/kabuki/types';
import type { TodosShape } from './shape.ts';

type Data = DataOf<typeof TodosShape>;

export const reachableIds = ({ model }: Data) =>
  model.computers.filter((each) => each.reachable).map((each) => each.id);

export const nameOf = ({ model }: Data, id: string) =>
  model.computers.find((each) => each.id === id)?.name ?? id;

export const unreachable = ({ model }: Data) =>
  model.computers.filter((each) => !each.reachable);

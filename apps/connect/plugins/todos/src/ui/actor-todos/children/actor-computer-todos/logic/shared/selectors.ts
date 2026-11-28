import type { DataOf } from '@kestack/kabuki/types';
import type { ComputerTodosShape } from './shape.ts';

type Data = DataOf<typeof ComputerTodosShape>;

export const leftOf = ({ model }: Data) =>
  model.todos.filter((each) => !each.done).length;

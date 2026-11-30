import type { InstanceOf } from '@kestack/kabuki/types';
import type { ComputerTodosShape } from './shape.ts';

type Data = InstanceOf<typeof ComputerTodosShape>;

export const leftOf = ({ model }: Data) =>
  model.todos.filter((each) => !each.done).length;

export const atOf = (model: Data['model']) => ({
  computer: model.computer,
  name: model.instance,
});

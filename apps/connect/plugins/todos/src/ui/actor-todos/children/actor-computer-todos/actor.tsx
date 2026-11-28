import { View } from '@kestack/kabuki/react';
import { ComputerTodosShape, init, updates, workers } from './logic/index.ts';
import { Body } from './view/index.ts';

export const ComputerTodos = ComputerTodosShape.build({
  init,
  on: updates,
  workers,
});

export const ComputerTodosView = View.make(ComputerTodos, (self) => (
  <Body {...self} />
));

import { TodosPlugin } from '@kestack/connect-plugin-todos/contract';

export const BUILT_IN: ReadonlyArray<{
  readonly name: string;
  readonly about: string;
}> = [TodosPlugin].map(({ name, about }) => ({ name, about }));

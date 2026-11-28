import { Schema } from 'effect';
import { Tool, Toolkit } from 'effect/ai';
import {
  Title,
  Todo,
  TodoNotFound,
} from '../../../rpc/todos/contract/index.js';

const ById = Schema.Struct({
  id: Schema.String.annotate({
    description: 'The id of the to-do, as list_todos gives it.',
  }),
});

const List = Schema.Struct({ todos: Schema.Array(Todo) });

export const TodosTools = Toolkit.make(
  Tool.make('list_todos', {
    description:
      'Every to-do on this Computer, newest first, each with its id, title, whether it is done, and when it was added (ms since the epoch).',
    parameters: Tool.EmptyParams,
    success: List,
  }),
  Tool.make('add_todo', {
    description:
      'Adds a to-do to this Computer, not done, and gives it back with its id.',
    parameters: Schema.Struct({
      title: Title.annotate({
        description: 'What is to be done, in one line of up to 200 characters.',
      }),
    }),
    success: Todo,
  }),
  Tool.make('complete_todo', {
    description: 'Marks a to-do done, and gives it back.',
    parameters: ById,
    success: Todo,
    failure: TodoNotFound,
  }),
  Tool.make('reopen_todo', {
    description: 'Marks a done to-do not done again, and gives it back.',
    parameters: ById,
    success: Todo,
    failure: TodoNotFound,
  }),
  Tool.make('remove_todo', {
    description: 'Removes a to-do for good.',
    parameters: ById,
    success: Schema.Struct({ removed: Schema.String }),
    failure: TodoNotFound,
  }),
);

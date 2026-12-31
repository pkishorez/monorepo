import { StdTable } from '@kestack/std-toolkit/table';
import { Todo } from '../rpc/todos/contract/index.ts';

const table = StdTable.define('todos')
  .primary('pk', 'sk')
  .lsi('LSI1', 'LSI1SK')
  .build();

export const todosTable = StdTable.make(table, {
  todos: table
    .entity(Todo)
    .primary({ pk: ['list'] })
    .index('LSI1', 'byUpdate', { sk: ['_u'] })
    .build(),
});

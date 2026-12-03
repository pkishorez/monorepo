import type { StdTableService } from '@kestack/std-toolkit/db';

export { todosTable } from './table.ts';
export { TodoRecord } from './todo.ts';

export type TodosTable = StdTableService<'todos'>;

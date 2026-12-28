import type { InstanceOf } from '@kestack/kabuki/types';
import type { TodosShape } from '../shape.ts';

type Todos = InstanceOf<typeof TodosShape>['data']['todos']['value'];

export const hasTodos = (todos: Todos) =>
  todos._tag !== 'Pending' && todos.value !== null && todos.value.length > 0;

export const isBlank = (title: string) => title.trim() === '';

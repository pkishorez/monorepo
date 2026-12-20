import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Replica } from '@kestack/replica-toolkit';
import { TodosServer } from '../services/todos-server/contract/index.ts';
import { AddTodo, DeleteTodo, SetDone, TodoList } from '../replica/index.ts';

const TODO_ID = Schema.String.annotate({
  examples: ['0b6c7d1e-2f4a-4c1b-9d3e-5a6b7c8d9e0f'],
});

const TITLE = Schema.String.annotate({ examples: ['Buy milk', '', '  '] });

export const AppShape = Actor.define('App', {
  description:
    'The Todos app: the list of what to do, ticked off or deleted, and a dialog to add one',
  requires: [
    TodosServer,
    ...Replica.requires(TodoList, AddTodo, SetDone, DeleteTodo),
  ],
  data: { todos: TodoList.data },
  state: {
    Listing: {},
    Adding: { title: Schema.String },
  },
  message: {
    AddOpened: Schema.Struct({}).annotate({
      title: 'Add a todo',
      description: 'Opens the dialog to write a new todo',
    }),
    TitleChanged: Schema.Struct({ title: TITLE }).annotate({
      title: 'Write the title',
      description: 'Changes what the new todo will say',
    }),
    AddConfirmed: Schema.Struct({}).annotate({
      title: 'Add it',
      description:
        'Adds the todo written in the dialog and closes it; a blank title adds nothing',
    }),
    AddClosed: Schema.Struct({}).annotate({
      title: 'Close the dialog',
      description: 'Closes the dialog without adding anything',
    }),
    DoneChanged: Schema.Struct({
      todoId: TODO_ID,
      done: Schema.Boolean,
    }).annotate({
      title: 'Tick a todo',
      description: 'Marks a todo done, or not done again',
    }),
    TodoDeleted: Schema.Struct({ todoId: TODO_ID }).annotate({
      title: 'Delete a todo',
      description: 'Deletes a todo for good',
    }),
  },
});

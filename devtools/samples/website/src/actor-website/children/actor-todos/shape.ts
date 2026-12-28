import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Replica } from '@kestack/replica-toolkit';
import { TodosClient } from '../../../../../todos/client/index.ts';
import { MyTodos } from '../../../replica/index.ts';

const TITLE = Schema.String.annotate({ examples: ['Buy milk', '', '  '] });

const WHY = Schema.String.annotate({ examples: ['Todos can’t be reached'] });

export const TodosShape = Actor.define('Todos', {
  description: 'The todos of one account, live, and what it can do with them',
  requires: [TodosClient, ...Replica.requires(MyTodos)],
  input: Schema.Struct({ account: Schema.String }),
  model: { account: Schema.String },
  data: { todos: MyTodos.data },
  state: {
    Listing: {},
    Adding: { title: Schema.String, problem: Schema.NullOr(Schema.String) },
    Saving: { title: Schema.String },
    AskingToRemove: { problem: Schema.NullOr(Schema.String) },
    Removing: {},
  },
  message: {
    AddOpened: Schema.Struct({}).annotate({
      title: 'Add a todo',
      description: 'Opens the dialog a new todo is typed in',
    }),
    TitleChanged: Schema.Struct({ title: TITLE }).annotate({
      title: 'Type the todo',
      description: 'Changes what the new todo says',
    }),
    AddConfirmed: Schema.Struct({}).annotate({
      title: 'Save the todo',
      description: 'Adds the todo typed; a blank one is not added',
    }),
    RemoveOpened: Schema.Struct({}).annotate({
      title: 'Remove all',
      description: 'Asks before every todo of this account is removed',
    }),
    RemoveConfirmed: Schema.Struct({}).annotate({
      title: 'Remove them for good',
      description: 'Removes every todo of this account',
    }),
    Closed: Schema.Struct({}).annotate({
      title: 'Close',
      description: 'Closes what is open without changing anything',
    }),
    Changed: {},
    ChangeFailed: { why: WHY },
  },
});

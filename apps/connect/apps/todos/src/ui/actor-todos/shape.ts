import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import {
  AppServers,
  Computers,
  Screen,
  Things,
  Updates,
} from '@kestack/connect-sdk/ui';
import { Replica } from '@kestack/replica-toolkit';
import { AddTodo, DeleteTodo, UpdateTodo, TodoList } from '../replica/index.ts';

const TODO_ID = Schema.String.annotate({
  examples: ['0b6c7d1e-2f4a-4c1b-9d3e-5a6b7c8d9e0f'],
});

const COMPUTER_ID = Schema.String.annotate({ examples: ['ada-macbook'] });

const WHY = Schema.String.annotate({
  examples: ['Ada-Mini cannot be reached'],
});

const TITLE = Schema.String.annotate({ examples: ['Buy milk', '', '  '] });

const MILK = {
  title: 'Buy milk',
  done: false,
  createdAt: '2026-01-01T00:00:00.000Z',
};

const Todo = Schema.Struct({
  title: Schema.String,
  done: Schema.Boolean,
  createdAt: Schema.String,
}).annotate({ examples: [MILK] });

export const Deleted = Schema.Struct({
  computerId: Schema.String,
  todo: Todo,
}).annotate({ examples: [{ computerId: 'ada-macbook', todo: MILK }] });

export const TodosShape = Actor.define('Todos', {
  description:
    'The Todos app: what to do on every Computer shown, ticked off or deleted, and a dialog to add one',
  requires: [
    Computers,
    AppServers,
    Screen,
    Things,
    Updates,
    ...Replica.requires(TodoList, AddTodo, UpdateTodo, DeleteTodo),
  ],
  model: {
    problem: Schema.NullOr(Schema.String),
    deleted: Schema.NullOr(Deleted),
  },
  data: {
    computers: Computers.data,
    release: Updates.data,
    todos: Computers.eachData(TodoList),
    thing: Things.data,
  },
  state: {
    Listing: {},
    TitleOpen: {},
    Adding: {
      title: Schema.String,
      computerId: Schema.NullOr(Schema.String),
      problem: Schema.NullOr(Schema.String),
    },
  },
  message: {
    TitleOpened: Schema.Struct({}).annotate({
      title: 'Open the title',
      description: 'Opens the drawer with the Computers and about this App',
    }),
    TitleClosed: Schema.Struct({}).annotate({
      title: 'Close the title',
      description: 'Closes that drawer',
    }),
    ComputerChosen: Schema.Struct({
      computerId: Schema.NullOr(COMPUTER_ID),
    }).annotate({
      title: 'Choose a Computer',
      description: 'Shows the todos of one Computer, or of all for null',
    }),
    CheckAsked: Schema.Struct({}).annotate({
      title: 'Check for updates',
      description: 'Asks Cloud again whether an update of this App waits',
    }),
    UpdateAsked: Schema.Struct({}).annotate({
      title: 'Update',
      description: 'Moves this App alone to its newest, on every Computer',
    }),
    StopAsked: Schema.Struct({}).annotate({
      title: 'Stop the build',
      description: 'Ends the build of this App while it runs from a folder',
    }),
    AddOpened: Schema.Struct({}).annotate({
      title: 'Add a todo',
      description: 'Opens the dialog to write a new todo',
    }),
    TitleChanged: Schema.Struct({ title: TITLE }).annotate({
      title: 'Write the title',
      description: 'Changes what the new todo will say',
    }),
    PlacePicked: Schema.Struct({ computerId: COMPUTER_ID }).annotate({
      title: 'Pick where it goes',
      description: 'Says which Computer the new todo will be on',
    }),
    AddConfirmed: Schema.Struct({ computerId: COMPUTER_ID }).annotate({
      title: 'Add it',
      description:
        'Adds the todo written in the dialog to that Computer and closes it; a blank title adds nothing',
    }),
    AddClosed: Schema.Struct({}).annotate({
      title: 'Close the dialog',
      description: 'Closes the dialog without adding anything',
    }),
    DoneChanged: Schema.Struct({
      computerId: COMPUTER_ID,
      todoId: TODO_ID,
      done: Schema.Boolean,
    }).annotate({
      title: 'Tick a todo',
      description: 'Marks a todo done, or not done again',
    }),
    DeleteAsked: Schema.Struct({
      computerId: COMPUTER_ID,
      todoId: TODO_ID,
      todo: Todo,
    }).annotate({
      title: 'Delete a todo',
      description: 'Deletes the todo from its Computer, with a way to undo it',
    }),
    UndoAsked: Schema.Struct({}).annotate({
      title: 'Undo',
      description: 'Puts back the todo that was deleted last',
    }),
    DeleteDone: { deleted: Deleted },
    NoticeGone: { notice: Schema.Literals(['problem', 'deleted']) },
    UndoFailed: { deleted: Deleted, why: WHY },
    AddFailed: { computerId: COMPUTER_ID, title: TITLE, why: WHY },
    ChangeFailed: { why: WHY },
  },
});

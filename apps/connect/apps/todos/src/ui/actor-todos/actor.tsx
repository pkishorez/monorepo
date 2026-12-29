import { View } from '@kestack/kabuki/react';
import {
  changeFailed,
  Computers,
  Things,
  Updates,
} from '@kestack/connect-sdk/ui';
import { DeleteTodo, TodoList, UpdateTodo } from '../replica/index.ts';
import {
  add,
  showAddDialog,
  showDeleteQuestion,
  showTitleDrawer,
} from './effects.ts';
import { TodosShape } from './shape.ts';
import { isBlank, isThing } from './shared/index.ts';
import { Body } from './view/index.ts';

export const Todos = TodosShape.build({
  init: () => ({ model: { problem: null }, state: { _tag: 'Listing' } }),
  on: {
    CheckAsked: () => ({ command: Updates.check({}) }),
    UpdateAsked: () => ({ command: Updates.start({}) }),
    StopAsked: () => ({ command: Updates.stop({}) }),
    ComputerChosen: ({ computerId }) => ({
      command: Computers.choose({ computerId }),
    }),
    DoneChanged: ({ computerId, todoId, done }) => ({
      model: { problem: null },
      command: UpdateTodo.run(
        { computerId, todoId, done },
        { failed: changeFailed },
      ),
    }),
    AddFailed: ({ why }) => ({ model: { problem: why } }),
    ChangeFailed: ({ why }) => ({ model: { problem: why } }),
  },
  states: {
    Listing: {
      on: {
        TitleOpened: () => ({ state: { _tag: 'TitleOpen' } }),
        AddOpened: () => ({
          state: { _tag: 'Adding', title: '', computerId: null, problem: null },
        }),
        AddFailed: ({ computerId, title, why }) => ({
          state: { _tag: 'Adding', title, computerId, problem: why },
        }),
        DeleteOpened: ({ computerId, todoId }) => ({
          state: { _tag: 'Deleting', computerId, todoId },
        }),
      },
    },
    TitleOpen: {
      on: { TitleClosed: () => ({ state: { _tag: 'Listing' } }) },
      workers: { drawer: { run: showTitleDrawer } },
    },
    Adding: {
      on: {
        TitleChanged: ({ title }, { state }) => ({
          state: { ...state, title, problem: null },
        }),
        PlacePicked: ({ computerId }, { state }) => ({
          state: { ...state, computerId, problem: null },
        }),
        AddConfirmed: ({ computerId }, { state }) =>
          isBlank(state.title)
            ? {}
            : {
                model: { problem: null },
                state: { _tag: 'Listing' },
                command: add({ computerId, title: state.title.trim() }),
              },
        AddClosed: () => ({ state: { _tag: 'Listing' } }),
      },
      workers: { dialog: { run: showAddDialog } },
    },
    Deleting: {
      on: {
        DeleteConfirmed: (_, { state: { computerId, todoId }, data }) => ({
          model: { problem: null },
          state: { _tag: 'Listing' },
          command: [
            DeleteTodo.run({ computerId, todoId }, { failed: changeFailed }),
            ...(isThing({ data }, computerId, todoId)
              ? [Things.leave({})]
              : []),
          ],
        }),
        DeleteClosed: () => ({ state: { _tag: 'Listing' } }),
      },
      workers: { question: { run: showDeleteQuestion } },
    },
  },
  data: {
    computers: Computers.read(),
    release: Updates.read(),
    todos: Computers.readEach(TodoList),
    thing: Things.read(),
  },
});

export const TodosView = View.make(Todos, (self) => <Body {...self} />);

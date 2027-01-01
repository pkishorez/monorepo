import { View } from '@kestack/kabuki/react';
import {
  changeFailed,
  Computers,
  Things,
  Updates,
} from '@kestack/connect-sdk/ui';
import {
  DeleteTodo,
  TodoChanges,
  TodoList,
  UpdateTodo,
} from '../replica/index.ts';
import {
  add,
  putBack,
  showAddDialog,
  showNotSavedDrawer,
  showTitleDrawer,
} from './effects.ts';
import { TodosShape } from './shape.ts';
import { isBlank, isThing } from './shared/index.ts';
import { Body } from './view/index.ts';

const NOTHING_SAID = { problem: null, deleted: null };

export const Todos = TodosShape.build({
  init: () => ({ model: NOTHING_SAID, state: { _tag: 'Listing' } }),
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
    DeleteAsked: ({ computerId, todoId, todo }, { data }) => ({
      model: { problem: null },
      command: [
        DeleteTodo.run(
          { computerId, todoId },
          {
            done: () => ({
              _tag: 'DeleteDone',
              deleted: { computerId, todo },
            }),
            failed: changeFailed,
          },
        ),
        ...(isThing({ data }, computerId, todoId) ? [Things.leave({})] : []),
      ],
    }),
    UndoAsked: (_, { model: { deleted } }) =>
      deleted === null
        ? {}
        : { model: NOTHING_SAID, command: putBack({ deleted }) },
    DeleteDone: ({ deleted }) => ({ model: { deleted } }),
    NoticeGone: ({ notice }) => ({ model: { [notice]: null } }),
    UndoFailed: ({ deleted, why }) => ({ model: { problem: why, deleted } }),
    AddFailed: ({ why }) => ({ model: { problem: why } }),
    ChangeFailed: ({ why }) => ({ model: { problem: why } }),
  },
  states: {
    Listing: {
      on: {
        TitleOpened: () => ({ state: { _tag: 'TitleOpen' } }),
        NotSavedOpened: ({ changeId }) => ({
          state: { _tag: 'NotSavedOpen', changeId },
        }),
        AddOpened: () => ({
          state: { _tag: 'Adding', title: '', computerId: null, problem: null },
        }),
        AddFailed: ({ computerId, title, why }) => ({
          state: { _tag: 'Adding', title, computerId, problem: why },
        }),
      },
    },
    TitleOpen: {
      on: { TitleClosed: () => ({ state: { _tag: 'Listing' } }) },
      workers: { drawer: { run: showTitleDrawer } },
    },
    NotSavedOpen: {
      on: {
        NotSavedClosed: () => ({ state: { _tag: 'Listing' } }),
        TryAgainAsked: (_, { state: { changeId } }) => ({
          state: { _tag: 'Listing' },
          command: TodoChanges.retry(changeId),
        }),
        DiscardAsked: (_, { state: { changeId } }) => ({
          state: { _tag: 'Listing' },
          command: TodoChanges.dismiss(changeId),
        }),
      },
      workers: { notSaved: { run: showNotSavedDrawer } },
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
  },
  data: {
    computers: Computers.read(),
    release: Updates.read(),
    todos: Computers.readEach(TodoList),
    thing: Things.read(),
    changes: TodoChanges.read(),
  },
});

export const TodosView = View.make(Todos, (self) => <Body {...self} />);

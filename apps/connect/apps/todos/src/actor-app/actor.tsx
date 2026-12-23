import { View } from '@kestack/kabuki/react';
import { Computers } from '@kestack/connect-sdk/ui';
import { DeleteTodo, SetDone, TodoList } from '../replica/index.ts';
import { add } from './effects.ts';
import { AppShape } from './shape.ts';
import { changeFailed, isBlank } from './shared/index.ts';
import { Body } from './view/index.ts';

export const App = AppShape.build({
  init: () => ({ model: { problem: null }, state: { _tag: 'Listing' } }),
  on: {
    ComputerChosen: ({ computerId }) => ({
      command: Computers.choose({ computerId }),
    }),
    DoneChanged: ({ computerId, todoId, done }) => ({
      model: { problem: null },
      command: SetDone.run(
        { computerId, todoId, done },
        { failed: changeFailed },
      ),
    }),
    TodoDeleted: ({ computerId, todoId }) => ({
      model: { problem: null },
      command: DeleteTodo.run({ computerId, todoId }, { failed: changeFailed }),
    }),
    ChangeFailed: ({ why }) => ({ model: { problem: why } }),
  },
  states: {
    Listing: {
      on: {
        AddOpened: () => ({
          state: { _tag: 'Adding', title: '', computerId: null },
        }),
      },
    },
    Adding: {
      on: {
        TitleChanged: ({ title }, { state }) => ({
          state: { ...state, title },
        }),
        PlacePicked: ({ computerId }, { state }) => ({
          state: { ...state, computerId },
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
    },
  },
  data: { computers: Computers.read(), todos: Computers.readEach(TodoList) },
});

export const AppView = View.make(App, (self) => <Body {...self} />);

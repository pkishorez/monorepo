import { View } from '@kestack/kabuki/react';
import { DeleteTodo, SetDone, TodoList } from '../replica/index.ts';
import { add } from './effects.ts';
import { AppShape } from './shape.ts';
import { isBlank } from './shared/index.ts';
import { Body } from './view/index.ts';

export const App = AppShape.build({
  init: () => ({ state: { _tag: 'Listing' } }),
  on: {
    DoneChanged: ({ todoId, done }) => ({
      command: SetDone.run({ todoId, done }),
    }),
    TodoDeleted: ({ todoId }) => ({ command: DeleteTodo.run({ todoId }) }),
  },
  states: {
    Listing: {
      on: {
        AddOpened: () => ({ state: { _tag: 'Adding', title: '' } }),
      },
    },
    Adding: {
      on: {
        TitleChanged: ({ title }) => ({ state: { _tag: 'Adding', title } }),
        AddConfirmed: (_, { state }) =>
          isBlank(state.title)
            ? {}
            : {
                state: { _tag: 'Listing' },
                command: add({ title: state.title.trim() }),
              },
        AddClosed: () => ({ state: { _tag: 'Listing' } }),
      },
    },
  },
  data: { todos: TodoList.read(() => ({})) },
});

export const AppView = View.make(App, (self) => <Body {...self} />);

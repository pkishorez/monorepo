import { View } from '@kestack/kabuki/react';
import { MyTodos } from '../../../replica/index.ts';
import { add, removeAll } from './effects.ts';
import { TodosShape } from './shape.ts';
import { isBlank } from './shared/index.ts';
import { Body } from './view/index.ts';

export const Todos = TodosShape.build({
  init: ({ account }) => ({
    model: { account },
    state: { _tag: 'Listing' },
  }),
  data: { todos: MyTodos.read(({ model: { account } }) => ({ account })) },
  states: {
    Listing: {
      on: {
        AddOpened: () => ({
          state: { _tag: 'Adding', title: '', problem: null },
        }),
        RemoveOpened: () => ({
          state: { _tag: 'AskingToRemove', problem: null },
        }),
      },
    },
    Adding: {
      on: {
        TitleChanged: ({ title }) => ({
          state: { _tag: 'Adding', title, problem: null },
        }),
        AddConfirmed: (_, { state: { title } }) =>
          isBlank(title)
            ? {}
            : { state: { _tag: 'Saving', title: title.trim() } },
        Closed: () => ({ state: { _tag: 'Listing' } }),
      },
    },
    Saving: {
      workers: { add: { run: add } },
      on: {
        Changed: () => ({ state: { _tag: 'Listing' } }),
        ChangeFailed: ({ why }, { state: { title } }) => ({
          state: { _tag: 'Adding', title, problem: why },
        }),
      },
    },
    AskingToRemove: {
      on: {
        RemoveConfirmed: () => ({ state: { _tag: 'Removing' } }),
        Closed: () => ({ state: { _tag: 'Listing' } }),
      },
    },
    Removing: {
      workers: { removeAll: { run: removeAll } },
      on: {
        Changed: () => ({ state: { _tag: 'Listing' } }),
        ChangeFailed: ({ why }) => ({
          state: { _tag: 'AskingToRemove', problem: why },
        }),
      },
    },
  },
});

export const TodosView = View.make(Todos, (self) => <Body {...self} />);

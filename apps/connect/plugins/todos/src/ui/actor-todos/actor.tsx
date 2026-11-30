import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { Replicas } from '@kestack/std-toolkit/replica';
import {
  TodoScreen,
  TodoScreenView,
} from './children/actor-todo-screen/index.ts';
import {
  init,
  screenPropsOf,
  TodosDevice,
  TodosReplica,
  TodosShape,
  updates,
  workers,
} from './logic/index.ts';

export const Todos = TodosShape.build({
  init,
  on: updates,
  workers,
  provides: {
    capabilities: [TodosReplica, TodosDevice],
    layer: () => Replicas.layer([TodosReplica, TodosDevice]),
  },
  children: {
    screen: Actor.child(TodoScreen, {
      props: screenPropsOf,
      emits: {
        Upped: () => ({ _tag: 'UpAsked' }),
        StatusOpened: ({ computer, instance }) => ({
          _tag: 'StatusAsked',
          computer,
          instance,
        }),
      },
    }),
  },
});

export const TodosView = View.make(Todos, (self) => (
  <TodoScreenView instance={self.children.screen} />
));

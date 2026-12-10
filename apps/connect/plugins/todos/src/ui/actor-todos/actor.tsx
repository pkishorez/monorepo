import { Effect, Stream } from 'effect';
import { View } from '@kestack/kabuki/react';
import { Plugin } from '@kestack/connect-plugin/ui';
import { init, keptPick, todos, TodosShape, updates } from './logic/index.ts';
import { Body } from './view/index.ts';

export const Todos = TodosShape.build({
  init,
  on: updates,
  data: {
    computers: {
      read: ({ set }) => Stream.runForEach(Plugin.computers, set),
    },
    everywhere: {
      read: ({ set }) =>
        Stream.runForEach(todos.everywhere.watch(), (seen) =>
          set(Object.fromEntries(seen)),
        ),
    },
    remembered: {
      read: ({ set }) => Effect.flatMap(Effect.sync(keptPick), set),
    },
  },
});

export const TodosView = View.make(Todos, (self) => <Body {...self} />);

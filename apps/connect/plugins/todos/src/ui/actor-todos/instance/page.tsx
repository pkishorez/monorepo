import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { keyOf } from '@kestack/connect/plugin/ui';
import { InstancePage } from '../logic/shared/index.ts';
import { TodoScreen, TodoScreenView } from './actor-todo-screen/index.ts';

export const InstancePageLive = InstancePage.build({
  children: {
    screen: Actor.child(TodoScreen, {
      input: ({ props }) => ({ key: keyOf(props.params) }),
    }),
  },
});

export const InstancePageView = View.make(InstancePageLive, ({ children }) => (
  <TodoScreenView instance={children.screen} />
));

import { Actor } from '@kestack/kabuki';
import { useChildren, View } from '@kestack/kabuki/react';
import { PluginUi } from '@kestack/connect/plugin/ui';
import { TodosPlugin } from '@kestack/connect-plugin-todos/api';
import {
  checkedAtOf,
  countOf,
  failureOf,
  TodoList,
  TodoListView,
} from './children/actor-todo-list/index.ts';
import {
  init,
  listPropsOf,
  shownKeys,
  TodoScreenShape,
  updates,
} from './logic/index.ts';
import { Body } from './view/index.ts';

export const TodoScreen = TodoScreenShape.build({
  init,
  on: updates,
  data: { instances: PluginUi.readInstances(TodosPlugin) },
  children: {
    list: Actor.child(TodoList, {
      each: shownKeys,
      input: (_, key) => ({ key }),
      props: listPropsOf,
    }),
  },
});

export const TodoScreenView = View.make(TodoScreen, (self) => {
  const lists = self.children.list;
  const [count] = useChildren(lists, countOf);
  const [checkedAt] = useChildren(lists, checkedAtOf);
  const [failure] = useChildren(lists, failureOf);
  return (
    <Body
      {...self}
      count={count ?? 0}
      checkedAt={checkedAt ?? null}
      failure={failure ?? null}
      list={lists.map((list) => (
        <TodoListView key={list.key} instance={list} />
      ))}
    />
  );
});

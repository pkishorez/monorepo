import { Story } from '@kestack/kabuki/fake';
import type { Instance } from '@kestack/kabuki/types';
import { stories as list } from '../children/actor-todo-list/stories/index.ts';
import { Todos } from '../index.ts';

const story = Story.for(Todos);

type Seen = Instance<typeof Todos>;

const instanceCountOf = (todos: Seen) =>
  (todos.children.list?.props?.instances?.computers ?? []).reduce(
    (count, computer) => count + computer.instances.length,
    0,
  );

const deleted = (computer: string, name: string) =>
  Story.control('computers', 'InstanceDeleted', { computer, name });

export const stories = [
  story('Opens Todos with several Instances', {
    expect: (todos) =>
      instanceCountOf(todos) === 4 &&
      todos.children.list?.model.picked === null,
    next: [story.child('list', list)],
  }),
  story('Opens Todos with one Instance', {
    steps: [
      deleted('ada', 'work'),
      deleted('studio', 'default'),
      deleted('nas', 'default'),
    ],
    expect: (todos) => instanceCountOf(todos) === 1,
  }),
];

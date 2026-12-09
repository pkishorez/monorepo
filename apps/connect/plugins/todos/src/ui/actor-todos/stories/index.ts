import { Story } from '@kestack/kabuki/fake';
import type { Instance } from '@kestack/kabuki/types';
import { stories as list } from '../children/actor-todo-list/stories/index.ts';
import { Todos } from '../index.ts';

const story = Story.for(Todos);

type Seen = Instance<typeof Todos>;

const computerCountOf = (todos: Seen) =>
  (todos.children.list?.props?.computers?.computers ?? []).length;

const turnedOff = (computer: string) =>
  Story.control('computers', 'PluginTurnedOff', { computer });

export const stories = [
  story('Opens Todos on several Computers', {
    expect: (todos) =>
      computerCountOf(todos) === 3 &&
      todos.children.list?.model.picked === null,
    next: [story.child('list', list)],
  }),
  story('Opens Todos on one Computer', {
    steps: [turnedOff('studio'), turnedOff('nas')],
    expect: (todos) => computerCountOf(todos) === 1,
  }),
];

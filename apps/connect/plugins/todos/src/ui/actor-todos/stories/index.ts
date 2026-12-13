import { Story } from '@kestack/kabuki/fake';
import type { Instance } from '@kestack/kabuki/types';
import { Todos } from '../index.ts';

const story = Story.for(Todos);

type Seen = Instance<typeof Todos>;

const isEmpty = (todos: Seen) => {
  const result = todos.data?.todos?.value;
  return (
    result !== undefined &&
    result._tag === 'Success' &&
    (result.value ?? []).length === 0
  );
};

const on = (name: string, computer = 'ada') =>
  Story.control('connect', name, { computer });

export const stories = [
  story('Opens Todos', {
    expect: (todos) =>
      todos.props?.computer.id === 'ada' &&
      todos.props.computer.reachable &&
      isEmpty(todos),
    next: [
      story('its Computer goes away, and the list stays, read-only', {
        steps: [on('ComputerGoesAway')],
        expect: (todos) => !todos.props?.computer.reachable,
        next: [
          story('its Computer comes back', {
            steps: [on('ComputerComesBack')],
            expect: (todos) => todos.props?.computer.reachable === true,
          }),
        ],
      }),
    ],
  }),
];

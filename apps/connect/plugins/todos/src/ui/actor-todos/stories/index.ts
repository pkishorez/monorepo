import { Story } from '@kestack/kabuki/fake';
import type { Instance } from '@kestack/kabuki/types';
import { Todos } from '../index.ts';

const story = Story.for(Todos);

type Seen = Instance<typeof Todos>;

const listed = (todos: Seen) => {
  const result = todos.data?.todos?.value;
  return result !== undefined && result._tag === 'Success'
    ? (result.value ?? [])
    : null;
};

const isEmpty = (todos: Seen) => listed(todos)?.length === 0;

const holds = (count: number) => (todos: Seen) =>
  listed(todos)?.length === count;

const reachable = (todos: Seen) => todos.props?.computer.reachable === true;

const troubled = (text: string) => (todos: Seen) =>
  !reachable(todos) && todos.props?.computer.trouble?.text === text;

const on = (name: string, computer = 'ada') =>
  Story.control('connect', name, { computer });

const written = (computer: string, titles: ReadonlyArray<string>) =>
  Story.control('connect', 'TodosWritten', { computer, titles });

const THREE = ['Buy milk', 'Call Ada', 'Book the train to Lyon'];

export const stories = [
  story('Opens Todos', {
    expect: (todos) =>
      todos.props?.computer.id === 'ada' && reachable(todos) && isEmpty(todos),
    next: [
      story('to-dos are added on Ada-MacBook', {
        steps: [written('ada', THREE)],
        expect: (todos) => reachable(todos) && holds(3)(todos),
        next: [
          story('Ada-MacBook needs an update', {
            steps: [on('ComputerNeedsUpdate')],
            expect: (todos) =>
              holds(3)(todos) &&
              troubled('Update required on Ada-MacBook')(todos),
            next: [
              story('Ada-MacBook updates', {
                steps: [on('ComputerUpdates')],
                expect: reachable,
              }),
            ],
          }),
          story('it stops working on Ada-MacBook', {
            steps: [
              Story.control('connect', 'PluginFails', {
                computer: 'ada',
                why: 'The disk is full.',
              }),
            ],
            expect: (todos) =>
              holds(3)(todos) && troubled('Not working on Ada-MacBook')(todos),
          }),
          story('Ada-MacBook goes away, and the list stays, read-only', {
            steps: [on('ComputerGoesAway')],
            expect: (todos) =>
              holds(3)(todos) && troubled('Ada-MacBook is away')(todos),
          }),
        ],
      }),
      story('its Computer goes away, and the list stays, read-only', {
        steps: [on('ComputerGoesAway')],
        expect: (todos) => !todos.props?.computer.reachable,
        next: [
          story('its Computer comes back', {
            steps: [on('ComputerComesBack')],
            expect: reachable,
          }),
        ],
      }),
    ],
  }),
  story('Opens Todos with to-dos on two Computers', {
    steps: [written('ada', THREE), written('studio', ['Water the plants'])],
    expect: (todos) =>
      reachable(todos) &&
      holds(3)(todos) &&
      (todos.props?.computers.length ?? 0) > 1,
  }),
];

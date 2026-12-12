import { Story } from '@kestack/kabuki/fake';
import type { Instance } from '@kestack/kabuki/types';
import { Todos } from '../index.ts';

const story = Story.for(Todos);

type Seen = Instance<typeof Todos>;

const rowsOf = (todos: Seen) => {
  const result = todos.data?.todos?.value;
  return result === undefined || result._tag === 'Pending'
    ? []
    : (result.value ?? []);
};

const keeps = (title: string) => (todos: Seen) =>
  rowsOf(todos).some(
    (todo) => todo.title === title && todo._meta !== undefined,
  );

const unsaved = (title: string) => (todos: Seen) =>
  todos.model.unsaved.some(
    ({ change }) => change._tag === 'Add' && change.title === title,
  ) && !rowsOf(todos).some((todo) => todo.title === title);

const on = (name: string, computer = 'ada') =>
  Story.control('connect', name, { computer });

const adds = (title: string) => [
  story.send({ _tag: 'Drafted', title }),
  story.send({ _tag: 'AddAsked' }),
];

const venue = { _tag: 'Add', title: 'Call the venue' } as const;

export const stories = [
  story('Opens Todos', {
    expect: ({ props }) =>
      props?.computer.id === 'ada' && props.computer.reachable,
    next: [
      story('adds a to-do', {
        steps: adds('Plan the offsite'),
        expect: keeps('Plan the offsite'),
        next: [
          story('its Computer goes away, and the to-do stays', {
            steps: [on('ComputerGoesAway')],
            expect: (todos) =>
              !todos.props?.computer.reachable &&
              keeps('Plan the offsite')(todos),
          }),
        ],
      }),
      story('its Computer stops answering', {
        steps: [on('ComputerStopsAnswering')],
        expect: ({ props }) => props?.computer.reachable === true,
        next: [
          story('adds a to-do, which isn’t saved', {
            steps: adds(venue.title),
            expect: unsaved(venue.title),
            next: [
              story('tries again once its Computer answers', {
                steps: [
                  on('ComputerComesBack'),
                  story.send({ _tag: 'RetryAsked', change: venue }),
                ],
                expect: (todos) =>
                  keeps(venue.title)(todos) && todos.model.unsaved.length === 0,
              }),
              story('gives up on it', {
                steps: [story.send({ _tag: 'Dropped', change: venue })],
                expect: ({ model }) => model.unsaved.length === 0,
              }),
            ],
          }),
        ],
      }),
    ],
  }),
];

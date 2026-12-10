import { Story } from '@kestack/kabuki/fake';
import type { Instance } from '@kestack/kabuki/types';
import { Plugin } from '@kestack/connect-plugin/ui';
import { Todos } from '../index.ts';

const story = Story.for(Todos);

type Seen = Instance<typeof Todos>;

const computersOf = (todos: Seen) =>
  todos.data?.computers?.value === undefined
    ? []
    : Plugin.computersOf(todos.data.computers.value);

const rowsOf = (todos: Seen) => {
  const result = todos.data?.todos?.value;
  return result === undefined || result._tag === 'Pending'
    ? []
    : (result.value ?? []);
};

const showing = (key: string) => (todos: Seen) => todos.model.picked === key;

const away = (computer: string) => (todos: Seen) =>
  computersOf(todos).some((each) => each.id === computer && !each.online);

const keeps = (title: string) => (todos: Seen) =>
  rowsOf(todos).some(
    (todo) => todo.title === title && todo._meta !== undefined,
  );

const failed = (title: string) => (todos: Seen) =>
  (todos.model.problem ?? '').startsWith('Couldn’t reach') &&
  !rowsOf(todos).some((todo) => todo.title === title);

const turnedOff = (computer: string) =>
  Story.control('computers', 'PluginTurnedOff', { computer });

export const stories = [
  story('Opens Todos on several Computers', {
    expect: (todos) =>
      computersOf(todos).length === 3 && todos.model.picked === 'ada',
    next: [
      story('picks Ada-MacBook', {
        steps: [story.send({ _tag: 'Picked', place: 'ada' })],
        expect: showing('ada'),
        next: [
          story('adds a to-do to it', {
            steps: [
              story.send({ _tag: 'Drafted', title: 'Plan the offsite' }),
              story.send({ _tag: 'AddAsked' }),
            ],
            expect: keeps('Plan the offsite'),
            next: [
              story('Ada-MacBook goes away', {
                steps: [
                  Story.control('computers', 'ComputerGoesAway', {
                    computer: 'ada',
                  }),
                ],
                expect: (todos) =>
                  away('ada')(todos) && keeps('Plan the offsite')(todos),
              }),
            ],
          }),
          story('Ada-MacBook stops answering', {
            steps: [
              Story.control('computers', 'ComputerStopsAnswering', {
                computer: 'ada',
              }),
            ],
            expect: showing('ada'),
            next: [
              story('adds a to-do, which goes again', {
                steps: [
                  story.send({ _tag: 'Drafted', title: 'Call the venue' }),
                  story.send({ _tag: 'AddAsked' }),
                ],
                expect: failed('Call the venue'),
              }),
            ],
          }),
        ],
      }),
      story('picks Basement NAS, which is away', {
        steps: [story.send({ _tag: 'Picked', place: 'nas' })],
        expect: (todos) => showing('nas')(todos) && away('nas')(todos),
      }),
    ],
  }),
  story('Opens Todos on one Computer', {
    steps: [turnedOff('studio'), turnedOff('nas')],
    expect: (todos) => computersOf(todos).length === 1,
  }),
];

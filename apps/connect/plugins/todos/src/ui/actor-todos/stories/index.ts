import { Story } from '@kestack/kabuki/fake';
import type { Instance } from '@kestack/kabuki/types';
import { Todos } from '../index.ts';

const story = Story.for(Todos);

type Seen = Instance<typeof Todos>;

const computerCountOf = (todos: Seen) =>
  (todos.data?.computers?.value ?? []).length;

const showing = (key: string) => (todos: Seen) => todos.model.picked === key;

const away = (computer: string) => (todos: Seen) =>
  (todos.data?.computers?.value ?? []).some(
    (each) => each.id === computer && !each.online,
  );

const keeps = (place: string, title: string) => (todos: Seen) =>
  !todos.model.adding &&
  (todos.data?.everywhere?.value[place] ?? []).some(
    (todo) => todo.title === title,
  );

const turnedOff = (computer: string) =>
  Story.control('computers', 'PluginTurnedOff', { computer });

export const stories = [
  story('Opens Todos on several Computers', {
    expect: (todos) =>
      computerCountOf(todos) === 3 && todos.model.picked === null,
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
            expect: keeps('ada', 'Plan the offsite'),
            next: [
              story('Ada-MacBook goes away', {
                steps: [
                  Story.control('computers', 'ComputerGoesAway', {
                    computer: 'ada',
                  }),
                ],
                expect: (todos) =>
                  away('ada')(todos) && keeps('ada', 'Plan the offsite')(todos),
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
    expect: (todos) => computerCountOf(todos) === 1,
  }),
];

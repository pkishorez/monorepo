import { Story } from '@kestack/kabuki/fake';
import type { Instance } from '@kestack/kabuki/types';
import { TodoList } from '../index.ts';

const story = Story.for(TodoList);

type Seen = Instance<typeof TodoList>;

const showing = (key: string) => (list: Seen) => list.model.picked === key;

const away = (computer: string) => (list: Seen) =>
  list.props?.instances?.computers.some(
    (each) => each.id === computer && !each.reachable,
  ) === true;

const keeps = (place: string, title: string) => (list: Seen) => {
  const live = list.data?.live?.value;
  return (
    !list.model.adding &&
    live !== undefined &&
    live._tag !== 'Pending' &&
    (live.value ?? []).some((row) => row.place === place && row.title === title)
  );
};

export const stories = [
  story('picks work on Ada-MacBook', {
    steps: [story.send({ _tag: 'Picked', place: 'ada/work' })],
    expect: showing('ada/work'),
    next: [
      story('adds a to-do to it', {
        steps: [
          story.send({ _tag: 'Drafted', title: 'Plan the offsite' }),
          story.send({ _tag: 'AddAsked' }),
        ],
        expect: keeps('ada/work', 'Plan the offsite'),
      }),
      story('Ada-MacBook goes away', {
        steps: [
          Story.control('computers', 'ComputerGoesAway', { computer: 'ada' }),
        ],
        expect: (list) => showing('ada/work')(list) && away('ada')(list),
      }),
    ],
  }),
  story('picks Basement NAS, which is away', {
    steps: [story.send({ _tag: 'Picked', place: 'nas/default' })],
    expect: (list) => showing('nas/default')(list) && away('nas')(list),
  }),
];

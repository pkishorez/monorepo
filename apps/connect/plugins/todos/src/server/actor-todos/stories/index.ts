import { Story } from '@kestack/kabuki/fake';
import { Todos } from '../index.ts';

const story = Story.for(Todos);

const shelf = (control: string) => Story.control('shelf', control, {});

const milk = { id: 'new', title: 'Buy bread', done: false, createdAt: 3 };

export const stories = [
  story('Opens with nothing kept', {
    expect: (todos) => todos._tag === 'Open' && todos.model.todos.length === 0,
    next: [
      story('adds a to-do', {
        steps: [story.send({ _tag: 'Added', todo: milk })],
        expect: (todos) =>
          todos.model.todos.length === 1 &&
          todos.model.kept === todos.model.version,
      }),
      story('adds a to-do while the disk is full', {
        about:
          'The write fails, so nothing unsaved is shown; it reads its rows again, with longer waits, until the disk works.',
        steps: [shelf('DiskFails'), story.send({ _tag: 'Added', todo: milk })],
        expect: (todos) =>
          todos._tag !== 'Open' && todos.model.saved.length === 0,
        next: [
          story('the disk works again', {
            steps: [shelf('DiskWorks')],
            expect: (todos) =>
              todos._tag === 'Open' && todos.model.todos.length === 0,
          }),
        ],
      }),
    ],
  }),
  story('Opens with two to-dos kept', {
    steps: [shelf('KeepsTwo')],
    expect: (todos) =>
      todos._tag === 'Open' &&
      todos.model.todos.map(({ id }) => id).join() === 'milk,ada',
    next: [
      story('clears the done one', {
        steps: [story.send({ _tag: 'Removed', ids: ['ada'] })],
        expect: (todos) =>
          todos.model.todos.length === 1 &&
          todos.model.kept === todos.model.version,
      }),
    ],
  }),
  story('Opens while the shelf is slow', {
    about:
      'It is Recovering until its rows are read, and takes no change before.',
    steps: [shelf('SlowsDown')],
    expect: (todos) => todos._tag === 'Recovering',
    next: [
      story('a to-do arrives while it recovers', {
        steps: [story.send({ _tag: 'Added', todo: milk })],
        expect: (todos) =>
          todos._tag === 'Recovering' && todos.model.todos.length === 0,
      }),
      story('the shelf answers', {
        steps: [shelf('Answers')],
        expect: (todos) => todos._tag === 'Open',
      }),
    ],
  }),
];

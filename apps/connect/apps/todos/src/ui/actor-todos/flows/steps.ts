import { Act, Flow, Locator } from '@kestack/kabuki/fake';
import { connect, fakeComputers } from '../../../fakes/index.ts';
import { Todos } from '../index.ts';

const { role, label, text } = Locator;
const button = (name: string) => role('button', { name });

const [macbook, mini] = fakeComputers;

const list = Flow.place(
  Todos,
  'the list of todos',
  ({ state }) => state._tag === 'Listing',
);

const why = Flow.place(
  Todos,
  'why a todo is not saved',
  ({ state }) => state._tag === 'NotSavedOpen',
);

const todo = (title: string) => `the todo “${title}”`;

export const adds = (
  title: string,
  { isFirst }: { readonly isFirst: boolean },
) =>
  list.step(`Adds “${title}”`, {
    do: [
      Act.click(button(isFirst ? 'Add a todo' : 'Add')),
      Act.type(label('What to do'), title),
      Act.click(button('Add todo')),
    ],
    see: [text(title)],
    needs: isFirst ? [] : ['a todo'],
    gives: isFirst ? ['a todo', todo(title)] : [todo(title)],
  });

export const ticks = (title: string) =>
  list.step(`Ticks “${title}”`, {
    do: [Act.click(role('checkbox', { name: title }))],
    needs: [todo(title)],
    gives: [`a tick on “${title}”`],
  });

export const deletesAndUndoes = (title: string) =>
  list.step(`Deletes “${title}”, and takes it back`, {
    do: [
      Act.hold(text(title)),
      Act.click(role('menuitem', { name: 'Delete' })),
      Act.waitFor(text(`“${title}” is deleted.`)),
      Act.waitFor(text(title).absent()),
      Act.click(button('Undo')),
    ],
    see: [text(title)],
    needs: [todo(title)],
  });

const AWAY = `${macbook.name} away`;

const MINI_AWAY = `${mini.name} away`;

const waiting = (title: string) => `“${title}” in the queue`;

const notSaved = (title: string) => `“${title}” not saved`;

const inQueue = text('In queue');

const whyNotSaved = (title: string) => button(`Why “${title}” is not saved`);

const writes = (title: string) => [
  Act.click(button('Add')),
  Act.type(label('What to do'), title),
];

export const goesAway = list.step('Both Computers go away', {
  do: [
    connect.do.GoAway({ computerId: macbook.computerId }),
    connect.do.GoAway({ computerId: mini.computerId }),
  ],
  see: [text('All Computers · Away'), button('Add')],
  needs: ['a todo'],
  unless: [AWAY, MINI_AWAY],
  gives: [AWAY, MINI_AWAY],
});

export const ticksWhileAway = (title: string) =>
  list.step(`Ticks “${title}” while ${macbook.name} is away`, {
    about: 'It is ticked at once, dimmed, and waits in the queue',
    do: [Act.click(role('checkbox', { name: title }))],
    see: [inQueue],
    needs: [todo(title), AWAY],
  });

export const addsWhileAway = (title: string) =>
  list.step(`Adds “${title}” while ${macbook.name} is away`, {
    about: 'It shows at once, dimmed, and waits in the queue',
    do: [
      ...writes(title),
      Act.waitFor(
        text(`${macbook.name} is away. It gets this once it is back.`),
      ),
      Act.click(button('Add todo')),
    ],
    see: [text(title), inQueue],
    needs: ['a todo', AWAY, MINI_AWAY],
    gives: [todo(title), waiting(title)],
  });

export const deletesWhileAway = (title: string) =>
  list.step(`Deletes “${title}” while ${macbook.name} is away`, {
    about: 'It goes at once, and its Computer hears of it later',
    do: [
      Act.hold(text(title)),
      Act.click(role('menuitem', { name: 'Delete' })),
      Act.waitFor(text(`“${title}” is deleted.`)),
    ],
    see: [text(title).absent()],
    needs: [todo(title), AWAY],
    ends: [todo(title)],
  });

export const comesBack = list.step(`${macbook.name} comes back`, {
  about: 'What was in the queue is sent, and no longer dimmed',
  do: [connect.do.ComeBack({ computerId: macbook.computerId })],
  see: [text('All Computers · 1 away'), inQueue.absent()],
  needs: [AWAY],
  ends: [AWAY],
});

export const comesBackFull = (title: string) =>
  list.step(`${macbook.name} comes back with a full disk`, {
    about: 'It refuses what waited, and the todo says so',
    do: [
      connect.do.FillDisk({ computerId: macbook.computerId }),
      connect.do.ComeBack({ computerId: macbook.computerId }),
    ],
    see: [text(title), whyNotSaved(title), inQueue.absent()],
    needs: [AWAY, waiting(title)],
    ends: [AWAY, waiting(title), todo(title)],
    gives: [notSaved(title)],
  });

export const opensWhy = (title: string) =>
  list.step(`Opens why “${title}” is not saved`, {
    do: [Act.click(whyNotSaved(title))],
    to: why,
    see: [
      text(`The disk of ${macbook.name} is full.`),
      text('Add it'),
      button('Try again'),
    ],
    needs: [notSaved(title)],
  });

export const triesAgain = (title: string) =>
  why.step(`Makes room, and tries “${title}” again`, {
    do: [
      connect.do.FreeDisk({ computerId: macbook.computerId }),
      Act.click(button('Try again')),
    ],
    to: list,
    see: [text(title), whyNotSaved(title).absent()],
    needs: [notSaved(title)],
    ends: [notSaved(title)],
    gives: [todo(title)],
  });

export const opensTodos = Flow.opens('Opens Todos, with nothing in it yet', {
  at: list,
  see: [text('Nothing to do'), button('Add a todo')],
});

export const addsMilk = adds('Buy milk', { isFirst: true });

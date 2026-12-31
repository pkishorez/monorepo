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

const NO_COMPUTER = 'no Computer';

const todo = (title: string) => `the todo “${title}”`;

const adds = (title: string, { isFirst }: { readonly isFirst: boolean }) =>
  list.step(`Adds “${title}”`, {
    do: [
      Act.click(button(isFirst ? 'Add a todo' : 'Add')),
      Act.type(label('What to do'), title),
      Act.click(button('Add todo')),
    ],
    see: [text(title)],
    needs: isFirst ? [] : ['a todo'],
    unless: [NO_COMPUTER],
    gives: isFirst ? ['a todo', todo(title)] : [todo(title)],
  });

const ticks = (title: string) =>
  list.step(`Ticks “${title}”`, {
    do: [Act.click(role('checkbox', { name: title }))],
    needs: [todo(title)],
    unless: [NO_COMPUTER],
    gives: [`a tick on “${title}”`],
  });

const deletesAndUndoes = (title: string) =>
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
    unless: [NO_COMPUTER],
  });

const goesAway = list.step('Both Computers go away', {
  do: [
    connect.do.GoAway({ computerId: macbook.computerId }),
    connect.do.GoAway({ computerId: mini.computerId }),
  ],
  see: [button('Add').disabled()],
  needs: ['a todo'],
  gives: [NO_COMPUTER],
});

const comesBack = list.step(`${macbook.name} comes back`, {
  do: [connect.do.ComeBack({ computerId: macbook.computerId })],
  see: [button('Add')],
  ends: [NO_COMPUTER],
});

const nothingYet = Flow.opens('Opens Todos, with nothing in it yet', {
  at: list,
  see: [text('Nothing to do'), button('Add a todo')],
});

const milk = nothingYet.next(adds('Buy milk', { isFirst: true }));

export const flows = {
  todos: Flow.group('Todos', 'Writing down what to do, and doing it.', {
    'adds-two-and-ticks-one': Flow.make(
      'Adds two, and ticks one',
      milk.next(adds('Call Ada', { isFirst: false })).next(ticks('Buy milk')),
    ),
    'takes-back-a-delete': Flow.make(
      'Deletes one, and takes it back',
      milk.next(deletesAndUndoes('Buy milk')),
    ),
    'computers-away': Flow.make(
      'The Computers go away, and one comes back',
      milk.next(goesAway).next(comesBack),
    ),
  }),
};

import { reachableComputers } from '@kestack/connect-sdk/ui';
import { Locator, Move, Step } from '@kestack/kabuki/fake';
import { connect, fakeComputers } from '../../../fakes/index.ts';
import { Todos } from '../index.ts';
import { todoRows } from '../shared/index.ts';

const button = (name: string) => Step.click(Locator.role('button', { name }));

export const moves = [
  Move.for(Todos, (self, world) => [
    self._tag === 'Listing' &&
      reachableComputers(self.data.computers.value).length > 0 &&
      Move.make('Adds a todo', [
        button(todoRows(self).rows.length === 0 ? 'Add a todo' : 'Add'),
        Step.gap(0.6),
        Step.type(Locator.label('What to do'), 'Buy milk'),
        Step.gap(0.6),
        button('Add todo'),
      ]),
    ...fakeComputers.map(({ computerId, name }) =>
      connect.now(world).away.includes(computerId)
        ? Move.make(`${name} comes back`, [connect.do.ComeBack({ computerId })])
        : Move.make(`${name} goes away`, [connect.do.GoAway({ computerId })]),
    ),
  ]),
];

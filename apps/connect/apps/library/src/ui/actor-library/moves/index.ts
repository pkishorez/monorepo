import { reachableComputers } from '@kestack/connect-sdk/ui';
import { Locator, Move, Step } from '@kestack/kabuki/fake';
import { connect, fakeComputers } from '../../../fakes/index.ts';
import { Library } from '../index.ts';
import { videoRows } from '../shared/index.ts';

const button = (name: string) => Step.click(Locator.role('button', { name }));

export const moves = [
  Move.for(Library, (self, world) => [
    self._tag === 'Listing' &&
      videoRows(self).rows.length === 0 &&
      reachableComputers(self.data.computers.value).length > 0 &&
      Move.make('Adds a video', [
        button('Add a video'),
        Step.gap(0.6),
        Step.type(
          Locator.label('YouTube link'),
          'https://youtu.be/jNQXAC9IVRw',
        ),
        Step.gap(0.6),
        button('Add video'),
      ]),
    ...fakeComputers.map(({ computerId, name }) =>
      connect.now(world).away.includes(computerId)
        ? Move.make(`${name} comes back`, [connect.do.ComeBack({ computerId })])
        : Move.make(`${name} goes away`, [connect.do.GoAway({ computerId })]),
    ),
  ]),
];

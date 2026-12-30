import { Locator, Move, Step } from '@kestack/kabuki/fake';
import { CLOUD, net } from '../../../../../../../../fakes/index.ts';
import { Computer } from '../index.ts';

const button = (name: string) => Step.click(Locator.role('button', { name }));

export const moves = [
  Move.for(Computer, ({ props: { computer } }, world) => [
    !net.now(world).cut.includes(new URL(CLOUD).hostname) &&
      !computer.apps.some(({ id }) => id === 'todos') &&
      Move.make('Adds Todos, and opens it', [
        button('Computers'),
        button(`Add an App to ${computer.name}`),
        Step.gap(0.8),
        button('Add Todos'),
        Step.gap(1.2),
        button(`Todos on ${computer.name}`),
        Step.gap(0.8),
        button('Open'),
      ]),
  ]),
];

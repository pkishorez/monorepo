import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { ComputerPage } from '../../logic/shared/index.ts';
import { Computer, ComputerView } from './actor-computer/index.ts';

export const ComputerPageLive = ComputerPage.build({
  children: {
    computer: Actor.child(Computer, {
      each: ({ props }) => [props.params.id],
      input: (_, id) => ({ id }),
    }),
  },
});

export const ComputerPageView = View.make(ComputerPageLive, ({ children }) => (
  <>
    {children.computer.map((computer) => (
      <ComputerView key={computer.key} instance={computer} />
    ))}
  </>
));

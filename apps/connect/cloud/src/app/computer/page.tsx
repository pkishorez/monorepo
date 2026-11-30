import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { ComputerPage } from '../logic/shared/index.ts';
import { Computer, ComputerView } from './actor-computer/index.ts';

export const ComputerPageLive = ComputerPage.build({
  children: {
    computer: Actor.child(Computer, {
      key: ({ props }) => props.params.id,
      input: ({ props }) => ({ id: props.params.id }),
    }),
  },
});

export const ComputerPageView = View.make(ComputerPageLive, ({ children }) => (
  <ComputerView instance={children.computer} />
));

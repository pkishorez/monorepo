import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { ComputersPage } from '../logic/shared/index.ts';
import { Computers, ComputersView } from './actor-computers/index.ts';

export const ComputersPageLive = ComputersPage.build({
  children: { computers: Actor.child(Computers) },
});

export const ComputersPageView = View.make(
  ComputersPageLive,
  ({ children }) => <ComputersView instance={children.computers} />,
);

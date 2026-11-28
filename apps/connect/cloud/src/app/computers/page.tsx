import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { ComputersPage } from '../logic/shared/index.ts';
import { Computers, ComputersView } from './actor-computers/index.ts';
import { ComputerPageLive, ComputerPageView } from './computer/page.tsx';
import { StatusPageLive, StatusPageView } from './status/page.tsx';

export const ComputersPageLive = ComputersPage.build({
  pages: { Computer: ComputerPageLive, Status: StatusPageLive },
  children: { computers: Actor.child(Computers) },
});

export const ComputersPageView = View.make(
  ComputersPageLive,
  ({ children }) =>
    (children.Status && <StatusPageView instance={children.Status} />) ??
    (children.Computer && (
      <ComputerPageView instance={children.Computer} />
    )) ?? <ComputersView instance={children.computers} />,
);

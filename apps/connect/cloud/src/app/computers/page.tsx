import { View } from '@kestack/kabuki/react';
import { Router } from '@kestack/kabuki/routing';
import { ComputersPage, router } from '../logic/shared/index.ts';
import { ComputerPageLive, ComputerPageView } from './computer/page.tsx';
import { StatusPageLive, StatusPageView } from './status/page.tsx';

export const ComputersPageLive = ComputersPage.build({
  pages: { Computer: ComputerPageLive, Status: StatusPageLive },
});

export const ComputersPageView = View.make(
  ComputersPageLive,
  ({ children }) =>
    (children.Status && <StatusPageView instance={children.Status} />) ??
    (children.Computer && (
      <ComputerPageView instance={children.Computer} />
    )) ?? (
      <p className="pt-4 text-body text-muted-foreground">
        Your Computers are on the{' '}
        <Router.Link
          to={router.Plugins()}
          className="underline underline-offset-4"
        >
          home screen
        </Router.Link>
        .
      </p>
    ),
);

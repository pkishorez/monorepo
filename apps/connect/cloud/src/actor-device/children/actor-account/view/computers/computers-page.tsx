import { PlusIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Page } from '@kestack/web-platform/ui/blocks/app-shell';
import { StaleBanner } from '@kestack/web-platform/ui/blocks/stale-banner';
import { Button } from '@kestack/web-platform/ui/components/button';
import { type AccountShape, computerRowsOf } from '../../logic/shared/index.ts';
import type { Actions } from './actions.ts';
import { ComputerSection } from './computer-section.tsx';
import { ConnectDialog, useOpened } from './dialogs.tsx';

type Self = Extract<ViewPropsOf<typeof AccountShape>, { _tag: 'Connected' }>;

export function ComputersPage({
  self,
  menus,
}: {
  readonly self: Self;
  readonly menus: ReactNode;
}) {
  const connecting = useOpened();
  const actions: Actions = {
    change: (change) => self.send({ _tag: 'ChangeChosen', change }),
    dismiss: (id) => self.send({ _tag: 'FailureDismissed', id }),
  };
  return (
    <Page
      title="Computers"
      end={
        <>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Connect another Computer"
            onClick={() => connecting.onOpenChange(true)}
          >
            <PlusIcon aria-hidden />
          </Button>
          {menus}
        </>
      }
    >
      {self.state.stale !== null && (
        <StaleBanner className="mb-2">
          Connect Cloud isn’t answering, so this may be out of date.{' '}
          {self.state.stale}
        </StaleBanner>
      )}
      {computerRowsOf(self.state).map((computer) => (
        <ComputerSection
          key={computer.id}
          computer={computer}
          actions={actions}
        />
      ))}
      <ConnectDialog opened={connecting} />
    </Page>
  );
}

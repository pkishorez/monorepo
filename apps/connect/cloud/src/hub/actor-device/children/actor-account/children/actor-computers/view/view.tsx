import { PlusIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import {
  Header,
  HeaderActions,
  HeaderTitle,
} from '@kestack/web-platform/ui/blocks/header';
import { Page } from '@kestack/web-platform/ui/blocks/page';
import { StaleBanner } from '@kestack/web-platform/ui/blocks/stale-banner';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  DialogActions,
  DialogClose,
} from '@kestack/web-platform/ui/components/dialog';
import { type ComputersShape, computerRowsOf } from '../logic/shared/index.ts';
import {
  ConnectCommand,
  Sheet,
  useOpened,
} from '../../../view/shared/index.ts';
import { ComputerSection } from './computer-section.tsx';
import { Empty } from './empty.tsx';

function ConnectButton() {
  const opened = useOpened();
  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        aria-label="Connect another Computer"
        onClick={() => opened.onOpenChange(true)}
      >
        <PlusIcon aria-hidden />
      </Button>
      <Sheet
        opened={opened}
        title="Connect another Computer"
        description="Run this in a terminal on it, and sign in with this Account when it asks. It shows up here on its own."
      >
        <ConnectCommand />
        <DialogActions>
          <DialogClose render={<Button variant="secondary" />}>
            Done
          </DialogClose>
        </DialogActions>
      </Sheet>
    </>
  );
}

export function Body(self: ViewPropsOf<typeof ComputersShape>) {
  const rows = computerRowsOf(self);
  const send = self.send;
  return (
    <Page
      header={
        <Header>
          <HeaderTitle>Computers</HeaderTitle>
          {rows.length > 0 && (
            <HeaderActions>
              <ConnectButton />
            </HeaderActions>
          )}
        </Header>
      }
    >
      {self.props.stale !== null && (
        <StaleBanner className="mb-2">
          Cloud isn’t answering, so this may be out of date. {self.props.stale}
        </StaleBanner>
      )}
      {rows.length === 0 ? (
        <Empty email={self.props.email} />
      ) : (
        rows.map((computer) => (
          <ComputerSection
            key={computer.id}
            computer={computer}
            onChange={(change) => send({ _tag: 'ChangeChosen', change })}
            onDismiss={(id) => send({ _tag: 'FailureDismissed', id })}
          />
        ))
      )}
    </Page>
  );
}

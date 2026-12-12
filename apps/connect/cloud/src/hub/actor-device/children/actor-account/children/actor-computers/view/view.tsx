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
import {
  addRowsOf,
  type ComputersShape,
  computerRowsOf,
  openedOf,
} from '../logic/shared/index.ts';
import type { Change } from '../../../logic/shared/index.ts';
import {
  ConnectCommand,
  type Opening,
  Sheet,
} from '../../../view/shared/index.ts';
import { ComputerPage } from './computer-page.tsx';
import { ComputersList } from './computers-list.tsx';
import { Empty } from './empty.tsx';

function ConnectButton({ open, onOpenChange }: Opening) {
  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        aria-label="Connect another Computer"
        onClick={() => onOpenChange(true)}
      >
        <PlusIcon aria-hidden />
      </Button>
      <Sheet
        opened={{ open, onOpenChange }}
        title="Connect another Computer"
        description="Run this in a terminal on it, and sign in with this Account when it asks. It needs Node. The Computer shows up here on its own."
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
  const opened = openedOf(self);
  const { send } = self;
  const changing = {
    onChange: (change: Change) => send({ _tag: 'ChangeChosen', change }),
    onDismiss: (id: string) => send({ _tag: 'FailureDismissed', id }),
  };
  if (opened !== null)
    return (
      <ComputerPage
        key={opened.id}
        computer={opened}
        adds={addRowsOf(self, opened.id)}
        stale={self.props.stale}
        onBack={() => send({ _tag: 'ComputerClosed' })}
        {...changing}
      />
    );
  return (
    <Page
      header={
        <Header>
          <HeaderTitle>Computers</HeaderTitle>
          {rows.length > 0 && (
            <HeaderActions>
              <ConnectButton
                open={self.model.connecting}
                onOpenChange={(open) => send({ _tag: 'ConnectOpened', open })}
              />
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
        <ComputersList
          computers={rows}
          onOpen={(computer) => send({ _tag: 'ComputerOpened', computer })}
          {...changing}
        />
      )}
    </Page>
  );
}

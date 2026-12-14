import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Header, HeaderActions } from '@kestack/web-platform/ui/blocks/header';
import { Page } from '@kestack/web-platform/ui/blocks/page';
import { StaleBanner } from '@kestack/web-platform/ui/blocks/stale-banner';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  DialogActions,
  DialogClose,
} from '@kestack/web-platform/ui/components/dialog';
import {
  askingOf,
  type ComputersShape,
  computerRowsOf,
  screenOf,
  summaryOf,
} from '../logic/shared/index.ts';
import type { Change } from '../../../logic/shared/index.ts';
import {
  ConnectCommand,
  type Opening,
  PermissionsSheet,
  Sheet,
} from '../../../view/shared/index.ts';
import { AllComputers } from './all-computers.tsx';
import { ComputerMenu } from './computer-menu.tsx';
import { Empty } from './empty.tsx';
import { OneComputer } from './one-computer.tsx';
import { Picker } from './picker.tsx';
import { StandingLine } from './standing.tsx';
import { Heading, Title } from './title.tsx';

function ConnectSheet(opened: Opening) {
  return (
    <Sheet
      opened={opened}
      title="Connect another Computer"
      description="Run this in a terminal on it, and sign in with this Account when it asks. It needs Node. The Computer shows up here on its own."
    >
      <ConnectCommand />
      <DialogActions>
        <DialogClose render={<Button variant="secondary" />}>Done</DialogClose>
      </DialogActions>
    </Sheet>
  );
}

export function Body(self: ViewPropsOf<typeof ComputersShape>) {
  const computers = computerRowsOf(self);
  const summary = summaryOf(computers);
  const screen = screenOf(self);
  const asking = askingOf(self);
  const one = screen._tag === 'One' ? screen.computer : null;
  const { send } = self;
  const onChange = (change: Change) => send({ _tag: 'ChangeChosen', change });
  const onDismiss = (id: string) => send({ _tag: 'FailureDismissed', id });
  const onPick = (computer: string | null) =>
    send({ _tag: 'ComputerPicked', computer });
  const connecting = (open: boolean) => send({ _tag: 'ConnectOpened', open });
  return (
    <Page
      header={
        <Header className="pt-[calc(0.75rem+env(safe-area-inset-top))] pb-2">
          <div className="mx-auto flex w-full max-w-3xl min-w-0 items-center gap-3 pr-3 @3xl/page:pr-8 @3xl/page:pl-5">
            <Heading>
              {screen._tag === 'None' ? (
                <Title title="Computers" />
              ) : (
                <Picker
                  title={one === null ? 'Computers' : one.name}
                  line={
                    one === null ? summary : <StandingLine computer={one} />
                  }
                  open={self.model.picking}
                  onOpenChange={(open) => send({ _tag: 'PickerOpened', open })}
                  computers={computers}
                  picked={one?.id ?? null}
                  summary={summary}
                  onPick={onPick}
                  onConnect={() => connecting(true)}
                />
              )}
            </Heading>
            {one !== null && (
              <HeaderActions className="h-8 self-start">
                <ComputerMenu
                  key={one.id}
                  flush
                  computer={one}
                  onChange={onChange}
                />
              </HeaderActions>
            )}
          </div>
        </Header>
      }
    >
      <div className="flex flex-col gap-3 pt-2">
        {self.props.stale !== null && (
          <StaleBanner>
            Cloud isn’t answering, so this may be out of date.{' '}
            {self.props.stale}
          </StaleBanner>
        )}
        {screen._tag === 'None' && <Empty email={self.props.email} />}
        {screen._tag === 'All' && (
          <AllComputers
            sections={screen.sections}
            onPick={onPick}
            onChange={onChange}
            onDismiss={onDismiss}
          />
        )}
        {screen._tag === 'One' && (
          <OneComputer
            key={screen.computer.id}
            computer={screen.computer}
            adds={screen.adds}
            onChange={onChange}
            onAdd={(plugin) =>
              send({ _tag: 'AddChosen', computer: screen.computer.id, plugin })
            }
            onDismiss={onDismiss}
          />
        )}
      </div>
      <ConnectSheet open={self.model.connecting} onOpenChange={connecting} />
      {asking !== null && (
        <PermissionsSheet
          opened={{
            open: true,
            onOpenChange: (open) => !open && send({ _tag: 'AddLeft' }),
          }}
          title={`Add ${asking.title} to ${asking.computer}?`}
          description={`What ${asking.title} may do there:`}
          permissions={asking.permissions}
          action="Add"
          onConfirm={() => send({ _tag: 'AddConfirmed' })}
        />
      )}
    </Page>
  );
}

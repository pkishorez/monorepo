import { Schema } from 'effect';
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
  SegmentedControl,
  SegmentedControlItem,
} from '@kestack/web-platform/ui/components/segmented-control';
import {
  DialogActions,
  DialogClose,
} from '@kestack/web-platform/ui/components/dialog';
import {
  appGroupsOf,
  type ComputersShape,
  computerRowsOf,
  Grouping,
  groupingOf,
} from '../logic/shared/index.ts';
import type { Change } from '../../../logic/shared/index.ts';
import {
  ConnectCommand,
  type Opening,
  Sheet,
} from '../../../view/shared/index.ts';
import { AppSection } from './app-section.tsx';
import { ComputerSection } from './computer-section.tsx';
import { Empty } from './empty.tsx';
import { NoApps } from './no-apps.tsx';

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

type Self = ViewPropsOf<typeof ComputersShape>;

const isGrouping = Schema.is(Grouping);

function GroupingControl({
  grouping,
  onChoose,
}: {
  readonly grouping: Grouping;
  readonly onChoose: (grouping: Grouping) => void;
}) {
  return (
    <SegmentedControl
      aria-label="Group by"
      size="sm"
      value={grouping}
      onValueChange={(next) => {
        if (isGrouping(next)) onChoose(next);
      }}
      className="mb-2 w-full max-w-xs"
    >
      <SegmentedControlItem value="app">By app</SegmentedControlItem>
      <SegmentedControlItem value="computer">By Computer</SegmentedControlItem>
    </SegmentedControl>
  );
}

interface Changing {
  readonly onChange: (change: Change) => void;
  readonly onDismiss: (id: string) => void;
}

function ByApp({ self, ...changing }: { readonly self: Self } & Changing) {
  const apps = appGroupsOf(self);
  return apps.length === 0 ? (
    <NoApps className="pt-2" />
  ) : (
    apps.map((app) => <AppSection key={app.plugin} app={app} {...changing} />)
  );
}

export function Body(self: Self) {
  const rows = computerRowsOf(self);
  const grouping = groupingOf(self);
  const send = self.send;
  const changing: Changing = {
    onChange: (change) => send({ _tag: 'ChangeChosen', change }),
    onDismiss: (id) => send({ _tag: 'FailureDismissed', id }),
  };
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
      {rows.length > 0 && grouping !== null && (
        <GroupingControl
          grouping={grouping}
          onChoose={(chosen) =>
            send({ _tag: 'GroupingChosen', grouping: chosen })
          }
        />
      )}
      {self.props.stale !== null && (
        <StaleBanner className="mb-2">
          Cloud isn’t answering, so this may be out of date. {self.props.stale}
        </StaleBanner>
      )}
      {rows.length === 0 ? (
        <Empty email={self.props.email} />
      ) : grouping === null ? null : grouping === 'app' ? (
        <ByApp self={self} {...changing} />
      ) : (
        rows.map((computer) => (
          <ComputerSection
            key={computer.id}
            computer={computer}
            {...changing}
          />
        ))
      )}
    </Page>
  );
}

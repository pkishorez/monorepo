import { PlusIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { StaleBanner } from '@kestack/web-platform/ui/blocks/stale-banner';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  type AccountShape,
  computerRowsOf,
  yoursOf,
} from '../../logic/shared/index.ts';
import type { Actions } from './actions.ts';
import { ComputerSection } from './computer-section.tsx';
import { ConnectDialog, useOpened } from './dialogs.tsx';
import { YoursSection } from './yours-section.tsx';

type Self = Extract<ViewPropsOf<typeof AccountShape>, { _tag: 'Connected' }>;

export function ConnectButton() {
  const connecting = useOpened();
  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        aria-label="Connect another Computer"
        onClick={() => connecting.onOpenChange(true)}
      >
        <PlusIcon aria-hidden />
      </Button>
      <ConnectDialog opened={connecting} />
    </>
  );
}

export function ComputersPanel({ self }: { readonly self: Self }) {
  const actions: Actions = {
    change: (change) => self.send({ _tag: 'ChangeChosen', change }),
    dismiss: (id) => self.send({ _tag: 'FailureDismissed', id }),
  };
  return (
    <>
      {self.state.stale !== null && (
        <StaleBanner className="mb-2">
          Cloud isn’t answering, so this may be out of date. {self.state.stale}
        </StaleBanner>
      )}
      {computerRowsOf(self.state).map((computer) => (
        <ComputerSection
          key={computer.id}
          computer={computer}
          actions={actions}
        />
      ))}
      <YoursSection yours={yoursOf(self.state)} actions={actions} />
    </>
  );
}

import { useState } from 'react';
import { List } from '@kestack/web-platform/ui/blocks/list';
import {
  TitleDrawer,
  TitleDrawerFact,
  TitleDrawerUpdate,
} from '@kestack/web-platform/ui/blocks/title-drawer';
import { Button } from '@kestack/web-platform/ui/components/button';
import type { Known } from '../../../../../shared/index.ts';
import {
  failureMessage,
  isConnectNew,
  isLoading,
  isUnknown,
  updateLine,
} from '../../../shared/index.ts';
import type { WaitingUpdate } from '../../../shared/index.ts';

const status = (known: Known, update: WaitingUpdate | null) => {
  const failure = failureMessage(known);
  if (failure !== null)
    return {
      tone: 'idle',
      line: isUnknown(known) ? 'Couldn’t check just now' : failure,
    } as const;
  if (isLoading(known)) return { tone: 'busy', line: 'Connecting…' } as const;
  if (!isConnectNew(known, update))
    return { tone: 'ready', line: null } as const;
  return update?.isUpdating
    ? ({ tone: 'busy', line: 'Updating…' } as const)
    : ({ tone: 'ready', line: 'Update available' } as const);
};

export function HomeTitle({
  known,
  update,
  email,
  isReloading,
  onReload,
  onUpdate,
}: {
  readonly known: Known;
  readonly update: WaitingUpdate | null;
  readonly email: string;
  readonly isReloading: boolean;
  readonly onReload: () => void;
  readonly onUpdate: () => void;
}) {
  const [isOpen, setOpen] = useState(false);
  return (
    <TitleDrawer
      title="Connect"
      {...status(known, update)}
      open={isOpen}
      onOpenChange={setOpen}
      sections={[
        {
          name: 'About',
          content: (
            <>
              {update !== null && (
                <TitleDrawerUpdate
                  line={updateLine(update)}
                  isUpdating={update.isUpdating}
                  problem={update.problem}
                  onUpdate={onUpdate}
                />
              )}
              <p className="pt-2 pb-3 text-body text-pretty text-muted-foreground">
                Your own Computers and the Apps on them, from anywhere.
              </p>
              <List aria-label="About Connect">
                {update === null && (
                  <TitleDrawerFact name="Updates">
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={isReloading}
                      onClick={onReload}
                    >
                      {isReloading ? 'Checking…' : 'Check for updates'}
                    </Button>
                  </TitleDrawerFact>
                )}
                <TitleDrawerFact name="Signed in as">{email}</TitleDrawerFact>
              </List>
            </>
          ),
        },
      ]}
    />
  );
}

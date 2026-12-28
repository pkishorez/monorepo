import { useState } from 'react';
import { List } from '@kestack/web-platform/ui/blocks/list';
import {
  TitleDrawer,
  TitleDrawerFact,
  TitleDrawerUpdate,
} from '@kestack/web-platform/ui/blocks/title-drawer';
import { Button } from '@kestack/web-platform/ui/components/button';
import type { Connections, Known } from '../../../../../shared/index.ts';
import { restartsLine } from '../../../shared/index.ts';
import type { AppUpdate } from '../../../shared/index.ts';
import { homeStatus } from '../shared/index.ts';

export function HomeTitle({
  known,
  connections,
  update,
  email,
  isReloading,
  onReload,
  onUpdate,
}: {
  readonly known: Known;
  readonly connections: Connections;
  readonly update: AppUpdate | null;
  readonly email: string;
  readonly isReloading: boolean;
  readonly onReload: () => void;
  readonly onUpdate: () => void;
}) {
  const [isOpen, setOpen] = useState(false);
  return (
    <TitleDrawer
      title="Connect"
      {...homeStatus(known, connections, update)}
      open={isOpen}
      onOpenChange={setOpen}
      sections={[
        {
          name: 'About',
          content: (
            <>
              <p className="pt-2 pb-3 text-body text-pretty text-muted-foreground">
                Your own Computers and the Apps on them, from anywhere.
              </p>
              <List aria-label="About Connect">
                {update === null ? (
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
                ) : (
                  <TitleDrawerUpdate
                    line={restartsLine(update)}
                    isUpdating={update.isUpdating}
                    problem={update.problem}
                    onUpdate={onUpdate}
                  />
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

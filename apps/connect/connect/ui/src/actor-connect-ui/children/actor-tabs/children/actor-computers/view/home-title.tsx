import { useState } from 'react';
import { List } from '@kestack/web-platform/ui/blocks/list';
import {
  TitleDrawer,
  TitleDrawerFact,
  TitleDrawerUpdate,
} from '@kestack/web-platform/ui/blocks/title-drawer';
import type { Connections, Known } from '../../../../../shared/index.ts';
import { restartsLine } from '../../../shared/index.ts';
import type { AppRelease } from '../../../shared/index.ts';
import { homeStatus } from '../shared/index.ts';

export function HomeTitle({
  known,
  connections,
  release: { update, releasedAt, check },
  email,
  isReloading,
  onReload,
  onUpdate,
}: {
  readonly known: Known;
  readonly connections: Connections;
  readonly release: AppRelease;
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
                <TitleDrawerUpdate
                  releasedAt={releasedAt}
                  update={update && { ...update, line: restartsLine(update) }}
                  check={{
                    isChecking: isReloading || check?.isChecking === true,
                    problem: check?.problem ?? null,
                  }}
                  onCheck={onReload}
                  onUpdate={onUpdate}
                />
                <TitleDrawerFact name="Signed in as">{email}</TitleDrawerFact>
              </List>
            </>
          ),
        },
      ]}
    />
  );
}

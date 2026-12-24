import { useState } from 'react';
import { MonitorIcon } from 'lucide-react';
import {
  List,
  ListCaption,
  ListChevron,
  ListGlyph,
  ListItem,
  ListText,
  ListTitle,
  ROW_DATA,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { StatusDot } from '@kestack/web-platform/ui/blocks/status-dot';
import {
  TitleDrawer,
  TitleDrawerFact,
} from '@kestack/web-platform/ui/blocks/title-drawer';
import { Button } from '@kestack/web-platform/ui/components/button';
import { computersSeen } from '../../../../../shared/index.ts';
import type { Connections, Known } from '../../../../../shared/index.ts';
import {
  computerLine,
  computersLine,
  computerTone,
  hasUpdates,
  versionOfConnect,
  yourApps,
} from '../../../shared/index.ts';

export function HomeTitle({
  known,
  connections,
  email,
  isReloading,
  onReload,
  onOpen,
}: {
  readonly known: Known;
  readonly connections: Connections;
  readonly email: string;
  readonly isReloading: boolean;
  readonly onReload: () => void;
  readonly onOpen: (computerId: string) => void;
}) {
  const [isOpen, setOpen] = useState(false);
  const computers = computersSeen(known);
  const apps = yourApps(known);
  return (
    <TitleDrawer
      title="Connect"
      {...computersLine(known, connections)}
      open={isOpen}
      onOpenChange={setOpen}
      sections={[
        {
          name: 'Computers',
          content:
            computers.length === 0 ? (
              <p className="py-3 text-body text-pretty text-muted-foreground">
                The Computers you connect are listed here.
              </p>
            ) : (
              <List navigable aria-label="All your Computers">
                {computers.map((computer) => (
                  <ListItem key={computer.computerId} divider="glyph">
                    <button
                      {...ROW_DATA}
                      type="button"
                      className={rowClass({ lines: 2 })}
                      onClick={() => {
                        setOpen(false);
                        onOpen(computer.computerId);
                      }}
                    >
                      <ListGlyph>
                        <MonitorIcon aria-hidden />
                      </ListGlyph>
                      <ListText>
                        <ListTitle>{computer.name}</ListTitle>
                        <ListCaption>
                          <span className="flex min-w-0 items-center gap-2">
                            <StatusDot
                              tone={computerTone(known, connections, computer)}
                            />
                            <span className="truncate">
                              {computerLine(known, connections, computer)}
                            </span>
                          </span>
                        </ListCaption>
                      </ListText>
                      <ListChevron />
                    </button>
                  </ListItem>
                ))}
              </List>
            ),
        },
        {
          name: 'About',
          content: (
            <>
              <p className="pt-2 pb-3 text-body text-pretty text-muted-foreground">
                Your own Computers and the Apps on them, from anywhere.
              </p>
              <List aria-label="About Connect">
                <TitleDrawerFact name="Version">
                  {versionOfConnect(known) ?? 'Not known yet'}
                </TitleDrawerFact>
                <TitleDrawerFact name="Updates">
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={isReloading}
                    onClick={onReload}
                  >
                    {isReloading
                      ? 'Checking…'
                      : hasUpdates(known)
                        ? 'Ready. Check again'
                        : 'Check for updates'}
                  </Button>
                </TitleDrawerFact>
                <TitleDrawerFact name="Computers">
                  {computers.length}
                </TitleDrawerFact>
                <TitleDrawerFact name="Apps">{apps.length}</TitleDrawerFact>
                <TitleDrawerFact name="Signed in as">{email}</TitleDrawerFact>
              </List>
            </>
          ),
        },
      ]}
    />
  );
}

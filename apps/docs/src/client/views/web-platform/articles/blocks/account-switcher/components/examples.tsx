import { AccountMenu } from '@kestack/web-platform/ui/blocks/account-switcher';
import type { Account } from '@kestack/web-platform/ui/blocks/account-switcher';
import { Button } from '@kestack/web-platform/ui/components/button';
import { useState } from 'react';
import { Panel } from '../../../shared/panel/index.ts';

const ACCOUNTS: ReadonlyArray<Account> = [
  {
    id: 'ada',
    name: 'Ada Lovelace',
    email: 'ada@example.com',
    image: null,
  },
  {
    id: 'grace',
    name: 'Grace Hopper',
    email: 'grace@example.com',
    image: null,
  },
];

const later = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

export function Menu() {
  const [accounts, setAccounts] = useState(ACCOUNTS);
  const [activeId, setActiveId] = useState('ada');
  const [busy, setBusy] = useState<string | null>(null);
  const active = accounts.find((account) => account.id === activeId);
  const run = (id: string, done: () => void) => {
    setBusy(id);
    void later(600).then(() => {
      done();
      setBusy(null);
    });
  };
  return (
    <Panel>
      <div className="flex h-16 items-center justify-between rounded-lg bg-muted/50 px-4">
        <span className="text-label text-muted-foreground">
          {active === undefined ? 'Signed out' : `Signed in as ${active.name}`}
        </span>
        {active === undefined ? (
          <Button
            variant="secondary"
            onClick={() => {
              setAccounts(ACCOUNTS);
              setActiveId('ada');
            }}
          >
            Start again
          </Button>
        ) : (
          <AccountMenu
            active={active}
            accounts={accounts}
            maxAccounts={3}
            busy={busy}
            switching={null}
            failed={null}
            onSwitch={(id) => run(id, () => setActiveId(id))}
            onAdd={() => undefined}
            onSignOut={() =>
              run(activeId, () => {
                const rest = accounts.filter(
                  (account) => account.id !== activeId,
                );
                setAccounts(rest);
                setActiveId(rest[0]?.id ?? '');
              })
            }
            onSignOutAll={() =>
              run('all', () => {
                setAccounts([]);
                setActiveId('');
              })
            }
          />
        )}
      </div>
    </Panel>
  );
}

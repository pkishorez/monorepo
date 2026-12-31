import { UserPlusIcon } from 'lucide-react';
import { Avatar } from '@kestack/web-platform/ui/components/avatar';
import { Pressable } from '@kestack/web-platform/ui/components/button';
import { ContextMenu } from '@kestack/web-platform/ui/components/context-menu';
import { MenuItem } from '@kestack/web-platform/ui/components/menu';
import type { Account, AccountAsk } from '../../../../../../../shared/index.ts';
import { hasRoom, nameOf } from '../shared/index.ts';

export function SettingsButton({
  account,
  accounts,
  onOpen,
  onAsk,
}: {
  readonly account: Account;
  readonly accounts: ReadonlyArray<Account>;
  readonly onOpen: () => void;
  readonly onAsk: (ask: AccountAsk) => void;
}) {
  return (
    <ContextMenu
      label="Accounts"
      align="end"
      items={
        <>
          {accounts
            .filter(({ id }) => id !== account.id)
            .map((other) => (
              <MenuItem
                key={other.id}
                onSelect={() => onAsk({ _tag: 'SwitchTo', id: other.id })}
              >
                <Avatar name={nameOf(other)} src={other.image} />
                Switch to {nameOf(other)}
              </MenuItem>
            ))}
          {hasRoom(accounts) && (
            <MenuItem onSelect={() => onAsk({ _tag: 'Add' })}>
              <UserPlusIcon aria-hidden />
              Add another account
            </MenuItem>
          )}
        </>
      }
    >
      <Pressable
        aria-label={`Settings. Signed in as ${account.email}`}
        className="grid size-11 place-items-center rounded-full focus-visible:-outline-offset-2"
        onClick={onOpen}
      >
        <Avatar name={nameOf(account)} src={account.image} />
      </Pressable>
    </ContextMenu>
  );
}

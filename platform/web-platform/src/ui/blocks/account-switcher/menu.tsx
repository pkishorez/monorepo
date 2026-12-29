import { LogOut, Settings, UserPlus } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { ComponentProps } from 'react';
import { Avatar } from '../../components/avatar/index.ts';
import { Button } from '../../components/button/index.ts';
import {
  Menu,
  MenuContent,
  MenuGroup,
  MenuGroupLabel,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
} from '../../components/menu/index.ts';
import { Spinner } from '../../components/spinner/index.ts';
import { answerPress } from '../../components/shared/index.ts';
import { cn, feedback } from '../../foundations/index.ts';

export interface Account {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  readonly image: string | null;
}

export function Slot({
  wide,
  className,
  ...props
}: ComponentProps<'div'> & { readonly wide: boolean }) {
  return (
    <div
      className={cn(
        'flex h-11 shrink-0 items-center justify-end [clip-path:inset(-6px)] transition-[width] duration-200 ease-out motion-reduce:transition-none',
        wide ? 'w-20' : 'w-11',
        className,
      )}
      {...props}
    />
  );
}

export function SignInButton({ onClick }: { readonly onClick: () => void }) {
  return (
    <Button size="sm" className="w-20" onClick={onClick}>
      Sign in
    </Button>
  );
}

export function Face({
  account,
  size = 'default',
}: {
  readonly account: Account;
  readonly size?: 'default' | 'lg';
}) {
  return (
    <Avatar
      name={account.name || account.email}
      src={account.image}
      size={size}
    />
  );
}

const TARGET =
  'relative grid size-11 shrink-0 place-items-center rounded-full outline-none press touch-manipulation [-webkit-tap-highlight-color:transparent] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [--press-weight:2]';

export function Remembered({ account }: { readonly account: Account }) {
  return (
    <span
      role="img"
      aria-label={`Checking who is signed in. Last signed in as ${account.email}`}
      className="grid size-11 place-items-center"
    >
      <Face account={account} />
    </span>
  );
}

export function Who({ account }: { readonly account: Account }) {
  return (
    <span className="min-w-0 flex-1 text-start">
      <span
        className="block truncate text-label"
        title={account.name || account.email}
      >
        {account.name || account.email}
      </span>
      <span
        className="block truncate text-caption text-muted-foreground"
        title={account.email}
      >
        {account.email}
      </span>
    </span>
  );
}

const STILL = 'data-disabled:opacity-100';

export interface AccountMenuProps {
  /** Where the menu opens: `below` the avatar, end-aligned, as in a header; or `beside` it, bottom-aligned, as at the foot of a rail. */
  readonly opens?: 'below' | 'beside';
  readonly active: Account;
  readonly accounts: ReadonlyArray<Account>;
  readonly maxAccounts: number;
  /** The action under way: an Account's id, or `all`. */
  readonly busy: string | null;
  /** The Account Switch under way, and whether it has been long enough to show. */
  readonly switching: { readonly id: string; readonly shown: boolean } | null;
  /** Why the last action failed. */
  readonly failed: string | null;
  readonly onSwitch: (id: string) => void;
  readonly onAdd: () => void;
  readonly onSignOut: () => void;
  readonly onSignOutAll: () => void;
  /** Opens the app's settings, from a last row of the menu; with none, there is no such row. */
  readonly onSettings?: () => void;
}

export function AccountMenu({
  opens = 'below',
  active,
  accounts,
  maxAccounts,
  busy,
  switching,
  failed,
  onSwitch,
  onAdd,
  onSignOut,
  onSignOutAll,
  onSettings,
}: AccountMenuProps) {
  const [open, setOpen] = useState(false);
  const full = accounts.length >= maxAccounts;
  const others = accounts.filter((account) => account.id !== active.id);
  const working = busy !== null || switching !== null;
  const disabled = working && switching?.shown !== false;
  const signingOut = busy === active.id && switching === null;

  const wasWorking = useRef(working);
  useEffect(() => {
    if (wasWorking.current && !working && failed === null) setOpen(false);
    wasWorking.current = working;
  }, [working, failed]);

  return (
    <Menu open={open} onOpenChange={setOpen}>
      <MenuTrigger
        aria-label={`Accounts. Signed in as ${active.email}`}
        onPointerDown={answerPress(undefined, () => feedback('press'))}
        className={TARGET}
      >
        <Face account={active} />
      </MenuTrigger>
      <MenuContent
        side={opens === 'below' ? 'bottom' : 'right'}
        align="end"
        sideOffset={6}
        className="w-[min(340px,calc(100vw-24px))] p-0"
      >
        <MenuGroup className="border-b border-border bg-muted/60 px-1 pt-1 pb-2">
          <MenuGroupLabel>Signed in as</MenuGroupLabel>
          <div className="flex items-center gap-3 py-1 ps-3 pe-1 pointer-fine:ps-2">
            <Face account={active} />
            <Who account={active} />
            <MenuItem
              closeOnSelect={false}
              disabled={disabled}
              aria-busy={signingOut ? true : undefined}
              aria-label={`Sign out of ${active.email}`}
              onSelect={() => onSignOut()}
              className={cn('shrink-0 text-muted-foreground', STILL)}
            >
              {signingOut ? (
                <>
                  <Spinner />
                  Signing out…
                </>
              ) : (
                'Sign out'
              )}
            </MenuItem>
          </div>
        </MenuGroup>
        <div className="p-1">
          {others.length > 0 ? (
            <>
              <MenuGroup>
                <MenuGroupLabel>Switch account</MenuGroupLabel>
                {others.map((account) => {
                  const spinning =
                    switching?.shown === true && switching.id === account.id;
                  return (
                    <MenuItem
                      key={account.id}
                      label={account.name || account.email}
                      aria-label={`Switch to ${account.email}`}
                      closeOnSelect={false}
                      disabled={disabled}
                      aria-busy={spinning ? true : undefined}
                      onSelect={() => onSwitch(account.id)}
                      className={cn(
                        'gap-3 py-1.5 pointer-fine:gap-3',
                        STILL,
                        spinning && 'bg-foreground/5',
                      )}
                    >
                      <Face account={account} />
                      <Who account={account} />
                      {spinning ? (
                        <Spinner className="text-muted-foreground" />
                      ) : null}
                    </MenuItem>
                  );
                })}
              </MenuGroup>
              <MenuSeparator />
            </>
          ) : null}
          {full ? (
            <p className="flex min-h-item items-center gap-3 px-3 py-1.5 text-caption text-muted-foreground pointer-fine:px-2">
              <UserPlus aria-hidden="true" className="size-4 shrink-0" />
              This browser holds {maxAccounts} accounts, the most it can. Sign
              out of one to add another.
            </p>
          ) : (
            <MenuItem
              disabled={disabled}
              onSelect={() => onAdd()}
              className={STILL}
            >
              <UserPlus aria-hidden="true" className="text-muted-foreground" />
              Add another account
            </MenuItem>
          )}
          {others.length > 0 ? (
            <MenuItem
              destructive
              closeOnSelect={false}
              disabled={disabled}
              aria-busy={busy === 'all' ? true : undefined}
              onSelect={() => onSignOutAll()}
              className={STILL}
            >
              {busy === 'all' ? <Spinner /> : <LogOut aria-hidden="true" />}
              {busy === 'all'
                ? 'Signing out of all accounts…'
                : 'Sign out of all accounts'}
            </MenuItem>
          ) : null}
          {failed !== null ? (
            <p
              role="alert"
              className="px-3 pt-1 pb-1.5 text-caption text-pretty text-destructive pointer-fine:px-2"
            >
              {failed}
            </p>
          ) : null}
          {onSettings !== undefined ? (
            <>
              <MenuSeparator />
              <MenuItem onSelect={() => onSettings()}>
                <Settings
                  aria-hidden="true"
                  className="text-muted-foreground"
                />
                Settings
              </MenuItem>
            </>
          ) : null}
        </div>
      </MenuContent>
    </Menu>
  );
}

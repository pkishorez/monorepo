import { AccountMenu as Menu } from '@kestack/web-platform/ui/blocks/account-switcher';

const MAX_ACCOUNTS = 5;

interface Person {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  readonly image: string | null;
}

export function AccountMenu({
  opens = 'below',
  active,
  others,
  busy,
  switching,
  failed,
  onSwitch,
  onAdd,
  onSignOut,
  onSignOutAll,
}: {
  readonly opens?: 'below' | 'beside';
  readonly active: Person;
  readonly others: ReadonlyArray<Person>;
  readonly busy: string | null;
  readonly switching: { readonly id: string; readonly shown: boolean } | null;
  readonly failed: string | null;
  readonly onSwitch: (id: string) => void;
  readonly onAdd: () => void;
  readonly onSignOut: () => void;
  readonly onSignOutAll: () => void;
}) {
  return (
    <Menu
      opens={opens}
      active={active}
      accounts={[active, ...others]}
      maxAccounts={MAX_ACCOUNTS}
      busy={busy}
      switching={switching}
      failed={failed}
      onSwitch={onSwitch}
      onAdd={onAdd}
      onSignOut={onSignOut}
      onSignOutAll={onSignOutAll}
    />
  );
}

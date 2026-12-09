import { AccountMenu as Menu } from '@kestack/web-platform/recipes/account-switcher';
import type { Failure, Who } from '../../logic/shared/index.ts';

const MAX_ACCOUNTS = 5;

export function AccountMenu({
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
  readonly active: Who;
  readonly others: ReadonlyArray<Who>;
  readonly busy: string | null;
  readonly switching: { readonly id: string; readonly shown: boolean } | null;
  readonly failed: Failure | null;
  readonly onSwitch: (id: string) => void;
  readonly onAdd: () => void;
  readonly onSignOut: () => void;
  readonly onSignOutAll: () => void;
}) {
  return (
    <Menu
      active={active}
      accounts={[active, ...others]}
      maxAccounts={MAX_ACCOUNTS}
      busy={busy}
      switching={switching}
      failed={failed?.reason ?? null}
      onSwitch={onSwitch}
      onAdd={onAdd}
      onSignOut={onSignOut}
      onSignOutAll={onSignOutAll}
    />
  );
}

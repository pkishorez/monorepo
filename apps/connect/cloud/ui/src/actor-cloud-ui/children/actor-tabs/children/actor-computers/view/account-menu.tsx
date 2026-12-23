import { LogOutIcon } from 'lucide-react';
import { Avatar } from '@kestack/web-platform/ui/components/avatar';
import {
  Menu,
  MenuContent,
  MenuGroup,
  MenuGroupLabel,
  MenuItem,
  MenuTrigger,
} from '@kestack/web-platform/ui/components/menu';

export function AccountMenu({
  account: { name, email },
  onSignOut,
}: {
  readonly account: { readonly name: string; readonly email: string };
  readonly onSignOut: () => void;
}) {
  return (
    <Menu>
      <MenuTrigger
        aria-label={`Account, signed in as ${email}`}
        className="mr-1.5 -ml-1 grid size-11 place-items-center rounded-full outline-none transition-[scale] duration-150 ease-out focus-visible:outline-2 focus-visible:outline-ring motion-safe:active:scale-97"
      >
        <Avatar name={name} />
      </MenuTrigger>
      <MenuContent align="end">
        <MenuGroup>
          <MenuGroupLabel>{email}</MenuGroupLabel>
          <MenuItem onClick={onSignOut}>
            <LogOutIcon aria-hidden /> Sign out
          </MenuItem>
        </MenuGroup>
      </MenuContent>
    </Menu>
  );
}

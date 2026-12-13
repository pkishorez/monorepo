import { BotIcon, FolderIcon, GlobeIcon, KeyRoundIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  DialogActions,
  DialogClose,
} from '@kestack/web-platform/ui/components/dialog';
import { keyTitleOf, type Permissions } from '../../logic/shared/index.ts';
import { type Opening, Sheet } from './sheet.tsx';

const ICON_CLASS = 'size-4 shrink-0 text-muted-foreground';

const linesOf = (
  permissions: Permissions,
): ReadonlyArray<{ readonly icon: ReactNode; readonly line: string }> => [
  ...((permissions.keys ?? []).length > 0
    ? [
        {
          icon: <KeyRoundIcon aria-hidden className={ICON_CLASS} />,
          line: `Uses these keys: ${(permissions.keys ?? []).map(keyTitleOf).join(', ')}`,
        },
      ]
    : []),
  ...(permissions.agents === true
    ? [
        {
          icon: <BotIcon aria-hidden className={ICON_CLASS} />,
          line: 'Runs AI agents on this Computer',
        },
      ]
    : []),
  ...(permissions.files === true
    ? [
        {
          icon: <FolderIcon aria-hidden className={ICON_CLASS} />,
          line: 'Reads and writes files',
        },
      ]
    : []),
  ...(permissions.network === true
    ? [
        {
          icon: <GlobeIcon aria-hidden className={ICON_CLASS} />,
          line: 'Uses the network',
        },
      ]
    : []),
];

export function PermissionList({
  permissions,
}: {
  readonly permissions: Permissions;
}) {
  return (
    <ul className="flex flex-col gap-2.5">
      {linesOf(permissions).map(({ icon, line }) => (
        <li key={line} className="flex items-center gap-3 text-body">
          {icon}
          <span className="min-w-0 text-pretty">{line}</span>
        </li>
      ))}
    </ul>
  );
}

export function PermissionsSheet({
  opened,
  title,
  description,
  permissions,
  action,
  onConfirm,
}: {
  readonly opened: Opening;
  readonly title: string;
  readonly description: string;
  readonly permissions: Permissions;
  readonly action: string;
  readonly onConfirm: () => void;
}) {
  return (
    <Sheet opened={opened} title={title} description={description}>
      <div className="py-2">
        <PermissionList permissions={permissions} />
      </div>
      <DialogActions>
        <DialogClose render={<Button variant="secondary" />}>
          Cancel
        </DialogClose>
        <DialogClose render={<Button />} onClick={onConfirm}>
          {action}
        </DialogClose>
      </DialogActions>
    </Sheet>
  );
}

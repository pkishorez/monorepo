import { EllipsisIcon } from 'lucide-react';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuTrigger,
} from '@kestack/web-platform/ui/components/menu';
import type { Change } from '../../../logic/shared/index.ts';
import type { ComputerRow } from '../logic/shared/index.ts';
import { ConfirmSheet, useOpened } from '../../../view/shared/index.ts';
import { RenameDialog } from './rename-dialog.tsx';

export function ComputerMenu({
  computer,
  flush = false,
  onChange,
}: {
  readonly computer: ComputerRow;
  readonly flush?: boolean;
  readonly onChange: (change: Change) => void;
}) {
  const renaming = useOpened();
  const removing = useOpened();
  return (
    <>
      <Menu>
        <MenuTrigger
          render={
            <Button
              variant="ghost"
              size="icon"
              {...(flush ? { flush: 'end' as const } : {})}
            />
          }
          aria-label={`More for ${computer.name}`}
        >
          <EllipsisIcon aria-hidden />
        </MenuTrigger>
        <MenuContent side="bottom" align="end" className="w-52">
          <MenuItem
            disabled={computer.renaming}
            onClick={() => renaming.onOpenChange(true)}
          >
            Rename…
          </MenuItem>
          <MenuItem destructive onClick={() => removing.onOpenChange(true)}>
            Remove from Connect…
          </MenuItem>
        </MenuContent>
      </Menu>
      <RenameDialog
        key={renaming.round}
        opened={renaming}
        name={computer.name}
        reported={computer.reported}
        onRename={(displayName) =>
          onChange({ _tag: 'Rename', computer: computer.id, displayName })
        }
      />
      <ConfirmSheet
        opened={removing}
        title={`Remove ${computer.name}?`}
        description="Cloud forgets this Computer. Its apps and their data stay on it. Run the connect command on it again to bring it back."
        action="Remove"
        onConfirm={() =>
          onChange({ _tag: 'RemoveComputer', computer: computer.id })
        }
      />
    </>
  );
}

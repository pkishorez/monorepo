import { ArchiveIcon, EllipsisIcon } from 'lucide-react';
import { HeaderActions } from '@kestack/web-platform/ui/blocks/header';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuTrigger,
} from '@kestack/web-platform/ui/components/menu';

export function ListActions({
  archived,
  finished,
  onOpenArchive,
  onArchiveFinished,
}: {
  readonly archived: number;
  readonly finished: number;
  readonly onOpenArchive: () => void;
  readonly onArchiveFinished: () => void;
}) {
  return (
    <HeaderActions>
      {archived > 0 && (
        <Button
          variant="quiet"
          size="sm"
          aria-label={`Archived, ${archived}`}
          onClick={onOpenArchive}
        >
          <ArchiveIcon aria-hidden /> Archived
          <span className="text-muted-foreground tabular-nums">{archived}</span>
        </Button>
      )}
      {finished > 0 && (
        <Menu>
          <MenuTrigger
            render={
              <Button
                variant="ghost"
                size="icon"
                aria-label="More for your chats"
              />
            }
          >
            <EllipsisIcon aria-hidden />
          </MenuTrigger>
          <MenuContent align="end">
            <MenuItem onClick={onArchiveFinished}>
              <ArchiveIcon aria-hidden />
              {finished === 1
                ? 'Archive 1 finished chat'
                : `Archive ${finished} finished chats`}
            </MenuItem>
          </MenuContent>
        </Menu>
      )}
    </HeaderActions>
  );
}

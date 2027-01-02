import { ArchiveIcon, PencilIcon } from 'lucide-react';
import { MenuItem } from '@kestack/web-platform/ui/components/menu';

export function ChatActions({
  isOff,
  onRename,
  onArchive,
}: {
  readonly isOff: boolean;
  readonly onRename: () => void;
  readonly onArchive: () => void;
}) {
  return (
    <>
      <MenuItem disabled={isOff} onClick={onRename}>
        <PencilIcon aria-hidden /> Rename
      </MenuItem>
      <MenuItem disabled={isOff} onClick={onArchive}>
        <ArchiveIcon aria-hidden /> Archive
      </MenuItem>
    </>
  );
}

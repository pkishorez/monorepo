import { PencilIcon, Trash2Icon } from 'lucide-react';
import { MenuItem } from '@kestack/web-platform/ui/components/menu';

export function ChatActions({
  isOff,
  onRename,
  onRemove,
}: {
  readonly isOff: boolean;
  readonly onRename: () => void;
  readonly onRemove: () => void;
}) {
  return (
    <>
      <MenuItem disabled={isOff} onClick={onRename}>
        <PencilIcon aria-hidden /> Rename
      </MenuItem>
      <MenuItem destructive disabled={isOff} onClick={onRemove}>
        <Trash2Icon aria-hidden /> Remove
      </MenuItem>
    </>
  );
}

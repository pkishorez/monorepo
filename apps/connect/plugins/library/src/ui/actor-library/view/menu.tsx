import {
  CheckIcon,
  EllipsisIcon,
  FolderIcon,
  GlobeIcon,
  HardDriveDownloadIcon,
  ListPlusIcon,
  RotateCwIcon,
  SmartphoneIcon,
  Trash2Icon,
} from 'lucide-react';
import { useState } from 'react';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from '@kestack/web-platform/ui/components/dialog';
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
} from '@kestack/web-platform/ui/components/menu';
import { isWritable, type Shown } from '../logic/shared/index.ts';
import { FolderChips } from './chips.tsx';
import type { Self } from './props.ts';
import { openProps } from './shared/index.ts';

function FolderDialog({
  self,
  item,
  open,
  onClose,
}: {
  readonly self: Self;
  readonly item: Shown;
  readonly open: boolean;
  readonly onClose: () => void;
}) {
  return (
    <Dialog
      phone="top"
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <DialogContent>
        <DialogTitle>Move to a folder</DialogTitle>
        <FolderChips
          self={self}
          value={item.folder}
          onPick={(folder) => {
            onClose();
            self.send({
              _tag: 'Moved',
              computer: item.computer,
              id: item.id,
              folder,
            });
          }}
        />
      </DialogContent>
    </Dialog>
  );
}

const keptText = ({ copy, trimmedCopy }: Shown) => {
  const here = trimmedCopy ?? copy;
  return here === null
    ? null
    : here.state === 'kept'
      ? 'Remove from this device'
      : 'Stop keeping on this device';
};

export function ItemMenu({
  self,
  item,
  quiet = true,
}: {
  readonly self: Self;
  readonly item: Shown;
  readonly quiet?: boolean;
}) {
  const [moving, setMoving] = useState(false);
  const where = { computer: item.computer, id: item.id };
  const locked = !isWritable(item);
  const kept = keptText(item);
  const { send } = self;
  return (
    <>
      <Menu>
        <MenuTrigger
          render={
            <Button
              variant={quiet ? 'quiet' : 'ghost'}
              size={quiet ? 'icon-sm' : 'icon'}
              aria-label={`More for “${item.title}”`}
            />
          }
        >
          <EllipsisIcon aria-hidden />
        </MenuTrigger>
        <MenuContent align="end">
          {item.next ? (
            <MenuItem
              disabled={locked}
              onClick={() => send({ _tag: 'Finished', ...where })}
            >
              <CheckIcon aria-hidden /> Done
            </MenuItem>
          ) : (
            <>
              <MenuItem
                disabled={locked}
                onClick={() => send({ _tag: 'NextPicked', ...where })}
              >
                <ListPlusIcon aria-hidden /> Put in Up next
              </MenuItem>
              <MenuItem disabled={locked} onClick={() => setMoving(true)}>
                <FolderIcon aria-hidden /> Move to a folder
              </MenuItem>
            </>
          )}
          <MenuItem render={<a {...openProps(item.url)} />}>
            <GlobeIcon aria-hidden /> Open the web page
          </MenuItem>
          {item.kind === 'video' &&
            item.state === 'ready' &&
            (kept === null ? (
              <MenuItem
                disabled={locked}
                onClick={() => send({ _tag: 'KeepAsked', ...where })}
              >
                <HardDriveDownloadIcon aria-hidden /> Keep on this device
              </MenuItem>
            ) : (
              <MenuItem
                onClick={() => send({ _tag: 'CopiesRemoved', ...where })}
              >
                <SmartphoneIcon aria-hidden /> {kept}
              </MenuItem>
            ))}
          {item.kind === 'bookmark' && item.state !== 'queued' && (
            <MenuItem
              disabled={locked}
              onClick={() => send({ _tag: 'RetryAsked', ...where })}
            >
              <RotateCwIcon aria-hidden /> Sum it up again
            </MenuItem>
          )}
          <MenuSeparator />
          <MenuItem
            destructive
            disabled={locked}
            onClick={() => send({ _tag: 'RemoveAsked', ...where })}
          >
            <Trash2Icon aria-hidden /> Delete
          </MenuItem>
        </MenuContent>
      </Menu>
      <FolderDialog
        self={self}
        item={item}
        open={moving}
        onClose={() => setMoving(false)}
      />
    </>
  );
}

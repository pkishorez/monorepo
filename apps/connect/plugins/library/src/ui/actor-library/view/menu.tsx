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
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
} from '@kestack/web-platform/ui/components/menu';
import { isWritable, type Shown } from '../logic/shared/index.ts';
import type { Self } from './props.ts';
import { openProps } from './shared/index.ts';

const keptText = ({ copy, trimmedCopy }: Shown) => {
  const here = trimmedCopy ?? copy;
  return here === null
    ? null
    : here.state === 'kept'
      ? 'Remove from this device'
      : 'Stop keeping on this device';
};

type ItemProps = { readonly self: Self; readonly item: Shown };

export function ItemActions({ self: { send }, item }: ItemProps) {
  const where = { computer: item.computer, id: item.id };
  const locked = !isWritable(item);
  const kept = keptText(item);
  return (
    <>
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
          <MenuItem
            disabled={locked}
            onClick={() => send({ _tag: 'MoveOpened', ...where })}
          >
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
          <MenuItem onClick={() => send({ _tag: 'CopiesRemoved', ...where })}>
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
    </>
  );
}

export function More({
  item,
  quiet = false,
}: {
  readonly item: Shown;
  readonly quiet?: boolean;
}) {
  return (
    <MenuTrigger
      render={
        <Button
          variant={quiet ? 'quiet' : 'ghost'}
          size="icon"
          aria-label={`More for “${item.title}”`}
        />
      }
    >
      <EllipsisIcon aria-hidden />
    </MenuTrigger>
  );
}

export function ItemMenu(props: ItemProps) {
  return (
    <Menu>
      <More item={props.item} />
      <MenuContent align="end">
        <ItemActions {...props} />
      </MenuContent>
    </Menu>
  );
}

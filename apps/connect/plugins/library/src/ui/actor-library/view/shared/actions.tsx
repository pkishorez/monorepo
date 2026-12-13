import {
  CheckIcon,
  EllipsisIcon,
  FolderIcon,
  GlobeIcon,
  HardDriveDownloadIcon,
  ListPlusIcon,
  RotateCwIcon,
  SlidersHorizontalIcon,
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
import { NotSaved } from '@kestack/connect-plugin/ui';
import type { Version } from '../../../../actions.ts';
import {
  type Ask,
  coversOf,
  isOnlyNotes,
  isShort,
  isWritable,
  type Shown,
  type Unsaved,
} from '../../logic/shared/index.ts';
import { clock, megabytes } from './format.ts';
import { openProps } from './web.ts';

const sized = (...parts: ReadonlyArray<string | null>) =>
  parts.filter((part) => part !== null).join(' · ');

const bytes = (size: number | null | undefined) =>
  size == null ? null : megabytes(size);

const long = (seconds: number | null | undefined) =>
  seconds == null ? null : clock(seconds);

const notesOf = ({ kind, want }: Shown) =>
  kind === 'video'
    ? 'The summary and transcript'
    : want === 'summary'
      ? 'The summary'
      : 'The text and summary';

const keptOf = (item: Shown) => {
  const { trimmedCopy, copy } = item;
  if (trimmedCopy !== null)
    return sized('The short version', bytes(trimmedCopy.size));
  return copy === null
    ? notesOf(item)
    : sized('The full video', bytes(copy.size));
};

interface ItemProps {
  readonly item: Shown;
  readonly onAsk: (ask: Ask) => void;
}

interface Offer {
  readonly version: Version | null;
  readonly title: string;
  readonly text: string;
}

const offersOf = (item: Shown): ReadonlyArray<Offer> => {
  const { edit, duration, size, fileUrl } = item;
  if (item.state !== 'ready') return [];
  if (isOnlyNotes(item))
    return item.kind === 'bookmark' || edit?.state === 'ready'
      ? [
          {
            version: null,
            title: 'Keep on this device',
            text: notesOf(item),
          },
        ]
      : [];
  const short: ReadonlyArray<Offer> = isShort(item)
    ? [
        {
          version: 'trimmed',
          title: 'Keep the short version',
          text: sized(long(edit?.length), bytes(edit?.size), 'on this device'),
        },
      ]
    : [];
  const full: ReadonlyArray<Offer> =
    fileUrl === null
      ? []
      : [
          {
            version: 'original',
            title:
              short.length > 0 ? 'Keep the full video' : 'Keep on this device',
            text: sized(
              long(duration),
              bytes(size),
              short.length > 0 ? 'on this device' : null,
            ),
          },
        ];
  return [...short, ...full];
};

function TwoLines({
  title,
  text,
}: {
  readonly title: string;
  readonly text: string;
}) {
  return (
    <span className="flex min-w-0 flex-col py-1">
      <span>{title}</span>
      <span className="text-caption text-muted-foreground tabular-nums">
        {text}
      </span>
    </span>
  );
}

function Offline({ item, onAsk }: ItemProps) {
  const here = coversOf(item);
  const full = here !== null && (here !== item.notesCopy || isOnlyNotes(item));
  return (
    <>
      {(full ? [] : offersOf(item)).map(({ version, title, text }) => (
        <MenuItem
          key={version ?? 'notes'}
          disabled={!isWritable(item)}
          onClick={() => onAsk({ _tag: 'KeepAsked', version })}
        >
          <HardDriveDownloadIcon aria-hidden />
          <TwoLines title={title} text={text} />
        </MenuItem>
      ))}
      {here !== null && (
        <MenuItem onClick={() => onAsk({ _tag: 'CopiesRemoved' })}>
          <SmartphoneIcon aria-hidden />
          <TwoLines
            title={
              here.state === 'kept'
                ? 'Remove from this device'
                : 'Stop keeping on this device'
            }
            text={keptOf(item)}
          />
        </MenuItem>
      )}
    </>
  );
}

export function ItemActions({ item, onAsk }: ItemProps) {
  const locked = !isWritable(item);
  return (
    <>
      {item.next ? (
        <MenuItem disabled={locked} onClick={() => onAsk({ _tag: 'Finished' })}>
          <CheckIcon aria-hidden /> Done
        </MenuItem>
      ) : (
        <>
          <MenuItem
            disabled={locked}
            onClick={() => onAsk({ _tag: 'NextPicked' })}
          >
            <ListPlusIcon aria-hidden /> Put in Up next
          </MenuItem>
          <MenuItem
            disabled={locked}
            onClick={() => onAsk({ _tag: 'MoveOpened' })}
          >
            <FolderIcon aria-hidden /> Move to a folder
          </MenuItem>
        </>
      )}
      <MenuItem render={<a {...openProps(item.url)} />}>
        <GlobeIcon aria-hidden /> Open the web page
      </MenuItem>
      <Offline item={item} onAsk={onAsk} />
      <MenuItem
        disabled={locked}
        onClick={() => onAsk({ _tag: 'ChoosingOpened' })}
      >
        <SlidersHorizontalIcon aria-hidden /> Change what’s kept
      </MenuItem>
      {item.kind === 'bookmark' && item.state !== 'queued' && (
        <MenuItem
          disabled={locked}
          onClick={() => onAsk({ _tag: 'RetryAsked' })}
        >
          <RotateCwIcon aria-hidden /> Read it again
        </MenuItem>
      )}
      <MenuSeparator />
      <MenuItem
        destructive
        disabled={locked}
        onClick={() => onAsk({ _tag: 'RemoveAsked' })}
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

const SAYS: Readonly<Record<Unsaved['change']['_tag'], string>> = {
  Save: 'Not saved',
  Move: 'Not moved',
  Rename: 'Not renamed',
  Again: 'Not tried again',
  Remove: 'Not deleted',
  Want: 'Not changed',
  Trim: 'Not cut again',
  Untrim: 'Not stopped',
  Keep: 'Not kept on this device',
};

export function Trouble({ item, onAsk }: ItemProps) {
  const { unsaved } = item;
  if (unsaved === null) return null;
  const { change, why } = unsaved;
  return (
    <NotSaved
      text={why === null ? SAYS[change._tag] : `${SAYS[change._tag]}: ${why}`}
      about={item.title}
      online={item.online}
      onRetry={() => onAsk({ _tag: 'ChangeRetried' })}
    />
  );
}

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
import type { Version } from '../../../actions.ts';
import {
  coversOf,
  isOnlyNotes,
  isShort,
  isWritable,
  type Shown,
} from '../logic/shared/index.ts';
import type { Self } from './props.ts';
import { clock, megabytes, openProps } from './shared/index.ts';

type Where = { readonly computer: string; readonly id: string };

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
  readonly self: Self;
  readonly item: Shown;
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

function Offline({
  self: { send },
  item,
  where,
}: ItemProps & { readonly where: Where }) {
  const here = coversOf(item);
  const full = here !== null && (here !== item.notesCopy || isOnlyNotes(item));
  return (
    <>
      {(full ? [] : offersOf(item)).map(({ version, title, text }) => (
        <MenuItem
          key={version ?? 'notes'}
          disabled={!isWritable(item)}
          onClick={() => send({ _tag: 'KeepAsked', ...where, version })}
        >
          <HardDriveDownloadIcon aria-hidden />
          <TwoLines title={title} text={text} />
        </MenuItem>
      ))}
      {here !== null && (
        <MenuItem onClick={() => send({ _tag: 'CopiesRemoved', ...where })}>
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

export function ItemActions({ self, item }: ItemProps) {
  const { send } = self;
  const where = { computer: item.computer, id: item.id };
  const locked = !isWritable(item);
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
      <Offline self={self} item={item} where={where} />
      <MenuItem
        disabled={locked}
        onClick={() =>
          send({
            _tag: 'ChoosingOpened',
            computer: item.computer,
            url: item.url,
          })
        }
      >
        <SlidersHorizontalIcon aria-hidden /> Change what’s kept
      </MenuItem>
      {item.kind === 'bookmark' && item.state !== 'queued' && (
        <MenuItem
          disabled={locked}
          onClick={() => send({ _tag: 'RetryAsked', ...where })}
        >
          <RotateCwIcon aria-hidden /> Read it again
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

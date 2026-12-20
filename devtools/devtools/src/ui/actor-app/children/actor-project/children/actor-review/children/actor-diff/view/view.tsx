import {
  ChevronLeftIcon,
  ChevronRightIcon,
  FolderIcon,
  XIcon,
} from 'lucide-react';
import { useShortcut } from '@kestack/web-platform/ui/blocks/page';
import { StackBack } from '@kestack/web-platform/ui/blocks/stack';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Kbd } from '@kestack/web-platform/ui/components/kbd';
import { useLarge } from '@kestack/web-platform/ui/foundations';
import { cn } from '@kestack/web-platform/ui/foundations';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Lines } from '../../../../../../../view/shared/index.js';
import { COLOUR, Since } from '../../../view/shared/index.js';
import type { DiffShape } from '../shape.js';
import {
  fileIn,
  readyOf,
  folderIn,
  hasNextIn,
  hasPreviousIn,
  openIn,
  pathsIn,
  splitOf,
  statesIn,
} from '../shared/index.js';
import { Patch } from './patch.js';
import { Sections } from './sections.js';

type Self = ViewPropsOf<typeof DiffShape>;

export function Body(self: Self) {
  const { root, props, send } = self;
  const large = useLarge();
  useShortcut('v', () => send({ _tag: 'ViewedNext' }));
  useShortcut('j', () => send({ _tag: 'NextAsked' }));
  useShortcut('k', () => send({ _tag: 'PreviousAsked' }));
  return (
    <div
      {...root}
      className="flex min-h-0 flex-1 flex-col overflow-x-hidden overflow-y-auto overscroll-contain"
    >
      <div className="sticky top-0 z-20 flex h-12 shrink-0 items-center gap-2 border-b-(length:--hairline) border-border bg-background pr-2 pl-1 md:pl-3">
        {!large && <StackBack label="Back to the files" />}
        {props.kind === 'file' ? (
          <FileHead {...self} />
        ) : (
          <FolderHead {...self} />
        )}
        {large && (
          <Button
            variant="ghost"
            size="icon"
            aria-label="Close the diff"
            onClick={() => send({ _tag: 'Closed' })}
          >
            <XIcon aria-hidden />
          </Button>
        )}
      </div>
      <div className="min-w-0 flex-1">
        {props.kind === 'file' ? (
          <Patch {...self} path={props.path} />
        ) : (
          <Sections {...self} />
        )}
      </div>
      <Foot {...self} large={large} />
    </div>
  );
}

function FileHead(self: Self) {
  const { props, send } = self;
  const file = fileIn(self, props.path);
  const state = statesIn(self).get(props.path) ?? null;
  const reviewed = state === 'reviewed';
  const { folder, name } = splitOf(props.path);
  return (
    <>
      <span
        title={props.path}
        className={cn(
          'flex min-w-0 flex-1 text-label',
          COLOUR[file?.status ?? 'unchanged'],
        )}
      >
        <span className="truncate text-muted-foreground no-underline">
          {folder}
        </span>
        <span className="shrink-0">{name}</span>
      </span>
      <span className="max-sm:hidden">
        <Since state={state} long />
      </span>
      {file !== undefined && (
        <Lines added={file.added} removed={file.removed} />
      )}
      <Button
        size="sm"
        variant={reviewed && !readyOf(self) ? 'primary' : 'secondary'}
        aria-pressed={reviewed}
        className="w-24 justify-center"
        onClick={() =>
          send({ _tag: 'Marked', paths: [props.path], reviewed: !reviewed })
        }
      >
        <span aria-hidden className="w-3">
          {reviewed && '✓'}
        </span>
        Viewed
      </Button>
    </>
  );
}

function FolderHead(self: Self) {
  const folder = folderIn(self);
  const states = statesIn(self);
  const paths = pathsIn(self);
  const done = paths.filter((path) => states.get(path) === 'reviewed').length;
  return (
    <>
      <FolderIcon
        aria-hidden
        className="size-4 shrink-0 text-muted-foreground"
      />
      <span
        title={self.props.path}
        className={cn(
          'min-w-0 truncate text-label',
          COLOUR[folder?.colour ?? 'unchanged'],
        )}
      >
        {folder?.name ?? self.props.path}
      </span>
      <span className="shrink-0 text-caption text-muted-foreground tabular-nums">
        {done} of {paths.length}
      </span>
      <span className="flex-1" />
      {folder !== undefined && (
        <Lines added={folder.added} removed={folder.removed} />
      )}
    </>
  );
}

function Foot(self: Self & { readonly large: boolean }) {
  const { send, large } = self;
  const open = openIn(self);
  const next = hasNextIn(self);
  return (
    <div className="sticky bottom-0 z-20 box-content flex h-12 shrink-0 items-center gap-2 border-t-(length:--hairline) border-border bg-background px-3 pb-[env(safe-area-inset-bottom)]">
      {large && (
        <span className="flex items-center gap-1 text-caption text-muted-foreground">
          <Kbd>j</Kbd>
          <Kbd>k</Kbd>
          <span className="mr-2">file</span>
          <Kbd>v</Kbd>
          <span>viewed, next</span>
        </span>
      )}
      <span className="flex-1" />
      <Button
        variant="quiet"
        disabled={!hasPreviousIn(self)}
        aria-label="Previous"
        onClick={() => send({ _tag: 'PreviousAsked' })}
      >
        <ChevronLeftIcon aria-hidden />
        {large && 'Previous'}
      </Button>
      <Button
        variant={readyOf(self) ? 'secondary' : 'primary'}
        disabled={open === null}
        className={cn('w-36 justify-center', !large && 'flex-1')}
        onClick={() => send({ _tag: 'ViewedNext' })}
      >
        {next ? 'Viewed, next' : 'Viewed'}
        <ChevronRightIcon aria-hidden className={cn(!next && 'invisible')} />
      </Button>
    </div>
  );
}

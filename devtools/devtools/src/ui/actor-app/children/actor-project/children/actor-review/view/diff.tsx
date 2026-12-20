import {
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { StackBack } from '@kestack/web-platform/ui/blocks/stack';
import { Diff } from '@kestack/web-platform/ui/blocks/code';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Checkbox } from '@kestack/web-platform/ui/components/checkbox';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import { cn } from '@kestack/web-platform/ui/foundations';
import { Lines } from '../../../../../view/shared/index.js';
import {
  checkOf,
  doneOf,
  nextFolderOf,
  nextOf,
  openedFileOf,
  openedFolderOf,
  patchesIn,
  previousFolderOf,
  previousOf,
  progressIn,
  readOf,
  sectionsOf,
} from '../shared/index.js';
import type { FolderRow } from '../shared/index.js';
import type { Self } from './self.js';
import { CHECK } from './styles.js';
import { Tag } from './tag.js';

const languageOf = (path: string) => path.split('.').at(-1);

export function DiffScreen(self: Self) {
  const folder = openedFolderOf(self);
  return folder === undefined ? (
    <FileDiff {...self} />
  ) : (
    <FolderDiff {...self} folder={folder} />
  );
}

function Frame({
  head,
  foot,
  children,
}: {
  readonly head: ReactNode;
  readonly foot: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex min-h-14 shrink-0 items-center gap-2 border-b-(length:--hairline) border-border px-2">
        <StackBack label="Back to the files" />
        {head}
      </div>
      <div className="min-h-0 flex-1 overflow-auto overscroll-contain">
        {children}
      </div>
      <div className="flex shrink-0 items-center justify-between gap-2 border-t-(length:--hairline) border-border px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        {foot}
      </div>
    </div>
  );
}

function Foot({
  previous,
  next,
  done,
  onPrevious,
  onNext,
}: {
  readonly previous: boolean;
  readonly next: string;
  readonly done: boolean;
  readonly onPrevious: () => void;
  readonly onNext: () => void;
}) {
  return (
    <>
      <Button variant="quiet" disabled={!previous} onClick={onPrevious}>
        <ChevronLeftIcon aria-hidden />
        Previous
      </Button>
      <Button disabled={done} onClick={onNext}>
        {next}
        <ChevronRightIcon aria-hidden />
      </Button>
    </>
  );
}

function FileDiff(self: Self) {
  const { model, send } = self;
  const path = model.opened ?? '';
  const file = openedFileOf(self);
  const reviewed = progressIn(self).states.get(path) === 'reviewed';
  const parts = path.split('/');
  const name = parts.pop() ?? path;
  const next = nextOf(self);
  return (
    <Frame
      head={
        <>
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="truncate font-mono text-label">{name}</span>
            <span className="truncate font-mono text-caption text-muted-foreground">
              {parts.join('/')}
            </span>
          </div>
          {file !== undefined && (
            <Lines added={file.added} removed={file.removed} />
          )}
          <label className="flex min-h-11 items-center gap-2 px-2 text-label">
            <Checkbox
              checked={reviewed}
              onCheckedChange={(checked) =>
                send({
                  _tag: 'Marked',
                  paths: [path],
                  reviewed: checked === true,
                })
              }
            />
            Reviewed
          </label>
        </>
      }
      foot={
        <Foot
          previous={previousOf(self) !== null}
          next={next === null ? 'Reviewed' : 'Reviewed, next'}
          done={reviewed && next === null}
          onPrevious={() => send({ _tag: 'PreviousAsked' })}
          onNext={() => send({ _tag: 'ReviewedNext' })}
        />
      }
    >
      <Patches {...self}>
        {(patches) => <Patch patch={patches.get(path) ?? ''} path={path} />}
      </Patches>
    </Frame>
  );
}

function FolderDiff(self: Self & { readonly folder: FolderRow }) {
  const { send, folder } = self;
  const check = checkOf(folder);
  const next = nextFolderOf(self);
  return (
    <Frame
      head={
        <>
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="truncate font-mono text-label">
              {folder.folder.name}/
            </span>
            <span className="text-caption text-muted-foreground tabular-nums">
              {doneOf(folder)}
            </span>
          </div>
          <Lines added={folder.added} removed={folder.removed} />
          <label className="flex min-h-11 items-center gap-2 px-2 text-label">
            <Checkbox
              checked={check === 'some' ? 'indeterminate' : check === 'all'}
              onCheckedChange={() =>
                send({
                  _tag: 'Marked',
                  paths: folder.paths,
                  reviewed: check !== 'all',
                })
              }
            />
            Reviewed
          </label>
        </>
      }
      foot={
        <Foot
          previous={previousFolderOf(self) !== null}
          next={next === null ? 'Reviewed' : 'Reviewed, next'}
          done={check === 'all' && next === null}
          onPrevious={() => send({ _tag: 'PreviousAsked' })}
          onNext={() => send({ _tag: 'ReviewedNext' })}
        />
      }
    >
      <Patches {...self}>
        {(patches) =>
          sectionsOf(self).map((section) => (
            <Section
              key={section.file.path}
              {...section}
              patch={patches.get(section.file.path) ?? ''}
              onToggle={() =>
                send({ _tag: 'SectionToggled', path: section.file.path })
              }
              onMarked={(reviewed) =>
                send({
                  _tag: 'Marked',
                  paths: [section.file.path],
                  reviewed,
                })
              }
            />
          ))
        }
      </Patches>
    </Frame>
  );
}

const folderOfPath = (path: string) => path.slice(0, path.lastIndexOf('/') + 1);

const nameOfPath = (path: string) => path.slice(path.lastIndexOf('/') + 1);

function Section({
  file,
  state,
  open,
  relative,
  patch,
  onToggle,
  onMarked,
}: ReturnType<typeof sectionsOf>[number] & {
  readonly patch: string;
  readonly onToggle: () => void;
  readonly onMarked: (reviewed: boolean) => void;
}) {
  return (
    <section aria-label={relative}>
      <div className="sticky top-0 z-10 flex min-h-11 items-center gap-2 border-b-(length:--hairline) border-border bg-background pr-3 pl-2">
        <button
          type="button"
          aria-expanded={open}
          onClick={onToggle}
          className="-my-px flex min-h-11 min-w-0 flex-1 items-center gap-1.5 rounded-control px-1 text-left outline-none transition-colors duration-150 ease-out hover:bg-foreground/5 focus-visible:outline-2 focus-visible:outline-ring"
        >
          {open ? (
            <ChevronDownIcon aria-hidden className="size-4 shrink-0" />
          ) : (
            <ChevronRightIcon aria-hidden className="size-4 shrink-0" />
          )}
          <span className="flex min-w-0 flex-col">
            <span
              className={cn(
                'flex min-w-0 font-mono text-label',
                file.status === 'deleted' && 'line-through',
              )}
            >
              <span className="truncate text-muted-foreground">
                {folderOfPath(relative)}
              </span>
              <span className="shrink-0">{nameOfPath(relative)}</span>
            </span>
            <Tag state={state} />
          </span>
        </button>
        <Lines added={file.added} removed={file.removed} />
        <Checkbox
          className={CHECK}
          aria-label={`Reviewed ${file.path}`}
          checked={state === 'reviewed'}
          onCheckedChange={(checked) => onMarked(checked === true)}
        />
      </div>
      {open && <Patch patch={patch} path={file.path} />}
    </section>
  );
}

function Patches(
  self: Self & {
    readonly children: (patches: ReadonlyMap<string, string>) => ReactNode;
  },
) {
  const read = readOf(self, 'patch');
  if (read._tag === 'Pending')
    return (
      <div aria-busy className="flex flex-col gap-2 p-4">
        {[0, 1, 2, 3, 4].map((key) => (
          <Skeleton key={key} className="h-4 w-full" />
        ))}
      </div>
    );
  if (read._tag === 'Failure' && read.value === null)
    return (
      <p className="p-4 text-caption text-destructive">{read.error.message}</p>
    );
  return <>{self.children(patchesIn(self))}</>;
}

function Patch({
  patch,
  path,
}: {
  readonly patch: string;
  readonly path: string;
}) {
  if (patch === '')
    return (
      <p className="p-4 text-caption text-muted-foreground">
        No lines changed: the file was renamed, or its mode changed.
      </p>
    );
  return <Diff patch={patch} language={languageOf(path)} />;
}

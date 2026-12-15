import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import {
  List,
  ListChevron,
  ListItem,
  ListText,
  ListTitle,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Dialog,
  DialogBar,
  DialogContent,
  DialogTitle,
} from '@kestack/web-platform/ui/components/dialog';
import {
  Input,
  InputClear,
  InputGroup,
} from '@kestack/web-platform/ui/components/input';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import { ChevronLeftIcon, FolderIcon, FolderSymlinkIcon } from 'lucide-react';

import {
  absolute,
  foldersShown,
  isWaiting,
  tilde,
  type FolderPickerShape,
} from '../logic/shared/index.js';

export function Body({
  root,
  model,
  send,
}: ViewPropsOf<typeof FolderPickerShape>) {
  const { home, segments, listing, problem } = model;
  const here = home === null ? null : absolute(home, segments);
  return (
    <Dialog
      open
      phone="top"
      onOpenChange={(open) => {
        if (!open) send({ _tag: 'Dismissed' });
      }}
    >
      <DialogContent>
        <div {...root} className="flex flex-col gap-3">
          <DialogBar>
            {segments.length === 0 ? null : (
              <Button
                size="icon"
                variant="ghost"
                aria-label="Up one folder"
                className="-ml-2"
                onClick={() => send({ _tag: 'WentUp' })}
              >
                <ChevronLeftIcon className="size-5!" />
              </Button>
            )}
            <div className="min-w-0 flex-1">
              <DialogTitle>{segments.at(-1) ?? 'Open a folder'}</DialogTitle>
              <p className="truncate text-caption text-muted-foreground">
                {here === null ? 'Your home folder' : tilde(here, home)}
              </p>
            </div>
            <Button
              variant={listing?.kind == null ? 'secondary' : 'primary'}
              disabled={
                here === null || segments.length === 0 || model.adding !== null
              }
              onClick={() => send({ _tag: 'Chose' })}
            >
              {model.adding === null ? 'Open' : 'Opening…'}
            </Button>
          </DialogBar>
          <InputGroup>
            <Input
              aria-label="Search folders, or type a path"
              placeholder="Search, or type a path"
              value={model.query}
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              onChange={(event) =>
                send({ _tag: 'Typed', query: event.target.value })
              }
            />
            <InputClear onClick={() => send({ _tag: 'Typed', query: '' })} />
          </InputGroup>
          {problem === null ? null : (
            <p role="alert" className="text-body text-pretty text-destructive">
              {problem}
            </p>
          )}
          <Folders
            model={model}
            onEnter={(name) => send({ _tag: 'Entered', name })}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Folders({
  model,
  onEnter,
}: {
  readonly model: ViewPropsOf<typeof FolderPickerShape>['model'];
  readonly onEnter: (name: string) => void;
}) {
  const folders = foldersShown(model);
  const waiting = isWaiting(model);
  const problem = waiting ? null : (model.listing?.problem ?? null);
  if (problem !== null)
    return (
      <p role="alert" className="py-8 text-center text-body text-destructive">
        {problem}
      </p>
    );
  if (folders.length === 0)
    return waiting ? (
      <div role="status" aria-label="Reading the folder" className="h-64 pt-1">
        {['w-24', 'w-32', 'w-20', 'w-28'].map((width) => (
          <div key={width} className="flex h-11 items-center gap-3">
            <Skeleton className="size-4 rounded-sm" />
            <Skeleton className={`h-2.5 rounded-full ${width}`} />
          </div>
        ))}
      </div>
    ) : (
      <p className="py-8 text-center text-body text-pretty text-muted-foreground">
        {model.query.trim() === ''
          ? 'No folders here. Open this one, or go back.'
          : `No folder matches “${model.query.trim()}”. Start with a dot to find hidden ones.`}
      </p>
    );
  return (
    <div className="h-72 overflow-y-auto overscroll-contain px-4 -mx-4">
      <List aria-label="Folders">
        {folders.map(({ name, kind, link }) => {
          const Icon = link ? FolderSymlinkIcon : FolderIcon;
          return (
            <ListItem key={name}>
              <button
                type="button"
                className={rowClass()}
                onClick={() => onEnter(name)}
              >
                <Icon
                  aria-hidden
                  className="size-4 shrink-0 text-muted-foreground"
                />
                <ListText>
                  <ListTitle>{name}</ListTitle>
                </ListText>
                {kind === null ? null : (
                  <span className="text-caption text-muted-foreground">
                    {kind}
                  </span>
                )}
                <ListChevron />
              </button>
            </ListItem>
          );
        })}
      </List>
      {model.listing?.truncated === true ? (
        <p className="py-2 text-caption text-muted-foreground">
          Only the first 100 are shown. Keep typing to narrow them down.
        </p>
      ) : null}
    </div>
  );
}

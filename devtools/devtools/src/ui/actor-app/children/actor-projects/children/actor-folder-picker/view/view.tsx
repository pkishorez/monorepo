import { CheckIcon, FolderGit2Icon, FolderIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Badge } from '@kestack/web-platform/ui/components/badge';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  DialogBar,
  DialogTitle,
} from '@kestack/web-platform/ui/components/dialog';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import { cn } from '@kestack/web-platform/ui/foundations';
import {
  Crumbs,
  Entries,
  Entry,
  Filter,
  GoIn,
} from '../../../../../view/shared/index.js';
import {
  crumbsOf,
  openableOf,
  readOf,
  shownOf,
  statusOf,
} from '../shared/index.js';
import type { FolderPickerShape } from '../shape.js';

type Self = ViewPropsOf<typeof FolderPickerShape>;

export function Body(self: Self) {
  const { root, model, props, send } = self;
  const status = statusOf(self);
  return (
    <div {...root} className="flex min-h-0 flex-col gap-3">
      <DialogBar>
        <DialogTitle>Add a project</DialogTitle>
        <Button
          disabled={openableOf(self) === null}
          aria-disabled={props.opening || undefined}
          onClick={() => send({ _tag: 'OpenAsked' })}
        >
          Open
        </Button>
      </DialogBar>
      <Crumbs
        label="Folder"
        parts={crumbsOf(self).map(({ label, path }) => ({
          label,
          onClick: () => send({ _tag: 'FolderEntered', path }),
        }))}
      />
      <Filter
        label="Filter folders"
        value={model.filter}
        onChange={(filter) => send({ _tag: 'FilterChanged', filter })}
      />
      <Folders {...self} />
      {props.refused !== null ? (
        <p role="alert" className="text-label font-normal text-destructive">
          {props.refused}
        </p>
      ) : (
        <p
          role="status"
          className={cn(
            'flex min-h-5 items-center gap-1.5 text-label font-normal text-muted-foreground',
            status !== null && 'text-foreground',
          )}
        >
          {status === null ? (
            'Open the top folder of a git repository.'
          ) : (
            <>
              <CheckIcon aria-hidden className="size-4 text-primary" />
              {status}
            </>
          )}
        </p>
      )}
    </div>
  );
}

function Folders(self: Self) {
  const { send } = self;
  const read = readOf(self);
  const shown = shownOf(self);
  if (read._tag === 'Pending')
    return (
      <div aria-busy className="flex flex-col gap-3 py-2">
        {[0, 1, 2].map((key) => (
          <Skeleton key={key} className="h-5 w-40" />
        ))}
      </div>
    );
  if (read._tag === 'Failure' && read.value === null)
    return (
      <p role="alert" className="py-2 text-label font-normal text-destructive">
        {read.error.message}
      </p>
    );
  if (shown.length === 0)
    return (
      <p className="py-2 text-label font-normal text-muted-foreground">
        {self.model.filter.trim() === ''
          ? 'No folders here.'
          : 'No folder here has that name.'}
      </p>
    );
  return (
    <div className="max-h-[min(24rem,50dvh)] min-w-0 overflow-y-auto overscroll-contain">
      <Entries label="Folders">
        {shown.map(({ name, path, hidden, repository }) => (
          <Entry
            key={path}
            icon={repository ? <FolderGit2Icon /> : <FolderIcon />}
            tone={repository ? 'strong' : hidden ? 'faint' : 'plain'}
            title={name}
            caption={
              repository
                ? 'Go in, then Open'
                : hidden
                  ? 'Hidden folder'
                  : 'Folder'
            }
            end={
              <>
                {repository && <Badge variant="outline">Repository</Badge>}
                <GoIn />
              </>
            }
            onClick={() => send({ _tag: 'FolderEntered', path })}
          />
        ))}
      </Entries>
    </div>
  );
}

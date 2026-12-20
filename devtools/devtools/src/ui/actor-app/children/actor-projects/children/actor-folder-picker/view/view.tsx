import { CheckIcon, FolderGit2Icon, FolderIcon } from 'lucide-react';
import { useId } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Badge } from '@kestack/web-platform/ui/components/badge';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  DialogBar,
  DialogTitle,
} from '@kestack/web-platform/ui/components/dialog';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import { Switch } from '@kestack/web-platform/ui/components/switch';
import { cn } from '@kestack/web-platform/ui/foundations';
import {
  Crumbs,
  Entries,
  Entry,
  Filter,
  GoIn,
  optionId,
} from '../../../../../view/shared/index.js';
import {
  activeOf,
  crumbsOf,
  openableOf,
  readOf,
  shownOf,
  statusOf,
  steppedOf,
  upOf,
} from '../shared/index.js';
import type { FolderPickerShape } from '../shape.js';

type Self = ViewPropsOf<typeof FolderPickerShape>;

export function Body(self: Self) {
  const { root, model, props, send } = self;
  const status = statusOf(self);
  const list = useId();
  const active = activeOf(self);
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
      <div className="flex min-w-0 items-center gap-3">
        <div className="min-w-0 flex-1">
          <Filter
            label="Filter folders"
            value={model.filter}
            onChange={(filter) => send({ _tag: 'FilterChanged', filter })}
            palette={{
              list,
              active: active === null ? undefined : optionId(list, active),
              onMove: (by) => {
                const path = steppedOf(self, by);
                if (path !== null) send({ _tag: 'FolderPointed', path });
              },
              onChoose: () => {
                if (active !== null)
                  send({ _tag: 'FolderEntered', path: active });
              },
              onBack: () => {
                const path = upOf(self);
                if (path !== null) send({ _tag: 'FolderEntered', path });
              },
              onOpen: () => send({ _tag: 'OpenAsked' }),
            }}
          />
        </div>
        <label className="flex min-h-11 shrink-0 cursor-pointer items-center gap-2 text-label text-muted-foreground select-none">
          <Switch
            checked={props.hidden}
            onCheckedChange={(shown: boolean) =>
              send({ _tag: 'HiddenShown', shown })
            }
          />
          Show hidden
        </label>
      </div>
      <Folders {...self} list={list} />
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

function Folders(self: Self & { readonly list: string }) {
  const { send, list } = self;
  const active = activeOf(self);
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
      <Entries id={list} label="Folders">
        {shown.map(({ name, path, hidden, repository }) => (
          <Entry
            key={path}
            id={optionId(list, path)}
            icon={repository ? <FolderGit2Icon /> : <FolderIcon />}
            tone={repository ? 'strong' : hidden ? 'faint' : 'plain'}
            title={name}
            dim={hidden}
            {...(repository && { caption: 'Go in, then Open' })}
            end={
              <>
                {repository && <Badge variant="outline">Repository</Badge>}
                <GoIn />
              </>
            }
            active={path === active}
            onPick={() => send({ _tag: 'FolderEntered', path })}
            onPoint={() => send({ _tag: 'FolderPointed', path })}
          />
        ))}
      </Entries>
    </div>
  );
}

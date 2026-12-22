import {
  CheckIcon,
  ChevronRightIcon,
  FolderGit2Icon,
  FolderIcon,
} from 'lucide-react';
import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandGroupLabel,
  CommandInput,
  CommandItem,
  CommandList,
} from '@kestack/web-platform/ui/components/command';
import { DialogTitle } from '@kestack/web-platform/ui/components/dialog';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import { cn } from '@kestack/web-platform/ui/foundations';
import { crumbs, foldersRead, listedFolders } from '../shared/index.js';
import type { ListedFolder, ListedProject } from '../shared/index.js';
import type { FolderPickerShape } from '../shape.js';

type Self = ViewPropsOf<typeof FolderPickerShape>;

const ROOM = 'h-[min(24rem,50dvh)]';

function Crumbs(self: Self) {
  const all = crumbs(self);
  return (
    <nav
      aria-label="Folder"
      className="-mx-1.5 flex min-h-8 flex-wrap items-center text-label font-normal text-muted-foreground"
    >
      {all.map(({ label, path }, at) => (
        <span key={path} className="flex min-w-0 items-center">
          {at > 0 && <span aria-hidden>/</span>}
          {at === all.length - 1 ? (
            <span
              aria-current="page"
              className="truncate px-1.5 text-foreground"
            >
              {label}
            </span>
          ) : (
            <button
              type="button"
              className="min-h-8 rounded-control px-1.5 outline-none focus-visible:outline-2 focus-visible:outline-ring pointer-coarse:min-h-11 pointer-fine:hover:text-foreground"
              onClick={() => self.send({ _tag: 'FolderEntered', path })}
            >
              {label}
            </button>
          )}
        </span>
      ))}
    </nav>
  );
}

function ProjectRow({
  project: { name, path, caption, isAdded },
  isAdding,
}: {
  readonly project: ListedProject;
  readonly isAdding: boolean;
}) {
  return (
    <CommandItem
      value={path}
      label={name}
      aria-label={`${name}, ${caption}${isAdded ? ', added' : ''}`}
      className="py-2"
    >
      <span
        aria-hidden
        className="grid size-8 shrink-0 place-items-center rounded-control bg-primary/10 text-primary"
      >
        <FolderGit2Icon />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate">{name}</span>
        <span className="truncate text-caption font-normal text-muted-foreground">
          {caption}
        </span>
      </span>
      <span
        className={cn(
          'flex shrink-0 items-center gap-1 text-label',
          isAdded ? 'font-normal text-muted-foreground' : 'text-primary',
        )}
      >
        {isAdding ? (
          <Spinner aria-label={`Adding ${name}`} />
        ) : isAdded ? (
          <>
            <CheckIcon aria-hidden /> Added
          </>
        ) : (
          'Add'
        )}
      </span>
    </CommandItem>
  );
}

function FolderRow({
  folder: { name, path, caption, isRepository },
}: {
  readonly folder: ListedFolder;
}) {
  const Icon = isRepository ? FolderGit2Icon : FolderIcon;
  return (
    <CommandItem
      value={path}
      label={name}
      aria-label={caption === null ? name : `${name}, ${caption}`}
    >
      <Icon aria-hidden className="text-muted-foreground" />
      <span className="min-w-0 flex-1 truncate">{name}</span>
      {caption !== null && (
        <span className="max-w-1/2 shrink-0 truncate text-caption font-normal text-muted-foreground">
          {caption}
        </span>
      )}
      <ChevronRightIcon aria-hidden className="text-muted-foreground" />
    </CommandItem>
  );
}

function Said({ children }: { readonly children: ReactNode }) {
  return (
    <p
      className={cn(
        ROOM,
        'px-3 py-6 text-center text-control text-pretty text-muted-foreground',
      )}
    >
      {children}
    </p>
  );
}

function Rows({ self }: { readonly self: Self }) {
  const { state } = self;
  const read = foldersRead(self);
  if (read._tag === 'Pending')
    return (
      <div aria-busy className={cn(ROOM, 'flex flex-col gap-4 px-3 py-4')}>
        {[0, 1, 2].map((key) => (
          <Skeleton key={key} className="h-5 w-40" />
        ))}
      </div>
    );
  if (read._tag === 'Failure' && read.value === null)
    return <Said>{read.error.message}</Said>;
  const { projects, folders } = listedFolders(self);
  if (projects.length === 0 && folders.length === 0)
    return <Said>No folders here.</Said>;
  return (
    <>
      <CommandEmpty>No folder here has that name.</CommandEmpty>
      <CommandList className={cn(ROOM, 'max-h-none')}>
        {projects.length > 0 && (
          <CommandGroup className="pb-2">
            <CommandGroupLabel>With a workbench.ts</CommandGroupLabel>
            {projects.map((project) => (
              <ProjectRow
                key={project.path}
                project={project}
                isAdding={
                  state._tag === 'Adding' && state.folder === project.path
                }
              />
            ))}
          </CommandGroup>
        )}
        {folders.length > 0 && (
          <CommandGroup>
            <CommandGroupLabel>Folders</CommandGroupLabel>
            {folders.map((folder) => (
              <FolderRow key={folder.path} folder={folder} />
            ))}
          </CommandGroup>
        )}
      </CommandList>
    </>
  );
}

function Listed(self: Self) {
  const { model, send } = self;
  const { projects } = listedFolders(self);
  const up = crumbs(self).at(-2);
  return (
    <Command
      key={model.path}
      onAction={(path) =>
        send(
          projects.some((project) => project.path === path)
            ? { _tag: 'ProjectPicked', folder: path }
            : { _tag: 'FolderEntered', path },
        )
      }
    >
      <CommandInput
        aria-label="Filter folders"
        placeholder="Filter folders"
        autoFocus={!matchMedia('(pointer: coarse)').matches}
        onKeyDown={(event) => {
          if (event.key !== 'Backspace' || event.currentTarget.value !== '')
            return;
          if (up !== undefined) send({ _tag: 'FolderEntered', path: up.path });
        }}
      />
      <Rows self={self} />
    </Command>
  );
}

export function Body(self: Self) {
  const { root, state } = self;
  const refused = state._tag === 'Choosing' ? state.refused : null;
  return (
    <div {...root} className="flex min-h-0 flex-col gap-2">
      <DialogTitle>Add a project</DialogTitle>
      <Crumbs {...self} />
      <Listed {...self} />
      {refused !== null && (
        <p role="alert" className="text-label font-normal text-destructive">
          {refused}
        </p>
      )}
    </div>
  );
}

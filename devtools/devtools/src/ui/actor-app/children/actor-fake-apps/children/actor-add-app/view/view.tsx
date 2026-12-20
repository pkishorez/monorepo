import {
  AppWindowIcon,
  CheckIcon,
  FolderGit2Icon,
  GitBranchIcon,
  PackageIcon,
} from 'lucide-react';
import { useId } from 'react';
import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Badge } from '@kestack/web-platform/ui/components/badge';
import {
  DialogBar,
  DialogTitle,
} from '@kestack/web-platform/ui/components/dialog';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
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
  addedOf,
  backOf,
  chosenOf,
  crumbsOf,
  filterLabelOf,
  packagesOf,
  projectsOf,
  readOf,
  steppedOf,
  worktreesOf,
} from '../shared/index.js';
import type { AddAppShape } from '../shape.js';

type Self = ViewPropsOf<typeof AddAppShape>;

const SCROLL =
  'max-h-[min(28rem,55dvh)] min-w-0 overflow-y-auto overscroll-contain';

const HEADING = 'text-caption font-medium text-muted-foreground';

export function Body(self: Self) {
  const { root, props, send, model } = self;
  const list = useId();
  const active = activeOf(self);
  return (
    <div {...root} className="flex min-h-0 flex-col gap-3">
      <DialogBar>
        <DialogTitle>Add an app</DialogTitle>
      </DialogBar>
      <Crumbs
        label="Step"
        parts={crumbsOf(self).map(({ label, to }) => ({
          label,
          onClick: () => {
            if (to !== null) send({ _tag: 'WentBack', to });
          },
        }))}
      />
      <Filter
        label={filterLabelOf(self)}
        value={model.filter}
        onChange={(filter) => send({ _tag: 'FilterChanged', filter })}
        palette={{
          list,
          active: active === null ? undefined : optionId(list, active),
          onMove: (by) => {
            const key = steppedOf(self, by);
            if (key !== null) send({ _tag: 'EntryPointed', key });
          },
          onChoose: () => {
            const chosen = chosenOf(self);
            if (chosen !== null) send(chosen);
          },
          onBack: () => {
            const back = backOf(self);
            if (back !== null) send(back);
          },
        }}
      />
      <Step {...self} list={list} active={active} />
      {props.refused !== null && (
        <p role="alert" className="text-label font-normal text-destructive">
          {props.refused.split('\n')[0]}
        </p>
      )}
    </div>
  );
}

type Listed = Self & {
  readonly list: string;
  readonly active: string | null;
};

function Step(self: Listed) {
  const read = readOf(self);
  if (read._tag === 'Pending') return <Loading />;
  if (read._tag === 'Failure' && read.value === null)
    return (
      <p role="alert" className="py-2 text-label font-normal text-destructive">
        {read.error.message}
      </p>
    );
  switch (self.state._tag) {
    case 'Projects':
      return <ProjectList {...self} />;
    case 'Worktrees':
      return <WorktreeList {...self} />;
    case 'Packages':
      return <PackageList {...self} />;
  }
}

function ProjectList(self: Listed) {
  const { send, list, active } = self;
  const projects = projectsOf(self);
  if (projects.length === 0)
    return (
      <Note>
        {self.model.filter.trim() === ''
          ? 'No projects yet. Add one on Home, by its top folder.'
          : 'No project has that name or path.'}
      </Note>
    );
  return (
    <div className={SCROLL}>
      <Entries id={list} label="Projects">
        {projects.map((project) => {
          const { id, name, path, worktrees, found } = project;
          return (
            <Entry
              key={id}
              id={optionId(list, id)}
              icon={<FolderGit2Icon />}
              tone={found ? 'strong' : 'faint'}
              title={name}
              caption={
                found
                  ? `${worktrees} ${worktrees === 1 ? 'worktree' : 'worktrees'} · ${path}`
                  : 'Folder not found'
              }
              end={found && <GoIn />}
              disabled={!found}
              active={id === active}
              onPick={() => send({ _tag: 'ProjectChosen', project })}
              onPoint={() => send({ _tag: 'EntryPointed', key: id })}
            />
          );
        })}
      </Entries>
    </div>
  );
}

function WorktreeList(self: Listed) {
  const { send, list, active } = self;
  const worktrees = worktreesOf(self);
  if (worktrees.length === 0)
    return <Note>No worktree has that name, branch or path.</Note>;
  return (
    <div className={SCROLL}>
      <Entries id={list} label="Worktrees">
        {worktrees.map((worktree) => {
          const { name, folder, path, branch, main } = worktree;
          return (
            <Entry
              key={folder}
              id={optionId(list, folder)}
              icon={<GitBranchIcon />}
              title={name}
              caption={
                <>
                  {branch !== null && (
                    <span className="font-mono">{branch}</span>
                  )}
                  {branch !== null && ' · '}
                  {path}
                </>
              }
              end={
                <>
                  {main && <Badge variant="outline">Main</Badge>}
                  <GoIn />
                </>
              }
              active={folder === active}
              onPick={() => send({ _tag: 'WorktreeChosen', worktree })}
              onPoint={() => send({ _tag: 'EntryPointed', key: folder })}
            />
          );
        })}
      </Entries>
    </div>
  );
}

function PackageList(self: Listed) {
  const { props, send, list, active } = self;
  const { apps, others } = packagesOf(self);
  if (apps.length === 0 && others.length === 0)
    return (
      <Note>
        {self.model.filter.trim() === ''
          ? 'This worktree has no packages.'
          : 'No package has that name or path.'}
      </Note>
    );
  return (
    <div className={cn(SCROLL, 'flex flex-col gap-4')}>
      <section aria-labelledby="fake-apps" className="flex flex-col gap-2">
        <h3 id="fake-apps" className={HEADING}>
          Fake Apps
        </h3>
        {apps.length === 0 ? (
          <Note>No package here has a build:fake script.</Note>
        ) : (
          <Entries id={list} label="Fake Apps">
            {apps.map(({ name, path, folder }) => {
              const added = addedOf(self, folder) !== null;
              return (
                <Entry
                  key={folder}
                  id={optionId(list, folder)}
                  icon={<AppWindowIcon />}
                  tone="strong"
                  title={name}
                  caption={path}
                  end={
                    <AddState
                      name={name}
                      added={added}
                      adding={props.adding === folder}
                    />
                  }
                  active={folder === active}
                  onPick={() => send({ _tag: 'PackageChosen', folder })}
                  onPoint={() => send({ _tag: 'EntryPointed', key: folder })}
                />
              );
            })}
          </Entries>
        )}
      </section>
      {others.length > 0 && (
        <section
          aria-labelledby="other-packages"
          className="flex flex-col gap-2"
        >
          <h3 id="other-packages" className={HEADING}>
            Other packages
          </h3>
          <Entries still label="Other packages">
            {others.map(({ name, folder }) => (
              <Entry
                key={folder}
                icon={<PackageIcon />}
                tone="faint"
                title={name}
                caption="No build:fake script"
              />
            ))}
          </Entries>
        </section>
      )}
    </div>
  );
}

function AddState({
  name,
  added,
  adding,
}: {
  readonly name: string;
  readonly added: boolean;
  readonly adding: boolean;
}) {
  const shown = adding ? 'adding' : added ? 'added' : 'add';
  const at = (which: string) =>
    cn(
      'col-start-1 row-start-1 flex items-center gap-1',
      shown !== which && 'invisible',
    );
  return (
    <span className="grid shrink-0 justify-items-end text-label">
      <span
        aria-hidden={shown !== 'add'}
        className={cn(at('add'), 'text-primary')}
      >
        Add
      </span>
      <span
        aria-hidden={shown !== 'added'}
        className={cn(at('added'), 'text-muted-foreground')}
      >
        <CheckIcon className="size-4" />
        Added
      </span>
      <span aria-hidden={shown !== 'adding'} className={at('adding')}>
        {adding && <Spinner label={`Adding ${name}`} className="size-4" />}
      </span>
    </span>
  );
}

function Note({ children }: { readonly children: ReactNode }) {
  return (
    <p className="py-2 text-label font-normal text-muted-foreground">
      {children}
    </p>
  );
}

function Loading() {
  return (
    <div aria-busy className="flex flex-col gap-3 py-2">
      {[0, 1, 2].map((key) => (
        <Skeleton key={key} className="h-5 w-48" />
      ))}
    </div>
  );
}

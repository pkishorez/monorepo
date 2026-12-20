import { GitBranchIcon, HouseIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import {
  List,
  ListCaption,
  ListChevron,
  ListItem,
  ListSection,
  ListText,
  ListTitle,
  ROW_DATA,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import {
  DialogBar,
  DialogTitle,
} from '@kestack/web-platform/ui/components/dialog';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import { cn } from '@kestack/web-platform/ui/foundations';
import { Crumbs, Filter } from '../../../../../view/shared/index.js';
import { glyphOf } from '../../../shared/index.js';
import {
  addedOf,
  crumbsOf,
  packagesOf,
  projectsOf,
  readOf,
  worktreesOf,
} from '../shared/index.js';
import type { AddAppShape } from '../shape.js';

type Self = ViewPropsOf<typeof AddAppShape>;

const GLYPH =
  'grid size-9 shrink-0 place-items-center rounded-control bg-muted text-label font-semibold';

const SCROLL =
  '-mx-2 max-h-[min(28rem,55dvh)] overflow-y-auto overscroll-contain';

export function Body(self: Self) {
  const { root, props, send, state, model } = self;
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
      {state._tag === 'Packages' && (
        <Filter
          label="Filter packages"
          value={model.filter}
          onChange={(filter) => send({ _tag: 'FilterChanged', filter })}
        />
      )}
      <Step {...self} />
      {props.refused !== null && (
        <p role="alert" className="text-label font-normal text-destructive">
          {props.refused.split('\n')[0]}
        </p>
      )}
    </div>
  );
}

function Step(self: Self) {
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

function ProjectList(self: Self) {
  const { send } = self;
  const projects = projectsOf(self);
  if (projects.length === 0)
    return <Note>No projects yet. Add one on Home, by its top folder.</Note>;
  return (
    <div className={SCROLL}>
      <List navigable aria-label="Projects">
        {projects.map((project) => {
          const { id, name, worktrees, found } = project;
          return (
            <ListItem key={id} divider="glyph">
              <Choice
                disabled={!found}
                onClick={() => send({ _tag: 'ProjectChosen', project })}
              >
                <span aria-hidden className={GLYPH}>
                  {glyphOf(name)}
                </span>
                <ListText>
                  <ListTitle>{name}</ListTitle>
                  <ListCaption>
                    {found
                      ? `${worktrees} ${worktrees === 1 ? 'worktree' : 'worktrees'}`
                      : 'Folder not found'}
                  </ListCaption>
                </ListText>
              </Choice>
            </ListItem>
          );
        })}
      </List>
    </div>
  );
}

function WorktreeList(self: Self) {
  const { send } = self;
  return (
    <div className={SCROLL}>
      <List navigable aria-label="Worktrees">
        {worktreesOf(self).map((worktree) => {
          const { name, folder, path, branch, main } = worktree;
          return (
            <ListItem key={folder} divider="glyph">
              <Choice
                onClick={() => send({ _tag: 'WorktreeChosen', worktree })}
              >
                <span aria-hidden className={GLYPH}>
                  {main ? (
                    <HouseIcon className="size-4" />
                  ) : (
                    <GitBranchIcon className="size-4" />
                  )}
                </span>
                <ListText>
                  <span className="flex min-w-0 items-center gap-2">
                    <ListTitle>{name}</ListTitle>
                    {branch !== null && (
                      <code className="min-w-0 truncate rounded-sm bg-muted px-1.5 font-mono text-caption text-muted-foreground">
                        {branch}
                      </code>
                    )}
                  </span>
                  <ListCaption>{path}</ListCaption>
                </ListText>
              </Choice>
            </ListItem>
          );
        })}
      </List>
    </div>
  );
}

function PackageList(self: Self) {
  const { props, send } = self;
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
    <div className={SCROLL}>
      <ListSection title="Fake Apps">
        {apps.length === 0 ? (
          <Note>No package here has a build:fake script.</Note>
        ) : (
          <List navigable aria-label="Fake Apps">
            {apps.map(({ name, path, folder }) => {
              const added = addedOf(self, folder) !== null;
              const adding = props.adding === folder;
              return (
                <ListItem key={folder} divider="glyph">
                  <Choice
                    onClick={() => send({ _tag: 'PackageChosen', folder })}
                    end={
                      adding ? (
                        <Spinner label={`Adding ${name}`} className="size-4" />
                      ) : (
                        <span
                          className={cn(
                            'shrink-0 text-label',
                            added ? 'text-muted-foreground' : 'text-primary',
                          )}
                        >
                          {added ? 'Added' : 'Add'}
                        </span>
                      )
                    }
                  >
                    <span aria-hidden className={GLYPH}>
                      {glyphOf(name)}
                    </span>
                    <ListText>
                      <ListTitle>{name}</ListTitle>
                      <ListCaption>{path}</ListCaption>
                    </ListText>
                  </Choice>
                </ListItem>
              );
            })}
          </List>
        )}
      </ListSection>
      {others.length > 0 && (
        <ListSection title="Other packages">
          <List aria-label="Other packages">
            {others.map(({ name, path, folder }) => (
              <ListItem key={folder}>
                <div
                  className={cn(
                    rowClass({ lines: 2, press: false }),
                    'text-muted-foreground',
                  )}
                >
                  <ListText>
                    <ListTitle>{name}</ListTitle>
                    <ListCaption>{path}</ListCaption>
                  </ListText>
                </div>
              </ListItem>
            ))}
          </List>
        </ListSection>
      )}
    </div>
  );
}

function Choice({
  disabled = false,
  end,
  onClick,
  children,
}: {
  readonly disabled?: boolean;
  readonly end?: ReactNode;
  readonly onClick: () => void;
  readonly children: ReactNode;
}) {
  return (
    <button
      {...ROW_DATA}
      type="button"
      disabled={disabled}
      className={cn(
        rowClass({ lines: 2, press: !disabled }),
        'w-full text-left disabled:opacity-50',
      )}
      onClick={onClick}
    >
      {children}
      {end ?? (!disabled && <ListChevron />)}
    </button>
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

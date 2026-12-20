import { FolderGitIcon, UnplugIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import {
  List,
  ListItem,
  ListSection,
  ListText,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { StaleBanner } from '@kestack/web-platform/ui/blocks/stale-banner';
import {
  Dialog,
  DialogContent,
} from '@kestack/web-platform/ui/components/dialog';
import {
  Empty,
  EmptyDescription,
  EmptyIcon,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import {
  FilterChoice,
  NoPullRequests,
  PullRequestList,
  PullRequestsLoading,
} from '../../../view/shared/index.js';
import {
  captionOf,
  glyphOf,
  projectsOf,
  pullRequestsOf,
  pullRequestsReadOf,
  readOf,
} from '../shared/index.js';
import type { ProjectsShape } from '../shape.js';
import { ProjectRow } from './project-row.js';

type Self = ViewPropsOf<typeof ProjectsShape>;

export function Body(self: Self & { readonly picker: ReactNode }) {
  const { root, state, send, picker } = self;
  const read = readOf(self);
  return (
    <div {...root} className="flex flex-col gap-7 pt-2">
      {read._tag === 'Failure' && projectsOf(self).length > 0 && (
        <StaleBanner variant="failed">
          {read.error.message} This is what it said last.
        </StaleBanner>
      )}
      {projectsOf(self).length > 0 && <PullRequests {...self} />}
      <ListSection title="Projects">
        <Rows {...self} />
      </ListSection>
      <Dialog
        phone="top"
        open={state._tag !== 'Idle'}
        onOpenChange={(next: boolean) => {
          if (!next) send({ _tag: 'Dismissed' });
        }}
      >
        <DialogContent>{picker}</DialogContent>
      </Dialog>
    </div>
  );
}

function PullRequests(self: Self) {
  const { model, send } = self;
  const read = pullRequestsReadOf(self);
  return (
    <section aria-label="Pull requests" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-caption text-muted-foreground">Pull requests</h2>
        <FilterChoice
          value={model.filter}
          onChange={(filter) => send({ _tag: 'FilterChosen', filter })}
        />
      </div>
      {read._tag === 'Pending' ? (
        <PullRequestsLoading />
      ) : (
        <PullRequestList
          projects={pullRequestsOf(self)}
          grouped
          now={Date.now()}
          empty={
            <NoPullRequests>
              {model.filter === 'all'
                ? 'No project has an open pull request.'
                : 'Nothing is waiting on you here. All open shows every one.'}
            </NoPullRequests>
          }
        />
      )}
    </section>
  );
}

function Rows(self: Self) {
  const { model, send } = self;
  const read = readOf(self);
  const projects = projectsOf(self);
  if (read._tag === 'Pending') return <Loading />;
  if (projects.length > 0)
    return (
      <List aria-label="Projects">
        {projects.map((project) => (
          <ProjectRow
            key={project.id}
            id={project.id}
            project={project}
            glyph={glyphOf(project.name)}
            caption={captionOf(self, project)}
            highlighted={model.highlighted === project.id}
            onRemove={() => send({ _tag: 'RemoveAsked', id: project.id })}
          />
        ))}
      </List>
    );
  if (read._tag === 'Failure')
    return (
      <Nothing icon={<UnplugIcon />} title="Can’t reach DevTools">
        {read.error.message}
      </Nothing>
    );
  return (
    <Nothing icon={<FolderGitIcon />} title="No projects yet">
      Add a git repository, by its top folder, to add the apps in it.
    </Nothing>
  );
}

function Nothing({
  icon,
  title,
  children,
}: {
  readonly icon: ReactNode;
  readonly title: string;
  readonly children: ReactNode;
}) {
  return (
    <Empty>
      <EmptyIcon>{icon}</EmptyIcon>
      <EmptyTitle>{title}</EmptyTitle>
      <EmptyDescription>{children}</EmptyDescription>
    </Empty>
  );
}

function Loading() {
  return (
    <div aria-busy>
      <List aria-label="Projects">
        {[0, 1].map((key) => (
          <ListItem key={key}>
            <div className={rowClass({ lines: 2, press: false })}>
              <ListText>
                <Skeleton className="h-4 w-32" />
                <Skeleton className="mt-1 h-3 w-56" />
              </ListText>
            </div>
          </ListItem>
        ))}
      </List>
    </div>
  );
}

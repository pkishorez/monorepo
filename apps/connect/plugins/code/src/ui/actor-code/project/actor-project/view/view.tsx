import type { ReactNode } from 'react';
import { FolderOpenIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Page } from '@kestack/web-platform/ui/blocks/app-shell';
import {
  Empty,
  EmptyDescription,
  EmptyIcon,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import {
  placeOfProject,
  projectOf,
  type ProjectShape,
} from '../logic/shared/index.ts';

type BodyProps = ViewPropsOf<typeof ProjectShape> & {
  readonly enabled: boolean | null;
  readonly harnesses: ReactNode;
};

export function Body(self: BodyProps) {
  const project = projectOf(self);
  const place = placeOfProject(self);
  return (
    <Page
      title={project?.name ?? 'Project'}
      subtitle={project === null ? place : `${place} · ${project.path}`}
    >
      {self.enabled === null ? (
        <div aria-hidden className="flex flex-col gap-3 pt-6">
          <Skeleton className="h-4 w-3/5" />
          <Skeleton className="h-4 w-4/5" />
        </div>
      ) : self.enabled ? (
        <Empty className="flex-1">
          <EmptyIcon>
            <FolderOpenIcon aria-hidden />
          </EmptyIcon>
          <EmptyTitle>New session</EmptyTitle>
          <EmptyDescription>
            A Session in {project?.name ?? 'this Project'} starts here.
          </EmptyDescription>
        </Empty>
      ) : (
        <>
          <p className="pt-4 text-body text-pretty">
            Enable a harness on {place} to start a Session here.
          </p>
          {self.harnesses}
        </>
      )}
    </Page>
  );
}

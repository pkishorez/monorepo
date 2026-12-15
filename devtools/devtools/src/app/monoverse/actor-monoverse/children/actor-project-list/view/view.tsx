import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Dock, Page } from '@kestack/web-platform/ui/blocks/page';
import {
  Header,
  HeaderActions,
  HeaderTitle,
} from '@kestack/web-platform/ui/blocks/header';
import { List, ListItem } from '@kestack/web-platform/ui/blocks/list';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Empty,
  EmptyDescription,
  EmptyIcon,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import { FolderTreeIcon } from 'lucide-react';

import { Problem } from '../../../view/shared/index.js';
import { listedOf, type ProjectListShape } from '../logic/shared/index.js';
import { ProjectRow, RemovedRow } from './rows.js';

export function Body({
  root,
  model,
  props,
  send,
  folders,
}: ViewPropsOf<typeof ProjectListShape> & { readonly folders: ReactNode }) {
  const listed = listedOf({ model, props });
  return (
    <div {...root} className="h-full min-h-0">
      <Page
        header={
          <Header>
            <HeaderTitle>Monoverse</HeaderTitle>
            <HeaderActions>
              <Button
                size="sm"
                variant="ghost"
                render={<a href="/">DevTools</a>}
              />
            </HeaderActions>
          </Header>
        }
        dock={
          <Dock>
            <Button onClick={() => send({ _tag: 'FolderAsked' })}>
              Open a folder
            </Button>
          </Dock>
        }
      >
        {listed === null ? (
          props.problem === null ? (
            <Reading />
          ) : (
            <Problem
              title="Your projects could not be read"
              problem={props.problem}
            >
              <Button
                variant="secondary"
                onClick={() => send({ _tag: 'Retried' })}
              >
                Try again
              </Button>
            </Problem>
          )
        ) : listed.length === 0 ? (
          <div className="grid min-h-[50dvh] place-items-center">
            <Empty>
              <EmptyIcon>
                <FolderTreeIcon />
              </EmptyIcon>
              <EmptyTitle>No projects yet</EmptyTitle>
              <EmptyDescription>
                Open the folder of a monorepo or a single package to see how its
                parts connect.
              </EmptyDescription>
            </Empty>
          </div>
        ) : (
          <List aria-label="Projects">
            {listed.map(({ project, removed, problem }) => (
              <ListItem key={project.id}>
                {removed ? (
                  <RemovedRow
                    project={project}
                    problem={problem}
                    onUndo={() => send({ _tag: 'Undone', id: project.id })}
                  />
                ) : (
                  <ProjectRow
                    project={project}
                    problem={problem}
                    onOpen={() => send({ _tag: 'Picked', id: project.id })}
                    onRemove={() => send({ _tag: 'Removed', id: project.id })}
                  />
                )}
              </ListItem>
            ))}
          </List>
        )}
      </Page>
      {folders}
    </div>
  );
}

const reading = ['w-24', 'w-32', 'w-20'];

function Reading() {
  return (
    <div role="status" aria-label="Reading your projects">
      {reading.map((width) => (
        <div key={width} className="flex h-16 items-center gap-3 px-3">
          <Skeleton className="size-9 rounded-control" />
          <div className="flex flex-col gap-2">
            <Skeleton className={`h-3 rounded-full ${width}`} />
            <Skeleton className="h-2.5 w-44 rounded-full" />
          </div>
        </div>
      ))}
    </div>
  );
}

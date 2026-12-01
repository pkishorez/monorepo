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
  Drawer,
  DrawerContent,
  DrawerTitle,
} from '@kestack/web-platform/ui/components/drawer';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import {
  computersOf,
  isListingProjects,
  projectsOf,
  type ProjectPickerShape,
} from '../logic/shared/index.ts';

type BodyProps = ViewPropsOf<typeof ProjectPickerShape> & {
  readonly browser: ReactNode;
};

export function Body(self: BodyProps) {
  const { model, send, browser } = self;
  return (
    <Drawer
      open
      onOpenChange={(open) => {
        if (!open) send({ _tag: 'Dismissed' });
      }}
    >
      <DrawerContent>
        <DrawerTitle>
          {model.browsing === null ? 'New session' : 'Open a folder'}
        </DrawerTitle>
        {model.browsing === null ? <Places {...self} /> : browser}
      </DrawerContent>
    </Drawer>
  );
}

function Places(self: BodyProps) {
  const { send } = self;
  const projects = projectsOf(self);
  return (
    <div className="flex flex-col">
      <ListSection title="Projects">
        {isListingProjects(self) ? (
          <div aria-hidden className="flex flex-col gap-3 py-2">
            <Skeleton className="h-4 w-3/5" />
            <Skeleton className="h-4 w-2/5" />
          </div>
        ) : projects.length === 0 ? (
          <p className="text-body text-pretty text-muted-foreground">
            No Projects yet. Open a folder to make one.
          </p>
        ) : (
          <List aria-label="Projects" navigable>
            {projects.map((project) => (
              <ListItem key={`${project.key}/${project.id}`}>
                <button
                  type="button"
                  {...ROW_DATA}
                  disabled={project.why !== null}
                  className={rowClass({ lines: 2 })}
                  onClick={() =>
                    send({
                      _tag: 'ProjectChosen',
                      key: project.key,
                      project: project.id,
                    })
                  }
                >
                  <ListText>
                    <ListTitle>{project.name}</ListTitle>
                    <ListCaption>
                      {project.why ?? `${project.place} · ${project.path}`}
                    </ListCaption>
                  </ListText>
                  <ListChevron />
                </button>
              </ListItem>
            ))}
          </List>
        )}
      </ListSection>
      <ListSection title="Open a folder">
        <List aria-label="Open a folder" navigable>
          {computersOf(self).map((computer) => (
            <ListItem key={computer.key}>
              <button
                type="button"
                {...ROW_DATA}
                disabled={computer.why !== null}
                className={rowClass({ lines: 2 })}
                onClick={() => send({ _tag: 'BrowseAsked', key: computer.key })}
              >
                <ListText>
                  <ListTitle>On {computer.place}</ListTitle>
                  <ListCaption>
                    {computer.why ??
                      'Browse its folders, from your home folder'}
                  </ListCaption>
                </ListText>
                <ListChevron />
              </button>
            </ListItem>
          ))}
        </List>
      </ListSection>
    </div>
  );
}

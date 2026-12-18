import { useState } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Header, HeaderTitle } from '@kestack/web-platform/ui/blocks/header';
import {
  List,
  ListChevron,
  ListItem,
  ListSection,
  ListText,
  ListTitle,
  ListCaption,
  ROW_DATA,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { Page } from '@kestack/web-platform/ui/blocks/page';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Empty,
  EmptyDescription,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import type { HomeShape } from '../logic/shared/index.js';
import { OpenDialog } from './open-dialog.js';

export function Body({
  root,
  model,
  state,
  send,
}: ViewPropsOf<typeof HomeShape>) {
  const [asking, setAsking] = useState(false);
  const open = (path: string) => send({ _tag: 'OpenAsked', path });
  const { recent } = model;

  return (
    <div {...root} className="h-dvh">
      <Page
        header={
          <Header>
            <HeaderTitle>DevTools</HeaderTitle>
          </Header>
        }
      >
        <div className="flex flex-col gap-7 pt-5">
          {recent === null ? (
            <ListSection title="Recent projects">
              <List aria-label="Recent projects">
                {[0, 1, 2].map((key) => (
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
            </ListSection>
          ) : recent.length === 0 ? (
            <Empty>
              <EmptyTitle>No projects yet</EmptyTitle>
              <EmptyDescription>
                Open a git repository by its folder, and it is kept here.
              </EmptyDescription>
            </Empty>
          ) : (
            <ListSection title="Recent projects">
              <List aria-label="Recent projects" navigable>
                {recent.map((project) => (
                  <ListItem key={project.path}>
                    <button
                      type="button"
                      {...ROW_DATA}
                      className={rowClass({ lines: 2 })}
                      disabled={state._tag === 'Opening'}
                      onClick={() => open(project.path)}
                    >
                      <ListText>
                        <ListTitle>{project.name}</ListTitle>
                        <ListCaption>{project.path}</ListCaption>
                      </ListText>
                      <ListChevron />
                    </button>
                  </ListItem>
                ))}
              </List>
            </ListSection>
          )}
          <div>
            <Button onClick={() => setAsking(true)}>Open a project…</Button>
          </div>
        </div>
      </Page>
      <OpenDialog
        open={asking}
        onOpenChange={setAsking}
        opening={state._tag === 'Opening'}
        refusal={state._tag === 'Choosing' ? state.refusal : null}
        onOpen={open}
      />
    </div>
  );
}

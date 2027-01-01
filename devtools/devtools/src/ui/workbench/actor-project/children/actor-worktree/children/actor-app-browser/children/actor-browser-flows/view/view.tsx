import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Header, HeaderTitle } from '@kestack/web-platform/ui/blocks/header';
import { Page } from '@kestack/web-platform/ui/blocks/page';
import {
  Trail,
  TrailBack,
  TrailScreen,
} from '@kestack/web-platform/ui/blocks/trail';
import {
  Empty,
  EmptyDescription,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import type { BrowserFlowsShape } from '../shape.js';

export function Body({
  root,
  props,
  flows,
}: ViewPropsOf<typeof BrowserFlowsShape> & {
  readonly flows: ReactNode;
}) {
  const browser = `Browser ${props.browser}`;
  return (
    <div {...root} className="flex min-h-0 flex-1 flex-col">
      <Trail>
        <TrailScreen name="Flows">
          <Page
            scroll={false}
            header={
              <Header>
                <TrailBack label={`Back to ${browser}`} />
                <HeaderTitle>{browser}</HeaderTitle>
              </Header>
            }
          >
            {flows ?? (
              <Empty>
                <EmptyTitle>This browser is closed</EmptyTitle>
                <EmptyDescription>
                  Go back to the worktree and open one.
                </EmptyDescription>
              </Empty>
            )}
          </Page>
        </TrailScreen>
      </Trail>
    </div>
  );
}

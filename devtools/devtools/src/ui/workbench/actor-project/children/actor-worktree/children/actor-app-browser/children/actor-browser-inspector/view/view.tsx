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
import type { BrowserInspectorShape } from '../shape.js';

export function Body({
  root,
  props,
  inspector,
}: ViewPropsOf<typeof BrowserInspectorShape> & {
  readonly inspector: ReactNode;
}) {
  const browser = `Browser ${props.browser}`;
  return (
    <div {...root} className="flex min-h-0 flex-1 flex-col">
      <Trail>
        <TrailScreen name="Kabuki Session">
          <Page
            scroll={false}
            header={
              <Header>
                <TrailBack label={`Back to ${browser}`} />
                <HeaderTitle subtitle={browser}>Kabuki Session</HeaderTitle>
              </Header>
            }
          >
            {inspector ?? (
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

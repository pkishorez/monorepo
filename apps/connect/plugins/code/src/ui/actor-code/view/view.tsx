import type { ReactNode } from 'react';
import { SquareTerminalIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Page } from '@kestack/web-platform/ui/blocks/app-shell';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Empty,
  EmptyActions,
  EmptyDescription,
  EmptyIcon,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import { hasInstances, type CodeShape } from '../logic/shared/index.ts';

type BodyProps = ViewPropsOf<typeof CodeShape> & {
  readonly session: ReactNode;
  readonly project: ReactNode;
  readonly settings: ReactNode;
  readonly picker: ReactNode;
};

export function Body(self: BodyProps) {
  const { session, project, settings, picker, send } = self;
  return (
    <>
      {session ?? project ?? settings ?? (
        <Page title="Code" scroll={false}>
          <Empty className="flex-1">
            <EmptyIcon>
              <SquareTerminalIcon aria-hidden />
            </EmptyIcon>
            <EmptyTitle>Pick a Session</EmptyTitle>
            <EmptyDescription>
              Or open a folder and start a new one.
            </EmptyDescription>
            <EmptyActions>
              <Button
                disabled={!hasInstances(self)}
                onClick={() => send({ _tag: 'NewSessionAsked' })}
              >
                New session
              </Button>
            </EmptyActions>
          </Empty>
        </Page>
      )}
      {picker}
    </>
  );
}

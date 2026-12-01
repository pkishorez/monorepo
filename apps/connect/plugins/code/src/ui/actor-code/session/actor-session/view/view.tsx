import { SquareTerminalIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Page } from '@kestack/web-platform/ui/blocks/app-shell';
import {
  Empty,
  EmptyDescription,
  EmptyIcon,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import {
  placeOfSession,
  titleOfSession,
  type SessionShape,
} from '../logic/shared/index.ts';

export function Body(self: ViewPropsOf<typeof SessionShape>) {
  const title = titleOfSession(self);
  return (
    <Page title={title} subtitle={placeOfSession(self)} scroll={false}>
      <Empty className="flex-1">
        <EmptyIcon>
          <SquareTerminalIcon aria-hidden />
        </EmptyIcon>
        <EmptyTitle>{title}</EmptyTitle>
        <EmptyDescription>Its transcript shows here.</EmptyDescription>
      </Empty>
    </Page>
  );
}

import type { ReactNode } from 'react';
import { ListChecksIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Page } from '@kestack/web-platform/ui/blocks/app-shell';
import {
  Empty,
  EmptyDescription,
  EmptyIcon,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import type { TodosShape } from '../logic/shared/index.ts';

type BodyProps = ViewPropsOf<typeof TodosShape> & {
  readonly instance: ReactNode;
};

export function Body({ instance }: BodyProps) {
  if (instance !== null) return instance;
  return (
    <Page title="Todos">
      <Empty className="flex-1">
        <EmptyIcon>
          <ListChecksIcon aria-hidden />
        </EmptyIcon>
        <EmptyTitle>Pick an Instance</EmptyTitle>
        <EmptyDescription>
          Its to-dos show here. Each Instance keeps its own list.
        </EmptyDescription>
      </Empty>
    </Page>
  );
}

import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import {
  Empty,
  EmptyDescription,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import type { HomeShape } from '../logic/shared/index.js';

export function Body({ root }: ViewPropsOf<typeof HomeShape>) {
  return (
    <div {...root} className="pt-5">
      <Empty>
        <EmptyTitle>No projects yet</EmptyTitle>
        <EmptyDescription>
          Your projects will be here. For now, Fake Apps runs any app that has a
          fake.
        </EmptyDescription>
      </Empty>
    </div>
  );
}

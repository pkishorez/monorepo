import type { ReactNode } from 'react';
import {
  Empty,
  EmptyActions,
  EmptyDescription,
  EmptyIcon,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import { TriangleAlertIcon } from 'lucide-react';

export function Problem({
  title,
  problem,
  children,
}: {
  readonly title: string;
  readonly problem: string;
  readonly children?: ReactNode;
}) {
  return (
    <div role="alert" className="grid h-full place-items-center p-6">
      <Empty>
        <EmptyIcon>
          <TriangleAlertIcon />
        </EmptyIcon>
        <EmptyTitle>{title}</EmptyTitle>
        <EmptyDescription>{problem}</EmptyDescription>
        {children === undefined ? null : (
          <EmptyActions>{children}</EmptyActions>
        )}
      </Empty>
    </div>
  );
}

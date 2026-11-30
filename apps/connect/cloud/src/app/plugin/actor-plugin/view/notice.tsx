import type { ReactNode } from 'react';
import { PlugZapIcon } from 'lucide-react';
import {
  Empty,
  EmptyActions,
  EmptyDescription,
  EmptyIcon,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';

export function Notice({
  title,
  children,
  actions,
}: {
  readonly title: string;
  readonly children: ReactNode;
  readonly actions?: ReactNode;
}) {
  return (
    <Empty className="rounded-xl border border-dashed border-border py-10">
      <EmptyIcon>
        <PlugZapIcon aria-hidden />
      </EmptyIcon>
      <EmptyTitle>{title}</EmptyTitle>
      <EmptyDescription>{children}</EmptyDescription>
      {actions !== undefined && <EmptyActions>{actions}</EmptyActions>}
    </Empty>
  );
}

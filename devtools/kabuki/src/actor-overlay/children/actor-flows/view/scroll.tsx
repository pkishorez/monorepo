import type { ReactNode } from 'react';
import { cn } from '@kestack/web-platform/ui/foundations';

export const COLUMN_CLASS =
  'flex min-h-0 flex-col gap-3 overflow-y-auto overscroll-contain px-4 pt-1 pb-[max(1rem,var(--safe-bottom,0px))] [scrollbar-gutter:stable] [&>*]:shrink-0';

export function Scroll({ children }: { readonly children: ReactNode }) {
  return <div className={cn(COLUMN_CLASS, 'flex-1')}>{children}</div>;
}

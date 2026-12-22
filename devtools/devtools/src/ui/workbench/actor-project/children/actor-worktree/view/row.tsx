import type { ReactNode } from 'react';
import {
  ListCaption,
  ListDot,
  ListText,
  ListTitle,
} from '@kestack/web-platform/ui/blocks/list';
import type { StatusTone } from '@kestack/web-platform/ui/blocks/status-dot';
import { cn } from '@kestack/web-platform/ui/foundations';

export const ROW_TEXT =
  'flex min-h-row-2 min-w-0 flex-1 items-center gap-3 rounded-control px-2 py-1.75 text-start pointer-fine:py-1.25';

export function RowText({
  tone,
  title,
  caption,
}: {
  readonly tone: StatusTone;
  readonly title: string;
  readonly caption: string;
}) {
  return (
    <>
      <ListDot tone={tone} />
      <ListText>
        <ListTitle>
          <span
            className={tone === 'idle' ? 'text-muted-foreground' : undefined}
          >
            {title}
          </span>
        </ListTitle>
        <ListCaption>{caption}</ListCaption>
      </ListText>
    </>
  );
}

export function Row({
  isShown = false,
  text,
  action,
}: {
  readonly isShown?: boolean;
  readonly text: ReactNode;
  readonly action: ReactNode;
}) {
  return (
    <div
      className={cn(
        'flex items-center gap-1 rounded-control pe-1',
        isShown && 'bg-foreground/8',
      )}
    >
      {text}
      {action}
    </div>
  );
}

import { CheckIcon, LoaderCircleIcon, PlayIcon, XIcon } from 'lucide-react';
import { cn } from '@kestack/web-platform/ui-deprecated/components/utils';
import type { Mark } from '../logic/shared/index.ts';

const SAID: Record<Mark, string> = {
  playing: 'Playing',
  passed: 'Passed',
  failed: 'Failed',
  unplayed: 'Not played',
};

export function MarkIcon({
  mark,
  className,
}: {
  readonly mark: Mark;
  readonly className?: string | undefined;
}) {
  const shared = 'size-3.5 shrink-0';
  switch (mark) {
    case 'playing':
      return (
        <LoaderCircleIcon
          aria-label={SAID.playing}
          className={cn(
            shared,
            'animate-spin text-running motion-reduce:animate-none',
            className,
          )}
        />
      );
    case 'passed':
      return (
        <CheckIcon
          aria-label={SAID.passed}
          className={cn(shared, 'text-added', className)}
        />
      );
    case 'failed':
      return (
        <XIcon
          aria-label={SAID.failed}
          className={cn(shared, 'text-destructive', className)}
        />
      );
    case 'unplayed':
      return (
        <PlayIcon
          aria-hidden
          className={cn(
            shared,
            'text-muted-foreground opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100 motion-reduce:transition-none',
            className,
          )}
        />
      );
  }
}

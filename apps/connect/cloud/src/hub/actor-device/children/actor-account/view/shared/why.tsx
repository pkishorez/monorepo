import { cn } from '@kestack/web-platform/ui/foundations';

export function Why({
  why,
  className,
}: {
  readonly why: string;
  readonly className?: string;
}) {
  return (
    <p
      className={cn(
        'text-caption text-pretty wrap-break-word whitespace-pre-line text-muted-foreground select-text',
        className,
      )}
    >
      {why}
    </p>
  );
}

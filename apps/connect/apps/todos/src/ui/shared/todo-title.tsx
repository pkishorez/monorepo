import { cn } from '@kestack/web-platform/ui/foundations';

export function TodoTitle({
  title,
  isDone,
}: {
  readonly title: string;
  readonly isDone: boolean;
}) {
  return (
    <span
      className={cn(
        'transition-colors duration-150 ease-out',
        isDone && 'text-muted-foreground line-through',
      )}
    >
      {title}
    </span>
  );
}

import { ChevronRightIcon } from 'lucide-react';
import { Button } from '@kestack/web-platform/ui/components/button';

export function Uses({
  title,
  line,
  onOpen,
}: {
  readonly title: string;
  readonly line: string;
  readonly onOpen: () => void;
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      className="min-w-0 shrink text-muted-foreground"
      aria-label={`${title}: ${line}`}
      onClick={onOpen}
    >
      <span className="min-w-0 truncate">{line}</span>
      <ChevronRightIcon aria-hidden />
    </Button>
  );
}

import { ChevronUpIcon } from 'lucide-react';
import { StatusDot } from '@kestack/web-platform/ui/blocks/status-dot';
import { Pressable } from '@kestack/web-platform/ui/components/button';

export function Small({
  words,
  about,
  onOpen,
}: {
  readonly words: string;
  readonly about: string;
  readonly onOpen: () => void;
}) {
  return (
    <Pressable
      aria-label={`Open “${words}”`}
      className="flex h-16 w-full items-center gap-3 px-5 text-left [--press-weight:0.3]"
      onClick={onOpen}
    >
      <StatusDot tone="waiting" />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-control font-medium">{words}</span>
        <span className="truncate text-caption text-muted-foreground">
          {about}
        </span>
      </span>
      <ChevronUpIcon aria-hidden className="size-5 text-muted-foreground" />
    </Pressable>
  );
}

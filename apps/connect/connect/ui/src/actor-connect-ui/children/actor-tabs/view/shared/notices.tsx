import type { PageNotice } from '@kestack/web-platform/ui/blocks/page';
import { Button } from '@kestack/web-platform/ui/components/button';

export const problemNotice = (id: string, text: string): PageNotice => ({
  id,
  content: (
    <p role="alert" className="pt-3 text-label text-pretty text-destructive">
      {text}
    </p>
  ),
});

export const removedNotice = (
  line: string,
  onUndo: () => void,
  isOff = false,
): PageNotice => ({
  id: 'removed',
  content: (
    <div className="mt-3 flex min-h-14 items-center gap-3 rounded-card bg-muted py-2 pr-2 pl-4 text-label">
      <p
        role="status"
        className="line-clamp-2 min-w-0 flex-1 text-pretty wrap-anywhere"
      >
        {line}
      </p>
      <Button variant="surface" size="sm" disabled={isOff} onClick={onUndo}>
        Undo
      </Button>
    </div>
  ),
});

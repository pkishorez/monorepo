import { Button } from '@kestack/web-platform/ui/components/button';
import { GlyphTile } from '../../../view/shared/index.ts';

export function Failed({
  plugin,
  title,
  why,
  onRetry,
}: {
  readonly plugin: string;
  readonly title: string;
  readonly why: string;
  readonly onRetry: () => void;
}) {
  return (
    <div
      role="status"
      className="mx-auto flex min-h-0 w-full max-w-md flex-1 flex-col items-center justify-center gap-6 overflow-y-auto overscroll-contain px-4 pt-[env(safe-area-inset-top)] text-center"
    >
      <div className="flex flex-col items-center gap-4">
        <GlyphTile plugin={plugin} title={title} muted />
        <div className="flex flex-col gap-1.5">
          <h1 className="text-screen text-balance">{title} didn’t open</h1>
          <p className="text-body text-pretty text-muted-foreground">
            Its page could not start here. The first time an app opens on a
            device, one of its Computers must be online.
          </p>
          <p className="text-caption text-pretty break-words text-muted-foreground">
            {why}
          </p>
        </div>
      </div>
      <Button variant="secondary" onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}

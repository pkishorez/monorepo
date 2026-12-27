import { Button } from '@kestack/web-platform/ui/components/button';
import type { News } from '../../../../../../replica/index.ts';

const names = new Intl.ListFormat('en');

const updateLine = ({ changed, restarts }: NonNullable<News['update']>) => {
  const news = `New: ${names.format(changed)}.`;
  return restarts.length === 0
    ? `${news} Nothing restarts.`
    : `${news} ${names.format(restarts)} will restart.`;
};

export function UpdateReady({
  update,
  isUpdating,
  problem,
  onUpdate,
}: {
  readonly update: News['update'];
  readonly isUpdating: boolean;
  readonly problem: string | null;
  readonly onUpdate: () => void;
}) {
  if (update === null) return null;
  return (
    <section
      aria-label="Updates"
      className="mt-3 flex flex-col rounded-card bg-muted py-2 pr-2 pl-4"
    >
      <div className="flex min-h-11 items-center gap-3">
        <p className="flex min-w-0 flex-1 flex-col">
          <span className="text-label text-pretty">Update available</span>
          <span className="text-caption text-pretty text-muted-foreground">
            {updateLine(update)}
          </span>
          {problem !== null && (
            <span
              role="alert"
              className="text-caption text-pretty text-destructive"
            >
              {problem}
            </span>
          )}
        </p>
        <Button size="sm" disabled={isUpdating} onClick={onUpdate}>
          {isUpdating ? 'Updating…' : 'Update'}
        </Button>
      </div>
    </section>
  );
}

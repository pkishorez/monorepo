import { Button } from '@kestack/web-platform/ui/components/button';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import type { Release } from '../../../../../../replica/index.ts';

const names = new Intl.ListFormat('en');

const updateLine = ({ changed, restarts }: NonNullable<Release['update']>) => {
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
  readonly update: NonNullable<Release['update']>;
  readonly isUpdating: boolean;
  readonly problem: string | null;
  readonly onUpdate: () => void;
}) {
  return (
    <section
      aria-label="Updates"
      className="mt-3 flex flex-col rounded-card bg-muted py-2 pr-2 pl-4"
    >
      <div className="flex min-h-11 items-center gap-3">
        <p
          role={isUpdating ? 'status' : undefined}
          className="flex min-w-0 flex-1 flex-col"
        >
          <span className="text-label text-pretty">
            {isUpdating ? 'Updating…' : 'Update available'}
          </span>
          {problem === null ? (
            <span className="text-caption text-pretty text-muted-foreground">
              {updateLine(update)}
            </span>
          ) : (
            <span
              role="alert"
              className="text-caption text-pretty text-destructive"
            >
              {problem}
            </span>
          )}
        </p>
        {isUpdating ? (
          <Spinner aria-hidden className="mx-3 text-muted-foreground" />
        ) : (
          <Button size="sm" onClick={onUpdate}>
            Update
          </Button>
        )}
      </div>
    </section>
  );
}

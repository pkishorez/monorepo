import { Button } from '@kestack/web-platform/ui/components/button';

export function UpdateReady({
  versions,
  onUpdate,
}: {
  readonly versions: ReadonlyArray<string>;
  readonly onUpdate: () => void;
}) {
  if (versions.length === 0) return null;
  return (
    <div className="mt-3 flex items-center gap-3 rounded-card bg-muted py-2 pr-2 pl-4">
      <p className="flex min-w-0 flex-1 flex-col">
        <span className="text-label">Update ready</span>
        <span className="text-caption text-pretty text-muted-foreground tabular-nums">
          {versions.join(', ')}
        </span>
      </p>
      <Button size="sm" onClick={onUpdate}>
        Update
      </Button>
    </div>
  );
}

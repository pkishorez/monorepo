import { Button } from '@kestack/web-platform/ui/components/button';

export function UpdateRow({
  title,
  name,
  button = 'Update',
  isMain = false,
  problem = null,
  onUpdate,
}: {
  readonly title: string;
  readonly name: string;
  readonly button?: string;
  readonly isMain?: boolean;
  readonly problem?: string | null;
  readonly onUpdate: () => void;
}) {
  return (
    <div className="flex min-h-11 items-center gap-3">
      <p className="flex min-w-0 flex-1 flex-col">
        <span className="text-label text-pretty tabular-nums">{title}</span>
        {problem !== null && (
          <span
            role="alert"
            className="text-caption text-pretty text-destructive"
          >
            {problem}
          </span>
        )}
      </p>
      <Button
        size="sm"
        variant={isMain ? 'primary' : 'secondary'}
        aria-label={name}
        onClick={onUpdate}
      >
        {button}
      </Button>
    </div>
  );
}

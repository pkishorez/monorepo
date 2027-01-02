import { Dock } from '@kestack/web-platform/ui/blocks/page';
import { Button } from '@kestack/web-platform/ui/components/button';

export function Archived({
  onBringBack,
}: {
  readonly onBringBack: () => void;
}) {
  return (
    <Dock>
      <div className="flex items-center justify-between gap-3">
        <p className="text-body text-pretty text-muted-foreground">
          This chat is archived.
        </p>
        <Button onClick={onBringBack}>Bring back</Button>
      </div>
    </Dock>
  );
}

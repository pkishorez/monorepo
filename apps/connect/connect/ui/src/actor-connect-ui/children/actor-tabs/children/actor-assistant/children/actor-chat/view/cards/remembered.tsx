import { Button } from '@kestack/web-platform/ui/components/button';
import { Card } from './card.tsx';

export function Remembered({
  text,
  isKept,
  isOff,
  canUndo,
  onForget,
  onUndo,
}: {
  readonly text: string;
  readonly isKept: boolean | undefined;
  readonly isOff: boolean;
  readonly canUndo: boolean;
  readonly onForget: () => void;
  readonly onUndo: () => void;
}) {
  return (
    <Card label={text}>
      <div className="flex flex-col gap-1">
        <p className="text-label text-muted-foreground">
          {isKept === false ? 'Forgotten' : 'Remembered for every chat'}
        </p>
        <p className="text-control text-pretty wrap-anywhere">{text}</p>
      </div>
      {(isKept === true || canUndo) && (
        <div className="flex">
          <Button
            variant="secondary"
            size="sm"
            disabled={isOff}
            onClick={isKept === true ? onForget : onUndo}
          >
            {isKept === true ? 'Forget' : 'Undo'}
          </Button>
        </div>
      )}
    </Card>
  );
}

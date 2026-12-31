import { Button } from '@kestack/web-platform/ui/components/button';
import { nameOf } from '../../shared/index.ts';
import type { AskProps } from './props.ts';
import { Card } from './card.tsx';

export function AskToDelete({
  ask: { question, app, computer },
  self,
  isOff,
  onDecide,
}: AskProps<'Delete'>) {
  const from = `From ${nameOf(self.props.apps, app)}${computer === null ? '' : ` on ${computer}`}`;
  return (
    <Card label={question}>
      <div className="flex flex-col gap-1">
        <p className="text-control font-medium text-pretty wrap-anywhere">
          {question}
        </p>
        <p className="text-label text-pretty text-muted-foreground">{from}</p>
      </div>
      <div className="flex gap-3">
        <Button
          variant="destructive"
          disabled={isOff}
          onClick={() => onDecide(true)}
        >
          Delete
        </Button>
        <Button
          variant="quiet"
          disabled={isOff}
          onClick={() => onDecide(false)}
        >
          Keep
        </Button>
      </div>
    </Card>
  );
}

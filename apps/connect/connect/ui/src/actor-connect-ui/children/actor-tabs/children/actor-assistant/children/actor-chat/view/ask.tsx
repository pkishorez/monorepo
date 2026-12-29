import { useId } from 'react';
import { Button } from '@kestack/web-platform/ui/components/button';
import type { Line } from '../shared/index.ts';

export function Ask({
  ask: { computer, question },
  app,
  isOff,
  onDecide,
}: {
  readonly ask: Extract<Line, { readonly kind: 'Ask' }>['ask'];
  readonly app: string;
  readonly isOff: boolean;
  readonly onDecide: (isYes: boolean) => void;
}) {
  const label = useId();
  const isDelete = question !== null;
  return (
    <div
      role="group"
      aria-labelledby={label}
      className="flex flex-col gap-4 rounded-card p-4 ring-(length:--hairline) ring-border"
    >
      <div className="flex flex-col gap-1">
        <p
          id={label}
          className="text-control font-medium text-pretty wrap-anywhere"
        >
          {question ?? `Let this chat use ${app}?`}
        </p>
        <p className="text-label text-pretty text-muted-foreground">
          {isDelete
            ? `From ${app}${computer === null ? '' : ` on ${computer}`}`
            : 'You switched it off for this chat.'}
        </p>
      </div>
      <div className="flex gap-3">
        <Button
          variant={isDelete ? 'destructive' : 'primary'}
          disabled={isOff}
          onClick={() => onDecide(true)}
        >
          {isDelete ? 'Delete' : 'Allow'}
        </Button>
        <Button
          variant="quiet"
          disabled={isOff}
          onClick={() => onDecide(false)}
        >
          {isDelete ? 'Keep' : 'Not now'}
        </Button>
      </div>
    </div>
  );
}

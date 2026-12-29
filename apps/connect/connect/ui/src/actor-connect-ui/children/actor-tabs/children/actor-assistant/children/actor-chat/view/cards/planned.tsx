import { useState } from 'react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Switch } from '@kestack/web-platform/ui/components/switch';
import type {
  ScheduleChange,
  ScheduleSeen,
} from '../../../../../../../../../replica/index.ts';
import { scheduleLine } from '../../../../shared/index.ts';
import { WhenDrawer } from '../../../../view/shared/index.ts';
import type { Line } from '../../shared/index.ts';
import { Card } from './card.tsx';

export function Planned({
  planned,
  schedule,
  isOff,
  canUndo,
  onChange,
  onRemove,
  onUndo,
}: {
  readonly planned: Extract<Line, { readonly kind: 'Planned' }>['planned'];
  readonly schedule: ScheduleSeen | null | undefined;
  readonly isOff: boolean;
  readonly canUndo: boolean;
  readonly onChange: (change: ScheduleChange) => void;
  readonly onRemove: () => void;
  readonly onUndo: () => void;
}) {
  const [isChanging, setChanging] = useState(false);
  const what = schedule?.what ?? planned.what;
  const isLive = schedule?.state === 'On' || schedule?.state === 'Paused';
  const line =
    schedule === undefined
      ? planned.when
      : schedule === null
        ? 'Not scheduled any more'
        : scheduleLine(schedule);
  return (
    <Card label={what}>
      <div className="flex items-start gap-4">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <p className="text-control font-medium text-pretty wrap-anywhere">
            {what}
          </p>
          <p className="text-label text-pretty text-muted-foreground tabular-nums">
            {line}
          </p>
        </div>
        {isLive && (
          <Switch
            aria-label={what}
            checked={schedule.state === 'On'}
            disabled={isOff}
            onCheckedChange={(isOn) => onChange({ isOn })}
          />
        )}
      </div>
      {isLive && (
        <div className="flex">
          <Button
            variant="secondary"
            size="sm"
            disabled={isOff}
            onClick={() => setChanging(true)}
          >
            Change
          </Button>
          <WhenDrawer
            isOpen={isChanging}
            what={what}
            when={schedule.when}
            saveLabel="Save"
            onClose={() => setChanging(false)}
            onSave={(when) => onChange({ when })}
            onRemove={onRemove}
          />
        </div>
      )}
      {schedule === null && canUndo && (
        <div className="flex">
          <Button
            variant="secondary"
            size="sm"
            disabled={isOff}
            onClick={onUndo}
          >
            Undo
          </Button>
        </div>
      )}
    </Card>
  );
}

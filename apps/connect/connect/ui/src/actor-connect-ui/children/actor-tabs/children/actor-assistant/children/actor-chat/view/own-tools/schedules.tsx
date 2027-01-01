import { useState } from 'react';
import {
  repeatFor,
  whenLine,
} from '@kestack/connect-contracts/connect-server/for-connect-ui';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Switch } from '@kestack/web-platform/ui/components/switch';
import type { ScheduleChange } from '../../../../../../../../../replica/index.ts';
import { appsLine, setupLine } from '../../../../../../shared/index.ts';
import { scheduleLine } from '../../../../shared/index.ts';
import { WhenDrawer } from '../../../../view/shared/index.ts';
import { Card } from '../cards/card.tsx';
import type { AskProps, CardProps } from '../cards/props.ts';

export function Planned({
  card: { planned },
  self: { props, send },
  isOff,
}: CardProps<'Planned'>) {
  const { schedules, removed } = props;
  const { scheduleId } = planned;
  const schedule =
    schedules === null
      ? undefined
      : (schedules.find((one) => one.scheduleId === scheduleId) ?? null);
  const canUndo =
    removed?._tag === 'Schedule' && removed.schedule.scheduleId === scheduleId;
  const onChange = (change: ScheduleChange) =>
    send({ _tag: 'ScheduleChangeAsked', scheduleId, change });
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
            onRemove={() => send({ _tag: 'ScheduleRemoveAsked', scheduleId })}
          />
        </div>
      )}
      {schedule === null && canUndo && (
        <div className="flex">
          <Button
            variant="secondary"
            size="sm"
            disabled={isOff}
            onClick={() => send({ _tag: 'UndoAsked' })}
          >
            Undo
          </Button>
        </div>
      )}
    </Card>
  );
}

export function AskToSchedule({
  ask: { what, when, first },
  self: {
    props: { agent, chat, apps },
  },
  isOff,
  onDecide,
}: AskProps<'Schedule'>) {
  const [isChanging, setChanging] = useState(false);
  const facts = [
    { name: 'When', value: whenLine(when) },
    ...(repeatFor(when) === 'Once' ? [] : [{ name: 'First', value: first }]),
    {
      name: 'Uses',
      value: [
        setupLine(agent, chat?.settings ?? null),
        ...(apps.length === 0
          ? []
          : [
              appsLine(
                apps.filter(({ id }) => chat?.without.includes(id) !== true),
              ),
            ]),
      ].join(' · '),
    },
  ];
  return (
    <Card label="Schedule this?">
      <div className="flex flex-col gap-1">
        <p className="text-label text-muted-foreground">Schedule this?</p>
        <p className="text-control font-medium text-pretty wrap-anywhere">
          {what}
        </p>
      </div>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-label tabular-nums">
        {facts.map(({ name, value }) => (
          <div key={name} className="contents">
            <dt className="text-muted-foreground">{name}</dt>
            <dd className="text-pretty">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="flex flex-wrap gap-2">
        <Button disabled={isOff} onClick={() => onDecide(true)}>
          Schedule it
        </Button>
        <Button
          variant="secondary"
          disabled={isOff}
          onClick={() => setChanging(true)}
        >
          Another time
        </Button>
        <Button
          variant="quiet"
          disabled={isOff}
          onClick={() => onDecide(false)}
        >
          No
        </Button>
      </div>
      <WhenDrawer
        isOpen={isChanging}
        what={what}
        when={when}
        saveLabel="Schedule it then"
        onClose={() => setChanging(false)}
        onSave={(chosen) => onDecide(true, chosen)}
      />
    </Card>
  );
}

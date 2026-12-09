import type { ReactNode } from 'react';
import { StatusDot } from '@kestack/web-platform/ui/blocks/status-dot';
import { Button } from '@kestack/web-platform/ui/components/button';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import type { PeopleShape } from '../logic/shared/index.ts';

type Switch = ViewPropsOf<typeof PeopleShape>['state'];

function Card({
  lead,
  title,
  children,
  action,
}: {
  readonly lead?: ReactNode;
  readonly title: string;
  readonly children: ReactNode;
  readonly action?: ReactNode;
}) {
  return (
    <section
      aria-label="Your location"
      aria-live="polite"
      className="flex items-start gap-3 rounded-lg bg-muted/70 py-3 pr-3 pl-4"
    >
      {lead !== undefined && (
        <span className="flex h-[1lh] shrink-0 items-center text-label">
          {lead}
        </span>
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p className="text-label">{title}</p>
        <div className="text-caption text-pretty text-muted-foreground">
          {children}
        </div>
      </div>
      {action !== undefined && <div className="shrink-0">{action}</div>}
    </section>
  );
}

const peopleOf = (count: number) =>
  count === 1 ? 'the one person' : `the ${count} people`;

export function Location({
  location,
  sharing,
  onTurnOn,
  onPause,
}: {
  readonly location: Switch;
  readonly sharing: number;
  readonly onTurnOn: () => void;
  readonly onPause: () => void;
}) {
  if (sharing === 0) return null;
  switch (location._tag) {
    case 'Checking':
      return null;
    case 'Off':
      return (
        <section
          aria-label="Your location"
          className="flex flex-col items-start gap-3 rounded-lg bg-muted/70 p-4"
        >
          <div className="flex flex-col gap-1">
            <p className="text-label">Your location is off</p>
            <p className="text-caption text-pretty text-muted-foreground">
              Turn it on so {peopleOf(sharing)} you share it with can see where
              you are while Just in Case is open. Your browser asks first. Only
              where you are now is kept, never where you’ve been.
            </p>
          </div>
          <Button size="sm" onClick={onTurnOn}>
            Turn on location
          </Button>
        </section>
      );
    case 'On':
      return location.finding ? (
        <Card lead={<StatusDot tone="busy" />} title="Finding you…">
          If your browser asks, choose Allow.
        </Card>
      ) : (
        <Card
          lead={<StatusDot tone="ready" className="bg-here" />}
          title="Sharing your location"
          action={
            <Button variant="quiet" size="sm" onClick={onPause}>
              Pause
            </Button>
          }
        >
          Seen by {peopleOf(sharing)} you share it with, while Just in Case is
          open.
        </Card>
      );
    case 'Paused':
      return (
        <Card
          lead={<StatusDot tone="idle" />}
          title="Location paused"
          action={
            <Button variant="surface" size="sm" onClick={onTurnOn}>
              Resume
            </Button>
          }
        >
          They see where you were last.
        </Card>
      );
    case 'Blocked':
      return (
        <Card
          title={
            location.reason === 'denied'
              ? 'Location is blocked'
              : 'Couldn’t find your location'
          }
          action={
            <Button variant="surface" size="sm" onClick={onTurnOn}>
              Try again
            </Button>
          }
        >
          {location.reason === 'denied'
            ? 'Allow location for this site in your browser’s settings, then try again.'
            : 'This device can’t tell where it is right now.'}
        </Card>
      );
  }
}
